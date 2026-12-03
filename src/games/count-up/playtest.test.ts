// bot playtest, seats bots that play hundreds of full games with random legal (and some stale) moves
// and checks the game never breaks after every single action

import { describe, expect, it } from 'vitest'
import { MAX_LIVES, MAX_STARS, createGame, lowestHeld, reduce } from './engine'
import type { Action, GameState } from './engine'
import { countUp } from './module'

// tiny seeded random for the bots themselves
function bot(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// picks who does what next, the way a real table might
function nextMove(s: GameState, r: () => number, care: number): [Action, string] {
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]
  const holding = s.players.filter((p) => p.hand.length)

  // an open vote gets answered, mostly yes
  if (s.vote) {
    const waiting = s.players.filter((p) => !s.vote!.agreed.includes(p.id))
    return [{ type: 'vote', agree: r() < 0.75 }, pick(waiting).id]
  }
  // sometimes someone asks for a star, even when there are none (should be ignored)
  if (r() < 0.04) return [{ type: 'suggest' }, pick(s.players).id]
  // focus pauses: someone not focused yet taps, now and then a repeat tap or an early play
  if (s.phase === 'focus') {
    if (r() < 0.1 && holding.length) return [{ type: 'play', card: holding[0].hand[0] }, holding[0].id]
    const waiting = s.players.filter((p) => !s.focused.includes(p.id))
    return [{ type: 'focus' }, r() < 0.1 ? pick(s.players).id : pick(waiting).id]
  }
  // a stale tap: a card that isn't the player's lowest any more
  if (r() < 0.05) {
    const p = pick(s.players)
    return [{ type: 'play', card: p.hand[1] ?? s.pile[s.pile.length - 1] ?? 1 }, p.id]
  }
  // careful bots play the true lowest card, careless ones play whoever moves first
  const low = lowestHeld(s)
  const who = r() < care ? holding.find((p) => p.hand[0] === low)! : pick(holding)
  return [{ type: 'play', card: who.hand[0] }, who.id]
}

// everything that must always be true mid game
function check(s: GameState, before: GameState, a: Action) {
  const n = s.players.length
  const held = s.players.flatMap((p) => p.hand)
  const all = [...held, ...s.pile, ...s.gone.map((t) => t.card)]
  // no card shows up twice anywhere
  expect(new Set(all).size).toBe(all.length)
  // every card dealt this level is in a hand, on the pile or thrown out (unless the game just ended)
  if (s.phase !== 'won') expect(all.length).toBe(n * s.level)
  // the pile only goes up, so every card still held is above the top
  for (let i = 1; i < s.pile.length; i++) expect(s.pile[i]).toBeGreaterThan(s.pile[i - 1])
  const top = s.pile[s.pile.length - 1] ?? 0
  for (const c of held) expect(c).toBeGreaterThan(top)
  // hands stay sorted and counts match
  for (const p of s.players) {
    expect(p.hand).toEqual([...p.hand].sort((x, y) => x - y))
    expect(p.count).toBe(p.hand.length)
  }
  // lives and stars stay inside the caps
  expect(s.lives).toBeGreaterThanOrEqual(0)
  expect(s.lives).toBeLessThanOrEqual(MAX_LIVES)
  expect(s.stars).toBeGreaterThanOrEqual(0)
  expect(s.stars).toBeLessThanOrEqual(MAX_STARS)
  if (s.phase !== 'lost') expect(s.lives).toBeGreaterThan(0)
  // play only happens when unlocked
  if (a.type === 'play' && (before.phase !== 'play' || before.vote)) expect(s).toBe(before)
  // the public copy never carries a card someone still holds
  const pub = countUp.hide!(s).pub
  for (const p of pub.players) expect(p.hand).toEqual([])
}

describe('bot playtest', () => {
  it('plays 600 full games across every table size and every one ends in a win or a loss', () => {
    const ends = { won: 0, lost: 0 }
    for (let seed = 1; seed <= 600; seed++) {
      const r = bot(seed)
      const n = 2 + (seed % 3)
      // some tables are sharp, some are sloppy, so both wins and losses get played out
      const care = [0.5, 0.97, 1][seed % 3 === 0 ? 2 : seed % 2]
      let s = createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })) }, seed)

      // play until the game ends, with a hard cap so a stuck game fails loudly
      let steps = 0
      while (s.phase !== 'won' && s.phase !== 'lost' && steps < 20000) {
        const [a, from] = nextMove(s, r, care)
        const next = reduce(s, a, from)
        check(next, s, a)
        s = next
        steps++
      }
      expect(s.phase === 'won' || s.phase === 'lost', `seed ${seed} never finished`).toBe(true)
      ends[s.phase as 'won' | 'lost']++
    }
    expect(ends.won + ends.lost).toBe(600)
    // both endings really happen
    expect(ends.won).toBeGreaterThan(0)
    expect(ends.lost).toBeGreaterThan(0)
  }, 120_000)
})
