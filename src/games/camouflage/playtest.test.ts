// bot playtest, seats bots that play hundreds of full games with random legal moves
// and checks the game never breaks after every single action

import { describe, expect, it } from 'vitest'
import { GOAL_POINTS, GRID_SIZE, cluePlayer, createGame, hide, hostRemove, inPlay, reduce, tieBreaker } from './engine'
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
  // only players still in get to move
  const live = inPlay(s)
  switch (s.phase) {
    case 'peek':
      return [pick(live.filter((p) => !s.ready.includes(p.id))).id, { type: 'ready' }]
    case 'clues':
      return [cluePlayer(s)!, { type: 'said' }]
    case 'vote': {
      const voter = pick(live.filter((p) => !s.voted.includes(p.id))).id
      return [voter, { type: 'vote', target: pick(live.filter((p) => p.id !== voter)).id }]
    }
    case 'tiebreak':
      return [tieBreaker(s)!, { type: 'pick', target: pick(s.tied) }]
    case 'guess': {
      const open = Array.from({ length: GRID_SIZE }, (_, i) => i).filter((i) => !s.guesses.includes(i))
      return [s.hiderId!, { type: 'guess', index: pick(open) }]
    }
    case 'result':
      return [pick(live).id, { type: 'next' }]
    default:
      throw new Error('no move in phase ' + s.phase)
  }
}

// everything that must always be true mid game
function check(s: GameState, prev: GameState) {
  // exactly one hider, and a word in the grid
  expect(s.players.filter((p) => p.id === s.hiderId)).toHaveLength(1)
  expect(s.word).toBeGreaterThanOrEqual(0)
  expect(s.word).toBeLessThan(GRID_SIZE)
  // scores only move when a round is scored, and only by one of the 3 allowed patterns
  const delta = Object.fromEntries(s.players.map((p) => [p.id, s.scores[p.id] - prev.scores[p.id]]))
  const moved = Object.values(delta).some((d) => d !== 0)
  if (moved) {
    expect(prev.phase === 'vote' || prev.phase === 'tiebreak' || prev.phase === 'guess').toBe(true)
    const hider = s.hiderId!
    const others = inPlay(s).filter((p) => p.id !== hider).map((p) => delta[p.id])
    // players who left never score
    for (const p of s.players) if (p.left) expect(delta[p.id]).toBe(0)
    const ok =
      (s.outcome === 'escaped' && delta[hider] === 2 && others.every((d) => d === 0)) ||
      (s.outcome === 'guessed' && delta[hider] === 1 && others.every((d) => d === 0)) ||
      (s.outcome === 'missed' && delta[hider] === 0 && others.every((d) => d === 2))
    expect(ok, JSON.stringify({ delta, outcome: s.outcome })).toBe(true)
  }
  // nobody passes 5 points by more than one round's worth before the game stops
  for (const p of s.players) expect(s.scores[p.id]).toBeLessThanOrEqual(GOAL_POINTS + 1)
  // nobody ever votes for themselves
  for (const [from, to] of Object.entries(s.votes)) expect(from).not.toBe(to)
  // the public copy never holds the word or the hider before they're revealed
  const { pub, secrets } = hide(s)
  if (s.phase !== 'guess' && s.phase !== 'result' && s.phase !== 'over') {
    expect(pub.word).toBeNull()
    expect(pub.hiderId).toBeNull()
  }
  // the hider never gets the word, and the word is only out once the round is over
  expect(secrets[s.hiderId!].word).toBeUndefined()
  if (s.phase !== 'result' && s.phase !== 'over') expect(pub.word).toBeNull()
  // nobody who left votes, gets voted for, is waited on or wins
  for (const p of s.players.filter((x) => x.left)) {
    expect(s.ready).not.toContain(p.id)
    if (s.phase === 'vote') {
      expect(s.voted).not.toContain(p.id)
      expect(Object.values(s.votes)).not.toContain(p.id)
    }
    expect(s.tied).not.toContain(p.id)
    expect(s.winners).not.toContain(p.id)
  }
  // a round only gets called off when the hider left
  if (s.outcome === 'off') expect(playerById(s, s.hiderId)!.left).toBe(true)
  // the game keeps going only with 3 or more still in
  if (s.phase !== 'over') expect(inPlay(s).length).toBeGreaterThanOrEqual(3)
}

const playerById = (s: GameState, id: string | null) => s.players.find((p) => p.id === id)

describe('bot playtest', () => {
  it('plays 600 full games across 3 to 8 players without breaking', () => {
    const outcomes: Record<string, number> = {}
    const counts: Record<number, number> = {}
    let removed = 0
    let tooFew = 0
    for (let seed = 1; seed <= 600; seed++) {
      const r = bot(seed)
      const n = 3 + (seed % 6)
      counts[n] = (counts[n] ?? 0) + 1
      let s = createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), goal: 'five', seed })

      // play until someone wins, with a hard cap so a stuck game fails loudly
      let steps = 0
      while (s.phase !== 'over' && steps < 5000) {
        // every third game the host sometimes takes out a random player who isn't them
        if (seed % 3 === 0 && r() < 0.02) {
          const out = inPlay(s).filter((p) => p.id !== 'p0')
          const next = hostRemove(s, out[Math.floor(r() * out.length)].id)
          expect(next).not.toBe(s)
          check(next, s)
          removed++
          if (next.outcome === 'off' && s.outcome !== 'off') outcomes.off = (outcomes.off ?? 0) + 1
          s = next
          steps++
          continue
        }
        const [from, a] = nextAction(s, r)
        const next = reduce(s, a, from)
        expect(next, `seed ${seed} step ${steps} ${JSON.stringify(a)} was refused`).not.toBe(s)
        check(next, s)
        if (next.outcome && !s.outcome) outcomes[next.outcome] = (outcomes[next.outcome] ?? 0) + 1
        // a new round is dealt by the last hider
        if (s.phase === 'result' && !playerById(s, s.hiderId)!.left) expect(next.dealerId).toBe(s.hiderId)
        s = next
        steps++
      }

      // the game ends in first to 5 or with too few left, and the winners are the top scorers still in
      expect(s.phase, `seed ${seed} never finished`).toBe('over')
      const top = Math.max(...inPlay(s).map((p) => s.scores[p.id]))
      if (s.endReason === 'too-few') tooFew++
      else expect(top).toBeGreaterThanOrEqual(GOAL_POINTS)
      expect(s.winners.length).toBeGreaterThan(0)
      for (const w of s.winners) expect(s.scores[w]).toBe(top)
      expect(s.winners).toEqual(inPlay(s).filter((p) => s.scores[p.id] === top).map((p) => p.id))
    }
    // every player count and every way a round ends shows up
    expect(Object.keys(counts).sort()).toEqual(['3', '4', '5', '6', '7', '8'])
    expect(Object.keys(outcomes).sort()).toEqual(['escaped', 'guessed', 'missed', 'off'])
    // removals happened, and some games ran out of players
    expect(removed).toBeGreaterThan(50)
    expect(tooFew).toBeGreaterThan(0)
  }, 120_000)
})
