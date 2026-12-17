# Supabase

Hosted project: **TOMO** (`zztqyfpqgcquzeiwbyde`), Northeast Asia (Seoul).
The project is linked with the Supabase CLI.

- `config.jsonc` is the local CLI config (Supabase CLI 3.7 uses JSONC, not
  `config.toml`). Do not commit local CLI state such as `.temp/` or any file
  with secrets, like `functions/.env`.
- `migrations/20261217204909_create_tomo_backup_tables.sql` created
  `tomo_messages` and `tomo_state` on the hosted project. `schema.sql` keeps
  the same SQL for reference.
- `migrations/20261217205047_create_todos_check.sql` created a temporary
  `todos` table for the connection check. The check passed and
  `migrations/20261217205706_drop_todos_check.sql` removed it after the user
  chose to drop it.
- Rerun checks with `npx supabase db push --dry-run --remote` before any new
  hosted push, and wait for the user's OK.
- Security: the current SQL policies are public. Read `../SECURITY.md` before
  storing private data. Hosted changes need the user's OK first.
- Run `supabase --help` to see CLI commands, or read the
  [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.
