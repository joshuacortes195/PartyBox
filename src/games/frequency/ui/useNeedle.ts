// the shared needle on a guesser's phone

import { useCallback, useEffect, useRef, useState } from 'react'

// keeps a dragged needle smooth on this phone while sending at most about 10 moves a second, plus the final spot
export function useNeedle(server: number, send: (angle: number) => void) {
  const [local, setLocal] = useState<number | null>(null)
  const lastSent = useRef(0)
  const latest = useRef(server)
  const trailing = useRef<number | undefined>(undefined)
  const idle = useRef<number | undefined>(undefined)

  // clears the timers when the screen goes away
  useEffect(() => () => {
    clearTimeout(trailing.current)
    clearTimeout(idle.current)
  }, [])

  const drag = useCallback((angle: number, final: boolean) => {
    latest.current = angle
    setLocal(angle)
    clearTimeout(idle.current)
    const now = Date.now()
    if (final || now - lastSent.current >= 100) {
      clearTimeout(trailing.current)
      trailing.current = undefined
      lastSent.current = now
      send(angle)
    } else if (trailing.current === undefined) {
      // the last spot in a burst still goes out
      trailing.current = window.setTimeout(() => {
        trailing.current = undefined
        lastSent.current = Date.now()
        send(latest.current)
      }, 100 - (now - lastSent.current))
    }
    // after a quiet moment, hand the needle back to the shared one so teammates' moves show again
    idle.current = window.setTimeout(() => setLocal(null), 700)
  }, [send])

  return { angle: local ?? server, drag }
}
