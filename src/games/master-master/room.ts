// keeps a master master room in sync, the host's phone owns the real game
// and every other phone just sends actions and draws whatever state comes back

import { useCallback, useEffect, useRef, useState } from 'react'
import { openChannel } from '../../net/channel'
import type { Channel, Msg } from '../../net/channel'
import { canEncrypt, loadKeyPair, seal, sharedKey, unseal } from '../../net/crypto'
import type { KeyPair, Sealed } from '../../net/crypto'
import { load, newId, save } from '../../lib/storage'
import { createGame, hostRemove, hostSkip, reduce } from './engine'
import type { Action, GameConfig, GameState, MainCard } from './engine'

export interface LobbyPlayer { id: string; name: string }

// what the host sends to every phone
export interface Snapshot {
  gameId: 'master-master'
  code: string
  // which host tab sent it (changes when the host reloads) and its running count, so phones drop stale ones
  run: string
  rev: number
  lobby: LobbyPlayer[]
  game: GameState | null
  // the last few action ids the host got from each phone, so phones stop resending them
  acks?: Record<string, string[]>
  // the host's public key, so phones can unlock their own card
  hostKey?: JsonWebKey
  // the drawn card, locked so only the drawer's phone can read it
  secret?: { playerId: string; box: Sealed }
}

export interface HostData {
  code: string
  lobby: LobbyPlayer[]
  game: GameState | null
  history: GameState[]
  lastConfig: Omit<GameConfig, 'seed'> | null
  // each phone's public key, by player id
  keys?: Record<string, JsonWebKey>
  // recent action ids per phone, so a resent action only counts once
  acks?: Record<string, string[]>
  // the host's own player id, the host plays too
  hostId?: string
}

const HOST_KEY = 'pb:mm:host'
const MAX_PLAYERS = 12
const UNDO_DEPTH = 30
const ACK_DEPTH = 20

// stands in for the real card in the copy everyone gets
const HIDDEN = 'hidden'
export const isHidden = (c: MainCard) => c.key === HIDDEN

// cleans up a name someone typed on their phone
const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player'

// applies one message from a phone to the host's data
export function applyMsg(h: HostData, m: Msg): HostData {
  if (m.t === 'hello') {
    // remember the phone's key whenever it says hello, even mid game after a refresh
    let next = h
    if (m.key && JSON.stringify(h.keys?.[m.from]) !== JSON.stringify(m.key)) next = { ...h, keys: { ...h.keys, [m.from]: m.key } }
    // during setup, new phones take a seat and returning ones can rename
    if (next.game) return next
    const name = cleanName(m.name)
    const seated = next.lobby.find((p) => p.id === m.from)
    if (seated) return seated.name === name ? next : { ...next, lobby: next.lobby.map((p) => (p.id === m.from ? { ...p, name } : p)) }
    if (next.lobby.length >= MAX_PLAYERS) return next
    return { ...next, lobby: [...next.lobby, { id: m.from, name }] }
  }
  if (m.t === 'act' && h.game) {
    const action = m.action as Action
    // a phone can only act as itself
    if (!action || typeof action !== 'object' || action.playerId !== m.from) return h
    // phones resend until they see their id come back, so a repeat is ignored
    const seen = h.acks?.[m.from] ?? []
    if (m.aid && seen.includes(m.aid)) return h
    const acks = m.aid ? { ...h.acks, [m.from]: [...seen, m.aid].slice(-ACK_DEPTH) } : h.acks
    const next = reduce(h.game, action)
    if (next === h.game) return m.aid ? { ...h, acks } : h
    return { ...h, acks, game: next, history: [...h.history, h.game].slice(-UNDO_DEPTH) }
  }
  return h
}

// the copy of the game everyone receives, with the drawn card swapped for a placeholder
export function publicGame(game: GameState): GameState {
  if (!game.drawn) return game
  return { ...game, drawn: { ...game.drawn, card: { id: `${HIDDEN}-${game.seq}`, key: HIDDEN } } }
}

