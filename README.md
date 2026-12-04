# PartyBox

Party games for playing in person when you don't have the box. One phone hosts and plays too, everyone else joins on their own phone with a 6 digit code, and anything secret only ever shows on the phone it belongs to.

Six games so far, each with its own look and rules page:

| Game | Players | What it is |
|---|---|---|
| Master Master | 3 to 10 | Draw cards, keep Master powers, follow the rules, take penalties |
| Bridge Command | 5 to 10 | Hidden roles on a starship: vote in a command team, find the Traitor |
| Secret Names | 4 to 12 | Two squads, 25 words, one word clues from a Clue giver who sees the key |
| Frequency | 2 to 12 | One player sees a target on a dial and gives a clue, the rest turn the needle |
| Camouflage | 3 to 8 | Everyone knows the secret word except the Hider, then you vote |
| Count Up | 2 to 4 | Play every card in order as a team, no talking, just timing |

## Master Master

**Master Master**: draw a card on your turn (only you see it), grab Master powers you keep all game, follow the two Master Rules on the table, and own up when you mess up by drawing a penalty. Hit the penalty limit and you're out. The last two players standing win.

## Bridge Command

A hidden role game for 5 to 10 players. Everyone is aboard a starship. Most players are Loyal Crew, a few are secret Mutineers, and one of them is the Traitor who leads them. The Crew win by enacting 5 Crew directives or ejecting the Traitor. The Mutineers win with 6 Mutiny directives, or by getting the Traitor elected First Officer once 3 Mutiny directives are in.

How a round works:

1. The Captain (rotates clockwise, first one is random) nominates a First Officer. Players blocked by term limits show greyed out with the reason.
2. Everyone still aboard votes Yes or No. Votes stay hidden until the last one is in, then every phone shows who voted what. A tie fails. Three failed votes in a row enact the top directive with no power.
3. If it passes, the Captain privately sees 3 directives and scraps 1, the First Officer privately sees the other 2, scraps 1 and enacts 1. After 5 Mutiny directives the First Officer can ask the Captain to veto both.
4. Some Mutiny directives give the Captain a power, depending on the player count: Scan loyalty, Peek at the next 3 directives, Pick the next Captain, or Eject a player.

Roles, hands, discards, the draw order, scan results and peeks only ever go to the phone that should see them, and every role is shown to everyone when the game ends.

If a phone goes away for good, the host can use Remove a player who left in the menu. That player is out like an ejected one with their role still secret, and the game stops waiting on them. If they held the cards, the round's directives are scrapped and the next player is Captain. If it was the Traitor, or fewer than 3 are left aboard, the game ends with no winner and every role is shown.

## Camouflage

A word bluffing game for 3 to 8 players. Every round has a topic card with 16 words and one secret word. Everyone gets the secret word on their phone except the Hider, who only gets the topic.

How a round works:

1. Everyone holds the Hold to peek button to see their card (it covers again on let go) and taps Got it, which only unlocks once they have held their card open that round. The round waits for everyone.
2. Every phone shows the same 4 by 4 topic grid. Going clockwise from the first player, each player says one word out loud and taps Said it. The host can move the turn along from the menu, with a confirm. With 7 or 8 players the grid hides once the clues are done.
3. Everyone votes for one other player. Votes stay hidden until the last one is in. Most votes is accused, and a tie is broken by the first player, only among the tied players.
4. Wrong player accused: the Hider gets away and scores 2. Hider accused: they get 1 guess at the word on the grid (2 with 3 players). Right is 1 point for the Hider, wrong is 2 points for everyone else.
5. The word and the Hider are shown to everyone. The Hider goes first next round. First to 5 points wins, or the host picks Free play.

If a phone dies for good, the host can take that player out from the menu with Remove a player who left. If they were the Hider, the round is called off with no points. Their score stays on the board marked left, and with fewer than 3 players left the game ends and the top score among the rest wins.

The secret word and who the Hider is never go into the public copy of the game until they're revealed. There are 34 topic cards and none repeats until all have been played.

## Count Up

**Count Up** is a silent team game for 2 to 4 players. Everyone holds numbered cards from a deck of 1 to 100, and together you have to play them all onto one pile, lowest first, with no talking or signals. Only timing.

