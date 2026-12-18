// the standalone rules page at /games/secret-names/rules

import { Link } from 'react-router'
import { GAME_NAME } from '../words'
import RulesContent from './RulesContent'
import '../theme.css'

export default function RulesPage() {
  return (
    <div className="sn-root min-h-[100dvh]">
      <div className="mx-auto flex max-w-[760px] flex-col gap-5 px-4 pb-14 pt-6">
        {/* back link and jump links */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center font-bold no-underline">Back to PartyBox</Link>
          <nav className="flex flex-wrap gap-2">
            {[['turn', 'A turn'], ['flag', 'Flagging'], ['win', 'Winning']].map(([id, label]) => (
              <a key={id} href={`#${id}`} className="flex min-h-11 items-center rounded-md border-2 border-[#6b705a] px-3 font-bold text-[#f1eedf] no-underline">{label}</a>
            ))}
          </nav>
        </header>
        <h1 className="sn-head m-0 text-4xl font-bold leading-none sm:text-5xl">How to play {GAME_NAME}</h1>
        <RulesContent />
      </div>
    </div>
  )
}
