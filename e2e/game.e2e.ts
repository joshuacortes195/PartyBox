// plays the start of a real game through the ui: the host and two phones join, deal, private draw, penalty, undo

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// reads the host's saved data straight from the host tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:mm:host')!))

test('the host and two phones play a turn', async ({ context }) => {
  // the host takes the first seat on their own phone
  const ana = await context.newPage()
  await ana.setViewportSize({ width: 390, height: 844 })
  await ana.goto('/games/master-master/host')
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Take a seat' }).click()
  await expect(ana.getByRole('heading', { name: 'Set the table' })).toBeVisible()
  const { code } = await hostData(ana)

  // two phones join with the code
  const phones: Page[] = []
  for (const name of ['Ben', 'Cam']) {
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
  await expect(ana.getByText('3 seated')).toBeVisible()

  // deal, then stack sky high on top of the draw deck so the test knows what comes next
  await ana.getByRole('button', { name: 'Deal me in' }).click()
  await expect(ana.getByRole('heading', { name: 'Your turn' })).toBeVisible()
  await ana.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('pb:mm:host')!)
    const i = h.game.drawPile.findIndex((c: { key: string }) => c.key === 'sky-high')
    h.game.drawPile.unshift(h.game.drawPile.splice(i, 1)[0])
    localStorage.setItem('pb:mm:host', JSON.stringify(h))
  })
  await ana.reload()
  const [ben, cam] = phones

  // only ana can draw, and only ana sees the card
  await expect(ben.getByRole('button', { name: /ANA'S TURN/ })).toBeDisabled()
  await ana.getByRole('button', { name: /YOUR TURN/ }).click()
  await expect(ana.getByRole('heading', { name: 'Sky High' })).toBeVisible()
  await expect(ana.getByText('Only you can see this')).toBeVisible()
  await expect(ben.getByRole('heading', { name: /Ana's turn.*drawing/ })).toBeVisible()
  await expect(ben.getByText('Sky High')).toHaveCount(0)
  await expect(cam.getByText('Sky High')).toHaveCount(0)

  // done passes the turn to ben
  await ana.getByRole('button', { name: 'Done, next turn' }).click()
  await expect(ben.getByRole('button', { name: /YOUR TURN/ })).toBeEnabled()
  await expect(cam.getByRole('heading', { name: "Ben's turn" })).toBeVisible()

  // cam owns up, never mind does nothing, yes draws a penalty every phone sees
  await cam.getByRole('button', { name: 'Draw a penalty' }).click()
  await cam.getByRole('button', { name: 'Never mind' }).click()
  expect((await hostData(ana)).game.penaltyPile.length).toBe(21)
  await cam.getByRole('button', { name: 'Draw a penalty' }).click()
  await cam.getByRole('button', { name: 'Yes, draw it' }).click()
  await expect(ana.getByText('CAM DREW')).toBeVisible()
  await expect(ben.getByText('CAM DREW')).toBeVisible()
  expect((await hostData(ana)).game.penaltyPile.length).toBe(20)

  // undo from the host tools puts the penalty back
  await ana.getByRole('button', { name: 'Host tools' }).click()
  await ana.getByRole('button', { name: 'Undo last move' }).click()
  await expect.poll(async () => (await hostData(ana)).game.penaltyPile.length).toBe(21)
})
