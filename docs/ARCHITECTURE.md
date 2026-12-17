# Tomo architecture

This file explains how Tomo works end to end. Read it before changing runtime
behaviour.

## 1. Runtime shape

- Vite 6 builds a single-page React 19 app. `index.html` loads
  `src/main.jsx`.
- `src/main.jsx` reads `window.location.pathname`:
  - `/app` or `/app/...` renders `src/App.jsx` (the workspace).
  - everything else renders `src/Landing.jsx`.
- Both pages use the same `index.html`. `vercel.json` rewrites `/app` and
  `/app/*` to `/index.html`.
- Styling is Tailwind CSS 4 with tokens in `src/index.css` `@theme`. Fonts are
  self-hosted WOFF2 files in `src/assets/fonts`. See `DESIGN.md` for locked
  visual rules.
- In production, `src/main.jsx` registers `/sw.js` after page load and only
  when `import.meta.env.PROD`.

## 2. Workspace state (`src/App.jsx`)

Main state:

- `have`: a `Set` of ingredient ids. Loaded from and saved to `localStorage`
  under `cook-from-what-you-have:pantry`.
- `query` and `tab`: kitchen ingredient search and recipe filter
  (`all`, `ready`, `almost`).
- `activeId`: open recipe sheet.
- `chatOpen`, `offlineOpen`: open drawers/dialogs.
- `messages`, `input`, `thinking`, `generating`: chat state.
- `prefs`: `{ forceOffline, aiEnabled }`, loaded from IndexedDB.
- `mobileTab`: `kitchen` or `recipes` on phones. `ask` opens the chat panel.

On mount, the app loads saved messages and prefs from IndexedDB, ensures a
random `deviceId` setting, and starts the online/offline listeners. It also
runs a boot splash until fonts are ready (with a short minimum delay).

## 3. Pantry matching

- Data: `src/data/recipes.js` (40 recipes) and `src/lib/ingredients.js`
  (46 ingredients in 8 groups, plus `INGREDIENT_MAP`).
- `scoreRecipes(recipes, have)` adds `missing`, `haveCount`, `total`, and
  original `order` to each recipe.
- `rankRecipes(scored, hasAnything)`:
  - nothing ticked: original order;
  - otherwise: fewest missing, then highest `haveCount`, then original order.
- Result rows show the fraction, a tally of blocks, a "Cook now" stamp or
  "n items short", and the names of missing ingredients.
- The recipe sheet lists every ingredient as In kitchen or Need and shows the
  numbered method.

## 4. Ask Nib

### 4.1 Offline plain answer

`askNib(text, have)` in `src/lib/rag.js` is deterministic and runs fully on
the device. It scores the 40 recipe cards against the question, applies intent
filters (quick, vegetarian, breakfast, swap, pantry-aware), and returns
`{ paragraphs, suggestions }`. `suggestions` hold recipe objects, missing
ingredients, and counts. The plain answer is always available and always the
fallback.

### 4.2 Answer pipeline in `App.jsx`

For each user question:

1. Save the user message to state and IndexedDB.
2. Compute `rag = askNib(text, have)`.
3. Build a provider list:
   - `gemini` when the browser is online and `forceOffline` is false;
   - `local` when `prefs.aiEnabled` is true.
4. Try providers in order:
   - `local` first checks WebGPU and that the model is cached in
     `webllm/model`;
   - each provider gets a grounded prompt from `buildPrompt()` in
     `src/lib/ai.js`, streams tokens through `onToken`, and splits them into
     display paragraphs with `splitAnswer()`.
5. If no provider succeeds, or the user is offline, show the plain RAG answer
   after a short thinking delay.
6. Save the final assistant message and try cloud sync.

`AiSettings.jsx` owns the "Stay offline only" switch, on-device download and
delete controls, and clearing chat history.

### 4.3 Online path

- `src/lib/gemini.js` posts `{ system, user }` to `/api/chat` and reads a
  plain-text stream.
- `api/chat.js` is a Vercel serverless function. It reads
  `GEMINI_API_KEY` and `GEMINI_MODEL` from the server environment, calls
  Gemini `streamGenerateContent`, and streams text chunks back. Default model:
  `gemini-3.5-flash-lite`. The generation config does not send
  `thinkingConfig`; Gemini 3.5 Flash-Lite rejects the old `thinkingBudget: 0`
  value with HTTP 400.
- Security controls in the handler: same-origin browser requests only (403),
  JSON POST only (415), body capped at 16 KB (413), 15 requests per IP per
  60-second window (429 with `Retry-After`), system text capped at 6,000 chars,
  user text capped at 5,000 chars, output capped at 260 tokens, and a 30-second
  upstream timeout. Error responses do not include upstream details or keys.
  The limiter is in memory per warm serverless instance; see `SECURITY.md`.
