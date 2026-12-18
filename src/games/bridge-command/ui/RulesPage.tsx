// the standalone rules page at /games/bridge-command/rules

import { Link } from 'react-router'
import { GAME_NAME } from '../words'
import RulesContent from './RulesContent'
import '../theme.css'

export default function RulesPage() {
  return (
    <div className="bc-root min-h-[100dvh]">
      <div className="mx-auto flex max-w-[760px] flex-col gap-5 px-4 pb-14 pt-6">
        {/* back link and jump links */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center font-bold no-underline">Back to PartyBox</Link>
          <nav className="flex flex-wrap gap-2">
            {[['round', 'A round'], ['powers', 'Powers'], ['win', 'Winning']].map(([id, label]) => (
              <a key={id} href={`#${id}`} className="flex min-h-11 items-center rounded-lg border border-[#3a4a80] px-3 font-bold no-underline">{label}</a>
            ))}
          </nav>
        </header>
        <h1 className="m-0 text-4xl font-bold leading-none text-[#7fe3ff] sm:text-5xl">How to play {GAME_NAME}</h1>
        <RulesContent />
      </div>
    </div>
  )
}
