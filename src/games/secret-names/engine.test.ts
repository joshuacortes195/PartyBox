// tests for every secret names rule and edge case

import { describe, expect, it } from 'vitest'
import { BOARD_SIZE, clueProblem, createGame, hide, hostSkip, maxGuesses, reduce, reveal, wordsLeft } from './engine'
import type { Action, GameState, Kind, Player, Squad } from './engine'
import { WORD_BANK } from './words'

// four players: ana and cal give clues, bo and di guess
const PLAYERS: Player[] = [
  { id: 'ana', name: 'Ana', squad: 'orange' },
  { id: 'bo', name: 'Bo', squad: 'orange' },
  { id: 'cal', name: 'Cal', squad: 'teal' },
  { id: 'di', name: 'Di', squad: 'teal' },
]

// a known key: orange 0-8, teal 9-16, bystanders 17-23, trap 24, orange starts
const KEY: Kind[] = [...Array(9).fill('orange'), ...Array(8).fill('teal'), ...Array(7).fill('bystander'), 'trap']

function game(over: Partial<GameState> = {}): GameState {
  const s = createGame({ players: PLAYERS, givers: { orange: 'ana', teal: 'cal' }, hostId: 'ana', starter: 'orange', seed: 7 })
  return { ...s, key: [...KEY], ...over }
}

// runs a list of moves and fails if any is refused
function play(s: GameState, moves: [string, Action][]): GameState {
  for (const [from, a] of moves) {
    const next = reduce(s, a, from)
    expect(next, `${from} ${JSON.stringify(a)} was refused`).not.toBe(s)
    s = next
  }
  return s
}

// orange gets a clue and is ready to guess
const guessing = (number = 2, over: Partial<GameState> = {}) => play(game(over), [['ana', { type: 'clue', word: 'fruit', number }]])

describe('word bank and board', () => {
  it('has at least 400 single lowercase words and no duplicates', () => {
    expect(WORD_BANK.length).toBeGreaterThanOrEqual(400)
    expect(new Set(WORD_BANK).size).toBe(WORD_BANK.length)
    for (const w of WORD_BANK) expect(w).toMatch(/^[a-z]+$/)
  })

  it('draws 25 different words on every board', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = createGame({ players: PLAYERS, givers: { orange: null, teal: null }, hostId: 'ana', seed })
      expect(s.words).toHaveLength(BOARD_SIZE)
      expect(new Set(s.words).size).toBe(BOARD_SIZE)
      for (const w of s.words) expect(WORD_BANK).toContain(w)
    }
  })
})

describe('the key', () => {
  it('gives the starting squad 9, the other 8, then 7 bystanders and 1 trap', () => {
    const starters = new Set<Squad>()
    for (let seed = 1; seed <= 100; seed++) {
      const s = createGame({ players: PLAYERS, givers: { orange: null, teal: null }, hostId: 'ana', seed })
      const count = (k: Kind) => s.key.filter((x) => x === k).length
      expect(s.key).toHaveLength(25)
      expect(count(s.starter)).toBe(9)
      expect(count(s.starter === 'orange' ? 'teal' : 'orange')).toBe(8)
      expect(count('bystander')).toBe(7)
      expect(count('trap')).toBe(1)
      // the starting squad goes first
      expect(s.turn).toBe(s.starter)
      expect(s.phase).toBe('clue')
      starters.add(s.starter)
    }
    // both squads get to start across seeds
    expect([...starters].sort()).toEqual(['orange', 'teal'])
  })

  it('picks a random clue giver from the right squad when left on random', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = createGame({ players: PLAYERS, givers: { orange: null, teal: 'cal' }, hostId: 'ana', seed })
      expect(['ana', 'bo']).toContain(s.givers.orange)
      expect(s.givers.teal).toBe('cal')
    }
  })
})

