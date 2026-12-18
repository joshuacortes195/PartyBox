// the host's setup screen: room code, who's aboard, and the role split for this many players

import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { HoldButton } from '../../../ui'
import type { SetupProps } from '../../../platform/types'
import { MAX_PLAYERS, MIN_PLAYERS, ROLE_COUNTS, powerTrack } from '../engine'
import type { GameConfig } from '../engine'
import { GAME_NAME, POWER_SHORT, knowledgeText } from '../words'
import '../theme.css'

export default function Setup({ code, me, lobby, kick, onStart }: SetupProps<Omit<GameConfig, 'seed'>>) {
  const n = lobby.length
  const ok = n >= MIN_PLAYERS && n <= MAX_PLAYERS
  const counts = ROLE_COUNTS[Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n))]
  // what the start button says when it can't start yet
  const why = n < MIN_PLAYERS ? `Need ${MIN_PLAYERS - n} more player${MIN_PLAYERS - n === 1 ? '' : 's'} (5 to 10)` : n > MAX_PLAYERS ? 'Too many players, 10 at most' : 'Start the game'

  return (
    <div className="bc-root min-h-[100dvh]">
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-10 pt-[18px]">
        {/* title and the join code */}
        <header className="flex items-center justify-between gap-2">
          <Link to="/" className="inline-flex min-h-11 items-center font-bold no-underline">Back to PartyBox</Link>
          <Link to="/games/bridge-command/rules" className="font-bold no-underline">Rules</Link>
        </header>
        <h1 className="m-0 text-[32px] font-bold leading-none text-[#7fe3ff]">{GAME_NAME}</h1>
        <div className="rounded-2xl border border-[#7fe3ff] bg-[#10183a] p-4 text-center">
          <div className="text-xs font-bold tracking-[0.16em] text-[#9aa6d6]">JOIN ON YOUR PHONE</div>
          <div className="text-5xl font-bold tracking-[0.08em] text-[#7fe3ff]">{prettyCode(code)}</div>
          <div className="text-sm text-[#b8c2ea]">{location.host}/play</div>
        </div>

        {/* who's aboard */}
        <section className="flex flex-col gap-2.5 rounded-2xl border border-[#3a4a80] bg-[#0e1430] p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="m-0 text-2xl font-bold">Crew aboard</h2>
            <span className="text-[15px] font-bold text-[#9aa6d6]">{n} seated · 5 to 10</span>
          </div>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {lobby.map((p) => (
              <li key={p.id} className="flex min-h-[52px] items-center gap-3 rounded-[10px] border border-[#3a4a80] bg-[#10183a] px-3.5">
                <span className="flex-1 text-lg font-bold">{p.name}{p.id === me ? ' (you)' : ''}</span>
                {/* the host can't kick themselves */}
                {/* kicking someone needs a hold so a stray tap doesn't remove them */}
                {p.id !== me && <HoldButton label={`Hold to remove ${p.name}`} onConfirm={() => kick(p.id)} className="h-11 w-11 rounded-lg text-xl font-bold text-[#ff8a5c]">✕</HoldButton>}
              </li>
            ))}
          </ul>
          <p className="m-0 text-[15px] text-[#b8c2ea]">You're playing too. Everyone else opens {location.host}/play and types the code.</p>
        </section>

        {/* the role split and powers for this many players */}
        <section className="flex flex-col gap-2 rounded-2xl border border-[#3a4a80] bg-[#0e1430] p-4">
          <h2 className="m-0 text-xl font-bold">With {Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n))} players</h2>
          <div className="flex flex-wrap gap-2 text-[15px] font-bold">
            <span className="rounded-lg border border-[#7fe3ff] px-2.5 py-1 text-[#7fe3ff]">{counts.crew} Loyal Crew</span>
            <span className="rounded-lg border border-[#ff8a5c] px-2.5 py-1 text-[#ff8a5c]">{counts.mutineers} Mutineer{counts.mutineers === 1 ? '' : 's'}</span>
            <span className="rounded-lg border border-[#ff8a5c] px-2.5 py-1 text-[#ff8a5c]">1 Traitor</span>
          </div>
          <span className="text-sm text-[#b8c2ea]">{knowledgeText(Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n)))}</span>
          <span className="text-sm text-[#b8c2ea]">Mutiny powers: {powerTrack(Math.max(MIN_PLAYERS, n)).map((p, i) => `${i + 1}. ${p ? POWER_SHORT[p] : 'none'}`).join(', ')}. Veto unlocks at 5.</span>
        </section>

        <button type="button" disabled={!ok} onClick={() => ok && onStart({ players: lobby })} className="min-h-14 rounded-[10px] bg-[#7fe3ff] px-4 text-lg font-bold text-[#070b1f]">{why}</button>
      </main>
    </div>
  )
}
