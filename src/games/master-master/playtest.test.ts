// bot playtest, seats bots that play hundreds of full games with random legal moves
// and checks the game never breaks after every single action

import { describe, expect, it } from 'vitest'
import { buildRuleDeck, createGame, reduce } from './engine'
import type { Action, GameState, Mode } from './engine'

// tiny seeded random for the bots themselves
function bot(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// picks a random legal move the way a real table might play
function nextAction(s: GameState, r: () => number): Action | null {
  const live = s.players.filter((p) => !p.out)
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]

  // anyone with a pending pick resolves it first
  const c = s.choices[0]
  if (c) {
    if (c.kind === 'lucky') return { type: 'pass', playerId: c.playerId, targetId: pick(live.filter((p) => p.id !== c.playerId)).id }
    if (c.kind === 'bonus') return { type: 'swap', playerId: c.playerId, slot: r() < 0.5 ? 0 : 1 }
    return { type: 'write', playerId: c.playerId, text: 'Bot rule' }
  }

  // sometimes a master master call happens and someone loses it
  const callers = live.filter((p) => p.masters.some((m) => m.card.key === 'master-master'))
  if (callers.length && r() < 0.08) return { type: 'personal', playerId: pick(live).id, callerId: pick(callers).id }

  // often someone messes up and takes a penalty
  if (r() < 0.45) return { type: 'penalty', playerId: pick(live).id }

  // otherwise the turn moves along
  const cur = s.players[s.turn]
  if (s.drawn) return { type: 'done', playerId: s.drawn.playerId, targetId: pick(live).id, word: 'pickle' }
  return { type: 'draw', playerId: cur.id }
}

// everything that must always be true mid game
function check(s: GameState, ruleTotal: number) {
  const held = s.players.reduce((n, p) => n + p.masters.length, 0)
  // all 44 draw cards are somewhere
  expect(s.drawPile.length + s.discard.length + held + (s.drawn ? 1 : 0)).toBe(44)
  // every rule card is somewhere and only one personal rule exists
  expect(s.rulePile.length + 2 + (s.personal ? 1 : 0)).toBe(ruleTotal)
  // nobody who is out still holds cards or has the turn
  for (const p of s.players.filter((x) => x.out)) {
    expect(p.masters).toHaveLength(0)
    expect(s.personal?.playerId).not.toBe(p.id)
  }
  if (!s.winners) expect(s.players[s.turn].out).toBe(false)
  // counts never go negative, and nobody holds two of the same master
  for (const p of s.players) {
    expect(p.penalties).toBeGreaterThanOrEqual(0)
    const keys = p.masters.map((m) => m.card.key)
    expect(new Set(keys).size).toBe(keys.length)
  }
}

describe('bot playtest', () => {
  it('plays 600 full games across every player count, limit and mode without breaking', () => {
    let games = 0
    for (let seed = 1; seed <= 600; seed++) {
      const r = bot(seed)
      const n = 3 + (seed % 8)
      const mode: Mode = seed % 3 === 0 ? 'fewest' : 'elimination'
      const limit = 1 + (seed % 15)
      const custom = seed % 2 ? [{ id: 'c1', text: 'Custom rule' }] : []
      let s = createGame({
        players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })),
        mode, limit, seed, customRules: custom,
      })
      const ruleTotal = buildRuleDeck(custom).length

      // play until someone wins, with a hard cap so a stuck game fails loudly
      let steps = 0
      while (!s.winners && steps < 5000) {
        const a = nextAction(s, r)
        if (!a) break
        s = reduce(s, a)
        check(s, ruleTotal)
        steps++
      }

      expect(s.winners, `seed ${seed} never finished`).not.toBeNull()
      if (mode === 'elimination') {
        // last two standing, both still in
        expect(s.winners!.length).toBeLessThanOrEqual(2)
        for (const id of s.winners!) expect(s.players.find((p) => p.id === id)!.out).toBe(false)
      } else {
        // fewest mode winners really have the lowest count
        const min = Math.min(...s.players.map((p) => p.penalties))
        for (const id of s.winners!) expect(s.players.find((p) => p.id === id)!.penalties).toBe(min)
      }
      games++
    }
    expect(games).toBe(600)
  }, 120_000)
})
