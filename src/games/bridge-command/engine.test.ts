// unit tests for every bridge command rule

import { describe, expect, it } from 'vitest'
import { createGame, hide, hostRemove, ineligibleReason, living, nextLiving, powerTrack, reduce, reveal, startingKnowledge } from './engine'
import type { Action, Card, GameState, Role } from './engine'

// a game with n players p0..pn-1, past the role screen, p0 as the first captain
function game(n: number, seed = 1): GameState {
  let s = createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), seed })
  for (const p of s.players) s = reduce(s, { type: 'ready' }, p.id)
  return { ...s, captainId: 'p0' }
}

// gives everyone a fixed role, p1 is the traitor and the next few are mutineers
function withRoles(s: GameState, mutineers: number): GameState {
  const roles: Record<string, Role> = {}
  s.players.forEach((p, i) => (roles[p.id] = i === 1 ? 'traitor' : i >= 2 && i < 2 + mutineers ? 'mutineer' : 'crew'))
  return { ...s, roles }
}

const act = (s: GameState, from: string, a: Action) => reduce(s, a, from)

// every living player votes the same way, or by a function
function voteAll(s: GameState, yes: boolean | ((id: string) => boolean)) {
  for (const p of s.players.filter((x) => !x.ejected)) s = act(s, p.id, { type: 'vote', yes: typeof yes === 'boolean' ? yes : yes(p.id) })
  return s
}

// nominate and vote a government in
const elect = (s: GameState, officer: string) => voteAll(act(s, s.captainId, { type: 'nominate', target: officer }), true)

// nominate and vote a government down
const reject = (s: GameState, officer: string) => voteAll(act(s, s.captainId, { type: 'nominate', target: officer }), false)

// puts these cards on top of the draw pile, keeping 17 overall
function stack(s: GameState, top: Card[]): GameState {
  const rest = [...s.draw]
  for (const c of top) rest.splice(rest.indexOf(c), 1)
  return { ...s, draw: [...top, ...rest] }
}

// elects a government and enacts one card of the given kind
function pass(s: GameState, officer: string, card: Card): GameState {
  s = stack(s, [card, card, card])
  s = elect(s, officer)
  s = act(s, s.captainId, { type: 'discard', index: 0 })
  return act(s, officer, { type: 'enact', index: 0 })
}

// a game with tracks already filled in
const tracks = (s: GameState, crew: number, mutiny: number): GameState => {
  const draw = [...s.draw]
  for (let i = 0; i < crew; i++) draw.splice(draw.indexOf('crew'), 1)
  for (let i = 0; i < mutiny; i++) draw.splice(draw.indexOf('mutiny'), 1)
  return { ...s, crew, mutiny, draw, drawCount: draw.length }
}

const total = (s: GameState) => s.draw.length + s.discard.length + s.hand.length + s.crew + s.mutiny

describe('setup', () => {
  it('deals the right roles for every player count', () => {
    const want: Record<number, [number, number]> = { 5: [3, 1], 6: [4, 1], 7: [4, 2], 8: [5, 2], 9: [5, 3], 10: [6, 3] }
    for (let n = 5; n <= 10; n++) {
      const roles = Object.values(createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: '' })), seed: n }).roles)
      expect(roles.filter((r) => r === 'crew').length).toBe(want[n][0])
      expect(roles.filter((r) => r === 'mutineer').length).toBe(want[n][1])
      expect(roles.filter((r) => r === 'traitor').length).toBe(1)
    }
  })

  it('shuffles 6 crew and 11 mutiny directives', () => {
    const s = createGame({ players: Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, name: '' })), seed: 3 })
    expect(s.draw).toHaveLength(17)
    expect(s.draw.filter((c) => c === 'crew')).toHaveLength(6)
    expect(s.draw.filter((c) => c === 'mutiny')).toHaveLength(11)
    expect(s.drawCount).toBe(17)
  })

  it('waits for everyone to be ready', () => {
    let s = createGame({ players: Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, name: '' })), seed: 3 })
    expect(s.phase).toBe('reveal')
    for (let i = 0; i < 4; i++) s = act(s, `p${i}`, { type: 'ready' })
    expect(s.phase).toBe('reveal')
    // ready twice does nothing
    expect(act(s, 'p0', { type: 'ready' })).toBe(s)
    s = act(s, 'p4', { type: 'ready' })
    expect(s.phase).toBe('nominate')
  })

  it('in 5 and 6 player games the mutineer and traitor know each other', () => {
    for (const n of [5, 6]) {
      const s = withRoles(game(n), 1)
      expect(startingKnowledge(s, 'p1')).toEqual({ p2: 'mutineer' })
      expect(startingKnowledge(s, 'p2')).toEqual({ p1: 'traitor' })
      expect(startingKnowledge(s, 'p0')).toEqual({})
    }
  })

  it('in 7 to 10 player games mutineers know everyone on their side and the traitor knows nobody', () => {
    for (const [n, m] of [[7, 2], [8, 2], [9, 3], [10, 3]]) {
      const s = withRoles(game(n), m)
      expect(startingKnowledge(s, 'p1')).toEqual({})
      const side = Object.fromEntries([['p1', 'traitor'], ...Array.from({ length: m }, (_, i) => [`p${i + 2}`, 'mutineer'])])
      for (let i = 0; i < m; i++) {
        const mine = { ...side }
        delete mine[`p${i + 2}`]
        expect(startingKnowledge(s, `p${i + 2}`)).toEqual(mine)
      }
      expect(startingKnowledge(s, 'p0')).toEqual({})
    }
  })
})

