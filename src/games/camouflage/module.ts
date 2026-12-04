// plugs camouflage into the platform: how a game starts, who can make which move, and what stays private

import type { GameModule } from '../../platform/types'
import { MAX_PLAYERS, MIN_PLAYERS, createGame, hide, hostRemove, hostSkip, reduce, reveal } from './engine'
import type { Action, GameConfig, GameState } from './engine'

export const camouflage: GameModule<GameState, Action, Omit<GameConfig, 'seed'>> = {
  id: 'camouflage',
  short: 'cm',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  create: (config, seed) => createGame({ ...config, seed }),
  // the engine checks who sent each move
  reduce,
  hide,
  reveal,
  // undo would let the host rewind past the secret word and the hider
  undo: false,
  // a double tap can't land on the next screen's button
  tapShield: true,
  hostSkip,
  // takes out a player whose phone died, so nobody waits on them
  hostRemove,
}
