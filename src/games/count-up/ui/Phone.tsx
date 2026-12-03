// every player's phone, the host's included: focus, the pile, your hand, star votes and the end

import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { useSoundOn, useSoundOnChange } from '../../../lib/sound'
import { useWakeLock } from '../../../lib/screen'
import RulesDrawer from '../../../platform/RulesDrawer'
import type { HostTools, ScreenProps } from '../../../platform/types'
import { REWARDS, playerById } from '../engine'
import type { Action, GameState, Player, Thrown } from '../engine'
import RulesContent from './RulesContent'
import { Panel, Space } from './Space'

export default function Phone({ me, code, snap, act, host }: ScreenProps<GameState, Action>) {
  const game = snap?.game ?? null
  const player = game ? playerById(game, me) : undefined

  // still waiting on the host
  if (!snap) return <Space><Waiting text={`Connecting to room ${prettyCode(code)}`} /></Space>
  // in the lobby before the host starts
  if (!game) {
    const seated = snap.lobby.some((p) => p.id === me)
    return (
      <Space>
        <h1 className="m-0 text-4xl font-extrabold">{seated ? "You're in" : 'Room is full'}</h1>
        <p className="m-0 text-lg text-[#b9c4e8]">{seated ? 'Waiting for the host to start level 1.' : 'Count Up seats 4 at most.'}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {snap.lobby.map((p) => <li key={p.id} className={`anim-rise rounded-xl p-3.5 text-lg font-bold ${p.id === me ? 'bg-[#9db8ff] text-[#050816]' : 'bg-[#0e1430]'}`}>{p.name}{p.id === me ? ' (you)' : ''}</li>)}
        </ul>
        <Link to="/" className="mt-auto text-center font-bold">Leave</Link>
      </Space>
    )
  }
  // joined after the game started
  if (!player) {
    return (
      <Space>
        <Waiting text="A game is already going. You can join the next one." />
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
    {[['Level', `${game.level} / ${game.lastLevel}`], ['Lives', game.lives], ['Stars', game.stars]].map(([k, v]) => (
      <Panel key={k} className="flex-1 px-2.5 py-2">
        <div className="text-xs text-[#9db8ff]">{k}</div>
        <div key={String(v)} className="anim-pop text-2xl font-extrabold">{v}</div>
      </Panel>
    ))}
  </div>
)

// someone's name as this phone says it
const nameOf = (game: GameState, id: string, me: string) => (id === me ? 'You' : playerById(game, id)?.name ?? 'Someone')

// thrown out cards, grouped by who held them
function ThrownList({ game, thrown, me }: { game: GameState; thrown: Thrown[]; me: string }) {
  const owners = game.players.filter((p) => thrown.some((t) => t.playerId === p.id))
  return (
    <div className="flex flex-col gap-2">
      {owners.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-2">
          <span className="min-w-14 text-sm font-bold">{p.id === me ? 'Yours' : p.name}</span>
          {thrown.filter((t) => t.playerId === p.id).map((t) => (
            <span key={t.card} className="rounded-lg border-2 border-dashed border-current px-2.5 py-0.5 text-xl font-extrabold line-through">{t.card}</span>
          ))}
        </div>
      ))}
    </div>
  )
}

// what the last level gave you, shown on the next level's focus screen
function rewardText(game: GameState) {
  const c = game.cleared
  if (!c) return null
  if (!c.reward) return `Level ${c.level} cleared.`
  if (!c.gained) return `Level ${c.level} cleared. You already hold the most ${c.reward === 'star' ? 'stars (3)' : 'lives (5)'}, so no extra ${c.reward}.`
  return `Level ${c.level} cleared. Plus 1 ${c.reward}.`
}

// your cards behind a cover, so a neighbour glancing over doesn't see them
function Hand({ me, shown, setShown, canPlay, onPlay, paused }: { me: Player; shown: boolean; setShown: (v: boolean) => void; canPlay: boolean; onPlay?: (card: number) => void; paused?: string }) {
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
          <button key={low} type="button" onClick={() => onPlay(low)} aria-label={`Play ${low}`} className="cu-card cu-land flex min-h-[130px] flex-[1.6] flex-col items-center justify-center gap-0.5 rounded-xl bg-[#9db8ff] text-[52px] font-extrabold leading-none text-[#050816]">
            {low}<span className="text-sm font-bold">Tap to play</span>
          </button>
        ) : (
          <div className="flex min-h-[130px] flex-[1.6] flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-[#9db8ff] text-[52px] font-extrabold leading-none">
            <span>{low}</span>{paused && <span className="px-2 text-center text-xs font-bold text-[#b9c4e8]">{paused}</span>}
          </div>
        )}
        {/* the rest, greyed out, a few at a time so they fit */}
        <div className="flex min-w-0 flex-[2] flex-wrap content-start gap-1.5">
          {rest.map((c) => <span key={c} className="flex h-[62px] min-w-[52px] flex-1 items-center justify-center rounded-lg border border-[#3b4a7a] text-2xl font-extrabold text-[#8592bf]">{c}</span>)}
        </div>
      </div>
    </div>
  )
}

