// every player's phone, the host's included: your card, the shared grid, the clue order, the vote and the scores

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { useWakeLock } from '../../../lib/screen'
import { HoldButton } from '../../../ui'
import RulesDrawer from '../../../platform/RulesDrawer'
import { shieldTaps } from '../../../platform/tapShield'
import type { HostTools, ScreenProps } from '../../../platform/types'
import { MAX_PLAYERS, MIN_PLAYERS, clueOrder, cluePlayer, gridHidden, inPlay, nameOf, nextDealer, playerById, tieBreaker, topicOf } from '../engine'
import type { Action, GameState } from '../engine'
import { GAME_NAME, GO, LIGHT, PILL, tilt } from './look'
import { Dock, Frame, Grid, GridHidden, LeftNotice, PeekAgain, PeekCard, Scoreboard, Sheet, Title, TopicLine, VoteList, Waiting } from './parts'
import RulesContent from './RulesContent'

type Act = (a: Action) => void

export default function Screen({ me, code, snap, act, host }: ScreenProps<GameState, Action>) {
  const game = snap?.game ?? null
  // keeps phones awake while the game runs
  useWakeLock(!!game && game.phase !== 'over')

  // before the first snapshot lands
  if (!snap) return <Frame><Waiting>Connecting to room {prettyCode(code)}</Waiting></Frame>

  // lobby view for phones while the host sets up
  if (!game) {
    const seated = snap.lobby.some((p) => p.id === me)
    return (
      <Frame>
        <Title />
        <h1 className="cm-display m-0 text-4xl font-normal">{seated ? "You're in" : 'Room is full'}</h1>
        <p className="m-0 text-[17px] font-bold">{seated ? `Waiting for the host to start. ${MIN_PLAYERS} to ${MAX_PLAYERS} players.` : 'The host can make space for you.'}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {snap.lobby.map((p) => <li key={p.id} className={`cm-chip p-3.5 text-lg font-extrabold ${p.id === me ? 'bg-[#9fd39a]' : 'bg-white'}`}>{p.name}{p.id === me ? ' (you)' : ''}</li>)}
        </ul>
      </Frame>
    )
  }

  // someone who joined after the game started
  if (!playerById(game, me)) {
    return (
      <Frame>
        <Title />
        <Waiting>A game is already going. You'll get a seat when the host goes back to setup</Waiting>
        {host && <button type="button" onClick={host.toSetup} className={LIGHT}>End this game</button>}
      </Frame>
    )
  }

  // the host took this player out after their phone went away
  if (playerById(game, me)!.left) {
    return (
      <Frame>
        <Title />
        <h1 className="cm-display m-0 text-4xl font-normal">You're out of this game</h1>
        <p className="m-0 text-[17px] font-bold">The host removed you because your phone left the game. You'll get a seat again when the host goes back to setup.</p>
        <Scoreboard game={game} me={me} />
      </Frame>
    )
  }

  return <Table game={game} me={me} code={code} act={act} host={host} />
}