// builds what goes over the room, locking the drawn card for the drawer when we can
async function buildSnapshot(h: HostData, run: string, rev: number, hostPair: KeyPair | null): Promise<Snapshot> {
  const base = { gameId: 'master-master' as const, code: h.code, run, rev, lobby: h.lobby, acks: h.acks, hostKey: hostPair?.pub }
  const drawn = h.game?.drawn
  // the host's own card never leaves the host's phone
  if (h.game && drawn && drawn.playerId === h.hostId) return { ...base, game: publicGame(h.game) }
  const phoneKey = drawn ? h.keys?.[drawn.playerId] : undefined
  // ponytail: a phone with no key (plain http wifi address) gets its card in the open, everyone is on https once deployed
  if (!h.game || !drawn || !hostPair || !phoneKey) return { ...base, game: h.game }
  try {
    const box = await seal(await sharedKey(hostPair, phoneKey), drawn.card)
    return { ...base, game: publicGame(h.game), secret: { playerId: drawn.playerId, box } }
  } catch {
    return { ...base, game: h.game }
  }
}

// the host's side of the room, the host also sits at the table as a player
export function useHostRoom(code: string, hostId: string) {
  const [data, setData] = useState<HostData>(() => {
    // pick up a game that was running in this browser if the code matches
    const saved = load<HostData | null>(HOST_KEY, null)
    return saved && saved.code === code ? saved : { code, lobby: [], game: null, history: [], lastConfig: null }
  })
  const chan = useRef<Channel | null>(null)
  const pair = useRef<Promise<KeyPair | null>>(loadKeyPair('pb:mm:hostkey', localStorage))
  const rev = useRef(0)
  const [run] = useState(newId)
  const [tick, setTick] = useState(0)

  // open the room once, phones talk to us through it
  useEffect(() => {
    const ch = openChannel(code, (m) => {
      if (m.t === 'hello' || m.t === 'act') setData((h) => applyMsg(h, m))
      // a phone that says hello always gets the latest state back, even if nothing changed
      if (m.t === 'hello') setTick((t) => t + 1)
    })
    chan.current = ch
    return () => ch.close()
  }, [code])

  // every change is saved and sent to the phones
  useEffect(() => {
    save(HOST_KEY, data)
  }, [data])
  useEffect(() => {
    const myRev = ++rev.current
    let live = true
    pair.current.then((hp) => buildSnapshot(data, run, myRev, hp)).then((snapshot) => {
      if (live) chan.current?.send({ t: 'state', snapshot })
    })
    return () => {
      live = false
    }
  }, [data, tick, run])

  // resend every few seconds in case a phone missed a message
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 4000)
    return () => clearInterval(id)
  }, [])

  const start = useCallback((config: Omit<GameConfig, 'seed'>) => {
    setData((h) => ({ ...h, game: createGame({ ...config, seed: Date.now() >>> 0 }), history: [], lastConfig: config }))
  }, [])

  // same players and settings, fresh shuffle
  const playAgain = useCallback(() => {
    setData((h) => (h.lastConfig ? { ...h, game: createGame({ ...h.lastConfig, seed: Date.now() >>> 0 }), history: [] } : h))
  }, [])

  // back to the setup screen, phones stay seated
  const toSetup = useCallback(() => setData((h) => ({ ...h, game: null, history: [] })), [])

  const undo = useCallback(() => {
    setData((h) => (h.history.length ? { ...h, game: h.history[h.history.length - 1], history: h.history.slice(0, -1) } : h))
  }, [])

  // table controls for a player who left or whose phone died
  const hostMove = useCallback((fn: (g: GameState) => GameState) => {
    setData((h) => {
      if (!h.game) return h
      const next = fn(h.game)
      return next === h.game ? h : { ...h, game: next, history: [...h.history, h.game].slice(-UNDO_DEPTH) }
    })
  }, [])
  const skip = useCallback(() => hostMove(hostSkip), [hostMove])
  const remove = useCallback((id: string) => hostMove((g) => hostRemove(g, id)), [hostMove])

  // the host takes a seat like everyone else
  const join = useCallback((name: string) => setData((h) => ({ ...applyMsg(h, { t: 'hello', from: hostId, name }), hostId })), [hostId])
  // the host's own moves skip the network and go straight into the game
  const act = useCallback((action: Action) => setData((h) => applyMsg(h, { t: 'act', from: hostId, action })), [hostId])

  const kick = useCallback((id: string) => setData((h) => ({ ...h, lobby: h.lobby.filter((p) => p.id !== id) })), [])

  return { ...data, canUndo: data.history.length > 0, start, playAgain, toSetup, undo, kick, skip, remove, join, act }
}

