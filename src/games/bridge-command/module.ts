// plugs bridge command into the platform: how a game starts, who can make which move, and what stays private

import type { GameModule } from '../../platform/types'
import { MAX_PLAYERS, MIN_PLAYERS, createGame, hide, hostRemove, hostSkip, reduce, reveal } from './engine'
import type { Action, GameConfig, GameState } from './engine'

export const bridgeCommand: GameModule<GameState, Action, Omit<GameConfig, 'seed'>> = {
  id: 'bridge-command',
  short: 'bc',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  // the run tag is random so phones can tell a new game from the last one
  create: (config, seed) => createGame({ ...config, seed, run: Math.random().toString(36).slice(2, 10) }),
  // the engine checks who sent each move
  reduce,
  hide,
  reveal,
  // undo would let the host rewind past secret moves
  undo: false,
  // a double tap can't land on the next screen's button
  tapShield: true,
  hostSkip,
  hostRemove,
}
