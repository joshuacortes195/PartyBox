// partybox home page (night table look): join a room or host a game

import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { GAMES } from '../games/registry'

// the join box, also used on its own at /play
export function JoinForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const [code, setCode] = useState('')
  const nav = useNavigate()
  const digits = code.replace(/\D/g, '').slice(0, 6)
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (digits.length === 6) nav(`/play/${digits}`) }} className="flex flex-col gap-4 rounded-3xl border border-night-line bg-night-2 p-7">
      <label htmlFor="room-code" className="text-lg font-bold">Got a room code?</label>
      <input id="room-code" autoFocus={autoFocus} inputMode="numeric" autoComplete="off" placeholder="482913" value={digits} onChange={(e) => setCode(e.target.value)} className="w-full rounded-2xl border-2 border-night-edge bg-night p-4 text-center font-display text-[44px] font-extrabold tracking-[0.18em] text-sun placeholder:text-night-edge" />
      <button type="submit" disabled={digits.length !== 6} className="rounded-2xl bg-sun p-[18px] text-lg font-bold text-[#1a1300]">Join game</button>
    </form>
  )
}

// the logo, a little box with a pink lid
const Logo = () => (
  <div className="flex items-center gap-3">
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect x="3" y="9" width="30" height="24" rx="5" fill="#ffc93c" /><rect x="3" y="3" width="30" height="10" rx="4" fill="#ff4d8d" /></svg>
    <span className="font-display text-[28px] font-extrabold tracking-tight">PartyBox</span>
  </div>
)

export default function Home() {
  return (
    <div className="min-h-screen bg-[radial-gradient(1200px_600px_at_70%_30%,#1d1b2e_0%,#0d0d12_70%)]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-14 px-6 pb-16 pt-8 sm:px-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Logo />
          <Link to="/account" className="rounded-full border border-night-edge px-5 py-3 font-medium text-chalk no-underline">Account</Link>
        </header>

        {/* headline and join box */}
        <section className="flex flex-wrap items-center gap-12">
          <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-6">
            <h1 className="m-0 font-display text-6xl font-extrabold leading-[0.95] tracking-tight sm:text-[76px]">Game night,<br />no box needed.</h1>
            <p className="m-0 max-w-[520px] text-xl leading-normal text-fog">One phone hosts and plays. Everyone else joins on their own phone with a code.</p>
          </div>
          <div className="flex-[1_1_340px]"><JoinForm /></div>
        </section>

        {/* every game in the registry */}
        <section className="flex flex-col gap-5">
          <h2 className="m-0 font-display text-[32px] font-extrabold">Host a game</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-5">
            {GAMES.map((g) => (
              <article key={g.id} className="group flex flex-col overflow-hidden rounded-3xl bg-night-3">
                <div className="relative flex h-[180px] items-center justify-center bg-[#2a1f4a]" aria-hidden="true">
                  <div className="h-[130px] w-[92px] translate-x-6 -rotate-12 rounded-xl bg-sun shadow-[0_12px_24px_rgba(0,0,0,.4)] transition-transform duration-300 group-hover:translate-x-10 group-hover:-rotate-[18deg]" />
                  <div className="z-10 h-[130px] w-[92px] rounded-xl bg-teal shadow-[0_12px_24px_rgba(0,0,0,.4)] transition-transform duration-300 group-hover:-translate-y-3" />
                  <div className="h-[130px] w-[92px] -translate-x-6 rotate-12 rounded-xl bg-pink shadow-[0_12px_24px_rgba(0,0,0,.4)] transition-transform duration-300 group-hover:-translate-x-10 group-hover:rotate-[18deg]" />
                </div>
                <div className="flex flex-col gap-3 p-6">
                  <h3 className="m-0 font-display text-3xl font-extrabold">{g.name}</h3>
                  <p className="m-0 leading-normal text-fog">{g.tagline}</p>
                  <p className="m-0 text-sm font-medium text-[#d8d4e8]">{g.players} · about {g.minutes} min</p>
                  <div className="mt-2 flex gap-3">
                    <Link to={`/games/${g.id}/host`} className="flex-1 rounded-[14px] bg-chalk p-3.5 text-center font-bold text-night no-underline">Host game</Link>
                    <Link to={`/games/${g.id}/rules`} className="flex-1 rounded-[14px] border border-night-edge p-3.5 text-center font-bold text-chalk no-underline">Rules</Link>
                  </div>
                  {g.settings && <Link to={`/games/${g.id}/settings`} className="self-start text-sm font-medium text-fog underline underline-offset-4">Custom rules and settings</Link>}
                </div>
              </article>
            ))}
            <article className="flex min-h-[360px] items-center justify-center rounded-3xl border-2 border-dashed border-night-line font-medium text-[#8e8aa3]">More games coming</article>
          </div>
        </section>
      </div>
    </div>
  )
}

// /play on its own, for phones that only know the address
export function JoinPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-night p-6">
      <div className="flex w-full max-w-md flex-col gap-6">
        <Logo />
        <JoinForm autoFocus />
      </div>
    </div>
  )
}
