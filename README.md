<div align="center">
  <img src="public/nib.png" alt="Nib, the Tomo kitchen sprite" width="140" />
  <h1>Tomo</h1>
  <p><strong>Cook from what you have.</strong><br />
  Tick your kitchen. See what is ready now. Ask Nib.</p>
  <p>
    <img alt="React 19" src="https://img.shields.io/badge/React-19-c3300f?style=flat-square" />
    <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6-16211b?style=flat-square" />
    <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-1d6b46?style=flat-square" />
    <img alt="PWA offline" src="https://img.shields.io/badge/PWA-offline-c3300f?style=flat-square" />
    <img alt="Supabase optional" src="https://img.shields.io/badge/Supabase-optional-1d6b46?style=flat-square" />
    <img alt="Gemini 3.5 Flash-Lite" src="https://img.shields.io/badge/Gemini-3.5_Flash--Lite-16211b?style=flat-square" />
  </p>
</div>

<p align="center">
  <img src="docs/assets/workspace.png" alt="Tomo workspace: kitchen checklist beside ranked recipes" width="100%" />
</p>

Tomo is a pantry-first recipe matcher for home cooks. Tick the ingredients you
already have. Tomo sorts 40 simple recipes by what is missing, names every
missing item, and opens a clear Have/Need checklist and method. **Nib**, the
tomato-red pixel sprite, helps from the chat panel — online, offline, or fully
on the device.

## At a glance

| | |
| --- | --- |
| **Kitchen** | 46 everyday ingredients in 8 groups. Saved in the browser. |
| **Recipes** | 40 simple recipes with time, serves, level, ingredients and steps. |
| **Ranking** | Fewest missing items first, then the most items already in your kitchen. |
| **Filters** | All · Cook now · 1–2 missing. |
| **Ask Nib** | Offline recipe search always works. Gemini or an on-device model can reword the answer. |
| **Offline** | Installable PWA. Recipes, matching and plain answers need no network. |
| **Backup** | Optional Supabase sync of chat messages and kitchen state. |
| **Routes** | `/` landing page · `/app` workspace. |

## How it works

```mermaid
flowchart LR
    A["1. Tick your kitchen<br/>46 ingredients"] --> B["2. Score each recipe<br/>find missing items"]
    B --> C["3. Sort results<br/>fewest missing first"]
    C --> D["4. Open a recipe<br/>Have / Need + method"]
    D --> E["5. Ask Nib<br/>ideas, swaps, questions"]

    style A fill:#eaf3ec,stroke:#1d6b46,color:#16211b
    style B fill:#ffffff,stroke:#16211b,color:#16211b
    style C fill:#ffffff,stroke:#16211b,color:#16211b
    style D fill:#fff9f2,stroke:#c3300f,color:#16211b
    style E fill:#eaf3ec,stroke:#1d6b46,color:#16211b
```

### Ask Nib answers

<p align="center">
  <img src="docs/assets/ask-nib.png" alt="Ask Nib chat panel open beside the recipe workspace" width="100%" />
</p>

The plain recipe answer is always built on the device. A language model only
rewrites a short answer from those recipe cards. Tomo tries the online model,
then the on-device model when it is turned on and cached, then the plain
answer.

```mermaid
flowchart TD
    Q["Question"] --> RAG["Offline recipe search<br/>recipe cards + plain answer"]
    RAG --> ONLINE{"Online and not<br/>offline-only?"}
    ONLINE -- yes --> GEM["Gemini 3.5 Flash-Lite<br/>through /api/chat"]
    ONLINE -- no --> LOCAL{"On-device model<br/>on and cached?"}
    LOCAL -- yes --> LLM["WebLLM on this device"]
    LOCAL -- no --> PLAIN["Plain recipe answer"]
    GEM -. error .-> LOCAL
    LOCAL -- error --> PLAIN
    LLM -. error .-> PLAIN
    GEM -. ok .-> DONE["Answer + recipe cards"]
    LLM -. ok .-> DONE
    PLAIN --> DONE

    style RAG fill:#eaf3ec,stroke:#1d6b46,color:#16211b
    style GEM fill:#fff9f2,stroke:#c3300f,color:#16211b
    style LLM fill:#eaf3ec,stroke:#1d6b46,color:#16211b
    style PLAIN fill:#f2f4ef,stroke:#16211b,color:#16211b
    style DONE fill:#16211b,stroke:#16211b,color:#fff9f2
```

## Landing page

<p align="center">
  <img src="docs/assets/landing.png" alt="Tomo landing page" width="55%" />
</p>

## Quick start

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. The workspace is at `/app`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server and `/api/chat` proxy. |
| `npm run build` | Build for production and generate `dist/sw.js`. |
| `npm run preview` | Serve the production build on `127.0.0.1:4173`. |
| `node scripts/make-icons.mjs` | Regenerate the PWA PNG icons from Nib. |

There is no test runner or linter. `npm run build` is the main check.

## Environment

Copy `.env.example` to `.env.local` and fill values yourself. Never commit
`.env.local` or paste secrets into chat.

| Variable | Where | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | browser | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | browser | Supabase publishable key. Safe in browser only with RLS. |
| `GEMINI_API_KEY` | server | Keep server-side. Empty in `.env.example`. |
| `GEMINI_MODEL` | server | Defaults to `gemini-3.5-flash-lite`. |

`VITE_*` values are visible to anyone who loads the page. Never put a secret
key or database password in a `VITE_*` variable.

## Project map

| Path | Role |
| --- | --- |
| `src/App.jsx` | Workspace: pantry, recipes, recipe sheet, chat flow, sync. |
| `src/Landing.jsx` | Landing page at `/`. |
| `src/lib/rag.js` | Offline recipe retrieval and plain answers. |
| `src/lib/match.js` | Pantry scoring and ranking. |
| `src/lib/gemini.js`, `api/chat.js` | Online Gemini path and server proxy. |
| `src/lib/localModel.js` | Optional on-device WebLLM model. |
| `src/lib/db.js`, `src/lib/sync.js` | IndexedDB storage and optional Supabase backup. |
| `src/lib/OfflineCheck.jsx` | Offline self-check and install steps. |
| `src/data/recipes.js`, `src/lib/ingredients.js` | The 40 recipes and 46 ingredients. |
| `src/index.css` | Locked design tokens and self-hosted fonts. |
| `public/` | Manifest, icons, Nib portrait. |
| `supabase/` | Supabase config and SQL schema. |
| `sw.template.js` | Offline service worker template. |

## Supabase status

- Hosted project ref: `zztqyfpqgcquzeiwbyde`.
- The backup feature expects `tomo_messages` and `tomo_state` (SQL in
  `supabase/schema.sql`).
- The CLI is installed as a dev dependency. The project is **not linked yet**.
- Run `npx supabase login` in your own terminal first. Then link the project.
- Before any hosted change, explain it in plain words and wait for the user's
  OK.

## Docs

| File | For |
| --- | --- |
| `PRODUCT.md` | Product purpose, users, capabilities and brand rules. |
| `DESIGN.md` | Locked colours, type, layout, components and motion. |
| `docs/ARCHITECTURE.md` | End-to-end runtime flows and integrations. |
| `AGENTS.md` | Rules and handoff notes for AI coding agents. |
| `CLAUDE.md` | Pointer to `AGENTS.md` for Claude-based agents. |
