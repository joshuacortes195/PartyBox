// the bridge command rules engine, a pure function: (state, action, from) => new state
// no react in here so the host's phone, the tests and the bot playtest all share it

export type Role = 'crew' | 'mutineer' | 'traitor'
export type Card = 'crew' | 'mutiny'
export type Power = 'scan' | 'peek' | 'pick' | 'eject'
export type Phase = 'reveal' | 'nominate' | 'vote' | 'discard' | 'enact' | 'veto' | 'power' | 'over'
export type Side = 'crew' | 'mutiny'
export type WinReason = 'crew-directives' | 'traitor-ejected' | 'mutiny-directives' | 'traitor-elected' | 'traitor-left' | 'too-few'
// what else changed when the host took out a player who left
export type LeftNote = 'none' | 'captain' | 'nominee' | 'round' | 'power'

// left means the host took them out because their phone went away, they also count as ejected
export interface Player { id: string; name: string; ejected: boolean; left?: boolean }

// what a scan told the captain, the traitor shows up as a mutineer
export interface Scan { by: string; target: string; team: 'crew' | 'mutineer' }

// public things that happened, phones pop them up so everyone knows
export type BcEvent =
  | { k: 'vote'; seq: number; captainId: string; officerId: string; votes: Record<string, boolean>; passed: boolean }
  | { k: 'enact'; seq: number; card: Card; chaos: boolean }
  | { k: 'veto'; seq: number; agreed: boolean }
  | { k: 'scan'; seq: number; by: string; target: string }
  | { k: 'peek'; seq: number; by: string }
  | { k: 'pick'; seq: number; by: string; target: string }
  | { k: 'eject'; seq: number; by: string; target: string }
  | { k: 'left'; seq: number; target: string; note: LeftNote }
  | { k: 'win'; seq: number; side: Side | null; reason: WinReason }

export interface GameState {
  players: Player[]
  // secret, only the owner (and whoever they know) sees these until the game ends
  roles: Record<string, Role>
  ready: string[]
  phase: Phase
  // the captain candidate, or the sitting captain once elected
  captainId: string
  // the nominee during the vote, the sitting first officer after
  officerId: string | null
  // term limits, only set by elected governments
  lastCaptainId: string | null
  lastOfficerId: string | null
  // after a picked captain's round, rotation goes on from the left of this player
  returnTo: string | null
  // secret while the vote is going
  votes: Record<string, boolean>
  // who has voted so far, public
  voted: string[]
  crew: number
  mutiny: number
  failed: number
  // secret piles, only their counts are public
  draw: Card[]
  discard: Card[]
  hand: Card[]
  drawCount: number
  discardCount: number
  handCount: number
  vetoRefused: boolean
  power: Power | null
  // who got scanned this power, so the captain sees the result before moving on
  powerTarget: string | null
  // everyone who has been scanned this game, public
  scanned: string[]
  // secret, each scan result only goes to the captain who did it
  scans: Scan[]
  // only filled in on the captain's own phone during a peek
  peek?: Card[]
  winner: Side | null
  winReason: WinReason | null
  events: BcEvent[]
  seq: number
  seed: number
  // a new random tag every game, so phones can tell play again started a fresh one
  run: string
}

export interface GameConfig {
  players: { id: string; name: string }[]
  seed: number
  run?: string
}

export type Action =
  | { type: 'ready' }
  | { type: 'nominate'; target: string }
  | { type: 'vote'; yes: boolean }
  | { type: 'discard'; index: number }
  | { type: 'enact'; index: number }
  | { type: 'veto' }
  | { type: 'vetoAnswer'; agree: boolean }
  | { type: 'scan'; target: string }
  | { type: 'pick'; target: string }
  | { type: 'eject'; target: string }
  | { type: 'done' }

export const MIN_PLAYERS = 5
export const MAX_PLAYERS = 10
export const CREW_TO_WIN = 5
export const MUTINY_TO_WIN = 6
export const DECK_CREW = 6
export const DECK_MUTINY = 11

// crew and mutineers per player count, there is always one traitor on top
export const ROLE_COUNTS: Record<number, { crew: number; mutineers: number }> = {
  5: { crew: 3, mutineers: 1 },
  6: { crew: 4, mutineers: 1 },
  7: { crew: 4, mutineers: 2 },
  8: { crew: 5, mutineers: 2 },
  9: { crew: 5, mutineers: 3 },
  10: { crew: 6, mutineers: 3 },
}