// the star vote banner, everyone sees who agreed
function VoteBanner({ game, me, act }: { game: GameState; me: string; act: (a: Action) => void }) {
  const vote = game.vote!
  const mine = vote.agreed.includes(me)
  return (
    <div role="region" aria-label="Star vote" className="anim-rise flex flex-col gap-2.5 rounded-2xl bg-[#ffd166] p-4 text-[#050816]">
      <div className="flex items-center gap-2.5">
        <svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true"><path d="M17 2 L21 13 L32 17 L21 21 L17 32 L13 21 L2 17 L13 13 Z" fill="#050816" /></svg>
        <span className="text-[22px] font-extrabold leading-tight">{vote.by === me ? 'You asked to use a star' : `${nameOf(game, vote.by, me)} wants to use a star`}</span>
      </div>
      <span className="text-[15px] leading-snug">If everyone agrees, every player throws out their lowest card face up. No life lost. Play is paused.</span>
      <div className="flex flex-wrap gap-1.5 text-sm font-bold">
        {game.players.map((p) => {
          const yes = vote.agreed.includes(p.id)
          return <span key={p.id} className={`rounded-xl px-2.5 py-1 ${yes ? 'bg-[#050816] text-[#ffd166]' : 'border border-[#050816]'}`}>{p.id === me ? 'You' : p.name}: {yes ? 'agrees' : 'waiting'}</span>
        })}
      </div>
      {mine ? (
        <span className="text-[15px] font-bold">Waiting for the others.</span>
      ) : (
        <div className="flex gap-2.5">
          <button type="button" onClick={() => act({ type: 'vote', agree: true })} className="min-h-[52px] flex-1 rounded-xl bg-[#050816] text-[17px] font-bold text-[#ffd166]">Agree</button>
          <button type="button" onClick={() => act({ type: 'vote', agree: false })} className="min-h-[52px] flex-1 rounded-xl border-2 border-[#050816] text-[17px] font-bold">Not now</button>
        </div>
      )}
    </div>
  )
}

