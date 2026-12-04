// unit tests for every camouflage rule

import { describe, expect, it } from 'vitest'
import { GRID_SIZE, clueOrder, cluePlayer, createGame, gridHidden, hide, hostRemove, hostSkip, inPlay, nextDealer, reduce, reveal, tieBreaker } from './engine'
import type { Action, GameState, Goal } from './engine'
import { TOPICS } from './topics'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`)

// a fresh game with n players p0..pn-1, still on the card screen
const fresh = (n: number, seed = 1, goal: Goal = 'five') => createGame({ players: ids(n).map((id) => ({ id, name: id.toUpperCase() })), goal, seed })

// a game past the card screen with a fixed dealer, hider and word
function game(n: number, opts: { dealer?: string; hider?: string; word?: number; goal?: Goal; seed?: number } = {}): GameState {
  let s: GameState = { ...fresh(n, opts.seed ?? 1, opts.goal), dealerId: opts.dealer ?? 'p0', hiderId: opts.hider ?? 'p1', word: opts.word ?? 5 }
  for (const p of s.players) s = reduce(s, { type: 'ready' }, p.id)
  return s
}

const act = (s: GameState, from: string, a: Action) => reduce(s, a, from)

// every player says their clue in order
function clues(s: GameState) {
  while (s.phase === 'clues') s = act(s, cluePlayer(s)!, { type: 'said' })
  return s
}

// everyone votes, by a function of who's voting
function voteAll(s: GameState, pick: (id: string) => string) {
  for (const p of s.players) s = act(s, p.id, { type: 'vote', target: pick(p.id) })
  return s
}

// everyone votes for target, and target votes for the next seat over
const accuse = (s: GameState, target: string) => voteAll(clues(s), (id) => (id === target ? s.players.find((p) => p.id !== target)!.id : target))

describe('topics', () => {
  it('has at least 30 topics', () => {
    expect(TOPICS.length).toBeGreaterThanOrEqual(30)
  })

  it('every topic has exactly 16 different words and a name', () => {
    for (const t of TOPICS) {
      expect(t.name.length).toBeGreaterThan(0)
      expect(t.words, t.name).toHaveLength(16)
      expect(new Set(t.words.map((w) => w.toLowerCase())).size, t.name).toBe(16)
      for (const w of t.words) expect(w.trim(), t.name).toBe(w)
    }
  })

  it('topic names are all different', () => {
    expect(new Set(TOPICS.map((t) => t.name)).size).toBe(TOPICS.length)
  })
})

describe('dealing a round', () => {
  it('picks exactly one hider from the players and a word from the grid', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = fresh(3 + (seed % 6), seed)
      expect(s.players.filter((p) => p.id === s.hiderId)).toHaveLength(1)
      expect(s.word).toBeGreaterThanOrEqual(0)
      expect(s.word).toBeLessThan(GRID_SIZE)
      expect(s.phase).toBe('peek')
      expect(s.round).toBe(1)
    }
  })

  it('the first dealer and the hider are random', () => {
    const dealers = new Set<string>()
    const hiders = new Set<string>()
    for (let seed = 1; seed <= 60; seed++) {
      const s = fresh(5, seed)
      dealers.add(s.dealerId)
      hiders.add(s.hiderId!)
    }
    expect(dealers.size).toBe(5)
    expect(hiders.size).toBe(5)
  })

  it('starts everyone on 0', () => {
    expect(Object.values(fresh(6).scores)).toEqual([0, 0, 0, 0, 0, 0])
  })
})

describe('secrets', () => {
  it('the hider never gets the word and everyone else always does', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = fresh(3 + (seed % 6), seed)
      const { secrets } = hide(s)
      for (const p of s.players) {
        if (p.id === s.hiderId) {
          expect(secrets[p.id]).toEqual({ hider: true })
          expect(reveal(hide(s).pub, secrets[p.id], p.id).word).toBeNull()
          expect(reveal(hide(s).pub, secrets[p.id], p.id).hiderId).toBe(p.id)
        } else {
          expect(secrets[p.id]).toEqual({ hider: false, word: s.word })
          const view = reveal(hide(s).pub, secrets[p.id], p.id)
          expect(view.word).toBe(s.word)
          // a non hider doesn't learn who the hider is
          expect(view.hiderId).toBeNull()
        }
      }
    }
  })

  it('the public copy never holds the word or the hider before the reveal', () => {
    let s = game(5, { hider: 'p3', word: 9 })
    const phases: GameState[] = [fresh(5, 7), s]
    s = clues(s)
    phases.push(s)
    s = act(s, 'p0', { type: 'vote', target: 'p2' })
    phases.push(s)
    for (const st of phases) {
      const { pub } = hide(st)
      expect(pub.word).toBeNull()
      expect(pub.hiderId).toBeNull()
      expect(pub.seed).toBe(0)
      expect(pub.votes).toEqual({})
      const text = JSON.stringify(pub)
      expect(text).not.toMatch(/"word":\d/)
      expect(text).not.toMatch(/"hiderId":"/)
    }
  })

  it('the public copy is the same whoever the hider is and whatever the word', () => {
    const base = game(6)
    for (const hider of ids(6)) {
      for (const word of [0, 7, 15]) {
        expect(JSON.stringify(hide({ ...base, hiderId: hider, word }).pub)).toBe(JSON.stringify(hide(base).pub))
      }
    }
  })

  it('a caught hider is public during the guess but the word stays secret', () => {
    const s = accuse(game(5, { hider: 'p2', word: 4 }), 'p2')
    expect(s.phase).toBe('guess')
    const { pub } = hide(s)
    expect(pub.hiderId).toBe('p2')
    expect(pub.word).toBeNull()
  })

  it('the word and the hider are shown to everyone at the end of the round', () => {
    const s = accuse(game(5, { hider: 'p2', word: 4 }), 'p3')
    expect(s.phase).toBe('result')
    const { pub } = hide(s)
    expect(pub.word).toBe(4)
    expect(pub.hiderId).toBe('p2')
  })

  it('votes stay hidden until the last one is in, then show together', () => {
    let s = clues(game(4))
    s = act(s, 'p0', { type: 'vote', target: 'p1' })
    expect(hide(s).pub.votes).toEqual({})
    expect(hide(s).pub.shownVotes).toEqual({})
    expect(hide(s).pub.voted).toEqual(['p0'])
    expect(reveal(hide(s).pub, hide(s).secrets.p0, 'p0').votes).toEqual({ p0: 'p1' })
    expect(reveal(hide(s).pub, hide(s).secrets.p2, 'p2').votes).toEqual({})
    s = voteAll(s, (id) => (id === 'p1' ? 'p0' : 'p1'))
    expect(hide(s).pub.shownVotes).toEqual({ p0: 'p1', p1: 'p0', p2: 'p1', p3: 'p1' })
  })
})

describe('card screen', () => {
  it('waits for everyone to tap got it', () => {
    let s = fresh(4)
    for (const id of ['p0', 'p1', 'p2']) s = act(s, id, { type: 'ready' })
    expect(s.phase).toBe('peek')
    s = act(s, 'p3', { type: 'ready' })
    expect(s.phase).toBe('clues')
  })

  it('ignores a second got it and strangers', () => {
    const s = act(fresh(4), 'p0', { type: 'ready' })
    expect(act(s, 'p0', { type: 'ready' })).toBe(s)
    expect(act(s, 'nobody', { type: 'ready' })).toBe(s)
  })

  it('the host can start without waiting', () => {
    const s = hostSkip(fresh(4))
    expect(s.phase).toBe('clues')
  })
})

describe('clues', () => {
  it('go clockwise from the dealer', () => {
    const s = game(5, { dealer: 'p3' })
    expect(clueOrder(s)).toEqual(['p3', 'p4', 'p0', 'p1', 'p2'])
    expect(cluePlayer(s)).toBe('p3')
  })

  it('only the current player can say they said it', () => {
    let s = game(4, { dealer: 'p2' })
    expect(act(s, 'p0', { type: 'said' })).toBe(s)
    s = act(s, 'p2', { type: 'said' })
    expect(cluePlayer(s)).toBe('p3')
    expect(act(s, 'p2', { type: 'said' })).toBe(s)
  })

  it('the host can move the turn along', () => {
    const s = hostSkip(game(4, { dealer: 'p1' }))
    expect(cluePlayer(s)).toBe('p2')
  })

  it('moves to the vote after the last clue', () => {
    let s = game(3)
    s = act(s, 'p0', { type: 'said' })
    s = act(s, 'p1', { type: 'said' })
    expect(s.phase).toBe('clues')
    s = act(s, 'p2', { type: 'said' })
    expect(s.phase).toBe('vote')
  })

  it('no clue moves outside the clue phase', () => {
    const s = fresh(4)
    expect(act(s, s.dealerId, { type: 'said' })).toBe(s)
  })
})

describe('grid hiding', () => {
  it('7 and 8 players hide the grid for the debate and the vote', () => {
    for (const n of [7, 8]) {
      let s = game(n)
      expect(gridHidden(s)).toBe(false)
      s = clues(s)
      expect(s.phase).toBe('vote')
      expect(gridHidden(s)).toBe(true)
      // the tie screen keeps it hidden too
      expect(gridHidden({ ...s, phase: 'tiebreak' })).toBe(true)
      // it comes back for the hider's guess
      expect(gridHidden({ ...s, phase: 'guess' })).toBe(false)
    }
  })

  it('3 to 6 players keep the grid up the whole time', () => {
    for (const n of [3, 4, 5, 6]) {
      const s = clues(game(n))
      expect(gridHidden(s)).toBe(false)
      expect(gridHidden({ ...s, phase: 'tiebreak' })).toBe(false)
    }
  })
})

describe('vote', () => {
  it("can't vote for yourself", () => {
    const s = clues(game(4))
    expect(act(s, 'p0', { type: 'vote', target: 'p0' })).toBe(s)
  })

  it("can't vote twice, for a stranger, or outside the vote", () => {
    let s = clues(game(4))
    expect(act(s, 'p0', { type: 'vote', target: 'zz' })).toBe(s)
    s = act(s, 'p0', { type: 'vote', target: 'p1' })
    expect(act(s, 'p0', { type: 'vote', target: 'p2' })).toBe(s)
    const g = game(4)
    expect(act(g, 'p0', { type: 'vote', target: 'p1' })).toBe(g)
  })

  it('most votes is accused', () => {
    const s = accuse(game(5, { hider: 'p1' }), 'p3')
    expect(s.accusedId).toBe('p3')
  })

  it('a tie goes to the dealer, who can only pick among the tied', () => {
    // p0 deals, p1 and p2 tie on 2 votes each, p3 gets 1
    let s = clues(game(5, { dealer: 'p0', hider: 'p2' }))
    const plan: Record<string, string> = { p0: 'p1', p1: 'p2', p2: 'p1', p3: 'p2', p4: 'p3' }
    s = voteAll(s, (id) => plan[id])
    expect(s.phase).toBe('tiebreak')
    expect(s.tied).toEqual(['p1', 'p2'])
    // nobody else breaks it, and nobody outside the tie can be picked
    expect(act(s, 'p1', { type: 'pick', target: 'p2' })).toBe(s)
    expect(act(s, 'p0', { type: 'pick', target: 'p3' })).toBe(s)
    expect(act(s, 'p0', { type: 'pick', target: 'p4' })).toBe(s)
    s = act(s, 'p0', { type: 'pick', target: 'p2' })
    expect(s.accusedId).toBe('p2')
    expect(s.phase).toBe('guess')
  })

  it('a round where everyone gets one vote is a tie between all', () => {
    let s = clues(game(3, { dealer: 'p1', hider: 'p0' }))
    s = voteAll(s, (id) => ({ p0: 'p1', p1: 'p2', p2: 'p0' })[id]!)
    expect(s.phase).toBe('tiebreak')
    expect(s.tied).toEqual(['p0', 'p1', 'p2'])
    s = act(s, 'p1', { type: 'pick', target: 'p1' })
    // the dealer can pick themselves when they're tied, and they aren't the hider
    expect(s.outcome).toBe('escaped')
  })
})

describe('scoring', () => {
  it('the hider escapes: hider +2, others 0, and everyone sees who it was', () => {
    const s = accuse(game(5, { hider: 'p1' }), 'p3')
    expect(s.outcome).toBe('escaped')
    expect(s.gained).toEqual({ p0: 0, p1: 2, p2: 0, p3: 0, p4: 0 })
    expect(s.scores).toEqual({ p0: 0, p1: 2, p2: 0, p3: 0, p4: 0 })
    expect(s.phase).toBe('result')
  })

  it('the hider is caught and guesses right: hider +1, others 0', () => {
    let s = accuse(game(5, { hider: 'p1', word: 6 }), 'p1')
    expect(s.phase).toBe('guess')
    s = act(s, 'p1', { type: 'guess', index: 6 })
    expect(s.outcome).toBe('guessed')
    expect(s.gained).toEqual({ p0: 0, p1: 1, p2: 0, p3: 0, p4: 0 })
    expect(s.scores.p1).toBe(1)
  })

  it('the hider is caught and misses: every other player +2', () => {
    let s = accuse(game(5, { hider: 'p1', word: 6 }), 'p1')
    s = act(s, 'p1', { type: 'guess', index: 7 })
    expect(s.outcome).toBe('missed')
    expect(s.gained).toEqual({ p0: 2, p1: 0, p2: 2, p3: 2, p4: 2 })
  })

  it('only the hider guesses, once per word, inside the grid', () => {
    const s = accuse(game(5, { hider: 'p1', word: 6 }), 'p1')
    expect(act(s, 'p0', { type: 'guess', index: 6 })).toBe(s)
    expect(act(s, 'p1', { type: 'guess', index: 16 })).toBe(s)
    expect(act(s, 'p1', { type: 'guess', index: -1 })).toBe(s)
    expect(act(s, 'p1', { type: 'guess', index: 1.5 })).toBe(s)
  })

  it('3 players give the caught hider 2 guesses', () => {
    let s = accuse(game(3, { hider: 'p1', word: 6 }), 'p1')
    expect(s.guessesLeft).toBe(2)
    s = act(s, 'p1', { type: 'guess', index: 2 })
    expect(s.phase).toBe('guess')
    expect(s.guesses).toEqual([2])
    // the same wrong word can't be guessed again
    expect(act(s, 'p1', { type: 'guess', index: 2 })).toBe(s)
    s = act(s, 'p1', { type: 'guess', index: 6 })
    expect(s.outcome).toBe('guessed')
  })

  it('3 players: two misses and the others score', () => {
    let s = accuse(game(3, { hider: 'p1', word: 6 }), 'p1')
    s = act(s, 'p1', { type: 'guess', index: 2 })
    s = act(s, 'p1', { type: 'guess', index: 3 })
    expect(s.outcome).toBe('missed')
    expect(s.gained).toEqual({ p0: 2, p1: 0, p2: 2 })
  })

  it('4 to 8 players give 1 guess', () => {
    for (const n of [4, 5, 6, 7, 8]) {
      let s = accuse(game(n, { hider: 'p1', word: 6 }), 'p1')
      expect(s.guessesLeft).toBe(1)
      s = act(s, 'p1', { type: 'guess', index: 0 })
      expect(s.outcome).toBe('missed')
    }
  })
})

describe('next round', () => {
  it('the previous hider deals the next round, with a fresh word and hider', () => {
    let s = accuse(game(5, { hider: 'p3' }), 'p0')
    expect(s.phase).toBe('result')
    s = act(s, 'p2', { type: 'next' })
    expect(s.round).toBe(2)
    expect(s.dealerId).toBe('p3')
    expect(s.phase).toBe('peek')
    expect(s.ready).toEqual([])
    expect(s.players.filter((p) => p.id === s.hiderId)).toHaveLength(1)
    expect(s.outcome).toBeNull()
    expect(s.scores.p3).toBe(2)
  })

  it('next only works on the result screen', () => {
    const s = game(4)
    expect(act(s, 'p0', { type: 'next' })).toBe(s)
  })

  it('topics do not repeat until all have been used', () => {
    let s = fresh(4, 3, 'free')
    const seen: number[] = [s.topic]
    for (let r = 1; r < TOPICS.length; r++) {
      s = act({ ...s, phase: 'result', outcome: 'escaped' }, 'p0', { type: 'next' })
      seen.push(s.topic)
    }
    expect(new Set(seen).size).toBe(TOPICS.length)
  })
})

describe('winning', () => {
  it('first to 5 wins', () => {
    let s = game(4, { hider: 'p1' })
    s = { ...s, scores: { p0: 0, p1: 3, p2: 0, p3: 0 } }
    s = accuse(s, 'p0')
    expect(s.scores.p1).toBe(5)
    expect(s.phase).toBe('over')
    expect(s.winners).toEqual(['p1'])
    // nothing moves after the game ends
    expect(act(s, 'p0', { type: 'next' })).toBe(s)
  })

  it('players level on the top score share the win', () => {
    let s = game(4, { hider: 'p1', word: 2 })
    s = { ...s, scores: { p0: 3, p1: 0, p2: 3, p3: 1 } }
    s = accuse(s, 'p1')
    s = act(s, 'p1', { type: 'guess', index: 9 })
    expect(s.scores).toEqual({ p0: 5, p1: 0, p2: 5, p3: 3 })
    expect(s.winners).toEqual(['p0', 'p2'])
  })

  it('4 points is not a win', () => {
    let s = game(4, { hider: 'p1' })
    s = { ...s, scores: { p0: 0, p1: 2, p2: 0, p3: 0 } }
    s = accuse(s, 'p0')
    expect(s.scores.p1).toBe(4)
    expect(s.phase).toBe('result')
  })

  it('free play never ends', () => {
    let s = game(4, { hider: 'p1', goal: 'free' })
    for (let r = 0; r < 30; r++) {
      s = act(s, 'p0', { type: 'ready' })
      s = hostSkip(s)
      s = accuse(s, s.players.find((p) => p.id !== s.hiderId)!.id)
      expect(s.phase).toBe('result')
      s = act(s, 'p0', { type: 'next' })
    }
    expect(s.round).toBe(31)
    expect(s.winners).toEqual([])
    expect(Math.max(...Object.values(s.scores))).toBeGreaterThan(5)
  })
})

describe('removing a player who left', () => {
  // what one phone would see
  const view = (s: GameState, id: string) => { const { pub, secrets } = hide(s); return reveal(pub, secrets[id], id) }

  it('marks them left, keeps their score and tells every phone', () => {
    let s: GameState = { ...game(5, { hider: 'p1' }), scores: { p0: 1, p1: 0, p2: 3, p3: 0, p4: 0 } }
    s = hostRemove(s, 'p2')
    expect(s.players.find((p) => p.id === 'p2')!.left).toBe(true)
    expect(s.scores.p2).toBe(3)
    expect(s.notice).toEqual({ id: 'p2', n: 1 })
    expect(hide(s).pub.notice).toEqual({ id: 'p2', n: 1 })
    // a second removal counts up so phones show it again
    s = hostRemove(s, 'p3')
    expect(s.notice).toEqual({ id: 'p3', n: 2 })
  })

  it('refuses players who already left, strangers and a finished game', () => {
    const s = hostRemove(game(5, { hider: 'p1' }), 'p2')
    expect(hostRemove(s, 'p2')).toBe(s)
    expect(hostRemove(s, 'zz')).toBe(s)
    const over = { ...s, phase: 'over' as const }
    expect(hostRemove(over, 'p3')).toBe(over)
  })

  it('a player who left can no longer move, and nobody can vote for them', () => {
    const s = hostRemove(clues(game(5, { hider: 'p1' })), 'p2')
    expect(act(s, 'p2', { type: 'vote', target: 'p0' })).toBe(s)
    expect(act(s, 'p0', { type: 'vote', target: 'p2' })).toBe(s)
  })

  it('on the card screen the round stops waiting on their got it', () => {
    let s: GameState = { ...fresh(4, 1), hiderId: 'p0' }
    for (const id of ['p0', 'p1', 'p2']) s = act(s, id, { type: 'ready' })
    expect(s.phase).toBe('peek')
    s = hostRemove(s, 'p3')
    expect(s.phase).toBe('clues')
  })

  it('their got it no longer counts when they leave after tapping it', () => {
    let s: GameState = { ...fresh(5, 1), hiderId: 'p0' }
    s = act(s, 'p4', { type: 'ready' })
    s = hostRemove(s, 'p4')
    expect(s.ready).toEqual([])
    for (const id of ['p0', 'p1', 'p2']) s = act(s, id, { type: 'ready' })
    expect(s.phase).toBe('peek')
    s = act(s, 'p3', { type: 'ready' })
    expect(s.phase).toBe('clues')
  })

  it('on their clue turn, the turn moves to the next player', () => {
    let s = game(5, { dealer: 'p0', hider: 'p1' })
    s = act(s, 'p0', { type: 'said' })
    s = act(s, 'p1', { type: 'said' })
    expect(cluePlayer(s)).toBe('p2')
    s = hostRemove(s, 'p2')
    expect(clueOrder(s)).toEqual(['p0', 'p1', 'p3', 'p4'])
    expect(cluePlayer(s)).toBe('p3')
  })

  it('players before or after the turn drop out without moving it', () => {
    let s = game(5, { dealer: 'p0', hider: 'p1' })
    s = act(s, 'p0', { type: 'said' })
    s = act(s, 'p1', { type: 'said' })
    s = hostRemove(s, 'p0')
    expect(cluePlayer(s)).toBe('p2')
    s = hostRemove(s, 'p4')
    expect(cluePlayer(s)).toBe('p2')
    s = act(s, 'p2', { type: 'said' })
    s = act(s, 'p3', { type: 'said' })
    expect(s.phase).toBe('vote')
  })

  it('the last clue giver leaving moves on to the vote', () => {
    let s = game(5, { dealer: 'p0', hider: 'p1' })
    for (const id of ['p0', 'p1', 'p2', 'p3']) s = act(s, id, { type: 'said' })
    s = hostRemove(s, 'p4')
    expect(s.phase).toBe('vote')
  })

  it('in the vote their vote is dropped and votes for them go back to the voters', () => {
    let s = clues(game(5, { hider: 'p1' }))
    s = act(s, 'p0', { type: 'vote', target: 'p2' })
    s = act(s, 'p2', { type: 'vote', target: 'p1' })
    s = act(s, 'p3', { type: 'vote', target: 'p1' })
    s = hostRemove(s, 'p2')
    expect(s.votes).toEqual({ p3: 'p1' })
    expect(s.voted).toEqual(['p3'])
    expect(s.phase).toBe('vote')
    // p0 votes again
    s = act(s, 'p0', { type: 'vote', target: 'p1' })
    s = act(s, 'p1', { type: 'vote', target: 'p0' })
    expect(s.phase).toBe('vote')
    s = act(s, 'p4', { type: 'vote', target: 'p1' })
    expect(s.phase).toBe('guess')
    expect(s.accusedId).toBe('p1')
  })

  it('the vote resolves when everyone left has voted', () => {
    let s = clues(game(5, { hider: 'p1' }))
    for (const id of ['p0', 'p2', 'p3']) s = act(s, id, { type: 'vote', target: 'p1' })
    s = act(s, 'p1', { type: 'vote', target: 'p0' })
    s = hostRemove(s, 'p4')
    expect(s.phase).toBe('guess')
    expect(s.shownVotes).toEqual({ p0: 'p1', p2: 'p1', p3: 'p1', p1: 'p0' })
  })

  it('the dealer leaving a tie they were part of leaves the other tied player accused', () => {
    let s = clues(game(5, { dealer: 'p0', hider: 'p1' }))
    s = voteAll(s, (id) => ({ p0: 'p1', p1: 'p0', p2: 'p1', p3: 'p0', p4: 'p3' } as Record<string, string>)[id])
    expect(s.phase).toBe('tiebreak')
    expect(s.tied).toEqual(['p0', 'p1'])
    s = hostRemove(s, 'p0')
    expect(s.phase).toBe('guess')
    expect(s.accusedId).toBe('p1')
  })

  it('the next seat breaks the tie when the dealer leaves', () => {
    let s = clues(game(6, { dealer: 'p0', hider: 'p1' }))
    s = voteAll(s, (id) => ({ p0: 'p1', p1: 'p2', p2: 'p1', p3: 'p2', p4: 'p3', p5: 'p4' } as Record<string, string>)[id])
    expect(s.tied).toEqual(['p1', 'p2'])
    s = hostRemove(s, 'p0')
    expect(s.phase).toBe('tiebreak')
    expect(tieBreaker(s)).toBe('p1')
    expect(act(s, 'p0', { type: 'pick', target: 'p1' })).toBe(s)
    s = act(s, 'p1', { type: 'pick', target: 'p2' })
    expect(s.outcome).toBe('escaped')
  })

  it('a tied player leaving takes them out of the tie', () => {
    let s = clues(game(6, { dealer: 'p0', hider: 'p1' }))
    s = voteAll(s, (id) => ({ p0: 'p1', p1: 'p2', p2: 'p1', p3: 'p2', p4: 'p3', p5: 'p4' } as Record<string, string>)[id])
    s = hostRemove(s, 'p2')
    expect(s.phase).toBe('guess')
    expect(s.accusedId).toBe('p1')
  })

  it('the hider leaving calls the round off with no points and reveals the word and the hider', () => {
    for (const stage of ['peek', 'clues', 'vote', 'guess'] as const) {
      let s: GameState = { ...fresh(5, 1), dealerId: 'p0', hiderId: 'p1', word: 5, scores: { p0: 1, p1: 1, p2: 1, p3: 1, p4: 1 } }
      if (stage !== 'peek') for (const p of s.players) s = act(s, p.id, { type: 'ready' })
      if (stage === 'vote' || stage === 'guess') s = clues(s)
      if (stage === 'guess') s = voteAll(s, (id) => (id === 'p1' ? 'p0' : 'p1'))
      expect(s.phase).toBe(stage)
      s = hostRemove(s, 'p1')
      expect(s.phase).toBe('result')
      expect(s.outcome).toBe('off')
      expect(Object.values(s.gained).every((g) => g === 0)).toBe(true)
      expect(s.scores).toEqual({ p0: 1, p1: 1, p2: 1, p3: 1, p4: 1 })
      // everyone sees the word and the hider now
      const { pub } = hide(s)
      expect(pub.word).toBe(5)
      expect(pub.hiderId).toBe('p1')
    }
  })

  it('the hider leaving in a tie break calls the round off too', () => {
    let s = clues(game(5, { dealer: 'p0', hider: 'p4' }))
    s = voteAll(s, (id) => ({ p0: 'p1', p1: 'p0', p2: 'p1', p3: 'p0', p4: 'p3' } as Record<string, string>)[id])
    expect(s.phase).toBe('tiebreak')
    s = hostRemove(s, 'p4')
    expect(s.outcome).toBe('off')
  })

  it('after a called off round anyone can start the next, the next seat after the hider deals', () => {
    let s = game(5, { dealer: 'p0', hider: 'p2' })
    s = hostRemove(s, 'p2')
    expect(nextDealer(s)).toBe('p3')
    s = act(s, 'p0', { type: 'next' })
    expect(s.phase).toBe('peek')
    expect(s.dealerId).toBe('p3')
    expect(s.round).toBe(2)
  })

  it('the hider leaving on the result screen just leaves, the round stands', () => {
    let s = accuse(game(5, { hider: 'p3' }), 'p0')
    expect(s.outcome).toBe('escaped')
    s = hostRemove(s, 'p3')
    expect(s.outcome).toBe('escaped')
    expect(s.scores.p3).toBe(2)
    s = act(s, 'p0', { type: 'next' })
    expect(s.dealerId).toBe('p4')
  })

  it('nothing leaks while the round goes on after someone else leaves', () => {
    let s = clues(game(5, { hider: 'p1', word: 9 }))
    s = act(s, 'p0', { type: 'vote', target: 'p1' })
    s = hostRemove(s, 'p3')
    const { pub, secrets } = hide(s)
    expect(pub.word).toBeNull()
    expect(pub.hiderId).toBeNull()
    expect(pub.votes).toEqual({})
    // the hider still never gets the word
    expect(secrets.p1.word).toBeUndefined()
    expect(view(s, 'p1').word).toBeNull()
    expect(view(s, 'p2').word).toBe(9)
    expect(view(s, 'p2').hiderId).toBeNull()
  })

  it('nothing is out before the round is called off, then everyone sees it', () => {
    let s = game(5, { hider: 'p1', word: 9 })
    s = act(s, 'p0', { type: 'said' })
    expect(hide(s).pub.word).toBeNull()
    expect(hide(s).pub.hiderId).toBeNull()
    expect(view(s, 'p1').word).toBeNull()
    s = hostRemove(s, 'p1')
    expect(view(s, 'p2').word).toBe(9)
    expect(view(s, 'p2').hiderId).toBe('p1')
  })

  it('players who left get no word and are never dealt the hider in later rounds', () => {
    let s = accuse(game(5, { hider: 'p1' }), 'p0')
    s = hostRemove(s, 'p4')
    s = act(s, 'p0', { type: 'next' })
    expect(hide(s).secrets.p4.word).toBeUndefined()
    for (let seed = 1; seed < 40; seed++) {
      const r = act({ ...s, phase: 'result', outcome: 'escaped', seed }, 'p0', { type: 'next' })
      expect(r.hiderId).not.toBe('p4')
    }
  })

  it('players who left score nothing and cannot win', () => {
    let s: GameState = { ...game(5, { hider: 'p1', word: 2 }), scores: { p0: 3, p1: 0, p2: 3, p3: 1, p4: 4 } }
    s = hostRemove(s, 'p4')
    s = accuse(s, 'p1')
    s = act(s, 'p1', { type: 'guess', index: 9 })
    expect(s.gained.p4).toBe(0)
    expect(s.scores.p4).toBe(4)
    expect(s.winners).toEqual(['p0', 'p2'])
  })

  it('fewer than 3 left ends the game, top score among the rest wins', () => {
    let s: GameState = { ...game(4, { hider: 'p1' }), scores: { p0: 2, p1: 1, p2: 4, p3: 0 } }
    s = hostRemove(s, 'p3')
    expect(s.phase).toBe('clues')
    s = hostRemove(s, 'p2')
    expect(s.phase).toBe('over')
    expect(s.endReason).toBe('too-few')
    // p2 had the most but left
    expect(s.winners).toEqual(['p0'])
    expect(inPlay(s).map((p) => p.id)).toEqual(['p0', 'p1'])
  })

  it('too few shares the win on a tie, even in free play and when the hider leaves', () => {
    let s: GameState = { ...game(3, { hider: 'p1', goal: 'free' }), scores: { p0: 2, p1: 0, p2: 2 } }
    s = hostRemove(s, 'p1')
    expect(s.phase).toBe('over')
    expect(s.endReason).toBe('too-few')
    expect(s.winners).toEqual(['p0', 'p2'])
  })

  it('the grid hiding follows how many are still playing', () => {
    let s = clues(game(7, { hider: 'p1' }))
    expect(gridHidden(s)).toBe(true)
    s = hostRemove(s, 'p6')
    expect(gridHidden(s)).toBe(false)
    let t = clues(game(8, { hider: 'p1' }))
    t = hostRemove(t, 'p7')
    expect(gridHidden(t)).toBe(true)
  })

  it('the caught hider gets 2 guesses when 3 are left at the deal', () => {
    let s = accuse(game(4, { hider: 'p1' }), 'p0')
    s = hostRemove(s, 'p3')
    s = act(s, 'p0', { type: 'next' })
    expect(s.guessesLeft).toBe(2)
  })

  it('host skip only waits on players still in', () => {
    let s: GameState = { ...fresh(4, 1), hiderId: 'p0' }
    s = hostRemove(s, 'p3')
    s = hostSkip(s)
    expect(s.ready).toEqual(['p0', 'p1', 'p2'])
    expect(s.phase).toBe('clues')
  })
})