// this tab's player id, kept per tab so several tabs on one computer can each be a player
export function myPlayerId(): string {
  let id = sessionStorage.getItem('pb:me')
  if (!id) {
    id = newId()
    sessionStorage.setItem('pb:me', id)
  }
  return id
}

// the phone's side of the room
export function usePhoneRoom(code: string, name: string | null) {
  const me = myPlayerId()
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const chan = useRef<Channel | null>(null)
  const gotState = useRef(false)
  const last = useRef({ run: '', rev: -1 })
  const pair = useRef<Promise<KeyPair | null> | null>(null)
  // actions sent but not confirmed by the table yet, resent until they are
  const pending = useRef(new Map<string, { action: Action; at: number }>())
  // when we last heard from the table, the host re-sends every 4 seconds so 10 quiet seconds means it's gone
  const lastHeard = useRef(0)
  const [lost, setLost] = useState(false)

  useEffect(() => {
    if (!name) return
    gotState.current = false
    // a key pair per tab, made once
    pair.current ??= canEncrypt() ? loadKeyPair('pb:mm:phonekey', sessionStorage) : Promise.resolve(null)
    const hello = () => void pair.current!.then((kp) => chan.current?.send({ t: 'hello', from: me, name, key: kp?.pub }))

    // unlocks this phone's card when it's the one that drew
    const stale = (s: Snapshot) => s.run === last.current.run && s.rev < last.current.rev
    const receive = async (s: Snapshot) => {
      if (stale(s)) return
      let game = s.game
      if (game && s.secret?.playerId === me && s.hostKey && game.drawn) {
        try {
          const kp = await pair.current!
          if (kp) {
            const card = await unseal<MainCard>(await sharedKey(kp, s.hostKey), s.secret.box)
            game = { ...game, drawn: { ...game.drawn, card } }
          }
        } catch {
          // key changed (new host tab or new phone key), say hello again so the host gets the right one
          hello()
        }
      }
      // a newer state may have landed while we were unlocking
      if (stale(s)) return
      last.current = { run: s.run, rev: s.rev }
      // anything the table has confirmed stops being resent
      for (const aid of s.acks?.[me] ?? []) pending.current.delete(aid)
      setSnap({ ...s, game })
    }

    const ch = openChannel(
      code,
      (m) => {
        if (m.t === 'state') {
          gotState.current = true
          lastHeard.current = Date.now()
          setLost(false)
          void receive(m.snapshot as Snapshot)
        }
      },
      hello,
    )
    chan.current = ch
    // keep saying hello until the host answers
    const id = setInterval(() => {
      if (!gotState.current) hello()
      if (gotState.current && Date.now() - lastHeard.current > 10000) {
        setLost(true)
        hello()
      }
    }, 2500)
    // resend unconfirmed actions every second and a half, giving up after 20 seconds
    const retry = setInterval(() => {
      const now = Date.now()
      for (const [aid, p] of pending.current) {
        if (now - p.at > 20000) pending.current.delete(aid)
        else chan.current?.send({ t: 'act', from: me, action: p.action, aid })
      }
    }, 1500)
    return () => {
      clearInterval(id)
      clearInterval(retry)
      ch.close()
    }
  }, [code, name, me])

  const act = useCallback((action: Action) => {
    const aid = newId()
    pending.current.set(aid, { action, at: Date.now() })
    chan.current?.send({ t: 'act', from: me, action, aid })
  }, [me])

  return { me, snap, act, lost }
}
