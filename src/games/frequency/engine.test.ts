// unit tests for every frequency rule

import { describe, expect, it } from 'vitest'
import { CARDS } from './cards'
import { COOP_DECK, GOAL_DEFAULT, TIERS, createGame, hide, hostRemove, hostSkip, nameOf, nextTuner, suddenDeath, pointsFor, reduce, reveal, teamOf, tierFor } from './engine'
import type { Action, GameState, Team } from './engine'
import { frequency } from './module'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`)
const players = (n: number) => ids(n).map((id) => ({ id, name: id.toUpperCase() }))
// p0 p2 p4 on team 1, p1 p3 p5 on team 2
const split = (n: number) => Object.fromEntries(ids(n).map((id, i) => [id, (i % 2) as Team]))
const teams = (n = 4, goal?: number, seed = 1) => createGame({ players: players(n), mode: 'teams', teams: split(n), goal }, seed)
const coop = (n = 3, seed = 1) => createGame({ players: players(n), mode: 'coop' }, seed)

// someone on the active team who isn't the tuner
const guesser = (s: GameState) => s.players.find((p) => p.team === s.active && p.id !== s.tunerId)!.id
// someone on the other team
const caller = (s: GameState) => s.players.find((p) => p.team !== s.active)!.id

// plays one teams turn: clue, lock at an exact angle, then the call
function turn(s: GameState, needle: number, side: 'left' | 'right' = 'left', target?: number): GameState {
  let g = target === undefined ? s : { ...s, target }
  g = reduce(g, { type: 'clue', text: 'warm' }, g.tunerId)
  g = reduce(g, { type: 'lock', angle: needle }, guesser(g))
  if (g.mode === 'teams') g = reduce(g, { type: 'call', side }, caller(g))
  return g
}
const next = (s: GameState) => reduce(s, { type: 'next' }, s.players[0].id)

describe('scoring by distance', () => {
  it('scores every wedge boundary exactly', () => {
    expect(pointsFor(90, 90)).toBe(4)
    expect(pointsFor(93.5, 90)).toBe(4)
    expect(pointsFor(86.5, 90)).toBe(4)
    expect(pointsFor(93.6, 90)).toBe(3)
    expect(pointsFor(100.5, 90)).toBe(3)
    expect(pointsFor(79.5, 90)).toBe(3)
    expect(pointsFor(100.6, 90)).toBe(2)
    expect(pointsFor(107.5, 90)).toBe(2)
    expect(pointsFor(72.5, 90)).toBe(2)
    expect(pointsFor(107.6, 90)).toBe(0)
    expect(pointsFor(72.4, 90)).toBe(0)
    expect(pointsFor(180, 0)).toBe(0)
  })

  it('handles targets near both ends of the dial', () => {
    // the wedges past the edge just can't be hit, the rest still score
    expect(pointsFor(0, 0)).toBe(4)
    expect(pointsFor(3.5, 0)).toBe(4)
    expect(pointsFor(10.5, 0)).toBe(3)
    expect(pointsFor(17.5, 0)).toBe(2)
    expect(pointsFor(17.6, 0)).toBe(0)
    expect(pointsFor(0, 2)).toBe(4)
    expect(pointsFor(0, 10)).toBe(3)
    expect(pointsFor(180, 180)).toBe(4)
    expect(pointsFor(176.5, 180)).toBe(4)
    expect(pointsFor(169.5, 180)).toBe(3)
    expect(pointsFor(162.5, 180)).toBe(2)
    expect(pointsFor(162.4, 180)).toBe(0)
    expect(pointsFor(180, 170)).toBe(3)
  })

  it('keeps float noise from moving a boundary', () => {
    expect(pointsFor(0.1 + 0.2 + 3.2, 0)).toBe(4)
    expect(pointsFor(110.3, 99.8)).toBe(3)
  })

  it('clamps the needle to the dial', () => {
    let s = reduce(teams(), { type: 'clue', text: '' }, 'p0')
    s = reduce(s, { type: 'move', angle: -40, at: 1 }, guesser(s))
    expect(s.needle).toBe(0)
    s = reduce(s, { type: 'move', angle: 400, at: 2 }, guesser(s))
    expect(s.needle).toBe(180)
  })
})

describe('starting a teams game', () => {
  it('team 2 starts with 1 point and team 1 goes first', () => {
    const s = teams()
    expect(s.scores).toEqual([0, 1])
    expect(s.active).toBe(0)
    expect(s.tunerId).toBe('p0')
    expect(s.phase).toBe('peek')
  })

  it('uses the goal the host picked, kept between 5 and 20', () => {
    expect(teams(4).goal).toBe(GOAL_DEFAULT)
    expect(teams(4, 15).goal).toBe(15)
    expect(teams(4, 2).goal).toBe(5)
    expect(teams(4, 99).goal).toBe(20)
  })

  it('a game ends at the goal the host set', () => {
    let s = { ...teams(4, 5), scores: [3, 1] as [number, number] }
    s = turn(s, 90, 'left', 90)
    expect(s.scores[0]).toBe(7)
    expect(s.phase).toBe('over')
    expect(s.winner).toBe(0)
    let t = { ...teams(4, 12), scores: [3, 1] as [number, number] }
    t = turn(t, 90, 'left', 90)
    expect(t.phase).toBe('reveal')
  })

  it('keeps the host split, and falls back to alternating when it does not work', () => {
    const s = createGame({ players: players(4), mode: 'teams', teams: { p0: 0, p1: 0, p2: 1, p3: 1 } }, 1)
    expect(teamOf(s, 0).map((p) => p.id)).toEqual(['p0', 'p1'])
    const bad = createGame({ players: players(4), mode: 'teams', teams: { p0: 0, p1: 0, p2: 0, p3: 1 } }, 1)
    expect(teamOf(bad, 0).map((p) => p.id)).toEqual(['p0', 'p2'])
  })
})

describe('who can do what', () => {
  it('only the tuner gives the clue, and no numbers', () => {
    const s = teams()
    expect(reduce(s, { type: 'clue', text: 'x' }, 'p1')).toBe(s)
    expect(reduce(s, { type: 'clue', text: 'x' }, 'p2')).toBe(s)
    expect(reduce(s, { type: 'clue', text: 'top 10' }, 'p0')).toBe(s)
    const g = reduce(s, { type: 'clue', text: '  a  wet   dog ' }, 'p0')
    expect(g.phase).toBe('guess')
    expect(g.clue).toBe('a wet dog')
    // said out loud
    expect(reduce(s, { type: 'clue', text: '' }, 'p0').clue).toBe('')
  })

  it('only the active team can move and lock, never the tuner', () => {
    const s = reduce(teams(), { type: 'clue', text: '' }, 'p0')
    // the tuner p0 can't touch it
    expect(reduce(s, { type: 'move', angle: 20, at: 1 }, 'p0')).toBe(s)
    expect(reduce(s, { type: 'lock' }, 'p0')).toBe(s)
    // the other team can't
    expect(reduce(s, { type: 'move', angle: 20, at: 1 }, 'p1')).toBe(s)
    expect(reduce(s, { type: 'lock' }, 'p3')).toBe(s)
    // a stranger can't
    expect(reduce(s, { type: 'move', angle: 20, at: 1 }, 'zz')).toBe(s)
    // the tuner's teammate can
    const m = reduce(s, { type: 'move', angle: 20, at: 1 }, 'p2')
    expect(m.needle).toBe(20)
    expect(reduce(m, { type: 'lock' }, 'p2').phase).toBe('call')
  })

  it('ignores moves in the wrong phase and stale resends', () => {
    const s = teams()
    expect(reduce(s, { type: 'move', angle: 20, at: 1 }, 'p2')).toBe(s)
    let g = reduce(s, { type: 'clue', text: '' }, 'p0')
    g = reduce(g, { type: 'move', angle: 30, at: 5 }, 'p2')
    expect(reduce(g, { type: 'move', angle: 10, at: 4 }, 'p2')).toBe(g)
    expect(reduce(g, { type: 'move', angle: Number.NaN, at: 9 }, 'p2')).toBe(g)
  })

  it('locking uses the angle the locker saw', () => {
    let s = reduce(teams(6), { type: 'clue', text: '' }, 'p0')
    s = reduce(s, { type: 'move', angle: 50, at: 1 }, 'p2')
    s = reduce(s, { type: 'lock', angle: 61.23 }, 'p4')
    expect(s.needle).toBe(61.2)
  })

  it('only the other team can call left or right', () => {
    let s = reduce(teams(), { type: 'clue', text: '' }, 'p0')
    s = reduce(s, { type: 'lock' }, 'p2')
    expect(reduce(s, { type: 'call', side: 'left' }, 'p0')).toBe(s)
    expect(reduce(s, { type: 'call', side: 'left' }, 'p2')).toBe(s)
    expect(reduce(s, { type: 'call', side: 'up' } as unknown as Action, 'p1')).toBe(s)
    expect(reduce(s, { type: 'call', side: 'left' }, 'p3').phase).toBe('reveal')
    // and not before the lock
    const early = reduce(teams(), { type: 'clue', text: '' }, 'p0')
    expect(reduce(early, { type: 'call', side: 'left' }, 'p1')).toBe(early)
  })

  it('next only works on the reveal', () => {
    const s = teams()
    expect(next(s)).toBe(s)
  })
})

describe('the left or right bonus', () => {
  it('a right call gets the other team 1', () => {
    const s = turn(teams(), 100, 'left', 50)
    expect(s.result!.hit).toBe(0)
    expect(s.result!.callRight).toBe(true)
    expect(s.result!.bonus).toBe(true)
    expect(s.scores).toEqual([0, 2])
  })

  it('a wrong call gets nothing', () => {
    const s = turn(teams(), 100, 'right', 50)
    expect(s.result!.callRight).toBe(false)
    expect(s.result!.bonus).toBe(false)
    expect(s.scores).toEqual([0, 1])
  })

  it('a right call still counts next to a 3 or a 2', () => {
    const s = turn(teams(), 95, 'left', 90)
    expect(s.result!.hit).toBe(3)
    expect(s.scores).toEqual([3, 2])
  })

  it('no bonus when the active team hit 4', () => {
    const s = turn(teams(), 91, 'left', 90)
    expect(s.result!.hit).toBe(4)
    expect(s.result!.callRight).toBe(true)
    expect(s.result!.bonus).toBe(false)
    expect(s.result!.bonusBlocked).toBe(true)
    expect(s.scores).toEqual([4, 1])
  })
})

describe('catch up', () => {
  it('a 4 while still behind means another turn with the next tuner', () => {
    let s = { ...teams(6), scores: [0, 8] as [number, number] }
    s = turn(s, 90, 'left', 90)
    expect(s.scores).toEqual([4, 8])
    expect(s.result!.catchUp).toBe(true)
    s = next(s)
    expect(s.active).toBe(0)
    expect(s.tunerId).toBe('p2')
  })

  it('no catch up when the 4 ties it', () => {
    let s = { ...teams(), scores: [1, 5] as [number, number] }
    s = turn(s, 90, 'left', 90)
    expect(s.scores).toEqual([5, 5])
    expect(s.result!.catchUp).toBe(false)
    expect(next(s).active).toBe(1)
  })

  it('no catch up when the 4 puts them ahead', () => {
    let s = { ...teams(), scores: [2, 3] as [number, number] }
    s = turn(s, 90, 'left', 90)
    expect(s.result!.catchUp).toBe(false)
  })

  it('no catch up on a 3 while behind', () => {
    let s = { ...teams(), scores: [0, 8] as [number, number] }
    s = turn(s, 96, 'right', 90)
    expect(s.result!.hit).toBe(3)
    expect(s.result!.catchUp).toBe(false)
    expect(next(s).active).toBe(1)
  })
})

describe('turn order', () => {
  it('teams alternate and each team rotates its own tuner', () => {
    let s = teams(6)
    const seen: [Team, string][] = []
    for (let i = 0; i < 7; i++) {
      seen.push([s.active, s.tunerId])
      // a plain miss so nobody wins or catches up
      s = next(turn({ ...s, scores: [0, 1] }, 0, 'right', 120))
    }
    expect(seen).toEqual([[0, 'p0'], [1, 'p1'], [0, 'p2'], [1, 'p3'], [0, 'p4'], [1, 'p5'], [0, 'p0']])
  })

  it('works out the next tuner from turns taken', () => {
    const s = teams(4)
    expect(nextTuner(s, 0)).toBe('p2')
    expect(nextTuner(s, 1)).toBe('p1')
  })
})

describe('ending a teams game', () => {
  it('the higher team wins once someone reaches the goal', () => {
    let s = { ...teams(4, 10), scores: [7, 9] as [number, number] }
    s = turn(s, 95, 'right', 90)
    expect(s.scores).toEqual([10, 9])
    expect(s.winner).toBe(0)
    expect(s.phase).toBe('over')
    expect(next(s)).toBe(s)
  })

  it('a bonus point can win it for the other team', () => {
    let s = { ...teams(4, 10), scores: [2, 9] as [number, number] }
    s = turn(s, 100, 'left', 40)
    expect(s.scores).toEqual([2, 10])
    expect(s.winner).toBe(1)
  })

  it('a tie at the goal goes to sudden death until a turn ends unequal', () => {
    let s = { ...teams(4, 10), scores: [8, 10] as [number, number] }
    s = turn(s, 97, 'right', 90)
    expect(s.scores).toEqual([11, 10])
    expect(s.phase).toBe('over')
    let t = { ...teams(4, 10), scores: [7, 10] as [number, number] }
    t = turn(t, 97, 'right', 90)
    expect(t.scores).toEqual([10, 10])
    expect(t.phase).toBe('reveal')
    expect(t.winner).toBe(null)
    // team 2 misses and the call is wrong, still tied
    t = turn(next(t), 0, 'left', 150)
    expect(t.scores).toEqual([10, 10])
    expect(t.phase).toBe('reveal')
    // team 1 scores 2, game over
    t = turn(next(t), 104, 'right', 90)
    expect(t.scores).toEqual([12, 10])
    expect(t.winner).toBe(0)
  })

  it('knows when the game is in sudden death', () => {
    // tied below the goal is a normal game
    expect(suddenDeath({ ...teams(4, 10), scores: [9, 9] })).toBe(false)
    // tied at or past the goal is sudden death, through every step of the next turn
    let t = { ...teams(4, 10), scores: [7, 10] as [number, number] }
    t = turn(t, 97, 'right', 90)
    expect(suddenDeath(t)).toBe(true)
    expect(suddenDeath(next(t))).toBe(true)
    expect(suddenDeath({ ...teams(4, 10), scores: [12, 12] })).toBe(true)
    // once one team pulls ahead it's over, not sudden death
    t = turn(next(t), 104, 'right', 90)
    expect(suddenDeath(t)).toBe(false)
    // co-op never has it
    expect(suddenDeath({ ...coop(), scores: [10, 10], goal: 10 })).toBe(false)
  })
})

describe('co-op', () => {
  it('one team, everyone takes a turn as tuner and there is no call', () => {
    let s = coop(3)
    expect(s.players.every((p) => p.team === 0)).toBe(true)
    expect(s.scores).toEqual([0, 0])
    expect(s.deckLeft).toBe(COOP_DECK - 1)
    const tuners: string[] = []
    for (let i = 0; i < 4; i++) {
      tuners.push(s.tunerId)
      s = turn(s, 0, 'left', 150)
      expect(s.phase).toBe('reveal')
      expect(reduce(s, { type: 'call', side: 'left' }, 'p1')).toBe(s)
      s = next(s)
    }
    expect(tuners).toEqual(['p0', 'p1', 'p2', 'p0'])
  })

  it('a bullseye scores 3 and adds a card', () => {
    const s = coop()
    const g = turn(s, 90, 'left', 90)
    expect(g.result!.hit).toBe(4)
    expect(g.result!.points).toBe(3)
    expect(g.result!.extraCard).toBe(true)
    expect(g.scores[0]).toBe(3)
    expect(g.deckLeft).toBe(s.deckLeft + 1)
  })

  it('the 3 wedge scores 3, the 2 wedge 2, a miss 0, with no extra card', () => {
    expect(turn(coop(), 96, 'left', 90).scores[0]).toBe(3)
    expect(turn(coop(), 103, 'left', 90).scores[0]).toBe(2)
    const miss = turn(coop(), 120, 'left', 90)
    expect(miss.scores[0]).toBe(0)
    expect(miss.result!.extraCard).toBe(false)
  })

  it('the game ends when the deck runs out, with the total and a tier', () => {
    let s = coop(2)
    let rounds = 0
    // two bullseyes, then misses
    while (s.phase !== 'over') {
      s = turn(s, 90, 'left', rounds < 2 ? 90 : 10)
      rounds++
      if (s.phase === 'reveal') s = next(s)
    }
    expect(rounds).toBe(COOP_DECK + 2)
    expect(s.played).toBe(COOP_DECK + 2)
    expect(s.deckLeft).toBe(0)
    expect(s.scores[0]).toBe(6)
    expect(tierFor(s.scores[0])).toBe('Getting there')
  })

  it('a bullseye on the last card keeps the game going', () => {
    let s = { ...coop(), deckLeft: 0 }
    s = turn(s, 90, 'left', 90)
    expect(s.phase).toBe('reveal')
    expect(s.deckLeft).toBe(1)
  })

  it('every tier band has its own label', () => {
    const bands = [[0, 3], [4, 6], [7, 9], [10, 12], [13, 15], [16, 18], [19, 21], [22, 24], [25, 40]]
    const labels = bands.map(([lo, hi]) => {
      expect(tierFor(lo)).toBe(tierFor(hi))
      return tierFor(lo)
    })
    expect(new Set(labels).size).toBe(9)
    expect(TIERS).toHaveLength(9)
  })
})

describe('cards', () => {
  it('has at least 110 spectrum cards with no repeats', () => {
    expect(CARDS.length).toBeGreaterThanOrEqual(110)
    expect(new Set(CARDS.map((c) => c.join('|'))).size).toBe(CARDS.length)
  })

  it('never repeats a card until the whole deck is used', () => {
    let s = coop(3)
    const seen = [s.card.join('|')]
    s = { ...s, deckLeft: 1000 }
    while (seen.length < CARDS.length * 2) {
      s = next(turn(s, 0, 'left', 150))
      seen.push(s.card.join('|'))
    }
    expect(new Set(seen.slice(0, CARDS.length)).size).toBe(CARDS.length)
    expect(new Set(seen.slice(CARDS.length)).size).toBe(CARDS.length)
  })
})

describe('keeping the target secret', () => {
  it('only the tuner gets the target before the reveal', () => {
    for (const phase of ['peek', 'guess', 'call'] as const) {
      const s: GameState = { ...teams(4), phase, target: 137.9, seed: 424242 }
      const { pub, secrets } = hide(s)
      expect(pub.target).toBe(null)
      expect(JSON.stringify(pub)).not.toContain('137.9')
      expect(JSON.stringify(pub)).not.toContain('424242')
      expect(Object.keys(secrets)).toEqual([s.tunerId])
      // the tuner's phone gets it back, nobody else's does
      expect(reveal(pub, secrets[s.tunerId]).target).toBe(137.9)
      expect(reveal(pub, undefined).target).toBe(null)
    }
  })

  it('a fresh game and every next turn keep it out of the public copy', () => {
    let s = coop(3, 7)
    for (let i = 0; i < 5; i++) {
      const { pub } = hide(s)
      expect(pub.target).toBe(null)
      expect(pub.deck).toEqual([])
      s = next(turn(s, 0, 'left', s.target!))
    }
  })

  it('everyone sees the target on the reveal and at the end', () => {
    const s = turn(teams(), 100, 'left', 50)
    const { pub, secrets } = hide(s)
    expect(pub.target).toBe(50)
    expect(secrets).toEqual({})
  })

  it('the module hands the platform the same split', () => {
    const s = teams()
    expect(frequency.hide!(s).pub.target).toBe(null)
    expect(frequency.undo).toBe(false)
    expect(frequency.short).toBe('fq')
  })
})

describe('host skip', () => {
  it('moves a stuck step along', () => {
    let s = teams()
    s = hostSkip(s)
    expect(s.phase).toBe('guess')
    s = hostSkip(s)
    expect(s.phase).toBe('call')
    s = hostSkip(s)
    expect(s.phase).toBe('reveal')
    expect(s.result!.call).toBe(null)
    s = hostSkip(s)
    expect(s.phase).toBe('peek')
    expect(s.active).toBe(1)
  })
})

describe('host removes a player who left', () => {
  // every view a phone could get, to prove an old target is nowhere in it
  const views = (s: GameState) => {
    const { pub, secrets } = hide(s)
    return [pub, ...s.players.map((p) => reveal(pub, secrets[p.id]))]
  }

  it('ignores someone who is not playing and does nothing once the game is over', () => {
    const s = teams(6)
    expect(hostRemove(s, 'nobody')).toBe(s)
    const once = hostRemove(s, 'p5')
    expect(hostRemove(once, 'p5')).toBe(once)
    const over = { ...s, phase: 'over' as const }
    expect(hostRemove(over, 'p3')).toBe(over)
    expect(frequency.hostRemove).toBe(hostRemove)
  })

  it('a guesser leaving keeps the turn going with the needle where it is', () => {
    let s = reduce(teams(6), { type: 'clue', text: 'warm' }, 'p0')
    s = reduce(s, { type: 'move', angle: 42, at: 1 }, 'p2')
    const after = hostRemove(s, 'p2')
    expect(after.phase).toBe('guess')
    expect(after.needle).toBe(42)
    expect(after.tunerId).toBe('p0')
    expect(after.target).toBe(s.target)
    expect(after.round).toBe(s.round)
    expect(after.players.map((p) => p.id)).toEqual(['p0', 'p1', 'p3', 'p4', 'p5'])
    expect(after.moveAt.p2).toBeUndefined()
    // the one left on the team can still lock it in
    expect(reduce(after, { type: 'lock' }, 'p4').phase).toBe('call')
  })

  it('moves from a removed phone are ignored', () => {
    let s = reduce(teams(6), { type: 'clue', text: 'warm' }, 'p0')
    s = hostRemove(s, 'p2')
    expect(reduce(s, { type: 'move', angle: 10, at: 5 }, 'p2')).toBe(s)
    expect(reduce(s, { type: 'lock' }, 'p2')).toBe(s)
  })

  it('a caller leaving keeps the call open for the rest of their team', () => {
    let s = reduce(teams(6), { type: 'clue', text: 'warm' }, 'p0')
    s = reduce(s, { type: 'lock', angle: 80 }, 'p2')
    s = hostRemove(s, 'p3')
    expect(s.phase).toBe('call')
    expect(reduce(s, { type: 'call', side: 'left' }, 'p1').phase).toBe('reveal')
  })

  it.each(['peek', 'guess', 'call'] as const)('the tuner leaving in %s drops the card unscored and the same team goes again', (phase) => {
    let s = teams(6, 10, 3)
    if (phase !== 'peek') s = reduce(s, { type: 'clue', text: 'warm' }, 'p0')
    if (phase === 'call') s = reduce(s, { type: 'lock', angle: 30 }, 'p2')
    expect(s.phase).toBe(phase)
    const old = s.target!
    const after = hostRemove(s, 'p0')
    expect(after.phase).toBe('peek')
    expect(after.active).toBe(0)
    // the next tuner on that team
    expect(after.tunerId).toBe('p2')
    expect(after.round).toBe(s.round + 1)
    expect(after.card).not.toEqual(s.card)
    expect(after.scores).toEqual(s.scores)
    expect(after.result).toBe(s.result)
    expect(after.needle).toBe(90)
    expect(after.clue).toBe('')
    // the dropped target is gone for good, nobody's view has it
    expect(after.target).not.toBe(old)
    for (const v of views(after)) expect(v.target === old).toBe(false)
    expect(hide(after).pub.target).toBe(null)
    expect(Object.keys(hide(after).secrets)).toEqual(['p2'])
    // and the rotation carries on from there
    const played = next(turn(after, 0, 'right', 120))
    expect(played.active).toBe(1)
    expect(played.tunerId).toBe('p1')
    expect(nextTuner(played, 0)).toBe('p4')
  })

  it('the tuner leaving on the reveal keeps the result and the next turn goes ahead', () => {
    let s = turn(teams(6), 0, 'right', 120)
    s = hostRemove(s, 'p0')
    expect(s.phase).toBe('reveal')
    expect(s.result!.tunerId).toBe('p0')
    expect(nameOf(s, 'p0')).toBe('P0')
    s = next(s)
    expect(s.active).toBe(1)
    expect(s.tunerId).toBe('p1')
    expect(nextTuner(s, 0)).toBe('p2')
  })

  it('removing someone earlier in the rotation keeps the same person up next', () => {
    let s = teams(8)
    // team 1 is p0 p2 p4 p6, p0 is tuning so p2 is next
    expect(nextTuner(s, 0)).toBe('p2')
    s = hostRemove(s, 'p6')
    expect(nextTuner(s, 0)).toBe('p2')
    s = next(turn(s, 0, 'right', 120))
    s = next(turn(s, 0, 'right', 120))
    expect(s.tunerId).toBe('p2')
    // p2 is tuning, p4 is next, then p0
    s = hostRemove(s, 'p0')
    expect(s.tunerId).toBe('p2')
    expect(nextTuner(s, 0)).toBe('p4')
  })

  it('every phone gets a notice with the name of who left', () => {
    let s = hostRemove(teams(6), 'p3')
    s = hostRemove(s, 'p5')
    expect(s.gone).toEqual([{ id: 'p3', name: 'P3', team: 1, seq: 1 }, { id: 'p5', name: 'P5', team: 1, seq: 2 }])
    expect(hide(s).pub.gone).toHaveLength(2)
  })

  it('a team down to one player has nobody to guess, the other team wins', () => {
    let s = reduce(teams(6, 10, 2), { type: 'clue', text: 'warm' }, 'p0')
    s = { ...s, scores: [6, 2] }
    s = hostRemove(s, 'p3')
    expect(s.phase).toBe('guess')
    s = hostRemove(s, 'p5')
    expect(s.phase).toBe('over')
    expect(s.winner).toBe(0)
    expect(s.ended).toEqual({ why: 'alone', team: 1 })
    expect(s.scores).toEqual([6, 2])
    // the card in play never gets shown
    expect(s.target).toBe(null)
    expect(s.result).toBe(null)
    for (const v of views(s)) expect(v.target).toBe(null)
  })

  it('the active team dropping to one ends it too, even when they were ahead', () => {
    let s = { ...teams(4), scores: [9, 1] as [number, number] }
    const old = s.target
    s = hostRemove(s, 'p2')
    expect(s.phase).toBe('over')
    expect(s.winner).toBe(1)
    expect(s.ended).toEqual({ why: 'alone', team: 0 })
    expect(JSON.stringify(hide(s))).not.toContain(`"target":${old}`)
  })

  it('a team with nobody left loses', () => {
    // three seats fall back to alternating teams, so team 2 is only p1
    let s = createGame({ players: players(3), mode: 'teams' }, 1)
    expect(teamOf(s, 1).map((p) => p.id)).toEqual(['p1'])
    s = hostRemove(s, 'p1')
    expect(s.phase).toBe('over')
    expect(s.winner).toBe(0)
    expect(s.ended).toEqual({ why: 'empty', team: 1 })
  })

  it('co-op keeps going with 2 or more left', () => {
    let s = reduce(coop(3), { type: 'clue', text: 'warm' }, 'p0')
    s = hostRemove(s, 'p2')
    expect(s.phase).toBe('guess')
    expect(s.players).toHaveLength(2)
    expect(reduce(s, { type: 'lock' }, 'p1').phase).not.toBe('guess')
  })

  it('co-op tuner leaving swaps the card without using up the deck', () => {
    const s = reduce(coop(3), { type: 'clue', text: 'warm' }, 'p0')
    const old = s.target
    const after = hostRemove(s, 'p0')
    expect(after.phase).toBe('peek')
    expect(after.tunerId).toBe('p1')
    expect(after.deckLeft).toBe(s.deckLeft)
    expect(after.played).toBe(s.played)
    for (const v of views(after)) expect(v.target === old).toBe(false)
  })

  it('co-op down to one player ends with the total so far and its rating', () => {
    let s = coop(2)
    s = next(turn(s, 95, 'left', 90))
    expect(s.scores[0]).toBe(3)
    expect(s.played).toBe(2)
    s = reduce(s, { type: 'clue', text: 'warm' }, s.tunerId)
    s = hostRemove(s, 'p0')
    expect(s.phase).toBe('over')
    expect(s.ended).toEqual({ why: 'few' })
    expect(s.winner).toBe(null)
    expect(s.scores[0]).toBe(3)
    expect(tierFor(s.scores[0])).toBe('Keep practicing')
    // only the scored card counts as played
    expect(s.played).toBe(1)
    expect(s.target).toBe(null)
    for (const v of views(s)) expect(v.target).toBe(null)
  })
})
