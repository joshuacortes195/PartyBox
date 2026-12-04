// bot playtest, seats bots that play hundreds of full games with random legal moves
// and checks the game never breaks after every single action

import { describe, expect, it } from 'vitest'
import { BOARD_SIZE, createGame, hide, hostRemove, isGiver, other, reduce, wordsFor } from './engine'
import type { Action, GameState, Kind, Player, Squad } from './engine'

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
  const down = s.revealed.map((k, i) => (k === null ? i : -1)).filter((i) => i >= 0)
  switch (s.phase) {
    case 'clue':
      return [s.givers[s.turn], { type: 'clue', word: `hint${Math.floor(r() * 100)}`, number: Math.floor(r() * 5) }]
    case 'guess': {
      const flagger = s.givers[other(s.turn)]
      if (r() < 0.04) return [flagger, { type: 'flag' }]
      const guessers = s.players.filter((p) => p.squad === s.turn && !isGiver(s, p.id))
      if (s.guessesMade > 0 && r() < 0.2) return [pick(guessers).id, { type: 'endTurn' }]
      return [pick(guessers).id, { type: 'guess', index: pick(down) }]
    }
    case 'freeReveal': {
      const q = s.players.find((p) => p.id === s.flagger)!.squad
      return [s.flagger!, { type: 'freeReveal', index: pick(down.filter((i) => s.key[i] === q)) }]
    }
    default:
      throw new Error('no move in phase ' + s.phase)
  }
}

// moves that must always be refused, tried now and then mid game
function illegal(s: GameState, r: () => number): [string, Action][] {
  const down = s.revealed.findIndex((k) => k === null)
  const up = s.revealed.findIndex((k) => k !== null)
  const otherGuesser = s.players.find((p) => p.squad === other(s.turn) && !isGiver(s, p.id))!.id
  const moves: [string, Action][] = [
    [otherGuesser, { type: 'guess', index: down }],
    [s.givers[s.turn], { type: 'guess', index: down }],
    [s.givers[other(s.turn)], { type: 'clue', word: 'nope', number: 1 }],
    ['stranger', { type: 'endTurn' }],
  ]
  // a board word is never a clue
  if (s.phase === 'clue') moves.push([s.givers[s.turn], { type: 'clue', word: s.words[down].toUpperCase(), number: Math.floor(r() * 9) }])
  if (up >= 0) moves.push([s.players[0].id, { type: 'guess', index: up }])
  return moves
}

// everything that must always be true mid game
function check(s: GameState) {
  // 25 different words
  expect(s.words).toHaveLength(BOARD_SIZE)
  expect(new Set(s.words).size).toBe(BOARD_SIZE)
  // revealed counts never go past what the key holds
  const count = (list: (Kind | null)[], k: Kind) => list.filter((x) => x === k).length
  for (const k of ['orange', 'teal', 'bystander', 'trap'] as Kind[]) expect(count(s.revealed, k)).toBeLessThanOrEqual(count(s.key, k))
  for (const q of ['orange', 'teal'] as Squad[]) expect(count(s.key, q)).toBe(wordsFor(s, q))
  // every revealed card matches the key
  s.revealed.forEach((k, i) => k !== null && expect(k).toBe(s.key[i]))
  // a winner only when it's over, and exactly one
  if (s.phase === 'over') expect(['orange', 'teal']).toContain(s.winner)
  else expect(s.winner).toBeNull()
  // the public copy never holds the key mid game
  if (s.phase !== 'over') expect(hide(s).pub.key).toEqual([])
  if (s.phase !== 'over') {
    for (const q of ['orange', 'teal'] as Squad[]) {
      // every squad still has its clue giver seated and at least one guesser
      expect(s.players.find((p) => p.id === s.givers[q])?.squad).toBe(q)
      expect(s.players.filter((p) => p.squad === q).length).toBeGreaterThanOrEqual(2)
    }
    // only the two seated clue givers get the key
    expect(Object.keys(hide(s).secrets).sort()).toEqual([s.givers.orange, s.givers.teal].sort())
    // a free reveal always belongs to a seated clue giver
    if (s.phase === 'freeReveal') expect(isGiver(s, s.flagger!)).toBe(true)
  }
}

describe('bot playtest', () => {
  it('plays 600 full games across every player count without breaking', () => {
    const ends: Record<string, number> = {}
    let removals = 0
    for (let seed = 1; seed <= 600; seed++) {
      const r = bot(seed)
      const n = 4 + (seed % 9)
      // squads split as evenly as possible, givers left on random
      const players: Player[] = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, squad: i % 2 ? 'teal' : 'orange' }))
      let s = createGame({ players, givers: { orange: null, teal: null }, hostId: 'p0', seed })
      check(s)

      // play until someone wins, with a hard cap so a stuck game fails loudly
      let steps = 0
      while (s.phase !== 'over' && steps < 500) {
        // every third game the host now and then removes someone whose phone died
        if (seed % 3 === 0 && r() < 0.03) {
          const out = s.players.filter((p) => p.id !== s.hostId)
          const gone = out[Math.floor(r() * out.length)].id
          const next = hostRemove(s, gone)
          expect(next, `seed ${seed} remove ${gone} was refused`).not.toBe(s)
          expect(next.players.some((p) => p.id === gone)).toBe(false)
          s = next
          check(s)
          removals++
          if (s.phase === 'over') break
        }
        if (r() < 0.1) for (const [from, a] of illegal(s, r)) expect(reduce(s, a, from), `seed ${seed} illegal ${JSON.stringify(a)}`).toBe(s)
        const [from, a] = nextAction(s, r)
        const next = reduce(s, a, from)
        expect(next, `seed ${seed} step ${steps} ${JSON.stringify(a)} was refused`).not.toBe(s)
        s = next
        check(s)
        steps++
      }

      expect(s.phase, `seed ${seed} never finished`).toBe('over')
      ends[s.winReason!] = (ends[s.winReason!] ?? 0) + 1
    }
    // every way to win shows up, removals included
    expect(Object.keys(ends).sort()).toEqual(['left', 'trap', 'words'])
    expect(removals).toBeGreaterThan(50)
  }, 120_000)
})