- In dev, `vite.config.js` runs the same `POST` handler as middleware at
  `/api/chat`, loads `GEMINI_API_KEY` / `GEMINI_MODEL` from env, forwards the
  client IP and `Origin`, and caps the dev body at 16 KB.
- Any error falls back to the next provider or the plain answer.

### 4.4 On-device path

- `src/lib/localModel.js` lazily imports `@mlc-ai/web-llm` only when the user
  starts or uses the on-device model.
- Model choice (`pickModel`): phone gets
  `SmolLM2-360M-Instruct-q4f16_1-MLC` (or `q4f32` when `shader-f16` is
  missing); larger screens get `Qwen2.5-1.5B-Instruct-q4f16_1-MLC`.
- Weights live in the browser Cache Storage under `webllm/*`. Deleting the
  model removes those caches and unloads the engine.
- The WebLLM chunk is a dynamic entry and is not precached by the service
  worker.

## 5. Storage

### 5.1 Browser local storage

- Pantry list: `localStorage` key `cook-from-what-you-have:pantry`.
- IndexedDB via Dexie (`src/lib/db.js`):
  - database `tomo`, version 1;
  - `messages`: `id, createdAt, synced`;
  - `settings`: `key` (`deviceId`, `prefs`, `clearedAt`).
- Message records store `paragraphs`, `plain`, `suggestions`, `source`,
  `createdAt`, `synced`. Streaming placeholder fields are not stored.

### 5.2 Optional Supabase backup

`src/lib/sync.js` runs only when both `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` exist. The Supabase client is imported lazily on the
first sync.

Sync flow (`syncNow` in `App.jsx`):

1. Ensure a device id.
2. Push unsynced local messages to `tomo_messages` (`upsert`), then mark them
   synced locally.
3. Pull messages for this `device_id` (up to 200, newer than `clearedAt` if
   set) and add any new ones to local state and IndexedDB.
4. Upsert kitchen and prefs into `tomo_state` for this `device_id`.

Migrations in `supabase/migrations/` created `tomo_messages` and `tomo_state`
in the hosted project; `supabase/schema.sql` keeps the same SQL for reference.
A temporary `todos` table with a public read policy was added for the
connection check and is pending keep/drop. There is no auth yet; rows are
separated by random device id, and the current RLS policies allow public
read/write for `anon` and `authenticated` on the backup tables. **Do not store
private data until Auth and per-user policies are added.** The publishable key
is visible to everyone, so these policies let any visitor read or change all
rows. See `SECURITY.md`.

## 6. Offline app shell (PWA)

- `public/manifest.webmanifest` declares the standalone app, theme colour,
  and icons. Icons in `public/*.png` are generated by
  `scripts/make-icons.mjs` from the same pixel grid as `src/lib/Nib.jsx`.
- `sw.template.js` is a cache-first service worker template. During
  `npm run build`, the `tomo-sw` plugin in `vite.config.js` collects hashed
  JS, CSS and font assets (skipping dynamic-entry lazy chunks) and injects
  them into `public/sw.js` output as `dist/sw.js`.
- The service worker is registered only in production (`main.jsx`).
- `src/lib/OfflineCheck.jsx` tests installed-app mode, saved files, the local
  recipe helper, and connection status, and gives Android/iPhone install
  steps. The offline check uses the plain RAG helper, so it also verifies the
  local recipe data works.

## 7. Build and deploy notes

- Dev server: `127.0.0.1:5173`. Preview: `127.0.0.1:4173`.
- Vercel serves the Vite `dist` output and hosts `api/chat.js` with
  `GEMINI_API_KEY` in project environment variables.
- `vercel.json` adds security headers: `X-Content-Type-Options`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS and a
  narrow CSP (`frame-ancestors 'none'; base-uri 'self'; object-src 'none'`).
- For the installed PWA to update, a new build changes the generated
  `dist/sw.js` asset list.
- Icons: regenerate with `node scripts/make-icons.mjs`; keep
  `public/nib-provenance.txt` with the generated mascot portrait.

## 8. Security summary

See `SECURITY.md` for full details and known risks. The main controls are:

- Server-only Gemini key; no secret in `VITE_*` variables or the bundle.
- Rate-limited, size-capped, same-origin `/api/chat` proxy.
- Public Supabase RLS policies are a known risk until Auth is added.
- Security headers from `vercel.json`.
- Docs are updated in the same commit as any change to these controls.
