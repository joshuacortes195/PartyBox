// unit tests for every count up rule

import { describe, expect, it } from 'vitest'
import { DECK_SIZE, MAX_LIVES, MAX_STARS, START, createGame, reduce } from './engine'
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

describe('dealing', () => {
  it('deals unique cards from a 100 card deck, hand size equals the level, sorted', () => {
    for (const n of [2, 3, 4]) {
      for (const level of [1, 5, START[n].levels]) {
        let s = game(n, level * 7 + n)
        // jump to the level by clearing hands until we get there
        while (s.level < level) s = act(focusAll(stack(s, s.players.map((_, i) => (i === 0 ? [1] : [])))), { type: 'play', card: 1 }, 'p0')
        const all = s.players.flatMap((p) => p.hand)
        expect(new Set(all).size).toBe(all.length)
        for (const c of all) expect(c >= 1 && c <= DECK_SIZE).toBe(true)
        for (const p of s.players) {
          expect(p.hand).toHaveLength(level)
          expect(p.count).toBe(level)
          expect(p.hand).toEqual([...p.hand].sort((a, b) => a - b))
        }
      }
    }
  })

  it('starts with the right levels, lives and stars for each table size', () => {
    expect([game(2).lastLevel, game(2).lives, game(2).stars]).toEqual([12, 2, 1])
    expect([game(3).lastLevel, game(3).lives, game(3).stars]).toEqual([10, 3, 1])
    expect([game(4).lastLevel, game(4).lives, game(4).stars]).toEqual([8, 4, 1])
    expect(game(3).level).toBe(1)
    expect(game(3).pile).toEqual([])
  })

  it('a new shuffle each level, pile starts empty', () => {
    let s = focusAll(stack(game(2), [[5], [9]]))
    s = act(act(s, { type: 'play', card: 5 }, 'p0'), { type: 'play', card: 9 }, 'p1')
    expect(s.level).toBe(2)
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
    expect(a.lives).toBe(3)
    expect(a.phase).toBe('play')
  })

  it('two quick plays in the wrong order: a mistake, then the stale play is rejected', () => {
    const s = focusAll(stack(game(3), [[10, 70], [20, 80], [30, 90]]))
    const b = act(s, { type: 'play', card: 20 }, 'p1')
    expect(b.lives).toBe(2)
    expect(hand(b, 'p0')).toEqual([70])
    expect(b.phase).toBe('focus')
    // p0's tap on 10 arrives after it was thrown out
    expect(act(b, { type: 'play', card: 10 }, 'p0')).toBe(b)
    // and even once play is back on, 10 isn't theirs to play
    const c = focusAll(b)
    expect(act(c, { type: 'play', card: 10 }, 'p0')).toBe(c)
  })

  it('the same player tapping twice fast only plays one card', () => {
    const s = focusAll(stack(game(2), [[10, 11], [50]]))
    const once = act(s, { type: 'play', card: 10 }, 'p0')
    expect(act(once, { type: 'play', card: 10 }, 'p0')).toBe(once)
    expect(once.pile).toEqual([10])
  })

  it('rejects junk actions', () => {
    const s = focusAll(stack(game(2), [[10], [50]]))
    expect(act(s, { type: 'play' } as unknown as Action, 'p0')).toBe(s)
    expect(act(s, { type: 'nope' } as unknown as Action, 'p0')).toBe(s)
    expect(reduce(s, null as unknown as Action, 'p0')).toBe(s)
  })
})

describe('mistakes', () => {
  it('loses one life and throws out every lower card in every hand at once', () => {
    const s = focusAll(stack(game(4), [[60, 95], [5, 12, 70], [30, 61], [20, 40, 99]]))
    const m = act(s, { type: 'play', card: 60 }, 'p0')
    expect(m.lives).toBe(3)
    expect(hand(m, 'p1')).toEqual([70])
    expect(hand(m, 'p2')).toEqual([61])
    expect(hand(m, 'p3')).toEqual([99])
    expect(m.players.map((p) => p.count)).toEqual([1, 1, 1, 1])
    expect(m.event?.kind).toBe('mistake')
    if (m.event?.kind === 'mistake') {
      expect(m.event.playerId).toBe('p0')
      expect(m.event.thrown).toEqual([
        { playerId: 'p1', card: 5 }, { playerId: 'p1', card: 12 }, { playerId: 'p3', card: 20 },
        { playerId: 'p2', card: 30 }, { playerId: 'p3', card: 40 },
      ])
    }
    // the played card stays on the pile and play goes back to focus
    expect(m.pile).toEqual([60])
    expect(m.phase).toBe('focus')
    expect(m.focused).toEqual([])
  })

  it('loses the game the moment lives hit 0', () => {
    const s = focusAll(stack(game(2), [[50, 90], [10, 95]], { lives: 1 }))
    const m = act(s, { type: 'play', card: 50 }, 'p0')
    expect(m.lives).toBe(0)
    expect(m.phase).toBe('lost')
    // nothing moves after the end
    expect(act(m, { type: 'focus' }, 'p0')).toBe(m)
  })

  it('a mistake that empties every hand still clears the level', () => {
    const s = focusAll(stack(game(2), [[50], [10]]))
    const m = act(s, { type: 'play', card: 50 }, 'p0')
    expect(m.lives).toBe(1)
    expect(m.level).toBe(2)
    expect(m.event?.kind).toBe('mistake')
  })
})

