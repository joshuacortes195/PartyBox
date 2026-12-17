// small pieces every camouflage screen shares: the frame, buttons, the grid, the peek card and the scoreboard

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { GOAL_POINTS, nameOf, topicOf } from '../engine'
import type { GameState } from '../engine'
import { FocusStage } from '../../../ui'
import { useSheetMotion } from '../../../platform/sheetMotion'
import { GAME_NAME, PILL, tilt } from './look'
import '../theme.css'

// the mint frame every screen sits in, with a leaf at the bottom where no text sits on it
export const Frame = ({ children }: { children: ReactNode }) => (
  <div className="cm-root relative min-h-[100dvh] overflow-x-hidden">
    <main className="relative mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-[calc(max(1.5rem,env(safe-area-inset-bottom))+var(--cm-dock,0px))] pt-[18px]">
      {children}
      <Leaf className="pointer-events-none mx-auto opacity-60" size={64} />
    </main>
  </div>
)

// the bar docked to the bottom of the screen with the button you need right now, so it's never below the fold
export function Dock({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null)
  // pads the bottom of the page as much as the bar is tall, so the bar never covers anything
  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    const root = document.documentElement.style
    const fit = () => root.setProperty('--cm-dock', `${el.offsetHeight}px`)
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => { watch.disconnect(); root.removeProperty('--cm-dock') }
  }, [])
  return (
    <div ref={bar} className="cm-dock fixed inset-x-0 bottom-0 z-20">
      <div className="mx-auto flex w-full max-w-md flex-col gap-2 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">{children}</div>
    </div>
  )
}

// the greenhouse leaf drawing
export const Leaf = ({ className = '', size = 40 }: { className?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 220 220" aria-hidden="true" className={className}>
    <path d="M110 210 C60 160 40 90 110 10 C180 90 160 160 110 210 Z" fill="#9fd39a" />
    <path d="M110 200 L110 30" stroke="#5fa35a" strokeWidth="4" />
  </svg>
)

// a line saying who we're waiting on, with ticking dots
export const Waiting = ({ children }: { children: ReactNode }) => (
  <p role="status" className="m-0 rounded-[20px] border-[3px] border-dashed border-[#12301f] bg-[#c3e2bd] p-4 text-center text-[17px] font-extrabold">{children}<span className="anim-dots">...</span></p>
)

// the white outlined game title
export const Title = ({ size = 26 }: { size?: number }) => <span className="cm-display cm-outline whitespace-nowrap leading-none" style={{ fontSize: size }}>{GAME_NAME}</span>

// the 16 topic words, the same on every phone with nothing marked
// when onPick is passed the words become buttons (the hider's guess)
export function Grid({ game, selected, onPick }: { game: GameState; selected?: number | null; onPick?: (i: number) => void }) {
  const topic = topicOf(game)
  return (
    <div className="grid grid-cols-4 gap-1.5" aria-label={`${topic.name} words`}>
      {topic.words.map((w, i) => {
        const wrong = game.guesses.includes(i)
        const on = selected === i
        const look = `flex min-h-[60px] items-center justify-center rounded-[14px] border-[3px] px-0.5 text-center font-extrabold leading-tight hyphens-auto [overflow-wrap:break-word] ${w.length > 8 ? 'text-[12px]' : 'text-[14px]'} ${wrong ? 'border-dashed border-[#5fa35a] bg-[#c3e2bd] text-[#12301f] line-through' : on ? 'border-[#12301f] bg-[#0f5132] text-white shadow-[3px_3px_0_#12301f]' : 'border-[#12301f] bg-white text-[#12301f] shadow-[3px_3px_0_#12301f]'}`
        if (!onPick) return <div key={w} className={look}>{w}</div>
        return (
          <button key={w} type="button" disabled={wrong} aria-pressed={on} onClick={() => onPick(i)} className={look}>
            {w}{wrong && <span className="sr-only"> (already guessed)</span>}
          </button>
        )
      })}
    </div>
  )
}

// the topic name over the grid
export const TopicLine = ({ game }: { game: GameState }) => (
  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
    <span className="cm-display text-[30px] leading-none">{topicOf(game).name}</span>
    <span className="text-sm font-bold">Topic for everyone</span>
  </div>
)

// what 7 and 8 player games show instead of the grid while talking and voting
export const GridHidden = ({ game }: { game: GameState }) => (
  <div className="cm-chip cm-in flex flex-col gap-1 bg-[#c3e2bd] p-4" style={tilt(1)}>
    <span className="cm-display text-[26px] leading-none">Grid hidden</span>
    <span className="text-lg font-extrabold">Topic: {topicOf(game).name}</span>
    <span className="text-[15px] font-bold">With 7 or more players the grid stays hidden while you talk it over and vote.</span>
  </div>
)

// the word size shrinks for long words so it always fits the card
const wordSize = (w: string) => (w.length <= 8 ? 56 : w.length <= 12 ? 42 : 32)

// your secret card: the word, or that you're the hider
export function CardFace({ game, me }: { game: GameState; me: string }) {
  const topic = topicOf(game)
  if (game.hiderId === me) {
    return (
      <>
        <span className="text-base font-extrabold">Topic: {topic.name}</span>
        <span className="cm-display cm-word text-center leading-none" style={{ fontSize: 44 }}>You're the Hider</span>
        <span className="text-center text-[15px] font-bold">You don't know the word. Listen to the clues, say a word that fits the topic, and blend in.</span>
      </>
    )
  }
  const word = game.word === null ? null : topic.words[game.word]
  return (
    <>
      <span className="text-base font-extrabold">Topic: {topic.name}</span>
      <span className="text-base font-bold">The secret word is</span>
      {word ? <span className="cm-display cm-word text-center leading-none [overflow-wrap:anywhere]" style={{ fontSize: wordSize(word) }}>{word}</span> : <span className="font-bold">Unlocking your card...</span>}
      <span className="text-center text-[15px] font-bold">Say one word out loud that shows you know it, without giving it away.</span>
    </>
  )
}

// a button you hold down to see your card, the card covers again as soon as you let go
export function HoldButton({ holding, setHolding, label, className }: { holding: boolean; setHolding: (on: boolean) => void; label: string; className: string }) {
  return (
    <button
      type="button"
      aria-pressed={holding}
      className={`cm-hold ${className}`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); setHolding(true) }}
      onPointerUp={() => setHolding(false)}
      onPointerCancel={() => setHolding(false)}
      onLostPointerCapture={() => setHolding(false)}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); setHolding(true) } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') setHolding(false) }}
      onBlur={() => setHolding(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {holding ? 'Let go to cover it' : label}
    </button>
  )
}

