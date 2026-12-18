-- Recipes created or saved by signed-in users. Guest recipes stay local.

create table if not exists public.tomo_recipes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  time integer not null default 15,
  serves integer not null default 2,
  level text not null default 'Easy',
  category text not null default 'Quick bite',
  ingredients text[] not null default '{}',
  steps text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tomo_recipes_user_updated
  on public.tomo_recipes (user_id, updated_at desc);

alter table public.tomo_recipes enable row level security;

create policy "tomo recipes owner select" on public.tomo_recipes
  for select to authenticated
  using (user_id = auth.uid());

create policy "tomo recipes owner insert" on public.tomo_recipes
  for insert to authenticated
  with check (user_id = auth.uid());

create policy "tomo recipes owner update" on public.tomo_recipes
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "tomo recipes owner delete" on public.tomo_recipes
  for delete to authenticated
  using (user_id = auth.uid());