describe('nominating', () => {
  it('only the captain can nominate, and not themselves', () => {
    const s = game(6)
    expect(act(s, 'p1', { type: 'nominate', target: 'p2' })).toBe(s)
    expect(act(s, 'p0', { type: 'nominate', target: 'p0' })).toBe(s)
    expect(act(s, 'p0', { type: 'nominate', target: 'nobody' })).toBe(s)
    expect(act(s, 'p0', { type: 'nominate', target: 'p2' }).phase).toBe('vote')
  })

  it('with 6 or more aboard the last captain and last first officer are both out', () => {
    let s = pass(withRoles(game(6), 1), 'p2', 'crew')
    // p1 is captain now, last government was p0 and p2
    expect(s.captainId).toBe('p1')
    expect(ineligibleReason(s, 'p0')).toBe('Last Captain')
    expect(ineligibleReason(s, 'p2')).toBe('Last First Officer')
    expect(act(s, 'p1', { type: 'nominate', target: 'p0' })).toBe(s)
    expect(act(s, 'p1', { type: 'nominate', target: 'p2' })).toBe(s)
    s = act(s, 'p1', { type: 'nominate', target: 'p3' })
    expect(s.officerId).toBe('p3')
  })

  it('with 5 or fewer aboard only the last first officer is out', () => {
    const s = pass(withRoles(game(5), 1), 'p2', 'crew')
    expect(ineligibleReason(s, 'p0')).toBeNull()
    expect(ineligibleReason(s, 'p2')).toBe('Last First Officer')
    expect(act(s, 'p1', { type: 'nominate', target: 'p0' }).phase).toBe('vote')
  })

  it('the 5 or fewer rule counts players still aboard, not who started', () => {
    let s = withRoles(game(7), 2)
    s = { ...s, players: s.players.map((p) => (['p5', 'p6'].includes(p.id) ? { ...p, ejected: true } : p)), lastCaptainId: 'p3', lastOfficerId: 'p4' }
    expect(ineligibleReason(s, 'p3')).toBeNull()
    expect(ineligibleReason(s, 'p4')).toBe('Last First Officer')
  })

  it('a failed vote does not change term limits', () => {
    let s = pass(withRoles(game(6), 1), 'p2', 'crew')
    s = reject(s, 'p3')
    expect(s.lastCaptainId).toBe('p0')
    expect(s.lastOfficerId).toBe('p2')
  })
})

describe('voting', () => {
  it('passes only with a strict majority, a tie fails', () => {
    let s = act(withRoles(game(6), 1), 'p0', { type: 'nominate', target: 'p2' })
    s = voteAll(s, (id) => ['p0', 'p1', 'p2'].includes(id))
    expect(s.phase).toBe('nominate')
    expect(s.failed).toBe(1)
    const last = s.events.at(-1)!
    expect(last.k === 'vote' && last.passed).toBe(false)

    let t = act(withRoles(game(6), 1), 'p0', { type: 'nominate', target: 'p2' })
    t = voteAll(t, (id) => ['p0', 'p1', 'p2', 'p3'].includes(id))
    expect(t.phase).toBe('discard')
  })

  it('keeps votes secret until all are in, then shows them all', () => {
    let s = act(withRoles(game(5), 1), 'p0', { type: 'nominate', target: 'p2' })
    s = act(s, 'p3', { type: 'vote', yes: false })
    expect(hide(s).pub.votes).toEqual({})
    expect(hide(s).pub.voted).toEqual(['p3'])
    expect(JSON.stringify(hide(s).pub)).not.toContain('"p3":false')
    // the voter sees their own vote
    expect(reveal(hide(s).pub, hide(s).secrets.p3, 'p3').votes).toEqual({ p3: false })
    // voting twice is not allowed
    expect(act(s, 'p3', { type: 'vote', yes: true })).toBe(s)
    s = voteAll(s, true)
    const ev = s.events.find((e) => e.k === 'vote')!
    expect(ev.k === 'vote' && ev.votes).toEqual({ p0: true, p1: true, p2: true, p3: false, p4: true })
  })

  it('a failed vote moves captaincy clockwise', () => {
    const s = reject(withRoles(game(6), 1), 'p2')
    expect(s.captainId).toBe('p1')
    expect(s.phase).toBe('nominate')
  })

  it('a passed vote resets the failed votes', () => {
    let s = reject(withRoles(game(6), 1), 'p2')
    expect(s.failed).toBe(1)
    s = elect(s, 'p3')
    expect(s.failed).toBe(0)
  })
})

