-- One row per player: their best endless run.
create table public.scores (
  player    uuid primary key,                -- a random id made by the player's browser; never sent to anyone else
  name      text not null check (char_length(name) between 2 and 14),
  score     integer not null check (score > 0),
  wave      integer not null,
  chain     integer not null,
  perfects  integer not null,
  played_at timestamptz not null default now()
);
create index scores_by_score on public.scores (score desc, played_at);  -- so the top 20 never has to sort every row

-- Nobody may touch the table from a browser. Only our server function, which checks every run first, has access.
alter table public.scores enable row level security;
revoke all on public.scores from anon, authenticated;
grant select, insert, update on public.scores to service_role;

-- Save a run, but only when it beats the player's best. Returns their best and their place on the board.
create function public.submit_score(p_player uuid, p_name text, p_score integer, p_wave integer, p_chain integer, p_perfects integer)
returns table (best integer, rank bigint)
language plpgsql set search_path = ''
as $$
begin
  insert into public.scores as s (player, name, score, wave, chain, perfects)
  values (p_player, p_name, p_score, p_wave, p_chain, p_perfects)
  on conflict (player) do update
    set name = excluded.name, score = excluded.score, wave = excluded.wave, chain = excluded.chain, perfects = excluded.perfects, played_at = now()
    where excluded.score > s.score;
  return query
    select s.score, (select count(*) + 1 from public.scores o where o.score > s.score)
    from public.scores s where s.player = p_player;
end $$;
revoke execute on function public.submit_score from public, anon, authenticated;
grant execute on function public.submit_score to service_role;
