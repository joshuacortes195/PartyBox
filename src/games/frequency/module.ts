// plugs frequency into the platform: how a game starts, who can make which move, and what stays private

import type { GameModule } from '../../platform/types'
import { MAX_PLAYERS, MIN_PLAYERS, createGame, hide, hostRemove, hostSkip, reduce, reveal, teamsReady } from './engine'
import type { Action, GameConfig, GameState } from './engine'

export const frequency: GameModule<GameState, Action, GameConfig> = {
  id: 'frequency',
  short: 'fq',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  create: (config, seed) => createGame(config, seed),
  // teams need 4 players with 2 a side to start again, otherwise play again goes back to setup
  canStart: (config) => config.mode !== 'teams' || teamsReady(config.players, config.teams),
  // the engine checks who sent each move
  reduce,
  // the target only goes to the tuner's phone until the reveal
  hide,
  reveal: (pub, mine) => reveal(pub, mine),
  // undo would show the target again after the reveal
  undo: false,
  hostSkip,
  // takes out a player whose phone died
  hostRemove,
}
