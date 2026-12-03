// every card and rule in master master, all the wording lives here

export type CardKind = 'master' | 'activity' | 'action'

export interface CardDef {
  key: string
  kind: CardKind
  title: string
  text: string
  copies: number
  // copy cat and echo need the drawer to pick a player (and echo a word)
  needsTarget?: 'player' | 'player-word'
}

// the main draw deck, 15 master + 21 activity + 8 action = 44 cards
export const MAIN_CARDS: CardDef[] = [
  // master cards, kept for the whole game, and nobody can hold two of the same one
  { key: 'master-master', kind: 'master', copies: 3, title: 'Master Master', text: 'At any time, call Master Master. Everyone puts both hands on their head. The last player to do it draws a personal rule that only they follow.' },
  { key: 'thumb', kind: 'master', copies: 3, title: 'Thumb Master', text: 'At any time, put your thumb on the table. The last player to do the same takes a penalty.' },
  { key: 'question', kind: 'master', copies: 3, title: 'Question Master', text: 'Anyone who answers a question you ask takes a penalty. They can answer with a question or ignore it.' },
  { key: 'copycat', kind: 'master', copies: 3, title: 'Copy Cat Master', needsTarget: 'player', text: 'Pick a player and an action. Every time you do the action, they must copy it or take a penalty.' },
  { key: 'echo', kind: 'master', copies: 3, title: 'Echo Master', needsTarget: 'player-word', text: 'Pick a player and a word. Every time you say the word, they must repeat it within 3 seconds or take a penalty.' },

  // activity cards, the whole table plays
  { key: 'bomb', kind: 'activity', copies: 3, title: 'Bomb', text: 'Draw a penalty.' },
  { key: 'categories', kind: 'activity', copies: 3, title: 'Categories', text: 'Pick a category. Going clockwise, each player names something in it. The first player to repeat or stall takes a penalty.' },
  { key: 'action-chain', kind: 'activity', copies: 3, title: 'Action Chain', text: 'Do an action. Going clockwise, each player repeats every action so far in order and adds one. The first player to get it wrong takes a penalty.' },
  { key: 'name-game', kind: 'activity', copies: 3, title: 'Name Game', text: "Say a famous person's full name. The next player names a famous person whose first name starts with the first letter of the last name. The first player to stall or get it wrong takes a penalty." },
  { key: 'rhyme-time', kind: 'activity', copies: 3, title: 'Rhyme Time', text: 'Pick a word. Going clockwise, each player says a new word that rhymes with it. The first player to repeat or miss takes a penalty.' },
  { key: 'rps', kind: 'activity', copies: 3, title: 'Rock Paper Scissors', text: 'Pick two players. You can be one of them. Best of three. The loser takes a penalty.' },
  { key: 'story-time', kind: 'activity', copies: 3, title: 'Story Time', text: 'Say one word to start a story. Going clockwise, each player repeats the whole story and adds one word. The first player to get it wrong takes a penalty.' },

  // action cards, last one to do it loses
  { key: 'point-left', kind: 'action', copies: 2, title: 'Point Left', text: 'Point to your left. The last player to do it takes a penalty.' },
  { key: 'point-right', kind: 'action', copies: 2, title: 'Point Right', text: 'Point to your right. The last player to do it takes a penalty.' },
  { key: 'sky-high', kind: 'action', copies: 2, title: 'Sky High', text: 'Point both hands at the sky. The last player to do it takes a penalty.' },
  { key: 'slap-jack', kind: 'action', copies: 2, title: 'Slap Jack', text: 'Slap the table. The last player to do it takes a penalty.' },
]

// quick lookup from a card key to its wording
export const CARD_BY_KEY: Record<string, CardDef> = Object.fromEntries(MAIN_CARDS.map((c) => [c.key, c]))

export type PenaltyKind = 'bummer' | 'bonus' | 'lucky'

// the penalty deck mix, scaled to players x limit when the game starts
export const PENALTY_MIX: Record<PenaltyKind, number> = { bummer: 19, bonus: 19, lucky: 8 }

// what each penalty card says
export const PENALTY_TEXT: Record<PenaltyKind, { title: string; text: string }> = {
  bummer: { title: 'Bummer!', text: 'Keep this penalty.' },
  bonus: { title: 'Bonus!', text: 'Keep this penalty, then replace one of the two Master Rules.' },
  lucky: { title: 'Lucky Day!', text: 'Give this penalty to another player.' },
}

// which little animated picture a rule gets on the table
export type ArtKey = 'slap' | 'clap' | 'no-name' | 'no-word' | 'stand' | 'raise-hand' | 'no-face' | 'no-point' | 'no-arms' | 'no-teeth' | 'one-hand' | 'phone-tap' | 'blank' | 'custom'

export interface RuleDef {
  key: string
  text: string
  art: ArtKey
  // the word shown in the speech bubble for no-word pictures
  word?: string
}

// the 19 standard master rules, plain wording only
export const STANDARD_RULES: RuleDef[] = [
  { key: 'slap-before-draw', text: 'Slap the table before drawing a card.', art: 'slap' },
  { key: 'no-first-names', text: 'You cannot refer to anyone by their first name.', art: 'no-name' },
  { key: 'no-pointing', text: 'You cannot point with your fingers.', art: 'no-point' },
  { key: 'no-yes', text: 'You cannot say "yes".', art: 'no-word', word: 'yes' },
  { key: 'no-no', text: 'You cannot say "no".', art: 'no-word', word: 'no' },
  { key: 'stand-on-turn', text: 'You must stand up when it is your turn.', art: 'stand' },
  { key: 'no-crossed-arms', text: 'You cannot cross your arms.', art: 'no-arms' },
  { key: 'no-face', text: 'You cannot touch your face.', art: 'no-face' },
  { key: 'no-card-word', text: 'You cannot say the word "card".', art: 'no-word', word: 'card' },
  { key: 'no-i-me', text: 'You cannot say "I" or "me".', art: 'no-word', word: 'I / me' },
  { key: 'raise-hand', text: 'You must raise your hand before speaking.', art: 'raise-hand' },
  { key: 'no-numbers', text: 'You cannot say a number out loud.', art: 'no-word', word: '1 2 3' },
  { key: 'hand-on-table', text: 'You must keep one hand on the table.', art: 'one-hand' },
  { key: 'no-swearing', text: 'You cannot swear.', art: 'no-word', word: '#@!' },
  { key: 'no-phone-word', text: 'You cannot say the word "phone".', art: 'no-word', word: 'phone' },
  { key: 'no-what', text: 'You cannot say "what".', art: 'no-word', word: 'what' },
  { key: 'left-hand-draw', text: 'You must tap Draw with your left hand.', art: 'phone-tap' },
  { key: 'no-teeth', text: 'You cannot show your teeth.', art: 'no-teeth' },
  { key: 'clap-before-turn', text: 'You must clap once before your turn.', art: 'clap' },
]

// two blank rules are in the deck, whoever draws them writes the rule
export const BLANK_RULE_COUNT = 2