describe('clues', () => {
  it('rejects a clue that matches a face down board word, ignoring case and spaces, and says why', () => {
    const s = game()
    const word = s.words[3]
    const weird = ` ${word.toUpperCase()} `
    expect(clueProblem(s, weird, 2)).toMatch(/still on the board/)
    expect(reduce(s, { type: 'clue', word: weird, number: 2 }, 'ana')).toBe(s)
    // once that card is turned over, the word is fine as a clue
    const open = { ...s, revealed: s.revealed.map((r, i) => (i === 3 ? KEY[3] : r)) }
    expect(clueProblem(open, word, 2)).toBeNull()
  })

  it('rejects empty clues, two words and numbers outside 0 to 9', () => {
    const s = game()
    expect(clueProblem(s, '  ', 1)).not.toBeNull()
    expect(clueProblem(s, 'two words', 1)).toMatch(/One word/)
    expect(clueProblem(s, 'fruit', -1)).not.toBeNull()
    expect(clueProblem(s, 'fruit', 10)).not.toBeNull()
    expect(clueProblem(s, 'fruit', 1.5)).not.toBeNull()
    for (const n of [-1, 10]) expect(reduce(s, { type: 'clue', word: 'fruit', number: n }, 'ana')).toBe(s)
  })

  it('shows the clue to everyone and moves to guessing', () => {
    const s = guessing(2)
    expect(s.phase).toBe('guess')
    expect(s.clue).toEqual({ word: 'FRUIT', number: 2, by: 'ana' })
    expect(hide(s).pub.clue?.word).toBe('FRUIT')
    expect(s.events.at(-1)).toMatchObject({ k: 'clue', word: 'FRUIT', number: 2 })
  })

  it('caps guesses at the number plus one, exactly', () => {
    expect(maxGuesses({ word: 'X', number: 2, by: 'ana' })).toBe(3)
    let s = guessing(2)
    s = play(s, [['bo', { type: 'guess', index: 0 }], ['bo', { type: 'guess', index: 1 }]])
    expect(s.turn).toBe('orange')
    expect(s.guessesMade).toBe(2)
    // the third right guess uses the last one and passes the turn
    s = play(s, [['bo', { type: 'guess', index: 2 }]])
    expect(s.turn).toBe('teal')
    expect(s.phase).toBe('clue')
    expect(wordsLeft(s, 'orange')).toBe(6)
  })

  it('treats 0 as no limit', () => {
    expect(maxGuesses({ word: 'X', number: 0, by: 'ana' })).toBeNull()
    let s = guessing(0)
    for (let i = 0; i < 8; i++) s = play(s, [['bo', { type: 'guess', index: i }]])
    // eight right guesses in a row and still guessing
    expect(s.turn).toBe('orange')
    expect(s.phase).toBe('guess')
    expect(s.guessesMade).toBe(8)
  })
})

describe('guess outcomes', () => {
  it('own word: turned over and they keep guessing', () => {
    const s = play(guessing(2), [['bo', { type: 'guess', index: 4 }]])
    expect(s.revealed[4]).toBe('orange')
    expect(s.phase).toBe('guess')
    expect(s.turn).toBe('orange')
  })

  it('bystander: turned over and the turn ends', () => {
    const s = play(guessing(2), [['bo', { type: 'guess', index: 20 }]])
    expect(s.revealed[20]).toBe('bystander')
    expect(s.turn).toBe('teal')
    expect(s.phase).toBe('clue')
    expect(s.clue).toBeNull()
  })

  it("other squad's word: turned over for them and the turn ends", () => {
    const s = play(guessing(2), [['bo', { type: 'guess', index: 10 }]])
    expect(s.revealed[10]).toBe('teal')
    expect(wordsLeft(s, 'teal')).toBe(7)
    expect(s.turn).toBe('teal')
  })

  it('trap: the guessing squad loses on the spot', () => {
    const s = play(guessing(2), [['bo', { type: 'guess', index: 24 }]])
    expect(s.phase).toBe('over')
    expect(s.winner).toBe('teal')
    expect(s.winReason).toBe('trap')
    expect(s.trapIndex).toBe(24)
  })

  it("can't guess a card that is already turned over", () => {
    const s = play(guessing(3), [['bo', { type: 'guess', index: 0 }]])
    expect(reduce(s, { type: 'guess', index: 0 }, 'bo')).toBe(s)
    expect(reduce(s, { type: 'guess', index: 25 }, 'bo')).toBe(s)
    expect(reduce(s, { type: 'guess', index: -1 }, 'bo')).toBe(s)
  })
})

describe('end turn', () => {
  it('needs at least one guess first', () => {
    const s = guessing(2)
    expect(reduce(s, { type: 'endTurn' }, 'bo')).toBe(s)
    const after = play(s, [['bo', { type: 'guess', index: 0 }], ['bo', { type: 'endTurn' }]])
    expect(after.turn).toBe('teal')
    expect(after.phase).toBe('clue')
  })
})

describe('winning', () => {
  it('a squad wins when its last word is turned over by its own guessers', () => {
    let s = guessing(0)
    for (let i = 0; i < 9; i++) s = play(s, [['bo', { type: 'guess', index: i }]])
    expect(s.phase).toBe('over')
    expect(s.winner).toBe('orange')
    expect(s.winReason).toBe('words')
  })

  it('a squad wins when the other squad turns over its last word', () => {
    // teal has 7 of 8 already showing, orange guesses the last teal word
    const revealed = KEY.map((k, i) => (i >= 9 && i <= 15 ? k : null))
    const s = play(guessing(2, { revealed }), [['bo', { type: 'guess', index: 16 }]])
    expect(s.phase).toBe('over')
    expect(s.winner).toBe('teal')
    expect(s.winReason).toBe('words')
  })
})

