// the host's setup screen: room code, who's joined, and how the game ends

import { useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { HoldButton } from '../../../ui'
import type { SetupProps } from '../../../platform/types'
import { GOAL_POINTS, MAX_PLAYERS, MIN_PLAYERS, guessesFor, hidesGrid } from '../engine'
import type { GameConfig, Goal } from '../engine'
import { GO, tilt } from './look'
import { Frame, Title } from './parts'

// the two ways a game can end
const GOALS: { id: Goal; label: string; help: string }[] = [
  { id: 'five', label: `First to ${GOAL_POINTS}`, help: `The first player to ${GOAL_POINTS} points wins.` },
  { id: 'free', label: 'Free play', help: 'No winner, play as many rounds as you like.' },
]

export default function Setup({ code, me, lobby, kick, onStart }: SetupProps<Omit<GameConfig, 'seed'>>) {
  const [goal, setGoal] = useState<Goal>('five')
  const n = lobby.length
  const ok = n >= MIN_PLAYERS && n <= MAX_PLAYERS
  // what the start button says when it can't start yet
  const why = n < MIN_PLAYERS ? `Need ${MIN_PLAYERS - n} more player${MIN_PLAYERS - n === 1 ? '' : 's'} (3 to 8)` : n > MAX_PLAYERS ? 'Too many players, 8 at most' : 'Start the game'
  const size = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n))

  return (
    <Frame>
      {/* way home and the rules */}
      <header className="flex items-center justify-between gap-2">
        <Link to="/" className="inline-flex min-h-11 items-center font-extrabold">Back to PartyBox</Link>
        <Link to="/games/camouflage/rules" className="font-extrabold">Rules</Link>
      </header>
      <Title size={44} />
      <p className="m-0 text-[17px] font-bold">Everyone gets the secret word except the Hider. Give one word clues, then vote on who's bluffing.</p>

      {/* the big join code */}
      <div className="cm-sticker flex flex-col items-center gap-1 p-4 text-center" style={tilt(-1.5)}>
        <span className="text-xs font-extrabold tracking-[0.16em]">JOIN ON YOUR PHONE</span>
        <span className="cm-display text-5xl tracking-[0.08em] text-[#0f5132]">{prettyCode(code)}</span>
        <span className="text-sm font-bold">{location.host}/play</span>
      </div>

      {/* who's joined, with kick buttons */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="cm-display m-0 text-[26px] font-normal">Players</h2>
          <span className="text-[15px] font-extrabold">{n} joined · 3 to 8</span>
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {lobby.map((p) => (
            <li key={p.id} className="cm-chip flex min-h-[56px] items-center gap-3 bg-white px-3.5">
              <span className="flex-1 truncate text-lg font-extrabold">{p.name}{p.id === me ? ' (you)' : ''}</span>
              {/* the host can't kick themselves */}
              {/* kicking someone needs a hold so a stray tap doesn't remove them */}
              {p.id !== me && <HoldButton label={`Hold to remove ${p.name}`} onConfirm={() => kick(p.id)} className="h-11 w-11 rounded-full border-[3px] border-[#12301f] text-lg font-extrabold">✕</HoldButton>}
            </li>
          ))}
        </ul>
        <p className="m-0 text-[15px] font-bold">You're playing too. Everyone else opens {location.host}/play and types the code.</p>
      </section>

      {/* how the game ends */}
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="cm-display mb-2 p-0 text-[26px]">Goal</legend>
        <div className="grid grid-cols-2 gap-3">
          {GOALS.map((g) => (
            <label key={g.id} className={`cm-chip flex min-h-[88px] cursor-pointer flex-col gap-1 p-3 ${goal === g.id ? 'bg-[#0f5132] text-white' : 'bg-white'}`}>
              <input type="radio" name="goal" value={g.id} checked={goal === g.id} onChange={() => setGoal(g.id)} className="sr-only" />
              <span className="cm-display text-xl">{g.label}</span>
              <span className="text-sm font-bold">{g.help}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* what changes with this many players */}
      <p className="m-0 rounded-[18px] bg-[#c3e2bd] p-3.5 text-[15px] font-bold">
        With {size} players: {hidesGrid(size) ? 'the grid hides once the clues are done.' : 'the grid stays up the whole round.'} A caught Hider gets {guessesFor(size) === 2 ? '2 guesses' : '1 guess'} at the word.
      </p>

      <button type="button" disabled={!ok} onClick={() => ok && onStart({ players: lobby, goal })} className={GO}>{why}</button>
    </Frame>
  )
}
