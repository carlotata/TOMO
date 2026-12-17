# Tomo

Tomo helps a home cook answer one question: **what can I cook right now?**

Tick the ingredients in your kitchen and Tomo sorts 40 simple recipes by what
is missing. It names the missing items and shows a checklist and method for
each recipe. **Nib**, the pixel kitchen sprite, is the mascot and chat helper.

## Features

- 40 recipes and 46 ingredients in 8 groups.
- Pantry matching: rank by fewest missing items, then by coverage.
- Filters: All, Cook now, 1–2 missing.
- Recipe sheet with Have/Need checklist and numbered method.
- Ask Nib: offline recipe search (RAG) with optional Gemini online answers or
  an optional on-device model (WebLLM).
- Local-first storage: pantry in `localStorage`; chat and settings in
  IndexedDB (Dexie).
- Optional Supabase backup of chat and kitchen state.
- Installable PWA with an offline service worker and an Offline check dialog.
- Phone layout with a bottom tab bar; desktop two-pane layout with a chat
  drawer.
- Landing page at `/`; app workspace at `/app`.

## Quick start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

Other commands:

```bash
npm run build     # production build (also generates dist/sw.js)
npm run preview   # serve the production build on 127.0.0.1:4173
node scripts/make-icons.mjs  # regenerate PWA PNG icons from the Nib sprite
```

There is no test runner or linter configured. Use `npm run build` as the main
check after a code change.

## Environment

Copy `.env.example` to `.env.local` and fill values yourself. **Never commit
`.env.local` or any real key.** Do not paste secrets into chat.

| Variable | Used by | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | browser (`src/lib/sync.js`) | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | browser (`src/lib/sync.js`) | Supabase publishable key. Safe for the browser only with RLS. |
| `GEMINI_API_KEY` | server (`api/chat.js`, Vite dev proxy) | Keep server-side. Empty in `.env.example`. |
| `GEMINI_MODEL` | server | Defaults to `gemini-3.5-flash-lite`. |

`VITE_*` values are visible in the browser. Never put a secret key or a
database password in a `VITE_*` variable.

For production on Vercel, set `GEMINI_API_KEY` and, if you use backup, the
Supabase values in Project Settings → Environment Variables. `vercel.json`
rewrites `/app` and `/app/*` to `index.html`.

## Supabase status

- Hosted project ref: `zztqyfpqgcquzeiwbyde`.
- The app expects two tables: `tomo_messages` and `tomo_state` (see
  `supabase/schema.sql`).
- The project is **not linked yet**. The user must run `npx supabase login`
  first, then the CLI can link and inspect the hosted tables.
- As last checked, `tomo_messages`, `tomo_state` and `todos` did not exist in
  the hosted project.
- Before any change reaches the hosted project, explain the change in plain
  words and wait for the user's OK.

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html` | Vite HTML entry. |
| `src/main.jsx` | Route switch (`/` landing, `/app` workspace) and SW registration. |
| `src/App.jsx` | Workspace UI: pantry, recipes, recipe sheet, chat orchestration, sync. |
| `src/Landing.jsx` | Landing page at `/`. |
| `src/index.css` | Tailwind 4 tokens (`@theme`), fonts, animations. |
| `src/data/recipes.js` | 40 recipe records. Do not change without a reason. |
| `src/lib/ingredients.js` | 46 ingredients and 8 groups. |
| `src/lib/match.js` | Pantry scoring and ranking. |
| `src/lib/rag.js` | Offline recipe retrieval and plain answers. |
| `src/lib/ai.js` | Shared prompt and text helpers. |
| `src/lib/gemini.js` | Browser call to `/api/chat`. |
| `api/chat.js` | Serverless proxy that streams Gemini answers. |
| `src/lib/localModel.js` | Optional on-device WebLLM model. |
| `src/lib/ChatPanel.jsx` | Ask Nib chat UI. |
| `src/lib/AiSettings.jsx` | Offline switch and on-device model settings. |
| `src/lib/OfflineCheck.jsx` | Offline check dialog. |
| `src/lib/db.js` | IndexedDB (Dexie) storage. |
| `src/lib/sync.js` | Optional Supabase backup. |
| `supabase/` | Supabase config and SQL schema. |
| `public/` | Manifest, icons, mascot portrait. |
| `sw.template.js` | Template for the generated offline service worker. |

## Docs

- `PRODUCT.md` — product purpose, users, capabilities, brand rules.
- `DESIGN.md` — locked colours, typography, layout, components, motion.
- `docs/ARCHITECTURE.md` — how the app works end to end.
- `AGENTS.md` — rules and handoff notes for AI coding agents.
