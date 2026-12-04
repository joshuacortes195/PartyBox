// the count up rules engine, a pure function: (state, action, who) => new state
// no react in here so the host's phone, the tests and the bot playtest all share it

export const DECK_SIZE = 100

// how many levels each table size plays
export const START: Record<number, { levels: number }> = {
  2: { levels: 12 },
  3: { levels: 10 },
  4: { levels: 8 },
}

export interface Player {
  id: string
  name: string
  // secret, sorted lowest first, only this player's phone ever gets it
  hand: number[]
  // how many cards they hold, public so everyone sees the counts
  count: number
}

export interface Held { playerId: string; card: number }

// the last mistake, shown to everyone on the focus screen of the fresh deal
export interface Mistake {
  playerId: string
  card: number
  // which level it happened on and which try that was
  level: number
  tryNo: number
  // every lower card that was still out, and who held it
  lower: Held[]
  seq: number
}

// a player the host took out because their phone died, and the cards they still held
export interface Gone {
  id: string
  name: string
  cards: number[]
  seq: number
}

// stopped is the end when too few players are left to keep going
export type Phase = 'focus' | 'play' | 'won' | 'stopped'

export interface GameState {
  players: Player[]
  level: number
  lastLevel: number
  phase: Phase
  // who tapped i'm focused for this pause
  focused: string[]
  // cards played on this deal, lowest first, last one is on top
  pile: number[]
  lastPlay: Held | null
  // mistakes on this level, and in the whole game
  levelMistakes: number
  mistakes: number
  event: Mistake | null
  // the level just finished, shown on the next level's focus screen
  cleared: number | null
  // everyone the host took out, so their name still shows on old mistakes
  gone: Gone[]
  // the ones taken out during this deal, shown in a small notice on every phone
  notice: Gone[]
  seed: number
  // counter the screens watch to fire sounds and animations
  seq: number
}

export interface GameConfig { players: { id: string; name: string }[] }

export type Action =
  | { type: 'focus' }
  | { type: 'play'; card: number }

// mulberry32, returns a number 0..1 and the next seed
function rand(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) | 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next]
}

// shuffles a copy of the list and hands back the new seed
export function shuffle<T>(list: T[], seed: number): [T[], number] {
  const out = [...list]
  let s = seed
  for (let i = out.length - 1; i > 0; i--) {
    const [r, n] = rand(s)
    s = n
    const j = Math.floor(r * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return [out, s]
}

// sets every player's hand and keeps the public count in step
const withHands = (players: Player[], hands: number[][]): Player[] =>
  players.map((p, i) => ({ ...p, hand: hands[i], count: hands[i].length }))

// shuffles all 100 cards and deals `level` to each player, sorted lowest first
function deal(s: GameState, level: number): GameState {
  const [deck, seed] = shuffle(Array.from({ length: DECK_SIZE }, (_, i) => i + 1), s.seed)
  const hands = s.players.map((_, i) => deck.slice(i * level, (i + 1) * level).sort((a, b) => a - b))
  return { ...s, seed, level, players: withHands(s.players, hands), phase: 'focus', focused: [], pile: [], lastPlay: null, notice: [] }
}

export function createGame(config: GameConfig, seed: number): GameState {
  const n = config.players.length
  const start = START[n] ?? START[Math.min(4, Math.max(2, n))]
  const base: GameState = {
    players: config.players.map((p) => ({ id: p.id, name: p.name, hand: [], count: 0 })),
    level: 1, lastLevel: start.levels,
    phase: 'focus', focused: [], pile: [], lastPlay: null,
    levelMistakes: 0, mistakes: 0, event: null, cleared: null, gone: [], notice: [], seed: seed >>> 0, seq: 0,
  }
  return deal(base, 1)
}

export const playerById = (s: GameState, id: string) => s.players.find((p) => p.id === id)

// every hand is empty, so the level is done
const allEmpty = (s: GameState) => s.players.every((p) => p.hand.length === 0)

// finishing a level: win on the last one, otherwise deal the next with a fresh try count
function finishLevel(s: GameState): GameState {
  if (s.level >= s.lastLevel) return { ...s, phase: 'won', focused: [] }
  return deal({ ...s, levelMistakes: 0, event: null, cleared: s.level }, s.level + 1)
}

// someone plays their lowest card, checks it against every other hand
function play(s: GameState, from: string, card: number): GameState {
  const me = playerById(s, from)
  // only while playing, and only the card the phone thinks is their lowest
  if (s.phase !== 'play' || !me || me.hand[0] !== card) return s
  const seq = s.seq + 1
  // every lower card still held by anyone else
  const lower: Held[] = s.players
    .filter((p) => p.id !== from)
    .flatMap((p) => p.hand.filter((c) => c < card).map((c) => ({ playerId: p.id, card: c })))
    .sort((a, b) => a.card - b.card)
  if (lower.length) {
    // a mistake: show everyone what happened, then a fresh deal of this same level
    const event: Mistake = { playerId: from, card, level: s.level, tryNo: s.levelMistakes + 1, lower, seq }
    return deal({ ...s, seq, event, cleared: null, levelMistakes: s.levelMistakes + 1, mistakes: s.mistakes + 1 }, s.level)
  }
  // a good play, the card goes on the pile
  const hands = s.players.map((p) => (p.id === from ? p.hand.slice(1) : p.hand))
  const next: GameState = { ...s, seq, players: withHands(s.players, hands), pile: [...s.pile, card], lastPlay: { playerId: from, card } }
  return allEmpty(next) ? finishLevel(next) : next
}

export function reduce(s: GameState, a: Action, from: string): GameState {
  // only seated players can do anything, and nothing happens once the game is won
  if (!a || typeof a !== 'object' || !playerById(s, from)) return s
  if (s.phase === 'won' || s.phase === 'stopped') return s

  switch (a.type) {
    // tapping i'm focused, play unlocks once everyone has
    case 'focus': {
      if (s.phase !== 'focus' || s.focused.includes(from)) return s
      const focused = [...s.focused, from]
      if (focused.length < s.players.length) return { ...s, focused }
      return { ...s, focused, phase: 'play', event: null, cleared: null }
    }
    case 'play':
      if (typeof a.card !== 'number') return s
      return play(s, from, a.card)
  }
  return s
}

// host fix for a player whose phone died: they're out, their cards are thrown out and play carries on
export function hostRemove(s: GameState, id: string): GameState {
  const p = playerById(s, id)
  if (!p || (s.phase !== 'focus' && s.phase !== 'play')) return s
  const seq = s.seq + 1
  const left: Gone = { id, name: p.name, cards: p.hand, seq }
  const players = s.players.filter((x) => x.id !== id)
  // they no longer count for the focus gate
  const focused = s.focused.filter((x) => x !== id)
  const next: GameState = { ...s, seq, players, focused, gone: [...s.gone, left], notice: [...s.notice, left] }
  // one player can't play a team game, so it ends there with no win
  if (players.length < 2) return { ...next, phase: 'stopped', focused: [] }
  // everyone left was already focused, so play unlocks
  if (next.phase === 'focus' && focused.length >= players.length) return { ...next, phase: 'play', event: null, cleared: null }
  // their cards were the last ones out, so the level is done, and the notice carries over to the next deal
  if (next.phase === 'play' && allEmpty(next)) return { ...finishLevel(next), notice: next.notice }
  return next
}

// the lowest card anyone still holds, for the bots and tests
export const lowestHeld = (s: GameState) => Math.min(...s.players.flatMap((p) => p.hand))
