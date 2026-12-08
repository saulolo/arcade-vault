-- SPEC 05: leaderboard real. Tablas games (catálogo mínimo) y scores (una fila por partida).

create table public.games (
  id         text primary key,                 -- slug de lib/games.ts ("meteoro")
  title      text not null,
  created_at timestamptz not null default now()
);

create table public.scores (
  id         bigint generated always as identity primary key,
  game_id    text not null references public.games(id),
  name       text not null check (char_length(btrim(name)) between 1 and 16),
  score      integer not null check (score >= 0 and score <= 10000000),
  created_at timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc);
create index scores_score_idx on public.scores (score desc);

-- RLS: lectura pública de ambas; inserción pública solo en scores; sin update/delete
alter table public.games  enable row level security;
alter table public.scores enable row level security;

create policy "games_select_public" on public.games
  for select to anon, authenticated using (true);

create policy "scores_select_public" on public.scores
  for select to anon, authenticated using (true);

create policy "scores_insert_public" on public.scores
  for insert to anon, authenticated with check (true);  -- los checks de columna validan

-- Semilla: los 9 ids de GAMES (lib/games.ts) con su title
insert into public.games (id, title) values
  ('meteoro', 'METEORO'),
  ('bloque-buster', 'BLOQUE BUSTER'),
  ('caida', 'CAÍDA'),
  ('serpentina', 'SERPENTINA'),
  ('gloton', 'GLOTÓN'),
  ('invasores', 'INVASORES'),
  ('rocas', 'ROCAS'),
  ('ranaria', 'RANARIA'),
  ('duelo-pixel', 'DUELO PIXEL');
