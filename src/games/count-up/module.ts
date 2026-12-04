// plugs count up into the platform: how a game starts, who can make which move, and what stays private

import type { GameModule } from '../../platform/types'
import { createGame, hostRemove, reduce } from './engine'
import type { Action, GameConfig, GameState } from './engine'

// the copy everyone gets: every hand emptied out (counts stay) and the shuffle seed wiped
export function publicGame(s: GameState): GameState {
  return { ...s, seed: 0, players: s.players.map((p) => ({ ...p, hand: [] })) }
}

export const countUp: GameModule<GameState, Action, GameConfig> = {
  id: 'count-up',
  short: 'cu',
  minPlayers: 2,
  maxPlayers: 4,
  create: (config, seed) => createGame(config, seed),
  reduce: (s, a, from) => reduce(s, a, from),
  // each player's hand goes only to their own phone
  hide: (s) => ({ pub: publicGame(s), secrets: Object.fromEntries(s.players.map((p) => [p.id, p.hand])) }),
  // puts this phone's own hand back in
  reveal: (pub, mine, me) => ({ ...pub, players: pub.players.map((p) => (p.id === me && Array.isArray(mine) ? { ...p, hand: mine as number[] } : p)) }),
  // takes out a player whose phone died, their cards get thrown out
  hostRemove: (s, id) => hostRemove(s, id),
  // undo would hand back cards everyone already saw
  undo: false,
}
