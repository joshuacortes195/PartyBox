// plays secret names through the ui: four phones, two squads, a private key, clues, guesses, a flag and the trap

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { WORD_BANK } from '../src/games/secret-names/words'
import { MIN_WORD_PX, wordStyle } from '../src/games/secret-names/ui/look'
import { holdOn } from './hold'

// reads the host's saved data straight from the host tab
const hostData = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb:sn:host')!))

// taps a button that makes a move, then waits like a person would, since the game ignores taps for a moment after a move
const move = async (page: Page, name: string) => {
  await page.getByRole('button', { name }).click()
  await page.waitForTimeout(450)
}

// puts every bank word into a copy of a real card in the grid and returns the ones that don't fit on one line
const wordsThatWrap = (page: Page, grid: string) => page.evaluate(async ({ grid, words }) => {
  await document.fonts.ready
  const box = document.querySelector(grid)!
  const bad: string[] = []
  for (const { w, fontSize, letterSpacing } of words) {
    // a copy of the first card with this word in it, sitting in the same grid column width
    const cell = box.firstElementChild!.cloneNode(true) as HTMLElement
    const text = cell.matches('[data-word]') ? cell : cell.querySelector('[data-word]') as HTMLElement
    text.textContent = w
    cell.style.fontSize = `${fontSize}px`
    cell.style.letterSpacing = letterSpacing ?? ''
    box.appendChild(cell)
    // more than one line box means the word broke
    const range = document.createRange()
    range.selectNodeContents(text)
    const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
    if (lines !== 1 || text.scrollWidth > cell.clientWidth) bad.push(w)
    cell.remove()
  }
  return bad
}, { grid, words: WORD_BANK.map((w) => ({ w, ...wordStyle(w) })) })

// a known key: orange 0-8, teal 9-16, bystanders 17-23, trap 24
const KEY = [...Array(9).fill('orange'), ...Array(8).fill('teal'), ...Array(7).fill('bystander'), 'trap']

