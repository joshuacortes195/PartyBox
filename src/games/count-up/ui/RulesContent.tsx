// the how to play text, used by the rules page and the rules drawer mid game

// one navy section
const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="flex flex-col gap-2.5 rounded-2xl border border-[#3b4a7a] bg-[#0e1430] p-5">
    <h2 className="m-0 text-2xl font-extrabold text-[#9db8ff]">{title}</h2>
    {children}
  </section>
)

const P = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[16px] leading-relaxed">{children}</p>

export default function RulesContent() {
  return (
    <div className="flex flex-col gap-4 font-[Sora,sans-serif]">
      <Section id="goal" title="The goal">
        <P>Count Up is for 2 to 4 players and everyone is on the same team. Together you play all your numbered cards onto one pile, lowest first. You can't talk, show your cards or give signs. All you have is timing.</P>
      </Section>

      <Section id="setup" title="Levels">
        <P>The deck has 100 cards, numbered 1 to 100. On level 1 everyone gets 1 card, on level 2 everyone gets 2, and so on. Only you see your own cards, sorted lowest first.</P>
        <ul className="m-0 flex flex-col gap-1 pl-5 text-[16px] leading-relaxed">
          <li>2 players: levels 1 to 12</li>
          <li>3 players: levels 1 to 10</li>
          <li>4 players: levels 1 to 8</li>
        </ul>
      </Section>

      <Section id="focus" title="Focus">
        <P>Before each level starts, and after every mistake, everyone taps I'm focused. Nobody can play until everyone has.</P>
      </Section>

      <Section id="play" title="Playing a card">
        <P>There are no turns. Whenever you think it's time, tap your lowest card to put it on the pile. You can only ever play your lowest card. The pile shows the last card played and who played it.</P>
        <P>The level is done when every hand is empty.</P>
        <P>If a phone dies for good, the host can remove that player. Their cards are thrown out and play carries on at the same level with the players left. With only one player left, the game ends.</P>
      </Section>

      <Section id="mistakes" title="Mistakes">
        <P>If you play a card while someone else still holds a lower one, that's a mistake. Everyone sees who played what, and which lower cards were still out and who held them.</P>
        <P>Then the same level is dealt again with fresh cards, everyone taps I'm focused, and you try it again. You never lose a level you already cleared, and there's no way to lose the game.</P>
        <P>The top of the screen shows how many tries you're on for this level and how many mistakes the team has made in the whole game.</P>
      </Section>

      <Section id="winning" title="Winning">
        <P>Finish the last level for your table size and you all win. The end screen shows how many mistakes it took.</P>
      </Section>
    </div>
  )
}
