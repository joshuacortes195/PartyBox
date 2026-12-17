// plays a full round of camouflage through the ui: three phones, a secret word, the hider caught and two missed guesses

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { holdOn } from './hold'

// reads the host's saved data straight from the host tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:cm:host')!))

// taps a button that makes a move, then waits like a person would, since taps right after a move are ignored for a moment
async function move(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click()
  await page.waitForTimeout(450)
}

// holds the peek button down, runs the check, then lets go
async function peek(page: Page, check: () => Promise<void>) {
  await page.getByRole('button', { name: 'Hold to peek' }).hover()
  await page.mouse.down()
  await check()
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Hold to peek' })).toBeVisible()
}

test('three players get a secret card, give clues, catch the hider and see the word', async ({ context }) => {
  // the host takes the first seat on their own phone
  const ana = await context.newPage()
  await ana.setViewportSize({ width: 390, height: 844 })
  await ana.goto('/games/camouflage/host')
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Take a seat' }).click()
  await expect(ana.getByRole('heading', { name: 'Players' })).toBeVisible()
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
  const everyone = [ana, ben, cam]
  await expect(ana.getByText('3 joined')).toBeVisible()

  // start, then fix the topic, word, hider and dealer so the test knows what comes next
  await ana.getByRole('button', { name: 'Start the game' }).click()
  await expect(ana.getByRole('button', { name: 'Look at your card first' })).toBeVisible()
  await ana.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('pb:cm:host')!)
    const [a, , c] = h.lobby.map((p: { id: string }) => p.id)
    // desserts, the word is brownie, cam hides and ana goes first
    Object.assign(h.game, { topic: 0, usedTopics: [0], word: 0, hiderId: c, dealerId: a })
    localStorage.setItem('pb:cm:host', JSON.stringify(h))
  })
  await ana.reload()
  await expect(ana.getByText('Ana goes first')).toBeVisible()
  await expect(cam.getByText('Ana goes first')).toBeVisible()

  // got it is locked until the card has been held open
  await expect(ben.getByRole('button', { name: 'Look at your card first' })).toBeDisabled()

  // the card stays covered until held, and covers again on let go
  await expect(ben.getByText('Brownie')).toHaveCount(0)
  await peek(ben, async () => {
    await expect(ben.getByText('The secret word is')).toBeVisible()
    await expect(ben.getByText('Brownie')).toBeVisible()
  })
  await expect(ben.getByText('Brownie')).toHaveCount(0)

  // the hider only gets the topic, never the word
  await peek(cam, async () => {
    await expect(cam.getByText("You're the Hider")).toBeVisible()
    await expect(cam.getByText('Topic: Desserts')).toBeVisible()
    await expect(cam.getByText('Brownie')).toHaveCount(0)
    await expect(cam.getByText('The secret word is')).toHaveCount(0)
  })
  // nobody else is told they're the hider
  await peek(ana, async () => {
    await expect(ana.getByText('Brownie')).toBeVisible()
    await expect(ana.getByText("You're the Hider")).toHaveCount(0)
  })

  // the clues wait until all three have looked
  await move(ben, 'Got it')
  await move(cam, 'Got it')
  await expect(ana.getByText('2 of 3 have looked')).toBeVisible()
  await move(ana, 'Got it')

  // every phone shows the same grid and the clue order from the dealer
  for (const p of everyone) {
    await expect(p.getByLabel('Desserts words')).toBeVisible()
    await expect(p.getByLabel('Clue order')).toContainText(/1Ana.*2Ben.*3Cam/)
  }
  await expect(ben.getByText('Ana is saying a word')).toBeVisible()
  await expect(ben.getByRole('button', { name: 'Said it' })).toHaveCount(0)
  await move(ana, 'Said it')
  await move(ben, 'Said it')
  await move(cam, 'Said it')

  // 3 players keep the grid up for the vote, and you can't vote for yourself
  await expect(ben.getByRole('heading', { name: "Who's the Hider?" })).toBeVisible()
  await expect(ben.getByLabel('Desserts words')).toBeVisible()
  await expect(ben.getByRole('button', { name: /Ben \(you\)/ })).toBeDisabled()
  await ana.getByRole('button', { name: /^Cam/ }).click()
  await move(ana, 'Vote for Cam')
  await ben.getByRole('button', { name: /^Cam/ }).click()
  await move(ben, 'Vote for Cam')

  // votes stay hidden until the last one is in
  await expect(cam.getByText('2 of 3 voted')).toBeVisible()
  await expect(cam.getByText('voted Cam')).toHaveCount(0)
  await cam.getByRole('button', { name: /^Ana/ }).click()
  await move(cam, 'Vote for Ana')

  // cam is caught, everyone sees it, and with 3 players cam gets 2 guesses
  await expect(ana.getByText('Cam is the Hider')).toBeVisible()
  await expect(ben.getByText('Cam is picking a word')).toBeVisible()
  await expect(cam.getByRole('heading', { name: 'Caught. Pick the secret word.' })).toBeVisible()
  await expect(cam.getByText(/2 guesses left/)).toBeVisible()
  await cam.getByRole('button', { name: 'Cupcake' }).click()
  await move(cam, 'Guess Cupcake')
  await expect(cam.getByText('Not Cupcake. Try again.')).toBeVisible()
  await expect(cam.getByRole('button', { name: /Cupcake/ })).toBeDisabled()
  await cam.getByRole('button', { name: 'Pudding' }).click()
  await move(cam, 'Guess Pudding')

  // everyone sees the word, the hider and the points
  for (const p of everyone) {
    await expect(p.getByText('The word was')).toBeVisible()
    await expect(p.getByText('Brownie', { exact: true }).first()).toBeVisible()
    await expect(p.getByText(/Caught, and the guess was wrong\. (You|The Hider) guessed Cupcake and Pudding\. \+2 for everyone else\./)).toBeVisible()
  }
  const g = (await hostData(ana)).game
  const [a, b, c] = g.players.map((p: { id: string }) => p.id)
  expect(g.scores).toEqual({ [a]: 2, [b]: 2, [c]: 0 })

  // next round, the last hider goes first
  await move(ben, 'Next round')
  for (const p of everyone) await expect(p.getByText('Cam goes first')).toBeVisible()
  // a fresh round locks got it again until the card is held
  await expect(ben.getByRole('button', { name: 'Look at your card first' })).toBeDisabled()
  expect((await hostData(ana)).game.round).toBe(2)

  // ben's phone dies, the host removes him from the menu with a confirm
  await ana.getByRole('button', { name: 'Menu and host tools' }).click()
  await ana.getByRole('button', { name: 'Remove a player who left' }).click()
  // the host can't pick themselves
  await expect(ana.getByRole('button', { name: 'Ana', exact: true })).toHaveCount(0)
  await ana.getByRole('button', { name: 'Ben', exact: true }).click()
  await expect(ana.getByText('That leaves fewer than 3 players, so the game ends.', { exact: false })).toBeVisible()
  await ana.waitForTimeout(450)
  await holdOn(ana, 'Hold to remove Ben')

  // only 2 are left, so the game ends and everyone hears why
  for (const p of [ana, cam]) {
    await expect(p.getByText('Ben left the game')).toBeVisible()
    await expect(p.getByText('Not enough players to keep going')).toBeVisible()
  }
  await expect(ben.getByRole('heading', { name: "You're out of this game" })).toBeVisible()
  // ana has the top score among the players still in, ben's 2 stays on the board but can't win
  await expect(ana.getByText('You win')).toBeVisible()
  await expect(cam.getByText('Ana wins')).toBeVisible()
  const end = (await hostData(ana)).game
  expect(end.players.find((p: { name: string }) => p.name === 'Ben').left).toBe(true)
  expect(end.endReason).toBe('too-few')
})
