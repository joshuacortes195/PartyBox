// account page (night table look): magic link sign in, sign out, and saved games to resume

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { prettyCode, save } from '../lib/storage'
import { sendMagicLink, signOut, useSession } from '../net/auth'
import { getSupabase, hasBackend } from '../net/supabase'
import { HoldButton, ProgressButton, SkeletonLines, SkeletonSwap } from '../ui'

interface SavedGame {
  code: string
  updated_at: string
  state: { code: string; game: { players: { name: string; out: boolean }[]; winners: string[] | null } | null }
}

// the shared dark page frame
const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-[radial-gradient(1200px_600px_at_70%_30%,#1d1b2e_0%,#0d0d12_70%)]">
    <div className="mx-auto flex max-w-[760px] flex-col gap-8 px-6 pb-16 pt-8">
      <Link to="/" className="inline-flex min-h-11 items-center font-medium text-fog no-underline">Back to PartyBox</Link>
      {children}
    </div>
  </div>
)

export default function Account() {
  const session = useSession(true)
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [games, setGames] = useState<SavedGame[] | null>(null)
  const nav = useNavigate()

  // load this account's saved games once signed in
  useEffect(() => {
    if (!session) return
    getSupabase()?.then((sb) => sb.from('saved_games').select('code,updated_at,state').eq('game_id', 'master-master').order('updated_at', { ascending: false }).limit(20)
      .then(({ data, error: err }) => {
        if (err) setError('Saved games are not set up yet.')
        else setGames(data as SavedGame[])
      }))
  }, [session])

  if (!hasBackend) return <Shell><h1 className="m-0 font-display text-5xl font-extrabold">Accounts are off</h1><p className="m-0 text-fog">This copy of PartyBox runs without a backend, so settings stay on this device.</p></Shell>

  // signed out: ask for an email
  if (!session) {
    // sends the sign in email and shows any error under the button, a throw makes the button show failed
    const submit = async () => {
      setError(null)
      const err = await sendMagicLink(email.trim())
      if (err) {
        setError(err)
        throw new Error(err)
      }
      setSent(true)
    }
    return (
      <Shell>
        <h1 className="m-0 font-display text-5xl font-extrabold leading-none">Sign in</h1>
        <p className="m-0 text-lg text-fog">Keep your custom rules, hosting settings and saved games on any device. No password, we email you a link.</p>
        {sent ? (
          <p className="anim-pop m-0 rounded-2xl border border-night-line bg-night-2 p-6 text-lg">Check <strong>{email}</strong> for a sign in link.</p>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="flex flex-col gap-4 rounded-3xl border border-night-line bg-night-2 p-7">
            <label htmlFor="email" className="text-lg font-bold">Email</label>
            <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-2xl border-2 border-night-edge bg-night p-4 text-lg text-chalk" />
            {/* shows a progress fill while the sign in email is sent */}
            <ProgressButton onRun={submit} workingLabel="Sending..." doneLabel="Sent" className="rounded-2xl bg-sun p-4 text-lg font-bold text-[#1a1300]">Email me a link</ProgressButton>
            {error && <p role="alert" className="m-0 text-pink">{error}</p>}
          </form>
        )}
        <p className="m-0 text-sm text-fog">You don't need an account to play. It only saves your stuff.</p>
      </Shell>
    )
  }

  // resumes a saved game on this screen
  const resume = (g: SavedGame) => {
    save('pb:mm:host', { history: [], lastConfig: null, ...g.state })
    nav('/games/master-master/host')
  }

  const remove = async (code: string) => {
    await (await getSupabase())?.from('saved_games').delete().eq('code', code)
    setGames((gs) => gs?.filter((g) => g.code !== code) ?? null)
  }

  return (
    <Shell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 font-display text-5xl font-extrabold leading-none">Your account</h1>
          <p className="m-0 mt-2 text-fog">{session.user.email}</p>
        </div>
        {/* signing out needs a hold so a stray tap doesn't log you out */}
        <HoldButton label="Hold to sign out" onConfirm={() => void signOut()} className="rounded-full border border-night-edge px-5 py-3 font-medium text-chalk">Sign out</HoldButton>
      </div>
      <p className="m-0 rounded-2xl border border-night-line bg-night-2 p-5 text-fog">Your custom rules and hosting settings sync on their own. <Link to="/games/master-master/settings" className="text-sun">Edit them</Link>.</p>

      <section className="flex flex-col gap-4">
        <h2 className="m-0 font-display text-3xl font-extrabold">Saved games</h2>
        {error && <p className="m-0 text-pink">{error}</p>}
        {/* list placeholder while the saved games load */}
        <SkeletonSwap loading={!!session && games === null && !error} skeleton={<SkeletonLines lines={3} />}>
          {games?.length === 0 && <p className="m-0 text-fog">Games you host while signed in show up here so you can pick them back up.</p>}
          {games?.map((g) => {
            const players = g.state.game?.players ?? []
            const done = !!g.state.game?.winners
            return (
              <article key={g.code} className="reveal-mask flex flex-wrap items-center gap-4 rounded-2xl bg-night-3 p-5">
                <div className="min-w-0 flex-1">
                  <div className="font-display text-xl font-extrabold">Master Master · {prettyCode(g.code)}</div>
                  <div className="text-sm text-fog">{players.map((p) => p.name).join(', ')} · {done ? 'finished' : `${players.filter((p) => !p.out).length} still in`} · {new Date(g.updated_at).toLocaleString()}</div>
                </div>
                <button type="button" onClick={() => resume(g)} className="rounded-xl bg-chalk px-5 py-3 font-bold text-night">{done ? 'Open' : 'Resume'}</button>
                {/* deleting a saved game needs a hold */}
                <HoldButton label={`Hold to delete the game ${prettyCode(g.code)}`} onConfirm={() => void remove(g.code)} className="rounded-xl px-3 py-3 font-medium text-fog underline">Delete</HoldButton>
              </article>
            )
          })}
        </SkeletonSwap>
      </section>
    </Shell>
  )
}