function Table({ game, me, code, act, host }: { game: GameState; me: Player; code: string; act: (a: Action) => void; host?: HostTools }) {
  const [rules, setRules] = useState(false)
  const [menu, setMenu] = useState(false)
  const [confirm, setConfirm] = useState<null | 'again' | 'end'>(null)
  const [shown, setShown] = useState(false)
  const [soundOn, setSoundOn] = useSoundOn()
  // when this phone last played, so a double tap doesn't throw a second card
  const lastTap = useRef(0)
  const over = game.phase === 'won' || game.phase === 'lost'

  // keep the screen on while the game runs
  useWakeLock(!over)
  // sounds for a card landing, a mistake or star, and the end
  useSoundOnChange(game.pile.length ? `${game.level}:${game.pile.length}` : null, 'flip')
  useSoundOnChange(game.event?.seq ?? null, game.event?.kind === 'mistake' ? 'bummer' : 'bonus')
  useSoundOnChange(over ? game.phase : null, game.phase === 'won' ? 'win' : 'out')

  // plays your lowest card, ignoring a second tap right after the first
  const playCard = (card: number) => {
    const now = Date.now()
    if (now - lastTap.current < 450) return
    lastTap.current = now
    act({ type: 'play', card })
  }

  // top bar with the rules and menu buttons
  const header = (
    <header className="flex items-center justify-between gap-2">
      <span className="text-2xl font-extrabold">Count Up</span>
      <div className="flex gap-2">
        <button type="button" onClick={() => setRules(true)} className="min-h-11 rounded-full border border-[#3b4a7a] bg-[#0e1430] px-4 text-[15px] font-bold">Rules</button>
        <button type="button" onClick={() => setMenu(true)} className="min-h-11 rounded-full border border-[#3b4a7a] bg-[#0e1430] px-4 text-[15px] font-bold">{host ? 'Host tools' : 'Menu'}</button>
      </div>
    </header>
  )

  // the rules drawer and the menu sheet, both sit over whatever screen is up
  const overlays = (
    <>
      <RulesDrawer open={rules} onClose={() => setRules(false)} title="How to play Count Up" className="cu-root bg-[#050816] text-[#eef2ff]">
        <RulesContent />
      </RulesDrawer>
      {menu && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60" onClick={() => { setMenu(false); setConfirm(null) }}>
          <div role="dialog" aria-modal="true" aria-label={host ? 'Host tools' : 'Menu'} onClick={(e) => e.stopPropagation()} className="cu-root anim-rise flex w-full max-w-md flex-col gap-3 rounded-t-3xl border-t border-[#3b4a7a] bg-[#0e1430] px-5 pb-7 pt-5">
            <div className="flex items-center justify-between">
              <h2 className="m-0 text-2xl font-extrabold">{host ? 'Host tools' : 'Menu'}</h2>
              <button type="button" onClick={() => { setMenu(false); setConfirm(null) }} className="min-h-11 rounded-full border border-[#3b4a7a] px-4 font-bold">Close</button>
            </div>
            <div className="rounded-xl bg-[#050816] p-3 text-center">
              <div className="text-xs font-bold tracking-[0.14em] text-[#9db8ff]">ROOM CODE</div>
              <div className="text-3xl font-extrabold tracking-[0.06em]">{prettyCode(code)}</div>
            </div>
            <button type="button" onClick={() => setSoundOn(!soundOn)} aria-pressed={soundOn} className="min-h-[52px] rounded-xl bg-[#050816] px-4 text-left text-lg font-bold">{soundOn ? 'Sound: on' : 'Sound: off'}</button>
            {/* host tools, both ask first */}
            {host && (confirm === 'again' ? (
              <button type="button" onClick={() => { host.playAgain(); setMenu(false); setConfirm(null) }} className="min-h-[52px] rounded-xl bg-[#9db8ff] px-4 text-lg font-extrabold text-[#050816]">Yes, start over at level 1</button>
            ) : (
              <button type="button" onClick={() => setConfirm('again')} className="min-h-[52px] rounded-xl border border-[#9db8ff] px-4 text-left text-lg font-bold">Play again</button>
            ))}
            {host && (confirm === 'end' ? (
              <button type="button" onClick={host.toSetup} className="min-h-[52px] rounded-xl bg-[#ff7a90] px-4 text-lg font-extrabold text-[#050816]">Yes, end this game</button>
            ) : (
              <button type="button" onClick={() => setConfirm('end')} className="min-h-[52px] rounded-xl border border-[#ff7a90] px-4 text-left text-lg font-bold text-[#ff7a90]">End game, back to setup</button>
            ))}
            {host && <p className="m-0 text-sm text-[#b9c4e8]">Your phone runs the game. Keep this page open or everyone waits until you're back.</p>}
            <Link to="/" className="min-h-12 rounded-xl border border-[#3b4a7a] p-3 text-center font-bold no-underline">Leave the game</Link>
          </div>
        </div>
      )}
    </>
  )

  // the end of the game, won or lost
  if (over) {
    const won = game.phase === 'won'
    const ev = game.event
    return (
      <Space>
        {header}
        <Stats game={game} />
        <div className="anim-pop flex flex-col items-center gap-2 pt-8 text-center">
          <h1 className="m-0 text-5xl font-extrabold leading-tight" style={{ color: won ? '#ffd166' : '#ff7a90' }}>{won ? 'You all won' : 'Out of lives'}</h1>
          <p className="m-0 text-lg text-[#b9c4e8]">{won ? `Every level cleared, all ${game.lastLevel} of them.` : `The game ended on level ${game.level} of ${game.lastLevel}.`}</p>
        </div>
        {/* the mistake that ended it */}
        {!won && ev?.kind === 'mistake' && (
          <Panel className="flex flex-col gap-2 border border-[#ff7a90] p-4">
            <span className="font-bold">{nameOf(game, ev.playerId, me.id)} played {ev.card}, but lower cards were still out.</span>
            <ThrownList game={game} thrown={ev.thrown} me={me.id} />
          </Panel>
        )}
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

  // the focus pause: before a level and after every mistake or star
  if (game.phase === 'focus') {
    const ready = game.focused.includes(me.id)
    const ev = game.event
    const reward = rewardText(game)
    const next = REWARDS[game.level]
    const fresh = game.pile.length === 0 && game.gone.length === 0
    return (
      <Space>
        {header}
        <Stats game={game} />
        {reward && <div role="status" className="anim-rise rounded-xl bg-[#ffd166] px-3.5 py-2.5 text-[15px] font-bold text-[#050816]">{reward}{next && game.level < game.lastLevel ? ` Clear this one to earn a ${next}.` : ''}</div>}
        {/* what just went wrong, or what the star threw out */}
        {ev?.kind === 'mistake' && (
          <div className="anim-rise flex flex-col gap-2 rounded-2xl bg-[#ff7a90] p-4 text-[#050816]">
            <span className="text-[26px] font-extrabold leading-tight">Too early, minus 1 life</span>
            <span className="text-[15px] font-bold">{nameOf(game, ev.playerId, me.id)} played {ev.card}, but lower cards were still out. These were thrown out:</span>
            <ThrownList game={game} thrown={ev.thrown} me={me.id} />
          </div>
        )}
        {ev?.kind === 'star' && (
          <div className="anim-rise flex flex-col gap-2 rounded-2xl bg-[#ffd166] p-4 text-[#050816]">
            <span className="text-[26px] font-extrabold leading-tight">Star used</span>
            <span className="text-[15px] font-bold">Everyone threw out their lowest card:</span>
            <ThrownList game={game} thrown={ev.thrown} me={me.id} />
          </div>
        )}
        {game.vote && <VoteBanner game={game} me={me.id} act={act} />}
        <div className="flex flex-1 flex-col items-center justify-center gap-4 py-2">
          <span className="text-center text-lg font-bold">{fresh ? `You each get ${game.level} card${game.level === 1 ? '' : 's'}. Look at yours, breathe, then tap when you're focused.` : game.pile.length ? `The pile is at ${game.pile[game.pile.length - 1]}. Tap when you're focused to carry on.` : "Nothing is on the pile yet. Tap when you're focused to carry on."}</span>
          <button type="button" disabled={ready} aria-pressed={ready} onClick={() => act({ type: 'focus' })} className="cu-focus h-[200px] w-[200px] shrink-0 rounded-full border-0 text-[26px] font-extrabold text-white">{ready ? 'Focused' : "I'm focused"}</button>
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
          <span className="text-center text-sm text-[#b9c4e8]">{game.focused.length} of {game.players.length} focused. Play starts when everyone is.</span>
        </div>
        <Hand me={me} shown={shown} setShown={setShown} canPlay={false} paused="Wait for everyone to focus" />
        {overlays}
      </Space>
    )
  }

  // playing: the pile, everyone's counts, your hand and the star button
  const top = game.pile[game.pile.length - 1]
  const others = game.players.filter((p) => p.id !== me.id)
  return (
    <Space>
      {header}
      <Stats game={game} />
      {/* the pile, the last card played and who played it */}
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <span className="text-sm text-[#b9c4e8]">{game.lastPlay ? `Last played, by ${nameOf(game, game.lastPlay.playerId, me.id)}` : 'Nothing played yet'}</span>
        <div className="relative flex h-[190px] w-[190px] items-center justify-center">
          <svg className="cu-ring absolute inset-0" width="190" height="190" viewBox="0 0 260 260" aria-hidden="true">
            <circle cx="130" cy="130" r="118" fill="none" stroke="#9db8ff" strokeWidth="10" strokeDasharray="640 100" strokeLinecap="round" opacity="0.9" />
          </svg>
          <span key={top ?? 'none'} aria-label={top ? `Pile ${top}` : 'Pile empty'} className="cu-land relative text-[88px] font-extrabold leading-none">{top ?? '0'}</span>
        </div>
        <span className="text-sm text-[#b9c4e8]">{game.pile.length} card{game.pile.length === 1 ? '' : 's'} played this level</span>
      </div>
      {/* how many cards everyone else still holds */}
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[15px]">
        {others.map((p) => <span key={p.id}><b>{p.name}</b> holds {p.count}</span>)}
      </div>
      {game.vote && <VoteBanner game={game} me={me.id} act={act} />}
      <Hand me={me} shown={shown} setShown={setShown} canPlay={!game.vote} onPlay={playCard} paused="Paused for the star vote" />
      {!game.vote && (
        <button type="button" disabled={game.stars <= 0} onClick={() => act({ type: 'suggest' })} className="min-h-[50px] rounded-full border border-[#ffd166] text-base font-bold text-[#ffd166] disabled:border-[#3b4a7a] disabled:text-[#8592bf]">
          {game.stars > 0 ? `Suggest a star (${game.stars} left)` : 'No stars left'}
        </button>
      )}
      {overlays}
    </Space>
  )
}
