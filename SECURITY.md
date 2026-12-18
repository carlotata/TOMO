# Security

This file lists the current security controls, known risks and next steps for
Tomo. Update it whenever the API, environment variables, Supabase policies or
deployment config change.

## Secret handling

- Never commit `.env`, `.env.local` or any real key. `.env.local` is ignored by
  git and must stay local.
- Only values with the `VITE_` prefix reach the browser. The Supabase URL and
  publishable key are public by design. Never put a secret key or database
  password in a `VITE_*` variable.
- `GEMINI_API_KEY` is server-only. It is read by `api/chat.js` on the server
  and by the Vite dev proxy on the developer machine. In production, set it in
  Vercel Project Settings, not in the repo.
- Do not ask for secrets in chat and do not print secret values in logs or
  replies. If an agent is asked to save a local key, it may edit `.env.local`
  without echoing the value. Other people or agents with file access can read
  `.env.local`, so trust only tools you allow on your computer.
- **Rotate the current Gemini key.** It was pasted into chat and must be
  treated as exposed. Make a new key in Google AI Studio, update `.env.local`
  and the Vercel environment variable, then delete the old key.
- Enable GitHub secret scanning and push protection for the repository.
- The repository was scanned before the security update: no Gemini key,
  Supabase secret key, service role key or database password was found in
  tracked files or git history. `.env.example` has empty secret fields. The
  production bundle was checked and does not contain the Gemini key or a
  Supabase secret key.

## Current controls

- **Server-only AI key:** the browser calls `/api/chat`; it never receives the
  Gemini key. The serverless function returns generic errors and does not echo
  upstream details or keys.
- **Rate limiting:** `api/chat.js` allows 15 POST requests per IP per 60-second
  window and 200 per IP per day, and answers `429` with `Retry-After` after that.
  The limiter is in memory, per warm serverless instance.
- **Request limits:** JSON `POST` only (`415` otherwise), same-origin browser
  requests only (`403` for a different `Origin`), body capped at 16 KB (`413`),
  system text capped at 6,000 characters, user text capped at 5,000 characters,
  and output capped at 260 tokens.
- **Upstream timeout:** Gemini calls abort after 30 seconds. The stream stops
  if the client disconnects.
- **No CORS headers:** the API does not allow other browser origins to read
  responses.
- **Deployment headers:** `vercel.json` sends `X-Content-Type-Options`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`,
  `Strict-Transport-Security` and a narrow CSP (`frame-ancestors 'none';
  base-uri 'self'; object-src 'none'`).
- **SQL safety:** the app uses the Supabase JS query builder, which sends
  parameterised queries. There is no string-built SQL in the app. SQL in
  `supabase/schema.sql` is fixed text.
- **XSS:** chat text and recipe text render as React text nodes. There is no
  `dangerouslySetInnerHTML` or `innerHTML` use in app code. Model output is
  split into plain text paragraphs and stripped of markdown symbols.
- **Dependencies:** `npm audit --omit=dev` reported 0 vulnerabilities at the
  last check.

## Known risks and follow-ups

1. **In-memory rate limit is not global.** Serverless instances do not share
   memory and cold starts reset the map. It stops simple bursts from one IP on
   one instance, but not a distributed DDoS or a botnet. Use Vercel Firewall /
   platform rate limits or a shared store (for example Upstash Redis) for
   production-grade limits. Consider per-IP daily caps and alerts on Gemini
   spend.
2. **Supabase RLS policies are public for backup tables.** The applied
   migrations allow `anon` and `authenticated` to read and write every row in
   `tomo_messages`, `tomo_state` and `tomo_threads`. A publishable key is visible
   to anyone. Until Supabase Auth and `user_id = auth.uid()` policies exist,
   do not store private data in these tables. Device ids separate rows but are
   not a security boundary.
3. **Family tables use membership RLS.** `tomo_profiles`, `tomo_families`,
   `tomo_family_members`, `tomo_family_state` and `tomo_family_messages` are
   readable and writable only by authenticated family members. Google OAuth
   must be enabled in Supabase before sign-in works.
3. **The chat API has no user sign-in.** Anyone who can call `/api/chat`
   (outside a browser or with an allowed `Origin`) can spend Gemini quota,
   subject to the limiter. Add Supabase Auth JWT checks on the server if the
   app becomes public at scale.
4. **No full CSP yet.** The narrow CSP blocks framing and object/base injection
   only. The optional WebLLM model loads weights from external hosts, so a full
   `script-src` / `connect-src` policy needs an explicit allowlist and a test
   of the on-device model first.
5. **Local data is not encrypted.** Chat history and the pantry live in browser
   storage (IndexedDB / localStorage). Anyone with access to the browser
   profile can read them. Do not store secrets in chat.
6. **Abuse monitoring is missing.** Add logging of `429` counts and upstream
   failures, and alert on unusual Gemini usage.
7. **Secrets in `.env.local`.** A saved key is readable by any process or agent
   running as your user. Keep the file out of backups/sync folders you do not
   trust, and rotate keys if a machine or agent is compromised.

## Reporting

Do not open a public issue with exploit details. Contact the project owner
privately and include the affected file or endpoint, steps to reproduce and
the impact.
