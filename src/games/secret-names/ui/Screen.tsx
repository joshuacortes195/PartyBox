// every player's phone, the host's included: scoreboard and clue up top, then the board or the key below

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { useWakeLock } from '../../../lib/screen'
import RulesDrawer from '../../../platform/RulesDrawer'
import { useSheetMotion } from '../../../platform/sheetMotion'
import { FocusStage, HoldButton } from '../../../ui'
import type { HostTools, ScreenProps } from '../../../platform/types'
import { BOARD_SIZE, canPlayAgain, clueProblem, isGiver, maxGuesses, nameOf, other, playerById, wordsFor, wordsLeft } from '../engine'
import type { Action, GameState, Kind, Player, SnEvent, Squad } from '../engine'
import { GAME_NAME, KIND_NAME, SQUAD_NAME } from '../words'
import { CARD_BG, CARD_FG, DANGER, KIND_FILL, PANEL, PRIMARY, SECONDARY, SQUAD_COLOR, wordStyle } from './look'
import RulesContent from './RulesContent'
import '../theme.css'
import { shieldTaps } from '../../../platform/tapShield'

type Act = (a: Action) => void

// smaller buttons for the header so the title fits on one line
const HEADER_BTN = 'min-h-11 whitespace-nowrap rounded-md border-2 border-[#f1eedf] bg-transparent px-3.5 text-[15px] font-bold text-[#f1eedf]'

// the olive frame every screen sits in, a slimmer side gutter on small phones so the board words have room
const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="sn-root min-h-[100dvh]">
    <main className="mx-auto flex w-full max-w-md flex-col gap-3 px-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[18px] min-[380px]:px-3.5">{children}</main>
  </div>
)

// a line saying who we're waiting on, with ticking dots
const Waiting = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="m-0 rounded-[10px] border-2 border-dashed border-[#6b705a] p-4 text-center text-[17px] font-bold text-[#c9c4ad]">{children}<span className="anim-dots">...</span></p>
)

