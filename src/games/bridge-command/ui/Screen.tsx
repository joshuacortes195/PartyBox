// every player's phone, the host's included: the bridge board up top and whatever you have to do below

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { useWakeLock } from '../../../lib/screen'
import RulesDrawer from '../../../platform/RulesDrawer'
import { useSheetMotion } from '../../../platform/sheetMotion'
import { shieldTaps } from '../../../platform/tapShield'
import { FocusStage, HoldButton } from '../../../ui'
import type { HostTools, ScreenProps } from '../../../platform/types'
import { CREW_TO_WIN, MUTINY_TO_WIN, ineligibleReason, living, nameOf, playerById, powerTrack, vetoUnlocked } from '../engine'
import type { Action, BcEvent, Card, GameState, Player, Role } from '../engine'
import { CARD_NAME, GAME_NAME, POWER_HELP, POWER_NAME, POWER_SHORT, ROLE_GOAL, ROLE_NAME, WIN_TEXT, knowledgeText } from '../words'
import { freshNews, newsText, seenNow } from '../news'
import type { Seen } from '../news'
import RulesContent from './RulesContent'
import '../theme.css'

type Act = (a: Action) => void

// shared button looks
const PRIMARY = 'min-h-[52px] rounded-[10px] bg-[#7fe3ff] px-4 text-[17px] font-bold text-[#070b1f]'
const SECONDARY = 'min-h-11 rounded-lg border border-[#3a4a80] bg-[#10183a] px-4 text-[15px] font-bold text-[#e6ecff]'
const DANGER = 'min-h-[52px] rounded-[10px] bg-[#ff8a5c] px-4 text-[17px] font-bold text-[#070b1f]'
// smaller buttons for the header so the title fits on one line
const HEADER_BTN = 'min-h-11 whitespace-nowrap rounded-lg border border-[#3a4a80] bg-[#10183a] px-3 text-[15px] font-bold text-[#e6ecff]'
const PANEL = 'bc-in flex flex-col gap-3 rounded-2xl border border-[#3a4a80] bg-[#0e1430] p-4'

// cyan for crew things, orange for mutiny things
const roleColor = (r: Role) => (r === 'crew' ? '#7fe3ff' : '#ff8a5c')

// the night frame every screen sits in
const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="bc-root min-h-[100dvh]">
    <main className="mx-auto flex w-full max-w-md flex-col gap-3.5 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[18px]">{children}</main>
  </div>
)

// a line saying who we're waiting on, with ticking dots
const Waiting = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="m-0 rounded-xl border border-dashed border-[#3a4a80] p-4 text-center text-[17px] font-bold text-[#b8c2ea]">{children}<span className="anim-dots">...</span></p>
)

// hides private things until the player taps, so a neighbour can't glance over
function Cover({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#7fe3ff] bg-[#10183a] p-4 text-center">
        <span className="text-lg font-bold text-[#7fe3ff]">Tap to show {label}</span>
        <span className="text-sm text-[#9aa6d6]">Make sure nobody else can see your screen</span>
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {children}
      <button type="button" onClick={() => setOpen(false)} className={SECONDARY}>Cover my screen</button>
    </div>
  )
}

// one directive card, a button when it can be picked
function Directive({ card, selected, onPick, tag }: { card: Card; selected?: boolean; onPick?: () => void; tag?: string }) {
  const crew = card === 'crew'
  const look = `flex min-h-[72px] w-full items-center gap-3.5 rounded-xl border-2 px-4 text-left text-xl font-bold text-white ${crew ? 'border-[#7fe3ff] bg-[#12406a]' : 'border-[#ff8a5c] bg-[#6a2a16]'} ${selected ? 'outline outline-4 outline-offset-2 outline-white' : ''}`
  const body = (
    <>
      {/* a tick for crew, a cross for mutiny, so it reads without color too */}
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
        <circle cx="20" cy="20" r="17" fill="none" stroke="#fff" strokeWidth="3" />
        <path d={crew ? 'M12 20 l6 6 l10 -12' : 'M13 13 l14 14 M27 13 l-14 14'} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="flex-1">{CARD_NAME[card]}</span>
      {tag && <span className="text-sm font-medium">{tag}</span>}
    </>
  )
  if (!onPick) return <div className={look}>{body}</div>
  return <button type="button" aria-pressed={!!selected} onClick={onPick} className={look}>{body}</button>
}

