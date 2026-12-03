// the how to play text, used by the rules page and the rules slide over mid game

import { MAIN_CARDS, PENALTY_TEXT } from '../cards'

interface Props { limit?: number }

// one cream section card
const Section = ({ id, step, title, children }: { id: string; step: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="flex flex-col gap-3 rounded-[18px] border-8 border-paper bg-cream p-6 text-ink">
    <span className="text-xs font-extrabold tracking-[0.16em] text-berry">{step}</span>
    <h2 className="m-0 font-serif text-3xl font-extrabold">{title}</h2>
    {children}
  </section>
)

export default function RulesContent({ limit = 7 }: Props) {
  // pulls the card names straight from the deck so the rules page never drifts
  const names = (kind: string) => MAIN_CARDS.filter((c) => c.kind === kind).map((c) => c.title).join(', ')
  return (
    <div className="flex flex-col gap-5 font-round">
      <Section id="setup" step="1 · QUICK OVERVIEW AND SETUP" title="Draw a card and follow it">
        <p className="m-0 text-lg leading-relaxed">3 to 10 players, about 30 minutes. Whoever starts the game is the host and plays too. Everyone else joins on their own phone with the 6 digit code. On your turn, tap Draw. Only you see the card, so read it and do what it says. Two Master Rules stay on the table all game. Break one and you draw a penalty.</p>
      </Section>

      <Section id="cards" step="2 · THE 3 CARD TYPES" title="Master, Activity, Action">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-2 rounded-xl bg-amber p-4">
            <h3 className="m-0 font-serif text-2xl font-extrabold">Master</h3>
            <p className="m-0 font-bold leading-normal">You keep it for the rest of the game and can use it any time. You can only hold one of each. Draw one you already have and you draw again. {names('master')}.</p>
          </div>
          <div className="flex flex-col gap-2 rounded-xl bg-forest p-4 text-cream">
            <h3 className="m-0 font-serif text-2xl font-extrabold">Activity</h3>
            <p className="m-0 font-bold leading-normal">Everyone plays, going clockwise. The first player to mess up takes a penalty. {names('activity')}.</p>
          </div>
          <div className="flex flex-col gap-2 rounded-xl bg-berry p-4 text-paper">
            <h3 className="m-0 font-serif text-2xl font-extrabold">Action</h3>
            <p className="m-0 font-bold leading-normal">Do it right away. The last player to do it takes a penalty. {names('action')}.</p>
          </div>
        </div>
      </Section>

      <Section id="penalties" step="3 · MASTER RULES AND PENALTIES" title="Owning up">
        <p className="m-0 text-lg leading-relaxed">If you break a rule or lose a round, tap Draw a penalty on your phone. There are three penalty cards:</p>
        <ul className="m-0 flex flex-col gap-1 pl-5 text-lg leading-relaxed">
          {(['bummer', 'bonus', 'lucky'] as const).map((k) => (
            <li key={k}><strong>{PENALTY_TEXT[k].title}</strong> {PENALTY_TEXT[k].text}</li>
          ))}
        </ul>
        <p className="m-0 text-lg leading-relaxed">When a player holding a Master Master card calls it, everyone puts both hands on their head. The last player to do it draws a personal rule that only they follow. There is one personal rule at a time. If the rule is blank, the player who called it writes it.</p>
      </Section>

      <Section id="win" step="4 · WAYS TO WIN" title="Last two, or fewest">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-paper p-4">
            <h3 className="m-0 mb-1 font-serif text-xl font-extrabold">Elimination</h3>
            <p className="m-0 font-bold leading-normal">Reach <span className="rounded bg-gold px-1.5 font-extrabold">{limit}</span> penalties and you are out. The last 2 players left both win.</p>
          </div>
          <div className="rounded-xl bg-paper p-4">
            <h3 className="m-0 mb-1 font-serif text-xl font-extrabold">Fewest penalties</h3>
            <p className="m-0 font-bold leading-normal">Play through the deck once. The player with the fewest penalties wins. Ties share the win.</p>
          </div>
        </div>
      </Section>
    </div>
  )
}
