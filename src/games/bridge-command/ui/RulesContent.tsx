// the how to play text, used by the rules page and the rules drawer mid game

import { ROLE_COUNTS, powerTrack } from '../engine'
import type { Power } from '../engine'
import { POWER_HELP, POWER_NAME, POWER_SHORT, ROLE_GOAL } from '../words'

// one dark section card
const Section = ({ id, step, title, children }: { id: string; step: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="flex flex-col gap-3 rounded-2xl border border-[#3a4a80] bg-[#10183a] p-5 text-[#e6ecff]">
    <span className="text-xs font-bold tracking-[0.16em] text-[#7fe3ff]">{step}</span>
    <h2 className="m-0 text-2xl font-bold">{title}</h2>
    {children}
  </section>
)

// spacing for every table cell so the words don't run together
const CELL = 'px-1.5 py-1.5 first:pl-0'

const P = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[17px] leading-relaxed">{children}</p>

export default function RulesContent() {
  // tables come straight from the engine so the rules never drift
  const counts = [5, 6, 7, 8, 9, 10]
  const tracks: [string, number][] = [['5 to 6 players', 5], ['7 to 8 players', 7], ['9 to 10 players', 9]]
  return (
    <div className="flex flex-col gap-5 font-['Chakra_Petch',sans-serif]">
      <Section id="overview" step="1 · OVERVIEW" title="A crew, a few mutineers, one traitor">
        <P>5 to 10 players, everyone on their own phone. Every player is aboard a starship. Most are Loyal Crew. A few are secret Mutineers, led by a hidden Traitor. The Crew don't know who anyone is.</P>
        <P><b className="text-[#7fe3ff]">Loyal Crew:</b> {ROLE_GOAL.crew}</P>
        <P><b className="text-[#ff8a5c]">Mutineers and the Traitor:</b> {ROLE_GOAL.mutineer}</P>
      </Section>

      <Section id="roles" step="2 · ROLES" title="Who is on which side">
        <table className="w-full border-collapse text-left text-[15px]">
          <thead><tr className="text-[#9aa6d6]"><th className={CELL}>Players</th><th className={CELL}>Crew</th><th className={CELL}>Mutineers</th><th className={CELL}>Traitor</th></tr></thead>
          <tbody>
            {counts.map((n) => <tr key={n} className="border-t border-[#1d2650]"><td className={`${CELL} font-bold`}>{n}</td><td className={CELL}>{ROLE_COUNTS[n].crew}</td><td className={CELL}>{ROLE_COUNTS[n].mutineers}</td><td className={CELL}>1</td></tr>)}
          </tbody>
        </table>
        <P>5 or 6 players: the Mutineer and the Traitor know each other. 7 to 10 players: the Mutineers know every Mutineer and the Traitor, but the Traitor doesn't know who the Mutineers are. The Crew never know anyone. Everyone looks at their role in private, then taps I'm ready.</P>
      </Section>

      <Section id="round" step="3 · A ROUND" title="Nominate, vote, enact">
        <P><b>Nominate.</b> The Captain (the first one is random) picks a First Officer. Not allowed: themselves, ejected players, the last elected First Officer, and the last elected Captain. When 5 or fewer players are still in the game, only the last elected First Officer is blocked. A failed vote doesn't change who is blocked.</P>
        <P><b>Vote.</b> Everyone still in the game votes Yes or No. Nobody sees a vote until all are in. It passes only with more Yes than No votes among everyone voting, so a tie fails.</P>
        <P><b>Passed.</b> They take office. If 3 or more Mutiny directives are already in and the new First Officer is the Traitor, the Mutineers win right away. Otherwise the failed votes go back to 0.</P>
        <P><b>Failed.</b> The failed votes go up by 1 and the next player clockwise becomes Captain. On the 3rd failed vote in a row, the top directive of the draw pile is enacted right away with no power, anyone can be First Officer next time, and the failed votes go back to 0.</P>
        <P><b>Enact.</b> The Captain privately sees the top 3 directives, scraps 1 and passes 2 to the First Officer, who scraps 1 and enacts the other. Scrapped directives are never shown. Then the next player clockwise becomes Captain.</P>
      </Section>

      <Section id="deck" step="4 · THE DIRECTIVES" title="17 directives">
        <P>The deck has 6 Crew directives and 11 Mutiny directives. Everyone can see how many are left in the draw pile. When fewer than 3 are left, the scrapped ones are shuffled back in.</P>
      </Section>

      <Section id="powers" step="5 · POWERS" title="What Mutiny directives unlock">
        <P>When a government enacts a Mutiny directive, the Captain may get a power. It depends on the number of players and which Mutiny slot was filled. A directive enacted after 3 failed votes gives no power.</P>
        {/* one row per mutiny directive and one column per group size, so it fits a narrow phone */}
        <table className="w-full table-fixed border-collapse text-left text-[15px]">
          <thead>
            <tr className="align-bottom text-[#9aa6d6]">
              <th className={CELL}>Mutiny directive</th>
              {tracks.map(([label]) => <th key={label} className={CELL}>{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2, 3, 4].map((i) => (
              <tr key={i} className="border-t border-[#1d2650] align-top">
                <td className={`${CELL} font-bold`}>{i + 1}</td>
                {tracks.map(([label, n]) => {
                  const p = powerTrack(n)[i]
                  return <td key={label} className={CELL}>{p ? POWER_SHORT[p] : 'No power'}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {(['scan', 'peek', 'pick', 'eject'] as Power[]).map((p) => <P key={p}><b className="text-[#ff8a5c]">{POWER_NAME[p]}.</b> {POWER_HELP[p]} {p === 'scan' ? 'Nobody can be scanned twice.' : ''}</P>)}
      </Section>

      <Section id="veto" step="6 · VETO" title="After 5 Mutiny directives">
        <P>Once 5 Mutiny directives are in, the First Officer can ask to veto both directives instead of enacting one. If the Captain agrees, both are scrapped, nothing is enacted and the failed votes go up by 1 (a 3rd one enacts the top directive). If the Captain refuses, the First Officer has to enact one.</P>
      </Section>

      <Section id="win" step="7 · WINNING" title="How it ends">
        <P><b className="text-[#7fe3ff]">Crew win</b> with 5 Crew directives, or by ejecting the Traitor.</P>
        <P><b className="text-[#ff8a5c]">Mutineers win</b> with 6 Mutiny directives, or when the Traitor is elected First Officer after 3 or more Mutiny directives are in.</P>
        <P>When the game ends, every role is shown to everyone.</P>
      </Section>

      <Section id="left" step="8 · IF SOMEONE LEAVES" title="A player who left">
        <P>If a player leaves for good, the host can take them out from the menu with Remove a player who left. They are out like an ejected player: no voting, can't be picked, skipped as Captain. Their role stays secret.</P>
        <P>If they were the Captain while picking a First Officer or during the vote, the next player becomes Captain and any open vote is called off. If they were the one nominated, the Captain picks again. If a vote was open, it stops waiting for them. If they were the Captain or First Officer while the directives were in play, those directives are scrapped and the next player becomes Captain. If they were the Captain with a power to use, the power is lost. The failed votes don't change in any of these.</P>
        <P>If the player who left was the Traitor, or fewer than 3 players are left aboard after someone leaves or gets ejected, the game ends right there with no winner and every role is shown.</P>
      </Section>
    </div>
  )
}
