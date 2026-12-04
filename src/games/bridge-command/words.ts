// every name and line of wording in bridge command, so the screens and the rules page say the same thing

import type { Card, Power, Role, WinReason } from './engine'

export const GAME_NAME = 'Bridge Command'

export const ROLE_NAME: Record<Role, string> = { crew: 'Loyal Crew', mutineer: 'Mutineer', traitor: 'Traitor' }

// what each role is trying to do
export const ROLE_GOAL: Record<Role, string> = {
  crew: 'Enact 5 Crew directives, or eject the Traitor.',
  mutineer: 'Enact 6 Mutiny directives, or get the Traitor elected First Officer once 3 Mutiny directives are in.',
  traitor: 'You lead the Mutineers. Enact 6 Mutiny directives, or get yourself elected First Officer once 3 Mutiny directives are in. If you get ejected, the Crew win.',
}

export const CARD_NAME: Record<Card, string> = { crew: 'Crew directive', mutiny: 'Mutiny directive' }

export const POWER_NAME: Record<Power, string> = {
  scan: 'Scan loyalty',
  peek: 'Peek at the next 3 directives',
  pick: 'Pick the next Captain',
  eject: 'Eject a player',
}

// short labels for the slots on the mutiny track
export const POWER_SHORT: Record<Power, string> = { scan: 'Scan', peek: 'Peek', pick: 'Pick Captain', eject: 'Eject' }

// what each power does, in plain words
export const POWER_HELP: Record<Power, string> = {
  scan: 'The Captain picks a player who has not been scanned yet and privately sees if they are Crew or Mutineer. The Traitor shows as Mutineer.',
  peek: 'The Captain privately sees the top 3 directives of the draw pile, in order.',
  pick: 'The Captain picks any other player to be the next Captain. After that round, captaincy goes back to the player on the left of the Captain who used this.',
  eject: "The Captain ejects a player. They are out: no voting, can't be picked, skipped as Captain. If it was the Traitor, the Crew win. Otherwise their role stays secret.",
}

export const WIN_TEXT: Record<WinReason, string> = {
  'crew-directives': '5 Crew directives were enacted.',
  'traitor-ejected': 'The Traitor was ejected.',
  'mutiny-directives': '6 Mutiny directives were enacted.',
  'traitor-elected': 'The Traitor was elected First Officer after 3 Mutiny directives.',
  'traitor-left': 'The Traitor left the ship. Nobody wins this one.',
  'too-few': 'Too few players are left aboard to keep going. Nobody wins this one.',
}

// what each player knows at the start, by player count
export function knowledgeText(players: number): string {
  if (players <= 6) return `${players} players: the Mutineer and the Traitor know each other. The Crew know nothing.`
  return `${players} players: Mutineers know every Mutineer and the Traitor. The Traitor does not know who the Mutineers are. The Crew know nothing.`
}
