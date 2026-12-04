// the secret names rules engine, a pure function: (state, action, from) => new state
// no react in here so the host's phone, the tests and the bot playtest all share it

import { WORD_BANK } from './words'

export type Squad = 'orange' | 'teal'
export type Kind = Squad | 'bystander' | 'trap'
export type Phase = 'clue' | 'guess' | 'freeReveal' | 'over'
export type WinReason = 'words' | 'trap' | 'left'

export interface Player { id: string; name: string; squad: Squad }

export interface Clue { word: string; number: number; by: string }

// public things that happened, phones show them as toasts
export type SnEvent =
  | { k: 'clue'; seq: number; squad: Squad; word: string; number: number; by: string }
  | { k: 'guess'; seq: number; squad: Squad; by: string; index: number; kind: Kind; endsTurn: boolean }
  | { k: 'end'; seq: number; squad: Squad; by: string }
  | { k: 'flag'; seq: number; squad: Squad; by: string }
  | { k: 'free'; seq: number; squad: Squad; by: string; index: number }
  | { k: 'win'; seq: number; squad: Squad; reason: WinReason }
  // the host took out a player whose phone died, giver is the new clue giver when it was theirs
  | { k: 'left'; seq: number; squad: Squad; by: string; giver: string | null }

export interface GameState {
  players: Player[]
  // players the host took out mid game, kept so their name still shows in the news
  gone: Player[]
  // each squad's clue giver
  givers: Record<Squad, string>
  // the host's id, only they can start a new board
  hostId: string
  words: string[]
  // secret, which card is whose, only the clue givers get it until the game ends
  key: Kind[]
  // public, what each card turned out to be once it's turned over, null while hidden
  revealed: (Kind | null)[]
  starter: Squad
  turn: Squad
  phase: Phase
  clue: Clue | null
  guessesMade: number
  // the clue giver who flagged the last clue and gets a free reveal
  flagger: string | null
  winner: Squad | null
  winReason: WinReason | null
  // the card that ended the game when it was the trap
  trapIndex: number | null
  events: SnEvent[]
  seq: number
  seed: number
}

export interface GameConfig {
  players: Player[]
  // null means pick one at random
  givers: Record<Squad, string | null>
  hostId: string
  // which squad goes first, random when left out
  starter?: Squad
  seed: number
}

export type Action =
  | { type: 'clue'; word: string; number: number }
  | { type: 'guess'; index: number }
  | { type: 'endTurn' }
  | { type: 'flag' }
  | { type: 'freeReveal'; index: number }
  | { type: 'again' }

export const MIN_PLAYERS = 4
export const MAX_PLAYERS = 12
export const BOARD_SIZE = 25
export const STARTER_WORDS = 9
export const SECOND_WORDS = 8
export const BYSTANDERS = 7
export const MAX_CLUE_NUMBER = 9
const KEEP_EVENTS = 12

// ---------- seeded random so every game can be replayed in tests ----------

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

// ---------- small lookups the screens use too ----------

export const other = (q: Squad): Squad => (q === 'orange' ? 'teal' : 'orange')
export const playerById = (s: GameState, id: string | null | undefined) => s.players.find((p) => p.id === id)
export const nameOf = (s: GameState, id: string | null | undefined) => (playerById(s, id) ?? s.gone?.find((p) => p.id === id))?.name ?? '?'
export const isGiver = (s: GameState, id: string) => s.givers.orange === id || s.givers.teal === id
export const squadOf = (s: GameState, id: string): Squad | null => playerById(s, id)?.squad ?? null

// how many words each squad has on this board
export const wordsFor = (s: { starter: Squad }, q: Squad) => (q === s.starter ? STARTER_WORDS : SECOND_WORDS)

// how many of a squad's words are still face down, from the public reveals
export const wordsLeft = (s: GameState, q: Squad) => wordsFor(s, q) - s.revealed.filter((k) => k === q).length

// most guesses allowed for a clue, null means no limit
export const maxGuesses = (c: Clue | null) => (!c || c.number === 0 ? null : c.number + 1)

// compares words ignoring case and spaces
export const norm = (w: string) => w.toLowerCase().replace(/\s+/g, '')

// why a clue isn't allowed, null when it's fine
export function clueProblem(s: GameState, word: string, number: number): string | null {
  const w = word.trim()
  if (!w) return 'Type a clue word.'
  if (/\s/.test(w)) return 'One word only, no spaces.'
  if (w.length > 24) return 'That word is too long, 24 letters at most.'
  if (!Number.isInteger(number) || number < 0 || number > MAX_CLUE_NUMBER) return 'Pick a number from 0 to 9.'
  // a word that is still face down on the board can't be the clue
  const hit = s.words.find((b, i) => s.revealed[i] === null && norm(b) === norm(w))
  if (hit) return `${hit.toUpperCase()} is still on the board, so it can't be the clue.`
  return null
}

