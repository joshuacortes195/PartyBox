// sign in with an emailed magic link, and keep track of who's signed in

import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSupabase, hasStoredSession } from './supabase'

// the current session, or null when signed out or running without a backend
// eager loads the client even with no saved sign in (the account page needs that)
export function useSession(eager = false) {
  const [session, setSession] = useState<Session | null>(null)
  useEffect(() => {
    const pending = eager || hasStoredSession() ? getSupabase() : null
    if (!pending) return
    let unsub = () => {}
    let alive = true
    pending.then((sb) => {
      if (!alive) return
      sb.auth.getSession().then(({ data }) => alive && setSession(data.session))
      const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
      unsub = () => data.subscription.unsubscribe()
    })
    return () => {
      alive = false
      unsub()
    }
  }, [eager])
  return session
}

// emails a sign in link that brings them back to the account page
export async function sendMagicLink(email: string) {
  const sb = await getSupabase()
  if (!sb) return 'Accounts are not set up on this copy of PartyBox.'
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/account` } })
  return error ? error.message : null
}

export async function signOut() {
  await (await getSupabase())?.auth.signOut()
}
