// every player's phone, the host's included: scores up top, the shared dial, and whatever you have to do below

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { useWakeLock } from '../../../lib/screen'
import RulesDrawer from '../../../platform/RulesDrawer'
import { useSheetMotion } from '../../../platform/sheetMotion'
import { FocusStage, HoldButton, IconSwap } from '../../../ui'
import type { HostTools, ScreenProps } from '../../../platform/types'
import { MAX_PLAYERS, isCaller, isGuesser, nameOf, nextTuner, other, suddenDeath, teamName, tierFor } from '../engine'
import type { Action, GameState, Player } from '../engine'
import Dial from './Dial'
import { useNeedle } from './useNeedle'
import { DANGER, GAME_NAME, PANEL, PRIMARY, SECONDARY, TEAM_COLOR } from './look'
import RulesContent from './RulesContent'
import '../theme.css'
import { shieldTaps } from '../../../platform/tapShield'

type Act = (a: Action) => void

// smaller buttons for the header so the title fits on one line
const HEADER_BTN = 'min-h-11 whitespace-nowrap rounded-md border-2 border-[#f5e6cf] bg-transparent px-3 text-[15px] font-extrabold text-[#f5e6cf]'

// the wood frame every screen sits in
const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="fq-root min-h-[100dvh]">
    <main className="mx-auto flex w-full max-w-md flex-col gap-3.5 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[18px]">{children}</main>
  </div>
)

// a line saying who we're waiting on, with ticking dots
const Waiting = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="m-0 rounded-xl border-2 border-dashed border-[#6b4a2f] p-4 text-center text-[17px] font-extrabold text-[#e8d5b8]">{children}<span className="anim-dots">...</span></p>
)

// a bottom sheet for the menu, it grows out of the menu button and dims the game behind it
const Sheet = ({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) => {
  // the sheet's box and the pop out from the button that opened it
  const { attach, panel } = useSheetMotion()
  return (
    <>
      {/* dims the game behind the sheet, the sheet stays sharp */}
      <FocusStage target={panel} active />
      <div className="fixed inset-0 z-30 flex items-end justify-center bg-[rgba(10,5,2,0.75)]" onClick={onClose}>
        <div ref={attach} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="pop-in flex max-h-[90dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-2xl border-t-4 border-[#ffb547] bg-[#2c1b10] px-4 pb-7 pt-4 font-['Manrope',sans-serif] font-semibold text-[#f5e6cf]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="fq-display m-0 text-[30px] leading-none">{title}</h2>
            <button type="button" onClick={onClose} className={SECONDARY}>Close</button>
          </div>
          {children}
        </div>
      </div>
    </>
  )
}

export default function Screen({ me, code, snap, act, host }: ScreenProps<GameState, Action>) {
  const game = snap?.game ?? null
  const player = game?.players.find((p) => p.id === me)
  // keeps phones awake while the game runs
  useWakeLock(!!game && game.phase !== 'over')
  // every new screen opens at the top, so a small phone never lands half scrolled
  const step = !snap ? 'wait' : !game ? 'lobby' : !player ? 'late' : `${game.round}-${game.phase}`
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step])

  // before the first snapshot lands
  if (!snap) return <Frame><Waiting>Connecting to room {prettyCode(code)}</Waiting></Frame>

  // lobby view for phones while the host sets up
  if (!game) {
    const seated = snap.lobby.some((p) => p.id === me)
    const free = snap.lobby.length < MAX_PLAYERS
    return (
      <Frame>
        <span className="fq-display text-[32px] leading-none">{GAME_NAME}</span>
        <h1 className="fq-display m-0 text-[44px] leading-none text-[#ffb547]">{seated ? "You're in" : free ? 'Not seated yet' : 'Room is full'}</h1>
        <p className="m-0 text-[17px]">{seated ? 'Waiting for the host to pick teams and start.' : free ? 'There is a free seat for the next game.' : 'The host can make space for you.'}</p>
        {/* a phone that showed up mid game asks for its seat again once setup is back */}
        {!seated && free && <button type="button" onClick={() => window.location.reload()} className={PRIMARY}>Take a seat</button>}
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {snap.lobby.map((p) => <li key={p.id} className={`rounded-[10px] border-2 p-3.5 text-lg font-extrabold ${p.id === me ? 'border-[#ffb547] bg-[#3a2414]' : 'border-[#6b4a2f]'}`}>{p.name}{p.id === me ? ' (you)' : ''}</li>)}
        </ul>
      </Frame>
    )
  }

  // someone who joined after the game started, or who the host took out
  if (!player) {
    const removed = game.gone?.some((g) => g.id === me)
    return (
      <Frame>
        <span className="fq-display text-[32px] leading-none">{GAME_NAME}</span>
        <h1 className="fq-display m-0 text-[44px] leading-none text-[#ffb547]">{removed ? 'You left the game' : 'Game in progress'}</h1>
        <p className="m-0 text-[17px]">{removed ? 'The host took you out of this game because your phone dropped out.' : `A game is already going in room ${prettyCode(code)}.`} You'll get a seat when the host goes back to setup.</p>
        <Waiting>Waiting for this game to finish</Waiting>
        {host && <button type="button" onClick={host.toSetup} className={DANGER}>End this game</button>}
      </Frame>
    )
  }

  return <Table game={game} me={player} code={code} act={act} host={host} />
}

