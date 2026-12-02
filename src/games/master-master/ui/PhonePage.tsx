// the phone route for a room, asks for a name once and then shows the controller

import { useState } from 'react'
import { useParams } from 'react-router'
import { prettyCode } from '../../../lib/storage'
import { usePhoneRoom } from '../room'
import Phone from './Phone'

export default function PhonePage() {
  const { code = '' } = useParams()
  // name is remembered per tab so a refresh drops you straight back in
  const [name, setName] = useState<string | null>(() => sessionStorage.getItem('pb:name'))
  const [draft, setDraft] = useState(() => localStorage.getItem('pb:lastName') ?? '')
  const { me, snap, act, lost } = usePhoneRoom(code, name)

  // name entry before joining
  if (!name) {
    const join = (e: React.FormEvent) => {
      e.preventDefault()
      const n = draft.replace(/\s+/g, ' ').trim().slice(0, 16)
      if (!n) return
      sessionStorage.setItem('pb:name', n)
      localStorage.setItem('pb:lastName', n)
      setName(n)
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

  return (
    <>
      {/* shows when the table screen stops answering, it clears itself when the table is back */}
      {lost && <div role="status" className="anim-rise fixed inset-x-0 top-0 z-50 bg-berry px-4 py-2.5 text-center font-round font-extrabold text-paper">Lost the table. Is the big screen still open? Reconnecting<span className="anim-dots">...</span></div>}
      <Phone me={me} code={code} snap={snap} act={act} />
    </>
  )
}
