// the supabase client, only loaded when a room or an account actually needs it

import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

// false means we're running without a backend
export const hasBackend = !!(url && key)

let client: Promise<SupabaseClient> | null = null

// fetches the supabase library the first time it's asked for, then reuses the same client
export function getSupabase(): Promise<SupabaseClient> | null {
  if (!url || !key) return null
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(url, key))
  return client
}

// true when this browser has a saved sign in, so signed out visitors never download the client
export const hasStoredSession = () => Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
