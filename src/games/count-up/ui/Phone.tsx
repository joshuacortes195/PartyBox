// every player's phone, the host's included: focus, the pile, your hand, mistakes and the end

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { useSoundOn, useSoundOnChange } from '../../../lib/sound'
import { useWakeLock } from '../../../lib/screen'
import RulesDrawer from '../../../platform/RulesDrawer'
import { FocusStage, HoldButton, IconSwap, useOriginFrom } from '../../../ui'
import type { HostTools, ScreenProps } from '../../../platform/types'
import { playerById } from '../engine'
import type { Action, GameState, Held, Player } from '../engine'
import RulesContent from './RulesContent'
import { Panel, Space } from './Space'
import { shieldTaps } from '../../../platform/tapShield'

export default function Phone({ me, code, snap, act, host }: ScreenProps<GameState, Action>) {
  const game = snap?.game ?? null
  const player = game ? playerById(game, me) : undefined
  // jumps back to the top whenever the screen changes (lobby, focus, play, the end)
  const phase = !snap ? 'wait' : !game ? 'lobby' : game.phase
  useEffect(() => { window.scrollTo(0, 0) }, [phase])

  // still waiting on the host
  if (!snap) return <Space><Waiting text={`Connecting to room ${prettyCode(code)}`} /></Space>
  // in the lobby before the host starts
  if (!game) {
    const seated = snap.lobby.some((p) => p.id === me)
    // no seat yet: either the room is full or the seat is on its way
    const full = snap.lobby.length >= 4
    return (
      <Space>
        <h1 className="m-0 text-4xl font-extrabold">{seated ? "You're in" : full ? 'Room is full' : 'Getting you a seat'}</h1>
        <p className="m-0 text-lg text-[#b9c4e8]">{seated ? 'Waiting for the host to start level 1.' : full ? 'Count Up seats 4 at most.' : 'One moment.'}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {snap.lobby.map((p) => <li key={p.id} className={`anim-rise rounded-xl p-3.5 text-lg font-bold ${p.id === me ? 'bg-[#9db8ff] text-[#050816]' : 'bg-[#0e1430]'}`}>{p.name}{p.id === me ? ' (you)' : ''}</li>)}
        </ul>
        <Link to="/" className="mt-auto flex min-h-11 items-center justify-center font-bold">Leave</Link>
      </Space>
    )
  }
  // joined after the game started
  if (!player) {
    return (
      <Space>
        <h1 className="m-0 text-4xl font-extrabold">Count Up</h1>
        <Waiting text="A game is already going. You'll get a seat when the host goes back to setup." />
        {host && <button type="button" onClick={host.toSetup} className="min-h-12 rounded-full bg-[#ff7a90] text-lg font-extrabold text-[#050816]">End this game</button>}
      </Space>
    )
  }
  return <Table game={game} me={player} code={code} act={act} host={host} />
}

// a simple waiting message with the dots
const Waiting = ({ text }: { text: string }) => (
  <div className="flex flex-1 flex-col items-center justify-center text-center">
    <p className="m-0 text-2xl font-extrabold">{text}<span className="anim-dots">...</span></p>
  </div>
)

// the three numbers at the top of every game screen
const Stats = ({ game }: { game: GameState }) => (
  <div className="flex gap-2">
    {[['Level', `${game.level} / ${game.lastLevel}`], ['Try', game.levelMistakes + 1], ['Mistakes', game.mistakes]].map(([k, v]) => (
      <Panel key={k} className={`${k === 'Level' ? 'flex-[1.4]' : 'flex-1'} min-w-0 px-2.5 py-2`}>
        <div className="whitespace-nowrap text-xs text-[#9db8ff]">{k}</div>
        <div key={String(v)} className="anim-pop whitespace-nowrap text-2xl font-extrabold">{v}</div>
      </Panel>
    ))}
  </div>
)

// someone's name as this phone says it, including players the host took out
const nameOf = (game: GameState, id: string, me: string) => (id === me ? 'You' : playerById(game, id)?.name ?? game.gone.find((g) => g.id === id)?.name ?? 'Someone')

