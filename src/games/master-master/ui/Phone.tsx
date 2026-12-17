// every player's phone, the host's included: the table, everyone's cards, and your own controls

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { newId, prettyCode } from '../../../lib/storage'
import { CARD_BY_KEY, PENALTY_TEXT } from '../cards'
import { choiceFor, currentPlayer, playerById, ruleText } from '../engine'
import type { Action, GameState, Player } from '../engine'
import type { HostTools, View } from '../../../platform/types'
import { useCustomRules } from '../settings'
import { useSheetMotion } from '../../../platform/sheetMotion'
import { FocusStage, HoldButton, IconSwap } from '../../../ui'
import RuleArt from './RuleArt'
import RulesContent from './RulesContent'
import { useSoundOn, useSoundOnChange } from '../../../lib/sound'
import { useWakeLock } from '../../../lib/screen'
import { shieldTaps } from '../../../platform/tapShield'

interface Props { me: string; code: string; snap: View<GameState> | null; act: (a: Action) => void; host?: HostTools }

// colors for each card type on the private card
const KIND_STYLE = {
  master: 'bg-amber text-wood-dark',
  activity: 'bg-forest text-cream',
  action: 'bg-berry text-paper',
} as const

// every player gets their own color by seat, used on their dot and their master cards
const SEAT_COLORS: [string, string][] = [
  ['#3f8a63', '#fffaf0'], ['#e0a43a', '#2b1d14'], ['#c4553f', '#fffaf0'], ['#4f78b0', '#fffaf0'],
  ['#9a5a8c', '#fffaf0'], ['#5b8f8f', '#fffaf0'], ['#b5793a', '#fffaf0'], ['#9db04a', '#2b1d14'],
  ['#c46a8a', '#fffaf0'], ['#6a6ab5', '#fffaf0'], ['#d98a5f', '#2b1d14'], ['#3a8aa5', '#fffaf0'],
]
const seatColor = (game: GameState, id: string) => SEAT_COLORS[Math.max(0, game.players.findIndex((p) => p.id === id)) % SEAT_COLORS.length]

// the wooden phone frame every screen sits in
const Frame = ({ children, fill }: { children: React.ReactNode; fill?: boolean }) => (
  <div className={`cabin-wood flex flex-col font-round text-[#f8ecd6] ${fill ? 'h-[100dvh]' : 'min-h-[100dvh]'}`}>
    <div className="cabin-plaid h-2.5 shrink-0" />
    <main className={`mx-auto flex w-full max-w-md flex-1 flex-col gap-2.5 p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] ${fill ? 'min-h-0 overflow-y-auto' : ''}`}>{children}</main>
  </div>
)

// a bottom sheet for anything the player has to confirm or pick
// the sheet grows out of the button that opened it, dims the game behind it and hands focus back on close
const Sheet = ({ title, children, onClose }: { title: string; children: React.ReactNode; onClose?: () => void }) => {
  // the sheet's box and the pop out from the button that opened it
  const { attach, panel } = useSheetMotion()
  return (
    <>
      {/* dims the game behind the sheet, the sheet stays sharp */}
      <FocusStage target={panel} active />
      <div className="fixed inset-0 z-30 flex items-end justify-center bg-[rgba(20,12,8,0.6)]" onClick={onClose}>
        <div ref={attach} role="dialog" aria-modal="true" aria-label={title} className="pop-in flex max-h-[92dvh] w-full max-w-md flex-col gap-3.5 overflow-y-auto rounded-t-[26px] border-t-8 border-paper bg-cream px-5 pb-7 pt-5 text-ink" onClick={(e) => e.stopPropagation()}>
          <span className="h-1.5 w-12 self-center rounded-full bg-tan" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <h2 className="m-0 font-serif text-3xl font-extrabold leading-tight">{title}</h2>
            {/* close at the top too, long sheets like the rules scroll a long way */}
            {onClose && <button type="button" onClick={onClose} className="min-h-11 shrink-0 rounded-full border-2 border-ink px-4 text-sm font-extrabold">Close</button>}
          </div>
          {children}
        </div>
      </div>
    </>
  )
}

