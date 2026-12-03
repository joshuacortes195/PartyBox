// asks for a name before taking a seat, used by the host and by every phone

import { useState } from 'react'
import { prettyCode } from '../../../lib/storage'

export default function NameForm({ code, onName }: { code: string; onName: (name: string) => void }) {
  const [draft, setDraft] = useState(() => localStorage.getItem('pb:lastName') ?? '')

  // cleans the name up and remembers it for next time
  const join = (e: React.FormEvent) => {
    e.preventDefault()
    const n = draft.replace(/\s+/g, ' ').trim().slice(0, 16)
    if (!n) return
    localStorage.setItem('pb:lastName', n)
    onName(n)
  }

  return (
    <div className="cabin-wood flex min-h-[100dvh] flex-col font-round text-[#f8ecd6]">
      <div className="cabin-plaid h-2.5" />
      <form onSubmit={join} className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-6">
        <span className="font-extrabold text-straw">Room {prettyCode(code)}</span>
        <h1 className="m-0 font-serif text-5xl font-extrabold text-gold">What's your name?</h1>
        <label htmlFor="pname" className="sr-only">Your name</label>
        <input id="pname" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={16} autoComplete="nickname" className="rounded-2xl border-8 border-paper bg-cream p-4 font-serif text-3xl font-extrabold text-ink" />
        <button type="submit" disabled={!draft.trim()} className="rounded-2xl bg-amber p-4 text-xl font-extrabold text-wood-dark shadow-[0_5px_0_#a0701f]">Take a seat</button>
      </form>
    </div>
  )
}
