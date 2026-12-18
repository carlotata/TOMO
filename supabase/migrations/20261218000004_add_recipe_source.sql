alter table public.tomo_recipes
  add column if not exists source text not null default 'own';

create index if not exists tomo_recipes_user_source
  on public.tomo_recipes (user_id, source);