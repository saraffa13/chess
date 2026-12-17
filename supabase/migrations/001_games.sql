begin;
create table public.games (
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id uuid not null,
 pgn text not null check(length(pgn) <= 200000),
 depth integer not null,
 scores jsonb not null,
 created_at timestamptz default now(),
 primary key(owner,id)
);
alter table public.games enable row level security;
revoke all on public.games from anon, authenticated;
grant select, insert, update, delete on public.games to authenticated;
create policy "Own games only" on public.games for all to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
notify pgrst, 'reload schema';
commit;