// ---------- starting a game ----------

// draws 25 different words from the bank
export function drawWords(seed: number): [string[], number] {
  const [all, s] = shuffle([...new Set(WORD_BANK)], seed)
  return [all.slice(0, BOARD_SIZE), s]
}

// lays out the secret key: 9 for the starter, 8 for the other, 7 bystanders, 1 trap
export function makeKey(starter: Squad, seed: number): [Kind[], number] {
  const kinds: Kind[] = [...Array(STARTER_WORDS).fill(starter), ...Array(SECOND_WORDS).fill(other(starter)), ...Array(BYSTANDERS).fill('bystander'), 'trap']
  return shuffle(kinds, seed)
}

export function createGame({ players, givers, hostId, starter, seed }: GameConfig): GameState {
  let s = seed
  // picks a random clue giver for any squad left on random, or one whose pick isn't on that squad
  const pickGiver = (q: Squad) => {
    const members = players.filter((p) => p.squad === q)
    const chosen = givers[q]
    if (chosen && members.some((p) => p.id === chosen)) return chosen
    const [r, n] = rand(s)
    s = n
    return members[Math.floor(r * members.length)]?.id ?? ''
  }
  const g = { orange: pickGiver('orange'), teal: pickGiver('teal') }
  // a random starting squad unless one was handed in
  let first = starter
  if (!first) {
    const [r, n] = rand(s)
    s = n
    first = r < 0.5 ? 'orange' : 'teal'
  }
  const [words, s1] = drawWords(s)
  const [key, s2] = makeKey(first, s1)
  return {
    players: players.map((p) => ({ id: p.id, name: p.name, squad: p.squad })),
    gone: [],
    givers: g,
    hostId,
    words,
    key,
    revealed: Array(BOARD_SIZE).fill(null),
    starter: first,
    turn: first,
    phase: 'clue',
    clue: null,
    guessesMade: 0,
    flagger: null,
    winner: null,
    winReason: null,
    trapIndex: null,
    events: [],
    seq: 0,
    seed: s2,
  }
}

// ---------- moves ----------

// adds one public event and keeps the list short
// an event before it gets its number
type NoSeq<E> = E extends SnEvent ? Omit<E, 'seq'> : never
function log(s: GameState, e: NoSeq<SnEvent>): GameState {
  const seq = s.seq + 1
  return { ...s, seq, events: [...s.events, { ...e, seq } as SnEvent].slice(-KEEP_EVENTS) }
}

// hands the turn to the other squad, waiting on their clue
const passTurn = (s: GameState, to: Squad): GameState => ({ ...s, turn: to, phase: 'clue', clue: null, guessesMade: 0, flagger: null })

// ends the game with a winner
function win(s: GameState, q: Squad, reason: WinReason, trapIndex: number | null = null): GameState {
  return log({ ...s, phase: 'over', winner: q, winReason: reason, trapIndex, clue: null, flagger: null }, { k: 'win', squad: q, reason })
}

// turns one card over and checks whether that finished either squad's words
function flip(s: GameState, index: number): { s: GameState; won: Squad | null } {
  const revealed = [...s.revealed]
  revealed[index] = s.key[index]
  const next = { ...s, revealed }
  // the check runs after every reveal, a squad wins even if the other side found its last word
  for (const q of ['orange', 'teal'] as Squad[]) if (wordsLeft(next, q) === 0) return { s: next, won: q }
  return { s: next, won: null }
}

// a valid card to turn over
const faceDown = (s: GameState, index: unknown): index is number => Number.isInteger(index) && (index as number) >= 0 && (index as number) < BOARD_SIZE && s.revealed[index as number] === null

