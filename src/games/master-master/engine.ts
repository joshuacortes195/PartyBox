// the master master rules engine, a pure function: (state, action) => new state
// no react in here so the host screen, the tests and the bot playtest all share it

import { BLANK_RULE_COUNT, CARD_BY_KEY, MAIN_CARDS, PENALTY_MIX, STANDARD_RULES } from './cards'
import type { ArtKey, PenaltyKind } from './cards'

export type Mode = 'elimination' | 'fewest'

export interface MainCard { id: string; key: string }

export interface RuleCard {
  id: string
  text: string
  art: ArtKey
  word?: string
  blank: boolean
  custom: boolean
  // what a player wrote on a blank rule while it's in play
  written?: string
}

export interface HeldMaster { card: MainCard; targetId?: string; word?: string }

export interface Player {
  id: string
  name: string
  penalties: number
  masters: HeldMaster[]
  out: boolean
}

// things a player still has to pick on their phone
export type Choice =
  | { kind: 'lucky'; playerId: string }
  | { kind: 'bonus'; playerId: string }
  | { kind: 'write'; playerId: string; targetId: string; slot: 0 | 1 | 'personal' }

export interface GameState {
  mode: Mode
  limit: number
  players: Player[]
  turn: number
  drawPile: MainCard[]
  discard: MainCard[]
  penaltyPile: PenaltyKind[]
  rulePile: RuleCard[]
  rules: [RuleCard, RuleCard]
  personal: { playerId: string; rule: RuleCard } | null
  drawn: { playerId: string; card: MainCard } | null
  choices: Choice[]
  winners: string[] | null
  seed: number
  // counters the screens watch to fire animations
  seq: number
  lastPenalty: { playerId: string; kind: PenaltyKind; seq: number } | null
  lastSwap: { slot: 0 | 1; seq: number } | null
  lastOut: { playerId: string; seq: number } | null
  // who handed a lucky day penalty to whom, so their phone can say why their count went up
  lastPass: { fromId: string; toId: string; seq: number } | null
  // who the personal rule moved to and who had it before, so the old holder hears about it
  lastPersonal: { toId: string; fromId: string | null; seq: number } | null
}

export interface CustomRule { id: string; text: string }

export interface GameConfig {
  players: { id: string; name: string }[]
  mode: Mode
  limit: number
  firstPlayerId?: string
  // ids of two rules picked by the host, otherwise two are dealt at random
  startRuleIds?: [string, string]
  customRules?: CustomRule[]
  seed: number
}

export type Action =
  | { type: 'draw'; playerId: string }
  | { type: 'done'; playerId: string; targetId?: string; word?: string }
  | { type: 'penalty'; playerId: string }
  | { type: 'pass'; playerId: string; targetId: string }
  | { type: 'swap'; playerId: string; slot: 0 | 1 }
  | { type: 'personal'; playerId: string; callerId: string }
  | { type: 'write'; playerId: string; text: string }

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

// ---------- building the decks ----------

// the 44 card draw deck, one entry per physical card
export function buildMainDeck(): MainCard[] {
  return MAIN_CARDS.flatMap((c) => Array.from({ length: c.copies }, (_, i) => ({ id: `${c.key}-${i + 1}`, key: c.key })))
}

// penalty deck is players x limit cards, keeping the 19:19:8 mix
export function buildPenaltyDeck(players: number, limit: number): PenaltyKind[] {
  const size = players * limit
  const total = PENALTY_MIX.bummer + PENALTY_MIX.bonus + PENALTY_MIX.lucky
  const lucky = Math.round((size * PENALTY_MIX.lucky) / total)
  const bonus = Math.round((size * PENALTY_MIX.bonus) / total)
  const bummer = size - lucky - bonus
  return [
    ...Array<PenaltyKind>(bummer).fill('bummer'),
    ...Array<PenaltyKind>(bonus).fill('bonus'),
    ...Array<PenaltyKind>(lucky).fill('lucky'),
  ]
}

