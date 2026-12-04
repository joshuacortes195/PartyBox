// the frequency rules engine, a pure function: (state, action, who) => new state
// no react in here so the host's phone, the tests and the bot playtest all share it

import { CARDS } from './cards'
import type { Spectrum } from './cards'

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 12
// teams need 4 players and 2 on each side
export const MIN_TEAM_PLAYERS = 4
export const MIN_PER_TEAM = 2
export const GOAL_MIN = 5
export const GOAL_MAX = 20
export const GOAL_DEFAULT = 10
// how many cards a co-op game starts with
export const COOP_DECK = 7
// each scoring wedge is 7 degrees wide, five of them centered on the target
export const WEDGE = 7
export const CLUE_MAX = 60

export type Mode = 'teams' | 'coop'
export type Team = 0 | 1
export type Side = 'left' | 'right'
export type Phase = 'peek' | 'guess' | 'call' | 'reveal' | 'over'

export interface Player { id: string; name: string; team: Team }

// someone the host took out because their phone died, numbered so each phone shows the notice once
export interface Gone { id: string; name: string; team: Team; seq: number }

// why a game ended early after a removal: a team with nobody left, a team with nobody to guess, or co-op down to one
export type EndReason = { why: 'empty' | 'alone'; team: Team } | { why: 'few' }

// what happened on the last turn, shown on the reveal screen
export interface Result {
  team: Team
  tunerId: string
  card: Spectrum
  clue: string
  needle: number
  target: number
  // wedge the needle landed in: 4, 3, 2 or 0
  hit: number
  // points the active team (or the co-op group) got
  points: number
  // the other team's left or right call and whether it was right
  call: Side | null
  callRight: boolean | null
  // whether the other team got the +1
  bonus: boolean
  // the call didn't count because of a bullseye
  bonusBlocked: boolean
  // the same team goes again because they hit 4 and are still behind
  catchUp: boolean
  // co-op only: a bullseye added a card to the deck
  extraCard: boolean
}

export interface GameState {
  mode: Mode
  players: Player[]
  scores: [number, number]
  goal: number
  // whose turn it is (always 0 in co-op)
  active: Team
  // how many turns each team has had, picks the next tuner in that team
  turns: [number, number]
  tunerId: string
  phase: Phase
  card: Spectrum
  // secret: the middle of the 4 point wedge, only the tuner sees it before the reveal
  target: number | null
  needle: number
  // last move stamp per phone, so a late resend can't drag the needle back
  moveAt: Record<string, number>
  clue: string
  call: Side | null
  result: Result | null
  // secret: card numbers still to come, reshuffled when it runs out
  deck: number[]
  // co-op: cards left to play after this one
  deckLeft: number
  // co-op: cards played so far, bonus cards included
  played: number
  winner: Team | null
  // players the host removed, oldest first
  gone: Gone[]
  // set when a removal ended the game early
  ended: EndReason | null
  round: number
  seed: number
}

export interface GameConfig {
  players: { id: string; name: string }[]
  mode: Mode
  // team per player id, teams mode only
  teams?: Record<string, Team>
  goal?: number
}

export type Action =
  | { type: 'clue'; text: string }
  | { type: 'move'; angle: number; at: number }
  | { type: 'lock'; angle?: number }
  | { type: 'call'; side: Side }
  | { type: 'next' }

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

// keeps an angle on the dial and to one decimal so scoring never trips on float noise
export const clampAngle = (a: number) => Math.round(Math.min(180, Math.max(0, a)) * 10) / 10

// which wedge the needle is in: 4 for the middle, then 3, then 2, else 0
export function pointsFor(needle: number, target: number): number {
  const d = Math.round(Math.abs(needle - target) * 1000) / 1000
  if (d <= WEDGE / 2) return 4
  if (d <= WEDGE * 1.5) return 3
  if (d <= WEDGE * 2.5) return 2
  return 0
}

// co-op points: a bullseye counts 3 (and adds a card), the others count what they say
export const coopPoints = (hit: number) => (hit === 4 ? 3 : hit)

