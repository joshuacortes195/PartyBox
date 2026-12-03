// loads a game's code only when someone opens that game

import { useEffect, useState } from 'react'
import { GAMES } from '../games/registry'
import type { GameBundle } from './types'

const cache = new Map<string, Promise<GameBundle>>()

// starts loading a game once and shares the result
export function loadBundle(id: string): Promise<GameBundle> | null {
  const entry = GAMES.find((g) => g.id === id)
  if (!entry) return null
  let p = cache.get(id)
  if (!p) {
    p = entry.load().then((m) => m.default)
    cache.set(id, p)
  }
  return p
}

// react side: the bundle once it's loaded, null while loading, 'missing' for an unknown game
export function useBundle(id: string | undefined): GameBundle | null | 'missing' {
  const [state, setState] = useState<{ id?: string; bundle: GameBundle | null | 'missing' }>({ bundle: null })
  // an id that is not in the registry
  const known = !id || GAMES.some((g) => g.id === id)
  useEffect(() => {
    const p = id ? loadBundle(id) : null
    if (!p) return
    let live = true
    void p.then((b) => live && setState({ id, bundle: b }))
    return () => {
      live = false
    }
  }, [id])
  if (!known) return 'missing'
  return state.id === id ? state.bundle : null
}
