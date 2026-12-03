// tests for the room: who can act, what everyone gets to see, and the card lock

import { describe, expect, it } from 'vitest'
import { seal, sharedKey, unseal } from '../../net/crypto'
import type { KeyPair } from '../../net/crypto'
import { createGame } from './engine'
import { applyMsg as apply } from '../../platform/room'
import type { HostData } from '../../platform/room'
import type { Msg } from '../../net/channel'
import type { GameConfig, GameState } from './engine'
import { masterMaster, publicGame } from './module'

type MMHost = HostData<GameState, Omit<GameConfig, 'seed'>>
const applyMsg = (h: MMHost, m: Msg) => apply(masterMaster, h, m)

// a host sitting in setup with nobody joined yet
const empty = (): MMHost => ({ code: '123456', lobby: [], game: null, history: [], lastConfig: null })

// a host with a game going between three players
const playing = (): MMHost => {
  const lobby = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]
  return { ...empty(), lobby, game: createGame({ players: lobby, mode: 'elimination', limit: 7, firstPlayerId: 'a', seed: 7 }) }
}

// makes a key pair the same way a phone or host would
async function pair(): Promise<KeyPair> {
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey'])
  return { priv: kp.privateKey, pub: await crypto.subtle.exportKey('jwk', kp.publicKey) }
}

describe('lobby', () => {
  it('seats new phones, renames returning ones and cleans names', () => {
    let h = applyMsg(empty(), { t: 'hello', from: 'a', name: '  Riley   Q  ' })
    expect(h.lobby).toEqual([{ id: 'a', name: 'Riley Q' }])
    h = applyMsg(h, { t: 'hello', from: 'a', name: 'Riles' })
    expect(h.lobby).toEqual([{ id: 'a', name: 'Riles' }])
    h = applyMsg(h, { t: 'hello', from: 'b', name: 'x'.repeat(40) })
    expect(h.lobby[1].name).toHaveLength(16)
  })

  it('stops at 12 seats', () => {
    let h = empty()
    for (let i = 0; i < 15; i++) h = applyMsg(h, { t: 'hello', from: `p${i}`, name: `P${i}` })
    expect(h.lobby).toHaveLength(12)
  })

  it('new phones cannot sit down mid game but still hand over their key', () => {
    const key = { kty: 'EC', x: '1', y: '2' } as JsonWebKey
    const h = applyMsg(playing(), { t: 'hello', from: 'late', name: 'Late', key })
    expect(h.lobby.map((p) => p.id)).not.toContain('late')
    expect(h.keys?.late).toEqual(key)
  })
})

describe('actions', () => {
  it('a phone can only act as itself', () => {
    const h = playing()
    expect(applyMsg(h, { t: 'act', from: 'b', action: { type: 'draw', playerId: 'a' } })).toBe(h)
    expect(applyMsg(h, { t: 'act', from: 'a', action: null })).toBe(h)
    const next = applyMsg(h, { t: 'act', from: 'a', action: { type: 'draw', playerId: 'a' } })
    expect(next.game?.drawn?.playerId).toBe('a')
    expect(next.history).toHaveLength(1)
  })

  it('a resent action with the same id only counts once', () => {
    let h = playing()
    const penalty = { t: 'act' as const, from: 'b', action: { type: 'penalty', playerId: 'b' }, aid: 'x1' }
    h = applyMsg(h, penalty)
    h = applyMsg(h, penalty)
    h = applyMsg(h, penalty)
    expect(h.game!.penaltyPile).toHaveLength(20)
    expect(h.history).toHaveLength(1)
    expect(h.acks?.b).toEqual(['x1'])
    // a new id is a new penalty
    h = applyMsg(h, { ...penalty, aid: 'x2' })
    expect(h.game!.penaltyPile).toHaveLength(19)
  })

  it('moves that do nothing are not added to undo', () => {
    const h = playing()
    expect(applyMsg(h, { t: 'act', from: 'b', action: { type: 'draw', playerId: 'b' } })).toBe(h)
  })
})

describe('private cards', () => {
  it('everyone gets the game with the drawn card hidden', () => {
    const h = applyMsg(playing(), { t: 'act', from: 'a', action: { type: 'draw', playerId: 'a' } })
    const pub = publicGame(h.game!)
    expect(pub.drawn?.card.key).toBe('hidden')
    expect(pub.drawn?.playerId).toBe('a')
    expect(JSON.stringify(pub)).not.toContain(h.game!.drawn!.card.id)
  })

  it('only the drawer can unlock the card', async () => {
    const [host, drawer, other] = await Promise.all([pair(), pair(), pair()])
    const card = { id: 'sky-high-1', key: 'sky-high' }
    const box = await seal(await sharedKey(host, drawer.pub), card)
    await expect(unseal(await sharedKey(drawer, host.pub), box)).resolves.toEqual(card)
    await expect(unseal(await sharedKey(other, host.pub), box)).rejects.toThrow()
  })
})