// a bottom sheet for menus and confirms
// a bottom sheet for the menu, it grows out of the menu button and dims the game behind it
const Sheet = ({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) => {
  // the sheet's box and the pop out from the button that opened it
  const { attach, panel } = useSheetMotion()
  return (
    <>
      {/* dims the game behind the sheet, the sheet stays sharp */}
      <FocusStage target={panel} active />
      <div className="fixed inset-0 z-30 flex items-end justify-center bg-[rgba(10,12,6,0.75)]" onClick={onClose}>
        <div ref={attach} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="pop-in flex max-h-[90dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-2xl border-t-4 border-[#f1eedf] bg-[#1d2116] px-4 pb-7 pt-4 font-['Barlow',sans-serif] text-[#f1eedf]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="m-0 font-['Oswald',sans-serif] text-2xl font-bold">{title}</h2>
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
  const player = game ? playerById(game, me) : undefined
  // keeps phones awake while the game runs
  useWakeLock(!!game && game.phase !== 'over')

  // before the first snapshot lands
  if (!snap) return <Frame><Waiting>Connecting to room {prettyCode(code)}</Waiting></Frame>

  // lobby view for phones while the host sets up
  if (!game) {
    const seated = snap.lobby.some((p) => p.id === me)
    return (
      <Frame>
        <span className="sn-head text-[22px] font-bold">{GAME_NAME}</span>
        <h1 className="sn-head m-0 text-3xl font-bold">{seated ? "You're in" : 'Room is full'}</h1>
        <p className="m-0 text-[17px] text-[#c9c4ad]">{seated ? 'Waiting for the host to pick the squads and start. 4 to 12 players.' : 'The host can make space for you.'}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {snap.lobby.map((p) => <li key={p.id} className={`rounded-lg p-3.5 text-lg font-bold ${p.id === me ? 'border-2 border-[#f1eedf] bg-[#1d2116]' : 'bg-[#1d2116]'}`}>{p.name}{p.id === me ? ' (you)' : ''}</li>)}
        </ul>
      </Frame>
    )
  }

  // the host took this phone out of the game
  if (!player && game.gone?.some((p) => p.id === me)) {
    return (
      <Frame>
        <Waiting>The host took you out of this game. You'll get a seat when the host goes back to setup</Waiting>
      </Frame>
    )
  }

  // someone who joined after the game started
  if (!player) {
    return (
      <Frame>
        <Waiting>A game is already going. You'll get a seat when the host goes back to setup</Waiting>
        {host && <button type="button" onClick={host.toSetup} className={DANGER}>End this game</button>}
      </Frame>
    )
  }

  return <Table game={game} me={player} code={code} act={act} host={host} />
}

function Table({ game, me, code, act, host }: { game: GameState; me: Player; code: string; act: Act; host?: HostTools }) {
  const [rules, setRules] = useState(false)
  const [menu, setMenu] = useState(false)
  const [confirm, setConfirm] = useState<null | 'again' | 'setup'>(null)
  // host picking a player who left, then confirming
  const [removeOpen, setRemoveOpen] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const giver = isGiver(game, me.id)

  // a new step (new turn, guessing starts, game over, new board) opens at the top so nobody lands half scrolled
  const step = `${game.phase}-${game.turn}-${game.words[0]}`
  useEffect(() => { window.scrollTo(0, 0) }, [step])

  // closes the menu and forgets any half done choice
  const closeMenu = () => {
    setMenu(false)
    setConfirm(null)
    setRemoveOpen(false)
    setRemoving(null)
  }

  // the menu: room code, squads, and host tools on the host's phone
  const menuSheet = menu && (
    <Sheet title={host ? 'Host tools' : 'Menu'} onClose={closeMenu}>
      {/* the code and squads step aside while the host picks who left, so the list starts at the top */}
      {!removeOpen && (
        <>
          <div className="rounded-lg bg-[#2f3524] p-3 text-center">
            <div className="text-xs font-bold tracking-[0.14em] text-[#c9c4ad]">ROOM CODE</div>
            <div className="sn-head font-['Oswald',sans-serif] text-4xl font-bold tracking-[0.06em]">{prettyCode(code)}</div>
          </div>
          <Squads game={game} me={me.id} />
        </>
      )}
      {host && (
        <>
          {/* a guesser whose phone died would hold the turn up */}
          {(game.phase === 'guess' || game.phase === 'freeReveal') && <button type="button" onClick={() => { host.skip(); setMenu(false) }} className={SECONDARY}>End this turn now</button>}
          {/* takes out a player whose phone is gone, so nobody waits on them */}
          {game.phase !== 'over' && (removeOpen ? (
            <div className="flex flex-col gap-2 rounded-lg border-2 border-[#6b705a] p-3">
              <span className="sn-head text-xl font-bold">Who left?</span>
              <span className="text-[15px] text-[#c9c4ad]">A Guesser just leaves their squad. A Clue giver is replaced by the next player on that squad. If a squad has nobody left to guess, the other squad wins.</span>
              <RemovePicker game={game} me={me.id} selected={removing} onSelect={(id) => { shieldTaps(); setRemoving(id) }} />
              {/* confirm stays in sight at the bottom of the sheet with 12 players */}
              <div className="sticky -bottom-7 flex flex-col gap-2 bg-[#1d2116] pb-7 pt-2">
                {/* removing someone needs a hold */}
                {removing && <HoldButton label={`Hold to remove ${nameOf(game, removing)}`} onConfirm={() => { host.remove(removing); closeMenu() }} wrapClassName="flex w-full" className={`${DANGER} w-full`}>Yes, remove {nameOf(game, removing)}</HoldButton>}
                <button type="button" onClick={() => { setRemoveOpen(false); setRemoving(null) }} className={SECONDARY}>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setRemoveOpen(true) }} className={SECONDARY}>Remove a player who left</button>
          ))}
          {!canPlayAgain(game) ? null : confirm === 'again' ? (
            <HoldButton label="Hold to deal a new board" onConfirm={() => { act({ type: 'again' }); setMenu(false); setConfirm(null) }} wrapClassName="flex w-full" className={`${PRIMARY} w-full`}>Yes, deal a new board</HoldButton>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setConfirm('again') }} className={SECONDARY}>Play again on a new board</button>
          )}
          {confirm === 'setup' ? (
            <HoldButton label="Hold to end this game" onConfirm={host.toSetup} wrapClassName="flex w-full" className={`${DANGER} w-full`}>Yes, end this game</HoldButton>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setConfirm('setup') }} className={SECONDARY}>End game and go back to setup</button>
          )}
          <p className="m-0 text-sm text-[#c9c4ad]">Your phone runs the game. Keep this page open or everyone waits until you're back.</p>
        </>
      )}
      {!host && <Link to="/" className={`${SECONDARY} flex items-center justify-center no-underline`}>Leave the game</Link>}
    </Sheet>
  )

  return (
    <Frame>
      {/* title, rules and menu */}
      <header className="flex items-center justify-between gap-2">
        <span className="sn-head whitespace-nowrap text-2xl font-bold">{GAME_NAME}</span>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => setRules(true)} className={HEADER_BTN}>Rules</button>
          <button type="button" onClick={() => setMenu(true)} aria-label={host ? 'Menu and host tools' : 'Menu'} className={HEADER_BTN}>Menu</button>
        </div>
      </header>

      <Scoreboard game={game} />

      {/* the last move, in the page flow so it never covers anything */}
      {game.phase !== 'over' && <News game={game} me={me.id} />}

      {game.phase === 'over' ? (
        <GameOver game={game} me={me} act={act} host={host} />
      ) : (
        <>
          <ClueBar game={game} />
          {giver ? <GiverView key={`${game.starter}-${game.words[0]}`} game={game} me={me} act={act} /> : <GuesserView key={`${game.turn}-${game.seq}`} game={game} me={me} act={act} />}
          <span className="text-sm font-bold" style={{ color: SQUAD_COLOR[me.squad] }}>You're on the {SQUAD_NAME[me.squad]}, {giver ? 'Clue giver' : 'Guesser'}</span>
        </>
      )}

      {menuSheet}
      <RulesDrawer open={rules} onClose={() => setRules(false)} title={`How to play ${GAME_NAME}`} className="sn-drawer">
        <RulesContent />
      </RulesDrawer>
    </Frame>
  )
}

