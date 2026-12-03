// tests for every rule in the master master engine

import { describe, expect, it } from 'vitest'
import { MAIN_CARDS, STANDARD_RULES } from './cards'
import { alive, buildMainDeck, buildPenaltyDeck, buildRuleDeck, createGame, hostRemove, hostSkip, reduce } from './engine'
import type { Action, GameConfig, GameState, MainCard } from './engine'

// five players, elimination at 7, fixed seed so every run is the same
const names = ['Riley', 'Sam', 'Alex', 'Jordan', 'Casey']
const cfg = (over: Partial<GameConfig> = {}): GameConfig => ({
  players: names.map((n) => ({ id: n.toLowerCase(), name: n })),
  mode: 'elimination', limit: 7, firstPlayerId: 'riley', seed: 42, ...over,
})

// runs a list of actions through the reducer
const run = (s: GameState, ...as: Action[]) => as.reduce(reduce, s)

// puts a specific card on top of the draw pile for a test
const stack = (s: GameState, key: string): GameState => {
  const card = s.drawPile.find((c) => c.key === key) ?? ({ id: `${key}-x`, key } as MainCard)
  return { ...s, drawPile: [card, ...s.drawPile.filter((c) => c !== card)] }
}

describe('decks', () => {
  it('main deck has 44 cards with the right mix', () => {
    const deck = buildMainDeck()
    expect(deck).toHaveLength(44)
    const count = (kind: string) => deck.filter((c) => MAIN_CARDS.find((d) => d.key === c.key)!.kind === kind).length
    expect([count('master'), count('activity'), count('action')]).toEqual([15, 21, 8])
  })

  it('penalty deck is players x limit and keeps every kind', () => {
    for (const [n, limit] of [[3, 1], [5, 7], [10, 15], [4, 10]]) {
      const deck = buildPenaltyDeck(n, limit)
      expect(deck).toHaveLength(n * limit)
    }
    const deck = buildPenaltyDeck(5, 7)
    expect(deck.filter((k) => k === 'lucky').length).toBeGreaterThan(0)
    expect(deck.filter((k) => k === 'bonus').length).toBeGreaterThan(deck.filter((k) => k === 'lucky').length)
  })

  it('rule deck has 18 standard, 2 blanks and the custom rules', () => {
    const deck = buildRuleDeck([{ id: 'a', text: 'Talk like a pirate.' }])
    expect(deck).toHaveLength(STANDARD_RULES.length + 2 + 1)
    expect(deck.filter((r) => r.blank)).toHaveLength(2)
    expect(deck.find((r) => r.custom)?.text).toBe('Talk like a pirate.')
  })

  it('new game deals 2 non blank rules and builds the penalty deck from the limit', () => {
    const s = createGame(cfg({ limit: 10 }))
    expect(s.rules.every((r) => !r.blank)).toBe(true)
    expect(s.penaltyPile).toHaveLength(50)
    expect(s.rulePile).toHaveLength(18)
    expect(s.players[s.turn].id).toBe('riley')
  })

  it('host can pick the starting rules, including a custom one', () => {
    const s = createGame(cfg({ customRules: [{ id: 'p', text: 'Talk like a pirate.' }], startRuleIds: ['custom-p', 'no-first-names'] }))
    expect(s.rules.map((r) => r.id)).toEqual(['custom-p', 'no-first-names'])
  })

  it('limit is clamped to 1..15 and fewest mode uses 7', () => {
    expect(createGame(cfg({ limit: 99 })).limit).toBe(15)
    expect(createGame(cfg({ limit: 0 })).limit).toBe(1)
    expect(createGame(cfg({ mode: 'fewest', limit: 3 })).limit).toBe(7)
  })
})