// a list of other players to tap on
function PlayerPicker({ players, selected, onPick, limit }: { players: Player[]; selected?: string; onPick: (id: string) => void; limit?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {players.map((p) => (
        <button key={p.id} type="button" onClick={() => onPick(p.id)} className={`flex min-h-14 items-center rounded-xl px-4 text-lg font-extrabold ${selected === p.id ? 'border-[3px] border-amber bg-paper' : 'bg-[#efe1c4]'}`}>
          <span className="flex-1 text-left">{p.name}</span>
          <span className="font-serif text-ink-soft">{p.penalties}{limit ? ` / ${limit}` : ''}</span>
        </button>
      ))}
    </div>
  )
}

// a master card chip in its holder's color
const MasterChip = ({ title, color }: { title: string; color: [string, string] }) => (
  <span className="anim-rise rounded-[10px] px-2.5 py-1 font-serif text-sm font-extrabold leading-tight" style={{ background: color[0], color: color[1] }}>{title}</span>
)

export default function Phone({ me, code, snap, act, host }: Props) {
  const game = snap?.game ?? null
  const player = game ? playerById(game, me) : undefined

  // before the game starts, or if this phone isn't seated
  if (!snap) return <Frame><Waiting text={`Connecting to room ${prettyCode(code)}`} /></Frame>
  if (!game) {
    const seated = snap.lobby.some((p) => p.id === me)
    return (
      <Frame>
        <h1 className="m-0 font-serif text-4xl font-extrabold text-gold">{seated ? "You're in" : 'Room is full'}</h1>
        <p className="m-0 text-lg font-bold text-straw">{seated ? 'Waiting for the host to deal you in.' : 'The host can make space for you.'}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {snap.lobby.map((p) => <li key={p.id} className={`anim-rise rounded-xl p-3.5 text-lg font-extrabold ${p.id === me ? 'bg-cream text-ink' : 'bg-[rgba(246,234,211,0.1)]'}`}>{p.name}{p.id === me ? ' (you)' : ''}</li>)}
        </ul>
      </Frame>
    )
  }
  if (!player) {
    return (
      <Frame>
        <Waiting text="A game is already going. You'll get a seat when the host goes back to setup." />
        {/* a host left out of an old game can still end it */}
        {host && <button type="button" onClick={host.toSetup} className="rounded-[14px] bg-berry p-4 text-lg font-extrabold text-paper">End this game</button>}
      </Frame>
    )
  }
  return <Hud game={game} me={player} code={code} act={act} host={host} />
}

// a simple waiting message with the dots
const Waiting = ({ text }: { text: string }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
    <p className="m-0 font-serif text-2xl font-extrabold text-gold">{text}<span className="anim-dots">...</span></p>
  </div>
)

