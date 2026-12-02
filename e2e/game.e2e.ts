// plays the start of a real game through the ui: join, deal, private draw, penalty, undo

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// reads the host's saved data straight from the table tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:mm:host')!))

test('a table and three phones play a turn', async ({ context }) => {
  // the table
  const table = await context.newPage()
  await table.goto('/games/master-master/host')
  await expect(table.getByRole('heading', { name: 'Set the table' })).toBeVisible()
  const { code } = await hostData(table)

  // three phones join with the code
  const phones: Page[] = []
  for (const name of ['Ana', 'Ben', 'Cam']) {
    const phone = await context.newPage()
    await phone.setViewportSize({ width: 390, height: 844 })
    await phone.goto('/play')
    await phone.getByLabel('Got a room code?').fill(code)
    await phone.getByRole('button', { name: 'Join game' }).click()
    await phone.getByLabel('Your name').fill(name)
    await phone.getByRole('button', { name: 'Take a seat' }).click()
    await expect(phone.getByText("You're in")).toBeVisible()
    phones.push(phone)
  }
  await expect(table.getByText('3 seated')).toBeVisible()

  // deal, then stack sky high on top of the draw deck so the test knows what comes next
  await table.getByRole('button', { name: 'Deal me in' }).click()
  await expect(table.getByText("Ana's turn")).toBeVisible()
  await table.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('pb:mm:host')!)
    const i = h.game.drawPile.findIndex((c: { key: string }) => c.key === 'sky-high')
    h.game.drawPile.unshift(h.game.drawPile.splice(i, 1)[0])
    localStorage.setItem('pb:mm:host', JSON.stringify(h))
  })
  await table.reload()
  const [ana, ben, cam] = phones

  // only ana can draw, and only ana sees the card
  await expect(ben.getByRole('button', { name: /ANA'S TURN/ })).toBeDisabled()
  await ana.getByRole('button', { name: /YOUR TURN/ }).click()
  await expect(ana.getByRole('heading', { name: 'Sky High' })).toBeVisible()
  await expect(ana.getByText('Only you can see this')).toBeVisible()
  await expect(ben.getByText('Sky High')).toHaveCount(0)
  await expect(table.getByText('Sky High')).toHaveCount(0)
  await expect(table.getByText(/^Drawing a card/)).toBeVisible()

  // done passes the turn to ben
  await ana.getByRole('button', { name: 'Done, next turn' }).click()
  await expect(ben.getByRole('button', { name: /YOUR TURN/ })).toBeEnabled()
  await expect(table.getByText("Ben's turn")).toBeVisible()

  // cam owns up, never mind does nothing, yes draws a penalty the whole table sees
  await cam.getByRole('button', { name: 'Draw a penalty' }).click()
  await cam.getByRole('button', { name: 'Never mind' }).click()
  expect((await hostData(table)).game.penaltyPile.length).toBe(21)
  await cam.getByRole('button', { name: 'Draw a penalty' }).click()
  await cam.getByRole('button', { name: 'Yes, draw it' }).click()
  await expect(table.getByText('CAM DREW')).toBeVisible()
  expect((await hostData(table)).game.penaltyPile.length).toBe(20)

  // undo puts the penalty back
  await table.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await hostData(table)).game.penaltyPile.length).toBe(21)
})