// the tier label for a co-op total
export const TIERS: { min: number; label: string }[] = [
  { min: 25, label: 'Perfect tuning' },
  { min: 22, label: 'Nearly perfect' },
  { min: 19, label: 'Excellent' },
  { min: 16, label: 'Great' },
  { min: 13, label: 'Very good' },
  { min: 10, label: 'Good' },
  { min: 7, label: 'Not bad' },
  { min: 4, label: 'Getting there' },
  { min: 0, label: 'Keep practicing' },
]
export const tierFor = (total: number) => TIERS.find((t) => total >= t.min)!.label

// players on one team, in seat order
export const teamOf = (s: GameState, t: Team) => s.players.filter((p) => p.team === t)
// names of removed players still show up on old results
export const nameOf = (s: GameState, id: string) => s.players.find((p) => p.id === id)?.name ?? s.gone?.find((p) => p.id === id)?.name ?? '?'
export const teamName = (t: Team) => `Team ${t + 1}`
export const other = (t: Team): Team => (t === 0 ? 1 : 0)

// who may drag and lock: the active team minus the tuner
export const isGuesser = (s: GameState, id: string) => id !== s.tunerId && s.players.some((p) => p.id === id && p.team === s.active)
// who may call left or right: anyone on the team that isn't playing
export const isCaller = (s: GameState, id: string) => s.mode === 'teams' && s.players.some((p) => p.id === id && p.team === other(s.active))

// a teams game tied at or past the goal keeps going until one team is ahead
export const suddenDeath = (s: GameState) => s.mode === 'teams' && s.winner === null && s.scores[0] === s.scores[1] && s.scores[0] >= s.goal

// the tuner the given team would use next
export function nextTuner(s: GameState, t: Team): string {
  const members = teamOf(s, t)
  return members[s.turns[t] % members.length].id
}

// whether teams are split so a teams game can start
export function teamsReady(players: { id: string }[], teams: Record<string, Team> | undefined) {
  if (players.length < MIN_TEAM_PLAYERS || !teams) return false
  const a = players.filter((p) => teams[p.id] === 0).length
  const b = players.filter((p) => teams[p.id] === 1).length
  return a >= MIN_PER_TEAM && b >= MIN_PER_TEAM && a + b === players.length
}

// pulls the next card off the secret deck, reshuffling all cards once it's used up
function drawCard(s: GameState): GameState {
  let { deck, seed } = s
  if (!deck.length) [deck, seed] = shuffle(CARDS.map((_, i) => i), seed)
  return { ...s, card: CARDS[deck[0]], deck: deck.slice(1), seed }
}

// starts a turn for team t: next tuner, new card, new secret target, needle back in the middle
function startTurn(s: GameState, t: Team): GameState {
  const tunerId = nextTuner(s, t)
  const turns: [number, number] = [...s.turns]
  turns[t] += 1
  const drawn = drawCard(s)
  const [r, seed] = rand(drawn.seed)
  return {
    ...drawn,
    seed,
    active: t,
    turns,
    tunerId,
    phase: 'peek',
    target: clampAngle(r * 180),
    needle: 90,
    clue: '',
    call: null,
    round: s.round + 1,
  }
}

export function createGame(config: GameConfig, seed: number): GameState {
  const mode: Mode = config.mode === 'coop' ? 'coop' : 'teams'
  // teams come from the host, and fall back to alternating seats if the split doesn't work
  const split = mode === 'teams' && teamsReady(config.players, config.teams)
  const players: Player[] = config.players.map((p, i) => ({ id: p.id, name: p.name, team: mode === 'coop' ? 0 : split ? config.teams![p.id] : ((i % 2) as Team) }))
  const goal = Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(config.goal ?? GOAL_DEFAULT)))
  const base: GameState = {
    mode,
    players,
    // team 2 goes second so it starts with a point
    scores: mode === 'teams' ? [0, 1] : [0, 0],
    goal,
    active: 0,
    turns: [0, 0],
    tunerId: '',
    phase: 'peek',
    card: CARDS[0],
    target: null,
    needle: 90,
    moveAt: {},
    clue: '',
    call: null,
    result: null,
    deck: [],
    deckLeft: COOP_DECK,
    played: 0,
    winner: null,
    gone: [],
    ended: null,
    round: 0,
    seed,
  }
  const first = startTurn(base, 0)
  // co-op: the first card comes off the deck of 7
  return mode === 'coop' ? { ...first, deckLeft: COOP_DECK - 1, played: 1 } : first
}

