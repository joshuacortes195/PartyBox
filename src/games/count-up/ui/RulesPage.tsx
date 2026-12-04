// the standalone rules page, linked from the partybox home page

import { Link } from 'react-router'
import RulesContent from './RulesContent'
import { Space } from './Space'

export default function RulesPage() {
  return (
    <Space wide>
      <header className="flex flex-col gap-2">
        <Link to="/" className="flex min-h-11 items-center self-start font-bold no-underline">Back to PartyBox</Link>
        <h1 className="m-0 text-4xl font-extrabold leading-tight sm:text-5xl">How to play Count Up</h1>
      </header>
      <RulesContent />
    </Space>
  )
}
