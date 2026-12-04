// which news a phone should pop up and what it says, kept out of the screen so tests can check it

import { nameOf } from './engine'
import type { BcEvent, GameState } from './engine'
import { CARD_NAME } from './words'

// the last bit of news this phone already closed, tied to one game
export interface Seen { run: string; seq: number }

// what a phone has seen when it first loads, older news isn't news
export const seenNow = (game: GameState): Seen => ({ run: game.run, seq: game.events.at(-1)?.seq ?? 0 })

// news this phone hasn't closed yet, skipping things its own screen already shows
export function freshNews(game: GameState, seen: Seen, me: string): BcEvent[] {
  // the role screen and the end screen say it all, no pop ups over them
  if (game.phase === 'reveal' || game.phase === 'over') return []
  // a new game since this phone last closed news, so everything in it is new
  const after = seen.run === game.run ? seen.seq : 0
  return game.events.filter((e) => {
    if (e.seq <= after || e.k === 'win') return false
    // the captain already sees their own scan and peek on screen
    if ((e.k === 'scan' || e.k === 'peek') && e.by === me) return false
    return true
  })
}

// plain words for one bit of news, "you" for this phone's player wherever they show up
export function newsText(game: GameState, e: BcEvent, me: string): string {
  // at the start of a sentence
  const Who = (id: string) => (id === me ? 'You' : nameOf(game, id))
  // in the middle of a sentence
  const who = (id: string) => (id === me ? 'you' : nameOf(game, id))
  const whose = (id: string) => (id === me ? 'your' : `${nameOf(game, id)}'s`)
  switch (e.k) {
    case 'vote':
      return `Captain ${nameOf(game, e.captainId)}, First Officer ${nameOf(game, e.officerId)}`
    case 'enact':
      return e.chaos ? `3 failed votes in a row. The top directive was enacted: ${CARD_NAME[e.card]}. No power, and anyone can be First Officer next.` : `A ${CARD_NAME[e.card]} was enacted.`
    case 'veto':
      return e.agreed ? 'Veto agreed. Both directives were scrapped and the failed votes went up by 1.' : 'The Captain refused the veto. The First Officer has to enact one.'
    case 'scan':
      return `${Who(e.by)} scanned ${whose(e.target)} loyalty.`
    case 'peek':
      return `${Who(e.by)} is looking at the next 3 directives.`
    case 'pick':
      return `${Who(e.by)} picked ${who(e.target)} as the next Captain.`
    case 'eject':
      return `${Who(e.by)} ejected ${who(e.target)}. ${e.target === me ? 'You are' : 'They are'} out of the game.`
    case 'left': {
      const what = {
        none: '',
        captain: ' Captaincy passed to the next player.',
        nominee: ' The vote was called off and the Captain picks again.',
        round: ' The directives in play were scrapped and the next player is Captain.',
        power: ' The Captain\'s power was lost and the next player is Captain.',
      }[e.note]
      return e.target === me
        ? `The host took you out of the game because you left. Your role stays secret.${what}`
        : `${nameOf(game, e.target)} left and is out of the game. Their role stays secret.${what}`
    }
    case 'win':
      return ''
  }
}
