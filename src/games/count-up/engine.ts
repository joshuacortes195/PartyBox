// the count up rules engine, a pure function: (state, action, who) => new state
// no react in here so the host's phone, the tests and the bot playtest all share it

export const DECK_SIZE = 100
export const MAX_LIVES = 5
export const MAX_STARS = 3

// how many levels and lives each table size starts with
export const START: Record<number, { levels: number; lives: number; stars: number }> = {
  2: { levels: 12, lives: 2, stars: 1 },
  3: { levels: 10, lives: 3, stars: 1 },
  4: { levels: 8, lives: 4, stars: 1 },
}

// what finishing a level hands out
export const REWARDS: Record<number, 'star' | 'life'> = { 2: 'star', 3: 'life', 5: 'star', 6: 'life', 8: 'star', 9: 'life' }

export interface Player {
  id: string
  name: string
  // secret, sorted lowest first, only this player's phone ever gets it
  hand: number[]
  // how many cards they hold, public so everyone sees the counts
  count: number
}

export interface Thrown { playerId: string; card: number }

// the last thing that paused the game, shown on the focus screen
export type Event =
  | { kind: 'mistake'; playerId: string; card: number; thrown: Thrown[]; seq: number }
  | { kind: 'star'; thrown: Thrown[]; seq: number }

export interface Cleared {
  level: number
  // what the reward was and whether it really got added (it doesn't past the caps)
  reward: 'star' | 'life' | null
  gained: boolean
}

export type Phase = 'focus' | 'play' | 'won' | 'lost'

export interface GameState {
  players: Player[]
  level: number
  lastLevel: number
  lives: number
  stars: number
  phase: Phase
  // who tapped i'm focused for this pause
  focused: string[]
  // cards played this level, lowest first, last one is on top
  pile: number[]
  lastPlay: Thrown | null
  // cards thrown out this level by mistakes and stars
  gone: Thrown[]
  // an open star vote, play is paused while it's up
  vote: { by: string; agreed: string[] } | null
  event: Event | null
  // the level just finished, shown on the next level's focus screen
  cleared: Cleared | null
  seed: number
  // counter the screens watch to fire sounds and animations
  seq: number
}

export interface GameConfig { players: { id: string; name: string }[] }

export type Action =
  | { type: 'focus' }
  | { type: 'play'; card: number }
  | { type: 'suggest' }
  | { type: 'vote'; agree: boolean }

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
  return { ...s, seed, level, players: withHands(s.players, hands), phase: 'focus', focused: [], pile: [], lastPlay: null, gone: [], vote: null }
}

export function createGame(config: GameConfig, seed: number): GameState {
  const n = config.players.length
  const start = START[n] ?? START[Math.min(4, Math.max(2, n))]
  const base: GameState = {
    players: config.players.map((p) => ({ id: p.id, name: p.name, hand: [], count: 0 })),
    level: 1, lastLevel: start.levels, lives: start.lives, stars: start.stars,
    phase: 'focus', focused: [], pile: [], lastPlay: null, gone: [], vote: null,
    event: null, cleared: null, seed: seed >>> 0, seq: 0,
  }
  return deal(base, 1)
}

export const playerById = (s: GameState, id: string) => s.players.find((p) => p.id === id)

// every hand is empty, so the level is done
const allEmpty = (s: GameState) => s.players.every((p) => p.hand.length === 0)

// finishing a level: win on the last one, otherwise hand out the reward and deal the next
function finishLevel(s: GameState): GameState {
  if (s.level >= s.lastLevel) return { ...s, phase: 'won', vote: null, focused: [] }
  const reward = REWARDS[s.level] ?? null
  let { lives, stars } = s
  let gained = false
  if (reward === 'life' && lives < MAX_LIVES) { lives++; gained = true }
  if (reward === 'star' && stars < MAX_STARS) { stars++; gained = true }
  return deal({ ...s, lives, stars, cleared: { level: s.level, reward, gained } }, s.level + 1)
}

// someone plays their lowest card, checks it against every other hand
function play(s: GameState, from: string, card: number): GameState {
  const me = playerById(s, from)
  // only while playing, no vote open, and only the card the phone thinks is their lowest
  if (s.phase !== 'play' || s.vote || !me || me.hand[0] !== card) return s
  const seq = s.seq + 1
  const lastPlay = { playerId: from, card }
  // every lower card still held by anyone else gets thrown out
  const thrown: Thrown[] = []
  const hands = s.players.map((p) => {
    if (p.id === from) return p.hand.slice(1)
    const low = p.hand.filter((c) => c < card)
    for (const c of low) thrown.push({ playerId: p.id, card: c })
    return p.hand.filter((c) => c > card)
  })
  let next: GameState = { ...s, seq, players: withHands(s.players, hands), pile: [...s.pile, card], lastPlay }
  if (thrown.length) {
    // a mistake: lose a life, show what got thrown out, then everyone refocuses
    thrown.sort((a, b) => a.card - b.card)
    next = { ...next, lives: s.lives - 1, gone: [...s.gone, ...thrown], event: { kind: 'mistake', playerId: from, card, thrown, seq }, cleared: null }
    if (next.lives <= 0) return { ...next, lives: 0, phase: 'lost', focused: [] }
    if (allEmpty(next)) return finishLevel(next)
    return { ...next, phase: 'focus', focused: [] }
  }
  return allEmpty(next) ? finishLevel(next) : next
}

// the star goes through: everyone throws out their lowest card face up
function spendStar(s: GameState): GameState {
  const seq = s.seq + 1
  const thrown: Thrown[] = s.players.filter((p) => p.hand.length).map((p) => ({ playerId: p.id, card: p.hand[0] }))
  const hands = s.players.map((p) => p.hand.slice(1))
  const next: GameState = {
    ...s, seq, stars: s.stars - 1, vote: null, players: withHands(s.players, hands),
    gone: [...s.gone, ...thrown], event: { kind: 'star', thrown, seq }, cleared: null,
  }
  return allEmpty(next) ? finishLevel(next) : { ...next, phase: 'focus', focused: [] }
}

export function reduce(s: GameState, a: Action, from: string): GameState {
  // only seated players can do anything, and nothing happens once the game is over
  if (!a || typeof a !== 'object' || !playerById(s, from)) return s
  if (s.phase === 'won' || s.phase === 'lost') return s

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
    // asking everyone to use a star, the asker counts as a yes
    case 'suggest': {
      if (s.stars <= 0 || s.vote) return s
      const next = { ...s, vote: { by: from, agreed: [from] } }
      return next.vote.agreed.length === s.players.length ? spendStar(next) : next
    }
    // one vote on the open star, any no closes it
    case 'vote': {
      if (!s.vote || s.vote.agreed.includes(from)) return s
      if (!a.agree) return { ...s, vote: null }
      const agreed = [...s.vote.agreed, from]
      if (agreed.length < s.players.length) return { ...s, vote: { ...s.vote, agreed } }
      return spendStar({ ...s, vote: { ...s.vote, agreed } })
    }
  }
  return s
}

// the lowest card anyone still holds, for the bots and tests
export const lowestHeld = (s: GameState) => Math.min(...s.players.flatMap((p) => p.hand))