function Table({ game, me, code, act, host }: { game: GameState; me: Player; code: string; act: Act; host?: HostTools }) {
  const [rules, setRules] = useState(false)
  const [menu, setMenu] = useState(false)
  const [ending, setEnding] = useState<null | 'again' | 'setup'>(null)
  // host picking a player who left, then confirming
  const [removeOpen, setRemoveOpen] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)

  // closes the menu and forgets any half done choice
  const closeMenu = () => {
    setMenu(false)
    setEnding(null)
    setRemoveOpen(false)
    setRemoving(null)
  }

  // the menu, with host tools on the host's phone
  const menuSheet = menu && (
    <Sheet title={host ? 'Host tools' : 'Menu'} onClose={closeMenu}>
      <div className="fq-face p-3 text-center">
        <div className="text-xs font-extrabold tracking-[0.14em] text-[#c9b394]">ROOM CODE</div>
        <div className="fq-display text-[44px] leading-none tracking-[0.06em] text-[#ffb547]">{prettyCode(code)}</div>
      </div>
      {host && (
        <>
          {/* a phone that died mid turn would hold everyone up */}
          {game.phase !== 'over' && (
            <button type="button" onClick={() => { host.skip(); setMenu(false) }} className={SECONDARY}>
              {game.phase === 'peek' ? 'Skip the clue, it was said out loud' : game.phase === 'guess' ? 'Lock the needle where it is' : game.phase === 'call' ? 'Skip the left or right call' : 'Go to the next card'}
            </button>
          )}
          {/* takes out a player whose phone died, so nobody waits on them */}
          {game.phase !== 'over' && (removeOpen ? (
            <div className="flex flex-col gap-2 rounded-xl border-2 border-[#6b4a2f] p-3">
              <span className="text-lg font-extrabold">Who left?</span>
              <span className="text-[15px] text-[#d8c4a6]">They leave their team and the Tuner turns. If they were the Tuner, this card is dropped and their team goes again with the next Tuner.</span>
              <RemovePicker game={game} me={me.id} selected={removing} onSelect={(id) => { shieldTaps(); setRemoving(id) }} />
              {/* confirm stays in sight at the bottom of the sheet with a full table */}
              <div className="sticky -bottom-7 flex flex-col gap-2 bg-[#2c1b10] pb-7 pt-2">
                {/* removing someone needs a hold */}
                {removing && <HoldButton label={`Hold to remove ${nameOf(game, removing)}`} onConfirm={() => { host.remove(removing); closeMenu() }} wrapClassName="flex w-full" className={`${DANGER} w-full`}>Yes, remove {nameOf(game, removing)}</HoldButton>}
                <button type="button" onClick={() => { setRemoveOpen(false); setRemoving(null) }} className={SECONDARY}>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setRemoveOpen(true) }} className={SECONDARY}>Remove a player who left</button>
          ))}
          {ending === 'again' ? (
            <HoldButton label="Hold to start over" onConfirm={() => { host.playAgain(); closeMenu() }} wrapClassName="flex w-full" className={`${PRIMARY} w-full`}>Yes, start over</HoldButton>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setEnding('again') }} className={SECONDARY}>Play again</button>
          )}
          {ending === 'setup' ? (
            <HoldButton label="Hold to end this game" onConfirm={host.toSetup} wrapClassName="flex w-full" className={`${DANGER} w-full`}>Yes, end this game</HoldButton>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setEnding('setup') }} className={SECONDARY}>End game and go back to setup</button>
          )}
          <p className="m-0 text-sm text-[#d8c4a6]">Your phone runs the game. Keep this page open or everyone waits until you're back.</p>
        </>
      )}
      {!host && <Link to="/" className={`${SECONDARY} flex items-center justify-center no-underline`}>Leave the game</Link>}
    </Sheet>
  )

  return (
    <Frame>
      {/* title, rules and menu */}
      <header className="flex items-center justify-between gap-2">
        <span className="fq-display whitespace-nowrap text-[32px] leading-none">{GAME_NAME}</span>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => setRules(true)} className={HEADER_BTN}>Rules</button>
          <button type="button" onClick={() => setMenu(true)} aria-label={host ? 'Menu and host tools' : 'Menu'} className={HEADER_BTN}>Menu</button>
        </div>
      </header>

      <LeftNotice game={game} />
      <Scores game={game} me={me} />
      {game.phase === 'over' ? <GameOver game={game} me={me} host={host} /> : <Turn key={`${game.round}-${game.phase}`} game={game} me={me} act={act} />}

      {menuSheet}
      <RulesDrawer open={rules} onClose={() => setRules(false)} title={`How to play ${GAME_NAME}`} className="fq-drawer">
        <RulesContent />
      </RulesDrawer>
    </Frame>
  )
}

