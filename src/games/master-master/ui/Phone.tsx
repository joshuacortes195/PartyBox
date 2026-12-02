// a player's phone: their controller and private hud for master master

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { newId, prettyCode } from '../../../lib/storage'
import { CARD_BY_KEY, PENALTY_TEXT } from '../cards'
import { choiceFor, currentPlayer, playerById, ruleText } from '../engine'
import type { Action, GameState, Player } from '../engine'
import type { Snapshot } from '../room'
import { useCustomRules } from '../settings'
import RuleArt from './RuleArt'
import RulesContent from './RulesContent'
import { useSoundOnChange } from '../../../lib/sound'
import { useWakeLock } from '../../../lib/screen'

interface Props { me: string; code: string; snap: Snapshot | null; act: (a: Action) => void }

// colors for each card type on the private card
const KIND_STYLE = {
  master: 'bg-amber text-wood-dark',
  activity: 'bg-forest text-cream',
  action: 'bg-berry text-paper',
} as const

// the wooden phone frame every screen sits in
const Frame = ({ children }: { children: React.ReactNode }) => (
  <div className="cabin-wood flex min-h-[100dvh] flex-col font-round text-[#f8ecd6]">
    <div className="cabin-plaid h-2.5" />
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</main>
  </div>
)

// a bottom sheet for anything the player has to confirm or pick
const Sheet = ({ title, children, onClose }: { title: string; children: React.ReactNode; onClose?: () => void }) => (
  <div className="fixed inset-0 z-30 flex items-end justify-center bg-[rgba(20,12,8,0.6)]" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={title} className="anim-rise flex max-h-[92dvh] w-full max-w-md flex-col gap-3.5 overflow-y-auto rounded-t-[26px] border-t-8 border-paper bg-cream px-5 pb-7 pt-5 text-ink" onClick={(e) => e.stopPropagation()}>
      <span className="h-1.5 w-12 self-center rounded-full bg-tan" aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <h2 className="m-0 font-serif text-3xl font-extrabold leading-tight">{title}</h2>
        {/* close at the top too, long sheets like the rules scroll a long way */}
        {onClose && <button type="button" onClick={onClose} className="shrink-0 rounded-full border-2 border-ink px-3 py-1.5 text-sm font-extrabold">Close</button>}
      </div>
      {children}
    </div>
  </div>
)

// a list of other players to tap on
function PlayerPicker({ players, selected, onPick, limit }: { players: Player[]; selected?: string; onPick: (id: string) => void; limit?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {players.map((p) => (
        <button key={p.id} type="button" onClick={() => onPick(p.id)} className={`flex min-h-14 items-center rounded-xl px-4 text-lg font-extrabold ${selected === p.id ? 'border-[3px] border-amber bg-paper' : 'bg-[#efe1c4]'}`}>
          <span className="flex-1 text-left">{p.name}</span>
          <span className="font-serif text-ink-soft">{p.penalties}{limit ? ` / ${limit}` : ''}</span>
        </button>
      ))}
    </div>
  )
}

export default function Phone({ me, code, snap, act }: Props) {
  const game = snap?.game ?? null
  const player = game ? playerById(game, me) : undefined

  // before the game starts, or if this phone isn't seated
  if (!snap) return <Frame><Waiting text={`Connecting to room ${prettyCode(code)}`} /></Frame>
  if (!game) {
    const seated = snap.lobby.some((p) => p.id === me)
    return (
      <Frame>
        <h1 className="m-0 font-serif text-4xl font-extrabold text-gold">{seated ? "You're in" : 'Room is full'}</h1>
        <p className="m-0 text-lg font-bold text-straw">{seated ? 'Waiting for the host to deal you in.' : 'The host can make space for you.'}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {snap.lobby.map((p) => <li key={p.id} className={`anim-rise rounded-xl p-3.5 text-lg font-extrabold ${p.id === me ? 'bg-cream text-ink' : 'bg-[rgba(246,234,211,0.1)]'}`}>{p.name}{p.id === me ? ' (you)' : ''}</li>)}
        </ul>
      </Frame>
    )
  }
  if (!player) return <Frame><Waiting text="A game is already going. You can join the next one." /></Frame>
  return <Hud game={game} me={player} code={code} act={act} />
}

