// the tuner dial: a half circle from 0 (left end) to 180 (right end), scoring wedges under a sliding cover and the red needle

import { useCallback, useId, useRef, useState } from 'react'
import { WEDGE, clampAngle } from '../engine'

const CX = 170
const CY = 170
const R = 150

// a point on the dial at an angle and radius, 0 is the left end
const pt = (deg: number, r: number): [number, number] => [CX - r * Math.cos((deg * Math.PI) / 180), CY - r * Math.sin((deg * Math.PI) / 180)]

// a pie slice from one angle to another
function slice(a1: number, a2: number, r = R - 2) {
  const [x1, y1] = pt(a1, r)
  const [x2, y2] = pt(a2, r)
  return `M${CX} ${CY} L${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2} Z`
}

// the five wedges around the target with their points, wedge color and label color
const SPEC: [number, string, string][] = [[2, '#7d4a1c', '#d9b48a'], [3, '#c77a22', '#e89a3c'], [4, '#ffb547', '#ffb547'], [3, '#c77a22', '#e89a3c'], [2, '#7d4a1c', '#d9b48a']]

// wedge numbers sit just outside the rim, past the needle tip so the needle never covers them
const LABEL_R = 161

// amber tick marks every 10 degrees, longer every 30
const TICKS = Array.from({ length: 19 }, (_, i) => {
  const [x1, y1] = pt(i * 10, 128)
  const [x2, y2] = pt(i * 10, i % 3 ? 140 : 148)
  return { x1, y1, x2, y2 }
})

interface Props {
  needle: number
  // only passed when this phone may see it
  target: number | null
  // whether the cover is slid open
  open: boolean
  left: string
  right: string
  // called while dragging, final is true on release
  onDrag?: (angle: number, final: boolean) => void
  label: string
}