describe('stars', () => {
  it('needs everyone to agree, the suggester counts as yes', () => {
    let s = focusAll(stack(game(3), [[10, 70], [20, 80], [30, 90]]))
    s = act(s, { type: 'suggest' }, 'p1')
    expect(s.vote).toEqual({ by: 'p1', agreed: ['p1'] })
    // play is paused while the vote is open
    expect(act(s, { type: 'play', card: 10 }, 'p0')).toBe(s)
    // a second suggestion or a repeat vote does nothing
    expect(act(s, { type: 'suggest' }, 'p0')).toBe(s)
    expect(act(s, { type: 'vote', agree: true }, 'p1')).toBe(s)
    s = act(s, { type: 'vote', agree: true }, 'p0')
    expect(s.stars).toBe(1)
    s = act(s, { type: 'vote', agree: true }, 'p2')
    expect(s.stars).toBe(0)
    expect(s.vote).toBeNull()
  })

  it('any not now cancels the vote and play carries on', () => {
    let s = focusAll(stack(game(3), [[10, 70], [20, 80], [30, 90]]))
    s = act(act(s, { type: 'suggest' }, 'p1'), { type: 'vote', agree: true }, 'p0')
    s = act(s, { type: 'vote', agree: false }, 'p2')
    expect(s.vote).toBeNull()
    expect(s.stars).toBe(1)
    expect(s.phase).toBe('play')
    expect(hand(s, 'p0')).toEqual([10, 70])
  })

  it('throws out every player\'s lowest card face up, no life lost, then back to focus', () => {
    let s = focusAll(stack(game(3), [[10, 70], [20], [30, 90]]))
    s = act(s, { type: 'suggest' }, 'p0')
    s = act(s, { type: 'vote', agree: true }, 'p1')
    s = act(s, { type: 'vote', agree: true }, 'p2')
    expect(hand(s, 'p0')).toEqual([70])
    expect(hand(s, 'p1')).toEqual([])
    expect(hand(s, 'p2')).toEqual([90])
    expect(s.lives).toBe(3)
    expect(s.event).toMatchObject({ kind: 'star', thrown: [{ playerId: 'p0', card: 10 }, { playerId: 'p1', card: 20 }, { playerId: 'p2', card: 30 }] })
    expect(s.phase).toBe('focus')
  })

  it('players with empty hands skip the throw', () => {
    let s = focusAll(stack(game(2), [[], [40, 60]]))
    s = act(act(s, { type: 'suggest' }, 'p0'), { type: 'vote', agree: true }, 'p1')
    expect(s.event).toMatchObject({ kind: 'star', thrown: [{ playerId: 'p1', card: 40 }] })
  })

  it('can\'t suggest with no stars', () => {
    const s = focusAll(stack(game(2), [[10], [20]], { stars: 0 }))
    expect(act(s, { type: 'suggest' }, 'p0')).toBe(s)
  })

  it('voting with no vote open does nothing', () => {
    const s = focusAll(game(2))
    expect(act(s, { type: 'vote', agree: true }, 'p0')).toBe(s)
  })
})

describe('levels and rewards', () => {
  // clears the current level in one clean play
  const clear = (s: GameState) => act(focusAll(stack(s, s.players.map((_, i) => (i === 0 ? [1] : [])))), { type: 'play', card: 1 }, 'p0')

  it('hands out a star after 2, 5, 8 and a life after 3, 6, 9', () => {
    let s = stack(game(2), [[1], []], { lives: 1, stars: 0 })
    const seen: [number, number, number][] = []
    while (s.phase !== 'won') {
      s = clear(s)
      seen.push([s.level, s.lives, s.stars])
    }
    expect(seen.slice(0, 9)).toEqual([
      [2, 1, 0], [3, 1, 1], [4, 2, 1], [5, 2, 1], [6, 2, 2], [7, 3, 2], [8, 3, 2], [9, 3, 3], [10, 4, 3],
    ])
    expect(s.level).toBe(12)
  })

  it('shows the reward on the next level\'s focus screen and clears it once play starts', () => {
    let s = clear(clear(game(3)))
    expect(s.cleared).toEqual({ level: 2, reward: 'star', gained: true })
    s = focusAll(s)
    expect(s.cleared).toBeNull()
  })

  it('never goes past 5 lives or 3 stars', () => {
    let s = stack(game(2), [[1], []], { lives: MAX_LIVES, stars: MAX_STARS, level: 2 })
    s = clear(s)
    expect(s.stars).toBe(MAX_STARS)
    expect(s.cleared).toEqual({ level: 2, reward: 'star', gained: false })
    s = clear(s)
    expect(s.lives).toBe(MAX_LIVES)
  })

  it('wins after the last level for every table size', () => {
    for (const n of [2, 3, 4]) {
      let s = game(n)
      while (s.phase !== 'won') s = clear(s)
      expect(s.level).toBe(START[n].levels)
      expect(s.phase).toBe('won')
    }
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

  it('hides hands in a real dealt game too', () => {
    for (const n of [2, 3, 4]) {
      const s = game(n, 1234 + n)
      const { pub } = countUp.hide!(s)
      for (const p of pub.players) expect(p.hand).toEqual([])
      expect(countUp.undo).toBe(false)
    }
  })
})
