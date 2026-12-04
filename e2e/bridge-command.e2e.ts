// plays bridge command through the ui: five phones, secret roles, a vote, a full enact, play again and removing a player who left

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// reads the host's saved data straight from the host tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:bc:host')!))

// taps a button that makes a move, then waits like a person would before the next tap on that phone
const tap = async (page: Page, name: string | RegExp) => {
  await page.getByRole('button', { name, exact: typeof name === 'string' }).first().click()
  await page.waitForTimeout(450)
}

// closes the news pop up on a phone
const gotIt = async (page: Page) => {
  await page.getByRole('button', { name: 'Got it' }).click()
  await expect(page.getByRole('dialog', { name: 'What just happened' })).toHaveCount(0)
}

test('five players get secret roles, enact a directive, play again and lose a player who left', async ({ context }) => {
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
  for (const p of [ben, cam, dee, eve]) await tap(p, "I'm ready")
  await expect(ana.getByText('4 of 5 players ready')).toBeVisible()
  await tap(ana, "I'm ready")

  // ana is captain and nominates ben, the others wait
  await expect(ben.getByText(/Ana \(Captain\) is picking a First Officer/)).toBeVisible()
  await expect(ana.getByRole('button', { name: /^Ana/ })).toBeDisabled()
  await ana.getByRole('button', { name: /^Ben/ }).click()
  await tap(ana, 'Put Ben up for the vote')

  // votes stay hidden until the last one is in
  for (const p of [ana, ben, cam, dee]) await tap(p, 'Yes')
  await expect(eve.getByText('4 of 5 voted')).toBeVisible()
  await expect(eve.getByText('Vote passed')).toHaveCount(0)
  await tap(eve, 'No')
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
  await tap(ana, 'Scrap it and pass 2 to Ben')

  // ben privately sees 2 and enacts the crew one
  await expect(dee.getByText(/Ben \(First Officer\) is picking a directive to enact/)).toBeVisible()
  await ben.getByRole('button', { name: /Tap to show your 2 directives/ }).click()
  await expect(ben.getByRole('button', { name: /directive/ })).toHaveCount(2)
  await expect(ana.getByRole('button', { name: /Crew directive/ })).toHaveCount(0)
  await ben.getByRole('button', { name: /Crew directive/ }).click()
  await tap(ben, 'Enact it')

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

  // play again: the new game's news shows from its very first vote
  await ana.getByRole('button', { name: 'Menu and host tools' }).click()
  await ana.getByRole('button', { name: 'Play again' }).click()
  // a confirm ignores taps for a moment after it opens, like a person would wait
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: 'Yes, deal new roles' }).click()
  for (const p of everyone) await tap(p, "I'm ready")
  const byName: Record<string, Page> = { Ana: ana, Ben: ben, Cam: cam, Dee: dee, Eve: eve }
  const fresh = (await hostData(ana)).game
  const nameOf = (id: string) => fresh.players.find((p: { id: string }) => p.id === id).name as string
  const captain = nameOf(fresh.captainId)
  const officer = Object.keys(byName).find((n) => n !== captain)!
  await byName[captain].getByRole('button', { name: new RegExp(`^${officer}`) }).click()
  await tap(byName[captain], `Put ${officer} up for the vote`)
  for (const p of everyone) await tap(p, 'Yes')
  for (const p of everyone) {
    await expect(p.getByText('Vote passed')).toBeVisible()
    await gotIt(p)
  }

  // the host takes out a player who left, everyone else hears about it
  const officerId = fresh.players.find((p: { name: string }) => p.name === officer).id
  const leaver = fresh.players.find((p: { id: string; name: string }) => p.id !== fresh.captainId && p.id !== officerId && p.name !== 'Ana' && fresh.roles[p.id] !== 'traitor').name as string
  await ana.getByRole('button', { name: 'Menu and host tools' }).click()
  await ana.getByRole('button', { name: 'Remove a player who left' }).click()
  await ana.getByRole('dialog').getByRole('button', { name: new RegExp(`^${leaver}`) }).click()
  await ana.getByRole('button', { name: `Yes, remove ${leaver}` }).click()
  for (const p of everyone.filter((x) => x !== byName[leaver])) {
    await expect(p.getByText(`${leaver} left and is out of the game. Their role stays secret.`)).toBeVisible()
    await gotIt(p)
  }
  await expect(byName[leaver].getByText(/The host took you out of the game/).first()).toBeVisible()
  expect((await hostData(ana)).game.players.find((p: { name: string }) => p.name === leaver).left).toBe(true)
})
