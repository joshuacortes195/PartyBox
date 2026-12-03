# PartyBox

Party card games for playing in person when you don't have the box. A TV or laptop is the table, and everyone plays from their own phone.

The first game is **Master Master**: draw a card on your turn (only you see it), grab Master powers you keep all game, follow the two Master Rules on the table, and own up when you mess up by drawing a penalty. Hit the penalty limit and you're out. The last two players standing win.

## Bridge Command

A hidden role game for 5 to 10 players. Everyone is aboard a starship. Most players are Loyal Crew, a few are secret Mutineers, and one of them is the Traitor who leads them. The Crew win by enacting 5 Crew directives or ejecting the Traitor. The Mutineers win with 6 Mutiny directives, or by getting the Traitor elected First Officer once 3 Mutiny directives are in.

How a round works:

1. The Captain (rotates clockwise, first one is random) nominates a First Officer. Players blocked by term limits show greyed out with the reason.
2. Everyone still aboard votes Yes or No. Votes stay hidden until the last one is in, then every phone shows who voted what. A tie fails. Three failed votes in a row enact the top directive with no power.
3. If it passes, the Captain privately sees 3 directives and scraps 1, the First Officer privately sees the other 2, scraps 1 and enacts 1. After 5 Mutiny directives the First Officer can ask the Captain to veto both.
4. Some Mutiny directives give the Captain a power, depending on the player count: Scan loyalty, Peek at the next 3 directives, Pick the next Captain, or Eject a player.

Roles, hands, discards, the draw order, scan results and peeks only ever go to the phone that should see them, and every role is shown to everyone when the game ends.

## Count Up

**Count Up** is a silent team game for 2 to 4 players. Everyone holds numbered cards from a deck of 1 to 100, and together you have to play them all onto one pile, lowest first, with no talking or signals. Only timing.

- Level 1 deals everyone 1 card, level 2 deals 2, and so on. 2 players play 12 levels with 2 lives, 3 players 10 levels with 3 lives, 4 players 8 levels with 4 lives. Everyone starts with 1 star.
- Before each level, and after every mistake or star, everyone taps **I'm focused**. Play stays locked until all have.
- There are no turns. You can only play your lowest card, and only your own phone shows your hand.
- Play a card while someone still holds a lower one and the team loses a life. Every lower card is shown and thrown out, then everyone refocuses. Out of lives and the game is lost.
- Anyone can suggest a star. If everyone agrees, each player throws out their lowest card face up with no life lost.
- Finishing levels 2, 5 and 8 adds a star, 3, 6 and 9 adds a life (max 5 lives, 3 stars). Clear the last level and you all win.
- The host's phone applies moves in the order they arrive. A play says which card the phone meant, so two taps landing at once never play a card twice or play a card that was already thrown out.

## Secret Names

A word game for 4 to 12 players in two squads, Orange and Teal. The host puts everyone on a squad (tap a name to move them, or Shuffle teams) and picks each squad's Clue giver, or leaves it on Random. Everyone else is a Guesser.

The board is 25 words drawn from a bank of 590 everyday nouns. A secret key gives the starting squad 9 words, the other squad 8, plus 7 Bystanders and 1 Trap. Only the two Clue givers get the key, behind a cover that says to turn the phone away from the guessers first.

How a turn works:

1. The Clue giver types one word and a number from 0 to 9. A word that is still face down on the board is refused, ignoring case and spaces. The clue shows on every phone.
2. The squad gets the number plus one guesses, or no limit for 0. A Guesser taps a word, then confirms it.
3. Their own word turns over and they can keep going. A Bystander or the other squad's word ends the turn. The Trap loses the game on the spot. After one guess they can end the turn early.
4. If a clue broke the rules, the other squad's Clue giver taps Flag the clue. The turn ends and they turn over one of their own words for free.

The first squad with all its words turned over wins, even if the other squad found the last one. When it ends every phone shows the whole key with the Trap ringed, and Play again deals a new board with the other squad starting.

## How a game runs

1. Open PartyBox on the big screen and pick **Host game**. It shows a 6 digit room code.
2. Everyone opens `/play` on their phone, types the code and their name.
3. The host picks the mode, the penalty limit (1 to 15), the two starting Master Rules and who goes first, then deals everyone in.
4. On your turn, tap **Draw** on your phone. The card shows only on your phone. Tap **Done** to pass the turn.
5. Break a rule or lose a round and you tap **Draw a penalty** yourself. Bonus cards let you swap a Master Rule, Lucky Day cards let you hand the penalty to someone else.

## Features