export function reduce(s: GameState, a: Action, from: string): GameState {
  if (!a || typeof a !== 'object') return s
  const me = playerById(s, from)

  // host deals a fresh board, the other squad starts this time
  if (a.type === 'again') {
    if (from !== s.hostId || !canPlayAgain(s)) return s
    const [r, n] = rand(s.seed)
    return createGame({ players: s.players, givers: s.givers, hostId: s.hostId, starter: other(s.starter), seed: (Math.floor(r * 4294967296) ^ n) >>> 0 })
  }
  if (!me) return s

  switch (a.type) {
    // the active clue giver sends one word and a number
    case 'clue': {
      if (s.phase !== 'clue' || from !== s.givers[s.turn]) return s
      if (typeof a.word !== 'string' || typeof a.number !== 'number' || clueProblem(s, a.word, a.number)) return s
      const word = a.word.trim().toUpperCase()
      return log({ ...s, phase: 'guess', clue: { word, number: a.number, by: from }, guessesMade: 0 }, { k: 'clue', squad: s.turn, word, number: a.number, by: from })
    }

    // a guesser on the active squad turns a card over
    case 'guess': {
      if (s.phase !== 'guess' || me.squad !== s.turn || isGiver(s, from) || !faceDown(s, a.index)) return s
      const kind = s.key[a.index]
      const { s: flipped, won } = flip({ ...s, guessesMade: s.guessesMade + 1 }, a.index)
      // the trap loses it on the spot for whoever picked it
      if (kind === 'trap') return win(log(flipped, { k: 'guess', squad: s.turn, by: from, index: a.index, kind, endsTurn: true }), other(s.turn), 'trap', a.index)
      const max = maxGuesses(s.clue)
      const endsTurn = kind !== s.turn || (max !== null && flipped.guessesMade >= max)
      const logged = log(flipped, { k: 'guess', squad: s.turn, by: from, index: a.index, kind, endsTurn: endsTurn && !won })
      if (won) return win(logged, won, 'words')
      return endsTurn ? passTurn(logged, other(s.turn)) : logged
    }

    // the guessers stop early, only after at least one guess
    case 'endTurn': {
      if (s.phase !== 'guess' || me.squad !== s.turn || isGiver(s, from) || s.guessesMade < 1) return s
      return passTurn(log(s, { k: 'end', squad: s.turn, by: from }), other(s.turn))
    }

    // the other squad's clue giver says the clue broke the rules, the turn ends right away
    case 'flag': {
      if (s.phase !== 'guess' || from !== s.givers[other(s.turn)]) return s
      return log({ ...s, phase: 'freeReveal', flagger: from, clue: null }, { k: 'flag', squad: s.turn, by: from })
    }

    // the flagger turns over one of their own words for free, then it's their squad's turn
    case 'freeReveal': {
      if (s.phase !== 'freeReveal' || from !== s.flagger || !faceDown(s, a.index) || s.key[a.index] !== me.squad) return s
      const { s: flipped, won } = flip(s, a.index)
      const logged = log(flipped, { k: 'free', squad: me.squad, by: from, index: a.index })
      if (won) return win(logged, won, 'words')
      return passTurn(logged, me.squad)
    }
  }
  return s
}

// host fix for a stuck turn: ends the guessing, or skips the free reveal
export function hostSkip(s: GameState): GameState {
  if (s.phase === 'guess') return passTurn(log(s, { k: 'end', squad: s.turn, by: s.hostId }), other(s.turn))
  if (s.phase === 'freeReveal') return passTurn(s, other(s.turn))
  return s
}

// a squad needs a clue giver and at least one guesser
export const squadReady = (s: GameState, q: Squad) => s.players.filter((p) => p.squad === q).length >= 2

// a new board only works while both squads still have 2 players
export const canPlayAgain = (s: GameState) => squadReady(s, 'orange') && squadReady(s, 'teal')

// host fix for a player whose phone died: a guesser just leaves, a clue giver is replaced by the next player on that squad
export function hostRemove(s: GameState, id: string): GameState {
  const p = playerById(s, id)
  if (s.phase === 'over' || !p || id === s.hostId) return s
  const q = p.squad
  const wasGiver = s.givers[q] === id
  // the next player on the same squad by seat order, wrapping round
  let giver: string | null = null
  if (wasGiver) {
    const at = s.players.findIndex((x) => x.id === id)
    const order = [...s.players.slice(at + 1), ...s.players.slice(0, at)]
    giver = order.find((x) => x.squad === q)?.id ?? null
  }
  let n: GameState = { ...s, players: s.players.filter((x) => x.id !== id), gone: [...(s.gone ?? []), p] }
  // the new clue giver takes over the key, and the free reveal if the old one had it
  if (wasGiver) n = { ...n, givers: { ...n.givers, [q]: giver ?? '' }, flagger: n.flagger === id ? giver : n.flagger }
  n = log(n, { k: 'left', squad: q, by: id, giver })
  // a squad with nobody left, or only a clue giver and no guessers, can't go on, the other squad wins
  if (!squadReady(n, q)) return win(n, other(q), 'left')
  return n
}

// ---------- secrets ----------

// what only the clue givers get
export interface Secret { key: Kind[] }

// splits the game into what everyone sees and what only the clue givers get
export function hide(s: GameState): { pub: GameState; secrets: Record<string, Secret> } {
  const over = s.phase === 'over'
  // the seed is wiped too, it would let someone rebuild the key
  const pub: GameState = { ...s, key: over ? [...s.key] : [], seed: 0 }
  const secrets: Record<string, Secret> = {}
  if (!over) for (const q of ['orange', 'teal'] as Squad[]) if (s.givers[q]) secrets[s.givers[q]] = { key: [...s.key] }
  return { pub, secrets }
}

// puts the key back on a clue giver's phone
export function reveal(pub: GameState, mine: unknown): GameState {
  const sec = mine as Secret | undefined
  if (!sec || typeof sec !== 'object' || !Array.isArray(sec.key)) return pub
  return { ...pub, key: sec.key }
}
