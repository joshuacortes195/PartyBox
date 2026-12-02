// every game in partybox, adding a game means one folder plus one entry here

export interface GameEntry {
  id: string
  name: string
  tagline: string
  players: string
  minutes: number
}

export const GAMES: GameEntry[] = [
  {
    id: 'master-master',
    name: 'Master Master',
    tagline: 'Draw a card, grab a power, follow the rules. Last one to react takes the penalty.',
    players: '3 to 10 players',
    minutes: 30,
  },
]
