// keeps the screen awake during a game and handles full screen on the tv

import { useEffect, useState } from 'react'

// stops the tv or phone from dimming and locking while a game is going
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const grab = () => {
      navigator.wakeLock.request('screen').then((l) => {
        if (gone) void l.release()
        else lock = l
      }).catch(() => {})
    }
    grab()
    // the lock drops when the tab is hidden, so grab it again when it comes back
    const onVisible = () => document.visibilityState === 'visible' && grab()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [active])
}

// whether the page is full screen, plus a toggle for the button
export function useFullscreen() {
  const [on, setOn] = useState(() => !!document.fullscreenElement)
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const supported = !!document.documentElement.requestFullscreen
  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
  return { on, supported, toggle }
}
