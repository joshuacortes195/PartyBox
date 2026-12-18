// the standalone rules page, linked from the partybox home page

import { Link } from 'react-router'
import { useHostDefaults } from '../settings'
import RulesContent from './RulesContent'

export default function RulesPage() {
  // shows the penalty limit this device hosts with
  const [defaults] = useHostDefaults()
  return (
    <div className="cabin-wood min-h-screen font-round text-[#f8ecd6]">
      <div className="cabin-plaid" />
      <div className="mx-auto flex max-w-[900px] flex-col gap-5 px-6 pb-14 pt-7">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center font-extrabold text-gold no-underline">Back to PartyBox</Link>
          <nav className="flex flex-wrap gap-2">
            {[['setup', 'Setup'], ['cards', 'Card types'], ['penalties', 'Rules and penalties'], ['win', 'Winning']].map(([id, label]) => (
              <a key={id} href={`#${id}`} className="rounded-full bg-[rgba(246,234,211,0.1)] px-3 py-2 font-extrabold text-[#f8ecd6] no-underline">{label}</a>
            ))}
          </nav>
        </header>
        <h1 className="m-0 font-serif text-5xl font-extrabold leading-none text-gold sm:text-6xl">How to play Master Master</h1>
        <RulesContent limit={defaults.limit} />
      </div>
    </div>
  )
}
