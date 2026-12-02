// keeps a master master room in sync, the center screen owns the real game
// and every phone just sends actions and draws whatever state comes back

import { useCallback, useEffect, useRef, useState } from 'react'
import { openChannel } from '../../net/channel'
import type { Channel, Msg } from '../../net/channel'
import { load, newId, save } from '../../lib/storage'
import { createGame, reduce } from './engine'
import type { Action, GameConfig, GameState } from './engine'

export interface LobbyPlayer { id: string; name: string }

// what the center screen sends to every phone
export interface Snapshot { gameId: 'master-master'; code: string; lobby: LobbyPlayer[]; game: GameState | null }

interface HostData { code: string; lobby: LobbyPlayer[]; game: GameState | null; history: GameState[]; lastConfig: Omit<GameConfig, 'seed'> | null }

const HOST_KEY = 'pb:mm:host'
const MAX_PLAYERS = 12
const UNDO_DEPTH = 30

// cleans up a name someone typed on their phone
const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player'

// applies one message from a phone to the host's data
function applyMsg(h: HostData, m: Msg): HostData {
  if (m.t === 'hello') {
    // during setup, new phones take a seat and returning ones can rename
    if (h.game) return h
    const name = cleanName(m.name)
    const seated = h.lobby.find((p) => p.id === m.from)
    if (seated) return { ...h, lobby: h.lobby.map((p) => (p.id === m.from ? { ...p, name } : p)) }
    if (h.lobby.length >= MAX_PLAYERS) return h
    return { ...h, lobby: [...h.lobby, { id: m.from, name }] }
  }
  if (m.t === 'act' && h.game) {
    const action = m.action as Action
    // a phone can only act as itself
    if (!action || typeof action !== 'object' || action.playerId !== m.from) return h
    const next = reduce(h.game, action)
    if (next === h.game) return h
    return { ...h, game: next, history: [...h.history, h.game].slice(-UNDO_DEPTH) }
  }
  return h
}

// the center screen's side of the room
export function useHostRoom(code: string) {
  const [data, setData] = useState<HostData>(() => {
    // pick up a game that was running in this browser if the code matches
    const saved = load<HostData | null>(HOST_KEY, null)
    return saved && saved.code === code ? saved : { code, lobby: [], game: null, history: [], lastConfig: null }
  })
  const chan = useRef<Channel | null>(null)

  // open the room once, phones talk to us through it
  useEffect(() => {
    const ch = openChannel(code, (m) => {
      if (m.t === 'hello' || m.t === 'act') setData((h) => applyMsg(h, m))
      // a phone that says hello always gets the latest state back, even if nothing changed
      if (m.t === 'hello') queueMicrotask(() => setData((h) => ({ ...h })))
    })
    chan.current = ch
    return () => ch.close()
  }, [code])

  // every change is saved and sent to the phones
  useEffect(() => {
    save(HOST_KEY, data)
    const snapshot: Snapshot = { gameId: 'master-master', code: data.code, lobby: data.lobby, game: data.game }
    chan.current?.send({ t: 'state', snapshot })
  }, [data])

  // resend every few seconds in case a phone missed a message
  useEffect(() => {
    const id = setInterval(() => setData((h) => ({ ...h })), 4000)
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

  const kick = useCallback((id: string) => setData((h) => ({ ...h, lobby: h.lobby.filter((p) => p.id !== id) })), [])

  return { ...data, canUndo: data.history.length > 0, start, playAgain, toSetup, undo, kick }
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

  useEffect(() => {
    if (!name) return
    gotState.current = false
    const hello = () => chan.current?.send({ t: 'hello', from: me, name })
    const ch = openChannel(
      code,
      (m) => {
        if (m.t === 'state') {
          gotState.current = true
          setSnap(m.snapshot as Snapshot)
        }
      },
      hello,
    )
    chan.current = ch
    // keep saying hello until the center screen answers
    const id = setInterval(() => {
      if (!gotState.current) hello()
    }, 2500)
    return () => {
      clearInterval(id)
      ch.close()
    }
  }, [code, name, me])

  const act = useCallback((action: Action) => chan.current?.send({ t: 'act', from: me, action }), [me])

  return { me, snap, act }
}
