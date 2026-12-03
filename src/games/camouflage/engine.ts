// the camouflage rules engine, a pure function: (state, action, from) => new state
// no react in here so the host's phone, the tests and the bot playtest all share it

import { TOPICS } from './topics'

export type Phase = 'peek' | 'clues' | 'vote' | 'tiebreak' | 'guess' | 'result' | 'over'
export type Goal = 'five' | 'free'
// how a round ended: the hider got away, got caught but named the word, or got caught and missed
export type Outcome = 'escaped' | 'guessed' | 'missed'

export interface Player { id: string; name: string }

export interface GameState {
  players: Player[]
  goal: Goal
  round: number
  // index into TOPICS, everyone sees the topic and its 16 words
  topic: number
  usedTopics: number[]
  // secret, index of the word in the topic, only non hiders get it until the round ends
  word: number | null
  // secret, who's the hider, out in the open once they're caught or the round ends
  hiderId: string | null
  // the first clue giver, also breaks vote ties
  dealerId: string
  // who tapped got it on their card
  ready: string[]
  phase: Phase
  // whose clue it is, counted from the dealer
  turn: number
  // secret while the vote is going
  votes: Record<string, string>
  // who has voted so far, public
  voted: string[]
  // everyone's vote, shown together once the last one is in
  shownVotes: Record<string, string>
  // players tied on the most votes, the dealer picks one
  tied: string[]
  accusedId: string | null
  guessesLeft: number
  // wrong guesses the hider already made, by word index
  guesses: number[]
  outcome: Outcome | null
  // points each player got this round
  gained: Record<string, number>
  scores: Record<string, number>
  winners: string[]
  seed: number
}

export interface GameConfig {
  players: { id: string; name: string }[]
  goal: Goal
  seed: number
}

export type Action =
  | { type: 'ready' }
  | { type: 'said' }
  | { type: 'vote'; target: string }
  | { type: 'pick'; target: string }
  | { type: 'guess'; index: number }
  | { type: 'next' }

export const MIN_PLAYERS = 3
export const MAX_PLAYERS = 8
export const GOAL_POINTS = 5
export const GRID_SIZE = 16

// ---------- seeded random so every game can be replayed in tests ----------

// mulberry32, returns a number 0..1 and the next seed
function rand(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) | 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next]
}

// a whole number from 0 up to n - 1, plus the next seed
function randInt(n: number, seed: number): [number, number] {
  const [r, s] = rand(seed)
  return [Math.floor(r * n), s]
}

// ---------- small lookups the screens use too ----------

export const playerById = (s: GameState, id: string | null | undefined) => s.players.find((p) => p.id === id)
export const nameOf = (s: GameState, id: string | null | undefined) => playerById(s, id)?.name ?? '?'
export const topicOf = (s: GameState) => TOPICS[s.topic]

// everyone in seat order, starting with the dealer and going clockwise
export function clueOrder(s: GameState): string[] {
  const i = Math.max(0, s.players.findIndex((p) => p.id === s.dealerId))
  return s.players.map((_, k) => s.players[(i + k) % s.players.length].id)
}

// whose turn it is to say a clue, null outside the clue phase
export const cluePlayer = (s: GameState) => (s.phase === 'clues' ? clueOrder(s)[s.turn] ?? null : null)

// 7 and 8 player games put the grid away once the clues are done
export const hidesGrid = (players: number) => players >= 7
export const gridHidden = (s: GameState) => hidesGrid(s.players.length) && (s.phase === 'vote' || s.phase === 'tiebreak')

// 3 players give the caught hider 2 guesses, everyone else 1
export const guessesFor = (players: number) => (players === 3 ? 2 : 1)

// ---------- starting a game and a round ----------