// a list of players to tap on, the ones that can't be picked are greyed with the reason
function Picker({ game, me, reasonFor, selected, onSelect }: { game: GameState; me: string; reasonFor: (p: Player) => string | null; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {game.players.map((p) => {
        const reason = reasonFor(p)
        const on = selected === p.id
        return (
          // greyed players keep full opacity so their reason stays readable
          <button key={p.id} type="button" disabled={!!reason} aria-pressed={on} onClick={() => onSelect(p.id)} style={reason ? { opacity: 1 } : undefined}
            className={`flex min-h-[52px] items-center gap-3 rounded-[10px] px-4 text-left text-lg font-bold ${reason ? 'border-2 border-dashed border-[#2a3666] text-[#8590bd]' : on ? 'border-2 border-[#7fe3ff] bg-[#7fe3ff] text-[#070b1f]' : 'border-2 border-[#3a4a80] bg-[#10183a] text-[#e6ecff]'}`}>
            <span className="flex-1">{p.name}{p.id === me ? ' (you)' : ''}</span>
            <span className="text-sm font-medium">{reason ?? (on ? 'Selected' : '')}</span>
          </button>
        )
      })}
    </div>
  )
}

// keeps the confirm button stuck to the bottom of the screen, so a long player list can't push it out of sight
const Dock = ({ children }: { children: React.ReactNode }) => (
  <div className="sticky bottom-0 z-10 -mx-4 -mb-4 flex flex-col gap-2 rounded-b-2xl border-t border-[#3a4a80] bg-[#0e1430] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">{children}</div>
)

