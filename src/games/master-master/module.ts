// plugs master master into the platform: how a game starts, who can make which move, and what stays private

import type { GameModule } from '../../platform/types'
import { createGame, hostRemove, hostSkip, reduce } from './engine'
import type { Action, GameConfig, GameState, MainCard } from './engine'

// stands in for the real card in the copy everyone gets
const HIDDEN = 'hidden'
export const isHidden = (c: MainCard) => c.key === HIDDEN

// the copy of the game everyone receives, with the drawn card swapped for a placeholder
export function publicGame(game: GameState): GameState {
  if (!game.drawn) return game
  return { ...game, drawn: { ...game.drawn, card: { id: `${HIDDEN}-${game.seq}`, key: HIDDEN } } }
}

export const masterMaster: GameModule<GameState, Action, Omit<GameConfig, 'seed'>> = {
  id: 'master-master',
  short: 'mm',
  minPlayers: 3,
  maxPlayers: 12,
  create: (config, seed) => createGame({ ...config, seed }),
  // a phone can only act as itself
  reduce: (s, a, from) => (a && typeof a === 'object' && a.playerId === from ? reduce(s, a) : s),
  // only the drawer's phone gets the drawn card
  hide: (s) => ({ pub: publicGame(s), secrets: s.drawn ? { [s.drawn.playerId]: s.drawn.card } : {} }),
  reveal: (pub, mine, me) => (pub.drawn?.playerId === me ? { ...pub, drawn: { ...pub.drawn, card: mine as MainCard } } : pub),
  hostSkip,
  hostRemove,
}
