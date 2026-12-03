// the game's name and the shared button looks, kept out of the component files

import type { CSSProperties } from 'react'

export const GAME_NAME = 'Camouflage'

// shared button looks
export const GO = 'cm-btn cm-go min-h-[60px] px-5 text-xl'
export const LIGHT = 'cm-btn cm-light min-h-[52px] px-5 text-lg'
// smaller pill buttons for the header
export const PILL = 'min-h-11 whitespace-nowrap rounded-full border-[3px] border-[#12301f] bg-white px-3.5 text-[15px] font-extrabold text-[#12301f]'

// tilts a sticker a little, the slap animation keeps the tilt
export const tilt = (deg: number) => ({ transform: `rotate(${deg}deg)`, '--cm-tilt': `${deg}deg` }) as CSSProperties
