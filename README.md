# PartyBox

Party card games for playing in person when you don't have the box. A TV or laptop is the table, and everyone plays from their own phone.

The first game is **Master Master**: draw a card on your turn (only you see it), grab Master powers you keep all game, follow the two Master Rules on the table, and own up when you mess up by drawing a penalty. Hit the penalty limit and you're out. The last two players standing win.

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
| `npm run e2e` | Playwright end to end test: a table and three phones join, deal, draw privately, take a penalty and undo (run `npx playwright install chromium` once first) |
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
  platform/                     shared by every game: rooms, host and phone pages, name form, rules drawer
    room.ts                     host and phone room hooks, per player secrets locked for each phone
    room.test.ts                secrets per player, the host's own view, moves checked by the game
  net/                          room channel, supabase client (loaded on demand), card encryption, auth, cloud sync
  lib/                          storage helpers and sound effects
  pages/                        PartyBox home, join and account pages
supabase/migrations/            tables and row level security for accounts
e2e/                            Playwright end to end test
```

Adding a game means a new folder under `src/games/` and one entry in `registry.ts`. The folder exports a bundle: a pure engine (`create`, `reduce`, and `hide`/`reveal` for anything private), a setup screen, a phone screen and a rules page. The platform handles the room code, seats, syncing, locking each player's secrets for their own phone, host tools and the routes `/games/<id>/host`, `/games/<id>/rules` and `/play/<code>`.

## Tech

React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Supabase (Realtime, Auth, Postgres), Web Crypto, Web Audio, Vitest, Playwright.
