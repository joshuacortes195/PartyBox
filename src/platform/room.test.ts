// tests for the shared room: secrets per player, the host's own view, and moves checked by the game

import { describe, expect, it } from 'vitest'
import { applyMsg, dropPlayer, split, startable, viewFor } from './room'
import type { HostData } from './room'
import type { GameModule } from './types'

// a tiny made up game where everyone holds a secret number and can bump a shared counter
interface S { count: number; hands: Record<string, number | null> }
type A = { type: 'bump' }
const toy: GameModule<S, A, { ids: string[] }> = {
  id: 'toy',
  short: 'toy',
  minPlayers: 1,
  maxPlayers: 3,
  create: ({ ids }) => ({ count: 0, hands: Object.fromEntries(ids.map((id, i) => [id, i + 10])) }),
  // only seated players can bump
  reduce: (s, a, from) => (a.type === 'bump' && from in s.hands ? { ...s, count: s.count + 1 } : s),
  hide: (s) => ({ pub: { ...s, hands: Object.fromEntries(Object.keys(s.hands).map((id) => [id, null])) }, secrets: s.hands }),
  reveal: (pub, mine, me) => ({ ...pub, hands: { ...pub.hands, [me]: mine as number } }),
}

const host = (): HostData<S, { ids: string[] }> => ({ code: '1', lobby: [], game: toy.create({ ids: ['a', 'b'] }, 1), history: [], lastConfig: null })

describe('shared room', () => {
  it('stops seating at the game max', () => {
    let h: HostData<S, { ids: string[] }> = { ...host(), game: null }
    for (const id of ['a', 'b', 'c', 'd']) h = applyMsg(toy, h, { t: 'hello', from: id, name: id })
    expect(h.lobby).toHaveLength(3)
  })

  it('lets the game decide who can move', () => {
    const h = host()
    expect(applyMsg(toy, h, { t: 'act', from: 'stranger', action: { type: 'bump' } })).toBe(h)
    expect(applyMsg(toy, h, { t: 'act', from: 'a', action: { type: 'bump' } }).game!.count).toBe(1)
  })

  it('takes every secret out of the public copy', () => {
    const { pub, secrets } = split(toy, host().game!)
    expect(pub.hands).toEqual({ a: null, b: null })
    expect(secrets).toEqual({ a: 10, b: 11 })
  })

  it('each player only sees their own secret', () => {
    const g = host().game!
    expect(viewFor(toy, g, 'a').hands).toEqual({ a: 10, b: null })
    expect(viewFor(toy, g, 'b').hands).toEqual({ a: null, b: 11 })
    expect(viewFor(toy, g, 'nobody').hands).toEqual({ a: null, b: null })
  })

  it('a game with undo off keeps no history', () => {
    const h = applyMsg({ ...toy, undo: false }, host(), { t: 'act', from: 'a', action: { type: 'bump' } })
    expect(h.history).toHaveLength(0)
  })

  it('drops a removed player from a saved setup so play again leaves them out', () => {
    expect(dropPlayer({ players: [{ id: 'a' }, { id: 'b' }], goal: 5 }, 'a')).toEqual({ players: [{ id: 'b' }], goal: 5 })
    expect(dropPlayer(null, 'a')).toBe(null)
    expect(dropPlayer({ ids: ['a'] }, 'a')).toEqual({ ids: ['a'] })
  })

  it('only lets a saved setup start again with enough players and whatever the game checks', () => {
    const game = { ...toy, minPlayers: 2, canStart: (c: { ids: string[]; ok?: boolean }) => c.ok !== false }
    expect(startable(game, null)).toBe(false)
    expect(startable(game, { ids: [], players: [{ id: 'a' }] } as never)).toBe(false)
    expect(startable(game, { ids: [], players: [{ id: 'a' }, { id: 'b' }] } as never)).toBe(true)
    expect(startable(game, { ids: [], ok: false })).toBe(false)
  })
})