function Table({ game, me, code, act, host }: { game: GameState; me: string; code: string; act: Act; host?: HostTools }) {
  const [rules, setRules] = useState(false)
  const [menu, setMenu] = useState(false)
  const [ending, setEnding] = useState<null | 'again' | 'setup' | 'skip' | 'remove'>(null)
  // the player the host picked to remove, before they confirm
  const [removing, setRemoving] = useState<string | null>(null)
  const closeMenu = () => { setMenu(false); setEnding(null); setRemoving(null) }
  // players the host can remove: everyone still in except the host
  const removable = inPlay(game).filter((p) => p.id !== me)

  // every new step starts at the top of the page, not wherever the last one was scrolled to
  useEffect(() => { window.scrollTo(0, 0) }, [game.phase, game.round])

  // the menu, with host tools on the host's phone
  const menuSheet = menu && (
    <Sheet title={host ? 'Host tools' : 'Menu'} onClose={closeMenu}>
      <div className="cm-chip bg-white p-3 text-center">
        <div className="text-xs font-extrabold tracking-[0.14em]">ROOM CODE</div>
        <div className="cm-display text-4xl tracking-[0.06em] text-[#0f5132]">{prettyCode(code)}</div>
      </div>
      {host && (
        <>
          {/* a phone that died would hold everyone up */}
          {/* both ask once more before skipping, since they move on without that player */}
          {(game.phase === 'peek' || game.phase === 'clues') && (ending === 'skip' ? (
            <Confirm
              ask={game.phase === 'peek' ? 'Start the clues without the players who haven\'t tapped Got it?' : `Skip ${nameOf(game, cluePlayer(game))}'s word and move on?`}
              yes={game.phase === 'peek' ? 'Yes, start the clues' : `Yes, skip ${nameOf(game, cluePlayer(game))}`}
              onYes={() => { host.skip(); closeMenu() }} onNo={() => setEnding(null)} />
          ) : (
            <button type="button" onClick={() => setEnding('skip')} className={LIGHT}>
              {game.phase === 'peek' ? 'Start the clues without waiting' : `Move on from ${nameOf(game, cluePlayer(game))}`}
            </button>
          ))}
          {/* takes out a player whose phone is gone for good, so nobody waits on them */}
          {game.phase !== 'over' && (ending === 'remove' ? (
            removing ? (
              <Confirm
                ask={inPlay(game).length - 1 < MIN_PLAYERS
                  ? `Remove ${nameOf(game, removing)}? That leaves fewer than ${MIN_PLAYERS} players, so the game ends.`
                  : `Remove ${nameOf(game, removing)}? Their score stays on the board. If they were the Hider, this round is called off.`}
                yes={`Yes, remove ${nameOf(game, removing)}`} hold
                onYes={() => { host.remove(removing); closeMenu() }} onNo={() => setRemoving(null)} />
            ) : (
              <div className="cm-chip flex flex-col gap-2 bg-white p-3">
                <span className="text-lg font-extrabold">Who left?</span>
                {removable.map((p) => (
                  <button key={p.id} type="button" onClick={() => setRemoving(p.id)} className={`${LIGHT} [overflow-wrap:anywhere]`}>{p.name}</button>
                ))}
                <button type="button" onClick={() => setEnding(null)} className={LIGHT}>Cancel</button>
              </div>
            )
          ) : (
            <button type="button" onClick={() => setEnding('remove')} className={LIGHT}>Remove a player who left</button>
          ))}
          {ending === 'again' ? (
            <Confirm ask="Start a new game? Scores go back to 0." yes="Yes, start a new game" hold onYes={() => { host.playAgain(); closeMenu() }} onNo={() => setEnding(null)} />
          ) : (
            <button type="button" onClick={() => setEnding('again')} className={LIGHT}>Play again</button>
          )}
          {ending === 'setup' ? (
            <Confirm ask="End this game and go back to setup?" yes="Yes, end this game" hold onYes={host.toSetup} onNo={() => setEnding(null)} />
          ) : (
            <button type="button" onClick={() => setEnding('setup')} className={LIGHT}>End game, back to setup</button>
          )}
          <p className="m-0 text-sm font-bold">Your phone runs the game. Keep this page open or everyone waits until you're back.</p>
        </>
      )}
      {!host && <Link to="/" className={`${LIGHT} flex items-center justify-center no-underline`}>Leave the game</Link>}
    </Sheet>
  )

  return (
    <Frame>
      {/* title, rules and menu */}
      <header className="flex items-center justify-between gap-2">
        <Title />
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => setRules(true)} className={PILL}>Rules</button>
          <button type="button" onClick={() => setMenu(true)} aria-label={host ? 'Menu and host tools' : 'Menu'} className={PILL}>Menu</button>
        </div>
      </header>

      {/* a short note on every phone when the host removes someone */}
      <LeftNotice game={game} />

      {game.phase === 'peek' && <Peek key={game.round} game={game} me={me} act={act} />}
      {game.phase === 'clues' && <Clues game={game} me={me} act={act} />}
      {game.phase === 'vote' && <Vote key={game.round} game={game} me={me} act={act} />}
      {game.phase === 'tiebreak' && <Tiebreak key={game.round} game={game} me={me} act={act} />}
      {game.phase === 'guess' && <Guess key={`${game.round}-${game.guesses.length}`} game={game} me={me} act={act} />}
      {game.phase === 'result' && <Result game={game} me={me} act={act} />}
      {game.phase === 'over' && <Winner game={game} me={me} host={host} />}
      {/* hint for the host, the skip lives in the menu so a double tap can't hit it */}
      {host && game.phase === 'clues' && cluePlayer(game) !== me && <p className="m-0 text-center text-sm font-bold">If {nameOf(game, cluePlayer(game))} forgets to tap, open Menu to move on.</p>}

      {menuSheet}
      <RulesDrawer open={rules} onClose={() => setRules(false)} title={`How to play ${GAME_NAME}`} className="cm-drawer">
        <RulesContent />
      </RulesDrawer>
    </Frame>
  )
}

