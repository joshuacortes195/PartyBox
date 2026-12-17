// the host's setup screen: the room code, who's joined, and what this table size plays

import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { HoldButton } from '../../../ui'
import type { SetupProps } from '../../../platform/types'
import { START } from '../engine'
import type { GameConfig } from '../engine'
import { Panel, Space } from './Space'

export default function Setup({ code, me, lobby, kick, onStart }: SetupProps<GameConfig>) {
  const n = lobby.length
  const ready = n >= 2 && n <= 4
  // the plan for this many players, or for 2 while people are still joining
  const size = Math.min(4, Math.max(2, n))
  const plan = START[size]
  // what the start button says, including why it can't start yet
  const label = n < 2 ? `Need ${2 - n} more player${2 - n === 1 ? '' : 's'}` : n > 4 ? 'Too many players, 4 max' : 'Start level 1'

  return (
    <Space>
      {/* title and a way home */}
      <header className="flex flex-col gap-1">
        <Link to="/" className="flex min-h-11 items-center self-start font-bold no-underline">Back to PartyBox</Link>
        <h1 className="m-0 text-4xl font-extrabold">Count Up</h1>
        <p className="m-0 text-[15px] text-[#b9c4e8]">Play every card in order, lowest first, without saying a word.</p>
      </header>

      {/* the big join code */}
      <Panel className="flex flex-col items-center gap-1 border border-[#3b4a7a] px-4 py-4 text-center">
        <span className="text-xs font-bold tracking-[0.16em] text-[#9db8ff]">JOIN ON YOUR PHONE</span>
        <span className="text-5xl font-extrabold tracking-[0.08em]">{prettyCode(code)}</span>
        <span className="text-sm text-[#b9c4e8]">{location.host}/play</span>
      </Panel>

      {/* players who joined, with kick buttons */}
      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-xl font-extrabold">Players</h2>
          <span className="text-sm font-bold text-[#b9c4e8]">{n} of 4 · 2 needed</span>
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {lobby.map((p) => (
            <li key={p.id} className="anim-rise flex min-h-12 items-center gap-3 rounded-xl bg-[#0e1430] px-4">
              <span className="h-3 w-3 rounded-full bg-[#9db8ff]" aria-hidden="true" />
              <span className="flex-1 text-lg font-bold">{p.name}{p.id === me ? ' (you)' : ''}</span>
              {/* kicking someone needs a hold so a stray tap doesn't remove them */}
              {p.id !== me && <HoldButton label={`Hold to remove ${p.name}`} onConfirm={() => kick(p.id)} className="h-11 w-11 rounded-full border border-[#3b4a7a] text-lg font-bold text-[#ff7a90]">✕</HoldButton>}
            </li>
          ))}
        </ul>
        {n === 1 && <p className="m-0 rounded-xl border border-dashed border-[#3b4a7a] p-3.5 text-[15px] text-[#b9c4e8]">Waiting for phones. Open {location.host}/play and type the code.</p>}
      </section>

      {/* what this many players get */}
      <h2 className="m-0 text-xl font-extrabold">With {size} players</h2>
      <Panel className="-mt-1 flex items-center gap-3 p-3">
        <div className="rounded-lg bg-[#050816]/50 px-3.5 py-2 text-center">
          <div className="text-3xl font-extrabold leading-none">{plan.levels}</div>
          <div className="text-xs text-[#9db8ff]">levels</div>
        </div>
        <p className="m-0 text-[15px] font-bold leading-snug">Level 1 deals 1 card each, level 2 deals 2, and so on up to {plan.levels} cards each on the last level.</p>
      </Panel>
      <p className="m-0 text-sm text-[#b9c4e8]">2 players: 12 levels. 3 players: 10 levels. 4 players: 8 levels. A mistake deals the same level again, so you never lose progress. Clear the last level to win.</p>

      <button type="button" disabled={!ready} onClick={() => ready && onStart({ players: lobby })} className="mt-auto min-h-[58px] rounded-full bg-[#9db8ff] text-lg font-extrabold text-[#050816] disabled:bg-[#3b4a7a] disabled:text-[#b9c4e8]">{label}</button>
    </Space>
  )
}
