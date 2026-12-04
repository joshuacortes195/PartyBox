// keeps any game's room in sync, the host's phone owns the real game
// and every other phone just sends moves and draws whatever state comes back

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { openChannel } from '../net/channel'
import type { Channel, Msg } from '../net/channel'
import { canEncrypt, loadKeyPair, seal, sharedKey, unseal } from '../net/crypto'
import type { KeyPair, Sealed } from '../net/crypto'
import { load, newId, save } from '../lib/storage'
import type { GameModule, LobbyPlayer } from './types'

// one player's private part, locked for their phone, or open when their phone can't do crypto
export type SecretBox = { box: Sealed } | { open: unknown }

// what the host sends to every phone
export interface Snapshot {
  gameId: string
  code: string
  // which host tab sent it (changes when the host reloads) and its running count, so phones drop stale ones
  run: string
  rev: number
  lobby: LobbyPlayer[]
  // the public copy of the game, secrets taken out
  game: unknown
  // the last few action ids the host got from each phone, so phones stop resending them
  acks?: Record<string, string[]>
  // the host's public key, so phones can unlock their own secret
  hostKey?: JsonWebKey
  // each player's private part, by player id
  secrets?: Record<string, SecretBox>
}

export interface HostData<S = unknown, C = unknown> {
  code: string
  lobby: LobbyPlayer[]
  game: S | null
  history: S[]
  lastConfig: C | null
  // each phone's public key, by player id
  keys?: Record<string, JsonWebKey>
  // recent action ids per phone, so a resent action only counts once
  acks?: Record<string, string[]>
  // the host's own player id, the host plays too
  hostId?: string
}

const UNDO_DEPTH = 30
const ACK_DEPTH = 20

export const hostKey = (mod: GameModule) => `pb:${mod.short}:host`

// cleans up a name someone typed on their phone
const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player'

// applies one message from a phone to the host's data
export function applyMsg<S, A, C>(mod: GameModule<S, A, C>, h: HostData<S, C>, m: Msg): HostData<S, C> {
  if (m.t === 'hello') {
    // remember the phone's key whenever it says hello, even mid game after a refresh
    let next = h
    if (m.key && JSON.stringify(h.keys?.[m.from]) !== JSON.stringify(m.key)) next = { ...h, keys: { ...h.keys, [m.from]: m.key } }
    // during setup, new phones take a seat and returning ones can rename
    if (next.game) return next
    const name = cleanName(m.name)
    const seated = next.lobby.find((p) => p.id === m.from)
    if (seated) return seated.name === name ? next : { ...next, lobby: next.lobby.map((p) => (p.id === m.from ? { ...p, name } : p)) }
    if (next.lobby.length >= mod.maxPlayers) return next
    return { ...next, lobby: [...next.lobby, { id: m.from, name }] }
  }
  if (m.t === 'act' && h.game) {
    if (!m.action || typeof m.action !== 'object') return h
    // phones resend until they see their id come back, so a repeat is ignored
    const seen = h.acks?.[m.from] ?? []
    if (m.aid && seen.includes(m.aid)) return h
    const acks = m.aid ? { ...h.acks, [m.from]: [...seen, m.aid].slice(-ACK_DEPTH) } : h.acks
    // the game decides whether this player is allowed to make this move
    const next = mod.reduce(h.game, m.action as A, m.from)
    if (next === h.game) return m.aid ? { ...h, acks } : h
    return { ...h, acks, game: next, history: mod.undo === false ? [] : [...h.history, h.game].slice(-UNDO_DEPTH) }
  }
  return h
}

// takes a player out of a saved setup that lists players, leaves any other setup alone
export function dropPlayer<C>(config: C, id: string): C {
  if (!config || typeof config !== 'object' || !('players' in config) || !Array.isArray((config as { players: unknown }).players)) return config
  const players = (config as { players: { id: string }[] }).players
  return { ...config, players: players.filter((p) => p.id !== id) }
}

// whether a saved setup can start a new game: enough players, and whatever else the game checks
export function startable<S, A, C>(mod: GameModule<S, A, C>, config: C | null): boolean {
  if (!config) return false
  const players = (config as { players?: unknown[] }).players
  if (Array.isArray(players) && players.length < mod.minPlayers) return false
  return mod.canStart ? mod.canStart(config) : true
}

// splits a game into the public copy and everyone's secrets
export function split<S>(mod: GameModule<S>, game: S) {
  return mod.hide ? mod.hide(game) : { pub: game, secrets: {} as Record<string, unknown> }
}

