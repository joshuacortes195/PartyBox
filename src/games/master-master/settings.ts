// a player's saved master master settings: their custom rules and how they like to host

import { useStored } from '../../lib/storage'
import type { Mode } from './engine'

export interface CustomRuleEntry {
  id: string
  title: string
  text: string
  on: boolean
  // rules written on a blank card mid game get tagged
  fromGame?: boolean
}

export interface HostDefaults { mode: Mode; limit: number; deal: 'random' | 'pick' }

export const DEFAULTS: HostDefaults = { mode: 'elimination', limit: 7, deal: 'random' }

export const CUSTOM_KEY = 'pb:mm:custom'
export const DEFAULTS_KEY = 'pb:mm:defaults'

// custom rules list, saved on this device
export const useCustomRules = () => useStored<CustomRuleEntry[]>(CUSTOM_KEY, [])

// hosting defaults, saved on this device
export const useHostDefaults = () => useStored<HostDefaults>(DEFAULTS_KEY, DEFAULTS)