// a bottom sheet for menus and news
const Sheet = ({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) => {
  // the sheet's box and the pop out from the button that opened it
  const { attach, panel } = useSheetMotion()
  return (
    <>
      {/* dims the game behind the sheet, the sheet stays sharp */}
      <FocusStage target={panel} active />
      <div className="fixed inset-0 z-30 flex items-end justify-center bg-[rgba(3,5,16,0.75)]" onClick={onClose}>
        <div ref={attach} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="pop-in flex max-h-[90dvh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-2xl border-t-2 border-[#7fe3ff] bg-[#0e1430] px-4 pb-7 pt-4 font-['Chakra_Petch',sans-serif] text-[#e6ecff]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="m-0 text-2xl font-bold">{title}</h2>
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
        <span className="text-[22px] font-bold text-[#7fe3ff]">{GAME_NAME}</span>
        <h1 className="m-0 text-3xl font-bold">{seated ? "You're in" : 'Room is full'}</h1>
        <p className="m-0 text-[17px] text-[#b8c2ea]">{seated ? 'Waiting for the host to start. 5 to 10 players.' : 'The host can make space for you.'}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {snap.lobby.map((p) => <li key={p.id} className={`rounded-[10px] border p-3.5 text-lg font-bold ${p.id === me ? 'border-[#7fe3ff] bg-[#10183a]' : 'border-[#3a4a80]'}`}>{p.name}{p.id === me ? ' (you)' : ''}</li>)}
        </ul>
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

  return <Bridge game={game} me={player} code={code} act={act} host={host} />
}

function Bridge({ game, me, code, act, host }: { game: GameState; me: Player; code: string; act: Act; host?: HostTools }) {
  const [rules, setRules] = useState(false)
  const [menu, setMenu] = useState(false)
  const [ending, setEnding] = useState<null | 'again' | 'setup'>(null)
  // host picking a player who left, then confirming
  const [removing, setRemoving] = useState<string | null>(null)
  const [removeOpen, setRemoveOpen] = useState(false)
  // news from before this phone loaded isn't news, a new game starts the count over
  const [seen, setSeen] = useState<Seen>(() => seenNow(game))
  const fresh = freshNews(game, seen, me.id)
  const myRole = game.roles[me.id] as Role | undefined

  // a new step starts at the top of the page
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [game.phase, game.run])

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
      <div className="rounded-[10px] border border-[#3a4a80] bg-[#10183a] p-3 text-center">
        <div className="text-xs font-bold tracking-[0.14em] text-[#9aa6d6]">ROOM CODE</div>
        <div className="text-4xl font-bold tracking-[0.06em] text-[#7fe3ff]">{prettyCode(code)}</div>
      </div>
      {host && (
        <>
          {/* a phone that died on the role screen would hold everyone up */}
          {game.phase === 'reveal' && <button type="button" onClick={() => { host.skip(); setMenu(false) }} className={SECONDARY}>Start without waiting for everyone</button>}
          {/* takes out a player whose phone is gone, so nobody waits on them */}
          {game.phase !== 'over' && (removeOpen ? (
            <div className="flex flex-col gap-2 rounded-xl border border-[#3a4a80] p-3">
              <span className="text-lg font-bold">Who left?</span>
              <span className="text-[15px] text-[#b8c2ea]">They are out like an ejected player and their role stays secret. If they were the Traitor, the game ends with no winner.</span>
              <Picker game={game} me={me.id} reasonFor={(p) => (p.id === me.id ? 'You' : p.left ? 'Left the game' : p.ejected ? 'Ejected' : null)} selected={removing} onSelect={setRemoving} />
              {/* confirm stays in sight at the bottom of the sheet with 10 players */}
              <div className="sticky -bottom-7 flex flex-col gap-2 bg-[#0e1430] pb-7 pt-2">
                {removing && (
                  /* removing someone needs a hold */
                  <HoldButton label={`Hold to remove ${nameOf(game, removing)}`} onConfirm={() => { host.remove(removing); closeMenu() }} wrapClassName="flex w-full" className={`${DANGER} w-full`}>Yes, remove {nameOf(game, removing)}</HoldButton>
                )}
                <button type="button" onClick={() => { setRemoveOpen(false); setRemoving(null) }} className={SECONDARY}>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setRemoveOpen(true)} className={SECONDARY}>Remove a player who left</button>
          ))}
          {ending === 'again' ? (
            <HoldButton label="Hold to deal new roles" onConfirm={() => { host.playAgain(); setMenu(false); setEnding(null) }} wrapClassName="flex w-full" className={`${PRIMARY} w-full`}>Yes, deal new roles</HoldButton>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setEnding('again') }} className={SECONDARY}>Play again</button>
          )}
          {ending === 'setup' ? (
            <HoldButton label="Hold to end this game" onConfirm={host.toSetup} wrapClassName="flex w-full" className={`${DANGER} w-full`}>Yes, end this game</HoldButton>
          ) : (
            <button type="button" onClick={() => { shieldTaps(); setEnding('setup') }} className={SECONDARY}>End game and go back to setup</button>
          )}
          <p className="m-0 text-sm text-[#9aa6d6]">Your phone runs the game. Keep this page open or everyone waits until you're back.</p>
        </>
      )}
      {!host && <Link to="/" className={`${SECONDARY} flex items-center justify-center no-underline`}>Leave the game</Link>}
    </Sheet>
  )

  return (
    <Frame>
      {/* title, rules and menu */}
      <header className="flex items-center justify-between gap-2">
        <span className="whitespace-nowrap text-xl font-bold text-[#7fe3ff]">{GAME_NAME}</span>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => setRules(true)} className={HEADER_BTN}>Rules</button>
          <button type="button" onClick={() => setMenu(true)} aria-label={host ? 'Menu and host tools' : 'Menu'} className={HEADER_BTN}>Menu</button>
        </div>
      </header>

      {game.phase === 'reveal' ? (
        <RoleReveal game={game} me={me} act={act} />
      ) : game.phase === 'over' ? (
        <GameOver game={game} me={me} host={host} />
      ) : (
        <>
          {me.ejected && <p className="m-0 rounded-xl border-2 border-[#ff8a5c] p-3 text-[15px] font-bold text-[#ff8a5c]">{me.left ? 'The host took you out of the game because you left.' : 'You were ejected.'} You can watch, but you can't vote or be picked.</p>}
          <Board game={game} me={me} />
          <Turn key={`${game.phase}-${game.captainId}-${game.powerTarget ?? ''}-${game.vetoRefused}`} game={game} me={me} act={act} />
          {myRole && <MyRole game={game} me={me} role={myRole} />}
        </>
      )}

      {/* news everyone should hear about, shown until this phone taps it away */}
      {fresh.length > 0 && (
        <Sheet title="What just happened" onClose={() => setSeen(seenNow(game))}>
          {fresh.map((e, i) => <News key={i} game={game} e={e} me={me.id} />)}
          <button type="button" onClick={() => setSeen(seenNow(game))} className={PRIMARY}>Got it</button>
        </Sheet>
      )}

      {menuSheet}
      <RulesDrawer open={rules} onClose={() => setRules(false)} title={`How to play ${GAME_NAME}`} className="bc-drawer">
        <RulesContent />
      </RulesDrawer>
    </Frame>
  )
}

