# Supabase

Hosted project: **TOMO** (`zztqyfpqgcquzeiwbyde`), Northeast Asia (Seoul).
The project is linked with the Supabase CLI.

- `config.jsonc` is the local CLI config (Supabase CLI 3.7 uses JSONC, not
  `config.toml`). Do not commit local CLI state such as `.temp/` or any file
  with secrets, like `functions/.env`.
- `schema.sql` is the source for the optional backup tables
  `tomo_messages` and `tomo_state`. It has not been applied to the hosted
  project yet.
- The hosted `public` schema had no tables at the last read-only check.
- Security: the current SQL policies are public. Read `../SECURITY.md` before
  storing private data. Hosted changes need the user's OK first.
- Run `supabase --help` to see CLI commands, or read the
  [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.
