// the field radio colors and button looks, shared by every secret names screen

import type { Kind, Squad } from '../engine'

// fill and text color for each kind of card once it's turned over
export const KIND_FILL: Record<Kind, { bg: string; fg: string }> = {
  orange: { bg: '#ff7a1a', fg: '#1d1a10' },
  teal: { bg: '#2aa6a1', fg: '#0d1f1e' },
  bystander: { bg: '#8a8466', fg: '#1d1a10' },
  trap: { bg: '#0b0d07', fg: '#f1eedf' },
}

// face down cards
export const CARD_BG = '#e9e4cc'
export const CARD_FG = '#1d1a10'

export const SQUAD_COLOR: Record<Squad, string> = { orange: '#ff7a1a', teal: '#2aa6a1' }

// shared button looks
export const PRIMARY = "sn-head min-h-14 rounded-lg bg-[#f1eedf] px-4 text-lg font-bold text-[#1d1a10] disabled:bg-[#5b604c] disabled:text-[#c9c4ad]"
export const SECONDARY = 'min-h-11 rounded-md border-2 border-[#f1eedf] bg-transparent px-4 text-[15px] font-bold text-[#f1eedf] disabled:border-[#6b705a] disabled:text-[#a6a28c]'
export const DANGER = "sn-head min-h-14 rounded-lg bg-[#ff7a1a] px-4 text-lg font-bold text-[#1d1a10]"
export const PANEL = 'sn-in flex flex-col gap-3 rounded-[10px] bg-[#1d2116] p-4'

// smaller words get a bigger font so the longest ones still fit on a 360 wide phone
export const wordSize = (w: string) => (w.length <= 6 ? 13 : w.length <= 8 ? 12 : w.length <= 10 ? 10.5 : 9.5)