// what one player should see, used for the host's own screen
export function viewFor<S>(mod: GameModule<S>, game: S, me: string): S {
  const { pub, secrets } = split(mod, game)
  return me in secrets && mod.reveal ? mod.reveal(pub, secrets[me], me) : pub
}

// builds what goes over the room, locking each secret for its owner's phone when we can
async function buildSnapshot(mod: GameModule, h: HostData, run: string, rev: number, hostPair: KeyPair | null, keyCache: Map<string, CryptoKey>): Promise<Snapshot> {
  const base: Snapshot = { gameId: mod.id, code: h.code, run, rev, lobby: h.lobby, acks: h.acks, hostKey: hostPair?.pub, game: null }
  if (!h.game) return base
  const { pub, secrets } = split(mod, h.game)
  const boxes: Record<string, SecretBox> = {}
  for (const [pid, value] of Object.entries(secrets)) {
    // the host's own secrets never leave the host's phone
    if (pid === h.hostId) continue
    const phoneKey = h.keys?.[pid]
    // ponytail: a phone with no key (plain http wifi address) gets its secret in the open, everyone is on https once deployed
    if (!hostPair || !phoneKey) {
      boxes[pid] = { open: value }
      continue
    }
    try {
      const id = JSON.stringify(phoneKey)
      let key = keyCache.get(id)
      if (!key) {
        key = await sharedKey(hostPair, phoneKey)
        keyCache.set(id, key)
      }
      boxes[pid] = { box: await seal(key, value) }
    } catch {
      boxes[pid] = { open: value }
    }
  }
  return { ...base, game: pub, secrets: boxes }
}

// the host's side of the room, the host also sits at the table as a player
export function useHostRoom<S, A, C>(mod: GameModule<S, A, C>, code: string, hostId: string) {
  const key = hostKey(mod)
  const [data, setData] = useState<HostData<S, C>>(() => {
    // pick up a game that was running in this browser if the code matches
    const saved = load<HostData<S, C> | null>(key, null)
    return saved && saved.code === code ? saved : { code, lobby: [], game: null, history: [], lastConfig: null }
  })
  const chan = useRef<Channel | null>(null)
  const pair = useRef<Promise<KeyPair | null>>(loadKeyPair('pb:hostkey', localStorage))
  const keyCache = useRef(new Map<string, CryptoKey>())
  const rev = useRef(0)
  const [run] = useState(newId)
  const [tick, setTick] = useState(0)
  const m = mod

  // open the room once, phones talk to us through it
  useEffect(() => {
    const ch = openChannel(code, (msg) => {
      if (msg.t === 'hello' || msg.t === 'act') setData((h) => applyMsg(m, h, msg))
      // a phone that says hello always gets the latest state back, even if nothing changed
      if (msg.t === 'hello') setTick((t) => t + 1)
    })
    chan.current = ch
    return () => ch.close()
  }, [code, m])

  // every change is saved and sent to the phones
  useEffect(() => {
    save(key, data)
  }, [key, data])
  useEffect(() => {
    const myRev = ++rev.current
    let live = true
    pair.current.then((hp) => buildSnapshot(m as GameModule, data as HostData, run, myRev, hp, keyCache.current)).then((snapshot) => {
      if (live) chan.current?.send({ t: 'state', snapshot })
    })
    return () => {
      live = false
    }
  }, [data, tick, run, m])

  // resend every few seconds in case a phone missed a message
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 4000)
    return () => clearInterval(id)
  }, [])

  const start = useCallback((config: C) => {
    setData((h) => ({ ...h, game: m.create(config, Date.now() >>> 0), history: [], lastConfig: config }))
  }, [m])

  // same players and settings, fresh shuffle
  const playAgain = useCallback(() => {
    setData((h) => {
      if (!h.lastConfig) return h
      // too few players left after removals, so back to setup instead of a game that can't start
      if (!startable(m, h.lastConfig)) return { ...h, game: null, history: [] }
      return { ...h, game: m.create(h.lastConfig, Date.now() >>> 0), history: [] }
    })
  }, [m])

  // back to the setup screen, phones stay seated
  const toSetup = useCallback(() => setData((h) => ({ ...h, game: null, history: [] })), [])

  const undo = useCallback(() => {
    setData((h) => (h.history.length ? { ...h, game: h.history[h.history.length - 1], history: h.history.slice(0, -1) } : h))
  }, [])

  // table controls for a player who left or whose phone died
  const hostMove = useCallback((fn: (g: S) => S) => {
    setData((h) => {
      if (!h.game) return h
      const next = fn(h.game)
      return next === h.game ? h : { ...h, game: next, history: m.undo === false ? [] : [...h.history, h.game].slice(-UNDO_DEPTH) }
    })
  }, [m])
  const skip = useCallback(() => m.hostSkip && hostMove(m.hostSkip), [hostMove, m])
  const remove = useCallback((id: string) => {
    if (!m.hostRemove) return
    hostMove((g) => m.hostRemove!(g, id))
    // a removed player also leaves the lobby and the saved setup, so play again doesn't deal their dead phone back in
    setData((h) => ({ ...h, lobby: h.lobby.filter((p) => p.id !== id), lastConfig: dropPlayer(h.lastConfig, id) }))
  }, [hostMove, m])

  // the host takes a seat like everyone else
  const join = useCallback((name: string) => setData((h) => ({ ...applyMsg(m, h, { t: 'hello', from: hostId, name }), hostId })), [hostId, m])
  // the host's own moves skip the network and go straight into the game
  const act = useCallback((action: A) => setData((h) => applyMsg(m, h, { t: 'act', from: hostId, action })), [hostId, m])

  const kick = useCallback((id: string) => setData((h) => ({ ...h, lobby: h.lobby.filter((p) => p.id !== id) })), [])

  // the host only sees their own secrets on screen, same as everyone else
  const view = useMemo(() => (data.game ? viewFor(m as GameModule<S>, data.game, hostId) : null), [data.game, hostId, m])

  return { ...data, view, canUndo: data.history.length > 0, canPlayAgain: startable(m, data.lastConfig), start, playAgain, toSetup, undo, kick, skip, remove, join, act }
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

