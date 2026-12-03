// every game in partybox, adding a game means one folder plus one entry here

import type { GameBundle } from '../platform/types'

export interface GameEntry {
  id: string
  name: string
  tagline: string
  players: string
  minutes: number
  // whether the game has its own settings page
  settings?: boolean
  // pulls in the game's code only when it's opened
  load: () => Promise<{ default: GameBundle }>
}

export const GAMES: GameEntry[] = [
  {
    id: 'master-master',
    name: 'Master Master',
    tagline: 'Draw a card, grab a power, follow the rules. Last one to react takes the penalty.',
    players: '3 to 10 players',
    minutes: 30,
    settings: true,
    load: () => import('./master-master'),
  },
  {
    id: 'count-up',
    name: 'Count Up',
    tagline: 'Play every card in order, lowest first, as one team. No talking, just timing.',
    players: '2 to 4 players',
    minutes: 20,
    load: () => import('./count-up'),
  },
  {
    id: 'bridge-command',
    name: 'Bridge Command',
    tagline: 'A starship crew votes in a Captain and First Officer each round. Hidden Mutineers try to take the ship.',
    players: '5 to 10 players',
    minutes: 45,
    load: () => import('./bridge-command'),
  },
  {
    id: 'frequency',
    name: 'Frequency',
    tagline: 'One player sees a hidden target on a dial and gives a clue. Everyone else turns the needle to find it.',
    players: '2 to 12 players',
    minutes: 30,
    load: () => import('./frequency'),
  },
  {
    id: 'secret-names',
    name: 'Secret Names',
    tagline: 'Two squads, 25 words. Your Clue giver sends one word and a number. Find all your words and stay off the Trap.',
    players: '4 to 12 players',
    minutes: 20,
    load: () => import('./secret-names'),
  },
  {
    id: 'camouflage',
    name: 'Camouflage',
    tagline: 'Everyone knows the secret word except the Hider. One word clues, then vote on who is bluffing.',
    players: '3 to 8 players',
    minutes: 15,
    load: () => import('./camouflage'),
  },
]