// the 18 standard rules, 2 blanks, and the host's custom rules all in one pile
export function buildRuleDeck(custom: CustomRule[] = []): RuleCard[] {
  return [
    ...STANDARD_RULES.map((r) => ({ id: r.key, text: r.text, art: r.art, word: r.word, blank: false, custom: false })),
    ...Array.from({ length: BLANK_RULE_COUNT }, (_, i) => ({ id: `blank-${i + 1}`, text: '', art: 'blank' as ArtKey, blank: true, custom: false })),
    ...custom.map((r) => ({ id: `custom-${r.id}`, text: r.text, art: 'custom' as ArtKey, blank: false, custom: true })),
  ]
}

// ---------- starting a game ----------

export function createGame(config: GameConfig): GameState {
  const limit = config.mode === 'fewest' ? 7 : Math.min(15, Math.max(1, Math.round(config.limit)))
  let seed = config.seed
  let drawPile: MainCard[]
  let penaltyPile: PenaltyKind[]
  let rulePile: RuleCard[]
  ;[drawPile, seed] = shuffle(buildMainDeck(), seed)
  ;[penaltyPile, seed] = shuffle(buildPenaltyDeck(config.players.length, limit), seed)
  ;[rulePile, seed] = shuffle(buildRuleDeck(config.customRules), seed)

  // starting rules are either the host's two picks or the first two non blank cards
  const picked = config.startRuleIds
    ? config.startRuleIds.map((id) => rulePile.find((r) => r.id === id && !r.blank))
    : rulePile.filter((r) => !r.blank).slice(0, 2)
  if (picked.length !== 2 || !picked[0] || !picked[1] || picked[0].id === picked[1].id) throw new Error('need two different starting rules')
  const rules = picked as [RuleCard, RuleCard]
  rulePile = rulePile.filter((r) => r.id !== rules[0].id && r.id !== rules[1].id)

  const players = config.players.map((p) => ({ id: p.id, name: p.name, penalties: 0, masters: [], out: false }))
  const first = Math.max(0, players.findIndex((p) => p.id === config.firstPlayerId))

  return {
    mode: config.mode, limit, players, turn: first,
    drawPile, discard: [], penaltyPile, rulePile, rules,
    personal: null, drawn: null, choices: [], winners: null, seed,
    seq: 0, lastPenalty: null, lastSwap: null, lastOut: null, lastPass: null, lastPersonal: null,
  }
}

// ---------- small helpers ----------

export const alive = (s: GameState) => s.players.filter((p) => !p.out)
export const playerById = (s: GameState, id: string) => s.players.find((p) => p.id === id)
export const currentPlayer = (s: GameState) => s.players[s.turn]
export const choiceFor = (s: GameState, id: string) => s.choices.find((c) => c.playerId === id)

// a blank rule goes back into the deck blank again
const reset = (r: RuleCard): RuleCard => ({ ...r, written: undefined })

// moves the turn to the next player still in
function advance(s: GameState): GameState {
  const n = s.players.length
  for (let i = 1; i <= n; i++) {
    const idx = (s.turn + i) % n
    if (!s.players[idx].out) return { ...s, turn: idx }
  }
  return s
}

function updatePlayer(s: GameState, id: string, fn: (p: Player) => Player): GameState {
  return { ...s, players: s.players.map((p) => (p.id === id ? fn(p) : p)) }
}

// takes a player out, hands their cards back and checks for the last two
function eliminate(s: GameState, id: string): GameState {
  const p = playerById(s, id)!
  let next: GameState = updatePlayer(s, id, (pl) => ({ ...pl, out: true, masters: [] }))
  next.discard = [...next.discard, ...p.masters.map((m) => m.card)]
  next.seq += 1
  next.lastOut = { playerId: id, seq: next.seq }

  // their personal rule goes to the bottom of the rules deck
  if (next.personal?.playerId === id) {
    next.rulePile = [...next.rulePile, reset(next.personal.rule)]
    next.personal = null
  }
  // drop anything they still had to pick, and any blank someone was writing for them
  next.choices = next.choices.filter((c) => c.playerId !== id && !(c.kind === 'write' && c.slot === 'personal' && c.targetId === id))

  // if they went out mid turn, their drawn card is thrown away and play moves on
  if (next.drawn?.playerId === id) {
    next.discard = [...next.discard, next.drawn.card]
    next.drawn = null
  }
  if (currentPlayer(next).id === id) next = advance(next)

  const left = alive(next)
  if (left.length <= 2) next.winners = left.map((pl) => pl.id)
  return next
}