// everyone at the table, the host can't pick themselves
function RemovePicker({ game, me, selected, onSelect }: { game: GameState; me: string; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {game.players.map((p) => {
        const self = p.id === me
        const on = selected === p.id
        return (
          <button key={p.id} type="button" disabled={self} aria-pressed={on} onClick={() => onSelect(p.id)} style={self ? { opacity: 1 } : undefined}
            className={`flex min-h-[52px] items-center gap-3 rounded-[10px] border-2 px-4 text-left text-lg font-extrabold ${self ? 'border-dashed border-[#6b4a2f] text-[#c9b394]' : on ? 'border-[#ffb547] bg-[#ffb547] text-[#24160e]' : 'border-[#6b4a2f] bg-[#3a2414] text-[#f5e6cf]'}`}>
            <span className="min-w-0 flex-1 break-words">{p.name}{game.mode === 'teams' && <span className="text-[15px]" style={{ color: on ? '#24160e' : TEAM_COLOR[p.team] }}> · {teamName(p.team)}</span>}</span>
            <span className="text-sm font-bold">{self ? 'You' : on ? 'Selected' : ''}</span>
          </button>
        )
      })}
    </div>
  )
}

// a short notice on every phone when the host takes someone out, tap OK or it fades after a few seconds
function LeftNotice({ game }: { game: GameState }) {
  const gone = game.gone ?? []
  // anyone who left before this phone loaded isn't news
  const [seen, setSeen] = useState(gone.length)
  // a new game starts the list over
  if (gone.length < seen) setSeen(gone.length)
  const fresh = gone.filter((g) => g.seq > seen)
  // clears itself after a while
  useEffect(() => {
    if (!fresh.length) return
    const id = window.setTimeout(() => setSeen(gone.length), 6000)
    return () => clearTimeout(id)
  }, [fresh.length, gone.length])
  if (!fresh.length) return null
  return (
    <div role="status" className="fq-in flex items-center gap-3 rounded-xl border-2 border-[#ff7a6b] bg-[#3a2414] px-3.5 py-2.5" data-testid="left-notice">
      <span className="min-w-0 flex-1 break-words text-[17px] font-extrabold text-[#ff7a6b]">{fresh.map((g) => `${g.name} left the game.`).join(' ')}</span>
      <button type="button" onClick={() => setSeen(gone.length)} className={SECONDARY}>OK</button>
    </div>
  )
}

