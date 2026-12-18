-- Tomo chat threads backup table (optional, for the single local chat).
-- Applied with the same public policies as the other backup tables.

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
