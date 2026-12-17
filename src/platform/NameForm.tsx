// asks for a name before taking a seat, used by the host and by every phone in every game

import { useState } from 'react'
import { prettyCode } from '../lib/storage'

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
    <div className="flex min-h-[100dvh] flex-col bg-night text-chalk">
      <form onSubmit={join} className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-6">
        <span className="font-bold text-fog">Room {prettyCode(code)}</span>
        <h1 className="m-0 font-display text-5xl font-extrabold">What's your name?</h1>
        <label htmlFor="pname" className="sr-only">Your name</label>
        <input id="pname" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={16} autoComplete="nickname" className="rounded-2xl border-2 border-night-edge bg-night-2 p-4 font-display text-3xl font-extrabold text-chalk" />
        {/* the main button on the name screen, pulls toward the mouse on desktop */}
        <button type="submit" data-magnetic disabled={!draft.trim()} className="rounded-2xl bg-sun p-4 text-xl font-bold text-[#1a1300]">Take a seat</button>
      </form>
    </div>
  )
}
