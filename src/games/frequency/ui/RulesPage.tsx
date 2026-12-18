// the standalone rules page at /games/frequency/rules

import { Link } from 'react-router'
import { GAME_NAME } from './look'
import RulesContent from './RulesContent'
import '../theme.css'

export default function RulesPage() {
  return (
    <div className="fq-root min-h-[100dvh]">
      <div className="mx-auto flex max-w-[760px] flex-col gap-5 px-4 pb-14 pt-6">
        {/* back link and jump links */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center font-extrabold no-underline">Back to PartyBox</Link>
          <nav className="flex flex-wrap gap-2">
            {[['turn', 'A turn'], ['teams', 'Teams'], ['coop', 'Co-op']].map(([id, label]) => (
              <a key={id} href={`#${id}`} className="flex min-h-11 items-center rounded-md border-2 border-[#6b4a2f] px-3 font-extrabold no-underline">{label}</a>
            ))}
          </nav>
        </header>
        <h1 className="fq-display m-0 text-[52px] leading-none">How to play {GAME_NAME}</h1>
        <RulesContent />
      </div>
    </div>
  )
}
