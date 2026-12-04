// the how to play text, used by the rules page and the rules drawer mid game

import { BYSTANDERS, MAX_PLAYERS, MIN_PLAYERS, SECOND_WORDS, STARTER_WORDS } from '../engine'

// one dark section card
const Section = ({ id, step, title, children }: { id: string; step: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="flex flex-col gap-3 rounded-[10px] bg-[#1d2116] p-5 text-[#f1eedf]">
    <span className="text-xs font-bold tracking-[0.16em] text-[#c9c4ad]">{step}</span>
    <h2 className="sn-head m-0 text-2xl font-bold">{title}</h2>
    {children}
  </section>
)

const P = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[17px] leading-relaxed">{children}</p>

export default function RulesContent() {
  return (
    <div className="flex flex-col gap-5 font-['Barlow',sans-serif]">
      <Section id="overview" step="1 · OVERVIEW" title="Two squads, 25 words">
        <P>{MIN_PLAYERS} to {MAX_PLAYERS} players, everyone on their own phone, split into the <b className="text-[#ff7a1a]">Orange squad</b> and the <b className="text-[#2aa6a1]">Teal squad</b>. Each squad has one Clue giver. Everyone else is a Guesser.</P>
        <P>The board is 25 words. A secret key says which words belong to Orange, which belong to Teal, which are Bystanders and which one is the Trap. Only the two Clue givers can see the key.</P>
        <P>The first squad to get all of its words turned over wins.</P>
      </Section>

      <Section id="key" step="2 · THE KEY" title="Whose words are whose">
        <P>A random squad starts. The starting squad has {STARTER_WORDS} words, the other squad has {SECOND_WORDS}. There are {BYSTANDERS} Bystanders and 1 Trap.</P>
        <P>Clue givers see the key behind a cover. Turn your phone away from the guessers before you open it, and cover it again whenever you like.</P>
      </Section>

      <Section id="turn" step="3 · A TURN" title="Clue, then guesses">
        <P>The Clue giver of the squad whose turn it is types one word and a number from 0 to 9. The clue shows on every phone. The number says how many words on the board go with the clue.</P>
        <P>The clue can't be a word that is still face down on the board. The game checks this and says why if it is.</P>
        <P>The squad gets up to the number plus one guesses. A clue with 0 means no limit on guesses.</P>
        <P>Any Guesser on that squad taps a word, then confirms it. What happens next:</P>
        <ul className="m-0 flex flex-col gap-1.5 pl-5 text-[17px] leading-relaxed">
          <li><b>Your own squad's word:</b> it turns over and you can keep guessing until you run out of guesses.</li>
          <li><b>A Bystander:</b> it turns over and your turn ends.</li>
          <li><b>The other squad's word:</b> it turns over for them and your turn ends.</li>
          <li><b>The Trap:</b> your squad loses right away.</li>
        </ul>
        <P>After at least one guess, the Guessers can tap End our turn to stop early.</P>
      </Section>

      <Section id="flag" step="4 · FLAGGING A CLUE" title="When a clue breaks the rules">
        <P>While a squad is guessing, the other squad's Clue giver can tap Flag the clue if the clue broke the rules, for example it was a board word in disguise or gave a hint by pointing or tone of voice. The squads decide out loud whether a flag is fair.</P>
        <P>A flag ends the guessing squad's turn right away. The Clue giver who flagged then picks one of their own face down words from their key and turns it over for free. Then it's their squad's turn.</P>
      </Section>

      <Section id="win" step="5 · WINNING" title="All your words, or their Trap">
        <P>A squad wins as soon as all of its words are turned over, even if the other squad turned over the last one by mistake. A squad also wins if the other squad picks the Trap.</P>
        <P>When the game ends, every phone shows the whole key. The host can play again on a new board, and the other squad starts that time, or go back to setup to change the squads.</P>
        <P>If a phone goes away for good, the host can remove that player. A new Clue giver from the same squad takes over the key if needed. A squad left with nobody to guess loses.</P>
      </Section>
    </div>
  )
}
