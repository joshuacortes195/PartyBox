// keeps a signed in player's custom rules, hosting settings and saved games in their account
// the browser copy stays the source of truth, this just mirrors it up and merges on sign in

import { useEffect } from 'react'
import { load, save, STORE_EVENT } from '../lib/storage'
import { CUSTOM_KEY, DEFAULTS, DEFAULTS_KEY } from '../games/master-master/settings'
import type { CustomRuleEntry, HostDefaults } from '../games/master-master/settings'
import { useSession } from './auth'
import { getSupabase } from './supabase'

const GAME = 'master-master'
const HOST_KEY = 'pb:mm:host'

// row shape in the custom_rules table
interface RuleRow { id: string; title: string; body: string; is_on: boolean; from_game: boolean }

const toRow = (r: CustomRuleEntry) => ({ id: r.id, game_id: GAME, title: r.title.slice(0, 40), body: r.text.slice(0, 120), is_on: r.on, from_game: !!r.fromGame, updated_at: new Date().toISOString() })
const fromRow = (r: RuleRow): CustomRuleEntry => ({ id: r.id, title: r.title, text: r.body, on: r.is_on, fromGame: r.from_game })

// pushes the whole custom rules list and removes ones deleted on this device
async function pushRules() {
  const supabase = await getSupabase()
  if (!supabase) return
  const local = load<CustomRuleEntry[]>(CUSTOM_KEY, [])
  if (local.length) {
    const { error } = await supabase.from('custom_rules').upsert(local.map(toRow))
    if (error) return console.warn('custom rules sync failed', error.message)
  }
  const { data } = await supabase.from('custom_rules').select('id').eq('game_id', GAME)
  const gone = (data ?? []).map((r) => r.id as string).filter((id) => !local.some((l) => l.id === id))
  if (gone.length) await supabase.from('custom_rules').delete().eq('game_id', GAME).in('id', gone)
}

async function pushDefaults() {
  const supabase = await getSupabase()
  if (!supabase) return
  const { error } = await supabase.from('presets').upsert({ game_id: GAME, settings: load(DEFAULTS_KEY, DEFAULTS), updated_at: new Date().toISOString() })
  if (error) console.warn('preset sync failed', error.message)
}

// saves the running game so the host can come back to it from their account
async function pushGame() {
  const supabase = await getSupabase()
  if (!supabase) return
  const host = load<{ code: string; game: unknown } | null>(HOST_KEY, null)
  if (!host?.game) return
  const { error } = await supabase.from('saved_games').upsert({ game_id: GAME, code: host.code, state: host, updated_at: new Date().toISOString() })
  if (error) console.warn('saved game sync failed', error.message)
}

// on sign in, merge what's in the account with what's on this device
async function pull() {
  const supabase = await getSupabase()
  if (!supabase) return
  const [rules, preset] = await Promise.all([
    supabase.from('custom_rules').select('id,title,body,is_on,from_game').eq('game_id', GAME),
    supabase.from('presets').select('settings').eq('game_id', GAME).maybeSingle(),
  ])
  if (rules.error) return console.warn('account sync is not set up yet', rules.error.message)

  // union by id, this device wins when both have the same rule
  const local = load<CustomRuleEntry[]>(CUSTOM_KEY, [])
  const remote = (rules.data as RuleRow[]).map(fromRow).filter((r) => !local.some((l) => l.id === r.id))
  save(CUSTOM_KEY, [...local, ...remote])

  // take the account's hosting settings if this device never changed its own
  const localDefaults = load<HostDefaults>(DEFAULTS_KEY, DEFAULTS)
  if (preset.data?.settings && JSON.stringify(localDefaults) === JSON.stringify(DEFAULTS)) save(DEFAULTS_KEY, preset.data.settings)

  await Promise.all([pushRules(), pushDefaults()])
}

export default function CloudSync() {
  const session = useSession()
  const userId = session?.user.id

  // merge once per sign in
  useEffect(() => {
    if (userId) void pull()
  }, [userId])

  // mirror changes up, waiting a moment so typing doesn't spam the database
  useEffect(() => {
    if (!userId) return
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const jobs: Record<string, [() => Promise<unknown>, number]> = {
      [CUSTOM_KEY]: [pushRules, 800],
      [DEFAULTS_KEY]: [pushDefaults, 800],
      [HOST_KEY]: [pushGame, 2500],
    }
    const onChange = (e: Event) => {
      const key = (e as CustomEvent<string>).detail
      const job = jobs[key]
      if (!job) return
      clearTimeout(timers.get(key))
      timers.set(key, setTimeout(() => void job[0](), job[1]))
    }
    window.addEventListener(STORE_EVENT, onChange)
    return () => {
      window.removeEventListener(STORE_EVENT, onChange)
      timers.forEach(clearTimeout)
    }
  }, [userId])

  return null
}
