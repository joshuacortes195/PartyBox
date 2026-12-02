-- partybox accounts: custom rules, hosting presets and saved games
-- paste this whole file into supabase > sql editor > run

-- custom rules a player made, per game
create table if not exists public.custom_rules (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_id text not null,
  title text not null check (char_length(title) <= 40),
  body text not null check (char_length(body) between 1 and 120),
  is_on boolean not null default true,
  from_game boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id, id)
);

-- how a player likes to host each game (mode, limit, deal)
create table if not exists public.presets (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_id text not null,
  settings jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

-- games a host can come back to, keyed by room code
create table if not exists public.saved_games (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_id text not null,
  code text not null check (code ~ '^[0-9]{6}$'),
  state jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, code)
);

-- nobody can see or touch anyone else's rows
alter table public.custom_rules enable row level security;
alter table public.presets enable row level security;
alter table public.saved_games enable row level security;

drop policy if exists "own custom rules" on public.custom_rules;
create policy "own custom rules" on public.custom_rules
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own presets" on public.presets;
create policy "own presets" on public.presets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own saved games" on public.saved_games;
create policy "own saved games" on public.saved_games
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- saved games can get big, cap a row at about 200kb so one account can't fill the database
alter table public.saved_games drop constraint if exists saved_games_state_size;
alter table public.saved_games add constraint saved_games_state_size check (pg_column_size(state) < 200000);
