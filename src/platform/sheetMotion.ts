// shared motion for the game menu sheets: pops out of the button that opened it, and hands focus back to that button on close

import { useCallback, useEffect, useRef, useState } from 'react'
import { useOriginFrom } from '../ui'

export function useSheetMotion() {
  // the button that had focus when the sheet opened, the sheet grows out of it
  const [trigger] = useState<HTMLElement | null>(() => {
    const a = document.activeElement
    return a instanceof HTMLElement && a !== document.body ? a : null
  })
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
