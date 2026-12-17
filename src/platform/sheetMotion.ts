// shared motion for the game menu sheets: pops out of the button that opened it, and hands focus back to that button on close

import { useCallback, useEffect, useRef, useState } from 'react'
import { useOriginFrom } from '../ui'

// the button the person last pressed and when, iphone safari doesn't focus a button on tap, so we record it
let lastPressed: { el: HTMLElement; at: number } | null = null

// a press only counts as the opener if the sheet opened right after it
const RECENT_MS = 1500

// records the button under every press, capture so it sees the press before any button handler runs
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target instanceof Element ? e.target.closest('button') : null
    lastPressed = b ? { el: b, at: Date.now() } : null
  }, true)
}

// the button that opened a sheet: the last press when it was recent, otherwise whatever had focus
function findOpener(): HTMLElement | null {
  if (lastPressed && lastPressed.el.isConnected && Date.now() - lastPressed.at < RECENT_MS) return lastPressed.el
  const a = document.activeElement
  return a instanceof HTMLElement && a !== document.body ? a : null
}

export function useSheetMotion() {
  // the button that opened the sheet, the sheet grows out of it
  const [trigger] = useState<HTMLElement | null>(findOpener)
  const triggerRef = useRef<HTMLElement | null>(trigger)
  // the sheet's own box, kept in a ref and in state so the focus stage can cut around it
  const panelRef = useRef<HTMLElement | null>(null)
  const [panel, setPanel] = useState<HTMLElement | null>(null)

  // sets the sheet's box when it mounts and clears it when it goes
  const attach = useCallback((el: HTMLElement | null) => {
    panelRef.current = el
    setPanel(el)
  }, [])

  // points the pop out at the button that opened the sheet
  useOriginFrom(triggerRef, panelRef, true)

  // closing the sheet puts focus back on the button that opened it
  useEffect(() => {
    const t = trigger
    return () => {
      if (t && t.isConnected) t.focus({ preventScroll: true })
    }
  }, [trigger])

  return { attach, panel }
}
