// a rules panel that slides over any game screen, the game stays mounted underneath so nothing is lost

import { useEffect, useState } from 'react'
import { FocusStage } from '../ui'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  // the game's own rules content
  children: React.ReactNode
  // the game's colors for the panel
  className?: string
}

export default function RulesDrawer({ open, onClose, title, children, className = 'bg-night-2 text-chalk' }: Props) {
  // escape closes it on a laptop
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // the drawer's panel, so the focus stage can keep it sharp
  const [panel, setPanel] = useState<HTMLElement | null>(null)

  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60" onClick={onClose}>
      {/* dims and blurs the game behind the rules, the panel stays sharp */}
      <FocusStage target={panel} active={open} zIndex={39} />
      <div ref={setPanel} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className={`anim-slide-in flex h-full w-full max-w-lg flex-col overflow-y-auto ${className}`}>
        {/* header with a close button that stays put while the rules scroll */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-current/15 bg-inherit px-5 py-4">
          <h2 className="m-0 text-2xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-11 rounded-full border-2 border-current px-4 font-bold">Back to the game</button>
        </div>
        <div className="flex flex-col gap-5 px-5 pb-10 pt-4">{children}</div>
      </div>
    </div>
  )
}