// picks a fresh topic, word and hider for a new round
function dealRound(s: GameState): GameState {
  let seed = s.seed
  // topics don't repeat until every one has been used
  let left = TOPICS.map((_, i) => i).filter((i) => !s.usedTopics.includes(i))
  if (left.length === 0) left = TOPICS.map((_, i) => i)
  const [t, s1] = randInt(left.length, seed)
  const topic = left[t]
  const [word, s2] = randInt(GRID_SIZE, s1)
  const [h, s3] = randInt(s.players.length, s2)
  seed = s3
  return {
    ...s, round: s.round + 1, topic, usedTopics: left.length === TOPICS.length ? [topic] : [...s.usedTopics, topic],
    word, hiderId: s.players[h].id, ready: [], phase: 'peek', turn: 0, votes: {}, voted: [], shownVotes: {}, tied: [],
    accusedId: null, guessesLeft: guessesFor(s.players.length), guesses: [], outcome: null, gained: {}, seed,
  }
}

export function createGame({ players, goal, seed }: GameConfig): GameState {
  // the first dealer is random
  const [d, s1] = randInt(players.length, seed)
  const base: GameState = {
    players: players.map((p) => ({ id: p.id, name: p.name })), goal, round: 0, topic: 0, usedTopics: [],
    word: null, hiderId: null, dealerId: players[d].id, ready: [], phase: 'peek', turn: 0, votes: {}, voted: [],
    shownVotes: {}, tied: [], accusedId: null, guessesLeft: 1, guesses: [], outcome: null, gained: {},
    scores: Object.fromEntries(players.map((p) => [p.id, 0])), winners: [], seed: s1,
  }
  return dealRound(base)
}

// ---------- helpers that change a fresh copy ----------

// a copy we can change freely without touching the old state
function clone(s: GameState): GameState {
  return {
    ...s, players: s.players.map((p) => ({ ...p })), usedTopics: [...s.usedTopics], ready: [...s.ready], votes: { ...s.votes },
    voted: [...s.voted], shownVotes: { ...s.shownVotes }, tied: [...s.tied], guesses: [...s.guesses],
    gained: { ...s.gained }, scores: { ...s.scores }, winners: [...s.winners],
  }
}

// hands out the points for how the round ended and checks for a winner
function score(n: GameState, outcome: Outcome): GameState {
  n.outcome = outcome
  const hider = n.hiderId!
  n.gained = Object.fromEntries(n.players.map((p) => [p.id, 0]))
  if (outcome === 'escaped') n.gained[hider] = 2
  if (outcome === 'guessed') n.gained[hider] = 1
  if (outcome === 'missed') for (const p of n.players) if (p.id !== hider) n.gained[p.id] = 2
  for (const p of n.players) n.scores[p.id] = (n.scores[p.id] ?? 0) + n.gained[p.id]
  // first to 5 wins, everyone level on the top score shares it
  if (n.goal === 'five') {
    const top = Math.max(...n.players.map((p) => n.scores[p.id]))
    if (top >= GOAL_POINTS) n.winners = n.players.filter((p) => n.scores[p.id] === top).map((p) => p.id)
  }
  n.phase = n.winners.length ? 'over' : 'result'
  return n
}

// the vote is settled on one player: a wrong pick lets the hider escape, the right one gets a guess
function accuse(n: GameState, target: string): GameState {
  n.accusedId = target
  n.tied = []
  if (target !== n.hiderId) return score(n, 'escaped')
  n.phase = 'guess'
  return n
}

// counts the votes once the last one is in
function countVotes(n: GameState): GameState {
  n.shownVotes = { ...n.votes }
  const tally: Record<string, number> = {}
  for (const t of Object.values(n.votes)) tally[t] = (tally[t] ?? 0) + 1
  const top = Math.max(...Object.values(tally))
  // keeps seat order so the tie list reads the same on every phone
  const leaders = n.players.filter((p) => tally[p.id] === top).map((p) => p.id)
  if (leaders.length === 1) return accuse(n, leaders[0])
  n.tied = leaders
  n.phase = 'tiebreak'
  return n
}

// ---------- the reducer ----------

