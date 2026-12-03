// bot playtest, seats bots that play hundreds of full games with random legal (and some illegal) moves
// and checks the game never breaks after every single action

import { describe, expect, it } from 'vitest'
import { COOP_DECK, createGame, hide, isCaller, isGuesser, reduce } from './engine'
import type { Action, GameState, Team } from './engine'

// tiny seeded random for the bots themselves
function bot(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// picks who does what next, the way a real table might
function nextMove(s: GameState, r: () => number, clock: () => number): [Action, string, boolean] {
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]
  const anyone = pick(s.players).id
  // now and then a random player tries a random move (should be refused unless it happens to be legal)
  if (r() < 0.05) {
    const a = pick<Action>([{ type: 'clue', text: 'hi' }, { type: 'move', angle: r() * 180, at: clock() }, { type: 'lock' }, { type: 'call', side: 'left' }, { type: 'next' }])
    return [a, anyone, false]
  }
  const guessers = s.players.filter((p) => isGuesser(s, p.id))
  const callers = s.players.filter((p) => isCaller(s, p.id))
  switch (s.phase) {
    case 'peek':
      return [{ type: 'clue', text: r() < 0.5 ? '' : 'warm' }, s.tunerId, true]
    case 'guess':
      // the needle gets dragged a few times, then somebody locks, sometimes right on the target
      if (r() < 0.6) return [{ type: 'move', angle: r() * 200 - 10, at: clock() }, pick(guessers).id, false]
      return [{ type: 'lock', angle: r() < 0.25 ? s.target! : undefined }, pick(guessers).id, true]
    case 'call':
      return [{ type: 'call', side: r() < 0.5 ? 'left' : 'right' }, pick(callers).id, true]
    case 'reveal':
      return [{ type: 'next' }, anyone, true]
    default:
      throw new Error('no move in phase ' + s.phase)
  }
}

// everything that must always be true mid game
function check(prev: GameState, s: GameState, bonusCards: number) {
  // scores never go down
  expect(s.scores[0]).toBeGreaterThanOrEqual(prev.scores[0])
  expect(s.scores[1]).toBeGreaterThanOrEqual(prev.scores[1])
  // the needle and target stay on the dial
  expect(s.needle).toBeGreaterThanOrEqual(0)
  expect(s.needle).toBeLessThanOrEqual(180)
  expect(s.target!).toBeGreaterThanOrEqual(0)
  expect(s.target!).toBeLessThanOrEqual(180)
  // the tuner is always on the active team
  expect(s.players.find((p) => p.id === s.tunerId)!.team).toBe(s.active)
  if (s.mode === 'coop') {
    // every card played or still to come adds up to 7 plus the bonus cards
    expect(s.played + s.deckLeft).toBe(COOP_DECK + bonusCards)
    expect(s.scores[1]).toBe(0)
  } else {
    // nobody has won before the game is over, and the winner is ahead at the goal
    if (s.phase !== 'over') expect(s.winner).toBe(null)
  }
  // the public copy never holds the target before the reveal
  if (!['reveal', 'over'].includes(s.phase)) {
    const { pub, secrets } = hide(s)
    expect(pub.target).toBe(null)
    expect(Object.keys(secrets)).toEqual([s.tunerId])
  }
}

describe('bot playtest', () => {
  it('plays 600 full games across both modes and every table size without breaking', () => {
    const ends = { teams: 0, coop: 0, catchUps: 0, suddenDeath: 0, bullseyes: 0 }
    for (let seed = 1; seed <= 600; seed++) {
      const r = bot(seed)
      const coop = seed % 2 === 0
      // co-op from 2 to 8 players, teams from 4 to 12
      const n = coop ? 2 + (seed % 7) : 4 + (seed % 9)
      const ids = Array.from({ length: n }, (_, i) => `p${i}`)
      // a random but legal team split, at least 2 on each side
      const cut = 2 + Math.floor(r() * (n - 3))
      const teams = Object.fromEntries(ids.map((id, i) => [id, (i < cut ? 0 : 1) as Team]))
      const goal = 5 + Math.floor(r() * 16)
      let s = createGame({ players: ids.map((id) => ({ id, name: id })), mode: coop ? 'coop' : 'teams', teams, goal }, seed)
      expect(s.mode).toBe(coop ? 'coop' : 'teams')
      let t = 0
      const clock = () => ++t
      let bonusCards = 0
      let tied = false

      // play until it's over, with a hard cap so a stuck game fails loudly
      let steps = 0
      while (s.phase !== 'over' && steps < 20000) {
        const [a, from, mustWork] = nextMove(s, r, clock)
        const next = reduce(s, a, from)
        if (mustWork) expect(next, `seed ${seed} step ${steps} ${JSON.stringify(a)} was refused`).not.toBe(s)
        if (next !== s && next.result && next.result !== s.result) {
          if (next.result.extraCard) bonusCards++
          if (next.result.hit === 4) ends.bullseyes++
          if (next.result.catchUp) ends.catchUps++
          if (next.mode === 'teams' && next.scores[0] === next.scores[1] && next.scores[0] >= next.goal) tied = true
        }
        check(s, next, bonusCards)
        s = next
        steps++
      }

      expect(s.phase, `seed ${seed} never finished`).toBe('over')
      if (coop) {
        // co-op ends with the deck empty and a total
        expect(s.deckLeft).toBe(0)
        expect(s.played).toBe(COOP_DECK + bonusCards)
        expect(s.scores[0]).toBeGreaterThanOrEqual(0)
        ends.coop++
      } else {
        // teams end with one team ahead at or past the goal
        expect(s.winner).not.toBe(null)
        const w = s.winner!
        expect(s.scores[w]).toBeGreaterThanOrEqual(s.goal)
        expect(s.scores[w]).toBeGreaterThan(s.scores[w === 0 ? 1 : 0])
        ends.teams++
        if (tied) ends.suddenDeath++
      }
    }
    // both modes finish every time, and the rare rules come up
    expect(ends.teams).toBe(300)
    expect(ends.coop).toBe(300)
    expect(ends.catchUps).toBeGreaterThan(0)
    expect(ends.suddenDeath).toBeGreaterThan(0)
    expect(ends.bullseyes).toBeGreaterThan(0)
  }, 120_000)
})