- Level 1 deals everyone 1 card, level 2 deals 2, and so on. 2 players play 12 levels, 3 players 10, 4 players 8.
- Before each level, and after every mistake, everyone taps **I'm focused**. Play stays locked until all have.
- There are no turns. You can only play your lowest card, and only your own phone shows your hand.
- Play a card while someone still holds a lower one and it's a mistake. Everyone sees who played what and which lower cards were still out and who held them, then the same level is dealt again with fresh cards and everyone refocuses. Levels already cleared are never lost and there's no way to lose.
- The top of every screen shows the level, the tries on this level and the team's total mistakes. Clear the last level and you all win, and the end screen shows how many mistakes it took.
- If a phone dies for good, the host can use **Remove a player who left** in Host tools (not themselves). That player is out, every phone shows which of their cards were thrown out, and play carries on at the same level: they no longer hold up I'm focused or count for mistakes, and level N still deals N cards to each player still in. The number of levels to win stays what it was at the start. If only one player is left, the game ends with no win on a Not enough players to keep going screen.
- The host's phone applies moves in the order they arrive. A play says which card the phone meant, so two taps landing at once never play a card twice or play a card from a hand that was already re-dealt. The host's own plays wait about 150 ms before they apply, roughly what a phone's play takes to arrive, so the host gets no head start in a near tie.

## Frequency

A clue game for 2 to 12 players on a tuner dial. Every card is a spectrum with two ends (Quiet to Loud, Cheap to Expensive, 127 of them). A hidden target sits somewhere on the half circle dial, with five 7 degree wedges around it worth 2, 3, 4, 3, 2.

How a turn works:

1. The Tuner opens the cover on their own phone, sees the target and gives one clue (typed, or said out loud and tapped Done). No numbers, no words from the card.
2. The rest of the Tuner's team drags one shared red needle, live on every phone, and anyone of them locks it in. The Tuner can't touch it.
3. Teams game: the other team calls whether the target is left or right of the needle. A right call is +1, unless the needle hit the 4.
4. The cover slides open on every phone and the points go up.

- **Two teams** (4+ players, 2+ per team, host assigns or shuffles): Team 2 starts at 1, first to the goal wins (host sets 5 to 20, 10 by default). A team that hits the 4 and is still behind goes again right away. A tie at or past the goal keeps going until a turn ends with the scores apart.
- **All together** (2+ players): a deck of 7 cards, everyone takes a turn as Tuner, a bullseye scores 3 and adds a card. The total gets a rating at the end.
- The target only ever goes to the Tuner's phone until the reveal, and the deck order and shuffle seed never leave the host.
- The host can remove a player whose phone died. A Tuner leaving mid turn drops the card unscored (its target never shows) and their team goes again, a team left with 1 player loses, and co-op with 1 player left ends with the total so far.

## Secret Names

A word game for 4 to 12 players in two squads, Orange and Teal. The host puts everyone on a squad (tap a name to move them, or Shuffle teams) and picks each squad's Clue giver, or leaves it on Random. Everyone else is a Guesser.

The board is 25 words drawn from a bank of 590 everyday nouns. A secret key gives the starting squad 9 words, the other squad 8, plus 7 Bystanders and 1 Trap. Only the two Clue givers get the key, behind a cover that says to turn the phone away from the guessers first.

How a turn works:

1. The Clue giver types one word and a number from 0 to 9. A word that is still face down on the board is refused, ignoring case and spaces. The clue shows on every phone.
2. The squad gets the number plus one guesses, or no limit for 0. A Guesser taps a word, then confirms it.
3. Their own word turns over and they can keep going. A Bystander or the other squad's word ends the turn. The Trap loses the game on the spot. After one guess they can end the turn early.
4. If a clue broke the rules, the other squad's Clue giver taps Flag the clue. The turn ends and they turn over one of their own words for free.

The first squad with all its words turned over wins, even if the other squad found the last one. When it ends every phone shows the whole key with the Trap ringed, and Play again deals a new board with the other squad starting.

If a phone goes away for good, the host can use Remove a player who left in the menu. A Guesser just leaves their squad. A Clue giver is replaced by the next player on that squad, who gets the key, and the turn carries on. If a squad is left with nobody to guess, the other squad wins.

## How a game runs

1. The host opens PartyBox on their phone, picks a game and taps **Host game**, then types their name. It shows a 6 digit room code.
2. Everyone else opens `/play` on their phone, types the code and their name.
3. The host picks the game's settings and starts. Anyone who joins mid game gets a seat when the host goes back to setup.
4. Every phone shows the table, and anything private (your card, your role, the key, the target, your hand) only on your own phone, behind a cover you tap or hold to see.
5. **Rules** opens the game's rules over the game without losing your place.