test('two squads play a turn each, a clue gets flagged and the trap ends it', async ({ context }) => {
  // the host takes the first seat on their own phone
  const ana = await context.newPage()
  await ana.setViewportSize({ width: 390, height: 844 })
  await ana.goto('/games/secret-names/host')
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Take a seat' }).click()
  await expect(ana.getByRole('heading', { name: 'Squads' })).toBeVisible()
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
  const everyone = [ana, ben, cam, dee]
  await expect(ana.getByText('4 joined')).toBeVisible()

  // new players fill the smaller squad: ana and cam orange, ben and dee teal
  const orange = ana.getByRole('region', { name: 'Orange squad' })
  const teal = ana.getByRole('region', { name: 'Teal squad' })
  await expect(orange.getByRole('button', { name: 'Move Cam to Teal squad' })).toBeVisible()
  await expect(teal.getByRole('button', { name: 'Move Dee to Orange squad' })).toBeVisible()
  // tapping a name moves them, three on one side blocks the start
  await ana.getByRole('button', { name: 'Move Dee to Orange squad' }).click()
  await expect(ana.getByRole('button', { name: 'Teal squad needs a clue giver and at least 1 guesser' })).toBeDisabled()
  await ana.getByRole('button', { name: 'Move Dee to Teal squad' }).click()
  // ana gives clues for orange, ben for teal
  await orange.getByRole('button', { name: 'Ana', exact: true }).click()
  await teal.getByRole('button', { name: 'Ben', exact: true }).click()
  await ana.getByRole('button', { name: 'Start the game' }).click()

  // fix the key and make orange start so the test knows what's where
  await expect(ana.getByText('Key card, Clue givers only')).toBeVisible()
  await ana.evaluate((key) => {
    const h = JSON.parse(localStorage.getItem('pb:sn:host')!)
    Object.assign(h.game, { key, starter: 'orange', turn: 'orange' })
    localStorage.setItem('pb:sn:host', JSON.stringify(h))
  }, KEY)
  await ana.reload()
  const words: string[] = (await hostData(ana)).game.words
  const W = (i: number) => words[i].toUpperCase()
  // wait until every phone has the fixed board
  await expect(ben.getByText(/Ana is giving the Orange squad a clue/)).toBeVisible()
  for (const p of [cam, dee]) await expect(p.getByText(/Waiting for Ana, the Orange squad Clue giver/)).toBeVisible()

  // guessers never get the key, clue givers only after the privacy gate
  for (const p of [cam, dee]) {
    await expect(p.getByText('Key card, Clue givers only')).toHaveCount(0)
    await expect(p.getByRole('img', { name: /Trap|Bystander/ })).toHaveCount(0)
    await expect(p.getByRole('img', { name: /, Orange word/ })).toHaveCount(0)
  }
  await expect(ben.getByRole('img', { name: /Trap/ })).toHaveCount(0)
  await ben.getByRole('button', { name: 'Show me the key' }).click()
  await expect(ben.getByRole('img', { name: /, Trap/ })).toHaveCount(1)
  await expect(ben.getByRole('img', { name: /, Teal word/ })).toHaveCount(8)
  // every bank word fits on one line in a key cell and a board card on a 360 wide phone, and none is tiny
  expect(Math.min(...WORD_BANK.map((w) => wordStyle(w).fontSize))).toBeGreaterThanOrEqual(MIN_WORD_PX)
  expect(await wordsThatWrap(ben, '[data-key-grid]')).toEqual([])
  expect(await wordsThatWrap(cam, '[data-board]')).toEqual([])
  await ana.getByRole('button', { name: 'Show me the key' }).click()
  await expect(ana.getByRole('img', { name: /, Orange word/ })).toHaveCount(9)
  // covering the key hides it again
  await ben.getByRole('button', { name: 'Cover the key' }).click()
  await expect(ben.getByRole('img', { name: /, Trap/ })).toHaveCount(0)

  // a board word is refused as a clue, with the reason
  await ana.getByLabel('Your clue, one word').fill(` ${words[3]} `)
  await expect(ana.getByText(`${W(3)} is still on the board, so it can't be the clue.`)).toBeVisible()
  await ana.getByLabel('Your clue, one word').fill('fruit')
  await ana.getByRole('button', { name: '1', exact: true }).click()
  await move(ana, 'Send FRUIT 1')

  // every phone shows the clue and 2 guesses
  for (const p of everyone) await expect(p.getByText('FRUIT 1', { exact: true })).toBeVisible()
  await expect(cam.getByText('2 of 2', { exact: true })).toBeVisible()
  // the other squad can't guess and end turn needs a guess first
  await expect(dee.getByRole('button', { name: words[0], exact: true })).toHaveCount(0)
  await expect(cam.getByRole('button', { name: 'End our turn (make 1 guess first)' })).toBeDisabled()

  // cam picks an orange word, with a confirm step
  await cam.getByRole('button', { name: words[0], exact: true }).click()
  await move(cam, `Guess ${W(0)}`)
  await expect(dee.getByText(`Cam picked ${W(0)}: their own word.`)).toBeVisible()
  await expect(cam.getByText(`You picked ${W(0)}: your own word.`)).toBeVisible()
  await expect(cam.getByText('8 left', { exact: true })).toHaveCount(2)
  await expect(cam.getByText('1 of 2', { exact: true })).toBeVisible()
  // then a bystander, which ends the turn
  await cam.getByRole('button', { name: words[20], exact: true }).click()
  await move(cam, `Guess ${W(20)}`)
  await expect(dee.getByText(`Cam picked ${W(20)}: a Bystander. Turn ends.`)).toBeVisible()
  await expect(dee.getByText(/Waiting for Ben, the Teal squad Clue giver/)).toBeVisible()

  // teal's turn: ben gives a clue with no limit, dee finds a teal word
  await ben.getByLabel('Your clue, one word').fill('skyward')
  await ben.getByRole('button', { name: '0', exact: true }).click()
  await move(ben, 'Send SKYWARD 0')
  await expect(dee.getByText('No limit', { exact: true })).toBeVisible()
  await dee.getByRole('button', { name: words[9], exact: true }).click()
  await move(dee, `Guess ${W(9)}`)
  await expect(dee.getByText('7 left', { exact: true })).toBeVisible()

  // ana flags teal's clue, the turn ends and she turns over an orange word for free
  await ana.getByRole('button', { name: 'Flag the clue' }).click()
  // one way out of the flag sheet, not two
  await expect(ana.getByRole('dialog').getByRole('button', { name: 'Cancel' })).toHaveCount(0)
  // the flag sheet ignores taps for a moment after it opens
  await ana.waitForTimeout(450)
  await move(ana, 'Yes, flag the clue')
  await expect(dee.getByText('Ana flagged the Teal squad clue. Their turn is over.')).toBeVisible()
  // orange is the one acting during the free reveal, so it gets the up now marker
  await expect(dee.getByRole('region', { name: 'Words left' }).getByText('Up now')).toHaveCount(1)
  await expect(dee.locator('section[aria-label="Words left"] > div').first().getByText('Up now')).toBeVisible()
  await expect(dee.getByRole('button', { name: words[10], exact: true })).toHaveCount(0)
  await ana.getByRole('button', { name: `${words[1]}, Orange word` }).click()
  await move(ana, `Turn over ${W(1)}`)
  await expect(cam.getByText(`Ana turned over ${W(1)} for free.`)).toBeVisible()
  await expect(cam.getByText('7 left', { exact: true })).toHaveCount(2)

  // back to orange, cam hits the trap and teal wins
  await ana.getByLabel('Your clue, one word').fill('danger')
  await ana.getByRole('button', { name: '2', exact: true }).click()
  await move(ana, 'Send DANGER 2')
  await cam.getByRole('button', { name: words[24], exact: true }).click()
  await move(cam, `Guess ${W(24)}`)
  for (const p of everyone) {
    await expect(p.getByRole('heading', { name: 'Teal squad wins' })).toBeVisible()
    await expect(p.getByText(`Orange squad picked the Trap: ${W(24)}.`)).toBeVisible()
    // the whole key now shows on every phone
    await expect(p.getByRole('img', { name: /, Bystander/ })).toHaveCount(7)
    // the game over screen says who won, so no move line on top of it
    await expect(p.getByText(`Cam picked ${W(24)}`)).toHaveCount(0)
  }

  // the host deals a new board and teal starts this time
  await ana.getByRole('button', { name: 'Play again' }).click()
  await expect(dee.getByText(/Waiting for Ben, the Teal squad Clue giver/)).toBeVisible()
  const g = (await hostData(ana)).game
  expect(g.starter).toBe('teal')
  expect(g.key.filter((k: string) => k === 'teal')).toHaveLength(9)
  expect(new Set(g.words).size).toBe(25)
})