// the lower cards that were still out, grouped by who held them
function LowerList({ game, lower, me }: { game: GameState; lower: Held[]; me: string }) {
  const owners = [...new Set(lower.map((t) => t.playerId))]
  return (
    <div className="flex flex-col gap-2">
      {owners.map((id) => (
        <div key={id} className="flex flex-wrap items-center gap-2">
          <span className="min-w-14 text-sm font-bold">{id === me ? 'Yours' : nameOf(game, id, me)}</span>
          {lower.filter((t) => t.playerId === id).map((t) => (
            <span key={t.card} className="rounded-lg border-2 border-dashed border-current px-2.5 py-0.5 text-xl font-extrabold">{t.card}</span>
          ))}
        </div>
      ))}
    </div>
  )
}

// a small notice on every phone when the host took someone out, and which cards went with them
function LeftNotice({ game }: { game: GameState }) {
  if (!game.notice.length) return null
  return (
    <div role="status" className="flex flex-col gap-1 rounded-xl border border-[#3b4a7a] bg-[#0e1430] px-3.5 py-2.5 text-[15px] font-bold">
      {game.notice.map((g) => (
        <span key={g.id}>{g.name} left. {g.cards.length ? `Their card${g.cards.length === 1 ? '' : 's'} ${g.cards.join(', ')} ${g.cards.length === 1 ? 'was' : 'were'} thrown out.` : 'They had no cards left.'}</span>
      ))}
    </div>
  )
}

