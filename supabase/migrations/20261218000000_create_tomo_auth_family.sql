-- Tomo account and family sharing tables.
-- Uses Supabase Auth (Google provider). Run after enabling Google in Supabase.

create table if not exists public.tomo_families (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My family',
  invite_code text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.tomo_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  family_id uuid references public.tomo_families(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tomo_family_members (
  family_id uuid not null references public.tomo_families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

create table if not exists public.tomo_family_state (
  family_id uuid primary key references public.tomo_families(id) on delete cascade,
  pantry jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create table if not exists public.tomo_family_messages (
  id uuid primary key,
  family_id uuid not null references public.tomo_families(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  display_name text,
  role text not null default 'user',
  text text,
  created_at timestamptz not null default now()
);

create index if not exists tomo_family_messages_family_created
  on public.tomo_family_messages (family_id, created_at);

alter table public.tomo_families enable row level security;
alter table public.tomo_profiles enable row level security;
alter table public.tomo_family_members enable row level security;
alter table public.tomo_family_state enable row level security;
alter table public.tomo_family_messages enable row level security;

-- Profiles: users manage their own profile.
drop policy if exists "tomo profiles self" on public.tomo_profiles;
create policy "tomo profiles self" on public.tomo_profiles
  for all to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Families: members can read; creators can insert.
drop policy if exists "tomo families read" on public.tomo_families;
create policy "tomo families read" on public.tomo_families
  for select to authenticated
  using (
    exists (
      select 1 from public.tomo_family_members m
      where m.family_id = id and m.user_id = auth.uid()
    )
  );

drop policy if exists "tomo families insert" on public.tomo_families;
create policy "tomo families insert" on public.tomo_families
  for insert to authenticated
  with check (created_by = auth.uid());

-- Family members: users can read their families and join as themselves.
drop policy if exists "tomo family members read" on public.tomo_family_members;
create policy "tomo family members read" on public.tomo_family_members
  for select to authenticated
  using (
    user_id = auth.uid()
    or family_id in (
      select family_id from public.tomo_family_members where user_id = auth.uid()
    )
  );

drop policy if exists "tomo family members join" on public.tomo_family_members;
create policy "tomo family members join" on public.tomo_family_members
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "tomo family members leave" on public.tomo_family_members;
create policy "tomo family members leave" on public.tomo_family_members
  for delete to authenticated
  using (user_id = auth.uid());

-- Shared pantry state.
drop policy if exists "tomo family state read" on public.tomo_family_state;
create policy "tomo family state read" on public.tomo_family_state
  for select to authenticated
  using (
    family_id in (
      select family_id from public.tomo_family_members where user_id = auth.uid()
    )
  );

drop policy if exists "tomo family state write" on public.tomo_family_state;
create policy "tomo family state write" on public.tomo_family_state
  for all to authenticated
  using (
    family_id in (
      select family_id from public.tomo_family_members where user_id = auth.uid()
    )
  )
  with check (
    family_id in (
      select family_id from public.tomo_family_members where user_id = auth.uid()
    )
  );

-- Family chat.
drop policy if exists "tomo family messages read" on public.tomo_family_messages;
create policy "tomo family messages read" on public.tomo_family_messages
  for select to authenticated
  using (
    family_id in (
      select family_id from public.tomo_family_members where user_id = auth.uid()
    )
  );

drop policy if exists "tomo family messages insert" on public.tomo_family_messages;
create policy "tomo family messages insert" on public.tomo_family_messages
  for insert to authenticated
  with check (
    family_id in (
      select family_id from public.tomo_family_members where user_id = auth.uid()
    )
    and user_id = auth.uid()
  );