// asks once more before a host tool, the question sits where the tapped button was so a double tap can't say yes
function Confirm({ ask, yes, onYes, onNo, hold = false }: { ask: string; yes: string; onYes: () => void; onNo: () => void; hold?: boolean }) {
  // ignore taps for a moment as it opens, so the second tap of a double tap lands on nothing
  useEffect(() => shieldTaps(), [])
  return (
    <div className="cm-chip flex flex-col gap-2 bg-white p-3">
      <p className="m-0 min-h-[52px] text-base font-extrabold">{ask}</p>
      {/* ending, removing and restarting need a hold, the rest is one tap */}
      {hold ? (
        <HoldButton label={`Hold to ${yes.replace(/^Yes, /, '')}`} onConfirm={onYes} wrapClassName="flex w-full" className={`${GO} w-full`}>{yes}</HoldButton>
      ) : (
        <button type="button" onClick={onYes} className={GO}>{yes}</button>
      )}
      <button type="button" onClick={onNo} className={LIGHT}>Cancel</button>
    </div>
  )
}

// the secret card behind the hold to peek cover, then got it
// got it stays locked until this phone has held the card open at least once this round
function Peek({ game, me, act }: { game: GameState; me: string; act: Act }) {
  const ready = game.ready.includes(me)
  const [looked, setLooked] = useState(false)
  const label = ready ? 'Waiting for the others' : looked ? 'Got it' : 'Look at your card first'
  return (
    <>
      <h1 className="cm-display m-0 text-[32px] font-normal leading-none">Round {game.round}. Hold your phone close.</h1>
      {/* hold to peek and got it both live in the docked bar, so neither hides below the fold */}
      <PeekCard game={game} me={me} onLook={() => setLooked(true)} wrapHold={(hold) => (
        <Dock>
          {hold}
          <button type="button" disabled={ready || !looked} onClick={() => act({ type: 'ready' })} className={GO}>{label}</button>
          <span role="status" className="text-center text-[15px] font-extrabold">{game.ready.length} of {inPlay(game).length} have looked</span>
        </Dock>
      )} />
    </>
  )
}

// the shared grid and who says a word when
function Clues({ game, me, act }: { game: GameState; me: string; act: Act }) {
  const order = clueOrder(game)
  const now = cluePlayer(game)
  return (
    <>
      <TopicLine game={game} />
      <Grid game={game} />
      {/* the clue order, done ones filled in */}
      <section className="cm-chip flex flex-col gap-1 bg-white px-3.5 py-3" aria-label="Clue order">
        <span className="text-[15px] font-extrabold text-[#0f5132]">Clue order, one word each, out loud</span>
        <ol className="m-0 flex list-none flex-col p-0">
          {order.map((id, i) => {
            const done = i < game.turn
            const current = i === game.turn
            const note = current ? (id === me ? 'your turn' : 'saying a word now') : i === 0 ? 'went first, breaks ties' : ''
            return (
              <li key={id} aria-current={current ? 'step' : undefined} className={`flex min-h-[38px] items-center gap-2.5 rounded-full px-1.5 text-base ${current ? 'bg-[#9fd39a]' : ''}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[3px] border-[#12301f] text-[13px] font-extrabold ${done ? 'bg-[#0f5132] text-white' : 'bg-white'}`}>{i + 1}</span>
                <span className="min-w-0 flex-1 font-extrabold [overflow-wrap:anywhere]">{nameOf(game, id)}{id === me ? ' (you)' : ''}</span>
                <span className="shrink-0 text-sm font-bold">{note}</span>
              </li>
            )
          })}
        </ol>
      </section>
      {now !== me && <Waiting>{nameOf(game, now)} is saying a word</Waiting>}
      <PeekAgain game={game} me={me} />
      {/* your turn: the prompt then said it at the very bottom of the bar */}
      {now === me && (
        <Dock>
          <p className="m-0 text-center text-lg font-extrabold">Your turn. Say one word out loud, then tap Said it.</p>
          <button type="button" onClick={() => act({ type: 'said' })} className={GO}>Said it</button>
        </Dock>
      )}
    </>
  )
}

