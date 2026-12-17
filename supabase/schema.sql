-- Tomo sync schema for Supabase. Run this in the Supabase SQL editor.
--
-- Note: Tomo has no sign-in yet. Rows are separated by a random device id
-- kept in the browser, and the policies below allow the public anon key to
-- read and write them. Do not store anything private here until you add
-- Supabase Auth and replace the policies with `user_id = auth.uid()`.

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

drop policy if exists "tomo anon messages" on public.tomo_messages;
create policy "tomo anon messages" on public.tomo_messages
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "tomo anon state" on public.tomo_state;
create policy "tomo anon state" on public.tomo_state
  for all to anon, authenticated using (true) with check (true);