function Hud({ game, me, code, act, host }: { game: GameState; me: Player; code: string; act: (a: Action) => void; host?: HostTools }) {
  const [, setCustom] = useCustomRules()
  const [sheet, setSheet] = useState<null | 'penalty' | 'lost' | 'rules' | 'menu'>(null)
  const [target, setTarget] = useState<string | undefined>()
  const [written, setWritten] = useState('')
  const [keep, setKeep] = useState(true)
  const [dismissed, setDismissed] = useState(0)
  // host menu confirms, removing someone or ending the game asks first
  const [removing, setRemoving] = useState<string | null>(null)
  const [ending, setEnding] = useState(false)
  const [soundOn, setSoundOn] = useSoundOn()
  // anything that happened before this phone loaded isn't news
  const [loadSeq] = useState(game.seq)

  const turn = currentPlayer(game)
  const myTurn = turn.id === me.id && !game.winners
  const myCard = game.drawn?.playerId === me.id ? game.drawn.card : null
  // the card is still locked for a moment after drawing, or for good if this phone's key was lost
  const cardDef = myCard ? CARD_BY_KEY[myCard.key] ?? null : null
  const unlocking = !!myCard && !cardDef
  const choice = choiceFor(game, me.id)
  const others = game.players.filter((p) => !p.out && p.id !== me.id)
  // anyone else holding master master could have called it on you
  const callers = others.filter((p) => p.masters.some((m) => m.card.key === 'master-master'))
  const myPersonal = game.personal?.playerId === me.id ? game.personal.rule : null
  const myColor = seatColor(game, me.id)
  const limitText = game.mode === 'elimination' ? ` / ${game.limit}` : ''

  // buzz and ding when it becomes your turn, and a flip sound when your card turns over
  useEffect(() => {
    if (myTurn && !myCard) navigator.vibrate?.(80)
  }, [myTurn, myCard])
  useSoundOnChange(myTurn ? 'mine' : null, 'turn')
  // keep the phone awake while the game is going, the host's phone runs it
  useWakeLock(!game.winners && (!me.out || !!host))
  useSoundOnChange(cardDef ? myCard?.id : null, 'flip')
  // sounds for everything that happens at the table
  useSoundOnChange(game.lastPenalty?.seq, game.lastPenalty?.kind ?? null)
  useSoundOnChange(game.lastPass?.seq, 'lucky')
  useSoundOnChange(game.lastOut?.seq, game.winners ? null : 'out')
  useSoundOnChange(game.winners?.join(), 'win')

  // a short pop up for whatever just happened, the newest news wins
  const fresh = (seq: number) => seq > loadSeq && seq > dismissed
  const nameOf = (id: string) => (id === me.id ? 'You' : playerById(game, id)?.name ?? 'Someone')
  const news: { seq: number; kicker: string; title: string; text: string }[] = []
  const lp = game.lastPenalty
  if (lp) {
    const drewIt = lp.playerId === me.id
    const who = nameOf(lp.playerId)
    const text = drewIt ? PENALTY_TEXT[lp.kind].text : lp.kind === 'bummer' ? `${who} keeps it.` : lp.kind === 'bonus' ? `${who} keeps it and picks a Master Rule to replace.` : `${who} gets to give it to someone else.`
    news.push({ seq: lp.seq, kicker: `${who.toUpperCase()} DREW`, title: PENALTY_TEXT[lp.kind].title, text })
  }
  const pass = game.lastPass
  if (pass) news.push({ seq: pass.seq, kicker: 'LUCKY DAY', title: pass.toId === me.id ? 'Passed to you' : `${nameOf(pass.fromId)} gave it to ${nameOf(pass.toId)}`, text: pass.toId === me.id ? `${nameOf(pass.fromId)} gave you their penalty.` : '' })
  const moved = game.lastPersonal
  if (moved && moved.fromId === me.id && moved.toId !== me.id) news.push({ seq: moved.seq, kicker: 'PERSONAL RULE', title: 'Rule gone', text: `${nameOf(moved.toId)} has the personal rule now.` })
  if (game.lastOut && !game.winners) news.push({ seq: game.lastOut.seq + 0.5, kicker: 'OUT', title: game.lastOut.playerId === me.id ? "You're out" : `${nameOf(game.lastOut.playerId)} is out`, text: '' })
  const notice = news.filter((n) => fresh(n.seq)).sort((a, b) => b.seq - a.seq)[0] ?? null
  const noticeSeq = notice?.seq
  useEffect(() => {
    if (!noticeSeq) return
    const id = setTimeout(() => setDismissed(noticeSeq), 3200)
    return () => clearTimeout(id)
  }, [noticeSeq])

  // sends the blank rule, and saves it to this phone's custom rules if ticked
  const submitWrite = () => {
    const text = written.trim()
    if (!text) return
    act({ type: 'write', playerId: me.id, text })
    if (keep) setCustom((rs) => [{ id: newId(), title: text.slice(0, 24), text, on: true, fromGame: true }, ...rs])
    setWritten('')
    setSheet(null)
  }

  // the menu sheet, host tools on the host's phone
  const menu = sheet === 'menu' && (
    <Sheet title={host ? 'Host tools' : 'Menu'} onClose={() => { setSheet(null); setRemoving(null); setEnding(false) }}>
      <div className="rounded-xl bg-paper p-3 text-center">
        <div className="text-xs font-extrabold tracking-[0.14em] text-berry">ROOM CODE</div>
        <div className="font-serif text-4xl font-extrabold tracking-[0.06em]">{prettyCode(code)}</div>
      </div>
      {/* the sound toggle, the label cross fades when it flips */}
      <button type="button" onClick={() => setSoundOn(!soundOn)} aria-pressed={soundOn} className="min-h-[52px] rounded-xl bg-[#efe1c4] px-4 text-left text-lg font-extrabold"><IconSwap swapKey={soundOn ? 'on' : 'off'}>{soundOn ? 'Sound: on' : 'Sound: off'}</IconSwap></button>
      {host && (
        <>
          <button type="button" disabled={!host.canUndo} onClick={() => { host.undo(); setSheet(null) }} className="min-h-[52px] rounded-xl bg-[#efe1c4] px-4 text-left text-lg font-extrabold">Undo last move</button>
          {!game.winners && <button type="button" onClick={() => { host.skip(); setSheet(null) }} className="min-h-[52px] rounded-xl bg-[#efe1c4] px-4 text-left text-lg font-extrabold">Skip {turn.id === me.id ? 'your' : `${turn.name}'s`} turn</button>}
          {/* remove someone whose phone died or who left */}
          <span className="pt-1 text-xs font-extrabold tracking-[0.14em] text-ink-soft">REMOVE A PLAYER</span>
          {others.map((p) => (removing === p.id ? (
            /* removing someone needs a hold */
            <HoldButton key={p.id} label={`Hold to remove ${p.name}`} onConfirm={() => { host.remove(p.id); setRemoving(null) }} wrapClassName="flex w-full" className="min-h-12 w-full rounded-xl bg-berry px-4 text-left font-extrabold text-paper">Yes, remove {p.name}</HoldButton>
          ) : (
            <button key={p.id} type="button" onClick={() => { shieldTaps(); setRemoving(p.id) }} className="min-h-12 rounded-xl border-2 border-tan px-4 text-left font-extrabold">{p.name}</button>
          )))}
          {ending ? (
            <HoldButton label="Hold to end this game" onConfirm={host.toSetup} wrapClassName="flex w-full" className="min-h-[52px] w-full rounded-xl bg-berry px-4 text-lg font-extrabold text-paper">Yes, end this game</HoldButton>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setEnding(true) }} className="min-h-[52px] rounded-xl border-2 border-berry px-4 text-lg font-extrabold text-berry">End game</button>
          )}
          <p className="m-0 text-sm font-semibold text-ink-soft">Your phone runs the game. Keep this page open or everyone waits until you're back.</p>
        </>
      )}
      {!host && <Link to="/" className="min-h-12 rounded-xl border-2 border-ink p-3 text-center font-extrabold text-ink no-underline">Leave the game</Link>}
    </Sheet>
  )

  // spectating once you're out, or the end of the game, with how it ended and everyone's counts
  if (me.out || game.winners) {
    const won = game.winners?.includes(me.id)
    const passedOut = game.lastOut?.playerId === me.id && game.lastPass?.toId === me.id && game.lastPass.seq >= game.lastOut.seq - 1
    const reason = me.out
      ? passedOut
        ? `${playerById(game, game.lastPass!.fromId)?.name} passed you a Lucky Day and that was penalty ${game.limit}.`
        : `You reached ${game.limit} penalties.`
      : game.mode === 'fewest' ? 'The deck ran out.' : 'Everyone else is out.'
    const standings = [...game.players].sort((a, b) => Number(a.out) - Number(b.out) || a.penalties - b.penalties)
    return (
      <Frame>
        <header className="flex items-center justify-between"><span className="font-serif text-2xl font-extrabold text-gold">{me.name}</span><button type="button" onClick={() => setSheet('menu')} className="min-h-10 rounded-full bg-[rgba(246,234,211,0.12)] px-3.5 text-sm font-extrabold">{host ? 'Host tools' : 'Menu'}</button></header>
        {game.winners && Array.from({ length: 24 }, (_, i) => (
          <span key={i} className="anim-fall pointer-events-none fixed top-0 h-4 w-2.5 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: ['#e0a43a', '#9c2f22', '#2f4a33', '#f6ead3'][i % 4], animationDuration: `${3 + (i % 5)}s`, animationDelay: `${(i % 7) * 0.4}s` }} aria-hidden="true" />
        ))}
        <div className="anim-pop flex flex-col items-center gap-2 pt-6 text-center">
          <h1 className="m-0 font-serif text-5xl font-extrabold text-gold">{game.winners ? (won ? 'You won!' : 'Game over') : "You're out"}</h1>
          {game.winners && <p className="m-0 text-xl font-extrabold">{game.winners.map((id) => playerById(game, id)?.name).join(' & ')} {game.winners.length > 1 ? 'win' : 'wins'}.</p>}
          <p className="m-0 text-lg font-bold text-straw">{reason}</p>
          {!game.winners && <p className="m-0 font-bold text-straw">Keep watching and call people out.</p>}
        </div>
        <ul className="m-0 mt-4 flex list-none flex-col gap-1.5 p-0">
          {standings.map((p) => (
            <li key={p.id} className={`flex items-center justify-between rounded-xl px-4 py-3 font-extrabold ${p.id === me.id ? 'bg-cream text-ink' : 'bg-[rgba(246,234,211,0.1)]'} ${p.out ? 'opacity-60' : ''}`}>
              <span>{p.name}{p.id === me.id ? ' (you)' : ''}{game.winners?.includes(p.id) ? ' · winner' : p.out ? ' · out' : ''}</span>
              <span className="font-serif text-xl">{p.penalties}{limitText}</span>
            </li>
          ))}
        </ul>
        {/* the host starts the next game from here */}
        {host && game.winners && (
          <div className="mt-2 flex flex-col gap-2">
            <button type="button" onClick={host.playAgain} className="rounded-2xl bg-berry p-4 font-serif text-2xl font-extrabold text-paper shadow-[0_6px_0_#5e1a12]">Play again</button>
            <button type="button" onClick={host.toSetup} className="rounded-2xl border-2 border-gold p-3.5 text-lg font-extrabold text-gold">Change setup</button>
          </div>
        )}
        {menu}
      </Frame>
    )
  }

  return (
    <Frame fill>
      {/* whose turn it is, and the menu */}
      <header className="flex shrink-0 items-center justify-between gap-2">
        <h1 key={turn.id} className="anim-pop m-0 min-w-0 truncate font-serif text-[22px] font-extrabold text-gold">
          {myTurn ? 'Your turn' : `${turn.name}'s turn`}
          {!myTurn && game.drawn && <span className="ml-1.5 font-round text-[13px] font-bold text-straw">drawing<span className="anim-dots">...</span></span>}
        </h1>
        <button type="button" onClick={() => setSheet('menu')} className="min-h-10 shrink-0 rounded-full bg-[rgba(246,234,211,0.12)] px-3.5 text-sm font-extrabold">{host ? 'Host tools' : 'Menu'}</button>
      </header>

      {/* the two master rules everyone has to follow */}
      <section aria-label="Master Rules" className="flex shrink-0 flex-col gap-1.5">
        {game.rules.map((r, i) => (
          <div key={r.id + (r.written ?? '')} className={`flex items-center gap-2.5 rounded-xl border-4 border-paper bg-cream p-1.5 pr-2.5 text-ink shadow-[0_4px_0_#24160d] ${game.lastSwap?.slot === i && fresh(game.lastSwap.seq) ? 'anim-deal-in' : ''}`}>
            <RuleArt art={r.art} word={r.word} className="h-[54px] w-16 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold tracking-[0.14em] text-berry">MASTER RULE {i + 1}{r.custom ? ' · HOUSE' : ''}</div>
              <div className="font-serif text-base font-extrabold leading-tight">{ruleText(r)}</div>
            </div>
          </div>
        ))}
      </section>

      {/* everyone else, their counts and their masters, scrolls when the table is big */}
      <section aria-label="Everyone else" className="flex min-h-[150px] flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-extrabold tracking-[0.14em] text-straw">EVERYONE ELSE</span>
          {game.players.length > 4 && <span className="text-xs font-extrabold text-[#a8916f]">scroll for more</span>}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pb-5 pr-0.5 [mask-image:linear-gradient(#000_85%,transparent)]">
          {game.players.filter((p) => p.id !== me.id).map((p) => {
            const color = seatColor(game, p.id)
            const isTurn = p.id === turn.id
            const danger = game.mode === 'elimination' && !p.out && p.penalties >= game.limit - 1
            const personal = game.personal?.playerId === p.id ? game.personal.rule : null
            const picking = game.choices.some((c) => c.playerId === p.id)
            return (
              <div key={p.id} className={`flex shrink-0 flex-col gap-1.5 rounded-xl px-2.5 py-2 ${p.out ? 'opacity-50' : isTurn ? 'anim-turn bg-cream text-ink' : 'bg-[rgba(246,234,211,0.08)]'}`}>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color[0] }} aria-hidden="true" />
                  <span className={`min-w-0 flex-1 truncate text-base font-extrabold ${p.out ? 'line-through' : ''}`}>
                    {p.name}
                    {isTurn && <span className="ml-1.5 text-[11px] tracking-[0.1em] text-berry">UP NOW</span>}
                    {picking && <span className="ml-1.5 text-[11px] tracking-[0.1em] text-amber">PICKING</span>}
                  </span>
                  {p.out ? <span className="text-xs font-extrabold tracking-[0.1em]">OUT</span> : (
                    <span className={`font-serif text-lg font-extrabold ${danger && !isTurn ? 'text-[#ffab8a]' : ''}`}><span key={p.penalties} className="anim-bump">{p.penalties}</span>{limitText}</span>
                  )}
                </div>
                {!p.out && (p.masters.length > 0 || personal) && (
                  <div className="flex flex-wrap gap-1">
                    {p.masters.map((m) => <MasterChip key={m.card.id} title={CARD_BY_KEY[m.card.key].title} color={color} />)}
                    {personal && (
                      <span className="flex flex-col rounded-[10px] border-2 border-dashed px-2.5 py-0.5 font-serif text-sm font-extrabold leading-tight" style={{ borderColor: color[0] }}>
                        <span className="font-round text-[10px] tracking-[0.1em] opacity-80">PERSONAL RULE</span>{ruleText(personal)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* your own stuff, docked at the bottom */}
      <section aria-label="You" className="flex shrink-0 flex-col gap-2 rounded-2xl bg-wood-dark p-2.5">
        <div className="flex items-center justify-between">
          <span className="flex min-w-0 items-center gap-2 font-serif text-lg font-extrabold text-gold"><span className="h-3 w-3 shrink-0 rounded-full" style={{ background: myColor[0] }} aria-hidden="true" /><span className="truncate">{me.name} · you</span></span>
          <span className="font-serif text-lg font-extrabold"><span key={me.penalties} className="anim-bump">{me.penalties}</span>{limitText}</span>
        </div>

        {/* the draw button, it waits when it's someone else's turn */}
        {unlocking || myCard ? (
          <div className="flex h-[76px] items-center justify-center rounded-2xl border-[6px] border-paper bg-cream font-serif text-xl font-extrabold text-ink">{unlocking ? <>Turning your card over<span className="anim-dots">...</span></> : 'Your card is open'}</div>
        ) : (
          <button type="button" disabled={!myTurn} onClick={() => act({ type: 'draw', playerId: me.id })} className={`flex h-[80px] flex-col items-center justify-center rounded-2xl border-[6px] border-paper bg-cream text-ink shadow-[0_5px_0_#1b1009] disabled:opacity-100 ${myTurn ? 'anim-pop' : ''}`}>
            <span className="text-xs font-extrabold tracking-[0.16em] text-berry">{myTurn ? 'YOUR TURN' : `${turn.name.toUpperCase()}'S TURN`}</span>
            <span className={`font-serif text-4xl font-extrabold leading-none ${myTurn ? '' : 'text-tan'}`}>{myTurn ? 'Draw' : 'Wait'}</span>
          </button>
        )}

        {/* your personal rule, if you're stuck with it */}
        {myPersonal && (
          <div className="anim-pop flex items-center gap-2.5 rounded-xl bg-berry p-2 text-paper">
            <RuleArt art={myPersonal.art} word={myPersonal.word} className="h-11 w-12 shrink-0" />
            <div><div className="text-[10px] font-extrabold tracking-[0.14em] text-gold">YOUR PERSONAL RULE</div><div className="font-serif text-base font-extrabold leading-tight">{ruleText(myPersonal)}</div></div>
          </div>
        )}

        {/* copy cats and echoes other players pointed at you */}
        {game.players.flatMap((p) => (p.out ? [] : p.masters.filter((m) => m.targetId === me.id).map((m) => ({ by: p.name, m })))).map(({ by, m }) => (
          <div key={m.card.id} className="rounded-xl border-2 border-amber bg-[rgba(224,164,58,0.15)] px-3 py-2 text-sm font-bold">
            {m.card.key === 'echo' ? `You're ${by}'s echo.` : `You're ${by}'s copy cat. When they do their action, copy it.`}
          </div>
        ))}

        {/* the masters you hold, in your color */}
        <div>
          <span className="text-[10px] font-extrabold tracking-[0.14em] text-straw">YOUR MASTERS</span>
          <div className="mt-1 flex flex-wrap gap-1">
            {me.masters.length === 0 && <span className="text-sm font-bold text-[#a8916f]">None yet. Masters you draw stay here all game.</span>}
            {me.masters.map((m) => <MasterChip key={m.card.id} title={CARD_BY_KEY[m.card.key].title} color={myColor} />)}
          </div>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => setSheet('penalty')} disabled={choice && choice.kind !== 'write'} className="min-h-12 flex-[1.4] rounded-xl border-2 border-gold px-2.5 font-extrabold text-gold">Draw a penalty</button>
          <button type="button" onClick={() => setSheet('rules')} className="min-h-12 flex-1 rounded-xl bg-[rgba(246,234,211,0.12)] font-extrabold">Rules</button>
        </div>
        {callers.length > 0 && <button type="button" onClick={() => setSheet('lost')} className="min-h-11 rounded-xl bg-[rgba(246,234,211,0.12)] text-sm font-extrabold">I lost a Master Master call</button>}
      </section>

      {/* the card you drew, only on your phone */}
      {myCard && cardDef && !choice && sheet === null && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[rgba(20,12,8,0.7)] p-4 [perspective:1200px]">
          <article role="dialog" aria-modal="true" aria-label={cardDef.title} className={`anim-flip flex max-h-[92dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-[22px] border-[10px] border-paper p-5 shadow-[0_18px_36px_rgba(0,0,0,0.45)] ${KIND_STYLE[cardDef.kind]}`}>
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-paper px-3 py-1.5 text-xs font-extrabold tracking-[0.14em] text-ink">{cardDef.kind.toUpperCase()}</span>
              <span className="text-xs font-extrabold opacity-80">Only you can see this</span>
            </div>
            <h2 className="m-0 font-serif text-5xl font-extrabold leading-[0.95]">{cardDef.title}</h2>
            <p className="m-0 text-xl font-extrabold leading-snug">{cardDef.text}</p>
            {/* copy cat and echo need a player */}
            {cardDef.needsTarget && (
              <div className="flex flex-col gap-2 rounded-xl bg-paper/90 p-3 text-ink">
                <span className="text-sm font-extrabold">Pick a player</span>
                <PlayerPicker players={others} selected={target} onPick={setTarget} />
              </div>
            )}
            <button type="button" disabled={!!cardDef.needsTarget && !target} onClick={() => { act({ type: 'done', playerId: me.id, targetId: target }); setTarget(undefined) }} className="rounded-[14px] bg-wood-dark p-4 text-xl font-extrabold text-gold">
              {cardDef.kind === 'master' ? 'Keep it, next turn' : 'Done, next turn'}
            </button>
            {/* lost your own activity, or drew a bomb */}
            <button type="button" onClick={() => setSheet('penalty')} className="rounded-[14px] border-2 border-current p-3 font-extrabold">Draw a penalty</button>
          </article>
        </div>
      )}

      {/* confirm before drawing a penalty */}
      {!choice && sheet === 'penalty' && (
        <Sheet title="Draw a penalty?" onClose={() => setSheet(null)}>
          <p className="m-0 text-[17px] font-semibold leading-normal text-ink-soft">You'll take the top card from the penalty deck. Everyone sees it on their phone.</p>
          <div className="flex flex-col gap-0.5 rounded-xl bg-paper p-3.5">
            <span className="text-sm font-extrabold text-ink-soft">You'll be at</span>
            <span className="font-serif text-3xl font-extrabold leading-none text-berry">{me.penalties + 1}{limitText}</span>
            <span className="text-sm font-semibold text-ink-soft">unless it's a Lucky Day</span>
          </div>
          {game.mode === 'elimination' && me.penalties + 1 >= game.limit && (
            <p role="alert" className="m-0 rounded-xl bg-berry p-3 font-extrabold text-paper">That's your last one. If it's not a Lucky Day, you're out.</p>
          )}
          <button type="button" onClick={() => { act({ type: 'penalty', playerId: me.id }); setSheet(null) }} className="rounded-[14px] bg-berry p-4 text-xl font-extrabold text-paper shadow-[0_5px_0_#5e1a12]">Yes, draw it</button>
          <button type="button" onClick={() => setSheet(null)} className="rounded-[14px] border-2 border-ink p-3.5 text-lg font-extrabold">Never mind</button>
        </Sheet>
      )}

      {/* lost a master master call, pick who called it */}
      {!choice && sheet === 'lost' && (
        <Sheet title="Who called Master Master?" onClose={() => setSheet(null)}>
          <p className="m-0 font-semibold text-ink-soft">You'll draw a personal rule that only you follow.</p>
          <PlayerPicker players={callers} onPick={(id) => { act({ type: 'personal', playerId: me.id, callerId: id }); setSheet(null) }} />
          <button type="button" onClick={() => setSheet(null)} className="rounded-[14px] border-2 border-ink p-3.5 text-lg font-extrabold">Never mind</button>
        </Sheet>
      )}

      {/* how to play */}
      {!choice && sheet === 'rules' && (
        <Sheet title="How to play" onClose={() => setSheet(null)}>
          <div className="cabin-wood -mx-5 p-4"><RulesContent limit={game.limit} /></div>
          <button type="button" onClick={() => setSheet(null)} className="rounded-[14px] bg-wood-dark p-3.5 text-lg font-extrabold text-gold">Close</button>
        </Sheet>
      )}

      {!choice && menu}

      {/* lucky day, pick who gets it */}
      {choice?.kind === 'lucky' && (
        <Sheet title="Lucky Day!">
          <p className="m-0 text-lg font-bold">{PENALTY_TEXT.lucky.text}</p>
          <PlayerPicker players={others} selected={target} onPick={setTarget} limit={game.mode === 'elimination' ? game.limit : undefined} />
          <button type="button" disabled={!target} onClick={() => { if (target) act({ type: 'pass', playerId: me.id, targetId: target }); setTarget(undefined); setSheet(null) }} className="rounded-[14px] bg-amber p-4 text-xl font-extrabold text-wood-dark shadow-[0_5px_0_#a0701f]">{target ? `Give it to ${playerById(game, target)?.name}` : 'Pick a player'}</button>
        </Sheet>
      )}

      {/* bonus, pick which master rule gets replaced */}
      {choice?.kind === 'bonus' && (
        <Sheet title="Bonus!">
          <p className="m-0 text-lg font-bold">You keep the penalty. Pick a Master Rule to replace with a new one.</p>
          {game.rules.map((r, i) => (
            <button key={r.id} type="button" onClick={() => { act({ type: 'swap', playerId: me.id, slot: i as 0 | 1 }); setSheet(null) }} className="flex items-center gap-3 rounded-xl bg-paper p-3 text-left">
              <RuleArt art={r.art} word={r.word} className="h-12 w-14" />
              <span className="flex-1 font-serif text-lg font-extrabold leading-tight">{ruleText(r)}</span>
              <span className="text-sm font-extrabold text-berry">Replace</span>
            </button>
          ))}
        </Sheet>
      )}

      {/* blank rule, this player writes it */}
      {choice?.kind === 'write' && (
        <Sheet title={choice.slot === 'personal' ? `${playerById(game, choice.targetId)?.name} drew a blank. You write the rule.` : 'You drew a blank. Write the new Master Rule.'}>
          <p className="m-0 font-semibold text-ink-soft">{choice.slot === 'personal' ? 'Only they have to follow it, until the next Master Master call.' : 'Everyone has to follow it.'}</p>
          <label htmlFor="blank-rule" className="text-xs font-extrabold tracking-[0.14em] text-ink-soft">THE RULE</label>
          <textarea id="blank-rule" rows={3} maxLength={120} value={written} onChange={(e) => setWritten(e.target.value)} className="resize-none rounded-xl border-8 border-paper bg-cream p-3.5 font-serif text-xl font-semibold text-ink" />
          <span className="self-end text-sm font-bold text-ink-soft">{written.length} / 120</span>
          <label className="flex items-center gap-3 rounded-xl bg-paper p-3.5 font-bold">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="h-5 w-5 accent-amber" />
            Save to my custom rules
          </label>
          <button type="button" disabled={!written.trim()} onClick={submitWrite} className="rounded-[14px] bg-amber p-4 text-xl font-extrabold text-wood-dark shadow-[0_5px_0_#a0701f]">{choice.slot === 'personal' ? `Give ${playerById(game, choice.targetId)?.name} this rule` : 'Put it on the table'}</button>
        </Sheet>
      )}

      {/* quick pop up so every phone sees what just happened, tap to close */}
      {notice && (
        <div key={notice.seq} role="status" onClick={() => setDismissed(notice.seq)} className="anim-pop fixed inset-x-6 top-1/3 z-40 mx-auto max-w-sm rounded-2xl border-8 border-paper bg-cream p-5 text-center text-ink shadow-2xl">
          <div className="text-xs font-extrabold tracking-[0.14em] text-berry">{notice.kicker}</div>
          <div className="font-serif text-4xl font-extrabold leading-tight">{notice.title}</div>
          {notice.text && <div className="text-lg font-bold">{notice.text}</div>}
        </div>
      )}
    </Frame>
  )
}