// the covered face of the card, so a neighbour sees nothing
const Covered = () => (
  <>
    <Leaf size={72} />
    <span className="cm-display text-[28px] leading-none">Covered</span>
    <span className="text-center text-[15px] font-bold">Hold the button to peek. It covers again when you let go.</span>
  </>
)

// the big sticker card with the hold to peek button under it
// onLook fires the first time the card is held open, so got it can't be tapped blind
export function PeekCard({ game, me, onLook, wrapHold }: { game: GameState; me: string; onLook?: () => void; wrapHold?: (hold: ReactNode) => ReactNode }) {
  const [holding, setHolding] = useState(false)
  // holding the button open counts as having looked
  const hold = (on: boolean) => { setHolding(on); if (on) onLook?.() }
  return (
    <>
      <div className="cm-sticker cm-in flex min-h-[250px] flex-col items-center justify-center gap-2 p-[22px]" style={tilt(-2)} aria-live="polite">
        {holding ? <CardFace game={game} me={me} /> : <Covered />}
      </div>
      <div className="flex items-stretch gap-3">
        <div className="cm-chip flex flex-1 flex-col gap-1 bg-[#9fd39a] p-3.5" style={tilt(1.5)}>
          <span className="text-[13px] font-extrabold">Round {game.round}</span>
          <span className="cm-display text-[20px] leading-tight">{nameOf(game, game.dealerId)} goes first</span>
        </div>
        <div className="flex flex-1 flex-col justify-center gap-1.5 rounded-[20px] bg-[#0f5132] p-3.5 text-white">
          {/* an eye with a line through it */}
          <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true"><path d="M4 20 C12 8 28 8 36 20 C28 32 12 32 4 20 Z" fill="none" stroke="#fff" strokeWidth="3" /><circle cx="20" cy="20" r="5" fill="#fff" /><path d="M6 34 L34 6" stroke="#9fd39a" strokeWidth="4" /></svg>
          <span className="text-sm font-extrabold">Covered again when you let go</span>
        </div>
      </div>
      {/* the hold button can go in the docked bar so it's never hidden on a short phone */}
      {(wrapHold ?? ((h) => h))(<HoldButton holding={holding} setHolding={hold} label="Hold to peek" className="cm-btn cm-light min-h-[72px] text-2xl" />)}
    </>
  )
}