- Center table screen with the penalty deck, both Master Rules, the rules deck, the draw deck, whose turn it is and a scoreboard that shows everyone's Masters and personal rule
- Phone controller with a private card view, penalty confirm, Lucky Day and Bonus pickers, blank rule writing and a scrolling list of your Masters
- Master Master calls hand the loser a personal rule, and blank rules get written by the caller
- Every standard Master Rule has its own small animated picture
- Custom rules you can add, edit, switch on/off and delete, mixed into the rules deck
- Undo on the table screen, refresh safe host and phones, rules page reachable mid game
- Drawn cards are encrypted per phone (ECDH key exchange + AES-GCM), so only the drawer's phone can read its card even though every phone gets the same broadcast
- Host controls on the scoreboard to skip a stuck turn or remove a player, an End game button, and a reconnecting banner on phones when the table drops
- Sound effects made with Web Audio (no audio files) and a sound toggle
- The table scales up on big TVs so it reads from across the room, with a full screen button, and the TV and phones stay awake during a game
- Every phone action carries an id the phone resends until the table confirms it, and the table counts each id once, so taps during a reload or network blip are never lost or doubled
- Installable on a phone home screen (web app manifest)
- Optional magic link accounts that sync custom rules, hosting settings and saved games

## Running it

```bash
npm install
npm run dev
```

Open `http://localhost:5173` for the table. Phones on the same wifi can open the network address Vite prints.

Without Supabase keys, rooms run over `BroadcastChannel`, so you can test with one tab as the table and other tabs as phones on the same computer.

### Supabase (real phones and accounts)

Create a `.env.local`:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Rooms use Supabase Realtime broadcast and need no tables. The `vercel.json` rewrite sends every route to the app so links like `/play/482913` work once deployed. For accounts, paste `supabase/migrations/0001_accounts.sql` into the Supabase SQL editor and run it, then set the Site URL and redirect URLs under Authentication > URL Configuration. Set `VITE_ROOMS=local` to force tab rooms even with keys set.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | dev server |
| `npm test` | engine and room unit tests plus a 600 game bot playtest |
| `npm run e2e` | Playwright end to end tests: Master Master with a host and two phones (deal, private draw, penalty, undo), Bridge Command with five phones (secret roles, a vote, a private discard and enact), Count Up with three phones holding private hands through a level, a star vote and a mistake, and Secret Names with four phones (squads, the private key, clues, guesses, a flag and the trap). Run `npx playwright install chromium` once first |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | oxlint |
| `npm run build` | production build |

## How the code is laid out

```
src/
  games/registry.ts             every game in PartyBox
  games/master-master/
    cards.ts                    all card and rule wording
    engine.ts                   pure rules engine, (state, action) => state
    engine.test.ts              unit tests for every rule
    playtest.test.ts            bots play 600 full games and check the game never breaks
    module.ts                   plugs the engine into the platform: who can move, what stays private
    index.ts                    the game's bundle (engine, setup, phone screen, rules page)
    room.test.ts                who can act, what phones see, the card lock
    settings.ts                 custom rules and hosting defaults
    ui/                         phone, setup, rules, settings screens
  games/bridge-command/
    engine.ts                   pure rules engine with hide/reveal for roles, hands, votes, scans and peeks
    engine.test.ts              unit tests for every rule (roles, term limits, chaos, veto, powers, secrets)
    playtest.test.ts            bots play 600 full games across 5 to 10 players and check the invariants
    module.ts                   plugs the engine into the platform
    words.ts                    every role, card and power name and the goal wording
    theme.css                   the starship bridge look, scoped to the game
    index.ts                    the game's bundle
    ui/                         setup, phone screen and rules
  games/count-up/
    engine.ts                   pure rules engine: dealing, focus, plays, mistakes, star votes, rewards
    engine.test.ts              unit tests for every rule, races and hidden hands
    playtest.test.ts            bots play 600 full games and check no card ever shows up twice
    module.ts                   plugs the engine in, each hand goes only to its own phone
    index.ts                    the game's bundle
    theme.css                   the deep space look
    ui/                         focus, play, vote, mistake and end screens, setup, rules
  games/secret-names/
    engine.ts                   pure rules engine: the board, the secret key, clues, guesses, flags, the trap, hide/reveal
    engine.test.ts              unit tests for every rule, the word bank and that guessers never get the key
    playtest.test.ts            bots play 600 full games across 4 to 12 players and check the invariants
    module.ts                   plugs the engine into the platform, the key only goes to the two clue givers
    words.ts                    the 590 word bank and every squad and card name
    theme.css                   the field radio look
    index.ts                    the game's bundle
    ui/                         setup with squads, guesser board, clue giver key and clue box, game over, rules
  platform/                     shared by every game: rooms, host and phone pages, name form, rules drawer
    room.ts                     host and phone room hooks, per player secrets locked for each phone
    room.test.ts                secrets per player, the host's own view, moves checked by the game
  net/                          room channel, supabase client (loaded on demand), card encryption, auth, cloud sync
  lib/                          storage helpers and sound effects
  pages/                        PartyBox home, join and account pages
supabase/migrations/            tables and row level security for accounts
e2e/                            Playwright end to end tests, one per game
```

Adding a game means a new folder under `src/games/` and one entry in `registry.ts`. The folder exports a bundle: a pure engine (`create`, `reduce`, and `hide`/`reveal` for anything private), a setup screen, a phone screen and a rules page. The platform handles the room code, seats, syncing, locking each player's secrets for their own phone, host tools and the routes `/games/<id>/host`, `/games/<id>/rules` and `/play/<code>`.

## Tech

React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Supabase (Realtime, Auth, Postgres), Web Crypto, Web Audio, Vitest, Playwright.
