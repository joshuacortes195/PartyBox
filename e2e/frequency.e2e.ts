// plays frequency through the ui: two teams of two, a private target, a dragged needle, a left or right call and the reveal

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// reads the host's saved data straight from the host tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:fq:host')!))

// how many scoring wedges a page has drawn
const wedges = (page: Page) => page.locator('[data-wedge]').count()

// drags the needle on a phone to an angle on the dial (0 left, 180 right)
async function dragTo(page: Page, deg: number) {
  const dial = page.getByRole('slider', { name: /Needle for/ })
  await dial.scrollIntoViewIfNeeded()
  const box = (await dial.boundingBox())!
  const s = box.width / 340
  const at = (d: number) => [box.x + (170 - 120 * Math.cos((d * Math.PI) / 180)) * s, box.y + (170 - 120 * Math.sin((d * Math.PI) / 180)) * s] as const
  await page.mouse.move(...at(90))
  await page.mouse.down()
  for (const d of [100, 105, 110, deg]) await page.mouse.move(...at(d), { steps: 3 })
  await page.mouse.up()
}

test('two teams play a full turn with a private target and a left or right call', async ({ context }) => {
  // the host takes the first seat on their own phone
  const ana = await context.newPage()
  await ana.setViewportSize({ width: 390, height: 844 })
  await ana.goto('/games/frequency/host')
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Take a seat' }).click()
  await expect(ana.getByRole('heading', { name: 'Frequency' })).toBeVisible()
  await expect(ana.getByRole('button', { name: 'Need 3 more players for teams' })).toBeDisabled()
  const { code } = await hostData(ana)

  // three phones join with the code
  const phones: Page[] = []
  for (const name of ['Ben', 'Cam', 'Dee']) {
    const phone = await context.newPage()
    await phone.setViewportSize({ width: 360, height: 640 })
    await phone.goto('/play')
    await phone.getByLabel('Got a room code?').fill(code)
    await phone.getByRole('button', { name: 'Join game' }).click()
    await phone.getByLabel('Your name').fill(name)
    await phone.getByRole('button', { name: 'Take a seat' }).click()
    await expect(phone.getByText("You're in")).toBeVisible()
    phones.push(phone)
  }
  const [ben, cam, dee] = phones
  const all = [ana, ben, cam, dee]
  await expect(ana.getByText('4 joined')).toBeVisible()

  // seats alternate teams: ana and cam on team 1, ben and dee on team 2, goal 10
  await expect(ana.getByRole('button', { name: 'Ana is on Team 1, move to Team 2' })).toBeVisible()
  await expect(ana.getByRole('button', { name: 'Ben is on Team 2, move to Team 1' })).toBeVisible()
  await ana.getByRole('button', { name: 'Start the game' }).click()

  // fix the card and the target so the test knows the answer
  await expect(ana.getByText(/Only you can see the target/)).toBeVisible()
  await ana.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('pb:fq:host')!)
    h.game.card = ['Quiet', 'Loud']
    h.game.target = 120
    localStorage.setItem('pb:fq:host', JSON.stringify(h))
  })
  await ana.reload()
  const g0 = (await hostData(ana)).game
  expect(g0.scores).toEqual([0, 1])
  expect(g0.tunerId).toBe(g0.players[0].id)

  // nobody but ana has the target, and ana only sees it after opening the cover
  for (const p of [ben, cam, dee]) {
    await expect(p.getByText('Ana is the Tuner and is looking at the target.')).toBeVisible()
    expect(await wedges(p)).toBe(0)
    await expect(p.getByRole('button', { name: /Open the cover/ })).toHaveCount(0)
  }
  expect(await wedges(ana)).toBe(0)
  await ana.getByRole('button', { name: 'Open the cover to see the target' }).click()
  expect(await wedges(ana)).toBe(5)

  // a card word is blocked, then ana gives the clue and the cover closes
  await ana.getByLabel(/Your clue/).fill('loud noise')
  await expect(ana.getByText('"loud" is on the card. Pick another word.')).toBeVisible()
  await expect(ana.getByRole('button', { name: 'Done, close the cover' })).toBeDisabled()
  await ana.getByLabel(/Your clue/).fill('Thunder')
  await ana.getByRole('button', { name: 'Done, close the cover' }).click()
  for (const p of all) await expect(p.getByText('Thunder', { exact: true })).toBeVisible()
  expect(await wedges(ana)).toBe(0)

  // only cam (ana's teammate) can drag and lock, the tuner and the other team just watch
  await expect(cam.getByRole('button', { name: 'Lock in our guess' })).toBeVisible()
  for (const p of [ana, ben, dee]) await expect(p.getByRole('button', { name: 'Lock in our guess' })).toHaveCount(0)
  await expect(ana.getByText('Your team is turning the needle. Stay quiet, no hints.')).toBeVisible()
  await dragTo(cam, 113)
  await expect.poll(async () => Math.round((await hostData(ana)).game.needle)).toBeGreaterThan(108)
  const needle = (await hostData(ana)).game.needle
  expect(Math.abs(needle - 113)).toBeLessThan(3)
  // the other team still can't see the target while the needle moves
  for (const p of [ben, cam, dee]) expect(await wedges(p)).toBe(0)
  await cam.getByRole('button', { name: 'Lock in our guess' }).click()

  // team 2 calls: the target is right of the needle
  await expect(ana.getByText('Waiting for Team 2 to call left or right', { exact: false })).toBeVisible()
  await expect(cam.getByRole('button', { name: 'Right', exact: true })).toHaveCount(0)
  await dee.getByRole('button', { name: 'Right', exact: true }).click()

  // the cover slides open on every phone: 3 points for team 1, +1 for team 2's right call
  for (const p of all) {
    await expect(p.getByText('3 points', { exact: true })).toBeVisible()
    await expect(p.getByText('Team 2 called Right. Right call, +1 for Team 2.')).toBeVisible()
    await expect(p.getByTestId('score-0')).toHaveText('3')
    await expect(p.getByTestId('score-1')).toHaveText('2')
    expect(await wedges(p)).toBe(5)
  }
  await expect(cam.locator('[data-cover="open"]')).toHaveCount(1)

  // next card: team 2's first player, ben, is the tuner
  await ben.getByRole('button', { name: 'Next card' }).click()
  await expect(ben.getByText(/You're the Tuner/)).toBeVisible()
  await expect(ana.getByText('Ben is the Tuner and is looking at the target.')).toBeVisible()
  const g1 = (await hostData(ana)).game
  expect(g1.active).toBe(1)
  for (const p of [ana, cam, dee]) expect(await wedges(p)).toBe(0)

  // the rules open over the game and close back to it
  await dee.getByRole('button', { name: 'Rules' }).click()
  await expect(dee.getByRole('dialog', { name: 'How to play Frequency' })).toBeVisible()
  await dee.getByRole('button', { name: 'Back to the game' }).click()
  await expect(dee.getByText('Waiting for Ben', { exact: false })).toBeVisible()

  // no page sideways scroll on the small phone
  expect(await dee.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  // dee's phone dies, the host takes her out, the host can't pick themselves
  await ana.getByRole('button', { name: 'Menu and host tools' }).click()
  await ana.getByRole('button', { name: 'Remove a player who left' }).click()
  await expect(ana.getByRole('button', { name: /^Ana/ })).toBeDisabled()
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: /^Dee/ }).click()
  // the confirm ignores taps for a moment after it opens, like a person would wait
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: 'Yes, remove Dee' }).click()

  // team 2 is down to ben, who can't guess his own clue, so team 1 wins and ben's target never shows
  for (const p of [ana, ben, cam]) {
    await expect(p.getByTestId('left-notice')).toHaveText(/Dee left the game/)
    await expect(p.getByText('Team 2 has nobody left to guess.')).toBeVisible()
    await expect(p.getByRole('heading', { name: 'Team 1 wins' })).toBeVisible()
    expect(await wedges(p)).toBe(0)
  }
  await expect(dee.getByRole('heading', { name: 'You left the game' })).toBeVisible()
  // the notice goes away when tapped
  await cam.getByRole('button', { name: 'OK' }).click()
  await expect(cam.getByTestId('left-notice')).toHaveCount(0)
})