// what the captain gets for mutiny directives 1 to 5, by player count
export function powerTrack(players: number): (Power | null)[] {
  if (players <= 6) return [null, null, 'peek', 'eject', 'eject']
  if (players <= 8) return [null, 'scan', 'pick', 'eject', 'eject']
  return ['scan', 'scan', 'pick', 'eject', 'eject']
}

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

export const playerById = (s: GameState, id: string | null | undefined) => s.players.find((p) => p.id === id)
export const nameOf = (s: GameState, id: string | null | undefined) => playerById(s, id)?.name ?? '?'
export const living = (s: GameState) => s.players.filter((p) => !p.ejected)
export const isLiving = (s: GameState, id: string) => !!playerById(s, id) && !playerById(s, id)!.ejected
export const vetoUnlocked = (s: GameState) => s.mutiny >= 5

// the next player clockwise who is still aboard
export function nextLiving(s: GameState, fromId: string): string {
  const i = s.players.findIndex((p) => p.id === fromId)
  for (let k = 1; k <= s.players.length; k++) {
    const p = s.players[(i + k) % s.players.length]
    if (!p.ejected) return p.id
  }
  return fromId
}

// why someone can't be nominated first officer right now, null when they can
export function ineligibleReason(s: GameState, id: string): string | null {
  const p = playerById(s, id)
  if (!p) return 'Not in the game'
  if (p.left) return 'Left the game'
  if (p.ejected) return 'Ejected'
  if (id === s.captainId) return 'Captain'
  if (id === s.lastOfficerId) return 'Last First Officer'
  // with 5 or fewer still aboard, the last captain can be picked again
  if (id === s.lastCaptainId && living(s).length > 5) return 'Last Captain'
  return null
}

// who each player knows about when the game starts
export function startingKnowledge(s: GameState, id: string): Record<string, Role> {
  const role = s.roles[id]
  if (!role || role === 'crew') return {}
  // in bigger games the traitor goes in blind
  if (role === 'traitor' && s.players.length >= 7) return {}
  return Object.fromEntries(Object.entries(s.roles).filter(([pid, r]) => pid !== id && r !== 'crew'))
}

// who holds the secret directives right now
export function handHolders(s: GameState): string[] {
  if (s.phase === 'discard') return [s.captainId]
  if (s.phase === 'enact') return s.officerId ? [s.officerId] : []
  if (s.phase === 'veto') return s.officerId ? [s.officerId, s.captainId] : [s.captainId]
  return []
}

// ---------- starting a game ----------

export function createGame({ players, seed, run = '' }: GameConfig): GameState {
  const counts = ROLE_COUNTS[players.length] ?? ROLE_COUNTS[Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, players.length))]
  // deals out the roles
  const bag: Role[] = [...Array(counts.crew).fill('crew'), ...Array(counts.mutineers).fill('mutineer'), 'traitor']
  const [roleList, s0] = shuffle(bag, seed)
  const roles = Object.fromEntries(players.map((p, i) => [p.id, roleList[i] ?? 'crew'])) as Record<string, Role>
  // shuffles the 17 directives
  const deck: Card[] = [...Array(DECK_CREW).fill('crew'), ...Array(DECK_MUTINY).fill('mutiny')]
  const [draw, s1] = shuffle(deck, s0)
  // the first captain is random
  const [r, s2] = rand(s1)
  const first = players[Math.floor(r * players.length)]
  return {
    players: players.map((p) => ({ id: p.id, name: p.name, ejected: false })),
    roles, ready: [], phase: 'reveal', captainId: first.id, officerId: null,
    lastCaptainId: null, lastOfficerId: null, returnTo: null,
    votes: {}, voted: [], crew: 0, mutiny: 0, failed: 0,
    draw, discard: [], hand: [], drawCount: draw.length, discardCount: 0, handCount: 0,
    vetoRefused: false, power: null, powerTarget: null, scanned: [], scans: [],
    winner: null, winReason: null, events: [], seq: 0, seed: s2, run,
  }
}

// ---------- helpers that change a fresh copy ----------