// works out the score once the needle is locked (and the call is in, in teams mode)
function score(s: GameState): GameState {
  const target = s.target!
  const hit = pointsFor(s.needle, target)
  const base: Result = {
    team: s.active,
    tunerId: s.tunerId,
    card: s.card,
    clue: s.clue,
    needle: s.needle,
    target,
    hit,
    points: 0,
    call: s.call,
    callRight: null,
    bonus: false,
    bonusBlocked: false,
    catchUp: false,
    extraCard: false,
  }

  // co-op: add up, a bullseye adds a card, the game ends when the deck is empty
  if (s.mode === 'coop') {
    const points = coopPoints(hit)
    const extraCard = hit === 4
    const deckLeft = s.deckLeft + (extraCard ? 1 : 0)
    const result = { ...base, points, extraCard }
    return { ...s, scores: [s.scores[0] + points, 0], deckLeft, result, phase: deckLeft === 0 ? 'over' : 'reveal' }
  }

  // teams: the active team scores, the other team's call gets +1 unless it was a bullseye
  const scores: [number, number] = [...s.scores]
  scores[s.active] += hit
  const callRight = s.call ? (s.call === 'left' ? target < s.needle : target > s.needle) : null
  const bonusBlocked = hit === 4 && s.call !== null
  const bonus = !!callRight && hit !== 4
  if (bonus) scores[other(s.active)] += 1

  // somebody at or past the goal with the scores apart ends it, a tie up there keeps going
  const top = Math.max(scores[0], scores[1])
  const winner: Team | null = top >= s.goal && scores[0] !== scores[1] ? (scores[0] > scores[1] ? 0 : 1) : null
  // a bullseye while still behind means the same team goes again
  const catchUp = winner === null && hit === 4 && scores[s.active] < scores[other(s.active)]
  const result = { ...base, points: hit, callRight, bonus, bonusBlocked, catchUp }
  return { ...s, scores, result, winner, phase: winner === null ? 'reveal' : 'over' }
}

export function reduce(s: GameState, a: Action, from: string): GameState {
  if (!a || typeof a !== 'object' || !s.players.some((p) => p.id === from)) return s
  switch (a.type) {
    // the tuner gives one clue (typed, or blank when said out loud) and the cover closes
    case 'clue': {
      if (s.phase !== 'peek' || from !== s.tunerId || typeof a.text !== 'string') return s
      const text = a.text.replace(/\s+/g, ' ').trim().slice(0, CLUE_MAX)
      // no numbers in a clue
      if (/\d/.test(text)) return s
      return { ...s, phase: 'guess', clue: text }
    }

    // a guesser drags the shared needle
    case 'move': {
      if (s.phase !== 'guess' || !isGuesser(s, from) || typeof a.angle !== 'number' || !Number.isFinite(a.angle) || typeof a.at !== 'number') return s
      // a stale resend from the same phone is ignored
      if (a.at <= (s.moveAt[from] ?? -Infinity)) return s
      const needle = clampAngle(a.angle)
      return { ...s, needle, moveAt: { ...s.moveAt, [from]: a.at } }
    }

    // a guesser locks the needle where they see it
    case 'lock': {
      if (s.phase !== 'guess' || !isGuesser(s, from)) return s
      const needle = typeof a.angle === 'number' && Number.isFinite(a.angle) ? clampAngle(a.angle) : s.needle
      const locked = { ...s, needle }
      // co-op has no left or right call, straight to the score
      return s.mode === 'coop' ? score(locked) : { ...locked, phase: 'call' }
    }

    // the other team calls whether the target is left or right of the needle
    case 'call': {
      if (s.phase !== 'call' || !isCaller(s, from) || (a.side !== 'left' && a.side !== 'right')) return s
      return score({ ...s, call: a.side })
    }

    // anyone moves on from the reveal to the next card
    case 'next': {
      if (s.phase !== 'reveal' || !s.result) return s
      if (s.mode === 'coop') return { ...startTurn(s, 0), deckLeft: s.deckLeft - 1, played: s.played + 1 }
      return startTurn(s, s.result.catchUp ? s.active : other(s.active))
    }
    default:
      return s
  }
}