// adds one penalty to someone and knocks them out at the limit
function addPenalty(s: GameState, id: string): GameState {
  let next = updatePlayer(s, id, (p) => ({ ...p, penalties: p.penalties + 1 }))
  const p = playerById(next, id)!
  if (next.mode === 'elimination' && p.penalties >= next.limit) next = eliminate(next, id)
  return next
}

// lowest penalty count wins fewest mode, ties share it
function fewestWinners(s: GameState): string[] {
  const min = Math.min(...s.players.map((p) => p.penalties))
  return s.players.filter((p) => p.penalties === min).map((p) => p.id)
}

// ---------- the reducer ----------

export function reduce(s: GameState, a: Action): GameState {
  // nothing happens once someone has won
  if (s.winners) return s
  const actor = playerById(s, a.playerId)
  if (!actor || actor.out) return s

  switch (a.type) {
    // current player draws the top card, only they see it
    case 'draw': {
      if (s.drawn || currentPlayer(s).id !== a.playerId) return s
      let { drawPile, discard, seed } = s
      // nobody holds two of the same master, so a copy you already have is set aside and you draw again
      const held = new Set(actor.masters.map((m) => m.card.key))
      const isDupe = (c: MainCard) => CARD_BY_KEY[c.key].kind === 'master' && held.has(c.key)
      let tries = drawPile.length + discard.length + 1
      while (tries-- > 0) {
        // elimination mode reshuffles the discards when the deck runs dry
        if (drawPile.length === 0) {
          if (s.mode === 'fewest' || discard.length === 0) break
          ;[drawPile, seed] = shuffle(discard, seed)
          discard = []
        }
        const [card, ...rest] = drawPile
        if (!isDupe(card)) return { ...s, drawPile: rest, discard, seed, drawn: { playerId: a.playerId, card }, seq: s.seq + 1 }
        drawPile = rest
        discard = [...discard, card]
      }
      // only copies of their own masters were left, fewest mode ends there
      const next = { ...s, drawPile, discard, seed, seq: s.seq + 1 }
      return s.mode === 'fewest' && drawPile.length === 0 ? { ...next, winners: fewestWinners(next) } : next
    }

    // drawer is done with their card, masters are kept and the rest get discarded
    case 'done': {
      if (s.drawn?.playerId !== a.playerId) return s
      const card = s.drawn.card
      const def = CARD_BY_KEY[card.key]
      let next: GameState = { ...s, drawn: null, seq: s.seq + 1 }
      if (def.kind === 'master') {
        // copy cat and echo need a living target that isn't the drawer
        const target = a.targetId ? playerById(s, a.targetId) : undefined
        const validTarget = target && !target.out && target.id !== a.playerId ? target.id : undefined
        const held: HeldMaster = { card, targetId: def.needsTarget ? validTarget : undefined, word: def.needsTarget === 'player-word' ? a.word?.trim().slice(0, 40) || undefined : undefined }
        next = updatePlayer(next, a.playerId, (p) => ({ ...p, masters: [...p.masters, held] }))
      } else {
        next.discard = [...next.discard, card]
      }
      // fewest mode ends after one pass of the deck
      if (next.mode === 'fewest' && next.drawPile.length === 0) return { ...next, winners: fewestWinners(next) }
      return advance(next)
    }

    // a player owns up and takes the top penalty card
    case 'penalty': {
      const pending = choiceFor(s, a.playerId)
      if (pending && pending.kind !== 'write') return s
      const [kind = 'bummer', ...rest] = s.penaltyPile
      let next: GameState = { ...s, penaltyPile: rest, seq: s.seq + 1 }
      next.lastPenalty = { playerId: a.playerId, kind, seq: next.seq }
      if (kind === 'lucky') return { ...next, choices: [...next.choices, { kind: 'lucky', playerId: a.playerId }] }
      next = addPenalty(next, a.playerId)
      // bonus lets them swap a master rule, unless that penalty knocked them out
      if (kind === 'bonus' && !playerById(next, a.playerId)!.out && !next.winners) {
        next.choices = [...next.choices, { kind: 'bonus', playerId: a.playerId }]
      }
      return next
    }

    // lucky day, hand the penalty to someone else
    case 'pass': {
      const c = choiceFor(s, a.playerId)
      const target = playerById(s, a.targetId)
      if (c?.kind !== 'lucky' || !target || target.out || target.id === a.playerId) return s
      const next = { ...s, choices: s.choices.filter((x) => x !== c), seq: s.seq + 1, lastPass: { fromId: a.playerId, toId: a.targetId, seq: s.seq + 1 } }
      return addPenalty(next, a.targetId)
    }

    // bonus, the old rule goes to the bottom and a new one comes off the top
    case 'swap': {
      const c = choiceFor(s, a.playerId)
      if (c?.kind !== 'bonus' || s.rulePile.length === 0) return s
      const [fresh, ...rest] = s.rulePile
      const rules = [...s.rules] as [RuleCard, RuleCard]
      const old = rules[a.slot]
      rules[a.slot] = fresh
      let choices = s.choices.filter((x) => x !== c)
      // a blank rule means this player writes it
      if (fresh.blank) choices = [...choices, { kind: 'write', playerId: a.playerId, targetId: a.playerId, slot: a.slot }]
      // a blank someone was still writing for that slot is no longer needed
      choices = choices.filter((x) => !(x.kind === 'write' && x.slot === a.slot && x.playerId !== a.playerId))
      return { ...s, rules, rulePile: [...rest, reset(old)], choices, seq: s.seq + 1, lastSwap: { slot: a.slot, seq: s.seq + 1 } }
    }

    // lost a master master call, take the one personal rule in play
    case 'personal': {
      const caller = playerById(s, a.callerId)
      const callerHasIt = caller && !caller.out && caller.masters.some((m) => m.card.key === 'master-master')
      if (!callerHasIt || s.rulePile.length === 0) return s
      let rulePile = s.rulePile
      // whoever had the personal rule before (even the same player) puts it back at the bottom
      if (s.personal) rulePile = [...rulePile, reset(s.personal.rule)]
      const [fresh, ...rest] = rulePile
      let choices = s.choices.filter((x) => !(x.kind === 'write' && x.slot === 'personal'))
      // blank personal rule, the caller writes it
      if (fresh.blank) choices = [...choices, { kind: 'write', playerId: a.callerId, targetId: a.playerId, slot: 'personal' }]
      return { ...s, rulePile: rest, personal: { playerId: a.playerId, rule: fresh }, choices, seq: s.seq + 1, lastPersonal: { toId: a.playerId, fromId: s.personal?.playerId ?? null, seq: s.seq + 1 } }
    }

    // fills in a blank rule
    case 'write': {
      const c = s.choices.find((x) => x.playerId === a.playerId && x.kind === 'write')
      const text = a.text.trim().slice(0, 120)
      if (c?.kind !== 'write' || !text) return s
      const choices = s.choices.filter((x) => x !== c)
      if (c.slot === 'personal') {
        if (!s.personal) return { ...s, choices }
        return { ...s, choices, personal: { ...s.personal, rule: { ...s.personal.rule, written: text } }, seq: s.seq + 1 }
      }
      const rules = [...s.rules] as [RuleCard, RuleCard]
      rules[c.slot] = { ...rules[c.slot], written: text }
      return { ...s, choices, rules, seq: s.seq + 1 }
    }
  }
}

// what a rule card reads right now, blanks show what was written
export const ruleText = (r: RuleCard) => (r.blank ? r.written ?? 'Blank rule, being written...' : r.text)

// ---------- host only moves, done from the host tools, never sent by other phones ----------

// skips whoever's turn it is (phone died, they wandered off), their drawn card goes to the discard
export function hostSkip(s: GameState): GameState {
  if (s.winners) return s
  let next: GameState = { ...s, seq: s.seq + 1 }
  if (next.drawn) next = { ...next, discard: [...next.discard, next.drawn.card], drawn: null }
  if (next.mode === 'fewest' && next.drawPile.length === 0 && !s.drawn) return { ...next, winners: fewestWinners(next) }
  return advance(next)
}

// takes someone out of the game for good, same as being eliminated
export function hostRemove(s: GameState, id: string): GameState {
  const p = playerById(s, id)
  if (s.winners || !p || p.out) return s
  return eliminate(s, id)
}