export default function Dial({ needle, target, open, left, right, onDrag, label }: Props) {
  const clip = useId()
  const svg = useRef<SVGSVGElement>(null)
  const dragging = useRef(false)
  const [held, setHeld] = useState(false)
  const live = !!onDrag

  // turns a finger or mouse position into a dial angle
  const angleAt = useCallback((x: number, y: number) => {
    const box = svg.current!.getBoundingClientRect()
    const sx = ((x - box.left) / box.width) * 340
    const sy = ((y - box.top) / box.height) * 190
    let a = (Math.atan2(CY - sy, CX - sx) * 180) / Math.PI
    // below the middle line snaps to whichever end is closer
    if (a < 0) a = sx < CX ? 0 : 180
    return clampAngle(a)
  }, [])

  // drag handlers, pointer events cover mouse and touch
  const down = (e: React.PointerEvent) => {
    if (!live) return
    dragging.current = true
    setHeld(true)
    svg.current!.setPointerCapture(e.pointerId)
    onDrag!(angleAt(e.clientX, e.clientY), false)
  }
  const move = (e: React.PointerEvent) => {
    if (dragging.current) onDrag!(angleAt(e.clientX, e.clientY), false)
  }
  const up = (e: React.PointerEvent) => {
    if (!dragging.current) return
    dragging.current = false
    setHeld(false)
    onDrag!(angleAt(e.clientX, e.clientY), true)
  }

  // arrow keys nudge the needle, shift or page keys jump further
  const key = (e: React.KeyboardEvent) => {
    if (!live) return
    const step = e.shiftKey ? 5 : 1
    const moves: Record<string, number> = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, PageDown: -10, PageUp: 10 }
    let next: number | null = null
    if (e.key in moves) next = needle + moves[e.key]
    if (e.key === 'Home') next = 0
    if (e.key === 'End') next = 180
    if (next === null) return
    e.preventDefault()
    // held down keys repeat fast, so these go through the same throttle as a drag
    onDrag!(clampAngle(next), false)
  }

  // wedges past either end of the dial are clipped off since they can't be hit
  const wedges = target === null ? [] : SPEC.map(([pts, fill, ink], i) => {
    const a1 = target + (i - 2.5) * WEDGE
    const a2 = a1 + WEDGE
    const mid = (a1 + a2) / 2
    const [tx, ty] = pt(mid, LABEL_R)
    // a wedge whose middle is off the dial gets no number, so the rest stay one wedge apart and never stack
    return { pts, fill, ink, d: slice(Math.max(0, a1), Math.min(180, a2)), show: a2 > 0 && a1 < 180, label: mid >= 1 && mid <= 179, tx, ty }
  }).filter((w) => w.show)

  return (
    <div className="fq-face flex flex-col items-center gap-1.5 px-2.5 pb-2.5 pt-3.5">
      <svg
        ref={svg}
        viewBox="0 0 340 190"
        className={`block h-auto w-full max-w-[340px] select-none rounded-lg outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffb547] ${live ? 'cursor-grab touch-none' : ''} ${held ? 'cursor-grabbing' : ''}`}
        role={live ? 'slider' : 'img'}
        aria-label={label}
        aria-valuemin={live ? 0 : undefined}
        aria-valuemax={live ? 180 : undefined}
        aria-valuenow={live ? Math.round(needle) : undefined}
        aria-valuetext={live ? `${Math.round(needle)} of 180, ${needle < 90 ? 'toward ' + left : needle > 90 ? 'toward ' + right : 'middle'}` : undefined}
        tabIndex={live ? 0 : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      >
        <defs>
          {/* only the top half of the dial shows, so the cover disappears as it swings down */}
          <clipPath id={clip}><rect x="0" y="0" width="340" height={CY} /></clipPath>
        </defs>
        {/* the dial face */}
        <path d={`M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY} Z`} fill="#3a2414" />
        <g clipPath={`url(#${clip})`}>
          {/* scoring wedges with their points */}
          {wedges.map((w, i) => <path key={i} d={w.d} fill={w.fill} data-wedge={w.pts} />)}
          {/* the cover, swings clockwise down and out of sight when it opens */}
          <g className="fq-cover" style={{ transform: `rotate(${open ? 180 : 0}deg)`, transformOrigin: `${CX}px ${CY}px` }} data-cover={open ? 'open' : 'closed'}>
            <path d={`M${CX - R + 1} ${CY} A${R - 1} ${R - 1} 0 0 1 ${CX + R - 1} ${CY} Z`} fill="#2a190d" stroke="#6b4a2f" strokeWidth="2" />
            {/* speaker grille rings on the cover */}
            {[40, 64, 88, 112].map((r) => <path key={r} d={`M${CX - r} ${CY} A${r} ${r} 0 0 1 ${CX + r} ${CY}`} fill="none" stroke="#4a2e18" strokeWidth="6" />)}
          </g>
        </g>
        {/* wedge numbers around the outside of the rim, they fade in once the cover is out of the way */}
        <g className="fq-labels" style={{ opacity: open ? 1 : 0 }} aria-hidden="true">
          {wedges.map((w, i) => w.label && <text key={i} x={w.tx} y={w.ty} textAnchor="middle" dominantBaseline="central" fontFamily="Bebas Neue, sans-serif" fontSize="17" fill={w.ink} data-wedge-label={w.pts}>{w.pts}</text>)}
        </g>
        {/* amber ticks over everything */}
        {TICKS.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="#ffb547" strokeWidth="2" />)}
        {/* the red needle, it turns around the middle */}
        <g className={held ? '' : 'fq-needle'} style={{ transform: `rotate(${needle}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
          <line x1={CX} y1={CY} x2={CX - 138} y2={CY} stroke="#ff3d2e" strokeWidth="5" strokeLinecap="round" />
        </g>
        <circle cx={CX} cy={CY} r="14" fill="#ff3d2e" />
        <circle cx={CX} cy={CY} r="5" fill="#120b06" />
      </svg>
      {/* the two ends of the spectrum */}
      <div className="fq-display flex w-full justify-between gap-3 px-1.5 text-[24px] leading-none">
        <span className="max-w-[48%] text-[#7fc8ff]">{left}</span>
        <span className="max-w-[48%] text-right text-[#ffb547]">{right}</span>
      </div>
    </div>
  )
}