describe('flagging a clue', () => {
  it("lets the other squad's clue giver end the turn and turn over one of their own words for free", () => {
    let s = play(guessing(2), [['bo', { type: 'guess', index: 0 }], ['cal', { type: 'flag' }]])
    expect(s.phase).toBe('freeReveal')
    expect(s.flagger).toBe('cal')
    // the flagged squad can't keep guessing
    expect(reduce(s, { type: 'guess', index: 1 }, 'bo')).toBe(s)
    // only their own face down words
    expect(reduce(s, { type: 'freeReveal', index: 1 }, 'cal')).toBe(s)
    expect(reduce(s, { type: 'freeReveal', index: 20 }, 'cal')).toBe(s)
    expect(reduce(s, { type: 'freeReveal', index: 24 }, 'cal')).toBe(s)
    // nobody else gets the free reveal
    expect(reduce(s, { type: 'freeReveal', index: 9 }, 'di')).toBe(s)
    s = play(s, [['cal', { type: 'freeReveal', index: 9 }]])
    expect(s.revealed[9]).toBe('teal')
    expect(s.turn).toBe('teal')
    expect(s.phase).toBe('clue')
    expect(s.flagger).toBeNull()
  })

  it('only the other squad can flag, and only while guessing', () => {
    const s = guessing(2)
    for (const id of ['ana', 'bo', 'di']) expect(reduce(s, { type: 'flag' }, id)).toBe(s)
    const c = game()
    expect(reduce(c, { type: 'flag' }, 'cal')).toBe(c)
  })

  it('a free reveal can win the game', () => {
    const revealed = KEY.map((k, i) => (i >= 9 && i <= 15 ? k : null))
    const s = play(guessing(2, { revealed }), [['cal', { type: 'flag' }], ['cal', { type: 'freeReveal', index: 16 }]])
    expect(s.winner).toBe('teal')
  })
})

describe('secrets', () => {
  it("never puts the key in the public copy, and only clue givers get it", () => {
    const s = guessing(2)
    const { pub, secrets } = hide(s)
    expect(pub.key).toEqual([])
    expect(pub.seed).toBe(0)
    const text = JSON.stringify(pub)
    expect(text).not.toMatch(/bystander|trap"/)
    expect(text).not.toContain('"orange","orange"')
    expect(Object.keys(secrets).sort()).toEqual(['ana', 'cal'])
    expect(reveal(pub, secrets.ana).key).toEqual(KEY)
    // a guesser's view has no key
    expect(reveal(pub, undefined).key).toEqual([])
  })

  it('shows the revealed cards to everyone', () => {
    const s = play(guessing(2), [['bo', { type: 'guess', index: 20 }]])
    expect(hide(s).pub.revealed[20]).toBe('bystander')
  })

  it('shows the whole key to everyone once the game is over', () => {
    const s = play(guessing(2), [['bo', { type: 'guess', index: 24 }]])
    const { pub, secrets } = hide(s)
    expect(pub.key).toEqual(KEY)
    expect(secrets).toEqual({})
  })
})

describe('illegal moves', () => {
  it('rejects the wrong player, the wrong squad and the wrong phase', () => {
    const c = game()
    // only the active clue giver gives clues
    for (const id of ['bo', 'cal', 'di', 'nobody']) expect(reduce(c, { type: 'clue', word: 'fruit', number: 1 }, id)).toBe(c)
    // no guessing before the clue
    expect(reduce(c, { type: 'guess', index: 0 }, 'bo')).toBe(c)
    expect(reduce(c, { type: 'endTurn' }, 'bo')).toBe(c)
    const g = guessing(2)
    // the other squad, the clue giver and strangers can't guess
    for (const id of ['di', 'cal', 'ana', 'nobody']) expect(reduce(g, { type: 'guess', index: 0 }, id)).toBe(g)
    expect(reduce(g, { type: 'clue', word: 'again', number: 1 }, 'ana')).toBe(g)
    // the wrong squad can't end the turn
    const one = play(g, [['bo', { type: 'guess', index: 0 }]])
    expect(reduce(one, { type: 'endTurn' }, 'di')).toBe(one)
    expect(reduce(one, { type: 'endTurn' }, 'ana')).toBe(one)
    // nothing happens once it's over
    const over = play(guessing(2), [['bo', { type: 'guess', index: 24 }]])
    expect(reduce(over, { type: 'guess', index: 1 }, 'bo')).toBe(over)
    expect(reduce(over, { type: 'clue', word: 'x', number: 1 }, 'cal')).toBe(over)
    // junk actions
    expect(reduce(g, { type: 'nope' } as unknown as Action, 'bo')).toBe(g)
    expect(reduce(g, null as unknown as Action, 'bo')).toBe(g)
  })
})

describe('play again and host tools', () => {
  it('only the host deals a new board, and the other squad starts', () => {
    const over = play(guessing(2), [['bo', { type: 'guess', index: 24 }]])
    expect(reduce(over, { type: 'again' }, 'bo')).toBe(over)
    const next = reduce(over, { type: 'again' }, 'ana')
    expect(next.phase).toBe('clue')
    expect(next.starter).toBe('teal')
    expect(next.turn).toBe('teal')
    expect(next.givers).toEqual({ orange: 'ana', teal: 'cal' })
    expect(next.revealed.every((r) => r === null)).toBe(true)
    expect(next.key.filter((k) => k === 'teal')).toHaveLength(9)
  })

  it('host skip ends a stuck guessing turn or a free reveal', () => {
    const g = guessing(2)
    expect(hostSkip(g).turn).toBe('teal')
    const f = play(g, [['cal', { type: 'flag' }]])
    const after = hostSkip(f)
    expect(after.phase).toBe('clue')
    expect(after.turn).toBe('teal')
    const c = game()
    expect(hostSkip(c)).toBe(c)
  })
})
