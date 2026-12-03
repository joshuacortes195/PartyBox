// plays the first round of bridge command through the ui: five phones, secret roles, a vote and a full enact

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// reads the host's saved data straight from the host tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:bc:host')!))

// closes the news pop up on a phone
const gotIt = async (page: Page) => {
  await page.getByRole('button', { name: 'Got it' }).click()
  await expect(page.getByRole('dialog', { name: 'What just happened' })).toHaveCount(0)
}

test('five players get secret roles, vote in a command team and enact a directive', async ({ context }) => {
  // the host takes the first seat on their own phone
  const ana = await context.newPage()
  await ana.setViewportSize({ width: 390, height: 844 })
  await ana.goto('/games/bridge-command/host')
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Take a seat' }).click()
  await expect(ana.getByRole('heading', { name: 'Crew aboard' })).toBeVisible()
  const { code } = await hostData(ana)

  // four phones join with the code
  const phones: Page[] = []
  for (const name of ['Ben', 'Cam', 'Dee', 'Eve']) {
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
  const [ben, cam, dee, eve] = phones
  const everyone = [ana, ...phones]
  await expect(ana.getByText('5 seated')).toBeVisible()

  // start, then fix the roles, the captain and the top of the deck so the test knows what comes next
  await ana.getByRole('button', { name: 'Start the game' }).click()
  await expect(ana.getByRole('heading', { name: 'Your secret role' })).toBeVisible()
  await ana.evaluate(() => {
    const h = JSON.parse(localStorage.getItem('pb:bc:host')!)
    const [a, b, c, d, e] = h.lobby.map((p: { id: string }) => p.id)
    h.game.roles = { [a]: 'crew', [b]: 'crew', [c]: 'traitor', [d]: 'mutineer', [e]: 'crew' }
    h.game.captainId = a
    // crew, mutiny, mutiny on top, the rest left as they were
    const rest = h.game.draw as string[]
    for (const card of ['crew', 'mutiny', 'mutiny']) rest.splice(rest.indexOf(card), 1)
    h.game.draw = ['crew', 'mutiny', 'mutiny', ...rest]
    localStorage.setItem('pb:bc:host', JSON.stringify(h))
  })
  await ana.reload()

  // each phone shows only its own role, behind a cover
  await expect(cam.getByText('You are the Traitor')).toHaveCount(0)
  await cam.getByRole('button', { name: /Tap to show your role/ }).click()
  await expect(cam.getByText('You are the Traitor')).toBeVisible()
  // with 5 players the traitor knows the mutineer
  await expect(cam.getByText('Dee')).toBeVisible()
  await dee.getByRole('button', { name: /Tap to show your role/ }).click()
  await expect(dee.getByText('You are a Mutineer')).toBeVisible()
  await ben.getByRole('button', { name: /Tap to show your role/ }).click()
  await expect(ben.getByText('You are Loyal Crew')).toBeVisible()
  // crew see nobody else's role
  for (const p of [ben, eve, ana]) {
    await expect(p.getByText('You are the Traitor')).toHaveCount(0)
    await expect(p.getByText('You are a Mutineer')).toHaveCount(0)
  }

  // the game waits until all five are ready
  for (const p of [ben, cam, dee, eve]) await p.getByRole('button', { name: "I'm ready" }).click()
  await expect(ana.getByText('4 of 5 players ready')).toBeVisible()
  await ana.getByRole('button', { name: "I'm ready" }).click()

  // ana is captain and nominates ben, the others wait
  await expect(ben.getByText(/Ana \(Captain\) is picking a First Officer/)).toBeVisible()
  await expect(ana.getByRole('button', { name: /^Ana/ })).toBeDisabled()
  await ana.getByRole('button', { name: /^Ben/ }).click()
  await ana.getByRole('button', { name: 'Put Ben up for the vote' }).click()

  // votes stay hidden until the last one is in
  for (const p of [ana, ben, cam, dee]) await p.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(eve.getByText('4 of 5 voted')).toBeVisible()
  await expect(eve.getByText('Vote passed')).toHaveCount(0)
  await eve.getByRole('button', { name: 'No', exact: true }).click()
  for (const p of everyone) {
    await expect(p.getByText('Vote passed')).toBeVisible()
    await gotIt(p)
  }

  // ana privately sees 3 and scraps a mutiny one, nobody else sees any directive
  await expect(cam.getByText(/Ana \(Captain\) is picking a directive to scrap/)).toBeVisible()
  await ana.getByRole('button', { name: /Tap to show your 3 directives/ }).click()
  await expect(ana.getByRole('button', { name: /directive/ })).toHaveCount(3)
  for (const p of phones) await expect(p.getByText(/Mutiny directive|Crew directive/)).toHaveCount(0)
  await ana.getByRole('button', { name: /Mutiny directive/ }).first().click()
  await ana.getByRole('button', { name: 'Scrap it and pass 2 to Ben' }).click()

  // ben privately sees 2 and enacts the crew one
  await expect(dee.getByText(/Ben \(First Officer\) is picking a directive to enact/)).toBeVisible()
  await ben.getByRole('button', { name: /Tap to show your 2 directives/ }).click()
  await expect(ben.getByRole('button', { name: /directive/ })).toHaveCount(2)
  await expect(ana.getByRole('button', { name: /Crew directive/ })).toHaveCount(0)
  await ben.getByRole('button', { name: /Crew directive/ }).click()
  await ben.getByRole('button', { name: 'Enact it' }).click()

  // everyone hears about it, the crew track moves and ben is the next captain
  for (const p of everyone) {
    await expect(p.getByText('A Crew directive was enacted.')).toBeVisible()
    await gotIt(p)
    await expect(p.getByText('Crew 1/5')).toBeVisible()
  }
  await expect(ana.getByText(/Ben \(Captain\) is picking a First Officer/)).toBeVisible()
  const g = (await hostData(ana)).game
  expect(g.crew).toBe(1)
  expect(g.draw.length + g.discard.length + g.crew + g.mutiny).toBe(17)
})