// why a removal ended the game early, in plain words
function endedLine(game: GameState) {
  const e = game.ended
  if (!e) return null
  if (e.why === 'few') return `Only ${game.players.map((p) => p.name).join(' and ')} is left, so the game ended.`
  return e.why === 'alone' ? `${teamName(e.team)} has nobody left to guess.` : `${teamName(e.team)} has nobody left.`
}

// the scoreboard: both teams, or the group total and cards left in co-op
function Scores({ game, me }: { game: GameState; me: Player }) {
  if (game.mode === 'coop') {
    return (
      <div className="flex items-end justify-between text-[16px] font-extrabold">
        <span>Score <span className="fq-display text-[30px] leading-none text-[#ffb547]" data-testid="coop-score">{game.scores[0]}</span></span>
        <span>Cards left <span className="fq-display text-[30px] leading-none" data-testid="cards-left">{game.deckLeft + (game.phase === 'over' || game.phase === 'reveal' ? 0 : 1)}</span></span>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-end justify-between text-[16px] font-extrabold">
        {([0, 1] as const).map((t) => (
          <span key={t} className={t === 1 ? 'text-right' : ''}>
            <span style={{ color: TEAM_COLOR[t] }}>{teamName(t)}</span>{me.team === t ? ' (you)' : ''}{' '}
            <span className="fq-display text-[32px] leading-none" style={{ color: game.active === t && game.phase !== 'over' ? TEAM_COLOR[t] : '#f5e6cf' }} data-testid={`score-${t}`}>{game.scores[t]}</span>
          </span>
        ))}
      </div>
      {/* the goal, or the tie state while both teams sit level at or past it */}
      {suddenDeath(game)
        ? <span className="text-center text-[13px] font-extrabold tracking-[0.1em] text-[#ffb547]" data-testid="goal-line">FIRST TO {game.goal} · TIED, NEXT LEAD WINS</span>
        : <span className="text-center text-[13px] font-extrabold tracking-[0.1em] text-[#c9b394]" data-testid="goal-line">FIRST TO {game.goal}</span>}
    </div>
  )
}

// the clue card in cream, like a label on a tape
function Clue({ game }: { game: GameState }) {
  return (
    <div className="fq-in flex flex-col gap-1 rounded-xl bg-[#f5e6cf] p-3.5 text-[#24160e]">
      <span className="text-sm font-extrabold">{nameOf(game, game.tunerId)}'s clue</span>
      {game.clue
        ? <span className="fq-display break-words text-[40px] leading-none">{game.clue}</span>
        : <span className="text-[20px] font-extrabold leading-tight">Said out loud</span>}
    </div>
  )
}

// a tinted line saying whose turn it is
function Status({ children, tone = '#f5e6cf' }: { children: React.ReactNode; tone?: string }) {
  return <p className="m-0 text-[16px] font-extrabold leading-snug" style={{ color: tone }}>{children}</p>
}

// whatever this phone does in the current step
function Turn({ game, me, act }: { game: GameState; me: Player; act: Act }) {
  const tuner = me.id === game.tunerId
  const team = teamName(game.active)
  const tunerName = nameOf(game, game.tunerId)
  const [left, right] = game.card
  const coop = game.mode === 'coop'
  // the tuner can peek at the target behind a cover any time before the reveal
  const [peek, setPeek] = useState(false)
  const tunerCover = tuner && game.target !== null && (
    <button type="button" onClick={() => setPeek((p) => !p)} aria-pressed={peek} className={SECONDARY}><IconSwap swapKey={String(peek)}>{peek ? 'Close the cover' : 'Open the cover to see the target'}</IconSwap></button>
  )

  if (game.phase === 'peek') {
    if (tuner) return <TunerPeek game={game} act={act} />
    return (
      <>
        <Dial needle={game.needle} target={null} open={false} left={left} right={right} label={`Dial for ${left} to ${right}, target covered`} />
        <Status tone={TEAM_COLOR[game.active]}>{coop ? '' : `${team}'s turn. `}{tunerName} is the Tuner and is looking at the target.</Status>
        <Waiting>Waiting for {tunerName}'s clue</Waiting>
      </>
    )
  }

  if (game.phase === 'guess') {
    if (isGuesser(game, me.id)) return <Guess game={game} act={act} />
    return (
      <>
        <Dial needle={game.needle} target={tuner && peek ? game.target : null} open={tuner && peek} left={left} right={right} label={`Dial for ${left} to ${right}, needle at ${Math.round(game.needle)}`} />
        <Clue game={game} />
        {tuner ? <Status>Your team is turning the needle. Stay quiet, no hints.</Status> : <Status tone={TEAM_COLOR[game.active]}>{team} is turning the needle. Watch it move live.</Status>}
        {tunerCover}
        <Waiting>Waiting for {coop ? 'the group' : team} to lock it in</Waiting>
      </>
    )
  }

  if (game.phase === 'call') {
    const callers = teamName(other(game.active))
    if (isCaller(game, me.id)) {
      return (
        <>
          <Dial needle={game.needle} target={null} open={false} left={left} right={right} label={`Dial for ${left} to ${right}, needle locked at ${Math.round(game.needle)}`} />
          <Clue game={game} />
          <span className="fq-display text-[30px] leading-none" style={{ color: TEAM_COLOR[me.team] }}>{callers}: is the target left or right of their needle?</span>
          <div className="flex gap-3">
            {(['left', 'right'] as const).map((side) => (
              <button key={side} type="button" onClick={() => act({ type: 'call', side })} className="fq-display min-h-[84px] flex-1 rounded-[10px] border-2 border-[#6b4a2f] bg-[#3a2414] text-[36px] leading-none text-[#f5e6cf] shadow-[0_4px_0_rgba(0,0,0,0.35)]">
                {side === 'left' ? 'Left' : 'Right'}
              </button>
            ))}
          </div>
          <Status>A right call is 1 point for you, unless they hit the 4. Anyone on your team can tap.</Status>
        </>
      )
    }
    return (
      <>
        <Dial needle={game.needle} target={tuner && peek ? game.target : null} open={tuner && peek} left={left} right={right} label={`Dial for ${left} to ${right}, needle locked at ${Math.round(game.needle)}`} />
        <Clue game={game} />
        <Status tone={TEAM_COLOR[game.active]}>{team} locked the needle.</Status>
        {tunerCover}
        <Waiting>Waiting for {callers} to call left or right</Waiting>
      </>
    )
  }

  // the reveal
  return <Reveal game={game} me={me} act={act} />
}

// the tuner's private screen: the target behind a cover, the clue box and done
function TunerPeek({ game, act }: { game: GameState; act: Act }) {
  const [open, setOpen] = useState(false)
  const [clue, setClue] = useState('')
  const [left, right] = game.card
  // the card's own words can't be in the clue
  const cardWords = `${left} ${right}`.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3)
  const words = clue.toLowerCase().split(/[^a-z]+/)
  const problem = /\d/.test(clue) ? 'No numbers in the clue.' : words.find((w) => cardWords.includes(w)) ? `"${words.find((w) => cardWords.includes(w))}" is on the card. Pick another word.` : null
  const send = () => !problem && act({ type: 'clue', text: clue })

  return (
    <>
      <div className="rounded-xl bg-[#ff3d2e] px-3.5 py-3 text-[16px] font-extrabold text-[#fff6ea]">You're the Tuner. Only you can see the target. Keep your screen to yourself.</div>
      <Dial needle={game.needle} target={open ? game.target : null} open={open} left={left} right={right} label={open ? `Dial for ${left} to ${right}, target at ${Math.round(game.target ?? 0)}` : `Dial for ${left} to ${right}, target covered`} />
      <button type="button" onClick={() => setOpen((o) => !o)} aria-pressed={open} className={SECONDARY}><IconSwap swapKey={String(open)}>{open ? 'Close the cover' : 'Open the cover to see the target'}</IconSwap></button>
      <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); send() }}>
        <label htmlFor="fq-clue" className="text-[16px] font-extrabold">Your clue (no numbers, no words from the card)</label>
        <input id="fq-clue" value={clue} maxLength={60} autoComplete="off" onChange={(e) => setClue(e.target.value)} aria-invalid={!!problem} aria-describedby="fq-clue-help" className="fq-display min-h-14 w-full rounded-xl border-[3px] border-[#6b4a2f] bg-[#f5e6cf] px-4 text-[28px] leading-none text-[#24160e]" />
        <span id="fq-clue-help" className={`text-[15px] ${problem ? 'font-extrabold text-[#ff7a6b]' : 'text-[#d8c4a6]'}`}>{problem ?? 'You can also say it out loud and tap Done.'}</span>
        <button type="submit" disabled={!!problem} className={`${PRIMARY} disabled:opacity-60`}>Done, close the cover</button>
      </form>
    </>
  )
}

