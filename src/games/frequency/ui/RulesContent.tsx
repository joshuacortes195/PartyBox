// the how to play text, used by the rules page and the rules drawer mid game

import { COOP_DECK, GOAL_DEFAULT, GOAL_MAX, GOAL_MIN, TIERS } from '../engine'

// one wood section card
const Section = ({ id, step, title, children }: { id: string; step: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="flex flex-col gap-3 rounded-2xl border-2 border-[#6b4a2f] bg-[#3a2414] p-5 text-[#f5e6cf]">
    <span className="text-xs font-extrabold tracking-[0.16em] text-[#ffb547]">{step}</span>
    <h2 className="m-0 font-['Bebas_Neue',sans-serif] text-[32px] font-normal leading-none">{title}</h2>
    {children}
  </section>
)

const P = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[17px] leading-relaxed">{children}</p>

export default function RulesContent() {
  // the tier list comes straight from the engine so the rules never drift
  const tiers = [...TIERS].reverse().map((t, i, all) => [i === all.length - 1 ? `${t.min}+` : `${t.min} to ${all[i + 1].min - 1}`, t.label])
  return (
    <div className="flex flex-col gap-5 font-['Manrope',sans-serif] font-semibold">
      <Section id="overview" step="1 · OVERVIEW" title="One clue, one dial">
        <P>Every card is a spectrum with two ends, like Quiet on the left and Loud on the right. A hidden target sits somewhere on the dial between them. One player, the Tuner, sees where it is and gives one clue. Everyone else turns the red needle to where they think the target is.</P>
        <P>The dial runs from the left end to the right end. Around the target are five wedges: the middle one is worth 4, the two next to it 3, the two outside those 2. Anywhere else is 0.</P>
      </Section>

      <Section id="turn" step="2 · A TURN" title="Clue, needle, reveal">
        <ol className="m-0 flex flex-col gap-2 pl-5 text-[17px] leading-relaxed">
          <li><b className="text-[#ffb547]">The Tuner peeks.</b> Only the Tuner's phone can open the cover and see the target.</li>
          <li><b className="text-[#ffb547]">The Tuner gives one clue.</b> Type it or say it out loud and tap Done. No numbers, no words from the card, and no close versions of those words. After that the Tuner stays quiet.</li>
          <li><b className="text-[#ffb547]">The team turns the needle.</b> Everyone else on the Tuner's team drags the same needle on their own phones and talks it over. Anyone on the team can lock it in. The Tuner can't move it.</li>
          <li><b className="text-[#ffb547]">Left or right (teams only).</b> The other team says whether the target is left or right of the locked needle.</li>
          <li><b className="text-[#ffb547]">Reveal.</b> The cover slides open and the points go on the board.</li>
        </ol>
      </Section>

      <Section id="teams" step="3 · TWO TEAMS" title="Teams game">
        <P>4 or more players, at least 2 on each team. The host sets the goal from {GOAL_MIN} to {GOAL_MAX} points ({GOAL_DEFAULT} by default). Team 1 goes first, so Team 2 starts with 1 point.</P>
        <P>Teams take turns, and each team's Tuner changes every time that team plays.</P>
        <P><b className="text-[#ffb547]">Left or right:</b> if the other team calls it right, they get 1 point. If the active team hits the 4, the call doesn't count.</P>
        <P><b className="text-[#ffb547]">Catch up:</b> if a team hits the 4 and is still behind after scoring, they play again right away with their next Tuner.</P>
        <P><b className="text-[#ffb547]">Winning:</b> after a turn, if a team is at or past the goal and the scores aren't tied, the team with more points wins. If both teams are tied at or past the goal, keep playing until a turn ends with them apart.</P>
      </Section>

      <Section id="coop" step="4 · ALL TOGETHER" title="Co-op game">
        <P>2 or more players on one team, playing a deck of {COOP_DECK} cards. Everyone takes a turn as the Tuner. There is no left or right call.</P>
        <P>The middle wedge scores 3 and adds 1 card to the deck. The 3 wedge scores 3, the 2 wedge scores 2, a miss scores 0. When the deck runs out, your total gets a rating:</P>
        <table className="w-full border-collapse text-[16px]">
          <tbody>
            {tiers.map(([band, label]) => (
              <tr key={band} className="border-t border-[#6b4a2f]">
                <td className="py-1.5 pr-3 font-extrabold text-[#ffb547]">{band}</td>
                <td className="py-1.5">{label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section id="phones" step="5 · PHONES" title="Who sees what">
        <P>Everybody sees the card, the clue and the needle move live. Only the Tuner's phone has the target until the reveal, and it stays behind a cover until the Tuner taps to open it.</P>
        <P><b className="text-[#ffb547]">A phone dies:</b> the host can remove that player from the menu. If they were the Tuner, the card is dropped unscored and their team goes again with the next Tuner. A team left with 1 player loses, and a co-op game with 1 player left ends with the total so far.</P>
      </Section>
    </div>
  )
}
