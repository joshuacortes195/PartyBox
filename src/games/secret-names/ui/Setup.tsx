// the host's setup screen: room code, who's joined, the two squads and each squad's clue giver

import { useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { HoldButton } from '../../../ui'
import type { LobbyPlayer, SetupProps } from '../../../platform/types'
import { MAX_PLAYERS, MIN_PLAYERS, other, shuffle } from '../engine'
import type { GameConfig, Player, Squad } from '../engine'
import { GAME_NAME, SQUAD_NAME } from '../words'
import { PRIMARY, SECONDARY, SQUAD_COLOR } from './look'
import '../theme.css'

// puts everyone on a squad, anyone new joins the smaller one
function assign(lobby: LobbyPlayer[], picked: Record<string, Squad>): Player[] {
  const size = { orange: 0, teal: 0 }
  return lobby.map((p) => {
    const squad = picked[p.id] ?? (size.orange <= size.teal ? 'orange' : 'teal')
    size[squad]++
    return { id: p.id, name: p.name, squad }
  })
}

// a fresh seed for the shuffle button
const randomSeed = () => (Math.random() * 4294967296) >>> 0

// why the game can't start yet, null when it can
function blocker(players: Player[]): string | null {
  const n = players.length
  if (n < MIN_PLAYERS) return `Need ${MIN_PLAYERS - n} more player${MIN_PLAYERS - n === 1 ? '' : 's'} (4 to 12)`
  if (n > MAX_PLAYERS) return 'Too many players, 12 at most'
  for (const q of ['orange', 'teal'] as Squad[]) {
    if (players.filter((p) => p.squad === q).length < 2) return `${SQUAD_NAME[q]} needs a clue giver and at least 1 guesser`
  }
  return null
}

export default function Setup({ code, me, lobby, kick, onStart }: SetupProps<Omit<GameConfig, 'seed'>>) {
  const [picked, setPicked] = useState<Record<string, Squad>>({})
  const [givers, setGivers] = useState<Record<Squad, string | null>>({ orange: null, teal: null })
  const players = assign(lobby, picked)
  const why = blocker(players)
  // a picked giver who left or switched squads goes back to random
  const giverOf = (q: Squad) => (players.some((p) => p.id === givers[q] && p.squad === q) ? givers[q] : null)

  // moves one player to the other squad
  const move = (p: Player) => setPicked({ ...Object.fromEntries(players.map((x) => [x.id, x.squad])), [p.id]: other(p.squad) })

  // deals everyone onto the squads at random, as evenly as possible
  const shuffleTeams = () => {
    const [order] = shuffle(players, randomSeed())
    setPicked(Object.fromEntries(order.map((p, i) => [p.id, i % 2 ? 'teal' : 'orange'])))
    setGivers({ orange: null, teal: null })
  }

  // hands the settings to the platform
  const start = () => {
    if (why) return
    onStart({ players, givers: { orange: giverOf('orange'), teal: giverOf('teal') }, hostId: me })
  }

  return (
    <div className="sn-root min-h-[100dvh]">
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-10 pt-[18px]">
        {/* back link, rules link and title */}
        <header className="flex items-center justify-between gap-2">
          <Link to="/" className="inline-flex min-h-11 items-center font-bold no-underline">Back to PartyBox</Link>
          <Link to="/games/secret-names/rules" className="font-bold no-underline">Rules</Link>
        </header>
        <h1 className="sn-head m-0 text-[34px] font-bold leading-none">{GAME_NAME}</h1>

        {/* the join code */}
        <div className="rounded-[10px] border-2 border-[#f1eedf] bg-[#1d2116] p-4 text-center">
          <div className="text-xs font-bold tracking-[0.16em] text-[#c9c4ad]">JOIN ON YOUR PHONE</div>
          <div className="sn-head text-5xl font-bold tracking-[0.08em]">{prettyCode(code)}</div>
          <div className="text-sm text-[#c9c4ad]">{location.host}/play</div>
        </div>

        {/* player count and the shuffle button */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="sn-head m-0 text-2xl font-bold">Squads</h2>
          <span className="text-[15px] font-bold text-[#c9c4ad]">{players.length} joined · 4 to 12</span>
        </div>
        <button type="button" onClick={shuffleTeams} disabled={players.length < 2} className={SECONDARY}>Shuffle teams</button>
        <p className="m-0 text-[15px] text-[#c9c4ad]">Tap a name to move that player to the other squad. You're playing too. Everyone else opens {location.host}/play and types the code.</p>

        {/* one block per squad: its players and its clue giver */}
        {(['orange', 'teal'] as Squad[]).map((q) => {
          const members = players.filter((p) => p.squad === q)
          const giver = giverOf(q)
          return (
            <section key={q} aria-label={SQUAD_NAME[q]} className="flex flex-col gap-2.5 rounded-[10px] bg-[#1d2116] p-3.5" style={{ borderTop: `6px solid ${SQUAD_COLOR[q]}` }}>
              <h3 className="sn-head m-0 text-xl font-bold" style={{ color: SQUAD_COLOR[q] }}>{SQUAD_NAME[q]} ({members.length})</h3>
              {members.length === 0 && <p className="m-0 text-[15px] text-[#c9c4ad]">Nobody yet.</p>}
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {members.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    {/* tapping the name moves them */}
                    <button type="button" onClick={() => move(p)} aria-label={`Move ${p.name} to ${SQUAD_NAME[other(q)]}`}
                      className="flex min-h-[50px] flex-1 items-center justify-between gap-2 rounded-md bg-[#2f3524] px-3 text-left text-lg font-bold text-[#f1eedf]">
                      <span className="truncate">{p.name}{p.id === me ? ' (you)' : ''}{p.id === giver ? ' · clue giver' : ''}</span>
                      <span className="shrink-0 text-sm font-medium text-[#c9c4ad]">To {q === 'orange' ? 'Teal' : 'Orange'}</span>
                    </button>
                    {/* the host can't kick themselves, an empty spot keeps their row lined up with the others */}
                    {/* kicking someone needs a hold so a stray tap doesn't remove them */}
                    {p.id !== me ? <HoldButton label={`Hold to remove ${p.name}`} onConfirm={() => kick(p.id)} className="h-11 w-11 shrink-0 rounded-md text-xl font-bold text-[#ff9a52]">✕</HoldButton> : <span aria-hidden="true" className="h-11 w-11 shrink-0" />}
                  </li>
                ))}
              </ul>
              {/* who gives the clues for this squad */}
              {members.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-bold text-[#c9c4ad]">Clue giver</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[null, ...members.map((p) => p.id)].map((id) => {
                      const on = giver === id
                      return (
                        <button key={id ?? 'random'} type="button" aria-pressed={on} onClick={() => setGivers({ ...givers, [q]: id })}
                          className="min-h-11 rounded-md border-2 px-3 text-[15px] font-bold"
                          style={on ? { background: SQUAD_COLOR[q], borderColor: SQUAD_COLOR[q], color: '#1d1a10' } : { borderColor: '#6b705a', color: '#f1eedf' }}>
                          {id ? players.find((p) => p.id === id)!.name : 'Random'}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </section>
          )
        })}

        <button type="button" disabled={!!why} onClick={start} className={PRIMARY}>{why ?? 'Start the game'}</button>
      </main>
    </div>
  )
}