// one piece of news in plain words
function News({ game, e, me }: { game: GameState; e: BcEvent; me: string }) {
  // a name on its own in the vote list
  const who = (id: string) => (id === me ? 'You' : nameOf(game, id))
  const text = newsText(game, e, me)
  if (e.k === 'vote') {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-[#3a4a80] p-3">
        <span className={`text-xl font-bold ${e.passed ? 'text-[#7fe3ff]' : 'text-[#ff8a5c]'}`}>{e.passed ? 'Vote passed' : 'Vote failed'}</span>
        <span className="text-[15px] text-[#b8c2ea]">{text}</span>
        {/* everyone's vote, shown together */}
        <ul className="m-0 grid list-none grid-cols-2 gap-1.5 p-0">
          {Object.entries(e.votes).map(([id, yes]) => (
            <li key={id} className="flex justify-between gap-2 rounded-lg bg-[#10183a] px-3 py-2 text-[15px] font-bold">
              <span className="truncate">{who(id)}</span><span className={yes ? 'text-[#7fe3ff]' : 'text-[#ff8a5c]'}>{yes ? 'Yes' : 'No'}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  const line = (text: string, color = '#e6ecff') => <p className="m-0 rounded-xl border border-[#3a4a80] p-3 text-lg font-bold" style={{ color }}>{text}</p>
  if (e.k === 'win') return null
  // orange for things that hurt, cyan for crew directives
  const color = e.k === 'enact' ? (e.card === 'crew' ? '#7fe3ff' : '#ff8a5c') : e.k === 'eject' || e.k === 'left' ? '#ff8a5c' : '#e6ecff'
  return line(text, color)
}

// both tracks, failed votes, the draw pile and who holds office
function Board({ game, me }: { game: GameState; me: Player }) {
  const track = powerTrack(game.players.length)
  const next = game.mutiny < 5 ? track[game.mutiny] : null
  // what the next mutiny directive does
  const nextText = game.mutiny >= 5 ? 'Next mutiny: Mutineers win' : `Next mutiny: ${next ? POWER_NAME[next] : 'no power'}${game.mutiny === 4 ? ', veto unlocks' : ''}`
  const officerLabel = game.phase === 'vote' ? 'Nominated First Officer' : 'First Officer'
  return (
    <section aria-label="Ship board" className="flex flex-col gap-2.5">
      {/* crew track, 5 slots */}
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-bold text-[#7fe3ff]">Crew {game.crew}/{CREW_TO_WIN}</span>
        <div className="grid grid-cols-5 gap-1">
          {Array.from({ length: CREW_TO_WIN }, (_, i) => <div key={i} className={`h-3.5 rounded-[3px] ${i < game.crew ? 'bg-[#7fe3ff]' : 'bg-[#1d2650]'} ${i === game.crew - 1 ? 'bc-glow' : ''}`} />)}
        </div>
      </div>
      {/* mutiny track, 6 slots across the full width with the power under each */}
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-bold text-[#ff8a5c]">Mutiny {game.mutiny}/{MUTINY_TO_WIN}</span>
        <div className="grid grid-cols-6 gap-1">
          {Array.from({ length: MUTINY_TO_WIN }, (_, i) => {
            const p = track[i]
            const label = i === 5 ? 'Win' : p ? `${POWER_SHORT[p]}${i === 4 ? ' + veto' : ''}` : ''
            return (
              <div key={i} className="flex flex-col gap-0.5">
                <div className={`h-3.5 rounded-[3px] ${i < game.mutiny ? 'bg-[#ff8a5c]' : 'bg-[#1d2650]'} ${i === game.mutiny - 1 ? 'bc-glow' : ''}`} />
                <span className="break-words text-[12px] leading-tight text-[#b8c2ea]">{label}</span>
              </div>
            )
          })}
        </div>
      </div>
      {/* failed votes, draw pile, what's coming */}
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-[#9aa6d6]">
        <span className="flex items-center gap-1">Failed votes
          {[0, 1, 2].map((i) => <span key={i} aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-full border border-[#ff8a5c] ${i < game.failed ? 'bg-[#ff8a5c]' : ''}`} />)}
          <span className="font-bold text-[#e6ecff]">{game.failed}/3</span>
        </span>
        <span>Draw pile <span className="font-bold text-[#e6ecff]">{game.drawCount}</span></span>
        <span>{nextText}</span>
        {game.mutiny >= 3 && <span className="text-[#ff8a5c]">Traitor elected First Officer now wins for the Mutineers</span>}
        {vetoUnlocked(game) && <span className="text-[#ff8a5c]">Veto unlocked</span>}
      </div>
      {/* captain and first officer badges */}
      <div className="flex gap-2.5">
        <div className="flex-1 rounded-[10px] border border-[#7fe3ff] bg-[#10183a] px-2.5 py-2">
          <div className="text-xs text-[#7fe3ff]">Captain{game.captainId === me.id ? ' (you)' : ''}</div>
          <div className="truncate text-lg font-bold">{nameOf(game, game.captainId)}</div>
        </div>
        <div className={`flex-1 rounded-[10px] border bg-[#10183a] px-2.5 py-2 ${game.officerId ? 'border-[#7fe3ff]' : 'border-[#3a4a80]'}`}>
          <div className="text-xs text-[#9aa6d6]">{officerLabel}{game.officerId === me.id ? ' (you)' : ''}</div>
          <div className="truncate text-lg font-bold">{game.officerId ? nameOf(game, game.officerId) : 'Not picked yet'}</div>
        </div>
      </div>
    </section>
  )
}

// whatever this phone has to do right now, or who we're waiting on
function Turn({ game, me, act }: { game: GameState; me: Player; act: Act }) {
  const [sel, setSel] = useState<string | null>(null)
  const [idx, setIdx] = useState<number | null>(null)
  const [confirm, setConfirm] = useState(false)
  const captain = nameOf(game, game.captainId)
  const officer = nameOf(game, game.officerId)
  const isCaptain = game.captainId === me.id
  const isOfficer = game.officerId === me.id

  switch (game.phase) {
    // captain picks a first officer
    case 'nominate':
      if (!isCaptain) return <Waiting>{captain} (Captain) is picking a First Officer</Waiting>
      return (
        <section className={PANEL}>
          <h2 className="m-0 text-[22px] font-bold leading-tight">You're Captain this round. Pick your First Officer.</h2>
          <span className="text-[15px] text-[#b8c2ea]">Greyed out players can't be picked this time.</span>
          <Picker game={game} me={me.id} reasonFor={(p) => (p.id === me.id ? 'You' : ineligibleReason(game, p.id))} selected={sel} onSelect={setSel} />
          <Dock>
            <button type="button" disabled={!sel} onClick={() => sel && act({ type: 'nominate', target: sel })} className={PRIMARY}>{sel ? `Put ${nameOf(game, sel)} up for the vote` : 'Pick someone first'}</button>
          </Dock>
        </section>
      )

    // everyone still aboard votes yes or no
    case 'vote': {
      const aboard = living(game).length
      const mine = game.votes[me.id]
      return (
        <section className={PANEL}>
          <h2 className="m-0 text-[22px] font-bold">Vote on the command team</h2>
          <p className="m-0 text-[17px]">Captain <b>{captain}</b> with First Officer <b>{officer}</b></p>
          <span role="status" className="text-[15px] text-[#b8c2ea]">{game.voted.length} of {aboard} voted. Votes show together when everyone is in.</span>
          {me.ejected ? (
            <span className="text-[15px] font-bold text-[#9aa6d6]">You're out of the game, so you don't vote.</span>
          ) : mine !== undefined || game.voted.includes(me.id) ? (
            <span className="text-lg font-bold">You voted {mine === undefined ? '' : mine ? 'Yes' : 'No'}. Waiting for the others<span className="anim-dots">...</span></span>
          ) : (
            <div className="flex gap-3">
              <button type="button" onClick={() => act({ type: 'vote', yes: true })} className="min-h-[78px] flex-1 rounded-xl bg-[#7fe3ff] text-[26px] font-bold text-[#070b1f]">Yes</button>
              <button type="button" onClick={() => act({ type: 'vote', yes: false })} className="min-h-[78px] flex-1 rounded-xl bg-[#ff8a5c] text-[26px] font-bold text-[#070b1f]">No</button>
            </div>
          )}
        </section>
      )
    }

    // captain scraps one of three in private
    case 'discard':
      if (!isCaptain) return <Waiting>{captain} (Captain) is picking a directive to scrap</Waiting>
      return (
        <section className={PANEL}>
          <h2 className="m-0 text-[22px] font-bold">Pick one directive to scrap</h2>
          <span className="text-[15px] text-[#b8c2ea]">The other two go to {officer}. Nobody sees the one you scrap.</span>
          <Cover label="your 3 directives">
            {game.hand.length === 0 ? <Waiting>Unlocking your directives</Waiting> : game.hand.map((c, i) => <Directive key={i} card={c} selected={idx === i} tag={idx === i ? 'Scrap' : ''} onPick={() => setIdx(i)} />)}
            <button type="button" disabled={idx === null} onClick={() => idx !== null && act({ type: 'discard', index: idx })} className={PRIMARY}>{idx === null ? 'Tap the one to scrap' : `Scrap it and pass 2 to ${officer}`}</button>
          </Cover>
        </section>
      )

    // first officer enacts one of two, or asks to veto
    case 'enact': {
      if (!isOfficer) return <Waiting>{officer} (First Officer) is picking a directive to enact</Waiting>
      const canVeto = vetoUnlocked(game) && !game.vetoRefused
      return (
        <section className={PANEL}>
          <h2 className="m-0 text-[22px] font-bold">Pick one directive to enact</h2>
          <span className="text-[15px] text-[#b8c2ea]">{game.vetoRefused ? `${captain} refused the veto. You have to enact one.` : 'The other one gets scrapped. Nobody sees it.'}</span>
          <Cover label="your 2 directives">
            {game.hand.length === 0 ? <Waiting>Unlocking your directives</Waiting> : game.hand.map((c, i) => <Directive key={i} card={c} selected={idx === i} tag={idx === i ? 'Enact' : ''} onPick={() => setIdx(i)} />)}
            <button type="button" disabled={idx === null} onClick={() => idx !== null && act({ type: 'enact', index: idx })} className={PRIMARY}>{idx === null ? 'Tap the one to enact' : 'Enact it'}</button>
            {canVeto && <button type="button" onClick={() => act({ type: 'veto' })} className={DANGER}>Ask to veto both</button>}
          </Cover>
        </section>
      )
    }

    // captain says yes or no to the veto
    case 'veto':
      if (!isCaptain) return <Waiting>{officer} asked to veto. {captain} (Captain) is deciding</Waiting>
      return (
        <section className={PANEL}>
          <h2 className="m-0 text-[22px] font-bold">{officer} wants to veto both directives</h2>
          <span className="text-[15px] text-[#b8c2ea]">Agree: both are scrapped, nothing is enacted, and the failed votes go up by 1. Refuse: {officer} has to enact one.</span>
          <Cover label="the 2 directives">
            {game.hand.map((c, i) => <Directive key={i} card={c} />)}
          </Cover>
          <div className="flex gap-3">
            <button type="button" onClick={() => act({ type: 'vetoAnswer', agree: true })} className={`${PRIMARY} flex-1`}>Agree to veto</button>
            <button type="button" onClick={() => act({ type: 'vetoAnswer', agree: false })} className={`${DANGER} flex-1`}>Refuse</button>
          </div>
        </section>
      )

    // captain uses the power the mutiny directive gave
    case 'power': {
      const power = game.power!
      if (!isCaptain) return <Waiting>{captain} (Captain) is using a power: {POWER_NAME[power]}</Waiting>
      const others = (p: Player) => (p.id === me.id ? 'You' : p.left ? 'Left the game' : p.ejected ? 'Ejected' : null)
      return (
        <section className={PANEL}>
          <span className="text-sm font-bold tracking-[0.12em] text-[#ff8a5c]">POWER</span>
          <h2 className="m-0 text-[22px] font-bold">{POWER_NAME[power]}</h2>
          <span className="text-[15px] text-[#b8c2ea]">{POWER_HELP[power]}</span>

          {/* scan: pick someone, then see the result in private */}
          {power === 'scan' && !game.powerTarget && (
            <>
              <Picker game={game} me={me.id} reasonFor={(p) => others(p) ?? (game.scanned.includes(p.id) ? 'Already scanned' : null)} selected={sel} onSelect={setSel} />
              <Dock>
                <button type="button" disabled={!sel} onClick={() => sel && act({ type: 'scan', target: sel })} className={PRIMARY}>{sel ? `Scan ${nameOf(game, sel)}` : 'Pick someone to scan'}</button>
              </Dock>
            </>
          )}
          {power === 'scan' && game.powerTarget && (() => {
            const result = game.scans.find((x) => x.target === game.powerTarget)
            return (
              <>
                <Cover label="the scan result">
                  {result ? (
                    <p className="m-0 rounded-xl border-2 p-4 text-2xl font-bold" style={{ borderColor: roleColor(result.team), color: roleColor(result.team) }}>{nameOf(game, result.target)} is {result.team === 'crew' ? 'Crew' : 'a Mutineer'}</p>
                  ) : <Waiting>Unlocking the result</Waiting>}
                </Cover>
                <button type="button" onClick={() => act({ type: 'done' })} className={PRIMARY}>Done, next round</button>
              </>
            )
          })()}

          {/* peek: the top 3 in order */}
          {power === 'peek' && (
            <>
              <Cover label="the next 3 directives">
                {game.peek ? game.peek.map((c, i) => <Directive key={i} card={c} tag={['Top', '2nd', '3rd'][i]} />) : <Waiting>Unlocking the directives</Waiting>}
              </Cover>
              <button type="button" onClick={() => act({ type: 'done' })} className={PRIMARY}>Done, next round</button>
            </>
          )}

          {/* pick the next captain */}
          {power === 'pick' && (
            <>
              <Picker game={game} me={me.id} reasonFor={others} selected={sel} onSelect={setSel} />
              <Dock>
                <button type="button" disabled={!sel} onClick={() => sel && act({ type: 'pick', target: sel })} className={PRIMARY}>{sel ? `Make ${nameOf(game, sel)} the next Captain` : 'Pick the next Captain'}</button>
              </Dock>
            </>
          )}

          {/* eject, with a second tap to be sure */}
          {power === 'eject' && (
            <>
              <Picker game={game} me={me.id} reasonFor={others} selected={sel} onSelect={(id) => { setSel(id); setConfirm(false) }} />
              <Dock>
                {confirm && sel ? (
                  <div className="flex gap-3">
                    <button type="button" onClick={() => act({ type: 'eject', target: sel })} className={`${DANGER} flex-1`}>Yes, eject {nameOf(game, sel)}</button>
                    <button type="button" onClick={() => setConfirm(false)} className={SECONDARY}>Cancel</button>
                  </div>
                ) : (
                  <button type="button" disabled={!sel} onClick={() => { shieldTaps(); setConfirm(true) }} className={DANGER}>{sel ? `Eject ${nameOf(game, sel)}` : 'Pick someone to eject'}</button>
                )}
              </Dock>
            </>
          )}
        </section>
      )
    }
  }
  return null
}

// the start of the game: your role behind a cover, then ready
function RoleReveal({ game, me, act }: { game: GameState; me: Player; act: Act }) {
  const role = game.roles[me.id] as Role | undefined
  const ready = game.ready.includes(me.id)
  return (
    <section className={PANEL}>
      <h1 className="m-0 text-[26px] font-bold leading-tight">Your secret role</h1>
      <span className="text-[15px] text-[#b8c2ea]">Look at it on your own, then tap I'm ready. The game starts when everyone is ready.</span>
      <Cover label="your role">
        {role ? <RoleCard game={game} me={me} role={role} /> : <Waiting>Unlocking your role</Waiting>}
      </Cover>
      <button type="button" disabled={ready} onClick={() => act({ type: 'ready' })} className={PRIMARY}>{ready ? 'Waiting for the others' : "I'm ready"}</button>
      <span role="status" className="text-center text-sm text-[#9aa6d6]">{living(game).filter((p) => game.ready.includes(p.id)).length} of {living(game).length} players ready</span>
    </section>
  )
}

// your role, goal and anyone you know about
function RoleCard({ game, me, role }: { game: GameState; me: Player; role: Role }) {
  const known = Object.entries(game.roles).filter(([id]) => id !== me.id)
  const color = roleColor(role)
  return (
    <div className="flex flex-col gap-3 rounded-xl border-2 p-4" style={{ borderColor: color }}>
      <span className="text-sm font-bold text-[#9aa6d6]">Only you can see this</span>
      <span className="text-[34px] font-bold leading-none" style={{ color }}>{role === 'crew' ? 'You are Loyal Crew' : role === 'traitor' ? 'You are the Traitor' : 'You are a Mutineer'}</span>
      <span className="text-[16px] leading-snug">{ROLE_GOAL[role]}</span>
      {role !== 'crew' && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[17px] font-bold">Your side</span>
          {known.length === 0 && <span className="text-[15px] text-[#b8c2ea]">You don't know who the Mutineers are. They know you.</span>}
          {known.map(([id, r]) => (
            <div key={id} className="flex min-h-11 items-center justify-between border-b border-[#1d2650] text-lg font-bold">
              <span>{nameOf(game, id)}</span><span style={{ color: roleColor(r) }}>{ROLE_NAME[r]}</span>
            </div>
          ))}
        </div>
      )}
      <span className="text-sm leading-snug text-[#9aa6d6]">{knowledgeText(game.players.length)}</span>
    </div>
  )
}

// your role again mid game, plus anything you scanned
function MyRole({ game, me, role }: { game: GameState; me: Player; role: Role }) {
  return (
    <div className="mt-2 flex flex-col gap-3">
      <Cover label="your role">
        <RoleCard game={game} me={me} role={role} />
        {game.scans.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-xl border border-[#3a4a80] p-3">
            <span className="font-bold">Your scans</span>
            {game.scans.map((s) => <span key={s.target} style={{ color: roleColor(s.team) }} className="font-bold">{nameOf(game, s.target)}: {s.team === 'crew' ? 'Crew' : 'Mutineer'}</span>)}
          </div>
        )}
      </Cover>
    </div>
  )
}

// the end: who won, why, and every role
function GameOver({ game, me, host }: { game: GameState; me: Player; host?: HostTools }) {
  const crewWon = game.winner === 'crew'
  // nobody wins when the traitor left or too few were left
  const noWinner = game.winner === null
  const color = noWinner ? '#e6ecff' : crewWon ? '#7fe3ff' : '#ff8a5c'
  const myRole = game.roles[me.id] as Role | undefined
  const iWon = myRole ? (myRole === 'crew') === crewWon : false
  return (
    <section className={PANEL} style={{ borderColor: color }}>
      <span className="text-sm font-bold text-[#9aa6d6]">{noWinner ? 'The game was stopped' : iWon ? 'Your side won' : 'Your side lost'}</span>
      <h1 className="m-0 text-[40px] font-bold leading-none" style={{ color }}>{noWinner ? 'Nobody wins' : crewWon ? 'The Crew win' : 'The Mutineers win'}</h1>
      <span className="text-lg">{game.winReason ? WIN_TEXT[game.winReason] : ''}</span>
      <span className="text-[15px] text-[#b8c2ea]">Crew {game.crew}/{CREW_TO_WIN} · Mutiny {game.mutiny}/{MUTINY_TO_WIN}</span>
      {/* every role, out in the open now */}
      <h2 className="m-0 mt-2 text-xl font-bold">Everyone's role</h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {game.players.map((p) => {
          const r = game.roles[p.id] as Role | undefined
          return (
            <li key={p.id} className="flex min-h-12 items-center justify-between gap-2 border-b border-[#1d2650] text-lg font-bold">
              <span>{p.name}{p.id === me.id ? ' (you)' : ''}{p.left ? ' · left' : p.ejected ? ' · ejected' : ''}</span>
              {r && <span style={{ color: roleColor(r) }}>{ROLE_NAME[r]}</span>}
            </li>
          )
        })}
      </ul>
      {host ? (
        <div className="flex flex-col gap-2.5">
          {/* hidden when removals left too few players, back to setup is the way on */}
          {host.canPlayAgain && <button type="button" onClick={host.playAgain} className={PRIMARY}>Play again</button>}
          <button type="button" onClick={host.toSetup} className={SECONDARY}>Back to setup</button>
        </div>
      ) : <Waiting>Waiting for the host to start the next game</Waiting>}
    </section>
  )
}