export function reduce(s: GameState, a: Action, from: string): GameState {
  const me = playerById(s, from)
  if (!me) return s
  switch (a.type) {
    // looked at the card, the clues start once everyone has
    case 'ready': {
      if (s.phase !== 'peek' || s.ready.includes(from)) return s
      const n = clone(s)
      n.ready.push(from)
      if (n.ready.length === n.players.length) n.phase = 'clues'
      return n
    }
    // the player whose turn it is said their word out loud
    case 'said': {
      if (s.phase !== 'clues' || cluePlayer(s) !== from) return s
      return nextClue(s)
    }
    // one vote for someone other than yourself, hidden until everyone's in
    case 'vote': {
      if (s.phase !== 'vote' || from in s.votes || a.target === from || !playerById(s, a.target)) return s
      const n = clone(s)
      n.votes[from] = a.target
      n.voted.push(from)
      return n.voted.length === n.players.length ? countVotes(n) : n
    }
    // the dealer breaks a tie, only between the tied players
    case 'pick': {
      if (s.phase !== 'tiebreak' || from !== s.dealerId || !s.tied.includes(a.target)) return s
      return accuse(clone(s), a.target)
    }
    // the caught hider names the word off the grid
    case 'guess': {
      if (s.phase !== 'guess' || from !== s.hiderId) return s
      if (!Number.isInteger(a.index) || a.index < 0 || a.index >= GRID_SIZE || s.guesses.includes(a.index)) return s
      const n = clone(s)
      if (a.index === n.word) return score(n, 'guessed')
      n.guesses.push(a.index)
      n.guessesLeft -= 1
      return n.guessesLeft > 0 ? n : score(n, 'missed')
    }
    // on to the next round, the last hider deals it
    case 'next': {
      if (s.phase !== 'result') return s
      const n = clone(s)
      n.dealerId = n.hiderId!
      return dealRound(n)
    }
  }
  return s
}

// moves the clue turn along, and on to the vote after the last one
function nextClue(s: GameState): GameState {
  const n = clone(s)
  n.turn += 1
  if (n.turn >= n.players.length) n.phase = 'vote'
  return n
}

// host fix: starts the clues without waiting on a phone, or moves past a player who's stuck
export function hostSkip(s: GameState): GameState {
  if (s.phase === 'peek') {
    const n = clone(s)
    n.ready = n.players.map((p) => p.id)
    n.phase = 'clues'
    return n
  }
  if (s.phase === 'clues') return nextClue(s)
  return s
}

// ---------- secrets ----------

// one player's private part of the game
export interface Secret {
  hider: boolean
  word?: number
  vote?: string
}

// whether everyone may know who the hider is yet
const hiderOut = (s: GameState) => s.phase === 'guess' || s.phase === 'result' || s.phase === 'over'
// whether everyone may know the word yet
const wordOut = (s: GameState) => s.phase === 'result' || s.phase === 'over'

// splits the game into the public copy and each player's secrets
export function hide(s: GameState): { pub: GameState; secrets: Record<string, Secret> } {
  // the seed is wiped too, it would let someone replay every pick
  const pub: GameState = { ...s, word: wordOut(s) ? s.word : null, hiderId: hiderOut(s) ? s.hiderId : null, votes: {}, seed: 0 }
  const secrets: Record<string, Secret> = {}
  for (const p of s.players) {
    const hider = p.id === s.hiderId
    const sec: Secret = { hider }
    if (!hider) sec.word = s.word ?? undefined
    if (p.id in s.votes) sec.vote = s.votes[p.id]
    secrets[p.id] = sec
  }
  return { pub, secrets }
}

// puts one player's secrets back into the public copy on their phone
export function reveal(pub: GameState, mine: unknown, me: string): GameState {
  const sec = mine as Secret | undefined
  if (!sec || typeof sec !== 'object') return pub
  return {
    ...pub,
    word: pub.word ?? sec.word ?? null,
    hiderId: pub.hiderId ?? (sec.hider ? me : null),
    votes: sec.vote === undefined ? {} : { [me]: sec.vote },
  }
}