test('the host removes a Clue giver who left, the next teammate gets the key, then a squad runs out of guessers', async ({ context }) => {
  // the host takes the first seat on their own phone
  const ana = await context.newPage()
  await ana.setViewportSize({ width: 390, height: 844 })
  await ana.goto('/games/secret-names/host')
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Take a seat' }).click()
  await expect(ana.getByRole('heading', { name: 'Squads' })).toBeVisible()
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
  await expect(ana.getByText('5 joined')).toBeVisible()

  // ana and cam on orange, ben, dee and eve on teal, ana and ben give clues
  const orange = ana.getByRole('region', { name: 'Orange squad' })
  const teal = ana.getByRole('region', { name: 'Teal squad' })
  if (await orange.getByRole('button', { name: 'Move Eve to Teal squad' }).count()) await ana.getByRole('button', { name: 'Move Eve to Teal squad' }).click()
  await expect(teal.getByRole('button', { name: 'Move Eve to Orange squad' })).toBeVisible()
  await orange.getByRole('button', { name: 'Ana', exact: true }).click()
  await teal.getByRole('button', { name: 'Ben', exact: true }).click()
  await ana.getByRole('button', { name: 'Start the game' }).click()

  // fix the key and make teal start, so it's ben's turn to give a clue
  await expect(ana.getByText('Key card, Clue givers only')).toBeVisible()
  await ana.evaluate((key) => {
    const h = JSON.parse(localStorage.getItem('pb:sn:host')!)
    Object.assign(h.game, { key, starter: 'teal', turn: 'teal' })
    localStorage.setItem('pb:sn:host', JSON.stringify(h))
  }, KEY)
  await ana.reload()
  for (const p of [cam, dee, eve]) await expect(p.getByText(/Waiting for Ben, the Teal squad Clue giver/)).toBeVisible()
  await expect(dee.getByText('Key card, Clue givers only')).toHaveCount(0)

  // ben's phone died, the host picks him and confirms
  await ana.getByRole('button', { name: 'Menu and host tools' }).click()
  await ana.getByRole('button', { name: 'Remove a player who left' }).click()
  // the host can't remove themselves
  await expect(ana.getByRole('button', { name: /Ana \(you\)/ })).toBeDisabled()
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: /^Ben/ }).click()
  await ana.waitForTimeout(450)
  await holdOn(ana, 'Hold to remove Ben')

  // every phone gets the notice, dee is told it's her now
  for (const p of [ana, cam, eve]) await expect(p.getByText('Ben left the game. Dee is the new Teal Clue giver.')).toBeVisible()
  await expect(dee.getByText("Ben left the game. You're the new Teal Clue giver.")).toBeVisible()
  await expect(ben.getByText(/The host took you out of this game/)).toBeVisible()
  // dee gets the key behind the privacy gate, eve and cam don't
  await expect(dee.getByText('Key card, Clue givers only')).toBeVisible()
  await expect(dee.getByRole('img', { name: /, Trap/ })).toHaveCount(0)
  await dee.getByRole('button', { name: 'Show me the key' }).click()
  await expect(dee.getByRole('img', { name: /, Trap/ })).toHaveCount(1)
  for (const p of [cam, eve]) {
    await expect(p.getByText('Key card, Clue givers only')).toHaveCount(0)
    await expect(p.getByRole('img', { name: /Trap|Bystander/ })).toHaveCount(0)
    await expect(p.getByText(/Waiting for Dee, the Teal squad Clue giver/)).toBeVisible()
  }

  // dee gives the teal clue and eve can guess
  await dee.getByLabel('Your clue, one word').fill('skyward')
  await dee.getByRole('button', { name: '1', exact: true }).click()
  await move(dee, 'Send SKYWARD 1')
  await expect(eve.getByText('Clue from Dee')).toBeVisible()
  await expect(eve.getByText('2 of 2', { exact: true })).toBeVisible()

  // eve's phone dies too, teal has nobody left to guess and orange wins
  await ana.getByRole('button', { name: 'Menu and host tools' }).click()
  await ana.getByRole('button', { name: 'Remove a player who left' }).click()
  await ana.waitForTimeout(450)
  await ana.getByRole('button', { name: /^Eve/ }).click()
  await ana.waitForTimeout(450)
  await holdOn(ana, 'Hold to remove Eve')
  for (const p of [ana, cam, dee]) {
    await expect(p.getByRole('heading', { name: 'Orange squad wins' })).toBeVisible()
    await expect(p.getByText('Eve left the game. Teal squad has nobody left to guess.')).toBeVisible()
    // the whole key now shows on every phone
    await expect(p.getByRole('img', { name: /, Bystander/ })).toHaveCount(7)
  }
  // teal is down to one, so a new board needs setup first
  await expect(ana.getByRole('button', { name: 'Play again' })).toHaveCount(0)
  await expect(ana.getByText('Each squad needs 2 players for a new board. Go back to setup to change the squads.')).toBeVisible()
})
