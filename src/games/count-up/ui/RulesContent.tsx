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

      <Section id="setup" title="Levels, lives and stars">
        <P>The deck has 100 cards, numbered 1 to 100. On level 1 everyone gets 1 card, on level 2 everyone gets 2, and so on. Only you see your own cards, sorted lowest first.</P>
        <ul className="m-0 flex flex-col gap-1 pl-5 text-[16px] leading-relaxed">
          <li>2 players: levels 1 to 12, 2 lives, 1 star</li>
          <li>3 players: levels 1 to 10, 3 lives, 1 star</li>
          <li>4 players: levels 1 to 8, 4 lives, 1 star</li>
        </ul>
        <P>You can never hold more than 5 lives or 3 stars.</P>
      </Section>

      <Section id="focus" title="Focus">
        <P>Before each level starts, and after every mistake or star, everyone taps I'm focused. Nobody can play until everyone has.</P>
      </Section>

      <Section id="play" title="Playing a card">
        <P>There are no turns. Whenever you think it's time, tap your lowest card to put it on the pile. You can only ever play your lowest card. The pile shows the last card played and who played it.</P>
        <P>The level is done when every hand is empty.</P>
      </Section>

      <Section id="mistakes" title="Mistakes">
        <P>If you play a card while someone else still holds a lower one, that's a mistake. The team loses 1 life. Every lower card in every hand is shown to everyone and thrown out. Your card stays on the pile. Then everyone focuses again and play carries on.</P>
        <P>If the team runs out of lives, the game is lost.</P>
      </Section>

      <Section id="stars" title="Stars">
        <P>Anyone can tap Suggest a star while you have one. Play pauses and everyone votes Agree or Not now. If everyone agrees, the team spends the star and every player throws out their lowest card face up. No life is lost. One Not now cancels the vote and play carries on.</P>
      </Section>

      <Section id="rewards" title="Rewards and winning">
        <ul className="m-0 flex flex-col gap-1 pl-5 text-[16px] leading-relaxed">
          <li>Finish level 2, 5 or 8: plus 1 star</li>
          <li>Finish level 3, 6 or 9: plus 1 life</li>
        </ul>
        <P>Finish the last level for your table size and you all win.</P>
      </Section>
    </div>
  )
}