// your cards behind a cover, so a neighbour glancing over doesn't see them
function Hand({ me, shown, setShown, canPlay, onPlay, paused, held }: { me: Player; shown: boolean; setShown: (v: boolean) => void; canPlay: boolean; onPlay?: (card: number) => void; paused?: string; held?: boolean }) {
  if (!me.hand.length) return <Panel className="p-4 text-center text-[#b9c4e8]">You have no cards left. Wait for the others.</Panel>
  if (!shown) {
    return (
      <button type="button" onClick={() => setShown(true)} className="flex min-h-[130px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#3b4a7a] bg-[#0e1430] text-lg font-extrabold">
        Show my cards
        <span className="text-sm font-medium text-[#b9c4e8]">You hold {me.hand.length}. Keep your screen to yourself.</span>
      </button>
    )
  }
  const [low, ...rest] = me.hand
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold">Your hand, lowest first</span>
        <button type="button" onClick={() => setShown(false)} className="min-h-11 px-2 text-sm font-bold text-[#9db8ff]">Hide my cards</button>
      </div>
      <div className="flex gap-2">
        {/* only the lowest card can be played */}
        {canPlay && onPlay ? (
          <button key={low} type="button" onClick={() => onPlay(low)} aria-label={`Play ${low}`} className={`cu-card cu-land flex h-[130px] w-[42%] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-[#9db8ff] text-[52px] font-extrabold leading-none text-[#050816] transition-transform active:scale-95 ${held ? 'scale-95 opacity-75' : ''}`}>
            {low}<span className="text-sm font-bold">{held ? 'Tap again' : 'Tap to play'}</span>
          </button>
        ) : (
          <div className="flex h-[130px] w-[42%] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-[#9db8ff] text-[52px] font-extrabold leading-none">
            <span>{low}</span>{paused && <span className="px-2 text-center text-xs font-bold text-[#b9c4e8]">{paused}</span>}
          </div>
        )}
        {/* the rest, greyed out, in one row that scrolls sideways so the hand never grows taller */}
        {rest.length > 0 && (
          <div className="flex h-[130px] min-w-0 flex-1 flex-col gap-1">
            <span className="text-xs text-[#9db8ff]">Then {rest.length} more{rest.length > 3 ? ', swipe to see' : ''}</span>
            <div className="flex min-h-0 flex-1 gap-1.5 overflow-x-auto overscroll-x-contain">
              {rest.map((c) => <span key={c} className="flex min-w-[52px] shrink-0 items-center justify-center rounded-lg border border-[#3b4a7a] text-2xl font-extrabold text-[#8592bf]">{c}</span>)}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// how long after a play a second tap counts as a double tap
const TAP_GAP = 250
// how long the host's own plays wait, about what a phone's play takes to reach the host
const HOST_DELAY = 150

function Table({ game, me, code, act, host }: { game: GameState; me: Player; code: string; act: (a: Action) => void; host?: HostTools }) {
  const [rules, setRules] = useState(false)
  const [menu, setMenu] = useState(false)
  const [confirm, setConfirm] = useState<null | 'again' | 'end'>(null)
  // host picking a player who left, then confirming
  const [removeOpen, setRemoveOpen] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [shown, setShown] = useState(false)
  // the menu button that opened the sheet, the sheet pops out of it and focus goes back to it
  const menuButton = useRef<HTMLElement | null>(null)
  const menuPanel = useRef<HTMLDivElement | null>(null)
  const [menuBox, setMenuBox] = useState<HTMLElement | null>(null)
  // keeps the menu's box in a ref and in state, the focus stage needs the state
  const attachMenu = useCallback((el: HTMLDivElement | null) => {
    menuPanel.current = el
    setMenuBox(el)
  }, [])
  // points the menu's pop out at the button that opened it
  useOriginFrom(menuButton, menuPanel, menu)
  const [soundOn, setSoundOn] = useSoundOn()
  // when this phone last played, so a double tap doesn't throw a second card
  const lastTap = useRef(0)
  // true for a moment after a tap got ignored, so the card looks pressed instead of dead
  const [held, setHeld] = useState(false)
  const over = game.phase === 'won' || game.phase === 'stopped'

  // keep the screen on while the game runs
  useWakeLock(!over)
  // sounds for a card landing, a mistake and the win
  useSoundOnChange(game.pile.length ? `${game.level}:${game.pile.length}` : null, 'flip')
  useSoundOnChange(game.event?.seq ?? null, 'bummer')
  useSoundOnChange(game.phase === 'won' ? game.phase : null, 'win')

  // plays your lowest card, ignoring a second tap right after the first
  const playCard = (card: number) => {
    const now = Date.now()
    const since = now - lastTap.current
    // too soon after the last play, show it pressed until a new tap would count
    if (since < TAP_GAP) {
      setHeld(true)
      setTimeout(() => setHeld(false), TAP_GAP - since)
      return
    }
    lastTap.current = now
    // the host's taps would skip the network, so they wait about a phone round trip to keep near ties fair
    if (host) setTimeout(() => act({ type: 'play', card }), HOST_DELAY)
    else act({ type: 'play', card })
  }

  // closes the menu and forgets any half done choice
  const closeMenu = () => {
    setMenu(false)
    // hands focus back to the menu button that opened the sheet
    const t = menuButton.current
    if (t?.isConnected) t.focus({ preventScroll: true })
    setConfirm(null)
    setRemoveOpen(false)
    setRemoving(null)
  }

  // top bar with the rules and menu buttons
  const header = (
    <header className="flex items-center justify-between gap-2">
      <span className="text-2xl font-extrabold">Count Up</span>
      <div className="flex gap-2">
        <button type="button" onClick={() => setRules(true)} className="min-h-11 rounded-full border border-[#3b4a7a] bg-[#0e1430] px-4 text-[15px] font-bold">Rules</button>
        <button type="button" onClick={(e) => { menuButton.current = e.currentTarget; setMenu(true) }} className="min-h-11 rounded-full border border-[#3b4a7a] bg-[#0e1430] px-4 text-[15px] font-bold">{host ? 'Host tools' : 'Menu'}</button>
      </div>
    </header>
  )

  // the rules drawer and the menu sheet, both sit over whatever screen is up
  const overlays = (
    <>
      <RulesDrawer open={rules} onClose={() => setRules(false)} title="How to play Count Up" className="cu-root bg-[#050816] text-[#eef2ff]">
        <RulesContent />
      </RulesDrawer>
      {/* dims the game behind the menu, the menu stays sharp */}
      <FocusStage target={menuBox} active={menu} zIndex={25} />
      {menu && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60" onClick={closeMenu}>
          <div ref={attachMenu} role="dialog" aria-modal="true" aria-label={host ? 'Host tools' : 'Menu'} onClick={(e) => e.stopPropagation()} className="cu-root pop-in flex max-h-[90dvh] w-full max-w-md flex-col overflow-y-auto gap-3 rounded-t-3xl border-t border-[#3b4a7a] bg-[#0e1430] px-5 pb-7 pt-5">
            <div className="flex items-center justify-between">
              <h2 className="m-0 text-2xl font-extrabold">{host ? 'Host tools' : 'Menu'}</h2>
              <button type="button" onClick={closeMenu} className="min-h-11 rounded-full border border-[#3b4a7a] px-4 font-bold">Close</button>
            </div>
            <div className="rounded-xl bg-[#050816] p-3 text-center">
              <div className="text-xs font-bold tracking-[0.14em] text-[#9db8ff]">ROOM CODE</div>
              <div className="text-3xl font-extrabold tracking-[0.06em]">{prettyCode(code)}</div>
            </div>
            {/* the sound toggle, the label cross fades when it flips */}
            <button type="button" onClick={() => setSoundOn(!soundOn)} aria-pressed={soundOn} className="min-h-[52px] rounded-xl bg-[#050816] px-4 text-left text-lg font-bold"><IconSwap swapKey={soundOn ? 'on' : 'off'}>{soundOn ? 'Sound: on' : 'Sound: off'}</IconSwap></button>
            {/* takes out a player whose phone died, pick who then confirm */}
            {host && !over && (removeOpen ? (
              <div className="flex flex-col gap-2 rounded-xl border border-[#3b4a7a] bg-[#050816] p-3">
                <span className="text-lg font-extrabold">Who left?</span>
                <span className="text-[15px] text-[#b9c4e8]">Their cards are thrown out and play carries on at this level. If only one player is left, the game ends.</span>
                {game.players.map((p) => {
                  const on = removing === p.id
                  const you = p.id === me.id
                  return (
                    <button key={p.id} type="button" disabled={you} aria-pressed={on} onClick={() => { shieldTaps(); setRemoving(p.id) }}
                      className={`flex min-h-[52px] items-center gap-3 rounded-xl px-4 text-left text-lg font-bold ${you ? 'border-2 border-dashed border-[#3b4a7a] text-[#8592bf]' : on ? 'border-2 border-[#ff7a90] bg-[#ff7a90] text-[#050816]' : 'border-2 border-[#3b4a7a] bg-[#0e1430]'}`}>
                      <span className="flex-1">{p.name}{you ? ' (you)' : ''}</span>
                      <span className="text-sm font-medium">{you ? 'Not you' : on ? 'Selected' : ''}</span>
                    </button>
                  )
                })}
                {removing && (
                  <HoldButton label={`Hold to remove ${playerById(game, removing)?.name}`} onConfirm={() => { host.remove(removing); closeMenu() }} wrapClassName="flex w-full" className="min-h-[52px] w-full rounded-xl bg-[#ff7a90] px-4 text-lg font-extrabold text-[#050816]">Yes, remove {playerById(game, removing)?.name}</HoldButton>
                )}
                <button type="button" onClick={() => { setRemoveOpen(false); setRemoving(null) }} className="min-h-[52px] rounded-xl border border-[#3b4a7a] px-4 text-lg font-bold">Cancel</button>
              </div>
            ) : (
              <button type="button" onClick={() => { shieldTaps(); setRemoveOpen(true) }} className="min-h-[52px] rounded-xl border border-[#3b4a7a] px-4 text-left text-lg font-bold">Remove a player who left</button>
            ))}
            {/* host tools, both ask first */}
            {host && (confirm === 'again' ? (
              <HoldButton label="Hold to start over at level 1" onConfirm={() => { host.playAgain(); closeMenu() }} wrapClassName="flex w-full" className="min-h-[52px] w-full rounded-xl bg-[#9db8ff] px-4 text-lg font-extrabold text-[#050816]">Yes, start over at level 1</HoldButton>
            ) : (
              <button type="button" onClick={() => { shieldTaps(); setConfirm('again') }} className="min-h-[52px] rounded-xl border border-[#9db8ff] px-4 text-left text-lg font-bold">Play again</button>
            ))}
            {host && (confirm === 'end' ? (
              <HoldButton label="Hold to end this game" onConfirm={host.toSetup} wrapClassName="flex w-full" className="min-h-[52px] w-full rounded-xl bg-[#ff7a90] px-4 text-lg font-extrabold text-[#050816]">Yes, end this game</HoldButton>
            ) : (
              <button type="button" onClick={() => { shieldTaps(); setConfirm('end') }} className="min-h-[52px] rounded-xl border border-[#ff7a90] px-4 text-left text-lg font-bold text-[#ff7a90]">End game, back to setup</button>
            ))}
            {host && <p className="m-0 text-sm text-[#b9c4e8]">Your phone runs the game. Keep this page open or everyone waits until you're back.</p>}
            <Link to="/" className="min-h-12 rounded-xl border border-[#3b4a7a] p-3 text-center font-bold no-underline">Leave the game</Link>
          </div>
        </div>
      )}
    </>
  )

  // the end when the host took out players until only one was left
  if (game.phase === 'stopped') {
    return (
      <Space>
        {header}
        <Stats game={game} />
        <LeftNotice game={game} />
        <div className="anim-pop flex flex-col items-center gap-2 pt-8 text-center">
          <h1 className="m-0 text-3xl font-extrabold leading-tight">Not enough players to keep going</h1>
          <p className="m-0 text-lg text-[#b9c4e8]">Count Up needs at least 2 players. You got to level {game.level} of {game.lastLevel}.</p>
        </div>
        {host ? (
          <div className="mt-auto flex flex-col gap-2">
            {/* only one player is left, so the way on is setup, where new phones can join */}
            <button type="button" onClick={host.toSetup} className="min-h-[58px] rounded-full bg-[#9db8ff] text-xl font-extrabold text-[#050816]">Back to setup</button>
          </div>
        ) : (
          <p className="mt-auto text-center text-[#b9c4e8]">Waiting for the host to start again.</p>
        )}
        {overlays}
      </Space>
    )
  }

  // the end of the game, every level cleared
  if (over) {
    const m = game.mistakes
    return (
      <Space>
        {header}
        <Stats game={game} />
        <LeftNotice game={game} />
        <div className="anim-pop flex flex-col items-center gap-2 pt-8 text-center">
          <h1 className="m-0 text-5xl font-extrabold leading-tight text-[#ffd166]">You all won</h1>
          <p className="m-0 text-lg text-[#b9c4e8]">Every level cleared, all {game.lastLevel} of them.</p>
          <p className="m-0 text-xl font-bold">{m === 0 ? 'No mistakes the whole game.' : `${m} mistake${m === 1 ? '' : 's'} along the way.`}</p>
        </div>
        {host ? (
          <div className="mt-auto flex flex-col gap-2">
            <button type="button" onClick={host.playAgain} className="min-h-[58px] rounded-full bg-[#9db8ff] text-xl font-extrabold text-[#050816]">Play again</button>
            <button type="button" onClick={host.toSetup} className="min-h-12 rounded-full border border-[#3b4a7a] text-lg font-bold">Change players</button>
          </div>
        ) : (
          <p className="mt-auto text-center text-[#b9c4e8]">Waiting for the host to start again.</p>
        )}
        {overlays}
      </Space>
    )
  }

  // the focus pause: before a level and after every mistake
  if (game.phase === 'focus') {
    const ready = game.focused.includes(me.id)
    const ev = game.event
    const fresh = game.pile.length === 0
    return (
      <Space>
        {header}
        <Stats game={game} />
        {/* the level just cleared */}
        <LeftNotice game={game} />
        {game.cleared && <div role="status" className="anim-rise rounded-xl bg-[#ffd166] px-3.5 py-2.5 text-[15px] font-bold text-[#050816]">Level {game.cleared} cleared.</div>}
        {/* what just went wrong, then the fresh deal of the same level */}
        {ev && (
          <div role="status" className="anim-rise flex flex-col gap-2 rounded-2xl bg-[#ff7a90] p-4 text-[#050816]">
            <span className="text-[26px] font-extrabold leading-tight">Too early, level {ev.level} again</span>
            <span className="text-[15px] font-bold">{nameOf(game, ev.playerId, me.id)} played {ev.card}, but these lower cards were still out:</span>
            <LowerList game={game} lower={ev.lower} me={me.id} />
            <span className="text-[15px] font-bold">Everyone gets fresh cards for level {ev.level}. Try {ev.tryNo + 1} starts when everyone is focused.</span>
          </div>
        )}
        <div className="flex flex-1 flex-col items-center justify-center gap-4 py-2">
          <span className="text-center text-lg font-bold leading-snug">{fresh ? `You each get ${game.level} card${game.level === 1 ? '' : 's'}. Look at yours, breathe, then tap when you're focused.` : game.pile.length ? `The pile is at ${game.pile[game.pile.length - 1]}. Tap when you're focused to carry on.` : "Nothing is on the pile yet. Tap when you're focused to carry on."}</span>
          {/* who has tapped so far */}
          <div className="flex flex-wrap justify-center gap-2.5">
            {game.players.map((p) => {
              const on = game.focused.includes(p.id)
              return (
                <div key={p.id} className="flex w-[62px] flex-col items-center gap-1">
                  <span className={`h-5 w-5 rounded-full border-2 border-[#9db8ff] ${on ? 'bg-[#9db8ff]' : ''}`} aria-hidden="true" />
                  <span className="max-w-full truncate text-[13px] font-bold">{p.id === me.id ? 'You' : p.name}</span>
                  <span className="sr-only">{on ? 'focused' : 'not yet'}</span>
                </div>
              )
            })}
          </div>
        </div>
        <Hand me={me} shown={shown} setShown={setShown} canPlay={false} paused="Wait for everyone to focus" />
        {/* the focus button docked at the bottom so a long mistake box never pushes it off screen */}
        <div className="sticky bottom-0 z-10 -mx-4 -mb-5 mt-auto flex flex-col gap-2 bg-gradient-to-t from-[#050816] from-70% to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
          <button type="button" disabled={ready} aria-pressed={ready} onClick={() => act({ type: 'focus' })} className="cu-focus cu-dock min-h-[64px] w-full rounded-full border-0 text-2xl font-extrabold text-white">{ready ? 'Focused' : "I'm focused"}</button>
          <span className="text-center text-sm text-[#b9c4e8]">{game.focused.length} of {game.players.length} focused. Play starts when everyone is.</span>
        </div>
        {overlays}
      </Space>
    )
  }

  // playing: the pile, everyone's counts and your hand
  const top = game.pile[game.pile.length - 1]
  const others = game.players.filter((p) => p.id !== me.id)
  return (
    <Space>
      {header}
      <Stats game={game} />
      <LeftNotice game={game} />
      {/* the pile, the last card played and who played it */}
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <span className="text-sm text-[#b9c4e8]">{game.lastPlay ? `Last played, by ${nameOf(game, game.lastPlay.playerId, me.id)}` : 'Nothing played yet'}</span>
        {/* the ring shrinks on short screens so your hand still fits below it */}
        <div className="relative flex h-[190px] w-[190px] items-center justify-center [@media(max-height:700px)]:h-[150px] [@media(max-height:700px)]:w-[150px]">
          <svg className="cu-ring absolute inset-0 h-full w-full" viewBox="0 0 260 260" aria-hidden="true">
            <circle cx="130" cy="130" r="118" fill="none" stroke="#9db8ff" strokeWidth="10" strokeDasharray="640 100" strokeLinecap="round" opacity="0.9" />
          </svg>
          <span key={top ?? 'none'} aria-label={top ? `Pile ${top}` : 'Pile empty'} className="cu-land relative text-[88px] font-extrabold leading-none [@media(max-height:700px)]:text-[72px]">{top ?? '0'}</span>
        </div>
        <span className="text-sm text-[#b9c4e8]">{game.pile.length} card{game.pile.length === 1 ? '' : 's'} played this level</span>
      </div>
      {/* how many cards everyone else still holds */}
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[15px]">
        {others.map((p) => <span key={p.id}><b>{p.name}</b> holds {p.count}</span>)}
      </div>
      <Hand me={me} shown={shown} setShown={setShown} canPlay onPlay={playCard} held={held} />
      {overlays}
    </Space>
  )
}