describe('turns', () => {
  it('only the current player can draw, and only once', () => {
    const s = createGame(cfg())
    expect(reduce(s, { type: 'draw', playerId: 'sam' })).toBe(s)
    const a = reduce(s, { type: 'draw', playerId: 'riley' })
    expect(a.drawn?.playerId).toBe('riley')
    expect(reduce(a, { type: 'draw', playerId: 'riley' })).toBe(a)
  })

  it('done discards non master cards and passes the turn', () => {
    const s = run(stack(createGame(cfg()), 'sky-high'), { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley' })
    expect(s.discard.map((c) => c.key)).toEqual(['sky-high'])
    expect(s.players[s.turn].id).toBe('sam')
  })

  it('masters are kept, and two players can hold the same one', () => {
    let s = stack(createGame(cfg()), 'thumb')
    s = run(s, { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley' })
    // sam draws a thumb too, riley keeps theirs
    s = stack(s, 'thumb')
    s = run(s, { type: 'draw', playerId: 'sam' }, { type: 'done', playerId: 'sam' })
    expect(s.players[0].masters.map((m) => m.card.key)).toEqual(['thumb'])
    expect(s.players[1].masters.map((m) => m.card.key)).toEqual(['thumb'])
  })

  it('echo keeps its target and word, ignores a bad target', () => {
    let s = stack(createGame(cfg()), 'echo')
    s = run(s, { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley', targetId: 'casey', word: ' pickle ' })
    expect(s.players[0].masters[0]).toMatchObject({ targetId: 'casey', word: 'pickle' })
    s = stack(s, 'copycat')
    s = run(s, { type: 'draw', playerId: 'sam' }, { type: 'done', playerId: 'sam', targetId: 'sam' })
    expect(s.players[1].masters[0].targetId).toBeUndefined()
  })

  it('eliminated players are skipped in turn order', () => {
    let s = createGame(cfg({ limit: 1 }))
    s = { ...s, penaltyPile: ['bummer', 'bummer', 'bummer'] }
    s = run(s, { type: 'penalty', playerId: 'sam' })
    expect(s.players[1].out).toBe(true)
    s = run(s, { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley' })
    expect(s.players[s.turn].id).toBe('alex')
  })
})

describe('no duplicate masters', () => {
  it('a master you already hold is set aside and you draw the next card', () => {
    let s = stack(createGame(cfg()), 'thumb')
    s = run(s, { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley' })
    // back around to riley with another thumb on top, then sky high
    s = { ...s, turn: 0 }
    s = stack(stack(s, 'sky-high'), 'thumb')
    s = run(s, { type: 'draw', playerId: 'riley' })
    expect(s.drawn?.card.key).toBe('sky-high')
    expect(s.discard.map((c) => c.key)).toContain('thumb')
    expect(s.players[0].masters).toHaveLength(1)
  })

  it('other players can still draw a master someone else holds', () => {
    let s = stack(createGame(cfg()), 'thumb')
    s = run(s, { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley' })
    s = stack(s, 'thumb')
    s = run(s, { type: 'draw', playerId: 'sam' })
    expect(s.drawn?.card.key).toBe('thumb')
  })

  it('fewest mode ends if only copies of your own masters are left', () => {
    let s = createGame(cfg({ mode: 'fewest' }))
    s = { ...s, players: s.players.map((p, i) => (i === 0 ? { ...p, masters: [{ card: { id: 'thumb-1', key: 'thumb' } }] } : p)), drawPile: [{ id: 'thumb-2', key: 'thumb' }] }
    s = run(s, { type: 'draw', playerId: 'riley' })
    expect(s.drawn).toBeNull()
    expect(s.winners).not.toBeNull()
  })
})

describe('penalties', () => {
  it('bummer adds one', () => {
    const s = run({ ...createGame(cfg()), penaltyPile: ['bummer'] }, { type: 'penalty', playerId: 'alex' })
    expect(s.players[2].penalties).toBe(1)
    expect(s.lastPenalty?.kind).toBe('bummer')
  })

  it('an empty penalty deck still deals a bummer', () => {
    const s = run({ ...createGame(cfg()), penaltyPile: [] }, { type: 'penalty', playerId: 'alex' })
    expect(s.players[2].penalties).toBe(1)
  })

  it('bonus adds one, then swaps a rule with the old one going to the bottom', () => {
    let s: GameState = { ...createGame(cfg()), penaltyPile: ['bonus'] }
    const old = s.rules[1]
    const top = s.rulePile[0]
    s = run(s, { type: 'penalty', playerId: 'alex' })
    expect(s.players[2].penalties).toBe(1)
    expect(s.choices).toEqual([{ kind: 'bonus', playerId: 'alex' }])
    // can't draw another penalty until the swap is picked
    expect(reduce(s, { type: 'penalty', playerId: 'alex' })).toBe(s)
    s = run(s, { type: 'swap', playerId: 'alex', slot: 1 })
    expect(s.rules[1].id).toBe(top.id)
    expect(s.rulePile.at(-1)?.id).toBe(old.id)
    expect(s.choices).toEqual([])
    expect(s.lastSwap?.slot).toBe(1)
  })

  it('swapping in a blank rule makes the swapper write it', () => {
    let s = createGame(cfg())
    const blank = s.rulePile.find((r) => r.blank)!
    s = { ...s, penaltyPile: ['bonus'], rulePile: [blank, ...s.rulePile.filter((r) => r !== blank)] }
    s = run(s, { type: 'penalty', playerId: 'alex' }, { type: 'swap', playerId: 'alex', slot: 0 })
    expect(s.choices).toEqual([{ kind: 'write', playerId: 'alex', targetId: 'alex', slot: 0 }])
    s = run(s, { type: 'write', playerId: 'alex', text: '  Whisper everything.  ' })
    expect(s.rules[0].written).toBe('Whisper everything.')
    expect(s.choices).toEqual([])
  })

  it('lucky day passes the penalty to someone else', () => {
    let s = run({ ...createGame(cfg()), penaltyPile: ['lucky'] }, { type: 'penalty', playerId: 'alex' })
    expect(s.players[2].penalties).toBe(0)
    // can't pass to yourself or someone who is out
    expect(reduce(s, { type: 'pass', playerId: 'alex', targetId: 'alex' })).toBe(s)
    s = run(s, { type: 'pass', playerId: 'alex', targetId: 'jordan' })
    expect(s.players[3].penalties).toBe(1)
    expect(s.lastPass).toMatchObject({ fromId: 'alex', toId: 'jordan' })
    expect(s.choices).toEqual([])
  })

  it('a bonus that knocks you out skips the swap', () => {
    const s = run({ ...createGame(cfg({ limit: 1 })), penaltyPile: ['bonus'] }, { type: 'penalty', playerId: 'alex' })
    expect(s.players[2].out).toBe(true)
    expect(s.choices).toEqual([])
  })
})

describe('personal rules', () => {
  // gives sam a master master card
  const withCaller = () => {
    let s = stack(createGame(cfg()), 'master-master')
    s = run(s, { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley' })
    return s
  }

  it('only someone holding master master can be the caller', () => {
    const s = withCaller()
    expect(reduce(s, { type: 'personal', playerId: 'alex', callerId: 'sam' })).toBe(s)
    expect(reduce(s, { type: 'personal', playerId: 'alex', callerId: 'riley' }).personal?.playerId).toBe('alex')
  })

  it('there is one personal rule and the old one goes to the bottom', () => {
    let s = withCaller()
    s = run(s, { type: 'personal', playerId: 'alex', callerId: 'riley' })
    const first = s.personal!.rule
    s = run(s, { type: 'personal', playerId: 'jordan', callerId: 'riley' })
    expect(s.personal?.playerId).toBe('jordan')
    expect(s.rulePile.at(-1)?.id).toBe(first.id)
    expect(s.lastPersonal).toMatchObject({ toId: 'jordan', fromId: 'alex' })
  })

  it('a repeat loser swaps for a fresh rule', () => {
    let s = withCaller()
    s = run(s, { type: 'personal', playerId: 'alex', callerId: 'riley' })
    const first = s.personal!.rule
    s = run(s, { type: 'personal', playerId: 'alex', callerId: 'riley' })
    expect(s.personal?.playerId).toBe('alex')
    expect(s.personal?.rule.id).not.toBe(first.id)
  })

  it('a blank personal rule is written by the caller', () => {
    let s = withCaller()
    const blank = s.rulePile.find((r) => r.blank)!
    s = { ...s, rulePile: [blank, ...s.rulePile.filter((r) => r !== blank)] }
    s = run(s, { type: 'personal', playerId: 'alex', callerId: 'riley' })
    expect(s.choices).toEqual([{ kind: 'write', playerId: 'riley', targetId: 'alex', slot: 'personal' }])
    s = run(s, { type: 'write', playerId: 'riley', text: 'Stand up every time someone says card.' })
    expect(s.personal?.rule.written).toBe('Stand up every time someone says card.')
  })
})

describe('winning', () => {
  it('last 2 players in elimination mode both win', () => {
    let s = { ...createGame(cfg({ limit: 1 })), penaltyPile: Array(10).fill('bummer') }
    s = run(s, { type: 'penalty', playerId: 'sam' }, { type: 'penalty', playerId: 'alex' })
    expect(s.winners).toBeNull()
    s = run(s, { type: 'penalty', playerId: 'jordan' })
    expect(s.winners?.sort()).toEqual(['casey', 'riley'])
    // the game is frozen once it's won
    expect(reduce(s, { type: 'draw', playerId: s.players[s.turn].id })).toBe(s)
  })

  it('going out returns masters and personal rule, and ends your turn', () => {
    let s = stack(createGame(cfg({ limit: 1 })), 'thumb')
    s = run(s, { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley' })
    s = stack(s, 'sky-high')
    s = run(s, { type: 'draw', playerId: 'sam' })
    s = { ...s, personal: { playerId: 'sam', rule: s.rulePile[0] }, rulePile: s.rulePile.slice(1), penaltyPile: ['bummer', 'bummer'] }
    const personalId = s.personal!.rule.id
    s = run(s, { type: 'penalty', playerId: 'riley' }, { type: 'penalty', playerId: 'sam' })
    expect(s.discard.map((c) => c.key).sort()).toEqual(['sky-high', 'thumb'])
    expect(s.personal).toBeNull()
    expect(s.rulePile.at(-1)?.id).toBe(personalId)
    expect(s.drawn).toBeNull()
    expect(s.players[s.turn].id).toBe('alex')
  })

  it('elimination reshuffles the discards when the deck runs out', () => {
    let s = createGame(cfg())
    s = { ...s, drawPile: [], discard: [{ id: 'bomb-1', key: 'bomb' }] }
    s = run(s, { type: 'draw', playerId: 'riley' })
    expect(s.drawn?.card.id).toBe('bomb-1')
    expect(s.discard).toEqual([])
  })

  it('fewest mode ends after one pass and ties share the win', () => {
    let s = createGame(cfg({ mode: 'fewest' }))
    s = { ...s, drawPile: [{ id: 'bomb-1', key: 'bomb' }], penaltyPile: Array(5).fill('bummer') }
    s = run(s, { type: 'penalty', playerId: 'sam' }, { type: 'penalty', playerId: 'alex' }, { type: 'penalty', playerId: 'jordan' })
    s = run(s, { type: 'draw', playerId: 'riley' }, { type: 'done', playerId: 'riley' })
    expect(s.winners?.sort()).toEqual(['casey', 'riley'])
  })

  it('fewest mode never eliminates', () => {
    let s = { ...createGame(cfg({ mode: 'fewest' })), penaltyPile: Array(20).fill('bummer') }
    for (let i = 0; i < 12; i++) s = reduce(s, { type: 'penalty', playerId: 'sam' })
    expect(s.players[1].penalties).toBe(12)
    expect(alive(s)).toHaveLength(5)
  })
})

describe('host controls', () => {
  it('skip moves the turn on and throws away a drawn card', () => {
    let s = run(stack(createGame(cfg()), 'sky-high'), { type: 'draw', playerId: 'riley' })
    s = hostSkip(s)
    expect(s.drawn).toBeNull()
    expect(s.discard.map((c) => c.key)).toContain('sky-high')
    expect(s.players[s.turn].id).toBe('sam')
  })

  it('remove takes a player out and can end the game', () => {
    let s = createGame(cfg({ players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], firstPlayerId: 'a' }))
    s = hostRemove(s, 'a')
    expect(s.players[0].out).toBe(true)
    expect(s.winners?.sort()).toEqual(['b', 'c'])
  })
})
