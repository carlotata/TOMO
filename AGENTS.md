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
node scripts/make-icons.mjs  # regenerate PWA PNG icons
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
   `.env.local` or any real key. Never read, print or paste the contents of
   `.env.local`; ask the user to fill values themselves when needed. Only
   `VITE_*` values reach the browser, and those must be safe public values
   such as the Supabase URL and publishable key. `GEMINI_API_KEY` belongs on
   the server (Vercel env or local `.env.local` used by the Vite proxy).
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

## App behaviour to preserve

- Routes: `/` renders `src/Landing.jsx`; `/app` renders `src/App.jsx`. The
  switch is in `src/main.jsx`. `vercel.json` rewrites `/app` and `/app/*` to
  `/index.html`.
- Matching (`src/lib/match.js`): each recipe is scored by missing ingredients.
  With anything ticked, sort by fewest missing, then most in-kitchen, then
  original order. With nothing ticked, keep the original order.
- Workspace (`src/App.jsx`): phone bottom nav (Kitchen / Recipes / Ask Nib),
  desktop two-pane layout, recipe drawer, chat drawer, boot splash, offline
  check dialog.
- Ask Nib flow: try Gemini when online and not forced offline, then the
  on-device model if enabled and its weights are cached, then the plain RAG
  answer. Messages save to IndexedDB and optionally sync to Supabase.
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

## Data and integrations

- Ingredient groups and ids: `src/lib/ingredients.js`.
- Recipe schema: `id`, `title`, `description`, `emoji`, `accent`, `category`,
  `time`, `serves`, `level`, `ingredients`, `steps`. The UI uses an accent
  monogram, not the emoji.
- IndexedDB database name: `tomo`, Dexie version 1. Stores: `messages`
  (`id, createdAt, synced`) and `settings` (`key`). Settings keys: `deviceId`,
  `prefs`, `clearedAt`. `prefs` shape: `{ forceOffline, aiEnabled }`.
- Supabase backup (`src/lib/sync.js`) activates only when
  `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are both set. It lazily
  imports `@supabase/supabase-js`. Tables:
  - `tomo_messages`: chat rows keyed by `id`, separated by `device_id`, with
    `thread_id`, `role`, `text`, `paragraphs`, `plain`, `suggestions`,
    `source`, `created_at`, `synced`.
  - `tomo_state`: `device_id` primary key, `pantry`, `prefs`, `updated_at`.
  - There is **no sign-in yet**. Current SQL policies allow `anon` and
    `authenticated` full access. Do not store private data until auth and
    per-user policies exist.
- SQL schema source: `supabase/schema.sql`. Supabase CLI is a dev dependency.
  CLI 3.7 uses `supabase/config.jsonc` (not `config.toml`). The generated
  `supabase/README.md` is CLI boilerplate.

## Supabase rollout state

- Hosted project: `zztqyfpqgcquzeiwbyde`
  (`https://zztqyfpqgcquzeiwbyde.supabase.co`).
- Non-secret shell: project uses non-secret URL and publishable key. Local
  `.env.local` was created with `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY`; `GEMINI_API_KEY` is empty for the user to fill.
- The user still needs to run `npx supabase login` in their own terminal.
  After that: run `npx supabase link --project-ref zztqyfpqgcquzeiwbyde`, list
  hosted tables, and proceed with the user's OK.
- As last checked with the publishable key, `tomo_messages`, `tomo_state` and
  `todos` did not exist. No table changes have been made to the hosted
  project.
- Planned connection check if the hosted database is empty: create a `todos`
  table with a `title` column and one row, enable RLS with a public read
  policy, read it in the app, then ask the user whether to keep or drop it.
  `tomo_messages` and `tomo_state` are still needed for the backup feature.
- Do not run `db pull --remote` without the user's OK.
- Planned feature scope from the user: **database backup of chat and kitchen
  only** (no Auth, Storage, Realtime or Edge Functions for now).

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