// the guessers' screen: drag the shared needle and lock it in
function Guess({ game, act }: { game: GameState; act: Act }) {
  const [left, right] = game.card
  // stamps every move so the host can drop a late resend
  const send = useCallback((angle: number) => act({ type: 'move', angle, at: Date.now() }), [act])
  const { angle, drag } = useNeedle(game.needle, send)
  const team = game.mode === 'coop' ? 'the group' : teamName(game.active)

  return (
    <>
      <Dial needle={angle} target={null} open={false} left={left} right={right} onDrag={drag} label={`Needle for ${left} to ${right}`} />
      <Clue game={game} />
      <Status>Drag the red needle together, or use the arrow keys. Anyone in {team} can lock it in, except the Tuner.</Status>
      <button type="button" onClick={() => act({ type: 'lock', angle })} className={PRIMARY}>Lock in our guess</button>
    </>
  )
}

// what the points line says
function hitLine(game: GameState) {
  const r = game.result!
  if (game.mode === 'coop') return r.hit === 4 ? 'Bullseye, 3 points' : r.hit ? `${r.points} points` : 'Missed, 0 points'
  return r.hit === 4 ? 'Bullseye, 4' : r.hit ? `${r.hit} points` : 'Missed, 0'
}

// the result card and the extra messages under it
function ResultCards({ game }: { game: GameState }) {
  const r = game.result!
  const team = teamName(r.team)
  const others = teamName(other(r.team))
  const side = r.call === 'left' ? 'Left' : 'Right'
  // what happened with the other team's call
  const callLine = game.mode === 'coop' ? null
    : r.call === null ? `${others} didn't make a left or right call.`
    : r.bonusBlocked ? `${others} called ${side}. The call doesn't count on a bullseye.`
    : r.bonus ? `${others} called ${side}. Right call, +1 for ${others}.`
    : `${others} called ${side}. Wrong call, no point.`
  return (
    <>
      <div className="fq-pop flex flex-col gap-1 rounded-2xl bg-[#ffb547] p-3.5 text-[#24160e]" role="status">
        <span className="fq-display text-[40px] leading-none">{hitLine(game)}</span>
        <span className="text-[16px] font-extrabold">{game.mode === 'coop' ? `Tuner: ${nameOf(game, r.tunerId)}` : `${team} with ${nameOf(game, r.tunerId)} as Tuner`}{r.clue ? `, clue "${r.clue}"` : ', clue said out loud'}</span>
        {callLine && <span className="text-[16px] font-extrabold">{callLine}</span>}
        {r.extraCard && <span className="text-[16px] font-extrabold">A bullseye adds 1 card to the deck.</span>}
      </div>
      {/* explains why a tie at the goal didn't end the game */}
      {suddenDeath(game) && (
        <div className="fq-pop rounded-2xl border-2 border-[#ffb547] p-3.5 text-[17px] font-extrabold leading-snug text-[#ffb547]">
          Tied at the goal, {game.scores[0]} to {game.scores[1]}. Keep playing until one team is ahead.
        </div>
      )}
      {r.catchUp && (
        <div className="fq-pop rounded-2xl border-2 p-3.5 text-[17px] font-extrabold leading-snug" style={{ borderColor: TEAM_COLOR[r.team], color: TEAM_COLOR[r.team] }}>
          {team} hit the 4 and is still behind, so they go again right away. Next Tuner: {nameOf(game, nextTuner(game, r.team))}.
        </div>
      )}
    </>
  )
}

