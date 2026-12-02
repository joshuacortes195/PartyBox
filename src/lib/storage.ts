// small helpers for keeping things in the browser between visits

import { useEffect, useState } from 'react'

// reads json from storage, falls back if it's missing or broken
export function load<T>(key: string, fallback: T, store: Storage = localStorage): T {
  try {
    const raw = store.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

// writes json to storage
export function save(key: string, value: unknown, store: Storage = localStorage) {
  store.setItem(key, JSON.stringify(value))
}

// react state that survives a refresh
export function useStored<T>(key: string, fallback: T, store: Storage = localStorage) {
  const [value, setValue] = useState<T>(() => load(key, fallback, store))
  useEffect(() => save(key, value, store), [key, value, store])
  return [value, setValue] as const
}

// short random id for players, rules and tabs
export const newId = () => crypto.randomUUID().slice(0, 8)

// 6 digit room code
export const newRoomCode = () => String(Math.floor(100000 + Math.random() * 900000))

// shows 482913 as 482 913 so it reads easier across a room
export const prettyCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`
