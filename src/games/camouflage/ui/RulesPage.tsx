// the standalone rules page at /games/camouflage/rules

import { Link } from 'react-router'
import { GAME_NAME } from './look'
import RulesContent from './RulesContent'
import '../theme.css'

export default function RulesPage() {
  return (
    <div className="cm-root min-h-[100dvh]">
      <div className="mx-auto flex max-w-[760px] flex-col gap-5 px-4 pb-14 pt-6">
        {/* back link and jump links */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center font-extrabold">Back to PartyBox</Link>
          <nav className="flex flex-wrap gap-2">
            {[['round', 'A round'], ['vote', 'The vote'], ['score', 'Points']].map(([id, label]) => (
              <a key={id} href={`#${id}`} className="flex min-h-11 items-center rounded-full border-[3px] border-[#12301f] bg-white px-3.5 font-extrabold no-underline">{label}</a>
            ))}
          </nav>
        </header>
        <h1 className="cm-display cm-outline m-0 text-[44px] font-normal leading-none sm:text-6xl">How to play {GAME_NAME}</h1>
        <RulesContent />
      </div>
    </div>
  )
}