// the reveal: the cover slides open, the points pop in, then anyone moves on
function Reveal({ game, me, act }: { game: GameState; me: Player; act: Act }) {
  const r = game.result!
  const [left, right] = r.card
  // starts closed so the cover visibly slides open
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setOpen(true), 80)
    return () => clearTimeout(id)
  }, [])
  const nextTeam = r.catchUp || game.mode === 'coop' ? r.team : other(r.team)

  return (
    <>
      <Dial needle={r.needle} target={r.target} open={open} left={left} right={right} label={`Revealed dial for ${left} to ${right}, needle at ${Math.round(r.needle)}, target at ${Math.round(r.target)}`} />
      <ResultCards game={game} />
      <Status>Up next: {game.mode === 'coop' ? '' : `${teamName(nextTeam)}, `}{nameOf(game, nextTuner(game, nextTeam))} as Tuner{nextTuner(game, nextTeam) === me.id ? ' (you)' : ''}.</Status>
      <button type="button" onClick={() => act({ type: 'next' })} className={`${PRIMARY} mt-1`}>Next card</button>
    </>
  )
}

// the end: the last reveal, then who won or the group's total and rating
function GameOver({ game, me, host }: { game: GameState; me: Player; host?: HostTools }) {
  const r = game.result
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setOpen(true), 80)
    return () => clearTimeout(id)
  }, [])
  const coop = game.mode === 'coop'
  const total = game.scores[0]
  const early = endedLine(game)

  return (
    <>
      {r && <Dial needle={r.needle} target={r.target} open={open} left={r.card[0]} right={r.card[1]} label={`Final dial, needle at ${Math.round(r.needle)}, target at ${Math.round(r.target)}`} />}
      {r && <ResultCards game={game} />}
      <section className={PANEL}>
        {coop ? (
          <>
            <span className="text-sm font-extrabold tracking-[0.14em] text-[#c9b394]">{early ? 'GAME ENDED EARLY' : 'DECK FINISHED'} · {game.played} {game.played === 1 ? 'CARD' : 'CARDS'}</span>
            <h1 className="fq-display m-0 text-[56px] leading-none text-[#ffb547]">{total} points</h1>
            <span className="fq-display text-[34px] leading-none">{tierFor(total)}</span>
            {early && <span className="text-[17px] font-extrabold">{early}</span>}
          </>
        ) : (
          <>
            <span className="text-sm font-extrabold tracking-[0.14em] text-[#c9b394]">{early ? 'GAME ENDED EARLY' : `GAME OVER · FIRST TO ${game.goal}`}</span>
            {early && <span className="text-[17px] font-extrabold">{early}</span>}
            <h1 className="fq-display m-0 text-[56px] leading-none" style={{ color: TEAM_COLOR[game.winner!] }}>{teamName(game.winner!)} wins</h1>
            <span className="text-[17px] font-extrabold">{game.scores[0]} to {game.scores[1]}{me.team === game.winner ? '. Your team won.' : ''}</span>
          </>
        )}
      </section>
      {host ? (
        <div className="flex flex-col gap-2">
          {/* hidden when removals left too few players, back to setup is the way on */}
          {host.canPlayAgain && <button type="button" onClick={host.playAgain} className={PRIMARY}>Play again</button>}
          <button type="button" onClick={host.toSetup} className={SECONDARY}>Back to setup</button>
        </div>
      ) : <Waiting>Waiting for the host to start the next game</Waiting>}
    </>
  )
}