// a copy we can change freely without touching the old state
function clone(s: GameState): GameState {
  return {
    ...s, players: s.players.map((p) => ({ ...p })), roles: { ...s.roles }, ready: [...s.ready], votes: { ...s.votes },
    voted: [...s.voted], draw: [...s.draw], discard: [...s.discard], hand: [...s.hand], scanned: [...s.scanned],
    scans: [...s.scans], events: [...s.events], seq: s.seq + 1,
  }
}

// keeps the public counts in line with the secret piles
function sync(n: GameState): GameState {
  n.drawCount = n.draw.length
  n.discardCount = n.discard.length
  n.handCount = n.hand.length
  n.voted = Object.keys(n.votes)
  return n
}

// fewer than 3 left in the draw pile, shuffle the discards back in
function refill(n: GameState) {
  if (n.draw.length >= 3) return
  const [pile, seed] = shuffle([...n.draw, ...n.discard], n.seed)
  n.draw = pile
  n.discard = []
  n.seed = seed
}

// ends the game for one side, or for nobody when someone had to leave
function win(n: GameState, side: Side | null, reason: WinReason) {
  n.winner = side
  n.winReason = reason
  n.phase = 'over'
  n.events.push({ k: 'win', seq: n.seq, side, reason })
}

// puts a directive on its track, returns true when that ends the game
function enactCard(n: GameState, card: Card, chaos: boolean): boolean {
  if (card === 'crew') n.crew++
  else n.mutiny++
  n.events.push({ k: 'enact', seq: n.seq, card, chaos })
  if (n.crew >= CREW_TO_WIN) win(n, 'crew', 'crew-directives')
  else if (n.mutiny >= MUTINY_TO_WIN) win(n, 'mutiny', 'mutiny-directives')
  return n.phase === 'over'
}

// captaincy moves on clockwise and a new nomination starts
function nextRound(n: GameState) {
  n.captainId = nextLiving(n, n.returnTo ?? n.captainId)
  n.returnTo = null
  n.officerId = null
  n.phase = 'nominate'
  n.vetoRefused = false
  n.power = null
  n.powerTarget = null
}

// one more failed vote, the third in a row enacts the top directive with no power
function bumpFailed(n: GameState) {
  n.failed++
  if (n.failed < 3) return
  refill(n)
  const card = n.draw.shift()!
  n.failed = 0
  n.lastCaptainId = null
  n.lastOfficerId = null
  if (enactCard(n, card, true)) return
  refill(n)
}

// every vote is in, shows them all and either seats the team or moves on
function countVotes(n: GameState) {
  const aboard = living(n)
  // strict majority yes, a tie fails
  const yes = Object.values(n.votes).filter(Boolean).length
  const passed = yes * 2 > aboard.length
  n.events.push({ k: 'vote', seq: n.seq, captainId: n.captainId, officerId: n.officerId!, votes: n.votes, passed })
  n.votes = {}
  if (!passed) {
    bumpFailed(n)
    if (n.phase !== 'over') nextRound(n)
    return
  }
  // they take office and set the term limits
  n.lastCaptainId = n.captainId
  n.lastOfficerId = n.officerId
  if (n.mutiny >= 3 && n.roles[n.officerId!] === 'traitor') {
    win(n, 'mutiny', 'traitor-elected')
    return
  }
  n.failed = 0
  // captain draws 3 in private
  refill(n)
  n.hand = n.draw.splice(0, 3)
  n.phase = 'discard'
}

// ---------- the reducer ----------

