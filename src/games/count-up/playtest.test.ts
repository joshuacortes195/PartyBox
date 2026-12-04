// bot playtest, seats bots that play hundreds of full games with random legal (and some stale) moves
// and checks the game never breaks after every single action

import { describe, expect, it } from 'vitest'
import { START, createGame, hostRemove, lowestHeld, reduce } from './engine'
import type { Action, GameState } from './engine'
import { countUp } from './module'

// after this many mistakes on one level the bots stop guessing and play it clean
const MAX_TRIES = 3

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

  // sometimes an old star move shows up from a stale phone (should be ignored)
  if (r() < 0.02) return [{ type: 'suggest' } as unknown as Action, pick(s.players).id]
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
  // once a level has gone wrong a few times the table slows down and gets it right
  const low = lowestHeld(s)
  const sharp = s.levelMistakes >= MAX_TRIES || r() < care
  const who = sharp ? holding.find((p) => p.hand[0] === low)! : pick(holding)
  return [{ type: 'play', card: who.hand[0] }, who.id]
}

// everything that must always be true mid game
function check(s: GameState, before: GameState, a: Action) {
  const n = s.players.length
  const held = s.players.flatMap((p) => p.hand)
  const all = [...held, ...s.pile]
  // no card shows up twice anywhere
  expect(new Set(all).size).toBe(all.length)
  // every card dealt on this deal is in a hand or on the pile (unless the game just ended)
  // cards of someone the host took out are thrown out, so only count exactly when nobody left this deal
  if (s.phase !== 'won' && !s.notice.length) expect(all.length).toBe(n * s.level)
  if (s.phase !== 'won') expect(all.length).toBeLessThanOrEqual((n + s.notice.length) * s.level)
  // the pile only goes up, so every card still held is above the top
  for (let i = 1; i < s.pile.length; i++) expect(s.pile[i]).toBeGreaterThan(s.pile[i - 1])
  const top = s.pile[s.pile.length - 1] ?? 0
  for (const c of held) expect(c).toBeGreaterThan(top)
  // hands stay sorted and counts match
  for (const p of s.players) {
    expect(p.hand).toEqual([...p.hand].sort((x, y) => x - y))
    expect(p.count).toBe(p.hand.length)
  }
  // progress is never lost: the level only goes up, by one at a time, and stays in range
  expect(s.level).toBeGreaterThanOrEqual(before.level)
  expect(s.level - before.level).toBeLessThanOrEqual(1)
  expect(s.level).toBeLessThanOrEqual(s.lastLevel)
  // the mistake counts only grow, and only together
  expect(s.mistakes).toBeGreaterThanOrEqual(before.mistakes)
  expect(s.mistakes - before.mistakes).toBeLessThanOrEqual(1)
  expect(s.levelMistakes).toBeLessThanOrEqual(s.mistakes)
  // a mistake re-deals the same level: back to focus with full hands and an empty pile
  if (s.mistakes > before.mistakes) {
    expect(s.level).toBe(before.level)
    expect(s.levelMistakes).toBe(before.levelMistakes + 1)
    expect(s.phase).toBe('focus')
    expect(s.pile).toEqual([])
    for (const p of s.players) expect(p.hand).toHaveLength(s.level)
    expect(s.event?.lower.length).toBeGreaterThan(0)
  }
  // a new level starts its try count over
  if (s.level > before.level) expect(s.levelMistakes).toBe(0)
  // there's no losing, only focus, play or won (stopped only comes from the host removing players)
  expect(['focus', 'play', 'won']).toContain(s.phase)
  // play only happens when unlocked
  if (a.type === 'play' && before.phase !== 'play') expect(s).toBe(before)
  // the public copy never carries a card someone still holds
  const pub = countUp.hide!(s).pub
  for (const p of pub.players) expect(p.hand).toEqual([])
}

describe('bot playtest', () => {
  it('plays 600 full games across every table size, every one ends in a win unless removals leave one player', () => {
    const wins = { 2: 0, 3: 0, 4: 0 } as Record<number, number>
    let mistakes = 0
    // games that ended with one player left, and wins after someone was removed
    let stopped = 0
    let wonShort = 0
    for (let seed = 1; seed <= 600; seed++) {
      const r = bot(seed)
      const n = 2 + (seed % 3)
      // some tables are sharp, some are sloppy, so plenty of mistakes get played out
      const care = [0.5, 0.97, 1][seed % 3 === 0 ? 2 : seed % 2]
      let s = createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })) }, seed)

      // play until the game ends, with a hard cap so a stuck game fails loudly
      // every fifth table has phones die at random moments, the host (p0) never goes
      const dropping = seed % 5 === 0
      let removed = 0
      let steps = 0
      while (s.phase !== 'won' && s.phase !== 'stopped' && steps < 20000) {
        if (dropping && r() < 0.01) {
          const gone = s.players.filter((p) => p.id !== 'p0')
          const who = gone[Math.floor(r() * gone.length)]
          const next = hostRemove(s, who.id)
          expect(next, `seed ${seed} step ${steps} remove ${who.id} was refused`).not.toBe(s)
          removed++
          // they're gone, nobody waits on them, the level and the levels to win stay put
          expect(next.players.some((p) => p.id === who.id)).toBe(false)
          expect(next.focused).not.toContain(who.id)
          expect(next.lastLevel).toBe(START[n].levels)
          expect(next.level).toBeGreaterThanOrEqual(s.level)
          expect(next.mistakes).toBe(s.mistakes)
          // down to one player is the only way it stops
          expect(next.phase === 'stopped').toBe(next.players.length === 1)
          if (next.phase !== 'stopped') check(next, s, { type: 'focus' })
          s = next
          steps++
          continue
        }
        const [a, from] = nextMove(s, r, care)
        const next = reduce(s, a, from)
        check(next, s, a)
        s = next
        steps++
      }
      expect(s.players.length).toBe(n - removed)
      if (s.phase === 'stopped') {
        stopped++
        continue
      }
      expect(s.phase, `seed ${seed} never finished`).toBe('won')
      // the win only comes after the last level for this table size
      expect(s.level).toBe(START[n].levels)
      wins[n]++
      if (removed) wonShort++
      mistakes += s.mistakes
    }
    expect(wins[2] + wins[3] + wins[4] + stopped).toBe(600)
    // removals really happen, some tables finish anyway and some run out of players
    expect(stopped).toBeGreaterThan(0)
    expect(wonShort).toBeGreaterThan(0)
    for (const n of [2, 3, 4]) expect(wins[n]).toBeGreaterThan(0)
    // mistakes and re-deals really happen along the way
    expect(mistakes).toBeGreaterThan(0)
  }, 120_000)
})
