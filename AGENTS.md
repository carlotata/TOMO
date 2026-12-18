# AGENTS.md

Read this file before you change anything in Tomo. It is the operating guide
for AI coding agents. Also read `PRODUCT.md`, `DESIGN.md` and
`docs/ARCHITECTURE.md` when your change touches product, visual design or
runtime behaviour.

## Project identity

- Product name: **Tomo**. Tagline: "Cook from what you have".
- Mascot and chat helper: **Nib**, a tomato-red pixel kitchen sprite.
- App: React 19 + Vite 6 + Tailwind CSS 4 (`@tailwindcss/vite`). Plain
  JavaScript/JSX, no TypeScript. ES modules.
- No backend of our own except one Vercel serverless function: `api/chat.js`.
- Project folder: `3. Cook from what you have` (inside the user's workspace).
- Git remote: `https://github.com/carlotata/TOMO.git`, branch `main`.

## Commands

Run from the project folder.

```bash
npm install
npm run dev       # Vite dev server on 127.0.0.1:5173, /api/chat proxy included
npm run build     # production build; also generates dist/sw.js
npm run preview   # preview build on 127.0.0.1:4173
node scripts/make-icons.mjs  # regenerate PWA PNG icons and transparent public/nib.png
```

There is no test suite or linter. For code changes, run `npm run build` and
fix the cause of any failure. Do not add a test framework unless asked.

## Non-negotiable rules

1. **Keep recipe and ingredient data intact.** `src/data/recipes.js` has 40
   recipes. `src/lib/ingredients.js` has 46 ingredients in 8 groups. Every
   recipe ingredient id must exist in the ingredient map. Do not edit this
   data unless the user asks for it.
2. **Design tokens are locked.** Colours and type tokens live in
   `src/index.css` `@theme` and in `DESIGN.md`. Do not add new hues. Use
   existing tokens and Tailwind utilities. Follow the "Pantry Label Index"
   style: flat tomato masthead, white ground, ink rules, squared controls,
   no pill shapes, no emoji icons (use `src/lib/icons.jsx`).
3. **Offline first.** The core loop (pantry, recipes, matching, plain Ask Nib
   answers) must work with no network. Local storage is always the first copy.
   The pantry is saved in `localStorage`; chat and settings are saved in
   IndexedDB through Dexie (`src/lib/db.js`).
4. **The plain answer is the source of truth.** `askNib()` in `src/lib/rag.js`
   always computes recipe cards and the plain answer. Gemini and the on-device
   model only reword a grounded prompt (`src/lib/ai.js`). Any AI error must
   fall back to the plain answer. Do not let a model invent recipes or
   ingredients.
5. **Secrets stay out of the repo and the browser.** Never commit `.env`,
   `.env.local` or any real key. Do not print or paste secret values in logs or
   replies. The user may ask an agent to write a local key to `.env.local`;
   that is acceptable for the ignored local file, but write it without echoing
   it. Production secrets belong in Vercel env or another host secret store,
   not in the repo. Only `VITE_*` values reach the browser, and those must be
   safe public values such as the Supabase URL and publishable key.
   `GEMINI_API_KEY` belongs on the server (Vercel env or local `.env.local`
   used by the Vite proxy).
6. **Hosted Supabase changes need permission.** Before anything changes in the
   hosted Supabase project, explain in plain words what will change and wait
   for the user's OK. This includes `db pull --remote`, `db push --remote`,
   config pushes, function deploys and SQL table/row changes. Preview with
   `--dry-run` first where supported.
7. **Do not ask for secrets in chat.** If a secret is needed, point the user
   to the Supabase dashboard links or ask them to add it to `.env.local` or
   Vercel themselves.
8. **Accessibility and motion.** Keep keyboard controls, visible focus,
   `aria-label`s on icon-only buttons, dialogs with `role="dialog"` and
   `aria-modal`, Escape to close, and reduced-motion support.
9. **Do not touch local tool state.** `.impeccable/questions/` is ignored local
   state. `node_modules/`, `dist/`, `.env*` (except `.env.example`) and
   `supabase/.temp/` stay ignored.
10. **Keep the docs in sync on every change.** When code, environment
    variables, routes, API limits, SQL schema or deploy config change, update
    the affected `.md` files in the same commit: `README.md`,
    `docs/ARCHITECTURE.md`, `SECURITY.md`, `PRODUCT.md`, `DESIGN.md` and this
    file. Do not let the docs describe an old state.

## App behaviour to preserve

- Routes: `/` and `/app` render `src/App.jsx` (the workspace); `/landing`
  renders `src/Landing.jsx`. The switch is in `src/main.jsx`. `vercel.json`
  rewrites `/app`, `/app/*` and `/landing` to `/index.html`.
- Matching (`src/lib/match.js`): each recipe is scored by missing ingredients.
  With anything ticked, sort by fewest missing, then most in-kitchen, then
  original order. With nothing ticked, keep the original order.
- Workspace (`src/App.jsx`): phone bottom nav (Kitchen / Recipes / Ask Nib),
  desktop two-pane layout, recipe drawer, chat drawer, boot splash, offline
  check dialog.
- Ask Nib flow: try Tomo Cloud when online and not forced offline, then the
  on-device Tomo Model if enabled and its weights are cached, then the plain
  RAG answer. Messages save to IndexedDB and optionally sync to Supabase.
  Tomo may propose up to 2 new simple recipes in an answer using only kitchen
  ingredients; those recipes are saved locally in IndexedDB (`learned`) and
  join the cookbook.
- Default online model is `gemini-3.5-flash-lite` (override with
  `GEMINI_MODEL`). `api/chat.js` streams plain text from Gemini and keeps the
  API key on the server. `vite.config.js` runs the same handler as a dev proxy.
- On-device model (`src/lib/localModel.js`): WebLLM with `SmolLM2-360M` on
  phones and `Qwen2.5-1.5B` on larger screens. Needs WebGPU. Nothing downloads
  until the user turns it on. The WebLLM chunk is lazy and not precached by the
  service worker.
- PWA: `public/manifest.webmanifest`; `sw.template.js` is filled with built
  assets by the `tomo-sw` Vite plugin during build and emitted as `dist/sw.js`.
  `src/main.jsx` registers it only in production. Do not manually create
  `public/sw.js`.
- Direct Android APK (temporary distribution): Capacitor wraps the built
  `dist/` with `capacitor.config.json` and the `android/` project. Build with
  `npx cap sync android`, then `./gradlew assembleDebug` in `android/` using
  JDK 21 (`~/.jdks/jbr-21.0.11`) and `ANDROID_HOME` at the local Android SDK.
  Copy `android/app/build/outputs/apk/debug/app-debug.apk` to
  `public/tomo.apk`. The APK is debug-signed and offline-first; the landing
  page links to the GitHub Releases APK. Online Gemini through `/api/chat` does not work
  inside the APK because the server checks same-origin.

## Data and integrations

- Ingredient groups and ids: `src/lib/ingredients.js`.
- Recipe schema: `id`, `title`, `description`, `emoji`, `accent`, `category`,
  `time`, `serves`, `level`, `ingredients`, `steps`. The UI uses an accent
  monogram, not the emoji.
- IndexedDB database name: `tomo`, Dexie version 3. Stores: `messages`
  (`id, createdAt, synced, threadId`), `threads` (`id, updatedAt`),
  `learned` (`id, createdAt`) and `settings` (`key`). Settings keys:
  `deviceId`, `prefs`, `clearedAt`. `prefs` shape:
  `{ forceOffline, aiEnabled, chatEngine, chatStyle, profileName,
  learnRecipes }`. Chat is a single local thread; the Clear chat history
  button removes every saved message. Chat settings open in a sheet inside
  the chat panel.
- Supabase backup (`src/lib/sync.js`) activates only when
  `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are both set. It lazily
  imports `@supabase/supabase-js`. Tables:
  - `tomo_messages`: chat rows keyed by `id`, separated by `device_id`, with
    `thread_id`, `role`, `text`, `paragraphs`, `plain`, `suggestions`,
    `source`, `learned`, `created_at`, `synced`.
  - `tomo_state`: `device_id` primary key, `pantry`, `prefs`, `updated_at`.
  - `tomo_threads`: chat thread rows keyed by `id`, separated by
    `device_id` (optional backup; the app now keeps one local chat).
  - There is **no sign-in yet**. Current SQL policies allow `anon` and
    `authenticated` full access. Do not store private data until auth and
    per-user policies exist.
- SQL schema source: `supabase/schema.sql`. Supabase CLI is a dev dependency.
  CLI 3.7 uses `supabase/config.jsonc` (not `config.toml`). The generated
  `supabase/README.md` is CLI boilerplate.

## Supabase rollout state

- Hosted project: `zztqyfpqgcquzeiwbyde` (`https://zztqyfpqgcquzeiwbyde.supabase.co`).
- Supabase login is done (CLI also installed globally) and the project is
  linked with `npx supabase link --project-ref zztqyfpqgcquzeiwbyde`.
- Local `.env.local` holds `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
  `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite`. Never commit it.
- Migrations applied to the hosted project:
  `20261217204909_create_tomo_backup_tables.sql`,
  `20261217205047_create_todos_check.sql` and
  `20261217205706_drop_todos_check.sql`. Tables `tomo_messages` and `tomo_state`
  exist for backup. The temporary `todos` table was created for the
  connection check, read back, then dropped at the user's request.
- Connection check passed: the `todos` row read with the publishable key,
  anonymous insert was blocked, and both backup tables are reachable.
- Before any hosted change, explain it in plain words and wait for the user's
  OK. Do not run `db pull --remote` without the user's OK.
- Future hosted changes: create a migration with `npx supabase migration new
  <name>`, write the SQL, preview with `db push --dry-run --remote`, then push
  with `--yes --remote`. Do not edit old migrations.
- Planned feature scope from the user: **database backup of chat and kitchen
  only** (no Auth, Storage, Realtime or Edge Functions for now).
- Security rules for the hosted database are in `SECURITY.md`. The current
  volunteer RLS policies are public and are not safe for private data.

## Security checks after a change

- Run `npm run build`.
- Run `git grep -n -E 'AIza[0-9A-Za-z_-]{20,}|sb_secret_[A-Za-z0-9_-]{10,}|service_role'`
  on tracked files and `git log --all -p | grep` for secrets before pushing.
- After a build, check `dist/` does not contain the Gemini key or a Supabase
  secret key. The WebLLM library has its own internal `AIza...` token string;
  that is not our key.
- Do not remove the controls in `api/chat.js` (same-origin check, JSON only,
  16 KB body cap, 15 requests per IP per minute, 30 s upstream timeout) or the
  headers in `vercel.json` without replacing them.
- Update `SECURITY.md` with any new control, risk or next step.

## Git workflow

- Commit style: Conventional Commits with scope, one feature or fix per
  commit, so changes can be reverted one by one:
  `type(scope): short summary` (for example `feat(ai): ...`,
  `fix(sync): ...`, `docs(agents): ...`).
- Do not make bulk commits that mix unrelated changes. Do not push unless the
  user asks. When asked to push, push `main` to `origin`.
- Keep `.env.local` ignored and verify no secret is staged before committing.

## Communication

- Reply briefly and in plain English. Use short sentences and common words.
- Explain what changed, what was checked, and what was not checked.
- End a task with what is still needed from the user, if anything.

<!-- BEGIN CONTEXT-EFFICIENT AGENT SYSTEM -->
## Context-efficient project documentation
Read only what the current task requires:
- New project or major requirements discovery: `PROJECT_DISCOVERY.md`
- Existing project assessment: `PROJECT_AUDIT.md`
- UI/UX/frontend: relevant sections of `DESIGN.md` and applicable installed design skills
- Backend/API/database/security: relevant sections of `BACKEND.md`
- Git operations: relevant sections of `GIT.md`
- Specialist role prompts: read the relevant `agent-roles/*.md` only when using that role.
Use native subagents only when actually supported; otherwise perform the role yourself. Do not claim delegation that did not occur. Preserve existing project decisions and inspect before changing.
<!-- END CONTEXT-EFFICIENT AGENT SYSTEM -->
