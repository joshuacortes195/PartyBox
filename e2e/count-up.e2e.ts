// plays count up through the ui: the host and two phones hold private hands, clear a level, a mistake deals level 2 again, then the host removes players who left

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// reads the host's saved data straight from the host tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:cu:host')!))

// whether a card number shows up anywhere on a page as its own number
const shows = async (page: Page, card: number) => new RegExp(`\\b${card}\\b`).test(await page.locator('body').innerText())

// swaps in known hands on the host's saved game, then reloads the host so every phone gets them
async function stackHands(host: Page, hands: Record<string, number[]>) {
  await host.evaluate((hands) => {
    const h = JSON.parse(localStorage.getItem('pb:cu:host')!)
    h.game.players = h.game.players.map((p: { name: string }) => ({ ...p, hand: hands[p.name], count: hands[p.name].length }))
    localStorage.setItem('pb:cu:host', JSON.stringify(h))
  }, hands)
  await host.reload()
}

test('three phones hold private hands, clear a level, a mistake deals the same level again, and the host removes players who left', async ({ context }) => {
  // the host takes the first seat on their own phone
  const ana = await context.newPage()
  await ana.setViewportSize({ width: 390, height: 844 })
  await ana.goto('/games/count-up/host')
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Take a seat' }).click()
  await expect(ana.getByRole('heading', { name: 'Count Up' })).toBeVisible()
  await expect(ana.getByRole('button', { name: 'Need 1 more player' })).toBeDisabled()
  const { code } = await hostData(ana)

  // two phones join with the code
  const phones: Page[] = []
  for (const name of ['Ben', 'Cam']) {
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
  const [ben, cam] = phones
  const all = [ana, ben, cam]
  const byName = { Ana: ana, Ben: ben, Cam: cam }
  await expect(ana.getByText('3 of 4')).toBeVisible()
  // the setup shows 10 levels for 3 players and no stars or lives
  await expect(ana.getByText('With 3 players')).toBeVisible()
  await expect(ana.getByText(/Lives|Stars/)).toHaveCount(0)

  // start, then stack level 1 so the test knows every hand
  await ana.getByRole('button', { name: 'Start level 1' }).click()
  for (const p of all) await expect(p.getByRole('button', { name: "I'm focused" })).toBeVisible()
  await stackHands(ana, { Ana: [47], Ben: [58], Cam: [83] })

  // each phone shows only its own card once uncovered
  for (const p of all) await p.getByRole('button', { name: 'Show my cards' }).click()
  await expect(ana.getByText('47', { exact: true })).toBeVisible()
  await expect(ben.getByText('58', { exact: true })).toBeVisible()
  await expect(cam.getByText('83', { exact: true })).toBeVisible()
  expect(await shows(ben, 47)).toBe(false)
  expect(await shows(ben, 83)).toBe(false)
  expect(await shows(cam, 47)).toBe(false)
  expect(await shows(cam, 58)).toBe(false)
  expect(await shows(ana, 58)).toBe(false)

  // play is locked until everyone focuses
  await expect(ana.getByRole('button', { name: 'Play 47' })).toHaveCount(0)
  for (const p of all) await p.getByRole('button', { name: "I'm focused" }).click()
  await expect(ana.getByRole('button', { name: 'Play 47' })).toBeVisible()
  await expect(ben.getByText('Ana holds 1')).toBeVisible()
  expect(await shows(ben, 47)).toBe(false)
  expect(await shows(ben, 83)).toBe(false)
  // no star button anywhere in play
  await expect(ana.getByRole('button', { name: /star/i })).toHaveCount(0)

  // a clean level: 47, 58, 83 in order, every phone sees the pile
  await ana.getByRole('button', { name: 'Play 47' }).click()
  await expect(ben.getByLabel('Pile 47')).toBeVisible()
  await expect(cam.getByText('Last played, by Ana')).toBeVisible()
  await ben.getByRole('button', { name: 'Play 58' }).click()
  await expect(cam.getByLabel('Pile 58')).toBeVisible()
  await cam.getByRole('button', { name: 'Play 83' }).click()
  for (const p of all) await expect(p.getByText('Level 1 cleared.')).toBeVisible()
  expect((await hostData(ana)).game.level).toBe(2)

  // level 2 with known hands, cam jumps the gun with 30 while 10 and 20 are still out
  await stackHands(ana, { Ana: [10, 60], Ben: [20, 70], Cam: [30, 80] })
  await ana.getByRole('button', { name: 'Show my cards' }).click()
  for (const p of all) await p.getByRole('button', { name: "I'm focused" }).click()
  await cam.getByRole('button', { name: 'Play 30' }).click()

  // everyone sees who played what and which lower cards were out, then the same level comes back
  for (const p of all) await expect(p.getByText('Too early, level 2 again')).toBeVisible()
  await expect(ana.getByText('Cam played 30, but these lower cards were still out:')).toBeVisible()
  await expect(cam.getByText('You played 30, but these lower cards were still out:')).toBeVisible()
  // ana held the 10, so her phone lists it as hers
  await expect(ana.getByText('Yours', { exact: true })).toBeVisible()
  for (const p of all) await expect(p.getByText('Try 2 starts when everyone is focused.', { exact: false })).toBeVisible()
  let h = await hostData(ana)
  expect([h.game.level, h.game.levelMistakes, h.game.mistakes, h.game.phase]).toEqual([2, 1, 1, 'focus'])
  expect(h.game.players.map((p: { hand: number[] }) => p.hand.length)).toEqual([2, 2, 2])
  expect(h.game.pile).toEqual([])
  const fresh = h.game.players.flatMap((p: { hand: number[] }) => p.hand)
  expect(new Set(fresh).size).toBe(6)

  // the public counters up top: tries this level and total mistakes
  await expect(ben.getByText('Try', { exact: true })).toBeVisible()
  await expect(ben.getByText('Mistakes', { exact: true })).toBeVisible()
  expect(await ben.evaluate(() => document.body.innerText)).toMatch(/Try\s+2\s+Mistakes\s+1/)

  // everyone refocuses, the mistake box goes away and the new hands stay private
  for (const p of all) await p.getByRole('button', { name: "I'm focused" }).click()
  await expect(ana.getByText('Too early, level 2 again')).toHaveCount(0)
  for (const p of all) {
    const name = Object.keys(byName).find((k) => byName[k as keyof typeof byName] === p)!
    const mine = h.game.players.find((x: { name: string }) => x.name === name).hand as number[]
    // small numbers also show up in the level and counters, so only the bigger cards are checked
    for (const c of fresh) if (c > 10 && !mine.includes(c)) expect(await shows(p, c), `${name} sees ${c}`).toBe(false)
  }

  // play the fresh deal out in order to clear level 2 on try 2
  const order = h.game.players
    .flatMap((p: { name: string; hand: number[] }) => p.hand.map((card) => ({ name: p.name, card })))
    .sort((a: { card: number }, b: { card: number }) => a.card - b.card)
  let prev = ''
  for (const { name, card } of order) {
    const page = byName[name as keyof typeof byName]
    // the phone ignores a second tap inside 250ms, so wait a beat when the same player goes twice
    if (name === prev) await page.waitForTimeout(300)
    prev = name
    await page.getByRole('button', { name: `Play ${card}` }).click()
    if (card !== order[order.length - 1].card) await expect(ana.getByLabel(`Pile ${card}`)).toBeVisible()
  }
  for (const p of all) await expect(p.getByText('Level 2 cleared.')).toBeVisible()
  h = await hostData(ana)
  expect([h.game.level, h.game.levelMistakes, h.game.mistakes]).toEqual([3, 0, 1])

  // the rules open over the game and close back to it
  await cam.getByRole('button', { name: 'Rules' }).click()
  await expect(cam.getByRole('dialog', { name: 'How to play Count Up' })).toBeVisible()
  await expect(cam.getByRole('heading', { name: 'Mistakes' })).toBeVisible()
  await cam.getByRole('button', { name: 'Back to the game' }).click()
  await expect(cam.getByRole('button', { name: "I'm focused" })).toBeVisible()

  // no page sideways scroll on the small phone
  expect(await cam.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  // cam's phone dies: the host removes cam, the confirm opens on a second tap like a person would
  await stackHands(ana, { Ana: [10, 60, 61], Ben: [20, 70, 71], Cam: [34, 72, 90] })
  await ana.getByRole('button', { name: 'Host tools' }).click()
  // the host can't pick themselves
  await ana.getByRole('button', { name: 'Remove a player who left' }).click()
  await expect(ana.getByRole('button', { name: /Ana \(you\)/ })).toBeDisabled()
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: /^Cam/ }).click()
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: 'Yes, remove Cam' }).click()
  // every phone still in sees what got thrown out, and the level stays put
  for (const p of [ana, ben]) await expect(p.getByText('Cam left. Their cards 34, 72, 90 were thrown out.')).toBeVisible()
  await expect(ben.getByText('0 of 2 focused', { exact: false })).toBeVisible()
  h = await hostData(ana)
  expect([h.game.level, h.game.lastLevel, h.game.players.length]).toEqual([3, 10, 2])

  // ben goes too, one player can't keep going
  await ana.getByRole('button', { name: 'Host tools' }).click()
  await ana.getByRole('button', { name: 'Remove a player who left' }).click()
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: /^Ben/ }).click()
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: 'Yes, remove Ben' }).click()
  await expect(ana.getByRole('heading', { name: 'Not enough players to keep going' })).toBeVisible()
  await expect(ana.getByRole('button', { name: 'Back to setup' })).toBeVisible()
  // one player can't start a new game, so the host goes back to setup where new phones can join
  await expect(ana.getByRole('button', { name: 'Play again' })).toHaveCount(0)
  await ana.getByRole('button', { name: 'Back to setup' }).click()
  await expect(ana.getByRole('heading', { name: 'Count Up' })).toBeVisible()
})