// the host picks who left, themselves greyed out
function RemovePicker({ game, me, selected, onSelect }: { game: GameState; me: string; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {game.players.map((p) => {
        const mine = p.id === me
        const on = selected === p.id
        const role = isGiver(game, p.id) ? 'Clue giver' : 'Guesser'
        return (
          <button key={p.id} type="button" disabled={mine} aria-pressed={on} onClick={() => onSelect(p.id)} style={mine ? { opacity: 1 } : { borderLeft: `6px solid ${SQUAD_COLOR[p.squad]}` }}
            className={`flex min-h-[52px] items-center gap-3 rounded-lg px-4 text-left text-lg font-bold ${mine ? 'border-2 border-dashed border-[#6b705a] text-[#a6a28c]' : on ? 'border-2 border-[#f1eedf] bg-[#f1eedf] text-[#1d1a10]' : 'border-2 border-[#6b705a] bg-[#2f3524] text-[#f1eedf]'}`}>
            <span className="min-w-0 flex-1 truncate">{p.name}{mine ? ' (you)' : ''}</span>
            <span className="shrink-0 text-sm font-medium">{mine ? 'You' : on ? 'Selected' : `${SQUAD_NAME[p.squad].split(' ')[0]} ${role}`}</span>
          </button>
        )
      })}
    </div>
  )
}

// who is on which squad, with the clue givers marked
function Squads({ game, me }: { game: GameState; me: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {(['orange', 'teal'] as Squad[]).map((q) => (
        <div key={q} className="flex flex-col gap-1 rounded-lg bg-[#2f3524] p-2.5" style={{ borderTop: `4px solid ${SQUAD_COLOR[q]}` }}>
          <span className="text-sm font-bold" style={{ color: SQUAD_COLOR[q] }}>{SQUAD_NAME[q]}</span>
          {game.players.filter((p) => p.squad === q).map((p) => (
            <span key={p.id} className="truncate text-[15px] font-bold">{p.name}{p.id === me ? ' (you)' : ''}{game.givers[q] === p.id ? ' · clues' : ''}</span>
          ))}
        </div>
      ))}
    </div>
  )
}

// the squad acting right now, during a free reveal that's the flagger's squad, not the flagged one
const acting = (game: GameState): Squad => (game.phase === 'freeReveal' ? other(game.turn) : game.turn)

