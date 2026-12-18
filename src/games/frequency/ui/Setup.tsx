// the host's setup screen: room code, who's joined, teams or co-op, team split and the goal

import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { GlidePill, HoldButton } from '../../../ui'
import type { SetupProps } from '../../../platform/types'
import { COOP_DECK, GOAL_DEFAULT, GOAL_MAX, GOAL_MIN, MAX_PLAYERS, MIN_PER_TEAM, MIN_TEAM_PLAYERS, teamName } from '../engine'
import type { GameConfig, Mode, Team } from '../engine'
import { GAME_NAME, PANEL, PRIMARY, SECONDARY, TEAM_COLOR } from './look'
import '../theme.css'

export default function Setup({ code, me, lobby, kick, onStart }: SetupProps<GameConfig>) {
  const [mode, setMode] = useState<Mode>('teams')
  // the row of mode buttons, the glide pill lives inside it
  const modeRow = useRef<HTMLDivElement>(null)
  const [picked, setPicked] = useState<Record<string, Team>>({})
  const [goal, setGoal] = useState(GOAL_DEFAULT)
  const n = lobby.length

  // everyone's team, people the host hasn't moved alternate by seat
  const teams: Record<string, Team> = Object.fromEntries(lobby.map((p, i) => [p.id, picked[p.id] ?? ((i % 2) as Team)]))
  const sizes = [0, 1].map((t) => lobby.filter((p) => teams[p.id] === t).length)

  // shuffles everyone into two even teams
  const shuffleTeams = () => {
    const order = [...lobby].sort(() => Math.random() - 0.5)
    setPicked(Object.fromEntries(order.map((p, i) => [p.id, (i % 2) as Team])))
  }

  // what the start button says, including why it can't start yet
  const why = mode === 'coop'
    ? n < 2 ? 'Need 1 more player' : null
    : n < MIN_TEAM_PLAYERS ? `Need ${MIN_TEAM_PLAYERS - n} more player${MIN_TEAM_PLAYERS - n === 1 ? '' : 's'} for teams` : sizes.some((s) => s < MIN_PER_TEAM) ? `Each team needs ${MIN_PER_TEAM} players` : null
  const start = () => !why && onStart({ players: lobby, mode, teams: mode === 'teams' ? teams : undefined, goal })

  return (
    <div className="fq-root min-h-[100dvh]">
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-10 pt-[18px]">
        {/* back link, rules link and the join code */}
        <header className="flex items-center justify-between gap-2">
          <Link to="/" className="inline-flex min-h-11 items-center font-extrabold no-underline">Back to PartyBox</Link>
          <Link to="/games/frequency/rules" className="font-extrabold no-underline">Rules</Link>
        </header>
        <h1 className="fq-display m-0 text-[48px] leading-none">{GAME_NAME}</h1>
        <div className="fq-face p-4 text-center">
          <div className="text-xs font-extrabold tracking-[0.16em] text-[#c9b394]">JOIN ON YOUR PHONE</div>
          <div className="fq-display text-[56px] leading-none tracking-[0.08em] text-[#ffb547]">{prettyCode(code)}</div>
          <div className="text-sm text-[#c9b394]">{location.host}/play</div>
        </div>

        {/* teams or co-op */}
        <section className={PANEL}>
          <h2 className="fq-display m-0 text-[28px] leading-none">How to play</h2>
          {/* the two options share one sliding pill that glides to the picked one */}
          <div ref={modeRow} className="glide-host relative grid grid-cols-2 gap-2">
            <GlidePill hostRef={modeRow} activeKey={mode} className="bg-[#ffb547]" />
            {([['teams', 'Two teams', '4 or more players'], ['coop', 'All together', '2 or more players']] as const).map(([m, label, sub]) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`flex min-h-[64px] flex-col items-start justify-center rounded-[10px] border-2 border-[#6b4a2f] bg-transparent px-3 text-left ${mode === m ? 'border-[#ffb547] text-[#24160e]' : 'text-[#f5e6cf]'}`}>
                <span className="text-[17px] font-extrabold">{label}</span>
                <span className="text-[13px] font-semibold">{sub}</span>
              </button>
            ))}
          </div>
          <p className="m-0 text-[15px] text-[#d8c4a6]">{mode === 'teams' ? 'Two teams take turns. First team to the goal wins.' : `One group plays a deck of ${COOP_DECK} cards and goes for the best total.`}</p>
        </section>

        {/* who's joined, with team buttons in teams mode */}
        <section className={PANEL}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="fq-display m-0 text-[28px] leading-none">Players</h2>
            <span className="text-[15px] font-extrabold text-[#c9b394]">{n} joined · up to {MAX_PLAYERS}</span>
          </div>
          {mode === 'teams' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[15px] font-extrabold"><span style={{ color: TEAM_COLOR[0] }}>Team 1: {sizes[0]}</span> · <span style={{ color: TEAM_COLOR[1] }}>Team 2: {sizes[1]}</span></span>
              <button type="button" onClick={shuffleTeams} className={SECONDARY}>Shuffle teams</button>
            </div>
          )}
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {lobby.map((p) => {
              const t = teams[p.id]
              return (
                <li key={p.id} className="flex min-h-[52px] items-center gap-2 rounded-[10px] border border-[#6b4a2f] bg-[#2c1b10] px-3">
                  <span className="min-w-0 flex-1 truncate text-lg font-extrabold">{p.name}{p.id === me ? ' (you)' : ''}</span>
                  {/* tap to move this player to the other team */}
                  {mode === 'teams' && (
                    <button type="button" onClick={() => setPicked({ ...teams, [p.id]: t === 0 ? 1 : 0 })} aria-label={`${p.name} is on ${teamName(t)}, move to ${teamName(t === 0 ? 1 : 0)}`} className="min-h-11 rounded-md border-2 px-3 text-[15px] font-extrabold" style={{ borderColor: TEAM_COLOR[t], color: TEAM_COLOR[t] }}>
                      {teamName(t)}
                    </button>
                  )}
                  {/* the host can't kick themselves */}
                  {/* kicking someone needs a hold so a stray tap doesn't remove them */}
                  {p.id !== me && <HoldButton label={`Hold to remove ${p.name}`} onConfirm={() => kick(p.id)} className="h-11 w-11 shrink-0 rounded-md text-xl font-extrabold text-[#ff7a6b]">✕</HoldButton>}
                </li>
              )
            })}
          </ul>
          <p className="m-0 text-[15px] text-[#d8c4a6]">You're playing too. Everyone else opens {location.host}/play and types the code.</p>
        </section>

        {/* the points goal, teams only */}
        {mode === 'teams' && (
          <section className={PANEL}>
            <h2 className="fq-display m-0 text-[28px] leading-none">Goal</h2>
            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => setGoal((g) => Math.max(GOAL_MIN, g - 1))} disabled={goal <= GOAL_MIN} aria-label="Lower the goal" className="h-12 w-12 rounded-[10px] border-2 border-[#f5e6cf] text-2xl font-extrabold disabled:opacity-40">−</button>
              <span className="text-center"><span className="fq-display block text-[44px] leading-none text-[#ffb547]" aria-live="polite">{goal}</span><span className="text-sm font-extrabold">points to win</span></span>
              <button type="button" onClick={() => setGoal((g) => Math.min(GOAL_MAX, g + 1))} disabled={goal >= GOAL_MAX} aria-label="Raise the goal" className="h-12 w-12 rounded-[10px] border-2 border-[#f5e6cf] text-2xl font-extrabold disabled:opacity-40">+</button>
            </div>
            <p className="m-0 text-sm text-[#d8c4a6]">{GOAL_MIN} to {GOAL_MAX}. Team 1 goes first, so Team 2 starts with 1 point.</p>
          </section>
        )}

        <button type="button" disabled={!!why} onClick={start} className={`${PRIMARY} disabled:opacity-60`}>{why ?? 'Start the game'}</button>
      </main>
    </div>
  )
}