## Features

- Every phone shows the whole table for each game, with the host's tools in a menu on the host's phone
- Phone controller with a private card view, penalty confirm, Lucky Day and Bonus pickers, blank rule writing and a scrolling list of your Masters
- Master Master calls hand the loser a personal rule, and blank rules get written by the caller
- Every standard Master Rule has its own small animated picture
- Custom rules you can add, edit, switch on/off and delete, mixed into the rules deck
- Undo for Master Master, refresh safe host and phones, rules page reachable mid game in every game
- Every player's secrets (drawn card, role, key, target, hand) are encrypted per phone (ECDH key exchange + AES-GCM), so only that phone can read them even though every phone gets the same broadcast
- A tap shield in the turn based games ignores taps for a moment after a move, so a double tap can't hit the next screen's button
- Host tools to skip a stuck turn (and remove a player in Master Master and Bridge Command), an End game button, and a reconnecting banner on phones when the host drops
- Sound effects made with Web Audio (no audio files) and a sound toggle
- Phones stay awake during a game
- Every phone action carries an id the phone resends until the table confirms it, and the table counts each id once, so taps during a reload or network blip are never lost or doubled
- Installable on a phone home screen (web app manifest)
- Optional magic link accounts that sync custom rules, hosting settings and saved games

## Running it

```bash
npm install
npm run dev
```

Open `http://localhost:5173` and host a game. Phones on the same wifi can open the network address Vite prints.

Without Supabase keys, rooms run over `BroadcastChannel`, so you can test with one tab as the host and other tabs as phones on the same computer.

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
| `npm run e2e` | Playwright end to end tests: Master Master with a host and two phones (deal, private draw, penalty, undo), Bridge Command with five phones (secret roles, a vote, a private discard and enact, play again, removing a player who left), Count Up with three phones holding private hands through a level, then a mistake that deals the same level again and the host removing players who left, Frequency with two teams of two (private target, dragged needle, left or right call, reveal, removing a player who left), Secret Names with four phones (squads, the private key, clues, guesses, a flag and the trap), and Camouflage with three phones (hold to peek, clues in order, hidden votes, the final guess, removing a player who left). Run `npx playwright install chromium` once first |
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
    engine.test.ts              unit tests for every rule (roles, term limits, chaos, veto, powers, secrets, players who leave)
    playtest.test.ts            bots play 600 full games across 5 to 10 players, some with players leaving, and check the invariants
    module.ts                   plugs the engine into the platform
    words.ts                    every role, card and power name and the goal wording
    news.ts                     which news pops up on each phone and how it reads
    theme.css                   the starship bridge look, scoped to the game
    index.ts                    the game's bundle
    ui/                         setup, phone screen and rules
  games/camouflage/
    engine.ts                   pure rules engine with hide/reveal for the secret word, the Hider and votes
    engine.test.ts              unit tests for every rule (dealing, secrets, clue order, grid hiding, ties, scoring, winning)
    playtest.test.ts            bots play 600 full games across 3 to 8 players and check the invariants
    topics.ts                   all 34 topic cards, 16 words each
    module.ts                   plugs the engine into the platform
    theme.css                   the greenhouse sticker look, scoped to the game
    index.ts                    the game's bundle
    ui/                         setup, phone screen, shared parts and rules
  games/count-up/
    engine.ts                   pure rules engine: dealing, focus, plays, mistakes that re-deal the level, tries and mistake counts
    engine.test.ts              unit tests for every rule, races and hidden hands
    playtest.test.ts            bots play 600 full games and check every one ends in a win with no card twice
    module.ts                   plugs the engine in, each hand goes only to its own phone
    index.ts                    the game's bundle
    theme.css                   the deep space look
    ui/                         focus, play, mistake and win screens, setup, rules
  games/frequency/
    cards.ts                    every spectrum card, left end and right end
    engine.ts                   pure rules engine: scoring wedges, left or right bonus, catch up, sudden death, co-op deck, hide/reveal for the target
    engine.test.ts              unit tests for every rule, every wedge boundary and the secret target
    playtest.test.ts            bots play 600 full games across both modes and 2 to 12 players
    module.ts                   plugs the engine in, the target goes only to the tuner's phone
    index.ts                    the game's bundle
    theme.css                   the hi-fi tuner look
    ui/                         the dial with its sliding cover and draggable needle, setup, turn screens, reveal, end, rules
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