describe('three failed votes', () => {
  it('enacts the top directive with no power and wipes term limits', () => {
    // 9 players with one mutiny already, so a second one would normally give a scan
    let s = pass(tracks(withRoles(game(9), 3), 0, 1), 'p2', 'crew')
    expect(s.lastCaptainId).toBe('p0')
    s = stack(s, ['mutiny'])
    s = reject(s, 'p3')
    s = reject(s, 'p4')
    expect(s.failed).toBe(2)
    s = reject(s, 'p5')
    expect(s.mutiny).toBe(2)
    expect(s.phase).toBe('nominate')
    expect(s.power).toBeNull()
    expect(s.failed).toBe(0)
    expect(s.lastCaptainId).toBeNull()
    expect(s.lastOfficerId).toBeNull()
    expect(s.events.some((e) => e.k === 'enact' && e.chaos)).toBe(true)
    expect(total(s)).toBe(17)
  })

  it('can win the game by track count', () => {
    let s = tracks(withRoles(game(5), 1), 4, 0)
    s = stack(s, ['crew'])
    s = reject(reject(reject(s, 'p2'), 'p3'), 'p4')
    expect(s.phase).toBe('over')
    expect(s.winner).toBe('crew')
  })

  it('reshuffles the discards back in when fewer than 3 are left after a chaos enact', () => {
    let s = withRoles(game(5), 1)
    // 3 in the draw pile, 5 in the discards, 9 enacted
    s = { ...s, crew: 4, mutiny: 5, draw: ['mutiny', 'crew', 'mutiny'], discard: ['crew', 'mutiny', 'mutiny', 'mutiny', 'mutiny'] }
    s = reject(reject(s, 'p2'), 'p3')
    s = reject(s, 'p4')
    // mutiny enacted from the top gives the mutiny their 6th
    expect(s.winner).toBe('mutiny')

    let t = withRoles(game(5), 1)
    t = { ...t, crew: 2, mutiny: 2, draw: ['mutiny', 'crew', 'mutiny'], discard: ['crew', 'crew', 'crew', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny'] }
    expect(total(t)).toBe(17)
    t = reject(reject(reject(t, 'p2'), 'p3'), 'p4')
    expect(t.mutiny).toBe(3)
    expect(t.draw).toHaveLength(12)
    expect(t.discard).toHaveLength(0)
    expect(total(t)).toBe(17)
  })
})

describe('the deck', () => {
  it('reshuffles before the captain draws when fewer than 3 are left', () => {
    let s = withRoles(game(5), 1)
    s = { ...s, crew: 1, mutiny: 1, draw: ['crew', 'mutiny'], discard: ['crew', 'crew', 'crew', 'crew', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny'] }
    s = elect(s, 'p2')
    expect(s.phase).toBe('discard')
    expect(s.hand).toHaveLength(3)
    expect(s.draw).toHaveLength(12)
    expect(s.discard).toHaveLength(0)
    expect(total(s)).toBe(17)
  })

  it('reshuffles after a directive is enacted when fewer than 3 are left', () => {
    let s = withRoles(game(5), 1)
    s = { ...s, crew: 1, mutiny: 1, draw: ['crew', 'crew', 'mutiny', 'mutiny'], discard: ['crew', 'crew', 'crew', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny', 'mutiny'] }
    s = elect(s, 'p2')
    s = act(s, 'p0', { type: 'discard', index: 0 })
    s = act(s, 'p2', { type: 'enact', index: 0 })
    expect(s.draw.length).toBeGreaterThanOrEqual(3)
    expect(s.discard).toHaveLength(0)
    expect(total(s)).toBe(17)
  })

  it('shows only the draw count to everyone', () => {
    const s = elect(withRoles(game(5), 1), 'p2')
    const { pub } = hide(s)
    expect(pub.draw).toEqual([])
    expect(pub.drawCount).toBe(14)
    expect(pub.seed).toBe(0)
  })
})

describe('legislation', () => {
  it('captain scraps 1 of 3, first officer enacts 1 of 2', () => {
    let s = stack(withRoles(game(5), 1), ['crew', 'mutiny', 'mutiny'])
    s = elect(s, 'p2')
    // only the captain can discard
    expect(act(s, 'p2', { type: 'discard', index: 0 })).toBe(s)
    expect(act(s, 'p0', { type: 'discard', index: 3 })).toBe(s)
    s = act(s, 'p0', { type: 'discard', index: 1 })
    expect(s.phase).toBe('enact')
    expect(s.hand).toEqual(['crew', 'mutiny'])
    expect(s.discard).toEqual(['mutiny'])
    // only the officer can enact
    expect(act(s, 'p0', { type: 'enact', index: 0 })).toBe(s)
    s = act(s, 'p2', { type: 'enact', index: 0 })
    expect(s.crew).toBe(1)
    expect(s.discard).toEqual(['mutiny', 'mutiny'])
    expect(s.phase).toBe('nominate')
    expect(s.captainId).toBe('p1')
  })

  it('no veto before 5 mutiny directives', () => {
    let s = tracks(withRoles(game(5), 1), 0, 4)
    s = elect(s, 'p2')
    s = act(s, 'p0', { type: 'discard', index: 0 })
    expect(act(s, 'p2', { type: 'veto' })).toBe(s)
  })

  it('veto agreed scraps both, nothing enacted, failed votes +1', () => {
    let s = tracks(withRoles(game(5), 1), 1, 5)
    s = elect(s, 'p2')
    s = act(s, 'p0', { type: 'discard', index: 0 })
    s = act(s, 'p2', { type: 'veto' })
    expect(s.phase).toBe('veto')
    // only the captain answers
    expect(act(s, 'p2', { type: 'vetoAnswer', agree: true })).toBe(s)
    s = act(s, 'p0', { type: 'vetoAnswer', agree: true })
    expect(s.crew).toBe(1)
    expect(s.mutiny).toBe(5)
    expect(s.failed).toBe(1)
    expect(s.hand).toHaveLength(0)
    expect(s.phase).toBe('nominate')
    expect(s.captainId).toBe('p1')
    expect(total(s)).toBe(17)
  })

  it('veto refused means the first officer must enact, and cannot veto again', () => {
    let s = tracks(withRoles(game(5), 1), 1, 5)
    s = elect(s, 'p2')
    s = act(s, 'p0', { type: 'discard', index: 0 })
    s = act(s, 'p2', { type: 'veto' })
    s = act(s, 'p0', { type: 'vetoAnswer', agree: false })
    expect(s.phase).toBe('enact')
    expect(s.failed).toBe(0)
    expect(act(s, 'p2', { type: 'veto' })).toBe(s)
    s = act(s, 'p2', { type: 'enact', index: 0 })
    expect(s.crew + s.mutiny).toBe(7)
  })

  it('an agreed veto that makes 3 failed votes enacts the top directive', () => {
    let s = tracks(withRoles(game(5), 1), 1, 5)
    s = reject(reject(s, 'p2'), 'p3')
    expect(s.failed).toBe(2)
    s = stack(s, ['crew', 'crew', 'mutiny', 'crew'])
    s = elect(s, 'p4')
    // elected government resets the tracker, so get it back to 2 first
    expect(s.failed).toBe(0)
    s = { ...s, failed: 2 }
    s = act(s, s.captainId, { type: 'discard', index: 0 })
    s = act(s, 'p4', { type: 'veto' })
    s = act(s, s.captainId, { type: 'vetoAnswer', agree: true })
    expect(s.failed).toBe(0)
    expect(s.crew).toBe(2)
    expect(s.lastCaptainId).toBeNull()
    expect(total(s)).toBe(17)
  })
})

describe('the traitor as first officer', () => {
  it('wins for the mutiny with 3 or more mutiny directives', () => {
    const s = elect(tracks(withRoles(game(6), 1), 0, 3), 'p1')
    expect(s.phase).toBe('over')
    expect(s.winner).toBe('mutiny')
    expect(s.winReason).toBe('traitor-elected')
  })

  it('does not win with only 2', () => {
    const s = elect(tracks(withRoles(game(6), 1), 0, 2), 'p1')
    expect(s.phase).toBe('discard')
    expect(s.winner).toBeNull()
  })
})

describe('powers', () => {
  it('match the track for each player count', () => {
    expect(powerTrack(5)).toEqual([null, null, 'peek', 'eject', 'eject'])
    expect(powerTrack(6)).toEqual([null, null, 'peek', 'eject', 'eject'])
    expect(powerTrack(7)).toEqual([null, 'scan', 'pick', 'eject', 'eject'])
    expect(powerTrack(8)).toEqual([null, 'scan', 'pick', 'eject', 'eject'])
    expect(powerTrack(9)).toEqual(['scan', 'scan', 'pick', 'eject', 'eject'])
    expect(powerTrack(10)).toEqual(['scan', 'scan', 'pick', 'eject', 'eject'])
  })

  it('each enacted mutiny directive triggers the right power for every player count', () => {
    for (let n = 5; n <= 10; n++) {
      for (let slot = 0; slot < 5; slot++) {
        const s = pass(tracks(withRoles(game(n), 1), 0, slot), 'p3', 'mutiny')
        const want = powerTrack(n)[slot]
        expect(s.mutiny).toBe(slot + 1)
        if (want) {
          expect(s.phase).toBe('power')
          expect(s.power).toBe(want)
        } else expect(s.phase).toBe('nominate')
      }
    }
  })

  it('crew directives never trigger a power', () => {
    const s = pass(tracks(withRoles(game(9), 3), 0, 0), 'p3', 'crew')
    expect(s.phase).toBe('nominate')
  })

  it('scan shows only the captain, traitor reads as mutineer, once per target', () => {
    let s = pass(tracks(withRoles(game(9), 3), 0, 0), 'p5', 'mutiny')
    expect(s.power).toBe('scan')
    // not yourself, not anyone else's move
    expect(act(s, 'p0', { type: 'scan', target: 'p0' })).toBe(s)
    expect(act(s, 'p3', { type: 'scan', target: 'p1' })).toBe(s)
    // can't close it before scanning
    expect(act(s, 'p0', { type: 'done' })).toBe(s)
    s = act(s, 'p0', { type: 'scan', target: 'p1' })
    expect(s.scans).toEqual([{ by: 'p0', target: 'p1', team: 'mutineer' }])
    // only one scan per power
    expect(act(s, 'p0', { type: 'scan', target: 'p2' })).toBe(s)
    const { pub, secrets } = hide(s)
    expect(pub.scans).toEqual([])
    expect(JSON.stringify(pub)).not.toContain('mutineer')
    expect((secrets.p0 as { scans: unknown[] }).scans).toHaveLength(1)
    expect((secrets.p3 as { scans: unknown[] }).scans).toHaveLength(0)
    s = act(s, 'p0', { type: 'done' })
    expect(s.phase).toBe('nominate')
    // next scan, by another captain, can't pick p1 again
    s = pass({ ...s, captainId: 'p2' }, 'p6', 'mutiny')
    expect(s.power).toBe('scan')
    expect(act(s, s.captainId, { type: 'scan', target: 'p1' })).toBe(s)
    s = act(s, s.captainId, { type: 'scan', target: 'p7' })
    expect(s.scans.at(-1)).toEqual({ by: 'p2', target: 'p7', team: 'crew' })
  })

  it('peek shows the top 3 in order to the captain only', () => {
    const s = pass(tracks(withRoles(game(5), 1), 0, 2), 'p3', 'mutiny')
    expect(s.power).toBe('peek')
    const { pub, secrets } = hide(s)
    expect(pub.peek).toBeUndefined()
    expect((secrets.p0 as { peek: Card[] }).peek).toEqual(s.draw.slice(0, 3))
    expect((secrets.p3 as { peek?: Card[] }).peek).toBeUndefined()
    expect(reveal(pub, secrets.p0, 'p0').peek).toEqual(s.draw.slice(0, 3))
    const n = act(s, 'p0', { type: 'done' })
    expect(n.phase).toBe('nominate')
    expect(n.draw).toEqual(s.draw)
  })

  it('pick next captain, then rotation goes on from the left of the captain who used it', () => {
    let s = pass(tracks(withRoles(game(7), 2), 0, 2), 'p3', 'mutiny')
    expect(s.power).toBe('pick')
    expect(act(s, 'p0', { type: 'pick', target: 'p0' })).toBe(s)
    s = act(s, 'p0', { type: 'pick', target: 'p4' })
    expect(s.captainId).toBe('p4')
    expect(s.phase).toBe('nominate')
    // the picked captain's round fails, back to p1 (left of p0), not p5
    s = reject(s, 'p2')
    expect(s.captainId).toBe('p1')
    s = reject(s, 'p2')
    expect(s.captainId).toBe('p2')
  })

  it('eject takes a player out of voting, nominating and the rotation', () => {
    let s = pass(tracks(withRoles(game(6), 1), 0, 3), 'p3', 'mutiny')
    expect(s.power).toBe('eject')
    expect(act(s, 'p0', { type: 'eject', target: 'p0' })).toBe(s)
    s = act(s, 'p0', { type: 'eject', target: 'p2' })
    expect(s.players.find((p) => p.id === 'p2')!.ejected).toBe(true)
    // ejected player's role stays secret
    expect(hide(s).pub.roles).toEqual({})
    expect(s.captainId).toBe('p1')
    expect(ineligibleReason(s, 'p2')).toBe('Ejected')
    expect(act(s, 'p1', { type: 'nominate', target: 'p2' })).toBe(s)
    s = act(s, 'p1', { type: 'nominate', target: 'p4' })
    // p2 can't vote and the vote ends without them
    expect(act(s, 'p2', { type: 'vote', yes: true })).toBe(s)
    s = voteAll(s, false)
    const ev = s.events.at(-1)!
    expect(ev.k === 'vote' && Object.keys(ev.votes).sort()).toEqual(['p0', 'p1', 'p3', 'p4', 'p5'])
    // rotation skips p2
    expect(s.captainId).toBe('p3')
    expect(nextLiving(s, 'p1')).toBe('p3')
  })

  it('ejecting the traitor wins for the crew', () => {
    let s = pass(tracks(withRoles(game(6), 1), 0, 3), 'p3', 'mutiny')
    s = act(s, 'p0', { type: 'eject', target: 'p1' })
    expect(s.phase).toBe('over')
    expect(s.winner).toBe('crew')
    expect(s.winReason).toBe('traitor-ejected')
  })

  it('a power card enacted by chaos gives no power', () => {
    let s = tracks(withRoles(game(5), 1), 0, 2)
    s = stack(s, ['mutiny'])
    s = reject(reject(reject(s, 'p2'), 'p3'), 'p4')
    expect(s.mutiny).toBe(3)
    expect(s.phase).toBe('nominate')
  })
})

describe('winning', () => {
  it('5 crew directives win for the crew', () => {
    const s = pass(tracks(withRoles(game(5), 1), 4, 0), 'p2', 'crew')
    expect(s.winner).toBe('crew')
    expect(s.winReason).toBe('crew-directives')
  })

  it('6 mutiny directives win for the mutiny', () => {
    const s = pass(tracks(withRoles(game(5), 1), 0, 5), 'p2', 'mutiny')
    expect(s.winner).toBe('mutiny')
    expect(s.winReason).toBe('mutiny-directives')
  })

  it('reveals every role when the game ends, and nothing moves after', () => {
    const s = pass(tracks(withRoles(game(5), 1), 4, 0), 'p2', 'crew')
    expect(hide(s).pub.roles).toEqual(s.roles)
    expect(act(s, s.captainId, { type: 'nominate', target: 'p3' })).toBe(s)
  })
})

describe('secrets', () => {
  it('the public copy never holds roles, hands, discards, draw order, scans or peeks', () => {
    for (let n = 5; n <= 10; n++) {
      let s = withRoles(game(n), n >= 9 ? 3 : n >= 7 ? 2 : 1)
      const check = (st: GameState) => {
        const { pub } = hide(st)
        const raw = JSON.stringify(pub)
        expect(pub.roles).toEqual({})
        expect(raw).not.toContain('traitor')
        expect(raw).not.toContain('mutineer')
        expect(pub.hand).toEqual([])
        expect(pub.discard).toEqual([])
        expect(pub.draw).toEqual([])
        expect(pub.scans).toEqual([])
        expect(pub.peek).toBeUndefined()
        expect(pub.votes).toEqual({})
        expect(pub.seed).toBe(0)
      }
      check(s)
      s = stack(s, ['mutiny', 'crew', 'mutiny'])
      s = elect(s, 'p3')
      check(s)
      s = act(s, s.captainId, { type: 'discard', index: 1 })
      check(s)
      s = act(s, 'p3', { type: 'enact', index: 0 })
      check(s)
    }
  })

  it('each phone gets only its own role and what it should know', () => {
    const s = withRoles(game(7), 2)
    const { pub, secrets } = hide(s)
    expect(reveal(pub, secrets.p0, 'p0').roles).toEqual({ p0: 'crew' })
    expect(reveal(pub, secrets.p1, 'p1').roles).toEqual({ p1: 'traitor' })
    expect(reveal(pub, secrets.p2, 'p2').roles).toEqual({ p1: 'traitor', p2: 'mutineer', p3: 'mutineer' })
  })

  it('only the captain sees the 3 and only the first officer sees the 2', () => {
    let s = elect(withRoles(game(5), 1), 'p2')
    let h = hide(s)
    expect(reveal(h.pub, h.secrets.p0, 'p0').hand).toHaveLength(3)
    expect(reveal(h.pub, h.secrets.p2, 'p2').hand).toHaveLength(0)
    s = act(s, 'p0', { type: 'discard', index: 0 })
    h = hide(s)
    expect(reveal(h.pub, h.secrets.p0, 'p0').hand).toHaveLength(0)
    expect(reveal(h.pub, h.secrets.p2, 'p2').hand).toHaveLength(2)
    expect(reveal(h.pub, h.secrets.p3, 'p3').hand).toHaveLength(0)
  })
})

describe('bad moves', () => {
  it('ignores strangers, wrong phases and junk', () => {
    const s = game(5)
    expect(act(s, 'nobody', { type: 'nominate', target: 'p1' })).toBe(s)
    expect(act(s, 'p0', { type: 'vote', yes: true })).toBe(s)
    expect(act(s, 'p0', { type: 'discard', index: 0 })).toBe(s)
    expect(act(s, 'p0', { type: 'done' })).toBe(s)
    expect(act(s, 'p0', { type: 'eject', target: 'p1' })).toBe(s)
    expect(reduce(s, null as unknown as Action, 'p0')).toBe(s)
    expect(act(s, 'p0', { type: 'bogus' } as unknown as Action)).toBe(s)
  })
})

describe('a player who left', () => {
  // the newest bit of news
  const lastEvent = (s: GameState) => s.events.at(-1)!

  it('takes them out like an ejected player but keeps their role secret', () => {
    let s = withRoles(game(6), 1)
    s = hostRemove(s, 'p3')
    const p3 = s.players.find((p) => p.id === 'p3')!
    expect(p3.ejected).toBe(true)
    expect(p3.left).toBe(true)
    expect(ineligibleReason(s, 'p3')).toBe('Left the game')
    expect(act(s, 'p0', { type: 'nominate', target: 'p3' })).toBe(s)
    expect(hide(s).pub.roles).toEqual({})
    expect(lastEvent(s)).toMatchObject({ k: 'left', target: 'p3', note: 'none' })
    // they can't vote and get skipped as captain
    s = act(s, 'p0', { type: 'nominate', target: 'p4' })
    expect(act(s, 'p3', { type: 'vote', yes: true })).toBe(s)
    s = voteAll(s, false)
    expect(s.captainId).toBe('p1')
    s = reject(s, 'p4')
    expect(s.captainId).toBe('p2')
    s = reject(s, 'p5')
    expect(s.captainId).toBe('p4')
  })

  it('ignores players already out, strangers and finished games', () => {
    const s = withRoles(game(6), 1)
    expect(hostRemove(s, 'nobody')).toBe(s)
    const once = hostRemove(s, 'p3')
    expect(hostRemove(once, 'p3')).toBe(once)
    const over = { ...s, phase: 'over' as const }
    expect(hostRemove(over, 'p3')).toBe(over)
  })

  it('on the role screen the game stops waiting for them, and a new first captain is found', () => {
    let s = createGame({ players: Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), seed: 3 })
    s = withRoles({ ...s, captainId: 'p2' }, 1)
    for (const id of ['p0', 'p1', 'p3', 'p4', 'p5']) s = act(s, id, { type: 'ready' })
    expect(s.phase).toBe('reveal')
    s = hostRemove(s, 'p2')
    expect(s.phase).toBe('nominate')
    expect(s.captainId).toBe('p3')
  })

  it('a captain who leaves while nominating passes captaincy on, tracker unchanged', () => {
    let s = reject(withRoles(game(6), 1), 'p2')
    expect(s.captainId).toBe('p1')
    s = { ...s, captainId: 'p0' }
    s = hostRemove(s, 'p0')
    expect(s.phase).toBe('nominate')
    expect(s.captainId).toBe('p1')
    expect(s.failed).toBe(1)
    expect(lastEvent(s)).toMatchObject({ k: 'left', note: 'captain' })
  })

  it('a picked captain who leaves sends captaincy back to the left of the picker', () => {
    let s = pass(tracks(withRoles(game(7), 2), 0, 2), 'p3', 'mutiny')
    s = act(s, 'p0', { type: 'pick', target: 'p4' })
    s = hostRemove(s, 'p4')
    expect(s.captainId).toBe('p1')
  })

  it('during a vote it stops waiting for them and counts when everyone else is in', () => {
    let s = act(withRoles(game(6), 1), 'p0', { type: 'nominate', target: 'p2' })
    for (const id of ['p0', 'p1', 'p2', 'p4']) s = act(s, id, { type: 'vote', yes: true })
    s = act(s, 'p3', { type: 'vote', yes: false })
    expect(s.phase).toBe('vote')
    // p3 voted already, their vote is dropped and p5 still has to vote
    s = hostRemove(s, 'p3')
    expect(s.phase).toBe('vote')
    expect(s.voted).not.toContain('p3')
    s = hostRemove(s, 'p5')
    // everyone left aboard has voted, so it counts right away
    expect(s.phase).toBe('discard')
    const ev = s.events.find((e) => e.k === 'vote')!
    expect(ev.k === 'vote' && Object.keys(ev.votes).sort()).toEqual(['p0', 'p1', 'p2', 'p4'])
  })

  it('a captain who leaves mid vote calls the vote off and passes captaincy on', () => {
    let s = act(withRoles(game(6), 1), 'p0', { type: 'nominate', target: 'p2' })
    s = act(s, 'p3', { type: 'vote', yes: true })
    s = hostRemove(s, 'p0')
    expect(s.phase).toBe('nominate')
    expect(s.captainId).toBe('p1')
    expect(s.officerId).toBe(null)
    expect(s.voted).toEqual([])
    expect(s.failed).toBe(0)
    expect(lastEvent(s)).toMatchObject({ k: 'left', note: 'captain' })
  })

  it('a nominee who leaves mid vote lets the same captain pick again', () => {
    let s = act(withRoles(game(6), 1), 'p0', { type: 'nominate', target: 'p2' })
    s = act(s, 'p3', { type: 'vote', yes: true })
    s = hostRemove(s, 'p2')
    expect(s.phase).toBe('nominate')
    expect(s.captainId).toBe('p0')
    expect(s.officerId).toBe(null)
    expect(s.voted).toEqual([])
    expect(lastEvent(s)).toMatchObject({ k: 'left', note: 'nominee' })
  })

  it('a captain or first officer who leaves with directives in play scraps them and moves on', () => {
    for (const [phase, who] of [['discard', 'p0'], ['discard', 'p2'], ['enact', 'p0'], ['enact', 'p2'], ['veto', 'p0'], ['veto', 'p2']] as const) {
      let s = tracks(withRoles(game(6), 1), 0, phase === 'veto' ? 5 : 0)
      s = elect(s, 'p2')
      if (phase !== 'discard') s = act(s, 'p0', { type: 'discard', index: 0 })
      if (phase === 'veto') s = act(s, 'p2', { type: 'veto' })
      expect(s.phase).toBe(phase)
      const before = { crew: s.crew, mutiny: s.mutiny, failed: s.failed }
      s = hostRemove(s, who)
      expect(s.phase, `${phase} ${who}`).toBe('nominate')
      expect(s.hand).toEqual([])
      expect(s.crew).toBe(before.crew)
      expect(s.mutiny).toBe(before.mutiny)
      expect(s.failed).toBe(before.failed)
      expect(s.captainId).toBe('p1')
      expect(total(s)).toBe(17)
      expect(lastEvent(s)).toMatchObject({ k: 'left', note: 'round' })
    }
  })

  it('someone else leaving while directives are in play changes nothing else', () => {
    let s = elect(withRoles(game(6), 1), 'p2')
    s = hostRemove(s, 'p4')
    expect(s.phase).toBe('discard')
    expect(s.hand.length).toBe(3)
  })

  it('a captain who leaves before using a power loses it', () => {
    let s = pass(tracks(withRoles(game(6), 1), 0, 3), 'p3', 'mutiny')
    expect(s.power).toBe('eject')
    s = hostRemove(s, 'p0')
    expect(s.phase).toBe('nominate')
    expect(s.power).toBe(null)
    expect(s.captainId).toBe('p1')
    expect(lastEvent(s)).toMatchObject({ k: 'left', note: 'power' })
  })

  it('the traitor leaving ends the game with no winner and shows every role', () => {
    let s = act(withRoles(game(6), 1), 'p0', { type: 'nominate', target: 'p2' })
    s = hostRemove(s, 'p1')
    expect(s.phase).toBe('over')
    expect(s.winner).toBe(null)
    expect(s.winReason).toBe('traitor-left')
    expect(hide(s).pub.roles.p1).toBe('traitor')
    expect(act(s, 'p0', { type: 'vote', yes: true })).toBe(s)
  })

  it('ends with no winner when fewer than 3 are left aboard', () => {
    let s = withRoles(game(5), 1)
    s = hostRemove(s, 'p3')
    s = hostRemove(s, 'p4')
    expect(s.phase).toBe('nominate')
    expect(living(s).length).toBe(3)
    s = hostRemove(s, 'p2')
    expect(s.phase).toBe('over')
    expect(s.winner).toBe(null)
    expect(s.winReason).toBe('too-few')
    expect(Object.keys(hide(s).pub.roles).length).toBe(5)
  })
})

describe('too few aboard', () => {
  it('an eject that leaves only 2 aboard after someone left ends with no winner', () => {
    let s = pass(tracks(withRoles(game(5), 1), 0, 3), 'p3', 'mutiny')
    expect(s.power).toBe('eject')
    s = hostRemove(s, 'p4')
    s = hostRemove(s, 'p3')
    expect(s.phase).toBe('power')
    s = act(s, 'p0', { type: 'eject', target: 'p2' })
    expect(s.phase).toBe('over')
    expect(s.winner).toBe(null)
    expect(s.winReason).toBe('too-few')
  })
})

describe('a new game', () => {
  it('carries the run tag it was made with so phones can tell games apart', () => {
    const players = [1, 2, 3, 4, 5].map((i) => ({ id: `p${i}`, name: `P${i}` }))
    expect(createGame({ players, seed: 1, run: 'a' }).run).toBe('a')
    expect(createGame({ players, seed: 1, run: 'b' }).run).toBe('b')
    // the tag is public, the seed isn't
    expect(hide(createGame({ players, seed: 9, run: 'x' })).pub.run).toBe('x')
  })
})
