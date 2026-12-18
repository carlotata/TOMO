-- Add account ownership to chat backup tables. Guest rows keep user_id null.

alter table public.tomo_messages
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.tomo_threads
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists tomo_messages_user_created
  on public.tomo_messages (user_id, created_at);

create index if not exists tomo_threads_user_updated
  on public.tomo_threads (user_id, updated_at);

-- Replace public policies with guest/account split.
drop policy if exists "tomo anon messages" on public.tomo_messages;
drop policy if exists "tomo anon threads" on public.tomo_threads;

create policy "tomo messages guest" on public.tomo_messages
  for all to anon
  using (user_id is null)
  with check (user_id is null);

create policy "tomo messages account" on public.tomo_messages
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "tomo threads guest" on public.tomo_threads
  for all to anon
  using (user_id is null)
  with check (user_id is null);

create policy "tomo threads account" on public.tomo_threads
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());