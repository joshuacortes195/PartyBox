// plays count up through the ui: the host and two phones hold private hands, clear a level, vote on a star and make a mistake

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// reads the host's saved data straight from the host tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:cu:host')!))

// whether a card number shows up anywhere on a page as its own number
const shows = async (page: Page, card: number) => new RegExp(`\\b${card}\\b`).test(await page.locator('body').innerText())

test('three phones hold private hands and play a level, a star and a mistake', async ({ context }) => {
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
  await expect(ana.getByText('3 of 4')).toBeVisible()

  // start, then stack level 1 so the test knows every hand
  await ana.getByRole('button', { name: 'Start level 1' }).click()
  for (const p of all) await expect(p.getByRole('button', { name: "I'm focused" })).toBeVisible()
  await ana.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('pb:cu:host')!)
    const hands: Record<string, number[]> = { Ana: [47], Ben: [58], Cam: [83] }
    h.game.players = h.game.players.map((p: { name: string }) => ({ ...p, hand: hands[p.name], count: 1 }))
    localStorage.setItem('pb:cu:host', JSON.stringify(h))
  })
  await ana.reload()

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

  // a clean level: 47, 58, 83 in order, every phone sees the pile
  await ana.getByRole('button', { name: 'Play 47' }).click()
  await expect(ben.getByLabel('Pile 47')).toBeVisible()
  await expect(cam.getByText('Last played, by Ana')).toBeVisible()
  await ben.getByRole('button', { name: 'Play 58' }).click()
  await expect(cam.getByLabel('Pile 58')).toBeVisible()
  await cam.getByRole('button', { name: 'Play 83' }).click()
  for (const p of all) await expect(p.getByText('Level 1 cleared.')).toBeVisible()
  expect((await hostData(ana)).game.level).toBe(2)

  // level 2: everyone focuses, ben asks for a star, cam says not now
  for (const p of all) await p.getByRole('button', { name: "I'm focused" }).click()
  await ben.getByRole('button', { name: /Suggest a star/ }).click()
  await expect(cam.getByText('Ben wants to use a star')).toBeVisible()
  await cam.getByRole('button', { name: 'Not now' }).click()
  await expect(ana.getByText('Ben wants to use a star')).toHaveCount(0)

  // asked again, everyone agrees, every lowest card is thrown out face up
  await ben.getByRole('button', { name: /Suggest a star/ }).click()
  await ana.getByRole('button', { name: 'Agree' }).click()
  await expect(cam.getByText('Ben: agrees')).toBeVisible()
  await cam.getByRole('button', { name: 'Agree' }).click()
  for (const p of all) await expect(p.getByText('Star used')).toBeVisible()
  let h = await hostData(ana)
  expect(h.game.stars).toBe(0)
  expect(h.game.players.map((p: { count: number }) => p.count)).toEqual([1, 1, 1])

  // the player with the highest last card plays it first: a mistake that throws out the rest
  for (const p of all) await p.getByRole('button', { name: "I'm focused" }).click()
  const top = [...h.game.players].sort((a: { hand: number[] }, b: { hand: number[] }) => b.hand[0] - a.hand[0])[0]
  const page = { Ana: ana, Ben: ben, Cam: cam }[top.name as 'Ana' | 'Ben' | 'Cam']!
  await page.getByRole('button', { name: `Play ${top.hand[0]}` }).click()
  for (const p of all) await expect(p.getByText('Too early, minus 1 life')).toBeVisible()
  // every hand is empty now, so level 2 is cleared and its star comes in
  for (const p of all) await expect(p.getByText('Level 2 cleared. Plus 1 star.')).toBeVisible()
  h = await hostData(ana)
  expect([h.game.level, h.game.lives, h.game.stars]).toEqual([3, 2, 1])

  // the rules open over the game and close back to it
  await cam.getByRole('button', { name: 'Rules' }).click()
  await expect(cam.getByRole('dialog', { name: 'How to play Count Up' })).toBeVisible()
  await cam.getByRole('button', { name: 'Back to the game' }).click()
  await expect(cam.getByRole('button', { name: "I'm focused" })).toBeVisible()

  // no page sideways scroll on the small phone
  expect(await cam.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
