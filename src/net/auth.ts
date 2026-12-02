// sign in with an emailed magic link, and keep track of who's signed in

import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

// the current session, or null when signed out or running without a backend
export function useSession() {
  const [session, setSession] = useState<Session | null>(null)
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

// emails a sign in link that brings them back to the account page
export async function sendMagicLink(email: string) {
  if (!supabase) return 'Accounts are not set up on this copy of PartyBox.'
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/account` } })
  return error ? error.message : null
}

export async function signOut() {
  await supabase?.auth.signOut()
}