// words left per squad, the squad acting right now gets a marker
function Scoreboard({ game }: { game: GameState }) {
  return (
    <section aria-label="Words left" className="flex gap-2">
      {(['orange', 'teal'] as Squad[]).map((q) => {
        const up = game.phase !== 'over' && acting(game) === q
        return (
          <div key={q} className="flex-1 rounded-lg px-3 py-2" style={{ background: KIND_FILL[q].bg, color: KIND_FILL[q].fg, boxShadow: up ? '0 0 0 3px #2f3524, 0 0 0 6px #f1eedf' : undefined }}>
            <div className="flex justify-between gap-1 text-[13px] font-bold"><span>{SQUAD_NAME[q]}</span>{up && <span>Up now</span>}</div>
            <div className="sn-head text-[30px] font-bold leading-none">{wordsLeft(game, q)} left</div>
          </div>
        )
      })}
    </section>
  )
}

// the radio icon in the clue bar
const RadioIcon = ({ color }: { color: string }) => (
  <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" className="shrink-0">
    <rect x="5" y="9" width="20" height="17" rx="3" fill="none" stroke={color} strokeWidth="2.5" />
    <path d="M10 9 L20 2" stroke={color} strokeWidth="2.5" />
    <circle cx="12" cy="17" r="3" fill={color} />
  </svg>
)

