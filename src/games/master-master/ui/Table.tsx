// the center screen during a game, the shared table everyone looks at

import { useEffect, useRef, useState } from 'react'
import { prettyCode } from '../../../lib/storage'
import { CARD_BY_KEY, PENALTY_TEXT } from '../cards'
import { currentPlayer, playerById, ruleText } from '../engine'
import type { GameState, RuleCard } from '../engine'
import RuleArt from './RuleArt'
import RulesContent from './RulesContent'
import { useSoundOn, useSoundOnChange } from '../../../lib/sound'
import { useFullscreen, useWakeLock } from '../../../lib/screen'

interface Props {
  game: GameState
  code: string
  canUndo: boolean
  onUndo: () => void
  onPlayAgain: () => void
  onSetup: () => void
  onSkip: () => void
  onRemove: (id: string) => void
}

// Thumb Master shows as Thumb on the scoreboard, Master Master stays whole
const shortName = (key: string) => (key === 'master-master' ? 'Master Master' : CARD_BY_KEY[key].title.replace(' Master', ''))

// true for a few seconds after a counter changes, skips whatever was there on first load
function useFlash(seq: number | undefined, ms = 2800) {
  const first = useRef(seq)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (seq === undefined || seq === first.current) return
    setOn(true)
    const id = setTimeout(() => setOn(false), ms)
    return () => clearTimeout(id)
  }, [seq, ms])
  return on
}

// a stack of cards, the top one animates when the deck is used
function Deck({ label, count, className, top, animKey, anim }: { label: string; count: number; className: string; top: React.ReactNode; animKey?: string | number; anim?: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-[210px] w-[150px]">
        <div className="absolute inset-0 translate-x-2 translate-y-2 rounded-[14px] bg-black/40" />
        <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-[14px] bg-black/25" />
        <div key={animKey} className={`absolute inset-0 flex items-center justify-center rounded-[14px] border-[6px] border-cream ${className} ${animKey !== undefined ? anim : ''}`}>{top}</div>
      </div>
      <span className="font-extrabold text-gold">{label} · {count}</span>
    </div>
  )
}

// one of the two master rules on the table
function RuleSlot({ n, rule, dealing }: { n: number; rule: RuleCard; dealing: boolean }) {
  return (
    <div key={rule.id + (rule.written ?? '')} className={`flex items-center gap-4 rounded-[14px] border-[6px] border-paper bg-cream p-3 pr-5 text-ink shadow-[0_6px_0_#2b1d14] ${dealing ? 'anim-deal-in' : ''}`}>
      <RuleArt art={rule.art} word={rule.word} className="h-24 w-28" />
      <div className="min-w-0">
        <div className="text-xs font-extrabold tracking-[0.14em] text-berry">MASTER RULE {n}{rule.custom ? ' · HOUSE' : ''}</div>
        <div className="font-serif text-2xl font-extrabold leading-tight">{ruleText(rule)}</div>
      </div>
    </div>
  )
}

