-- Plan My Trip — shared-trips backend
-- Run this once in your Supabase project: SQL Editor → New query → paste → Run.

-- Each trip is one row; the whole Trip object lives in `data` (jsonb).
create table if not exists public.trips (
  id            text primary key,
  owner         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collaborators text[] not null default '{}',   -- emails allowed to edit
  data          jsonb not null,
  updated_at    timestamptz not null default now()
);

alter table public.trips enable row level security;

-- Visible/editable to the owner, or to anyone whose login email is a collaborator.
drop policy if exists "read own or shared" on public.trips;
create policy "read own or shared" on public.trips
  for select using (
    owner = auth.uid()
    or (auth.jwt() ->> 'email') = any (collaborators)
  );

drop policy if exists "insert own" on public.trips;
create policy "insert own" on public.trips
  for insert with check (owner = auth.uid());

drop policy if exists "update own or shared" on public.trips;
create policy "update own or shared" on public.trips
  for update using (
    owner = auth.uid()
    or (auth.jwt() ->> 'email') = any (collaborators)
  );

drop policy if exists "delete own" on public.trips;
create policy "delete own" on public.trips
  for delete using (owner = auth.uid());

-- Push row changes to connected clients in real time.
alter publication supabase_realtime add table public.trips;