// a simple waiting message with the dots
const Waiting = ({ text }: { text: string }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
    <p className="m-0 font-serif text-2xl font-extrabold text-gold">{text}<span className="anim-dots">...</span></p>
  </div>
)

function Hud({ game, me, code, act }: { game: GameState; me: Player; code: string; act: (a: Action) => void }) {
  const [, setCustom] = useCustomRules()
  const [sheet, setSheet] = useState<null | 'penalty' | 'lost' | 'rules'>(null)
  const [target, setTarget] = useState<string | undefined>()
  const [word, setWord] = useState('')
  const [written, setWritten] = useState('')
  const [keep, setKeep] = useState(true)
  const [dismissed, setDismissed] = useState(0)
  // anything that happened before this phone loaded isn't news
  const [loadSeq] = useState(game.seq)

  const turn = currentPlayer(game)
  const myTurn = turn.id === me.id && !game.winners
  const myCard = game.drawn?.playerId === me.id ? game.drawn.card : null
  // the card is still locked for a moment after drawing, or for good if this phone's key was lost
  const cardDef = myCard ? CARD_BY_KEY[myCard.key] ?? null : null
  const unlocking = !!myCard && !cardDef
  const choice = choiceFor(game, me.id)
  const others = game.players.filter((p) => !p.out && p.id !== me.id)
  // anyone else holding master master could have called it on you
  const callers = others.filter((p) => p.masters.some((m) => m.card.key === 'master-master'))
  const myPersonal = game.personal?.playerId === me.id ? game.personal.rule : null

  // buzz and ding when it becomes your turn, and a flip sound when your card turns over
  useEffect(() => {
    if (myTurn && !myCard) navigator.vibrate?.(80)
  }, [myTurn, myCard])
  useSoundOnChange(myTurn ? 'mine' : null, 'turn')
  // jump back to the top when your turn starts or your card turns over, so the draw button and card are in view
  useEffect(() => {
    if (myTurn || myCard) window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [myTurn, myCard])
  // keep the phone awake while you're still in
  useWakeLock(!me.out && !game.winners)
  useSoundOnChange(cardDef ? myCard?.id : null, 'flip')

  // a short pop up for news about you: a bummer you drew, or someone handing you their lucky day
  const lp = game.lastPenalty
  const pass = game.lastPass
  const fresh = (seq: number) => seq > loadSeq && seq > dismissed
  const moved = game.lastPersonal
  const notice =
    moved && moved.fromId === me.id && moved.toId !== me.id && fresh(moved.seq)
      ? { seq: moved.seq, title: 'Rule gone', text: `Your personal rule is gone. ${playerById(game, moved.toId)?.name} has the personal rule now.` }
      : pass && pass.toId === me.id && fresh(pass.seq)
      ? { seq: pass.seq, title: 'Passed to you', text: `${playerById(game, pass.fromId)?.name} had a Lucky Day and gave you their penalty.` }
      : lp && lp.playerId === me.id && lp.kind === 'bummer' && fresh(lp.seq)
        ? { seq: lp.seq, title: PENALTY_TEXT.bummer.title, text: PENALTY_TEXT.bummer.text }
        : null
  const noticeSeq = notice?.seq
  useEffect(() => {
    if (!noticeSeq) return
    const id = setTimeout(() => setDismissed(noticeSeq), 3000)
    return () => clearTimeout(id)
  }, [noticeSeq])

  // sends the blank rule, and saves it to this phone's custom rules if ticked
  const submitWrite = () => {
    const text = written.trim()
    if (!text) return
    act({ type: 'write', playerId: me.id, text })
    if (keep) setCustom((rs) => [{ id: newId(), title: text.slice(0, 24), text, on: true, fromGame: true }, ...rs])
    setWritten('')
    setSheet(null)
  }

  // grouped masters, a player can hold a lot of them
  const masters = new Map<string, { n: number; info: string[] }>()
  for (const m of me.masters) {
    const g = masters.get(m.card.key) ?? { n: 0, info: [] }
    g.n += 1
    const t = m.targetId ? playerById(game, m.targetId)?.name : undefined
    if (t) g.info.push(m.word ? `Echo: ${t} · "${m.word}"` : `Mimic: ${t}`)
    masters.set(m.card.key, g)
  }

  // spectating once you're out, or the end of the game, with how it ended and everyone's counts
  if (me.out || game.winners) {
    const won = game.winners?.includes(me.id)
    const passedOut = game.lastOut?.playerId === me.id && game.lastPass?.toId === me.id && game.lastPass.seq >= game.lastOut.seq - 1
    const reason = me.out
      ? passedOut
        ? `${playerById(game, game.lastPass!.fromId)?.name} passed you a Lucky Day and that was penalty ${game.limit}.`
        : `You reached ${game.limit} penalties.`
      : game.mode === 'fewest' ? 'The deck ran out.' : 'Everyone else is out.'
    const standings = [...game.players].sort((a, b) => Number(a.out) - Number(b.out) || a.penalties - b.penalties)
    return (
      <Frame>
        <header className="flex items-center justify-between"><span className="font-serif text-2xl font-extrabold text-gold">{me.name}</span><span className="text-sm font-bold text-straw">Room {prettyCode(code)}</span></header>
        <div className="anim-pop flex flex-col items-center gap-2 pt-6 text-center">
          <h1 className="m-0 font-serif text-5xl font-extrabold text-gold">{game.winners ? (won ? 'You won!' : 'Game over') : "You're out"}</h1>
          {game.winners && <p className="m-0 text-xl font-extrabold">{game.winners.map((id) => playerById(game, id)?.name).join(' & ')} {game.winners.length > 1 ? 'win' : 'wins'}.</p>}
          <p className="m-0 text-lg font-bold text-straw">{reason}</p>
          {!game.winners && <p className="m-0 font-bold text-straw">Keep watching the table and call people out.</p>}
        </div>
        <ul className="m-0 mt-4 flex list-none flex-col gap-1.5 p-0">
          {standings.map((p) => (
            <li key={p.id} className={`flex items-center justify-between rounded-xl px-4 py-3 font-extrabold ${p.id === me.id ? 'bg-cream text-ink' : 'bg-[rgba(246,234,211,0.1)]'} ${p.out ? 'opacity-60' : ''}`}>
              <span>{p.name}{p.id === me.id ? ' (you)' : ''}{game.winners?.includes(p.id) ? ' · winner' : p.out ? ' · out' : ''}</span>
              <span className="font-serif text-xl">{p.penalties}{game.mode === 'elimination' && ` / ${game.limit}`}</span>
            </li>
          ))}
        </ul>
      </Frame>
    )
  }

  return (
    <Frame>
      <header className="flex items-center justify-between">
        <span className="font-serif text-2xl font-extrabold text-gold">{me.name}</span>
        <span className="text-sm font-bold text-straw">Room {prettyCode(code)}</span>
      </header>

      {/* penalty count with pips */}
      <div className="flex flex-col gap-1.5 rounded-xl bg-cream px-3.5 py-2.5 text-ink shadow-[0_4px_0_#c9b48e]">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-extrabold tracking-[0.14em] text-berry">PENALTIES</span>
          <span className="font-serif text-2xl font-extrabold"><span key={me.penalties} className="anim-bump">{me.penalties}</span>{game.mode === 'elimination' && ` / ${game.limit}`}</span>
        </div>
        {game.mode === 'elimination' && (
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${game.limit}, minmax(0, 1fr))` }}>
            {Array.from({ length: game.limit }, (_, i) => <span key={i} className={`h-2 rounded-full ${i < me.penalties ? 'bg-berry' : 'bg-[#e4d3b2]'}`} />)}
          </div>
        )}
      </div>

      {/* the private card after drawing, or the draw button */}
      {unlocking ? (
        <div className="flex h-[150px] shrink-0 items-center justify-center rounded-[20px] border-8 border-paper bg-cream font-serif text-2xl font-extrabold text-ink">Turning your card over<span className="anim-dots">...</span></div>
      ) : myCard && cardDef ? (
        <article className={`anim-flip flex flex-col gap-3 rounded-[22px] border-[10px] border-paper p-5 shadow-[0_18px_36px_rgba(0,0,0,0.45)] ${KIND_STYLE[cardDef.kind]}`}>
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-paper px-3 py-1.5 text-xs font-extrabold tracking-[0.14em] text-ink">{cardDef.kind.toUpperCase()}</span>
            <span className="text-xs font-extrabold opacity-80">Only you can see this</span>
          </div>
          <h1 className="m-0 font-serif text-5xl font-extrabold leading-[0.95]">{cardDef.title}</h1>
          <p className="m-0 text-xl font-extrabold leading-snug">{cardDef.text}</p>
          {/* copy cat and echo need a player, echo needs a word */}
          {cardDef.needsTarget && (
            <div className="flex flex-col gap-2 rounded-xl bg-paper/90 p-3 text-ink">
              <span className="text-sm font-extrabold">Pick a player</span>
              <PlayerPicker players={others} selected={target} onPick={setTarget} />
              {cardDef.needsTarget === 'player-word' && (
                <label className="flex flex-col gap-1 text-sm font-extrabold">Your word
                  <input value={word} onChange={(e) => setWord(e.target.value)} maxLength={40} className="rounded-lg border-2 border-tan bg-white p-3 text-lg font-bold" />
                </label>
              )}
            </div>
          )}
          <button type="button" disabled={!!cardDef.needsTarget && (!target || (cardDef.needsTarget === 'player-word' && !word.trim()))} onClick={() => { act({ type: 'done', playerId: me.id, targetId: target, word }); setTarget(undefined); setWord('') }} className="rounded-[14px] bg-wood-dark p-4 text-xl font-extrabold text-gold">
            {cardDef.kind === 'master' ? 'Keep it, next turn' : 'Done, next turn'}
          </button>
        </article>
      ) : (
        <button type="button" disabled={!myTurn} onClick={() => act({ type: 'draw', playerId: me.id })} className={`flex h-[150px] shrink-0 flex-col items-center justify-center gap-1 rounded-[20px] border-8 border-paper bg-cream text-ink shadow-[0_7px_0_#24160d] disabled:opacity-100 ${myTurn ? 'anim-pop' : ''}`}>
          <span className="text-[13px] font-extrabold tracking-[0.16em] text-berry">{myTurn ? 'YOUR TURN' : `${turn.name.toUpperCase()}'S TURN`}</span>
          <span className={`font-serif text-5xl font-extrabold ${myTurn ? '' : 'text-tan'}`}>Draw</span>
        </button>
      )}

      {/* your personal rule, if you're stuck with it */}
      {myPersonal && (
        <div className="anim-pop flex items-center gap-3 rounded-xl bg-berry p-3 text-paper">
          <RuleArt art={myPersonal.art} word={myPersonal.word} className="h-14 w-16" />
          <div><div className="text-xs font-extrabold tracking-[0.14em] text-gold">YOUR PERSONAL RULE</div><div className="font-serif text-lg font-extrabold leading-tight">{ruleText(myPersonal)}</div></div>
        </div>
      )}

      {/* copy cats and echoes other players pointed at you */}
      {game.players.flatMap((p) => p.out ? [] : p.masters.filter((m) => m.targetId === me.id).map((m) => ({ by: p.name, m }))).map(({ by, m }, i) => (
        <div key={`${m.card.id}-${i}`} className="anim-pop rounded-xl border-2 border-amber bg-[rgba(224,164,58,0.15)] px-3.5 py-2.5">
          <div className="text-xs font-extrabold tracking-[0.14em] text-gold">{m.word ? `YOU'RE ${by.toUpperCase()}'S ECHO` : `YOU'RE ${by.toUpperCase()}'S COPY CAT`}</div>
          <div className="font-bold">{m.word ? `When ${by} says "${m.word}", say it back within 3 seconds.` : `When ${by} does their action, copy it.`}</div>
        </div>
      ))}

      {/* every master you hold, scrolls when there are a lot */}
      <section className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-extrabold tracking-[0.14em] text-straw">YOUR MASTERS</span>
          <span className="text-[13px] font-extrabold text-straw">{me.masters.length} {me.masters.length === 1 ? 'card' : 'cards'}</span>
        </div>
        {me.masters.length === 0 && <p className="m-0 text-sm font-bold text-straw">None yet. Master cards you draw stay here all game.</p>}
        <div className="flex max-h-[34dvh] min-h-0 flex-col gap-1.5 overflow-y-auto pr-0.5">
          {[...masters].map(([key, g]) => (
            <div key={key} className="anim-rise shrink-0 rounded-xl bg-amber px-3.5 py-3 text-wood-dark">
              <div className="font-serif text-[17px] font-extrabold">{CARD_BY_KEY[key].title} {g.n > 1 && <span className="rounded-full bg-wood-dark px-2 py-0.5 font-round text-[13px] text-gold">x{g.n}</span>}</div>
              <div className="text-[13px] font-bold">{g.info.length ? g.info.join(' · ') : CARD_BY_KEY[key].text}</div>
            </div>
          ))}
        </div>
      </section>

      {/* bottom buttons */}
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <button type="button" onClick={() => setSheet('penalty')} disabled={choice && choice.kind !== 'write'} className="min-h-[52px] flex-[1.4] rounded-xl border-2 border-gold px-2.5 font-extrabold text-gold">Draw a penalty</button>
          <button type="button" onClick={() => setSheet('rules')} className="flex-1 rounded-xl bg-[rgba(246,234,211,0.1)] font-extrabold">Rules</button>
        </div>
        {callers.length > 0 && <button type="button" onClick={() => setSheet('lost')} className="min-h-12 rounded-xl bg-[rgba(246,234,211,0.1)] font-extrabold">I lost a Master Master call</button>}
      </div>

      {/* confirm before drawing a penalty */}
      {!choice && sheet === 'penalty' && (
        <Sheet title="Draw a penalty?" onClose={() => setSheet(null)}>
          <p className="m-0 text-[17px] font-semibold leading-normal text-ink-soft">You'll take the top card from the penalty deck. Everyone sees it on the big screen.</p>
          <div className="flex flex-col gap-0.5 rounded-xl bg-paper p-3.5">
            <span className="text-sm font-extrabold text-ink-soft">You'll be at</span>
            <span className="font-serif text-3xl font-extrabold leading-none text-berry">{me.penalties + 1}{game.mode === 'elimination' && ` / ${game.limit}`}</span>
            <span className="text-sm font-semibold text-ink-soft">unless it's a Lucky Day</span>
          </div>
          {game.mode === 'elimination' && me.penalties + 1 >= game.limit && (
            <p role="alert" className="m-0 rounded-xl bg-berry p-3 font-extrabold text-paper">That's your last one. If it's not a Lucky Day, you're out.</p>
          )}
          <button type="button" onClick={() => { act({ type: 'penalty', playerId: me.id }); setSheet(null) }} className="rounded-[14px] bg-berry p-4 text-xl font-extrabold text-paper shadow-[0_5px_0_#5e1a12]">Yes, draw it</button>
          <button type="button" onClick={() => setSheet(null)} className="rounded-[14px] border-2 border-ink p-3.5 text-lg font-extrabold">Never mind</button>
        </Sheet>
      )}

      {/* lost a master master call, pick who called it */}
      {!choice && sheet === 'lost' && (
        <Sheet title="Who called Master Master?" onClose={() => setSheet(null)}>
          <p className="m-0 font-semibold text-ink-soft">You'll draw a personal rule that only you follow.</p>
          <PlayerPicker players={callers} onPick={(id) => { act({ type: 'personal', playerId: me.id, callerId: id }); setSheet(null) }} />
          <button type="button" onClick={() => setSheet(null)} className="rounded-[14px] border-2 border-ink p-3.5 text-lg font-extrabold">Never mind</button>
        </Sheet>
      )}

      {/* rules in play plus how to play */}
      {!choice && sheet === 'rules' && (
        <Sheet title="Rules in play" onClose={() => setSheet(null)}>
          {game.rules.map((r, i) => (
            <div key={r.id} className="flex items-center gap-3 rounded-xl bg-paper p-2.5">
              <RuleArt art={r.art} word={r.word} className="h-12 w-14" />
              <div><div className="text-xs font-extrabold tracking-[0.14em] text-berry">MASTER RULE {i + 1}</div><div className="font-serif text-lg font-extrabold leading-tight">{ruleText(r)}</div></div>
            </div>
          ))}
          <div className="cabin-wood -mx-5 mt-2 p-4"><RulesContent limit={game.limit} /></div>
          <button type="button" onClick={() => setSheet(null)} className="rounded-[14px] bg-wood-dark p-3.5 text-lg font-extrabold text-gold">Close</button>
        </Sheet>
      )}

      {/* lucky day, pick who gets it */}
      {choice?.kind === 'lucky' && (
        <Sheet title="Lucky Day!">
          <p className="m-0 text-lg font-bold">{PENALTY_TEXT.lucky.text}</p>
          <PlayerPicker players={others} selected={target} onPick={setTarget} limit={game.mode === 'elimination' ? game.limit : undefined} />
          <button type="button" disabled={!target} onClick={() => { if (target) act({ type: 'pass', playerId: me.id, targetId: target }); setTarget(undefined); setSheet(null) }} className="rounded-[14px] bg-amber p-4 text-xl font-extrabold text-wood-dark shadow-[0_5px_0_#a0701f]">{target ? `Give it to ${playerById(game, target)?.name}` : 'Pick a player'}</button>
        </Sheet>
      )}

      {/* bonus, pick which master rule gets replaced */}
      {choice?.kind === 'bonus' && (
        <Sheet title="Bonus!">
          <p className="m-0 text-lg font-bold">You keep the penalty. Pick a Master Rule to replace with a new one.</p>
          {game.rules.map((r, i) => (
            <button key={r.id} type="button" onClick={() => { act({ type: 'swap', playerId: me.id, slot: i as 0 | 1 }); setSheet(null) }} className="flex items-center gap-3 rounded-xl bg-paper p-3 text-left">
              <RuleArt art={r.art} word={r.word} className="h-12 w-14" />
              <span className="flex-1 font-serif text-lg font-extrabold leading-tight">{ruleText(r)}</span>
              <span className="text-sm font-extrabold text-berry">Replace</span>
            </button>
          ))}
        </Sheet>
      )}

      {/* blank rule, this player writes it */}
      {choice?.kind === 'write' && (
        <Sheet title={choice.slot === 'personal' ? `${playerById(game, choice.targetId)?.name} drew a blank. You write the rule.` : 'You drew a blank. Write the new Master Rule.'}>
          <p className="m-0 font-semibold text-ink-soft">{choice.slot === 'personal' ? 'Only they have to follow it, until the next Master Master call.' : 'Everyone has to follow it.'}</p>
          <label htmlFor="blank-rule" className="text-xs font-extrabold tracking-[0.14em] text-ink-soft">THE RULE</label>
          <textarea id="blank-rule" rows={3} maxLength={120} value={written} onChange={(e) => setWritten(e.target.value)} className="resize-none rounded-xl border-8 border-paper bg-cream p-3.5 font-serif text-xl font-semibold text-ink" />
          <span className="self-end text-sm font-bold text-ink-soft">{written.length} / 120</span>
          <label className="flex items-center gap-3 rounded-xl bg-paper p-3.5 font-bold">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="h-5 w-5 accent-amber" />
            Save to my custom rules
          </label>
          <button type="button" disabled={!written.trim()} onClick={submitWrite} className="rounded-[14px] bg-amber p-4 text-xl font-extrabold text-wood-dark shadow-[0_5px_0_#a0701f]">{choice.slot === 'personal' ? `Give ${playerById(game, choice.targetId)?.name} this rule` : 'Put it on the table'}</button>
        </Sheet>
      )}

      {/* quick pop up for news about you */}
      {notice && (
        <div key={notice.seq} className="anim-pop fixed inset-x-6 top-1/3 z-20 rounded-2xl border-8 border-paper bg-cream p-6 text-center text-ink shadow-2xl" role="status">
          <div className="font-serif text-4xl font-extrabold">{notice.title}</div>
          <div className="text-lg font-bold">{notice.text}</div>
        </div>
      )}

      <Link to="/" className="sr-only">Leave the game</Link>
    </Frame>
  )
}
