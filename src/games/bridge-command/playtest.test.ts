// bot playtest, seats bots that play hundreds of full games with random legal moves
// and checks the game never breaks after every single action

import { describe, expect, it } from 'vitest'
import { DECK_CREW, DECK_MUTINY, createGame, hide, hostRemove, ineligibleReason, living, reduce, vetoUnlocked } from './engine'
import type { Action, GameState } from './engine'

// tiny seeded random for the bots themselves
function bot(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// picks whoever has to move next and a random legal move for them
function nextAction(s: GameState, r: () => number): [string, Action] {
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]
  const cap = s.captainId
  const others = living(s).filter((p) => p.id !== cap)
  switch (s.phase) {
    case 'reveal':
      return [pick(s.players.filter((p) => !s.ready.includes(p.id))).id, { type: 'ready' }]
    case 'nominate':
      return [cap, { type: 'nominate', target: pick(s.players.filter((p) => !ineligibleReason(s, p.id))).id }]
    case 'vote':
      // yes a bit more often so games actually pass directives
      return [pick(living(s).filter((p) => !(p.id in s.votes))).id, { type: 'vote', yes: r() < 0.6 }]
    case 'discard':
      return [cap, { type: 'discard', index: Math.floor(r() * 3) }]
    case 'enact':
      if (vetoUnlocked(s) && !s.vetoRefused && r() < 0.3) return [s.officerId!, { type: 'veto' }]
      return [s.officerId!, { type: 'enact', index: Math.floor(r() * 2) }]
    case 'veto':
      return [cap, { type: 'vetoAnswer', agree: r() < 0.5 }]
    case 'power':
      if (s.power === 'scan' && !s.powerTarget) return [cap, { type: 'scan', target: pick(others.filter((p) => !s.scanned.includes(p.id))).id }]
      if (s.power === 'pick') return [cap, { type: 'pick', target: pick(others).id }]
      if (s.power === 'eject') return [cap, { type: 'eject', target: pick(others).id }]
      return [cap, { type: 'done' }]
    default:
      throw new Error('no move in phase ' + s.phase)
  }
}

// everything that must always be true mid game
function check(s: GameState, n: number, removed: number) {
  // all 17 directives are somewhere, 6 crew and 11 mutiny
  const all = [...s.draw, ...s.discard, ...s.hand]
  expect(all.length + s.crew + s.mutiny).toBe(17)
  expect(all.filter((c) => c === 'crew').length + s.crew).toBe(DECK_CREW)
  expect(all.filter((c) => c === 'mutiny').length + s.mutiny).toBe(DECK_MUTINY)
  // public counts match the hidden piles
  expect(s.drawCount).toBe(s.draw.length)
  // tracks stay in their limits
  expect(s.crew).toBeLessThanOrEqual(5)
  expect(s.mutiny).toBeLessThanOrEqual(6)
  expect(s.failed).toBeLessThan(3)
  // only living players have voted
  for (const id of Object.keys(s.votes)) expect(s.players.find((p) => p.id === id)!.ejected).toBe(false)
  // the captain is always aboard, and enough players stay aboard to play
  if (s.phase !== 'over') expect(s.players.find((p) => p.id === s.captainId)!.ejected).toBe(false)
  if (s.phase !== 'over') expect(living(s).length).toBeGreaterThanOrEqual(Math.max(3, n - 2 - removed))
  // outside of a hand there are always 3 to draw while the game is on
  if (!['discard', 'enact', 'veto', 'over'].includes(s.phase)) expect(s.draw.length).toBeGreaterThanOrEqual(3)
  // the public copy never holds the traitor's or mutineers' names
  if (s.phase !== 'over') expect(JSON.stringify(hide(s).pub)).not.toMatch(/traitor|mutineer/)
}

describe('bot playtest', () => {
  it('plays 600 full games across every player count without breaking', () => {
    const ends: Record<string, number> = {}
    for (let seed = 1; seed <= 600; seed++) {
      const r = bot(seed)
      const n = 5 + (seed % 6)
      let s = createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), seed })

      // play until someone wins, with a hard cap so a stuck game fails loudly
      let steps = 0
      let removed = 0
      // every 7th game the host sometimes takes out a player who left
      const leavers = seed % 7 === 0
      while (s.phase !== 'over' && steps < 3000) {
        if (leavers && r() < 0.03) {
          const gone = living(s)[Math.floor(r() * living(s).length)].id
          const next = hostRemove(s, gone)
          expect(next, `seed ${seed} step ${steps} remove ${gone} was refused`).not.toBe(s)
          s = next
          removed++
        } else {
          const [from, a] = nextAction(s, r)
          const next = reduce(s, a, from)
          expect(next, `seed ${seed} step ${steps} ${JSON.stringify(a)} was refused`).not.toBe(s)
          s = next
        }
        check(s, n, removed)
        steps++
      }
      // only a game where someone left can end with nobody winning
      if (!leavers) expect(s.winner).not.toBe(null)

      expect(s.phase, `seed ${seed} never finished`).toBe('over')
      ends[s.winReason!] = (ends[s.winReason!] ?? 0) + 1
    }
    // every way to end shows up across 600 games, the leaver ones included
    expect(Object.keys(ends).sort()).toEqual(['crew-directives', 'mutiny-directives', 'too-few', 'traitor-ejected', 'traitor-elected', 'traitor-left'])
  }, 120_000)
})
