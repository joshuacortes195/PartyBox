// tests for which news pops up on a phone and how it reads

import { describe, expect, it } from 'vitest'
import { createGame, hostRemove, reduce } from './engine'
import type { BcEvent, GameState } from './engine'
import { freshNews, newsText, seenNow } from './news'

// a 5 player game past the role screen, p0 as captain
function game(run: string): GameState {
  let s = createGame({ players: ['Ana', 'Ben', 'Cleo', 'Dee', 'Eve'].map((name, i) => ({ id: `p${i}`, name })), seed: 1, run })
  for (const p of s.players) s = reduce(s, { type: 'ready' }, p.id)
  return { ...s, captainId: 'p0' }
}

// votes a team down so there is a vote in the news
function failedVote(s: GameState): GameState {
  s = reduce(s, { type: 'nominate', target: 'p1' }, s.captainId)
  for (const p of s.players) s = reduce(s, { type: 'vote', yes: false }, p.id)
  return s
}

describe('fresh news', () => {
  it('shows news from the first move of a new game after play again', () => {
    // a long old game, closed by this phone
    let old = game('one')
    for (let i = 0; i < 2; i++) old = failedVote(old)
    const seen = seenNow(old)
    expect(seen.seq).toBeGreaterThan(0)
    // the new game's first vote has a lower number than the old game's last one
    const next = failedVote(game('two'))
    expect(next.events[0].seq).toBeLessThanOrEqual(seen.seq)
    expect(freshNews(next, seen, 'p0').map((e) => e.k)).toEqual(['vote'])
  })

  it('hides news already closed in the same game', () => {
    const s = failedVote(game('one'))
    expect(freshNews(s, seenNow(s), 'p0')).toEqual([])
    expect(freshNews(s, { run: 'one', seq: 0 }, 'p0').length).toBe(1)
  })

  it('skips your own scan and peek, the screen already shows them', () => {
    const base = game('one')
    const events: BcEvent[] = [
      { k: 'scan', seq: 1, by: 'p0', target: 'p2' },
      { k: 'peek', seq: 2, by: 'p0' },
    ]
    const s = { ...base, phase: 'power' as const, events }
    expect(freshNews(s, { run: 'one', seq: 0 }, 'p0')).toEqual([])
    expect(freshNews(s, { run: 'one', seq: 0 }, 'p1').length).toBe(2)
  })

  it('never pops up over the end screen', () => {
    let s = game('one')
    s = { ...s, roles: { ...s.roles, p3: 'traitor' } }
    s = hostRemove(s, 'p3')
    expect(s.phase).toBe('over')
    expect(freshNews(s, { run: 'one', seq: 0 }, 'p0')).toEqual([])
  })
})

describe('news wording', () => {
  const s = game('one')

  it('says you in the middle of a sentence, You at the start', () => {
    expect(newsText(s, { k: 'eject', seq: 1, by: 'p2', target: 'p0' }, 'p0')).toBe('Cleo ejected you. You are out of the game.')
    expect(newsText(s, { k: 'eject', seq: 1, by: 'p0', target: 'p2' }, 'p0')).toBe('You ejected Cleo. They are out of the game.')
    expect(newsText(s, { k: 'scan', seq: 1, by: 'p2', target: 'p0' }, 'p0')).toBe("Cleo scanned your loyalty.")
    expect(newsText(s, { k: 'scan', seq: 1, by: 'p2', target: 'p1' }, 'p0')).toBe("Cleo scanned Ben's loyalty.")
    expect(newsText(s, { k: 'pick', seq: 1, by: 'p2', target: 'p0' }, 'p0')).toBe('Cleo picked you as the next Captain.')
  })

  it('explains a player who left', () => {
    expect(newsText(s, { k: 'left', seq: 1, target: 'p1', note: 'captain' }, 'p0')).toBe('Ben left and is out of the game. Their role stays secret. Captaincy passed to the next player.')
    expect(newsText(s, { k: 'left', seq: 1, target: 'p0', note: 'none' }, 'p0')).toMatch(/^The host took you out/)
  })
})
