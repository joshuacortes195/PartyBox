// plugs secret names into the platform: how a game starts, who can make which move, and what stays private

import type { GameModule } from '../../platform/types'
import { MAX_PLAYERS, MIN_PLAYERS, createGame, hide, hostRemove, hostSkip, reduce, reveal } from './engine'
import type { Action, GameConfig, GameState } from './engine'

export const secretNames: GameModule<GameState, Action, Omit<GameConfig, 'seed'>> = {
  id: 'secret-names',
  short: 'sn',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  create: (config, seed) => createGame({ ...config, seed }),
  // the engine checks who sent each move
  reduce,
  hide,
  reveal,
  // undo would let the host rewind past the hidden key
  undo: false,
  // a double tap can't land on the next screen's button
  tapShield: true,
  hostSkip,
  hostRemove,
}
