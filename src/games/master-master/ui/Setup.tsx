// the host's setup screen: who's joined, how to win, and which rules start on the table

import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { GlidePill, HoldButton } from '../../../ui'
import { buildRuleDeck } from '../engine'
import type { GameConfig, Mode } from '../engine'
import type { LobbyPlayer } from '../../../platform/types'
import { useCustomRules, useHostDefaults } from '../settings'
import RuleArt from './RuleArt'

interface Props {
  code: string
  me: string
  lobby: LobbyPlayer[]
  kick: (id: string) => void
  onStart: (config: Omit<GameConfig, 'seed'>) => void
}

export default function Setup({ code, me, lobby, kick, onStart }: Props) {
  const [defaults, setDefaults] = useHostDefaults()
  const [custom] = useCustomRules()
  const [mode, setMode] = useState<Mode>(defaults.mode)
  const [limit, setLimit] = useState(defaults.limit)
  // the mode buttons row, the glide pill lives inside it
  const modeRow = useRef<HTMLDivElement>(null)
  const [deal, setDeal] = useState(defaults.deal)
  const [picked, setPicked] = useState<string[]>([])
  const [first, setFirst] = useState<string | null>(null)

  // custom rules that are switched on go into the deck
  const customOn = useMemo(() => custom.filter((r) => r.on).map((r) => ({ id: r.id, text: r.text })), [custom])
  const pool = useMemo(() => buildRuleDeck(customOn).filter((r) => !r.blank), [customOn])

  // first player falls back to whoever joined first
  const firstId = first && lobby.some((p) => p.id === first) ? first : lobby[0]?.id
  const ready = lobby.length >= 3 && (deal === 'random' || picked.length === 2)

  // tapping a rule in pick mode, max two
  const togglePick = (id: string) => setPicked((ps) => (ps.includes(id) ? ps.filter((x) => x !== id) : ps.length < 2 ? [...ps, id] : [ps[1], id]))

  const start = () => {
    if (!ready) return
    // remember these choices for next time
    setDefaults({ mode, limit, deal })
    onStart({
      players: lobby, mode, limit, firstPlayerId: firstId, customRules: customOn,
      startRuleIds: deal === 'pick' ? (picked as [string, string]) : undefined,
    })
  }

  return (
    <div className="cabin-wood min-h-screen font-round text-[#f8ecd6]">
      <div className="cabin-plaid" />
      <div className="mx-auto flex max-w-[1180px] flex-col gap-7 px-6 pb-12 pt-7 sm:px-8">
        {/* title and the big join code */}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link to="/" className="inline-flex min-h-11 items-center font-extrabold text-straw no-underline">Back to PartyBox</Link>
            <h1 className="m-0 mt-1.5 font-serif text-5xl font-extrabold text-gold">Set the table</h1>
          </div>
          <div className="rounded-[14px] bg-cream px-6 py-3.5 text-center text-ink shadow-[0_5px_0_#c9b48e]">
            <div className="text-xs font-extrabold tracking-[0.16em] text-berry">JOIN ON YOUR PHONE</div>
            <div className="font-serif text-5xl font-extrabold leading-tight tracking-[0.1em]">{prettyCode(code)}</div>
            <div className="text-sm font-bold text-ink-soft">{location.host}/play</div>
          </div>
        </header>

        <div className="flex flex-wrap items-start gap-6">
          {/* players who joined */}
          <section className="flex flex-[1_1_420px] flex-col gap-3.5 rounded-[18px] border-8 border-paper bg-cream p-5 text-ink">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 font-serif text-3xl font-extrabold">Players</h2>
              <span className="font-extrabold text-ink-soft">{lobby.length} seated · 3 needed</span>
            </div>
            {lobby.length === 1 && <p className="m-0 rounded-[10px] border-2 border-dashed border-tan p-4 font-bold text-ink-soft">Waiting for phones. Open {location.host}/play and type the code.</p>}
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {lobby.map((p) => (
                <li key={p.id} className={`anim-rise flex items-center gap-3 rounded-[10px] p-3 ${p.id === firstId ? 'bg-gold' : 'bg-paper'}`}>
                  <span className="flex-1 text-lg font-extrabold">{p.name}{p.id === me ? ' (you)' : ''}</span>
                  {p.id === firstId ? (
                    <span className="rounded-full bg-wood-dark px-2.5 py-1 text-sm font-extrabold text-gold">Goes first</span>
                  ) : (
                    <button type="button" onClick={() => setFirst(p.id)} className="rounded-full border-2 border-ink px-2.5 py-0.5 text-sm font-extrabold">Go first</button>
                  )}
                  {/* the host can't kick themselves */}
                  {/* kicking someone needs a hold so a stray tap doesn't remove them */}
                  {p.id !== me && <HoldButton label={`Hold to remove ${p.name}`} onConfirm={() => kick(p.id)} className="h-11 w-11 rounded-lg font-extrabold text-berry">✕</HoldButton>}
                </li>
              ))}
            </ul>
            <p className="m-0 rounded-[10px] border-2 border-dashed border-tan p-3.5 font-bold text-ink-soft">You're playing too. Everyone else joins on their own phone with the code above.</p>
            <button type="button" disabled={lobby.length < 2} onClick={() => setFirst(lobby[Math.floor(Math.random() * lobby.length)].id)} className="self-start rounded-full border-2 border-ink px-3.5 py-2.5 text-[15px] font-extrabold">Pick first player at random</button>
          </section>

          <section className="flex flex-[1_1_420px] flex-col gap-5">
            {/* how you win */}
            <div className="flex flex-col gap-3.5 rounded-2xl border-2 border-bark bg-[rgba(246,234,211,0.08)] p-5">
              <h2 className="m-0 font-serif text-2xl font-extrabold text-gold">How do you win?</h2>
              {/* the two modes share one sliding pill that glides to the picked one */}
              <div ref={modeRow} role="radiogroup" aria-label="Game mode" className="glide-host relative grid grid-cols-2 gap-2">
                <GlidePill hostRef={modeRow} activeKey={mode} selector='[aria-checked="true"]' className="bg-cream" />
                {(['elimination', 'fewest'] as const).map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`rounded-xl p-3.5 text-left ${mode === m ? 'border-[3px] border-amber text-ink' : 'border-2 border-bark text-[#f8ecd6]'}`}>
                    <div className="font-serif text-lg font-extrabold">{m === 'elimination' ? 'Elimination' : 'Fewest penalties'}</div>
                    <div className={`text-sm font-semibold ${mode === m ? '' : 'text-straw'}`}>{m === 'elimination' ? 'Last 2 standing win' : 'One pass of the deck'}</div>
                  </button>
                ))}
              </div>
              {mode === 'elimination' && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[17px] font-extrabold">Penalties to be out</span>
                    <div className="flex items-center gap-1.5">
                      <button type="button" aria-label="Fewer" disabled={limit <= 1} onClick={() => setLimit((l) => Math.max(1, l - 1))} className="h-12 w-12 rounded-xl bg-cream text-2xl font-extrabold text-ink">−</button>
                      <span key={limit} className="anim-bump w-16 text-center font-serif text-4xl font-extrabold text-gold" aria-live="polite">{limit}</span>
                      <button type="button" aria-label="More" disabled={limit >= 15} onClick={() => setLimit((l) => Math.min(15, l + 1))} className="h-12 w-12 rounded-xl bg-cream text-2xl font-extrabold text-ink">+</button>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-straw">1 to 15. The penalty deck gets {Math.max(lobby.length, 3) * limit} cards for {Math.max(lobby.length, 3)} players.</span>
                </>
              )}
            </div>

            {/* starting master rules */}
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-bark bg-[rgba(246,234,211,0.08)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="m-0 font-serif text-2xl font-extrabold text-gold">Starting Master Rules</h2>
                <Link to="/games/master-master/settings" className="font-extrabold text-gold">Manage custom rules</Link>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setDeal('random')} className={`flex-1 rounded-[10px] p-3 font-extrabold ${deal === 'random' ? 'bg-amber text-wood-dark' : 'border-2 border-amber text-gold'}`}>Deal 2 at random</button>
                <button type="button" onClick={() => setDeal('pick')} className={`flex-1 rounded-[10px] p-3 font-extrabold ${deal === 'pick' ? 'bg-amber text-wood-dark' : 'border-2 border-amber text-gold'}`}>I'll pick 2</button>
              </div>
              {deal === 'pick' && (
                <ul className="m-0 flex max-h-[340px] list-none flex-col gap-1.5 overflow-y-auto p-0 pr-1">
                  {pool.map((r) => {
                    const on = picked.includes(r.id)
                    return (
                      <li key={r.id}>
                        <button type="button" aria-pressed={on} onClick={() => togglePick(r.id)} className={`flex w-full items-center gap-3 rounded-[10px] p-2 text-left font-serif text-[17px] font-semibold ${on ? 'bg-gold text-ink ring-[3px] ring-amber' : 'bg-cream text-ink'}`}>
                          <RuleArt art={r.art} word={r.word} className="h-10 w-12" />
                          <span className="flex-1">{r.text}</span>
                          {on && <span className="font-round text-sm font-extrabold text-berry">Picked</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
              {deal === 'random' && <p className="m-0 font-semibold text-straw">Two rules get dealt from {pool.length} ({customOn.length} of yours) when the game starts.</p>}
            </div>

            <button type="button" disabled={!ready} onClick={start} className="rounded-2xl bg-berry p-5 font-serif text-2xl font-extrabold text-paper shadow-[0_6px_0_#5e1a12]">
              {lobby.length < 3 ? `Need ${3 - lobby.length} more player${3 - lobby.length === 1 ? '' : 's'}` : deal === 'pick' && picked.length < 2 ? 'Pick 2 rules' : 'Deal me in'}
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
