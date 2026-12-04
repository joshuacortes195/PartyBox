// what every game hands the platform: a pure engine plus its screens
// the platform runs rooms, seats, syncing, secrets and host tools, the game only knows its own rules

import type { ComponentType } from 'react'

export interface LobbyPlayer { id: string; name: string }

// the pure part of a game, no react inside, runs on the host and in tests
export interface GameModule<S = any, A = any, C = any> {
  id: string
  // short tag for storage keys, like pb:mm:host
  short: string
  minPlayers: number
  maxPlayers: number
  // starts a game from the host's setup choices
  create: (config: C, seed: number) => S
  // applies one move made by player `from`, returns the same object when the move isn't allowed
  reduce: (state: S, action: A, from: string) => S
  // splits the game into what everyone may see and each player's private part
  hide?: (state: S) => { pub: S; secrets: Record<string, unknown> }
  // puts one player's private part back into the public copy on their phone
  reveal?: (pub: S, mine: unknown, me: string) => S
  // whether a saved setup can start again (play again), defaults to checking the player count
  canStart?: (config: C) => boolean
  // whether the host gets an undo button (off for games where undo would leak secrets)
  undo?: boolean
  // ignore taps for a moment after each move, so a double tap can't hit the next screen's button
  tapShield?: boolean
  // host fixes for a stuck turn or a player who left
  hostSkip?: (state: S) => S
  hostRemove?: (state: S, playerId: string) => S
}

// the extra buttons only the host gets, a game shows whichever it wants
export interface HostTools {
  canUndo: boolean
  undo: () => void
  skip: () => void
  remove: (id: string) => void
  playAgain: () => void
  // false when removals left too few players for the same setup, so screens can hide play again
  canPlayAgain: boolean
  toSetup: () => void
}

// what a game's screen gets, the same on the host's phone and everyone else's
export interface View<S> { code: string; lobby: LobbyPlayer[]; game: S | null }

export interface ScreenProps<S = any, A = any> {
  me: string
  code: string
  snap: View<S> | null
  act: (a: A) => void
  host?: HostTools
}

export interface SetupProps<C = any> {
  code: string
  me: string
  lobby: LobbyPlayer[]
  kick: (id: string) => void
  onStart: (config: C) => void
}

// a whole game, loaded lazily when someone opens it
export interface GameBundle {
  module: GameModule
  Setup: ComponentType<SetupProps>
  Screen: ComponentType<ScreenProps>
  RulesPage: ComponentType
}
