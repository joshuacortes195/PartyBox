// the how to play text, used by the rules page and the rules drawer mid game

import type { ReactNode } from 'react'
import { GOAL_POINTS, MAX_PLAYERS, MIN_PLAYERS } from '../engine'
import { TOPICS } from '../topics'

// one sticker section card
const Section = ({ id, step, title, children }: { id: string; step: string; title: string; children: ReactNode }) => (
  <section id={id} className="flex flex-col gap-3 rounded-[24px] border-4 border-[#12301f] bg-white p-5 text-[#12301f] shadow-[6px_6px_0_#12301f]">
    <span className="text-xs font-extrabold tracking-[0.16em] text-[#0f5132]">{step}</span>
    <h2 className="m-0 font-['Titan_One',sans-serif] text-[26px] font-normal leading-tight">{title}</h2>
    {children}
  </section>
)

const P = ({ children }: { children: ReactNode }) => <p className="m-0 text-[17px] font-semibold leading-relaxed">{children}</p>

export default function RulesContent() {
  return (
    <div className="flex flex-col gap-5 font-['Nunito',sans-serif]">
      <Section id="overview" step="1 · OVERVIEW" title="Everyone knows the word but one">
        <P>{MIN_PLAYERS} to {MAX_PLAYERS} players, everyone on their own phone. Each round there's a topic with 16 words, and one of them is the secret word. Everyone gets the secret word except one player, the Hider, who only gets the topic.</P>
        <P>Everyone else wants to find the Hider. The Hider wants to blend in, or work out the word.</P>
        <P>There are {TOPICS.length} topic cards. A topic doesn't come up again until all of them have been played.</P>
      </Section>

      <Section id="round" step="2 · A ROUND" title="How a round goes">
        <P><b>Your card.</b> Hold the Hold to peek button to see your card. It covers again when you let go. Tap Got it once you've looked. The round waits for everyone.</P>
        <P><b>Clues.</b> Every phone shows the same 4 by 4 grid of topic words. Starting with the first player and going clockwise, each player says one word out loud that's linked to the secret word. Then they tap Said it. The phone shows the order and whose turn it is.</P>
        <P>Give a clue that shows you know the word without making it easy for the Hider. The Hider has to make up a clue that fits.</P>
        <P><b>7 or 8 players.</b> Once every clue is given, the grid hides while you talk and vote. With 3 to 6 players it stays up.</P>
      </Section>

      <Section id="vote" step="3 · THE VOTE" title="Who's the Hider?">
        <P>Talk it over, then everyone votes for one other player. You can't vote for yourself. Votes stay hidden until everyone has voted, then they all show at once.</P>
        <P>The player with the most votes is accused. If there's a tie, the player who went first picks one of the tied players.</P>
        <P>If the accused isn't the Hider, the Hider is revealed and gets away. If the accused is the Hider, they get 1 guess at the secret word by tapping it on the grid. With 3 players they get 2 guesses.</P>
      </Section>

      <Section id="score" step="4 · POINTS" title="Scoring">
        <ul className="m-0 flex flex-col gap-2 pl-5 text-[17px] font-semibold leading-relaxed">
          <li>The Hider gets away: the Hider scores 2, nobody else scores.</li>
          <li>The Hider is caught and guesses the word: the Hider scores 1, nobody else scores.</li>
          <li>The Hider is caught and misses: every other player scores 2.</li>
        </ul>
        <P>The word and the Hider are shown to everyone at the end of every round. The Hider from this round goes first in the next one. The first player to go first is random.</P>
      </Section>

      <Section id="win" step="5 · WINNING" title="First to 5">
        <P>The host picks the goal before starting. First to {GOAL_POINTS}: the first player to reach {GOAL_POINTS} points wins. If more than one player gets there in the same round, everyone tied on the top score shares the win. Free play: no winner, play as long as you like.</P>
        <P>If a player leaves for good, the host can take them out from the menu with Remove a player who left. If they were the Hider, the round is called off with no points. Their score stays on the board but they can't win, and if fewer than {MIN_PLAYERS} players are left the game ends and the top score among the rest wins.</P>
      </Section>
    </div>
  )
}