// host fix for a stuck step: a missing tuner's clue counts as said out loud, a missing team locks or skips the call
export function hostSkip(s: GameState): GameState {
  switch (s.phase) {
    case 'peek':
      return { ...s, phase: 'guess', clue: '' }
    case 'guess':
      return s.mode === 'coop' ? score(s) : { ...s, phase: 'call' }
    case 'call':
      return score(s)
    case 'reveal':
      return reduce(s, { type: 'next' }, s.players[0].id)
    default:
      return s
  }
}

// keeps a team's tuner rotation pointing at the same next person once a player is taken out
function dropFromRotation(turns: [number, number], members: Player[], id: string, t: Team): [number, number] {
  const out: [number, number] = [...turns]
  const i = members.findIndex((p) => p.id === id)
  const p = turns[t] % members.length
  const left = members.length - 1
  // everyone before the pointer shifts down one, so the pointer does too
  const at = i < p ? p - 1 : p
  out[t] = left > 0 ? at % left : 0
  return out
}

// host fix for a player whose phone died for good: they leave their team and the tuner rotation
export function hostRemove(s: GameState, id: string): GameState {
  const p = s.players.find((x) => x.id === id)
  if (s.phase === 'over' || !p) return s
  const players = s.players.filter((x) => x.id !== id)
  const moveAt = { ...s.moveAt }
  delete moveAt[id]
  const gone = [...(s.gone ?? []), { id, name: p.name, team: p.team, seq: (s.gone?.length ?? 0) + 1 }]
  const turns = dropFromRotation(s.turns, teamOf(s, p.team), id, p.team)
  const n: GameState = { ...s, players, moveAt, gone, turns }
  const live = s.phase !== 'reveal'

  // ends the game right here, an unscored card's target is thrown away so nobody ever sees it
  const end = (ended: EndReason, winner: Team | null): GameState => ({
    ...n,
    phase: 'over',
    ended,
    winner,
    target: live ? null : n.target,
    result: null,
    // co-op: the card on the table wasn't scored, so it doesn't count as played
    played: live && s.mode === 'coop' ? Math.max(0, n.played - 1) : n.played,
  })

  if (s.mode === 'coop') {
    if (players.length < 2) return end({ why: 'few' }, null)
  } else {
    // a team with nobody left, or only one player and so nobody to guess, loses
    const size = teamOf(n, p.team).length
    if (size === 0) return end({ why: 'empty', team: p.team }, other(p.team))
    if (size === 1) return end({ why: 'alone', team: p.team }, other(p.team))
  }

  // the tuner left before the reveal: the card is dropped unscored and the same team goes again
  // with its next tuner (in co-op the swapped card doesn't cost the group one of its cards)
  if (live && id === s.tunerId) return startTurn(n, s.active)
  return n
}

// what only the tuner gets before the reveal
export interface Secret { target: number }

// the secret stays out of the public copy until the reveal, the deck order and seed never go out
export function hide(s: GameState): { pub: GameState; secrets: Record<string, unknown> } {
  const open = s.phase === 'reveal' || s.phase === 'over'
  const pub: GameState = { ...s, deck: [], seed: 0, target: open ? s.target : null }
  const secrets: Record<string, unknown> = open || s.target === null ? {} : { [s.tunerId]: { target: s.target } satisfies Secret }
  return { pub, secrets }
}

// puts the tuner's target back in on their own phone
export function reveal(pub: GameState, mine: unknown): GameState {
  const m = mine as Secret | undefined
  return m && typeof m.target === 'number' ? { ...pub, target: m.target } : pub
}