// a smaller hold button for checking your card again mid round
export function PeekAgain({ game, me }: { game: GameState; me: string }) {
  const [holding, setHolding] = useState(false)
  return (
    <div className="flex flex-col gap-3">
      {holding && (
        <div className="cm-sticker flex flex-col items-center gap-1.5 p-4" aria-live="polite">
          <CardFace game={game} me={me} />
        </div>
      )}
      <HoldButton holding={holding} setHolding={setHolding} label="Hold to see my card" className="cm-btn cm-light min-h-[52px] text-lg" />
    </div>
  )
}

// everyone's total, with this round's points when there are some
export function Scoreboard({ game, me, gained }: { game: GameState; me: string; gained?: boolean }) {
  // highest score first, seat order for ties
  const rows = [...game.players].sort((a, b) => (game.scores[b.id] ?? 0) - (game.scores[a.id] ?? 0))
  return (
    <section className="cm-chip flex flex-col gap-1 bg-white p-4" aria-label="Scoreboard">
      <div className="flex items-baseline justify-between">
        <h2 className="cm-display m-0 text-[22px] font-normal">Scores</h2>
        <span className="text-sm font-bold">{game.goal === 'five' ? `First to ${GOAL_POINTS} wins` : 'Free play'}</span>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map((p) => {
          const plus = game.gained[p.id] ?? 0
          return (
            <li key={p.id} className="flex min-h-10 items-center gap-2 border-b-2 border-[#c3e2bd] text-[17px] font-extrabold last:border-0">
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.name}{p.id === me ? ' (you)' : ''}</span>
              {/* players the host removed keep their score, marked as left */}
              {p.left && <span className="rounded-full border-2 border-dashed border-[#5fa35a] px-2 py-0.5 text-[13px]">left</span>}
              {gained && plus > 0 && <span className="rounded-full bg-[#9fd39a] px-2.5 py-0.5 text-[15px]">+{plus}</span>}
              <span className="w-8 text-right text-xl">{game.scores[p.id] ?? 0}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// who voted for whom, shown once the vote is in
export function VoteList({ game, me }: { game: GameState; me: string }) {
  const entries = Object.entries(game.shownVotes)
  if (entries.length === 0) return null
  const who = (id: string) => (id === me ? 'You' : nameOf(game, id))
  return (
    <section className="flex flex-col gap-1.5" aria-label="Votes">
      <h2 className="m-0 text-lg font-extrabold">The votes</h2>
      <ul className="m-0 grid list-none grid-cols-2 gap-1.5 p-0">
        {entries.map(([from, to]) => (
          <li key={from} className="flex min-w-0 flex-col rounded-[14px] border-[3px] border-[#12301f] bg-white px-3 py-1.5 text-[15px] font-bold">
            <span className="[overflow-wrap:anywhere]">{who(from)}</span>
            <span className="font-extrabold text-[#0f5132] [overflow-wrap:anywhere]">voted {nameOf(game, to)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

// a short note on every phone when the host removes a player, it goes away on its own or with OK
// only removals that happen while this phone is open count as news
export function LeftNotice({ game }: { game: GameState }) {
  const latest = game.notice?.n ?? 0
  const [seen, setSeen] = useState(latest)
  // hides the note again after a few seconds
  useEffect(() => {
    if (latest <= seen) return
    const t = setTimeout(() => setSeen(latest), 6000)
    return () => clearTimeout(t)
  }, [latest, seen])
  if (!game.notice || latest <= seen) return null
  return (
    <div role="status" className="cm-chip cm-in flex items-center gap-3 bg-[#9fd39a] px-4 py-3">
      <span className="min-w-0 flex-1 text-lg font-extrabold [overflow-wrap:anywhere]">{nameOf(game, game.notice.id)} left the game</span>
      <button type="button" onClick={() => setSeen(latest)} className={PILL}>OK</button>
    </div>
  )
}

// a bottom sheet for the menu, it grows out of the menu button and dims the game behind it
export const Sheet = ({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) => {
  // the sheet's box and the pop out from the button that opened it
  const { attach, panel } = useSheetMotion()
  return (
    <>
      {/* dims the game behind the sheet, the sheet stays sharp */}
      <FocusStage target={panel} active />
      <div className="fixed inset-0 z-30 flex items-end justify-center bg-[rgba(18,48,31,0.6)]" onClick={onClose}>
        <div ref={attach} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="pop-in cm-root flex max-h-[90dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-[28px] border-x-4 border-t-4 border-[#12301f] px-4 pb-7 pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="cm-display m-0 text-[26px] font-normal">{title}</h2>
            <button type="button" onClick={onClose} className={PILL}>Close</button>
          </div>
          {children}
        </div>
      </div>
    </>
  )
}