export default function Table({ game, code, canUndo, onUndo, onPlayAgain, onSetup, onSkip, onRemove }: Props) {
  const [rulesOpen, setRulesOpen] = useState(false)
  const [ending, setEnding] = useState(false)
  // the scoreboard row that has its skip / remove menu open
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [soundOn, setSoundOn] = useSoundOn()
  const full = useFullscreen()
  // keep the tv awake until someone wins
  useWakeLock(!game.winners)

  // sounds for everything that happens at the table
  useSoundOnChange(game.drawn?.card.id, 'draw')
  useSoundOnChange(game.lastPenalty?.seq, game.lastPenalty?.kind ?? null)
  useSoundOnChange(game.lastPass?.seq, 'lucky')
  useSoundOnChange(game.lastSwap?.seq, 'flip')
  useSoundOnChange(game.lastOut?.seq, game.winners ? null : 'out')
  useSoundOnChange(game.winners?.join(), 'win')
  const turn = currentPlayer(game)
  const penaltyFlash = useFlash(game.lastPenalty?.seq)
  const outFlash = useFlash(game.lastOut?.seq, 3500)
  const swapFlash = useFlash(game.lastSwap?.seq, 900)
  const lastPenaltyPlayer = game.lastPenalty && playerById(game, game.lastPenalty.playerId)
  const outPlayer = game.lastOut && playerById(game, game.lastOut.playerId)
  const passFlash = useFlash(game.lastPass?.seq)
  const passFrom = game.lastPass && playerById(game, game.lastPass.fromId)
  const passTo = game.lastPass && playerById(game, game.lastPass.toId)

  // groups each player's masters, Thumb x2 and so on
  const masterChips = (id: string) => {
    const counts = new Map<string, number>()
    for (const m of playerById(game, id)?.masters ?? []) counts.set(m.card.key, (counts.get(m.card.key) ?? 0) + 1)
    return [...counts].map(([key, n]) => `${shortName(key)}${n > 1 ? ` x${n}` : ''}`)
  }

  // who still has something to pick on their phone
  const busy = new Set(game.choices.map((c) => c.playerId))

  return (
    <div className="tv-scale cabin-wood flex min-h-screen flex-col font-round text-[#f8ecd6]">
      <div className="cabin-plaid" />

      {/* top bar, game name, code and buttons */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-8 py-4">
        <div className="flex items-baseline gap-4">
          <span className="font-serif text-3xl font-extrabold text-gold">Master Master</span>
          <span className="font-extrabold text-straw">Room {prettyCode(code)}</span>
          {game.mode === 'fewest' && <span className="font-extrabold text-straw">· Fewest penalties</span>}
        </div>
        <div className="flex gap-2.5">
          {full.supported && <button type="button" onClick={full.toggle} className="rounded-full border-2 border-[#8a6a4a] px-5 py-2.5 font-extrabold">{full.on ? 'Exit full screen' : 'Full screen'}</button>}
          <button type="button" onClick={() => setSoundOn(!soundOn)} aria-pressed={soundOn} className="rounded-full border-2 border-[#8a6a4a] px-5 py-2.5 font-extrabold">{soundOn ? 'Sound on' : 'Sound off'}</button>
          <button type="button" onClick={onUndo} disabled={!canUndo} className="rounded-full border-2 border-[#8a6a4a] px-5 py-2.5 font-extrabold">Undo</button>
          <button type="button" onClick={() => setRulesOpen(true)} className="rounded-full border-2 border-[#8a6a4a] px-5 py-2.5 font-extrabold">Rules</button>
          {/* ending a game asks first, a stray click shouldn't wipe a whole game */}
          {ending ? (
            <span className="anim-pop flex items-center gap-2 rounded-full bg-berry py-1 pl-4 pr-1 font-extrabold text-paper">
              End this game?
              <button type="button" onClick={onSetup} className="rounded-full bg-paper px-4 py-1.5 text-ink">Yes</button>
              <button type="button" onClick={() => setEnding(false)} className="rounded-full px-3 py-1.5">No</button>
            </span>
          ) : (
            <button type="button" onClick={() => setEnding(true)} className="rounded-full border-2 border-[#8a6a4a] px-5 py-2.5 font-extrabold">End game</button>
          )}
        </div>
      </header>

      <main className="flex flex-1 flex-wrap gap-6 px-8 pb-7">
        {/* the table top */}
        <section className="flex min-w-0 flex-[999_1_820px] flex-col gap-6 rounded-[22px] bg-wood-light p-6 shadow-[inset_0_0_0_4px_#6e4a2e,inset_0_0_50px_rgba(0,0,0,0.35)]">
          {/* top row from the sketch: penalty deck, two rules, rules deck */}
          <div className="grid items-center gap-6 lg:grid-cols-[170px_minmax(0,1fr)_210px]">
            <Deck label="Penalty deck" count={game.penaltyPile.length} className="bg-berry bg-[repeating-linear-gradient(45deg,rgba(246,234,211,0.12)_0_6px,transparent_6px_14px)]" top={<span className="font-serif text-2xl font-extrabold text-cream">Penalty</span>} animKey={game.lastPenalty?.seq} anim="anim-wiggle" />
            <div className="flex flex-col gap-3.5">
              <RuleSlot n={1} rule={game.rules[0]} dealing={swapFlash && game.lastSwap?.slot === 0} />
              <RuleSlot n={2} rule={game.rules[1]} dealing={swapFlash && game.lastSwap?.slot === 1} />
            </div>
            <Deck label="Rules deck" count={game.rulePile.length} className="bg-forest bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.25)_0_5px,transparent_5px_22px),repeating-linear-gradient(90deg,rgba(156,47,34,0.5)_0_5px,transparent_5px_22px)]" top={<span className="rounded-lg bg-forest px-2.5 py-1.5 text-center font-serif text-2xl font-extrabold leading-none text-cream">Master<br />Rules</span>} animKey={game.lastSwap?.seq} anim="anim-lift" />
          </div>

          {/* draw deck and whose turn it is, the card itself only shows on the drawer's phone */}
          <div className="flex flex-1 flex-wrap items-center justify-center gap-9 border-t-2 border-dashed border-cream/20 pt-6">
            <Deck label="Draw deck" count={game.drawPile.length} className="bg-amber bg-[radial-gradient(circle,rgba(58,38,24,0.25)_0_3px,transparent_4px)] bg-[length:18px_18px]" top={<span className="rounded-lg bg-amber px-2.5 py-1 font-serif text-3xl font-extrabold text-ink">MM</span>} animKey={game.drawn?.card.id} anim="anim-lift" />
            <article className="relative flex w-[520px] max-w-full items-center gap-6 rounded-[18px] border-8 border-paper bg-cream p-7 text-ink shadow-[0_24px_46px_rgba(0,0,0,0.45)]">
              {game.drawn && <div key={game.drawn.card.id} className="anim-deal absolute -left-[150px] top-10 h-[98px] w-[70px] rounded-lg border-4 border-cream bg-amber shadow-lg" aria-hidden="true" />}
              <span key={turn.id} className="anim-pop flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-amber font-serif text-5xl font-extrabold text-wood-dark shadow-[0_0_0_6px_#fffaf0,0_0_0_9px_#e0a43a]">{turn.name[0]?.toUpperCase()}</span>
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-sm font-extrabold tracking-[0.16em] text-berry">UP NOW</span>
                <h1 className="m-0 break-words font-serif text-5xl font-extrabold leading-[0.95] sm:text-6xl">{turn.name}'s turn</h1>
                <p className="m-0 text-xl font-bold text-ink-soft">{game.drawn ? <>Drawing a card<span className="anim-dots">...</span></> : 'Tap Draw on your phone'}</p>
              </div>
            </article>
          </div>
        </section>

        {/* scoreboard with everyone's masters folded in */}
        <aside className="flex flex-[1_1_340px] flex-col gap-2.5">
          <h2 className="m-0 font-serif text-2xl font-extrabold text-gold">At the table</h2>
          {game.players.map((p) => {
            const isTurn = p.id === turn.id && !game.winners
            const danger = game.mode === 'elimination' && !p.out && p.penalties >= game.limit - 1
            const chips = masterChips(p.id)
            const personal = game.personal?.playerId === p.id ? game.personal.rule : null
            return (
              <div key={p.id} className={`relative flex flex-col gap-1.5 rounded-[14px] px-3.5 py-3 ${p.out ? 'opacity-50' : isTurn ? 'anim-turn bg-cream text-ink' : 'bg-[rgba(246,234,211,0.08)]'}`}>
                <div className="flex items-baseline gap-2.5">
                  {/* tapping a name opens the host's skip / remove menu */}
                  <button type="button" disabled={p.out || !!game.winners} onClick={() => { setMenuFor(menuFor === p.id ? null : p.id); setConfirmRemove(false) }} aria-expanded={menuFor === p.id} className={`flex-1 text-left text-xl font-extrabold disabled:opacity-100 ${p.out ? 'line-through' : ''}`}>
                    {p.name}
                    {isTurn && <span className="ml-2 text-xs tracking-[0.1em] text-berry">UP NOW</span>}
                    {busy.has(p.id) && <span className="ml-2 text-xs tracking-[0.1em] text-amber">PICKING</span>}
                  </button>
                  {p.out ? (
                    <span className="text-sm font-extrabold tracking-[0.1em]">OUT</span>
                  ) : (
                    <span className={`font-serif text-2xl font-extrabold ${danger && !isTurn ? 'text-[#ffab8a]' : ''}`}>
                      <span key={p.penalties} className="anim-bump">{p.penalties}</span>
                      {game.mode === 'elimination' && ` / ${game.limit}`}
                    </span>
                  )}
                </div>
                {(chips.length > 0 || personal) && !p.out && (
                  <div className="flex flex-wrap gap-1.5">
                    {chips.map((c) => <span key={c} className={`rounded-full px-2.5 py-0.5 text-[13px] font-extrabold ${isTurn ? 'bg-amber' : 'bg-gold text-wood-dark'}`}>{c}</span>)}
                    {personal && <span className="rounded-lg bg-berry px-2.5 py-1 text-[13px] font-extrabold text-paper">Personal: {ruleText(personal)}</span>}
                  </div>
                )}
                {menuFor === p.id && !p.out && (
                  <div className="anim-pop flex flex-wrap gap-2 pt-1">
                    {isTurn && <button type="button" onClick={() => { onSkip(); setMenuFor(null) }} className="rounded-full bg-amber px-3 py-1.5 text-sm font-extrabold text-wood-dark">Skip their turn</button>}
                    {confirmRemove ? (
                      <button type="button" onClick={() => { onRemove(p.id); setMenuFor(null) }} className="rounded-full bg-berry px-3 py-1.5 text-sm font-extrabold text-paper">Yes, remove {p.name}</button>
                    ) : (
                      <button type="button" onClick={() => setConfirmRemove(true)} className="rounded-full border-2 border-current px-3 py-1 text-sm font-extrabold">Remove from game</button>
                    )}
                    <button type="button" onClick={() => setMenuFor(null)} className="px-2 py-1.5 text-sm font-extrabold underline">Close</button>
                  </div>
                )}
              </div>
            )
          })}
        </aside>
      </main>

      {/* penalty pop up so the room sees what was drawn */}
      {penaltyFlash && game.lastPenalty && lastPenaltyPlayer && (
        <div key={game.lastPenalty.seq} className="anim-pop pointer-events-none fixed bottom-8 left-1/2 z-20 -translate-x-1/2 rounded-2xl border-8 border-paper bg-cream px-8 py-5 text-center text-ink shadow-2xl" role="status">
          <div className="text-sm font-extrabold tracking-[0.14em] text-berry">{lastPenaltyPlayer.name.toUpperCase()} DREW</div>
          <div className="font-serif text-5xl font-extrabold">{PENALTY_TEXT[game.lastPenalty.kind].title}</div>
          <div className="text-lg font-bold">{PENALTY_TEXT[game.lastPenalty.kind].text}</div>
        </div>
      )}

      {/* a lucky day got handed to someone */}
      {passFlash && passFrom && passTo && !penaltyFlash && (
        <div key={game.lastPass!.seq} className="anim-pop pointer-events-none fixed bottom-8 left-1/2 z-20 -translate-x-1/2 rounded-2xl border-8 border-paper bg-cream px-8 py-5 text-center text-ink shadow-2xl" role="status">
          <div className="text-sm font-extrabold tracking-[0.14em] text-berry">LUCKY DAY</div>
          <div className="font-serif text-4xl font-extrabold">{passFrom.name} gave it to {passTo.name}</div>
        </div>
      )}

      {/* someone just went out */}
      {outFlash && outPlayer && !game.winners && (
        <div key={game.lastOut!.seq} className="anim-pop pointer-events-none fixed left-1/2 top-24 z-20 -translate-x-1/2 rounded-2xl bg-berry px-10 py-5 text-center font-serif text-5xl font-extrabold text-paper shadow-2xl" role="status">{outPlayer.name} is out</div>
      )}

      {/* winners screen */}
      {game.winners && (
        <div className="fixed inset-0 z-30 flex items-center justify-center overflow-hidden bg-wood-dark/85 p-6">
          {Array.from({ length: 40 }, (_, i) => (
            <span key={i} className="anim-fall absolute top-0 h-4 w-2.5 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: ['#e0a43a', '#9c2f22', '#2f4a33', '#f6ead3'][i % 4], animationDuration: `${3 + (i % 5)}s`, animationDelay: `${(i % 7) * 0.4}s` }} aria-hidden="true" />
          ))}
          <div className="anim-pop relative flex max-w-xl flex-col items-center gap-4 rounded-3xl border-8 border-paper bg-cream p-10 text-center text-ink">
            <span className="text-sm font-extrabold tracking-[0.16em] text-berry">{game.winners.length > 1 ? 'WINNERS' : 'WINNER'}</span>
            <h2 className="m-0 font-serif text-6xl font-extrabold">{game.winners.map((id) => playerById(game, id)?.name).join(' & ')}</h2>
            <p className="m-0 text-lg font-bold text-ink-soft">{game.mode === 'elimination' ? 'Last ones standing.' : 'Fewest penalties at the end of the deck.'}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={onPlayAgain} className="rounded-2xl bg-berry px-7 py-4 font-serif text-2xl font-extrabold text-paper shadow-[0_6px_0_#5e1a12]">Play again</button>
              <button type="button" onClick={onSetup} className="rounded-2xl border-2 border-ink px-6 py-4 text-lg font-extrabold">Change setup</button>
              {canUndo && <button type="button" onClick={onUndo} className="rounded-2xl px-4 py-4 text-lg font-extrabold underline">Undo last move</button>}
            </div>
          </div>
        </div>
      )}

      {/* rules slide over, the game keeps running underneath */}
      {rulesOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/50" onClick={() => setRulesOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Rules" className="anim-rise cabin-wood h-full w-full max-w-3xl overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="m-0 font-serif text-4xl font-extrabold text-gold">How to play</h2>
              <button type="button" onClick={() => setRulesOpen(false)} className="rounded-full border-2 border-[#8a6a4a] px-5 py-2.5 font-extrabold">Close</button>
            </div>
            <RulesContent limit={game.limit} />
          </div>
        </div>
      )}
    </div>
  )
}
