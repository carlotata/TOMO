-- Tomo sync schema for Supabase. Run this in the Supabase SQL editor.
--
-- SECURITY WARNING: Tomo has no sign-in yet. Rows are separated by a random
-- device id kept in the browser, but the policies below let anyone with the
-- publishable key read and write EVERY row in both tables. Keep only
-- non-private sync data here. Add Supabase Auth and replace the policies with
-- `user_id = auth.uid()` before storing private messages. See SECURITY.md.

create table if not exists public.tomo_messages (
  id uuid primary key,
  device_id text not null,
  thread_id text not null default 'main',
  role text not null,
  text text,
  paragraphs jsonb,
  plain jsonb,
  suggestions jsonb,
  source text,
  created_at timestamptz not null,
  synced boolean not null default true
);

create index if not exists tomo_messages_device_created
  on public.tomo_messages (device_id, created_at);

create table if not exists public.tomo_state (
  device_id text primary key,
  pantry jsonb not null default '[]'::jsonb,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.tomo_messages enable row level security;
alter table public.tomo_state enable row level security;

create table if not exists public.tomo_threads (
  id uuid primary key,
  device_id text not null,
  title text not null default 'New chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tomo_threads_device_updated
  on public.tomo_threads (device_id, updated_at);

alter table public.tomo_threads enable row level security;

drop policy if exists "tomo anon threads" on public.tomo_threads;
create policy "tomo anon threads" on public.tomo_threads
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "tomo anon messages" on public.tomo_messages;
create policy "tomo anon messages" on public.tomo_messages
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "tomo anon state" on public.tomo_state;
create policy "tomo anon state" on public.tomo_state
  for all to anon, authenticated using (true) with check (true);

-- Account and family sharing tables are defined in
-- supabase/migrations/20261218000000_create_tomo_auth_family.sql.
