// unit tests for every count up rule

import { describe, expect, it } from 'vitest'
import { DECK_SIZE, START, createGame, hostRemove, reduce } from './engine'
import type { Action, GameState } from './engine'
import { countUp } from './module'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`)
const game = (n: number, seed = 1) => createGame({ players: ids(n).map((id) => ({ id, name: id.toUpperCase() })) }, seed)

// sets exact hands for a test, keeps the counts right
function stack(s: GameState, hands: number[][], extra: Partial<GameState> = {}): GameState {
  return { ...s, ...extra, players: s.players.map((p, i) => ({ ...p, hand: [...hands[i]].sort((a, b) => a - b), count: hands[i].length })) }
}

// everyone taps focused
const focusAll = (s: GameState) => s.players.reduce((g, p) => reduce(g, { type: 'focus' }, p.id), s)
const hand = (s: GameState, id: string) => s.players.find((p) => p.id === id)!.hand
const act = (s: GameState, a: Action, from: string) => reduce(s, a, from)

// clears the current level in one clean play
const clear = (s: GameState) => act(focusAll(stack(s, s.players.map((_, i) => (i === 0 ? [1] : [])))), { type: 'play', card: 1 }, 'p0')

// checks a fresh deal: right hand sizes, no card twice, all inside the deck, sorted
function expectFreshDeal(s: GameState, level: number) {
  const all = s.players.flatMap((p) => p.hand)
  expect(new Set(all).size).toBe(all.length)
  for (const c of all) expect(c >= 1 && c <= DECK_SIZE).toBe(true)
  for (const p of s.players) {
    expect(p.hand).toHaveLength(level)
    expect(p.count).toBe(level)
    expect(p.hand).toEqual([...p.hand].sort((a, b) => a - b))
  }
  expect(s.pile).toEqual([])
  expect(s.lastPlay).toBeNull()
  expect(s.phase).toBe('focus')
  expect(s.focused).toEqual([])
}

describe('dealing', () => {
  it('deals unique cards from a 100 card deck, hand size equals the level, sorted', () => {
    for (const n of [2, 3, 4]) {
      for (const level of [1, 5, START[n].levels]) {
        let s = game(n, level * 7 + n)
        // jump to the level by clearing hands until we get there
        while (s.level < level) s = clear(s)
        expectFreshDeal(s, level)
      }
    }
  })

  it('starts with the right number of levels for each table size and no mistakes', () => {
    expect(game(2).lastLevel).toBe(12)
    expect(game(3).lastLevel).toBe(10)
    expect(game(4).lastLevel).toBe(8)
    const s = game(3)
    expect([s.level, s.levelMistakes, s.mistakes]).toEqual([1, 0, 0])
    expect(s.pile).toEqual([])
  })

  it('a new shuffle each level, pile starts empty', () => {
    let s = focusAll(stack(game(2), [[5], [9]]))
    s = act(act(s, { type: 'play', card: 5 }, 'p0'), { type: 'play', card: 9 }, 'p1')
    expect(s.level).toBe(2)
    expect(s.cleared).toBe(1)
    expect(s.pile).toEqual([])
    expect(s.phase).toBe('focus')
  })
})

describe('focus', () => {
  it('locks play until everyone is focused', () => {
    let s = stack(game(3), [[10], [20], [30]])
    expect(act(s, { type: 'play', card: 10 }, 'p0')).toBe(s)
    s = act(s, { type: 'focus' }, 'p0')
    s = act(s, { type: 'focus' }, 'p1')
    expect(s.phase).toBe('focus')
    expect(act(s, { type: 'play', card: 10 }, 'p0')).toBe(s)
    // focusing twice does nothing
    expect(act(s, { type: 'focus' }, 'p0')).toBe(s)
    s = act(s, { type: 'focus' }, 'p2')
    expect(s.phase).toBe('play')
    expect(act(s, { type: 'play', card: 10 }, 'p0').pile).toEqual([10])
  })

  it('ignores players who are not seated', () => {
    const s = game(2)
    expect(act(s, { type: 'focus' }, 'nobody')).toBe(s)
  })
})

describe('playing', () => {
  it('only the lowest card in your hand can be played, a stale card is rejected', () => {
    const s = focusAll(stack(game(2), [[10, 40], [50, 60]]))
    expect(act(s, { type: 'play', card: 40 }, 'p0')).toBe(s)
    expect(act(s, { type: 'play', card: 50 }, 'p0')).toBe(s)
    const next = act(s, { type: 'play', card: 10 }, 'p0')
    expect(hand(next, 'p0')).toEqual([40])
    expect(next.lastPlay).toEqual({ playerId: 'p0', card: 10 })
    // the same tap arriving twice can't play the card again or the next one
    expect(act(next, { type: 'play', card: 10 }, 'p0')).toBe(next)
  })

  it('two quick plays in the right order both land', () => {
    const s = focusAll(stack(game(3), [[10, 70], [20, 80], [30, 90]]))
    const a = act(act(s, { type: 'play', card: 10 }, 'p0'), { type: 'play', card: 20 }, 'p1')
    expect(a.pile).toEqual([10, 20])
    expect(a.mistakes).toBe(0)
    expect(a.phase).toBe('play')
  })

  it('two quick plays in the wrong order: a mistake, then the stale play is rejected', () => {
    const s = focusAll(stack(game(3), [[10, 70], [20, 80], [30, 90]]))
    const b = act(s, { type: 'play', card: 20 }, 'p1')
    expect(b.mistakes).toBe(1)
    expect(b.phase).toBe('focus')
    // p0's tap on 10 arrives after the re-deal, during the focus pause
    expect(act(b, { type: 'play', card: 10 }, 'p0')).toBe(b)
    // and once play is back on, 10 is only playable if the new deal happened to make it p0's lowest
    const c = focusAll(b)
    if (hand(c, 'p0')[0] !== 10) expect(act(c, { type: 'play', card: 10 }, 'p0')).toBe(c)
  })

  it('the same player tapping twice fast only plays one card', () => {
    const s = focusAll(stack(game(2), [[10, 11], [50]]))
    const once = act(s, { type: 'play', card: 10 }, 'p0')
    expect(act(once, { type: 'play', card: 10 }, 'p0')).toBe(once)
    expect(once.pile).toEqual([10])
  })

  it('rejects junk actions, including the old star moves', () => {
    const s = focusAll(stack(game(2), [[10], [50]]))
    expect(act(s, { type: 'play' } as unknown as Action, 'p0')).toBe(s)
    expect(act(s, { type: 'nope' } as unknown as Action, 'p0')).toBe(s)
    expect(act(s, { type: 'suggest' } as unknown as Action, 'p0')).toBe(s)
    expect(act(s, { type: 'vote', agree: true } as unknown as Action, 'p0')).toBe(s)
    expect(reduce(s, null as unknown as Action, 'p0')).toBe(s)
  })
})

describe('mistakes', () => {
  it('records who played what and every lower card still out, with who held it', () => {
    const s = focusAll(stack(game(4), [[60, 95], [5, 12, 70], [30, 61], [20, 40, 99]], { level: 3, pile: [2] }))
    const m = act(s, { type: 'play', card: 60 }, 'p0')
    expect(m.event).toEqual({
      playerId: 'p0', card: 60, level: 3, tryNo: 1, seq: m.seq,
      lower: [
        { playerId: 'p1', card: 5 }, { playerId: 'p1', card: 12 }, { playerId: 'p3', card: 20 },
        { playerId: 'p2', card: 30 }, { playerId: 'p3', card: 40 },
      ],
    })
  })

  it('re-deals the same level with the right hand sizes and no duplicates', () => {
    for (const n of [2, 3, 4]) {
      for (const level of [1, 4, START[n].levels]) {
        let s = game(n, 50 + level)
        while (s.level < level) s = clear(s)
        // the last player holds the 1, p0 plays a high card first
        const hands = s.players.map((_, i) => (i === 0 ? [99] : i === n - 1 ? [1] : [50]))
        s = focusAll(stack(s, hands))
        const m = act(s, { type: 'play', card: 99 }, 'p0')
        expect(m.level).toBe(level)
        expectFreshDeal(m, level)
      }
    }
  })

  it('keeps progress: same level, counts go up, then the next level resets the try count', () => {
    let s = game(3)
    s = clear(clear(clear(s)))
    expect(s.level).toBe(4)
    // two mistakes on level 4
    for (let i = 1; i <= 2; i++) {
      s = act(focusAll(stack(s, [[90], [10], [20]])), { type: 'play', card: 90 }, 'p0')
      expect(s.level).toBe(4)
      expect(s.levelMistakes).toBe(i)
      expect(s.mistakes).toBe(i)
      expect(s.event?.tryNo).toBe(i)
    }
    // clearing it moves on, total stays and the level count starts over
    s = clear(s)
    expect([s.level, s.levelMistakes, s.mistakes]).toEqual([5, 0, 2])
    expect(s.event).toBeNull()
  })

  it('the mistake stays up on the focus screen until everyone focuses again', () => {
    let s = act(focusAll(stack(game(2), [[50, 90], [10, 95]])), { type: 'play', card: 50 }, 'p0')
    expect(s.event?.playerId).toBe('p0')
    s = act(s, { type: 'focus' }, 'p0')
    expect(s.event).not.toBeNull()
    s = act(s, { type: 'focus' }, 'p1')
    expect(s.phase).toBe('play')
    expect(s.event).toBeNull()
  })

  it('a mistake that would empty every hand still re-deals, it never clears the level', () => {
    const s = focusAll(stack(game(2), [[50], [10]]))
    const m = act(s, { type: 'play', card: 50 }, 'p0')
    expect(m.level).toBe(1)
    expect(m.cleared).toBeNull()
    expectFreshDeal(m, 1)
  })

  it('there is no lose state, even after lots of mistakes', () => {
    let s = game(2)
    for (let i = 0; i < 50; i++) {
      s = act(focusAll(stack(s, [[90], [10]])), { type: 'play', card: 90 }, 'p0')
      expect(s.phase).toBe('focus')
    }
    expect([s.level, s.mistakes, s.levelMistakes]).toEqual([1, 50, 50])
    // and the table can still go on to win
    while (s.phase !== 'won') s = clear(s)
    expect(s.mistakes).toBe(50)
  })
})

describe('winning', () => {
  it('wins after the last level for every table size', () => {
    for (const n of [2, 3, 4]) {
      let s = game(n)
      let levels = 0
      while (s.phase !== 'won') { s = clear(s); levels++ }
      expect(levels).toBe(START[n].levels)
      expect(s.level).toBe(START[n].levels)
      expect(s.phase).toBe('won')
      // nothing moves after the win
      expect(act(s, { type: 'focus' }, 'p0')).toBe(s)
    }
  })

  it('clearing a level before the last one never wins', () => {
    const s = clear(stack(game(4), [[1], [], [], []], { level: 7 }))
    expect(s.phase).toBe('focus')
    expect(s.level).toBe(8)
  })
})

describe('secrets', () => {
  it('hide() never leaks a hand, and each phone only gets its own', () => {
    const s = focusAll(stack(game(3, 99), [[11, 47], [58, 72], [83, 96]]))
    const { pub, secrets } = countUp.hide!(s)
    const text = JSON.stringify(pub)
    for (const c of [11, 47, 58, 72, 83, 96]) expect(text).not.toContain(`${c}`)
    expect(pub.players.map((p) => p.count)).toEqual([2, 2, 2])
    expect(pub.seed).toBe(0)
    expect(secrets).toEqual({ p0: [11, 47], p1: [58, 72], p2: [83, 96] })
    // p1's phone sees its own hand and nobody else's
    const mine = countUp.reveal!(pub, secrets.p1, 'p1')
    expect(mine.players.map((p) => p.hand)).toEqual([[], [58, 72], []])
  })

  it('hides hands in a real dealt game and after a re-deal', () => {
    for (const n of [2, 3, 4]) {
      const s = game(n, 1234 + n)
      for (const g of [s, act(focusAll(stack(s, s.players.map((_, i) => (i === 0 ? [99] : [1 + i])))), { type: 'play', card: 99 }, 'p0')]) {
        const { pub, secrets } = countUp.hide!(g)
        for (const p of pub.players) expect(p.hand).toEqual([])
        for (const p of g.players) expect(secrets[p.id]).toEqual(p.hand)
      }
      expect(countUp.undo).toBe(false)
    }
  })
})

describe('removing a player who left', () => {
  it('during focus: their cards are thrown out and they stop holding up the focus gate', () => {
    let s = stack(game(3), [[20, 40], [34, 71], [55, 90]], { level: 2 })
    s = act(s, { type: 'focus' }, 'p0')
    s = hostRemove(s, 'p1')
    expect(s.players.map((p) => p.id)).toEqual(['p0', 'p2'])
    expect(s.notice).toEqual([{ id: 'p1', name: 'P1', cards: [34, 71], seq: s.seq }])
    expect(s.gone.map((g) => g.name)).toEqual(['P1'])
    expect(s.phase).toBe('focus')
    // the last one still to focus unlocks play
    s = act(s, { type: 'focus' }, 'p2')
    expect(s.phase).toBe('play')
    expect(s.level).toBe(2)
    // their old phone can't do anything now
    expect(act(s, { type: 'play', card: 34 }, 'p1')).toBe(s)
  })

  it('during focus: if everyone left was already focused, play starts', () => {
    let s = stack(game(3), [[20], [34], [55]])
    s = act(act(s, { type: 'focus' }, 'p0'), { type: 'focus' }, 'p2')
    s = hostRemove(s, 'p1')
    expect(s.phase).toBe('play')
    expect(s.focused).toEqual(['p0', 'p2'])
  })

  it('during play: play carries on at the same level and the counts stay right', () => {
    let s = focusAll(stack(game(3), [[10, 60], [34, 71], [55, 90]], { level: 2 }))
    s = act(s, { type: 'play', card: 10 }, 'p0')
    s = hostRemove(s, 'p1')
    expect(s.phase).toBe('play')
    expect(s.level).toBe(2)
    expect(s.pile).toEqual([10])
    expect(s.notice[0].cards).toEqual([34, 71])
    expect(s.mistakes).toBe(0)
  })

  it('a removal that would have caused a mistake: their lower card no longer counts', () => {
    let s = focusAll(stack(game(3), [[50], [20], [80]]))
    s = hostRemove(s, 'p1')
    s = act(s, { type: 'play', card: 50 }, 'p0')
    expect(s.mistakes).toBe(0)
    expect(s.pile).toEqual([50])
  })

  it('a removal that empties the last hands clears the level, and the next deal uses the players left', () => {
    let s = focusAll(stack(game(3), [[10, 20], [30, 40], [5, 6]], { level: 2 }))
    for (const [c, who] of [[5, 'p2'], [6, 'p2'], [10, 'p0'], [20, 'p0']] as const) s = act(s, { type: 'play', card: c }, who)
    s = hostRemove(s, 'p1')
    expect(s.level).toBe(3)
    expect(s.cleared).toBe(2)
    expect(s.phase).toBe('focus')
    expect(s.players).toHaveLength(2)
    for (const p of s.players) expect(p.hand).toHaveLength(3)
    // the notice still says what got thrown out
    expect(s.notice[0].cards).toEqual([30, 40])
    // levels to win stay what they were at the start
    expect(s.lastLevel).toBe(START[3].levels)
  })

  it('the notice goes away on the next deal', () => {
    let s = focusAll(stack(game(3), [[50], [20], [80]]))
    s = hostRemove(s, 'p1')
    s = act(s, { type: 'play', card: 80 }, 'p2')
    expect(s.mistakes).toBe(1)
    expect(s.notice).toEqual([])
    expect(s.gone).toHaveLength(1)
    for (const p of s.players) expect(p.hand).toHaveLength(1)
  })

  it('down to 1 player ends the game with no win', () => {
    let s = focusAll(stack(game(2), [[10], [20]]))
    s = hostRemove(s, 'p1')
    expect(s.phase).toBe('stopped')
    expect(s.players.map((p) => p.id)).toEqual(['p0'])
    // nothing moves after that
    expect(act(s, { type: 'play', card: 10 }, 'p0')).toBe(s)
    expect(hostRemove(s, 'p0')).toBe(s)
  })

  it('ignores unknown players, a second remove and a finished game', () => {
    const s = game(3)
    expect(hostRemove(s, 'nobody')).toBe(s)
    const once = hostRemove(s, 'p2')
    expect(hostRemove(once, 'p2')).toBe(once)
    let won = game(2)
    while (won.phase !== 'won') won = clear(won)
    expect(hostRemove(won, 'p1')).toBe(won)
    expect(countUp.hostRemove).toBeDefined()
  })

  it('the public copy keeps hands secret after a removal', () => {
    const s = hostRemove(focusAll(stack(game(3), [[11, 47], [58, 72], [83, 96]], { level: 2 })), 'p1')
    const text = JSON.stringify(countUp.hide!(s).pub)
    for (const c of [11, 47, 83, 96]) expect(text).not.toContain(`${c}`)
  })
})