export function reduce(s: GameState, a: Action, from: string): GameState {
  if (!a || typeof a !== 'object' || s.phase === 'over') return s
  const me = playerById(s, from)
  if (!me) return s
  const isCaptain = from === s.captainId

  switch (a.type) {
    // everyone looks at their role, the game starts when all are ready
    case 'ready': {
      if (s.phase !== 'reveal' || s.ready.includes(from)) return s
      const n = clone(s)
      n.ready.push(from)
      if (living(n).every((p) => n.ready.includes(p.id))) n.phase = 'nominate'
      return sync(n)
    }

    // captain candidate puts someone up as first officer
    case 'nominate': {
      if (s.phase !== 'nominate' || !isCaptain || typeof a.target !== 'string' || ineligibleReason(s, a.target)) return s
      const n = clone(s)
      n.officerId = a.target
      n.votes = {}
      n.phase = 'vote'
      return sync(n)
    }

    // every living player votes once, the result shows when the last one is in
    case 'vote': {
      if (s.phase !== 'vote' || me.ejected || from in s.votes || typeof a.yes !== 'boolean') return s
      const n = clone(s)
      n.votes[from] = a.yes
      if (Object.keys(n.votes).length >= living(n).length) countVotes(n)
      return sync(n)
    }

    // captain scraps one of three in secret
    case 'discard': {
      if (s.phase !== 'discard' || !isCaptain || !Number.isInteger(a.index) || a.index < 0 || a.index >= s.hand.length) return s
      const n = clone(s)
      n.discard.push(n.hand.splice(a.index, 1)[0])
      n.phase = 'enact'
      return sync(n)
    }

    // first officer scraps one and enacts the other
    case 'enact': {
      if (s.phase !== 'enact' || from !== s.officerId || !Number.isInteger(a.index) || a.index < 0 || a.index >= s.hand.length) return s
      const n = clone(s)
      const card = n.hand.splice(a.index, 1)[0]
      n.discard.push(...n.hand)
      n.hand = []
      if (enactCard(n, card, false)) return sync(n)
      refill(n)
      // a mutiny directive may hand the captain a power
      const power = card === 'mutiny' ? powerTrack(n.players.length)[n.mutiny - 1] : null
      if (power) {
        n.phase = 'power'
        n.power = power
        n.powerTarget = null
        if (power === 'peek') n.events.push({ k: 'peek', seq: n.seq, by: n.captainId })
      } else nextRound(n)
      return sync(n)
    }

    // first officer asks to throw both away, only after 5 mutiny directives
    case 'veto': {
      if (s.phase !== 'enact' || from !== s.officerId || !vetoUnlocked(s) || s.vetoRefused) return s
      const n = clone(s)
      n.phase = 'veto'
      return sync(n)
    }

    // captain agrees (both scrapped, failed votes +1) or refuses (officer has to enact)
    case 'vetoAnswer': {
      if (s.phase !== 'veto' || !isCaptain || typeof a.agree !== 'boolean') return s
      const n = clone(s)
      n.events.push({ k: 'veto', seq: n.seq, agreed: a.agree })
      if (!a.agree) {
        n.vetoRefused = true
        n.phase = 'enact'
        return sync(n)
      }
      n.discard.push(...n.hand)
      n.hand = []
      refill(n)
      bumpFailed(n)
      if (n.phase !== 'over') nextRound(n)
      return sync(n)
    }

    // captain looks at one player's loyalty, once per player per game
    case 'scan': {
      if (s.phase !== 'power' || s.power !== 'scan' || !isCaptain || s.powerTarget) return s
      if (a.target === from || !isLiving(s, a.target) || s.scanned.includes(a.target)) return s
      const n = clone(s)
      n.scanned.push(a.target)
      n.scans.push({ by: from, target: a.target, team: n.roles[a.target] === 'crew' ? 'crew' : 'mutineer' })
      n.powerTarget = a.target
      n.events.push({ k: 'scan', seq: n.seq, by: from, target: a.target })
      return sync(n)
    }

    // captain closes the scan result or the peek
    case 'done': {
      if (s.phase !== 'power' || !isCaptain) return s
      if (s.power !== 'peek' && !(s.power === 'scan' && s.powerTarget)) return s
      const n = clone(s)
      nextRound(n)
      return sync(n)
    }

    // captain picks the next captain candidate, rotation comes back to their left after
    case 'pick': {
      if (s.phase !== 'power' || s.power !== 'pick' || !isCaptain || a.target === from || !isLiving(s, a.target)) return s
      const n = clone(s)
      n.events.push({ k: 'pick', seq: n.seq, by: from, target: a.target })
      n.returnTo = from
      n.captainId = a.target
      n.officerId = null
      n.phase = 'nominate'
      n.vetoRefused = false
      n.power = null
      n.powerTarget = null
      return sync(n)
    }

    // captain ejects a player, ejecting the traitor wins it for the crew
    case 'eject': {
      if (s.phase !== 'power' || s.power !== 'eject' || !isCaptain || a.target === from || !isLiving(s, a.target)) return s
      const n = clone(s)
      playerById(n, a.target)!.ejected = true
      n.events.push({ k: 'eject', seq: n.seq, by: from, target: a.target })
      if (n.roles[a.target] === 'traitor') win(n, 'crew', 'traitor-ejected')
      // after someone left, an eject can leave too few to play on
      else if (living(n).length < 3) win(n, null, 'too-few')
      else nextRound(n)
      return sync(n)
    }
  }
  return s
}

