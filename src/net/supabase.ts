// the supabase client, only made when the project keys are set in .env.local

import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

// null means we're running without a backend
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