// a snapshot as the phone keeps it, with this phone's own secret unlocked
export interface PhoneSnap extends Snapshot { mine?: unknown; hasMine: boolean }

// the phone's side of the room, it doesn't know which game it's in until the first snapshot lands
export function usePhoneRoom(code: string, name: string | null) {
  const me = myPlayerId()
  const [snap, setSnap] = useState<PhoneSnap | null>(null)
  const chan = useRef<Channel | null>(null)
  const gotState = useRef(false)
  const last = useRef({ run: '', rev: -1 })
  const pair = useRef<Promise<KeyPair | null> | null>(null)
  // actions sent but not confirmed by the host yet, resent until they are
  const pending = useRef(new Map<string, { action: unknown; at: number }>())
  // when we last heard from the host, the host re-sends every 4 seconds so 10 quiet seconds means it's gone
  const lastHeard = useRef(0)
  // when we last re-sent hello for a seat, so it's not every snapshot
  const lastHello = useRef(0)
  const [lost, setLost] = useState(false)

  useEffect(() => {
    if (!name) return
    gotState.current = false
    // a key pair per tab, made once
    pair.current ??= canEncrypt() ? loadKeyPair('pb:phonekey', sessionStorage) : Promise.resolve(null)
    const hello = () => void pair.current!.then((kp) => chan.current?.send({ t: 'hello', from: me, name, key: kp?.pub }))

    // unlocks this phone's secret when there is one
    const stale = (s: Snapshot) => s.run === last.current.run && s.rev < last.current.rev
    const receive = async (s: Snapshot) => {
      if (stale(s)) return
      const box = s.secrets?.[me]
      let mine: unknown
      let hasMine = false
      if (box && 'open' in box) {
        mine = box.open
        hasMine = true
      } else if (box && s.hostKey) {
        try {
          const kp = await pair.current!
          if (kp) {
            mine = await unseal(await sharedKey(kp, s.hostKey), box.box)
            hasMine = true
          }
        } catch {
          // key changed (new host tab or new phone key), say hello again so the host gets the right one
          hello()
        }
      }
      // a newer state may have landed while we were unlocking
      if (stale(s)) return
      last.current = { run: s.run, rev: s.rev }
      // anything the host has confirmed stops being resent
      for (const aid of s.acks?.[me] ?? []) pending.current.delete(aid)
      setSnap({ ...s, mine, hasMine })
      // back in setup without a seat (joined mid game), say hello again so the host can seat us
      if (!s.game && !s.lobby.some((p) => p.id === me) && Date.now() - lastHello.current > 3000) {
        lastHello.current = Date.now()
        hello()
      }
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

  // sends a move to the host, it keeps going out until the host confirms it
  const act = useCallback((action: unknown) => {
    const aid = newId()
    pending.current.set(aid, { action, at: Date.now() })
    chan.current?.send({ t: 'act', from: me, action, aid })
  }, [me])

  return { me, snap, act, lost }
}