// host fix for a phone that died on the role screen: start without waiting
export function hostSkip(s: GameState): GameState {
  if (s.phase !== 'reveal') return s
  const n = clone(s)
  n.ready = n.players.map((p) => p.id)
  n.phase = 'nominate'
  return sync(n)
}

// host fix for a player whose phone is gone for good: they're out like an ejected player, role still secret
export function hostRemove(s: GameState, id: string): GameState {
  const p = playerById(s, id)
  if (s.phase === 'over' || !p || p.ejected) return s
  const n = clone(s)
  playerById(n, id)!.ejected = true
  playerById(n, id)!.left = true
  // a vote they already cast doesn't count anymore
  delete n.votes[id]
  const event: BcEvent & { k: 'left' } = { k: 'left', seq: n.seq, target: id, note: 'none' }
  n.events.push(event)
  // the traitor walking off ends it for everyone, nobody wins
  if (n.roles[id] === 'traitor') {
    win(n, null, 'traitor-left')
    return sync(n)
  }
  // can't play a round with fewer than 3 aboard
  if (living(n).length < 3) {
    win(n, null, 'too-few')
    return sync(n)
  }
  const wasCaptain = id === n.captainId
  const wasOfficer = id === n.officerId
  switch (n.phase) {
    // stop waiting on their ready tap, and a new first captain if it was them
    case 'reveal':
      if (wasCaptain) n.captainId = nextLiving(n, id)
      if (living(n).every((x) => n.ready.includes(x.id))) n.phase = 'nominate'
      break
    // captaincy passes on to the next player
    case 'nominate':
      if (wasCaptain) {
        event.note = 'captain'
        nextRound(n)
      }
      break
    case 'vote':
      if (wasCaptain) {
        // no captain, so the vote is off and captaincy passes on
        event.note = 'captain'
        n.votes = {}
        nextRound(n)
      } else if (wasOfficer) {
        // no nominee, the same captain picks again
        event.note = 'nominee'
        n.votes = {}
        n.officerId = null
        n.phase = 'nominate'
      } else {
        // count if everyone else is in
        if (Object.keys(n.votes).length >= living(n).length) countVotes(n)
      }
      break
    // a team member left with the cards, they're scrapped and the next captain is up
    case 'discard':
    case 'enact':
    case 'veto':
      if (wasCaptain || wasOfficer) {
        event.note = 'round'
        n.discard.push(...n.hand)
        n.hand = []
        refill(n)
        nextRound(n)
      }
      break
    // the captain left before using their power, it's lost
    case 'power':
      if (wasCaptain) {
        event.note = 'power'
        nextRound(n)
      }
      break
  }
  return sync(n)
}

// ---------- secrets ----------

// one player's private part of the game
export interface Secret {
  role: Role
  known: Record<string, Role>
  scans: Scan[]
  vote?: boolean
  hand?: Card[]
  peek?: Card[]
}

// splits the game into the public copy and each player's secrets
export function hide(s: GameState): { pub: GameState; secrets: Record<string, Secret> } {
  const over = s.phase === 'over'
  // the seed is wiped too, it would let someone replay every shuffle
  const pub: GameState = { ...s, roles: over ? s.roles : {}, votes: {}, draw: [], discard: [], hand: [], scans: [], seed: 0 }
  delete pub.peek
  const holders = handHolders(s)
  const secrets: Record<string, Secret> = {}
  for (const p of s.players) {
    const sec: Secret = { role: s.roles[p.id], known: startingKnowledge(s, p.id), scans: s.scans.filter((x) => x.by === p.id) }
    if (p.id in s.votes) sec.vote = s.votes[p.id]
    if (holders.includes(p.id)) sec.hand = [...s.hand]
    if (s.phase === 'power' && s.power === 'peek' && p.id === s.captainId) sec.peek = s.draw.slice(0, 3)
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
    roles: { ...sec.known, ...pub.roles, [me]: sec.role },
    votes: sec.vote === undefined ? {} : { [me]: sec.vote },
    hand: sec.hand ?? [],
    scans: sec.scans ?? [],
    peek: sec.peek,
  }
}
