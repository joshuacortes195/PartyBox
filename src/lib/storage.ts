// small helpers for keeping things in the browser between visits

import { useEffect, useState } from 'react'

// fired whenever a saved value changes, cloud sync listens for it
export const STORE_EVENT = 'pb:store'

// reads json from storage, falls back if it's missing or broken
export function load<T>(key: string, fallback: T, store: Storage = localStorage): T {
  try {
    const raw = store.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

// writes json to storage, only tells everyone when it really changed (stops sync loops)
export function save(key: string, value: unknown, store: Storage = localStorage) {
  const raw = JSON.stringify(value)
  if (store.getItem(key) === raw) return
  store.setItem(key, raw)
  if (store === localStorage) window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: key }))
}

// react state that survives a refresh, and picks up changes made elsewhere (like a cloud sync)
export function useStored<T>(key: string, fallback: T, store: Storage = localStorage) {
  const [value, setValue] = useState<T>(() => load(key, fallback, store))
  useEffect(() => save(key, value, store), [key, value, store])
  useEffect(() => {
    const onChange = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== key) return
      const raw = store.getItem(key)
      setValue((cur) => (raw && raw !== JSON.stringify(cur) ? (JSON.parse(raw) as T) : cur))
    }
    window.addEventListener(STORE_EVENT, onChange)
    return () => window.removeEventListener(STORE_EVENT, onChange)
  }, [key, store])
  return [value, setValue] as const
}

// short random id for players, rules and tabs
// getRandomValues works on plain http too, unlike randomUUID, so phones on a wifi address don't crash
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('')

// 6 digit room code
export const newRoomCode = () => String(Math.floor(100000 + Math.random() * 900000))

// shows 482913 as 482 913 so it reads easier across a room
export const prettyCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`