// the grid, or the hidden note for 7 and 8 players
const GridOrHidden = ({ game }: { game: GameState }) => (gridHidden(game) ? <GridHidden game={game} /> : <><TopicLine game={game} /><Grid game={game} /></>)

// talk it over, then everyone picks one other player
function Vote({ game, me, act }: { game: GameState; me: string; act: Act }) {
  const [picked, setSel] = useState<string | null>(null)
  const mine = game.votes[me]
  const voted = game.voted.length
  const live = inPlay(game)
  // a pick on someone who just left doesn't count anymore
  const sel = live.some((p) => p.id === picked) ? picked : null
  return (
    <>
      <GridOrHidden game={game} />
      <h1 className="cm-display m-0 text-[32px] font-normal leading-none">Who's the Hider?</h1>
      <p className="m-0 text-base font-bold">Talk it over, then everyone taps one name. Votes show together once everyone has voted.</p>
      {mine || game.voted.includes(me) ? (
        <>
          <div className="cm-chip bg-[#9fd39a] p-4 text-lg font-extrabold" style={tilt(-1)}>You voted for {mine ? nameOf(game, mine) : 'someone'}</div>
          <Waiting>Waiting for the rest of the votes</Waiting>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {live.map((p) => {
              const self = p.id === me
              const on = sel === p.id
              return (
                <button key={p.id} type="button" disabled={self} aria-pressed={on} onClick={() => setSel(p.id)} style={self ? { opacity: 1 } : undefined}
                  className={`flex min-h-[56px] items-center gap-3 rounded-[18px] border-[3px] px-4 text-left text-lg font-extrabold ${self ? 'border-dashed border-[#5fa35a] bg-transparent' : on ? 'border-[#12301f] bg-[#0f5132] text-white shadow-[4px_4px_0_#12301f]' : 'border-[#12301f] bg-white shadow-[4px_4px_0_#12301f]'}`}>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{self ? `${p.name} (you)` : p.name}</span>
                  <span className="text-sm font-bold">{self ? "can't vote for yourself" : on ? 'Selected' : ''}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
      {/* how many have voted so far */}
      <div className="flex items-center gap-2.5">
        <div className="h-3 flex-1 rounded-full border-2 border-[#12301f] bg-[#c3e2bd]" aria-hidden="true">
          <div className="h-full rounded-full bg-[#0f5132]" style={{ width: `${(voted / live.length) * 100}%` }} />
        </div>
        <span role="status" className="font-extrabold">{voted} of {live.length} voted</span>
      </div>
      <PeekAgain game={game} me={me} />
      {/* the vote button docked at the bottom until you've voted */}
      {!(mine || game.voted.includes(me)) && (
        <Dock>
          <button type="button" disabled={!sel} onClick={() => sel && act({ type: 'vote', target: sel })} className={`${GO} [overflow-wrap:anywhere]`}>{sel ? `Vote for ${nameOf(game, sel)}` : 'Pick a player'}</button>
        </Dock>
      )}
    </>
  )
}

// a tie on the most votes, the dealer picks who's accused
function Tiebreak({ game, me, act }: { game: GameState; me: string; act: Act }) {
  const [picked, setSel] = useState<string | null>(null)
  // a pick on a tied player who just left doesn't count anymore
  const sel = picked && game.tied.includes(picked) ? picked : null
  const names = game.tied.map((id) => nameOf(game, id)).join(', ')
  // the dealer breaks it, or the next player in seat order if the dealer left
  const picker = tieBreaker(game)
  const why = picker === game.dealerId ? 'went first' : 'is next after the player who went first'
  return (
    <>
      <h1 className="cm-display m-0 text-[32px] font-normal leading-none">It's a tie</h1>
      <p className="m-0 text-base font-bold">Tied on the most votes: {names}. {nameOf(game, picker)} {why}, so they pick who's accused.</p>
      {picker === me ? (
        <>
          <div className="flex flex-col gap-2">
            {game.tied.map((id) => (
              <button key={id} type="button" aria-pressed={sel === id} onClick={() => setSel(id)}
                className={`flex min-h-[56px] items-center rounded-[18px] border-[3px] border-[#12301f] px-4 text-left text-lg font-extrabold shadow-[4px_4px_0_#12301f] [overflow-wrap:anywhere] ${sel === id ? 'bg-[#0f5132] text-white' : 'bg-white'}`}>
                {nameOf(game, id)}{id === me ? ' (you)' : ''}
              </button>
            ))}
          </div>
        </>
      ) : <Waiting>{nameOf(game, picker)} is breaking the tie</Waiting>}
      {/* the votes under the picks, so the dealer sees the tied names first */}
      <VoteList game={game} me={me} />
      <GridOrHidden game={game} />
      {/* the tie breaker's accuse button docked at the bottom */}
      {picker === me && (
        <Dock>
          <button type="button" disabled={!sel} onClick={() => sel && act({ type: 'pick', target: sel })} className={`${GO} [overflow-wrap:anywhere]`}>{sel ? `Accuse ${nameOf(game, sel)}` : 'Pick a tied player'}</button>
        </Dock>
      )}
    </>
  )
}

// the caught hider gets a guess at the word off the grid
function Guess({ game, me, act }: { game: GameState; me: string; act: Act }) {
  const [sel, setSel] = useState<number | null>(null)
  const hider = game.hiderId
  const votesFor = Object.values(game.shownVotes).filter((t) => t === hider).length
  const tries = game.guessesLeft === 1 ? '1 guess' : `${game.guessesLeft} guesses`
  if (hider === me) {
    return (
      <>
        <h1 className="cm-display m-0 text-[32px] font-normal leading-none">Caught. Pick the secret word.</h1>
        <p className="m-0 text-base font-bold">{votesFor} of {Object.keys(game.shownVotes).length} voted for you. Tap the word you think everyone else had. Get it and you score 1, miss and everyone else scores 2. You have {tries} left.</p>
        {game.guesses.length > 0 && <p className="m-0 rounded-[14px] bg-[#c3e2bd] p-3 font-extrabold">Not {topicOf(game).words[game.guesses[0]]}. Try again.</p>}
        <Grid game={game} selected={sel} onPick={setSel} />
        <span className="text-sm font-bold">Topic: {topicOf(game).name}</span>
        <Scoreboard game={game} me={me} />
        <Dock>
          <button type="button" disabled={sel === null} onClick={() => sel !== null && act({ type: 'guess', index: sel })} className={GO}>{sel === null ? 'Tap a word' : `Guess ${topicOf(game).words[sel]}`}</button>
        </Dock>
      </>
    )
  }
  return (
    <>
      <div className="cm-sticker cm-in flex flex-col gap-1 p-5" style={tilt(-1.5)}>
        <span className="text-base font-extrabold">{votesFor} of {Object.keys(game.shownVotes).length} voted for {nameOf(game, hider)}</span>
        <span className="cm-display text-[34px] leading-none">{nameOf(game, hider)} is the Hider</span>
        <span className="text-[15px] font-bold">Caught. They get {tries} at the secret word. Right and they score 1, wrong and everyone else scores 2.</span>
      </div>
      <Waiting>{nameOf(game, hider)} is picking a word</Waiting>
      <TopicLine game={game} />
      <Grid game={game} />
      <VoteList game={game} me={me} />
    </>
  )
}

// the word, the hider and who scored what, out in the open for everyone
function Reveal({ game, me }: { game: GameState; me: string }) {
  const hider = game.hiderId
  const hiderName = hider === me ? 'You' : nameOf(game, hider)
  const accused = game.accusedId === me ? 'you' : nameOf(game, game.accusedId)
  const word = game.word === null ? '?' : topicOf(game).words[game.word]
  // the wrong words the hider picked, for the miss line
  const tried = game.guesses.map((i) => topicOf(game).words[i]).join(' and ')
  // the round was called off because the hider left, or the game ended before it was done
  if (game.outcome === 'off' || game.outcome === null) {
    return (
      <>
        <h1 className="cm-display m-0 text-[34px] font-normal leading-none [overflow-wrap:anywhere]">{game.outcome === 'off' ? `${hiderName} left the game` : 'Round not finished'}</h1>
        <p className="m-0 text-base font-bold">{game.outcome === 'off' ? 'The Hider left, so this round is called off. No points this round.' : 'The game ended before this round was done. No points this round.'}</p>
        <RevealCard game={game} me={me} word={word} />
      </>
    )
  }
  // the headline for how the round ended
  const head = game.outcome === 'escaped' ? `${hiderName} got away` : game.outcome === 'guessed' ? `${hiderName} named the word` : `${hiderName} missed the word`
  const line = game.outcome === 'escaped'
    ? `The vote went to ${accused}, but ${hiderName === 'You' ? 'you were' : `${hiderName} was`} the Hider. +2 for the Hider.`
    : game.outcome === 'guessed'
      ? `Caught, but the guess was right. +1 for the Hider.`
      : `Caught, and the guess was wrong. ${hiderName === 'You' ? 'You' : 'The Hider'} guessed ${tried}. +2 for everyone else.`
  return (
    <>
      <h1 className="cm-display m-0 text-[34px] font-normal leading-none">{head}</h1>
      <p className="m-0 text-base font-bold">{line}</p>
      <RevealCard game={game} me={me} word={word} />
    </>
  )
}

// the sticker with the word and the hider on it
function RevealCard({ game, me, word }: { game: GameState; me: string; word: string }) {
  const hider = game.hiderId
  return (
    <div className="cm-sticker cm-in flex flex-col items-center gap-1 p-5 text-center" style={tilt(-2)}>
      <span className="text-base font-extrabold">The word was</span>
      <span className="cm-display cm-word leading-none [overflow-wrap:anywhere]" style={{ fontSize: word.length <= 10 ? 52 : 36 }}>{word}</span>
      <span className="mt-2 text-base font-extrabold">The Hider was</span>
      <span className="cm-display text-[30px] leading-none [overflow-wrap:anywhere]">{nameOf(game, hider)}{hider === me ? ' (you)' : ''}</span>
      <span className="mt-1 text-sm font-bold">Topic: {topicOf(game).name}</span>
    </div>
  )
}

// the round result with points, then on to the next one
function Result({ game, me, act }: { game: GameState; me: string; act: Act }) {
  return (
    <>
      <Reveal game={game} me={me} />
      <Scoreboard game={game} me={me} gained />
      <VoteList game={game} me={me} />
      <Dock>
        <button type="button" onClick={() => act({ type: 'next' })} className={GO}>Next round</button>
        <span className="text-center text-sm font-bold">{nameOf(game, nextDealer(game))} goes first next round. Anyone can tap Next round.</span>
      </Dock>
    </>
  )
}

// the end of the game: who won and the last round's reveal
function Winner({ game, me, host }: { game: GameState; me: string; host?: HostTools }) {
  const [leaving, setLeaving] = useState(false)
  const names = game.winners.map((id) => (id === me ? 'You' : nameOf(game, id)))
  const head = names.length === 1 ? (names[0] === 'You' ? 'You win' : `${names[0]} wins`) : `${names.join(' and ')} win`
  return (
    <>
      <div className="cm-sticker cm-in flex flex-col items-center gap-2 bg-[#9fd39a] p-6 text-center" style={{ ...tilt(-2), background: '#9fd39a' }}>
        <span className="text-base font-extrabold">{game.endReason === 'too-few' ? 'Not enough players to keep going' : 'First to 5 points'}</span>
        <span className="cm-display cm-outline text-[46px] leading-none [overflow-wrap:anywhere]">{head}</span>
      </div>
      {/* why the game stopped early */}
      {game.endReason === 'too-few' && <p className="m-0 text-base font-bold">Fewer than {MIN_PLAYERS} players are left, so the game ends here. The highest score among the players still in wins.</p>}
      <Scoreboard game={game} me={me} gained />
      <Reveal game={game} me={me} />
      {host ? (
        <div className="flex flex-col gap-3">
          {/* hidden when removals left too few players, back to setup is the way on */}
          {host.canPlayAgain && <button type="button" onClick={host.playAgain} className={GO}>Play again</button>}
          {/* back to setup ends the game, so it asks once more */}
          {leaving ? (
            <Confirm ask="End this game and go back to setup?" yes="Yes, back to setup" onYes={host.toSetup} onNo={() => setLeaving(false)} />
          ) : (
            <button type="button" onClick={() => setLeaving(true)} className={LIGHT}>Back to setup</button>
          )}
        </div>
      ) : <Waiting>Waiting for the host to start the next game</Waiting>}
    </>
  )
}