// the current clue and how many guesses are left, or who we're waiting on
function ClueBar({ game }: { game: GameState }) {
  const color = SQUAD_COLOR[acting(game)]
  const giverName = nameOf(game, game.givers[game.turn])
  const max = maxGuesses(game.clue)
  return (
    <div role="status" className="flex items-center gap-3 rounded-[10px] bg-[#1d2116] px-3.5 py-2.5" style={{ border: `2px solid ${color}` }}>
      <RadioIcon color={color} />
      {game.phase === 'guess' && game.clue ? (
        <>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] text-[#c9c4ad]">Clue from {nameOf(game, game.clue.by)}</div>
            <div className="sn-head break-words text-[26px] font-bold leading-[1.05]">{game.clue.word} {game.clue.number}</div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-[13px] text-[#c9c4ad]">Guesses left</div>
            <div className="sn-head text-[22px] font-bold">{max === null ? 'No limit' : `${max - game.guessesMade} of ${max}`}</div>
          </div>
        </>
      ) : game.phase === 'freeReveal' ? (
        <div className="flex-1 text-[17px] font-bold">{nameOf(game, game.flagger)} flagged the clue and is turning over one {SQUAD_NAME[other(game.turn)]} word for free</div>
      ) : (
        <div className="flex-1 text-[17px] font-bold">Waiting for {giverName}, the {SQUAD_NAME[game.turn]} Clue giver, to send a clue</div>
      )}
    </div>
  )
}

// one face down or face up card on the public board
function Card({ word, kind, selected, onPick }: { word: string; kind: Kind | null; selected?: boolean; onPick?: () => void }) {
  const fill = kind ? KIND_FILL[kind] : { bg: CARD_BG, fg: CARD_FG }
  const style: React.CSSProperties = { background: fill.bg, color: fill.fg, ...wordStyle(word), outline: selected ? '4px solid #ffd23f' : undefined, outlineOffset: selected ? 1 : undefined }
  const cls = `sn-head flex min-h-[64px] items-center justify-center rounded-md px-0.5 text-center font-bold uppercase leading-tight [overflow-wrap:anywhere] ${kind ? 'sn-flip' : ''}`
  const label = kind ? `${word}, ${KIND_NAME[kind]}` : word
  if (!onPick) return <div data-word className={cls} style={style} aria-label={label} role="img">{kind === 'trap' ? <span>{word}<br />TRAP</span> : word}</div>
  return <button data-word type="button" aria-pressed={!!selected} aria-label={label} onClick={onPick} className={cls} style={style}>{word}</button>
}

// the guessers' board, tapping only works for the squad whose turn it is
function Board({ game, selected, onSelect }: { game: GameState; selected?: number | null; onSelect?: (i: number) => void }) {
  return (
    <div data-board className="grid grid-cols-5 gap-[5px]">
      {game.words.map((w, i) => (
        <Card key={`${i}-${game.revealed[i] ?? 'down'}`} word={w} kind={game.revealed[i]} selected={selected === i} onPick={onSelect && game.revealed[i] === null ? () => onSelect(i) : undefined} />
      ))}
    </div>
  )
}

// what a guesser sees and does
function GuesserView({ game, me, act }: { game: GameState; me: Player; act: Act }) {
  const [sel, setSel] = useState<number | null>(null)
  const mine = game.phase === 'guess' && game.turn === me.squad
  const max = maxGuesses(game.clue)

  return (
    <>
      <Board game={game} selected={mine ? sel : null} onSelect={mine ? setSel : undefined} />
      {mine ? (
        // a fixed action bar: the confirm row always sits above end our turn, so nothing slides under a finger
        <div className="flex flex-col gap-2 rounded-[10px] bg-[#1d2116] p-3">
          <span className="truncate text-[17px] font-bold">{sel === null ? 'Tap a word on the board' : `Guess ${game.words[sel].toUpperCase()}?`}</span>
          <div className="flex gap-2">
            <button type="button" disabled={sel === null} onClick={() => { if (sel !== null) { act({ type: 'guess', index: sel }); setSel(null) } }} className={`${PRIMARY} min-w-0 flex-[2] truncate`}>{sel === null ? 'Pick a word first' : `Guess ${game.words[sel].toUpperCase()}`}</button>
            <button type="button" disabled={sel === null} onClick={() => setSel(null)} className={`${SECONDARY} flex-1`}>Cancel</button>
          </div>
          <button type="button" disabled={game.guessesMade < 1} onClick={() => act({ type: 'endTurn' })} className={SECONDARY}>{game.guessesMade < 1 ? 'End our turn (make 1 guess first)' : 'End our turn'}</button>
          <span className="text-sm text-[#c9c4ad]">{max === null ? 'No limit on guesses for this clue.' : `Up to ${max} guesses for this clue.`}</span>
        </div>
      ) : game.phase === 'guess' ? (
        <Waiting>{SQUAD_NAME[game.turn]} is guessing</Waiting>
      ) : game.phase === 'clue' && game.turn === me.squad ? (
        <span className="text-sm text-[#c9c4ad]">Your Clue giver is thinking. You'll be able to guess once the clue comes in.</span>
      ) : null}
    </>
  )
}

// a clue giver's key: framed cells, a frame in the owner's color, filled in once found
// tight gaps and a 2px frame so the longest words fit on one line on a 360 wide phone
function KeyGrid({ game, pick, selected, onPick, ringTrap }: { game: GameState; pick?: (i: number) => boolean; selected?: number | null; onPick?: (i: number) => void; ringTrap?: boolean }) {
  return (
    <div data-key-grid className="grid grid-cols-5 gap-[3px] rounded-lg bg-[#1d2116] p-[3px]">
      {game.words.map((w, i) => {
        const kind = game.key[i]
        const found = game.revealed[i] !== null
        const edge = KIND_FILL[kind].bg
        const can = !!pick?.(i)
        const style: React.CSSProperties = {
          border: `2px solid ${edge}`,
          background: found || kind === 'trap' ? KIND_FILL[kind].bg : CARD_BG,
          color: found || kind === 'trap' ? KIND_FILL[kind].fg : CARD_FG,
          opacity: found && !ringTrap ? 0.55 : 1,
          ...wordStyle(w),
          outline: selected === i ? '4px solid #ffd23f' : ringTrap && kind === 'trap' ? '3px solid #f1eedf' : undefined,
          outlineOffset: 1,
        }
        const body = (
          <>
            {/* a stripe in the owner's color so it reads at a glance */}
            <span aria-hidden="true" className="h-1.5 rounded-sm" style={{ background: kind === 'trap' ? '#f1eedf' : edge }} />
            <span data-word className="[overflow-wrap:anywhere]">{w}</span>
          </>
        )
        const label = `${w}, ${KIND_NAME[kind]}${found ? ', already turned over' : ''}`
        const cls = 'sn-head flex min-h-[64px] flex-col justify-between gap-0.5 rounded-[3px] px-0 py-1 text-center font-bold uppercase leading-tight'
        if (can && onPick) return <button key={i} type="button" aria-pressed={selected === i} aria-label={label} onClick={() => onPick(i)} className={cls} style={style}>{body}</button>
        return <div key={i} role="img" aria-label={label} className={cls} style={{ ...style, ...(pick && !can ? { filter: 'saturate(.4)' } : null) }}>{body}</div>
      })}
    </div>
  )
}

// what each frame color means
const KeyLegend = () => (
  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-[#c9c4ad]">
    <span><b className="text-[#ff7a1a]">Orange</b> and <b className="text-[#2aa6a1]">Teal</b> frames: each squad's words</span>
    <span>Grey: Bystander</span>
    <span>Black: the Trap, lose on the spot</span>
    <span>Faded: already turned over</span>
  </div>
)

// what a clue giver sees: the key behind a privacy cover, the clue box, the flag button
function GiverView({ game, me, act }: { game: GameState; me: Player; act: Act }) {
  const [open, setOpen] = useState(false)
  const [flagging, setFlagging] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const myTurn = game.turn === me.squad
  const theirs = other(me.squad)
  const freeMine = game.phase === 'freeReveal' && game.flagger === me.id

  return (
    <>
      {/* the key, only after the privacy gate */}
      {!open || game.key.length === 0 ? (
        <>
          <section className="sn-in flex flex-col gap-3 rounded-lg border-2 border-[#f1eedf] bg-[#1d2116] p-4" style={{ boxShadow: '6px 6px 0 #0b0d07' }}>
            <h2 className="sn-head m-0 text-[28px] font-bold leading-tight">Key card, Clue givers only</h2>
            <p className="m-0 text-[17px] leading-snug">You're the Clue giver for the <b style={{ color: SQUAD_COLOR[me.squad] }}>{SQUAD_NAME[me.squad]}</b>. The key shows which words are whose and where the Trap is.</p>
            <p className="m-0 text-[17px] font-bold">Turn your phone away from the guessers first.</p>
            {game.key.length === 0 ? <Waiting>Getting the key from the host</Waiting> : <button type="button" onClick={() => setOpen(true)} className={DANGER}>Show me the key</button>}
          </section>
          <Board game={game} />
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[15px] font-bold">Key view, Clue givers only</span>
            <button type="button" onClick={() => { setOpen(false); setSel(null) }} className={`${SECONDARY} shrink-0 whitespace-nowrap`}>Cover the key</button>
          </div>
          <KeyGrid game={game} pick={freeMine ? (i) => game.revealed[i] === null && game.key[i] === me.squad : undefined} selected={sel} onPick={setSel} />
          <KeyLegend />
        </>
      )}

      {/* free reveal after a flag */}
      {freeMine && (
        <section className={PANEL} style={{ border: `2px solid ${SQUAD_COLOR[me.squad]}` }}>
          <h2 className="sn-head m-0 text-[22px] font-bold">Pick one of your words to turn over for free</h2>
          {!open ? (
            <span className="text-[15px] text-[#c9c4ad]">Open the key above, then tap one of your own face down words.</span>
          ) : sel === null ? (
            <span className="text-[15px] text-[#c9c4ad]">Tap one of your own face down words on the key.</span>
          ) : (
            <button type="button" onClick={() => { act({ type: 'freeReveal', index: sel }); setSel(null) }} className={PRIMARY}>Turn over {game.words[sel].toUpperCase()}</button>
          )}
        </section>
      )}

      {/* the clue box for the squad whose turn it is */}
      {game.phase === 'clue' && myTurn && <ClueBox game={game} act={act} />}
      {game.phase === 'clue' && !myTurn && <Waiting>{nameOf(game, game.givers[theirs])} is giving the {SQUAD_NAME[theirs]} a clue</Waiting>}

      {/* waiting while our own guessers guess */}
      {game.phase === 'guess' && myTurn && <Waiting>Your guessers are guessing</Waiting>}

      {/* the other squad is guessing, we can flag a clue that broke the rules */}
      {game.phase === 'guess' && !myTurn && (
        <section className={PANEL}>
          <span className="text-[15px] text-[#c9c4ad]">{SQUAD_NAME[theirs]} is guessing. If their clue broke the rules, flag it.</span>
          <button type="button" onClick={() => { shieldTaps(); setFlagging(true) }} className={SECONDARY}>Flag the clue</button>
        </section>
      )}
      {game.phase === 'freeReveal' && !freeMine && <Waiting>{nameOf(game, game.flagger)} is picking a word to turn over</Waiting>}

      {flagging && game.phase === 'guess' && (
        <Sheet title="Flag the clue?" onClose={() => setFlagging(false)}>
          <p className="m-0 text-[17px] leading-snug">Do this if the {SQUAD_NAME[theirs]} clue broke the rules. Their turn ends now, then you pick one of your own words on the key and turn it over for free.</p>
          {/* the sheet's close button backs out, so there's no second cancel here */}
          <button type="button" onClick={() => { act({ type: 'flag' }); setFlagging(false) }} className={DANGER}>Yes, flag the clue</button>
        </Sheet>
      )}
    </>
  )
}

// one word and a number, checked before it goes out
function ClueBox({ game, act }: { game: GameState; act: Act }) {
  const [word, setWord] = useState('')
  const [num, setNum] = useState<number | null>(null)
  const problem = word.trim() ? clueProblem(game, word, num ?? 1) : null
  const ready = !!word.trim() && num !== null && !problem
  const clean = word.trim().toUpperCase()

  return (
    <form className="sn-in flex flex-col gap-2.5 rounded-[14px] bg-[#1d2116] p-3.5" style={{ border: `2px solid ${SQUAD_COLOR[game.turn]}` }}
      onSubmit={(e) => { e.preventDefault(); if (ready) act({ type: 'clue', word: clean, number: num! }) }}>
      <label htmlFor="sn-clue" className="text-[15px] font-bold">Your clue, one word</label>
      <input id="sn-clue" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={30}
        aria-invalid={!!problem} aria-describedby="sn-clue-problem"
        className="sn-head min-h-[52px] rounded-lg border-0 bg-[#e9e4cc] px-3.5 text-[26px] font-bold uppercase text-[#1d1a10]" />
      <p id="sn-clue-problem" role="alert" className="m-0 min-h-0 text-[15px] font-bold text-[#ffb27a]">{problem}</p>
      {/* how many words go with the clue */}
      <span id="sn-num" className="text-[15px] font-bold">How many words</span>
      <div role="group" aria-labelledby="sn-num" className="grid grid-cols-5 gap-2">
        {Array.from({ length: 10 }, (_, n) => (
          <button key={n} type="button" aria-pressed={num === n} onClick={() => setNum(n)}
            className={`sn-head h-11 rounded-full border-2 text-lg font-bold ${num === n ? 'border-[#f1eedf] bg-[#f1eedf] text-[#1d1a10]' : 'border-[#6b705a] text-[#f1eedf]'}`}>{n}</button>
        ))}
      </div>
      <span className="text-[13px] text-[#c9c4ad]">Your guessers get the number plus one guesses. 0 means no limit.</span>
      <button type="submit" disabled={!ready} className={DANGER + ' disabled:bg-[#5b604c] disabled:text-[#c9c4ad]'}>{ready ? `Send ${clean} ${num}` : num === null && word.trim() && !problem ? 'Pick a number' : 'Send the clue'}</button>
    </form>
  )
}

// the end: who won, why, and the whole key with the trap ringed
function GameOver({ game, me, act, host }: { game: GameState; me: Player; act: Act; host?: HostTools }) {
  const w = game.winner!
  const loser = other(w)
  // the last player the host took out, for a game that ended that way
  const left = [...game.events].reverse().find((e) => e.k === 'left')
  const why = game.winReason === 'trap' && game.trapIndex !== null
    ? `${SQUAD_NAME[loser]} picked the Trap: ${game.words[game.trapIndex].toUpperCase()}.`
    : game.winReason === 'left'
      ? `${left ? `${nameOf(game, left.by)} left the game. ` : ''}${SQUAD_NAME[loser]} has nobody left to guess.`
      : `${SQUAD_NAME[w]} has all ${wordsFor(game, w)} of its words turned over.`
  const again = canPlayAgain(game)
  return (
    <>
      <section className="sn-in flex flex-col gap-1 rounded-lg p-4" style={{ background: KIND_FILL[w].bg, color: KIND_FILL[w].fg }}>
        <h2 className="sn-head m-0 text-[42px] font-bold leading-none">{SQUAD_NAME[w]} wins</h2>
        <span className="text-[17px] font-bold">{why}</span>
        <span className="text-[15px] font-bold">{me.squad === w ? 'Your squad won.' : 'Your squad lost.'}</span>
      </section>
      {game.key.length === BOARD_SIZE ? <KeyGrid game={game} ringTrap /> : <Board game={game} />}
      <span className="text-sm text-[#c9c4ad]">The whole key is shown now the game is over. Ringed: the Trap.</span>
      {host ? (
        <div className="flex gap-2.5">
          {again && <button type="button" onClick={() => act({ type: 'again' })} className={`${PRIMARY} flex-1`}>Play again</button>}
          <button type="button" onClick={host.toSetup} className={`${SECONDARY} min-h-14 flex-1`}>Back to setup</button>
        </div>
      ) : (
        <Waiting>Waiting for the host to start the next game</Waiting>
      )}
      {host && (again
        ? <span className="text-sm text-[#c9c4ad]">Play again deals a new board and the {SQUAD_NAME[other(game.starter)]} starts. Back to setup lets you change the squads.</span>
        : <span className="text-sm text-[#c9c4ad]">Each squad needs 2 players for a new board. Go back to setup to change the squads.</span>)}
    </>
  )
}

// one toast line in plain words
function toastText(game: GameState, e: SnEvent, me: string): { text: string; color: string } {
  const who = (id: string) => (id === me ? 'You' : nameOf(game, id))
  const word = (i: number) => game.words[i].toUpperCase()
  switch (e.k) {
    case 'clue': return { text: `New clue for the ${SQUAD_NAME[e.squad]}: ${e.word} ${e.number}`, color: SQUAD_COLOR[e.squad] }
    case 'guess': {
      const what = e.kind === e.squad ? (e.by === me ? 'your own word' : 'their own word') : e.kind === 'bystander' ? 'a Bystander' : e.kind === 'trap' ? 'the Trap' : `${/^[AEIOU]/.test(SQUAD_NAME[e.kind as Squad]) ? 'an' : 'a'} ${SQUAD_NAME[e.kind as Squad]} word`
      const tail = e.kind === 'trap' ? '' : e.endsTurn ? ' Turn ends.' : ''
      return { text: `${who(e.by)} picked ${word(e.index)}: ${what}.${tail}`, color: e.kind === 'trap' ? '#f1eedf' : KIND_FILL[e.kind].bg }
    }
    case 'end': return { text: `${SQUAD_NAME[e.squad]} ended its turn.`, color: '#f1eedf' }
    case 'flag': return { text: `${who(e.by)} flagged the ${SQUAD_NAME[e.squad]} clue. Their turn is over.`, color: '#ffb27a' }
    case 'free': return { text: `${who(e.by)} turned over ${word(e.index)} for free.`, color: SQUAD_COLOR[e.squad] }
    case 'win': return { text: `${SQUAD_NAME[e.squad]} wins.`, color: SQUAD_COLOR[e.squad] }
    // the host took someone out, and who gives the clues now if it was the clue giver
    case 'left': {
      const q = SQUAD_NAME[e.squad].split(' ')[0]
      const next = !e.giver ? '' : e.giver === me ? ` You're the new ${q} Clue giver.` : ` ${nameOf(game, e.giver)} is the new ${q} Clue giver.`
      return { text: `${nameOf(game, e.by)} left the game.${next}`, color: '#f1eedf' }
    }
  }
}

// the last move in one line under the scoreboard, it keeps its room so nothing below jumps around
function News({ game, me }: { game: GameState; me: string }) {
  const e = game.events.at(-1)
  const t = e && e.k !== 'win' ? toastText(game, e, me) : null
  return (
    <div role="status" aria-live="polite" className="flex min-h-11 items-center rounded-md bg-[#0b0d07] px-3 py-1 text-[14px] font-bold leading-[1.25]" style={{ borderLeft: `6px solid ${t?.color ?? '#6b705a'}` }}>
      {t ? <span key={e!.seq} className="sn-toast">{t.text}</span> : <span className="text-[#c9c4ad]">No moves yet on this board.</span>}
    </div>
  )
}