test('a tie at the goal is explained, and a phone that joins mid game gets a seat back in setup', async ({ context }) => {
  // host plus three phones, same seats as the first test
  const ana = await context.newPage()
  await ana.setViewportSize({ width: 390, height: 844 })
  await ana.goto('/games/frequency/host')
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Take a seat' }).click()
  const { code } = await hostData(ana)
  // joins a phone to the room with a name
  const join = async (name: string) => {
    const phone = await context.newPage()
    await phone.setViewportSize({ width: 360, height: 640 })
    await phone.goto('/play')
    await phone.getByLabel('Got a room code?').fill(code)
    await phone.getByRole('button', { name: 'Join game' }).click()
    await phone.getByLabel('Your name').fill(name)
    await phone.getByRole('button', { name: 'Take a seat' }).click()
    return phone
  }
  const ben = await join('Ben')
  const cam = await join('Cam')
  const dee = await join('Dee')
  await expect(ana.getByText('4 joined')).toBeVisible()
  await ana.getByRole('button', { name: 'Start the game' }).click()
  await expect(ana.getByText(/Only you can see the target/)).toBeVisible()

  // a fifth phone shows up mid game and gets the waiting screen
  const eve = await join('Eve')
  await expect(eve.getByRole('heading', { name: 'Game in progress' })).toBeVisible()
  await expect(eve.getByText('Frequency', { exact: true })).toBeVisible()

  // stack it so team 1 is 3 short of the goal and team 2 sits on it, with the needle locked 7 off the target
  await ana.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('pb:fq:host')!)
    Object.assign(h.game, { scores: [7, 10], phase: 'call', target: 90, needle: 97, clue: 'Warm', card: ['Cold', 'Hot'] })
    localStorage.setItem('pb:fq:host', JSON.stringify(h))
  })
  await ana.reload()

  // team 2 calls wrong, team 1 gets 3 and it's 10 to 10
  await ben.getByRole('button', { name: 'Right', exact: true }).click()
  for (const p of [ana, ben, cam, dee]) {
    await expect(p.getByText('Tied at the goal, 10 to 10. Keep playing until one team is ahead.')).toBeVisible()
    await expect(p.getByTestId('goal-line')).toHaveText('FIRST TO 10 · TIED, NEXT LEAD WINS')
  }
  // the wedge numbers sit outside the rim, past the needle tip
  expect(await ana.locator('[data-wedge-label]').count()).toBe(5)

  // the host ends the game, the late phone gets the free seat on its own
  await ana.getByRole('button', { name: 'Menu and host tools' }).click()
  await ana.getByRole('button', { name: 'End game and go back to setup' }).click()
  // a confirm ignores taps for a moment after it opens, like a person would wait
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: 'Yes, end this game' }).click()
  await expect(eve.getByText("You're in")).toBeVisible({ timeout: 10_000 })
  await expect(ana.getByText('5 joined')).toBeVisible()
  // everyone already seated stays seated
  await expect(cam.getByText("You're in")).toBeVisible()
})
