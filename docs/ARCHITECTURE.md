# Tomo architecture

This file explains how Tomo works end to end. Read it before changing runtime
behaviour.

## 1. Runtime shape

- Vite 6 builds a single-page React 19 app. `index.html` loads
  `src/main.jsx`.
- `src/main.jsx` reads `window.location.pathname`:
  - `/landing` renders `src/Landing.jsx` (lazy).
  - `/terms` renders `src/Terms.jsx` (lazy).
  - everything else renders `src/App.jsx` (the workspace, lazy).
- All pages use the same `index.html`. `vercel.json` rewrites `/app`, `/app/*`,
  `/landing` and `/terms` to `/index.html`.
- Styling is Tailwind CSS 4 with tokens and shared `.ui-*` classes in
  `src/index.css`. Fonts are self-hosted WOFF2 files in `src/assets/fonts`,
  preloaded in `index.html` with metric-matched local fallback faces in
  `src/index.css`. See `docs/DESIGN.md` for locked visual rules.
- In production, `src/main.jsx` registers `/sw.js` after page load, and only
  on the web / installed PWA (`import.meta.env.PROD && !isNativeApp()`). The
  Android APK does not use the service worker.

## 2. Workspace state (`src/App.jsx` and `src/lib/use*.js`)

The workspace keeps its state in small hooks that `src/App.jsx` calls:
`usePrefs()` for settings, `usePantry()` for the kitchen and custom items,
`useCookedLog()` for cooked times, `useDailyIdeas()` for Today's ideas and
`useNibChat()` for the Ask Nib chat. `App.jsx` keeps the layout, routing,
overlays, saved recipes and the update flow.

Main state:

- `have`, `customItems`: ticked ingredient ids and the cook's own kitchen
  items. Saved in `localStorage` under `cook-from-what-you-have:pantry` and
  `cook-from-what-you-have:custom-items` (up to 80 custom items).
- `cookedLog`: map of recipe id to ISO cooked timestamp, saved in
  `localStorage` under `tomo:cooked-log`. Legacy `tomo:cooked-ids` ids migrate
  once with the current time and the old key is removed.
- `learned`: recipes added with the editor and recipes saved from Nib answers.
  They live in IndexedDB (`learned` store). There is no bundled recipe list and
  no `src/data/recipes.js`.
- `prefs`: loaded from IndexedDB and cleaned by `normalizePrefs()`. Shape:
  `{ chatEngine: 'online' | 'offline', chatStyle: 'bubble' | 'plain',
  kitchenStyle: 'accordion' | 'images', country, profileName, servings,
  learnRecipes, mealReminders, modelTier: 'lite' | 'full', onboarded,
  onboardingVersion }`. `servings` (1 to 12, default 2) is the cook's usual
  number of people and sets the default servings in every prompt.
  Old keys (`forceOffline`, `aiEnabled`, `chatEngine: 'local'`) are only read
  for migration to the two current modes.
- `messages`, `generating`: chat state. Chat is one local thread. The draft
  input lives in `ChatPanel.jsx`, so typing does not re-render the workspace.
- `ideas`, `ideasLoading`, `ideasError`: Today's ideas rail, cached in
  `localStorage` under `tomo:daily-ideas` with the day key. The one-shot first
  fetch runs 700 ms after hydration only in Online mode while connected (the
  prompt asks for five ideas; `parseIdeas()` keeps up to six). In Offline mode
  the cook taps "Suggest meals", so generation does not warm or reset the model
  right before the first chat question. `fetchIdeas()` uses Online mode
  or the downloaded model with `IDEAS_SYSTEM`, `buildIdeasPrompt()` and
  `parseIdeas()`.
- `headerHidden`, `headerHeight`: scroll hide/reveal and ResizeObserver-fed
  header height used as `topOffset` for the Menu drop-down. The measuring
  effect also depends on `onboardingOpen` and `systemOpen`, so the first Menu
  open after onboarding closes still hangs under the header instead of at 0.
- `chatOpen`, `chatSheet`, `systemOpen`, `offlineOpen`, `randomizerOpen`:
  overlays.
- `activeId`, `recipeDraft`, `quickRecipeId`, `pendingDeleteId`: recipe
  drawer, editor, long-press QuickActions sheet and delete confirm.
- `mobileTab`: `kitchen` or `recipes` on phones; `ask` opens the chat panel.
  Restored from `sessionStorage` on reload.
- `chatOpen`, `activeId`: also restored from `sessionStorage` (`tomo:chat-open`,
  `tomo:active-recipe`) so a phone reload stays on the current page or drawer.
- `updateInfo`, `updating`, `updateProgress`, `updateError`: pending app update
  from `/version.json` and the progress object (`text`, `detail`, `percent`,
  `indeterminate`) or error of an apply attempt.
- `systemClosing`: plays the Menu panel exit wipe for 180ms before unmount.

On mount the app loads messages, saved recipes and settings from IndexedDB,
migrates old prefs, starts the online/offline listener and meal reminders, and
wires the Back button and Escape to close the top overlay while the rest of the
shell is `inert`. `index.html` carries the boot splash markup (`#boot-splash`)
so it paints before JS; the inline fallback in `src/main.jsx` removes it on a
render error, and `dismissBootSplash()` (`src/lib/Splash.jsx`) removes it once
the App, Landing or Terms route has painted real content. The React `Splash` runs with a 200 ms minimum delay; it does not
wait for fonts. Onboarding, KitchenPanel and RecipeList are lazy chunks with
full-size loading skeletons that match the Kitchen panel, Recipes ideas rail,
summary panel, tabs and rows. `AppErrorBoundary` in `src/main.jsx` wraps the
lazy routes and shows a paper recovery card with a Reload Tomo button if a
chunk load or render fails, so the app never drops to a plain white screen. During onboarding the workspace is not mounted
and the onboarding chunk starts loading while the splash is up, so first-run
loads do not fetch or shift panels behind the guide. `/app`, and `/` once
`tomo:entered-app` is set in `localStorage`, preload the workspace `App` chunk
from `index.html` (injected by the `tomo-sw` plugin); first-visit `/`,
`/landing` and `/terms` skip that preload. First-visit `/` renders
`src/Landing.jsx`; every "Open Tomo" / "Launch Tomo" link sets
`tomo:entered-app=1` before opening `/app`, so later visits to `/` go straight
to the workspace while `/landing` stays reachable as the about page. The
installed Android app is native (`window.Capacitor.isNativePlatform()`): at
boot it sets `tomo:entered-app=1` and always renders the workspace at `/`, so
it never opens on the landing page. Today's ideas are not fetched until
onboarding closes. Slow overlay work is kept off the main path: `KitchenPanel`
and `RecipeList` are memoized with `useMemo` filters/sorts, `Randomizer`,
`RecipeEditor` and `OfflineDialog` mount only when opened, overlay chunks
preload after idle, long rows/messages use `content-visibility: auto`, and the
Menu animates with transform and opacity instead of `clip-path`.

Onboarding (`src/Onboarding.jsx`) is a four-step flow that shows once per
`ONBOARDING_VERSION` (`src/lib/db.js`, currently 3): `onboardingOpen` is true
when `prefs.onboardingVersion !== ONBOARDING_VERSION || !prefs.onboarded`.
Existing local profiles therefore see the new guide once.

1. **Kitchen:** optional name, a servings stepper (people you cook for, 1 to
   12), plus tappable ingredient picture tiles (eggs, rice, onion, garlic,
   tomato, chicken, soy sauce, cooking oil, vinegar). Picked items are merged
   into the pantry on finish and `servings` saves with the other prefs.
2. **Country:** searchable `SelectMenu` from `COUNTRIES` (guessed with
   `guessCountry()`) and a "What changes" panel.
3. **Style:** `KitchenStylePicker` with two live sample cards (Accordion and
   Images) that write `prefs.kitchenStyle`.
4. **Mode:** exactly "Online mode only" and "Download offline Tomo Model
   (works without internet)", with a device-check loader while WebGPU is
   checked (the check starts only when this step opens), model size cards
   (Lite / Balanced / Full), and the save-recipes and meal-reminders switches. Reminder permission is requested when the cook
   turns reminders on. On finish, `downloadNow` starts the model download
   without blocking, and reminders are scheduled.

Skip is always visible and marks the version done. Android Back moves one step
back through a pushState guard. Menu has "Replay setup guide", which sets
`onboardingVersion: 0`. `prefs` now includes `onboardingVersion` and
`modelTier`.

## 3. Kitchen and ingredients

- Data: `src/lib/ingredients.js` has 77 ingredients in 9 groups (Vegetables,
  Fruit, Eggs & dairy, Meat & fish, Grains & bread, Tins & pantry, Herbs &
  spices, Sauces & oils, Everyday basics) plus `INGREDIENT_MAP` and
  `ingredientImage(id)`, which returns `/ingredients/<slug>.svg` (a standalone
  file that works in `<img>` on every route and in the offline cache).
- Pictures: `public/ingredients/<slug>.svg`. Slugs replace spaces with hyphens
  (`sweet-potato.svg`) because the Android OTA updater's safe-path regex does
  not allow spaces. `scripts/make-ingredient-images.mjs` downloads Twemoji
  SVGs (CC-BY 4.0) and writes simple Tomo-drawn pictograms for bottles, jars,
  bags and cups.
- Kitchen styles (`prefs.kitchenStyle`):
  - `accordion`: folding group sections with text chips (`.ui-chip`).
  - `images`: picture tiles in a 3-column grid, basil tint + inset ring when
    picked; custom items use a monogram tile; each tile has a 92px minimum height.
  - Both styles show one picker. The header carries the picked count and
    Clear all; picked chips and tiles carry the basil tint and are removed by
    tapping again, so no second list of the same items is shown.
- Search, group select, add custom item (up to 80), "Add everyday basics"
  (salt, black pepper, cooking oil, vinegar, soy sauce, onion, garlic, rice,
  egg, sugar), "Randomize a meal" and "Ask Nib" buttons.

## 4. Saved recipes and matching

- The pantry scoring logic lives in `src/lib/scoreRecipes.js` and is used by
  `App.jsx` for the saved recipe list: each recipe gets `missing`, `haveCount`,
  `total`. With anything ticked, sort by fewest missing, then highest
  `haveCount`, then original order; with nothing ticked keep the original
  order.
- `RecipeList.jsx` starts with the `IdeasRail` (horizontal snap rail of up to
  five/six ideas, skeleton, error retry, "Cook this" sends a full-recipe request to
  Ask Nib), then shows saved recipes in three tabs: **Cooked** (marked cooked,
  newest first, with date and time from `cookedLog`), **My recipes**
  (`source: 'own'`) and **AI recipes** (`source: 'tomo'`). Rows carry a My
  recipe or AI recipe tag, a peach **Pending** badge when ready and uncooked,
  or a basil **Cooked** stamp. Each tab has its own empty state.
- Row shows the fraction, tally blocks, Pending/Cooked/"n items short", and
  missing ingredient names. Long-press (520ms, cancelled by 10px movement)
  opens `QuickActions` (Open recipe, I cooked this!, Edit recipe, Delete
  recipe); the same actions remain in the drawer. The drawer lists every
  ingredient as In kitchen or Need, shows the numbered method, hosts the
  cooking timer, and shows the stored cooked date and time after logging.
- `App.markRecipeCooked()` stores `new Date().toISOString()` in `cookedLog`;
  deleting a recipe removes its cooked entry.

## 5. Ask Nib (direct model chat, no RAG)

There is no local retrieval helper and no bundled recipe set. Removed files:
`src/lib/rag.js`, `src/lib/generate.js`, `src/data/recipes.js`.

### 5.1 Prompt (`src/lib/ai.js`)

- `systemPrompt({ country })` tells Nib to chat naturally as a friendly kitchen
  helper, adapt meals and seasonings to the cook's country, treat the kitchen
  list as available ingredients (assuming basics only when listed), give a
  detailed recipe with servings, total time, heat, amounts, 3 to 6 numbered
  steps and a short "Look out for" tip, avoid markdown, keep the visible answer
  under 220 words, and optionally append up to 2 hidden `LEARN:` JSON lines for
  full new recipes.
- `buildPrompt({ text, have, customItems, history, country, randomStyle,
  nameOf })` adds the country, kitchen names, optional randomizer style, up to
  8 recent messages and the cook's message for Online mode.
- `localSystemPrompt({ country, servings, name })` keeps the short offline
  rules and hidden `LEARN:` shape, with the active sprite name (Nib online, Pip
  Lite, Pom Full). It holds only country, servings and name, which rarely
  change. `buildLocalMessages()` builds real multi-turn messages for WebLLM:
  system prompt, recent turns and a new user turn carrying the kitchen list,
  optional randomizer style and the cook's text. Assistant history uses the
  exact raw reply stored in `message.raw`, so WebLLM matches the previous
  conversation and reuses its KV cache. The window grows to 12 turns, then
  drops to 8 with a fixed start for three exchanges (far fewer resets than
  sliding one message at a time) and leaves room in the 4k context for the
  answer.

### 5.2 Answer pipeline in `src/lib/useNibChat.js`

For each user message:

1. Save the user message to state and IndexedDB.
2. Pick at most one provider from `prefs.chatEngine`:
   - `online`: when the browser is online, use `generateOnline()` in
     `src/lib/gemini.js`.
   - `offline`: check WebGPU and that the Tomo Model is cached. If both hold,
     use `generateLocal()` in `src/lib/localModel.js`.
3. If no provider is available, append a short system note that explains why
   and how to fix it (connect, download the model, or switch mode). There is no
   fallback answer.
4. Stream tokens through `onToken`, split into display paragraphs with
   `splitAnswer()`. UI updates are throttled to 50 ms while tokens stream. Local
   assistant messages also store the raw reply (`raw`) for KV-cache reuse. `splitAnswer()` strips everything from the first `LEARN:`
   marker onward, so hidden JSON never shows in the bubble or streams as raw
   text. `.chat-text` uses `overflow-wrap: anywhere` so long tokens never cause
   horizontal scroll. A Stop button aborts the request.
5. If the model fails or returns nothing, remove the placeholder and append a
   short error note. A partial answer kept after Stop is saved.
6. Extract hidden `LEARN:` recipes with `extractLearned()` (brace-matching
   JSON, inline or multi-line) and `normalizeLearnedList()`
   (`src/lib/learn.js`, step limit 420 characters, up to 12 steps). A step
   keeps its own dot: line breaks separate steps, a sentence dot does not, and
   numbering such as `1.` or `2)` is dropped. They save to IndexedDB
   (`learned`) when `prefs.learnRecipes` is on.
7. Save the final assistant message to IndexedDB.

`ChatSettings.jsx` (inside the chat panel) owns the Online mode / Offline
model switch, the Tomo Model download/cancel/delete controls, the answer style,
and "Clear chat history".

### 5.3 Online path

- `src/lib/gemini.js` posts `{ system, user }` to `/api/chat`, or to
  `https://tomokitchen.vercel.app/api/chat` inside the native app, and reads a
  plain-text stream. Any error throws; the caller shows an error note.
- `api/chat.js` is a Vercel serverless function. It reads `GEMINI_API_KEY`
  and `GEMINI_MODEL` from the server environment, calls Gemini
  `streamGenerateContent`, and streams text chunks back. Default model:
  `gemini-3.5-flash-lite`. Generation config: `temperature: 0.8`,
  `topP: 0.95`, `maxOutputTokens: 1400`; no `thinkingConfig`. The larger cap
  keeps room for detailed steps plus the hidden `LEARN:` line so an answer is
  not cut off mid-step.
- Security controls: same-origin browser requests only, plus the Capacitor
  origins `https://localhost`, `http://localhost` and `capacitor://localhost`
  (403 otherwise); JSON POST only (415); body read as a stream and stopped at
  16 KB (413); 15 requests per IP per 60-second window and 200 per IP per day
  (429 with `Retry-After`); system text capped at 8,000 characters; user text
  capped at 7,000 characters; output capped at 1,400 tokens; 30-second upstream
  timeout combined with the client abort signal. CORS headers are sent only
  for the native origins; `OPTIONS` returns 204 for them. Error responses do
  not include upstream details or keys. The limiter is in memory per warm
  serverless instance; see `SECURITY.md`.
- In dev, `vite.config.js` runs the same `POST` handler as middleware at
  `/api/chat`, loads `GEMINI_API_KEY` / `GEMINI_MODEL` from env, forwards the
  client IP and `Origin`, and caps the dev body at 16 KB.

### 5.4 On-device path

- `src/lib/localModel.js` lazily imports `@mlc-ai/web-llm` only when the cook
  downloads or uses the Tomo Model.
- Model choice (`pickModel(support, tier)`): `prefs.modelTier` selects **Lite**
  (default): `SmolLM2-360M-Instruct-Q4_K_M` GGUF, about 270 MB; **Balanced**:
  `Qwen2.5-0.5B-Instruct-Q4_K_M` GGUF, about 400 MB; or **Full**:
  `Qwen2.5-1.5B-Instruct-Q4_K_M` GGUF, about 1.0 GB, running natively on Android
  via `llama.cpp` (`TomoLlmPlugin.java`, no WebGPU/WebLLM).
  `Qwen2.5-1.5B-Instruct-q4f16_1-MLC`, about 1.6 GB (a `q4f32` build is tried
  when `shader-f16` is missing). WebGPU is checked for an adapter and enough
  storage textures and workgroup memory. `useLocalModel(tier, enabled)` runs
  `checkWebGpu()` only when enabled: Offline mode is active or the onboarding
  model step opens, so Online-only cooks never call `requestAdapter()`.
  Onboarding and Menu show the size before download. Download is available on
  web and Android.
- `generateLocal()` uses `temperature: 0.8`, `top_p: 0.95`,
  `frequency_penalty: 0.25`, `presence_penalty: 0.2`, `max_tokens: 900`, and
  the shorter `localSystemPrompt()` so a small model finishes the
  steps and the hidden `LEARN:` line (no recipe card before). Streaming uses one
  watchdog timer that resets on each token (120s for the first token, 60s
  after), avoiding a timer and abort listener per token.
- `localModel.js` creates the WebLLM `MLCEngine` itself (not through
  `CreateMLCEngine`) and calls `reload(id)`. It keeps the engine instance so
  cancel, delete or a timeout can call `unload()`, which aborts the in-flight
  fetch requests and stops cache writes. Each engine load has a timer: 90s when
  loading an already-cached model, and 15 minutes with no progress for a
  download (WebLLM reports progress per shard, so slow links can go quiet for
  a long time). A timer stops the engine and shows an error.
- `cancelDownload()` stops an in-flight download or load immediately: it clears
  the download state, aborts the engine, and records the old load promise. A new
  load or delete waits (up to 15s) for that abandoned load to settle before it
  touches the cache or clears files, so old WebLLM writes cannot land during
  the next operation. Partial cache files are ignored until a complete
  download writes the ready marker. Switching Lite/Full while a load or
  download runs calls `cancelStaleDownload(nextModel)`; `ensureEngine()` also
  replaces a load for a different model id, unloads the old engine, and starts
  the new size after the old one settles. The abandoned load rejects with code
  `superseded`.
- `useLocalModel(tier, enabled, warm)` keeps `support`, the selected `model`,
  `cached` and the visible `downloadState` for the current tier only. It hides
  progress whose `modelId` belongs to the other size. When `warm` is true
  (Offline mode active, onboarding closed) and the model is cached, it calls
  `ensureEngine()` in an idle callback after mount so the first question skips
  the cold load; it never starts a network download. Onboarding lifts the
  picked size into `App` as `onboardingTier`, so WebGPU checks, cached checks,
  the hook's `tier` and the final `download(modelTier)` all use the guide's
  choice. On Android every download first opens
  `src/components/DownloadConfirm.jsx` via App's `requestDownload`.
- Weights live in OPFS under `tvmjs-opfs-store/webllm`, with a completion
  marker in `localStorage`. Deleting the model aborts any cache load, waits
  for it to settle, removes those files and unloads the engine; it is refused
  only while a real download is running.
- On Android the network download runs in `TomoDownloadService` (Java
  foreground service), not in WebView JS. `TomoDownload.start` sends the model
  id, cleaned model URL, model lib URL and optional manifest name. The service
  reads the chat config and `tensor-cache.json` (or the model manifest when
  present) to learn every file URL: config, wasm, tokenizer and tensor shards.
  It downloads each HTTPS URL with redirects limited to HTTPS, retries and
  Range resume, and writes `filesDir/model_store/<modelId>/<scope>/<sha256(url)>.bin`
  plus a `manifest.json`. Progress and errors are stored in shared prefs for
  `TomoDownload.getStatus`. `src/lib/nativeModelDownload.js` and
  `src/lib/modelOpfs.js` copy each file into the WebLLM OPFS layout
  (`tvmjs-opfs-store/webllm/<scope>/<sha256(url)>.bin` and
  `.record.json`) through `TomoDownload.readChunk` calls of up to 1 MiB
  (`modelOpfs.js` `CHUNK_SIZE`, matching the plugin limit), then discard
  the native copy. The import can be aborted between chunks when the cook
  switches size or deletes the model. Progress is mapped so the bar never sits
  at 99%: native network 0–85%, OPFS import 85–98%, model load from OPFS
  98–100%; raw `"NN%"` status text from the service becomes "Downloading model
  files…". WebLLM then loads from cache only. A bundle that finished
  while WebView was in the background is imported by `modelCached()` on the
  next app open (or on the first Offline check/load), with its own saving
  progress. The WebView keeps no network role in the model download.
- The WebLLM chunk is a dynamic entry and is not precached by the service
  worker. App updates never delete `webllm/*` caches.

### 5.5 Randomizer

`App.randomizeMeal(text)` picks one style at random from `RANDOM_STYLES`
(stir-fry, soup, curry, one-pot braise, traybake, rice bowl, noodle bowl, wrap
or taco, omelette, fried rice, pasta, sandwich or toast, grill, salad, porridge,
stew), builds a "Randomizer" message containing the cook's list, and calls
`ask(prompt, { randomStyle })`. The style is added to the prompt as
`Randomizer style: <style>.` so the model picks one detailed meal in that
style with a LEARN line. The sheet (`src/components/Randomizer.jsx`) lets the
cook type a list, fill it from the ticked kitchen, or press "Pick a saved
recipe (n)". `App.randomizeSaved()` chooses one saved recipe (own or AI) at
random and opens it directly in the recipe drawer.

## 6. Storage

### 6.1 Browser storage

- Pantry: `localStorage` key `cook-from-what-you-have:pantry`.
- Custom kitchen items: `localStorage` key
  `cook-from-what-you-have:custom-items`.
- Cooked log: `localStorage` key `tomo:cooked-log` (id -> ISO time); legacy
  `tomo:cooked-ids` is migrated once and removed.
- Cooking timer: `tomo:cook-timer` (recipe id, title, total, remaining, endAt,
  running, done).
- Today's ideas cache: `tomo:daily-ideas` (`{ date, list }`).
- Web meal reminders: `tomo:meal-reminder-fired` stores the last fired day and
  meal so the 20-second checker does not fire twice.
- Model markers: `tomo:model-ready:<modelId>`.
- Route memory: `tomo:entered-app` (`'1'` after the first "Open Tomo" /
  "Launch Tomo" click, and set automatically in the native Android app; first
  visit to `/` on the web shows the landing page, later visits and native
  opens go straight to the workspace).
- Session memory (`sessionStorage`, survives a reload of the phone page or
  WebView): `tomo:mobile-tab` (`kitchen` / `recipes`), `tomo:chat-open`
  (`true` when Ask Nib is open) and `tomo:active-recipe` (open recipe id).
- IndexedDB via Dexie (`src/lib/db.js`): database `tomo`, version 3, with
  stores:
  - `messages`: `id, createdAt, synced, threadId` (version 1 and 2 kept so old
    local data still loads);
  - `threads`: `id, updatedAt` (kept from earlier versions; the app keeps one
    local chat);
  - `learned`: `id, createdAt` (own and Nib-saved recipes);
  - `settings`: `key` (`prefs`).

There is no server sync and no account. Data stays on the device.

### 6.2 Supabase (not used by the app)

`@supabase/supabase-js` and the Supabase CLI are no longer dependencies, and
`src/lib/sync.js` is gone. The legacy schema and migrations were removed from
this repo. The hosted project may still hold those tables with public RLS
policies. The app does not touch them. Any hosted change needs the user's OK
first; see `SECURITY.md`.

## 7. Offline app shell (PWA)

- `public/manifest.webmanifest` declares the standalone app, theme colour,
  and icons. Icons in `public/*.png` and `public/favicon.ico` are generated by
  `scripts/make-icons.mjs` from the same pixel grid as `src/lib/Nib.jsx`.
  `favicon.ico` is a 32x32 ICO for clients that only ask for that path; the
  page keeps `/icon.svg` and `/icon-192.png` as its declared icons.
- `public/robots.txt` allows every crawler and blocks `/api/`.
- `sw.template.js` is a cache-first service worker template. During
  `npm run build`, the `tomo-sw` plugin in `vite.config.js` collects the
  static import closure of the entry and workspace `App` chunks (shell JS and
  CSS), font files, `${BUILD_ID}`, the precache list and the full asset list,
  and emits `dist/sw.js` and `dist/version.json`. The precache includes `/`,
  `/index.html`, the manifest, icons, Nib portrait and the shell assets. Lazy
  route and panel chunks, the WebLLM library and the `/ingredients/*.svg`
  pictures are not precached; the fetch handler caches them on first use, so
  the kitchen caches the pictures when it first opens. `version.json` still
  lists every built asset, and the `/ingredients/*.svg` pictures, for Android
  updates. `version.json` also carries `version` and `nativeMin`, read from
  `package.json`, and lists every built JS/CSS asset including the lazy WebLLM
  `lib-*.js` chunk (the Android OTA local server serves only the downloaded
  bundle, so a missing chunk would break offline mode after an update).
- On activate, the worker deletes only older `tomo-*` caches, so downloaded
  `webllm/*` model files stay.
- The worker is registered only in production on the web / installed PWA
  (`main.jsx`, `!native`). `/version.json` and `/api/*` always go to the
  network. The Android APK does not use the service worker: native boot
  unregisters old workers and deletes `tomo-*` caches (keeping `webllm/*`),
  and a worker that runs on `localhost` (the Capacitor origin) clears its
  `tomo-*` caches, unregisters itself and does not intercept fetch. This stops
  a cached `/` from an older APK from hiding an OTA update.
- `src/lib/characters.js` names the mode sprites: Nib (Online), Pip (Offline
  Lite), Pom (Offline Full). `src/lib/Nib.jsx` draws each 14×14 pixel sprite by
  `variant`; `ChatPanel.jsx`, `ChatSettings.jsx`, `OfflineCheck.jsx` and the
  local prompt use the active character name.
- `src/lib/OfflineCheck.jsx` tests where Tomo runs (`platformKind()`:
  Android app (APK), installed web app (PWA), or website in a browser tab),
  saved files, Tomo Model availability and connection status, and shows the
  verdict plus platform-specific copy. Web app install steps for Android
  (Chrome) and iPhone/iPad (Safari) are hidden in the APK, which explains that
  it is installed from the APK file and bundles its own files. It opens from
  Settings.
- `src/lib/platform.js` is the single platform check: `isNativeApp()` (also
  used by `main.jsx` instead of a local duplicate), `isStandalone()`,
  `platformKind()` and `platformName()`.

## 8. Updates and Android

- `src/lib/updater.js` compares the running app version (`__APP_VERSION__`,
  from `package.json` `version`) with `version` in `/version.json` (or the live
  origin in the native app). The update notice shows only when the published
  version number is newer; a new deploy with the same version does not show
  it. Native builds also call `TomoUpdater.getAppVersion()` and compare the
  installed APK version with `nativeMin` in `version.json`. If the APK is
  older than `nativeMin` (or does not expose `getAppVersion`), the update
  notice and Menu show **Install** / **Download new Android app** instead of
  the over-the-air **Update now**, because OTA sync cannot add native plugins
  or permissions. Manifests without `version` fall back to the old `build` /
  `buildTime` compare. Menu > About Tomo shows the current version number. On the web it updates and unregisters
  the service worker and deletes only `tomo-*` caches before reload. On
  Android it runs the same cache/worker cleanup first, then calls
  `TomoUpdater.syncUpdate({ origin: 'https://tomokitchen.vercel.app' })`.
  While the plugin downloads on its background thread, JS polls
  `TomoUpdater.getProgress()` every 150ms; the UpdatingScreen shows a squared
  tomato progress bar, "N of M files" and the percentage (file-count based,
  capped at 99% while installing), then 100% with "Restarting with the new
  version…". The manifest fetch is indeterminate. The plugin switches the
  local base path to the new bundle, persists a pending-restart flag, and
  restarts the activity instead of loading `/?tomo=<stamp>` directly; the JS
  fallback is a cache-busting `location.replace('/?tomo=<stamp>')` after
  3s instead of a plain reload. On the next launch or foreground return,
  `MainActivity` checks the pending-restart flag, hosts the new bundle and
  restarts again, so an update still applies when the app was backgrounded or
  on another screen. The cache-busting query makes any old service
  worker cache miss. `MainActivity` uses the same `/?tomo=<stamp>` load on
  cold start. The update failure was not a redirect: `/index.html` returns
  200, the live `version.json` lists all files and its build matches the
  deployed JS, and a local simulation of the plugin download loop saved all
  116 files (~1 MB) with a matching `App` build constant. The stale `/` came
  from the cache-first service worker that old APKs registered on
  `https://localhost`; it served the old `/index.html` from its `tomo-*`
  cache after the OTA sync. On an emulator, a simulated legacy worker that
  cached a broken index produced the same white screen for plain `/`, while
  the `/?tomo=<stamp>` load bypassed it and loaded the current bundle.
- Bundle validation: after staging, `isCompleteBundle` requires the manifest
  build/time to match, every listed file to exist and be non-empty, every
  `index.html` asset reference (including the inline App preload) to be in the
  manifest, that every relative JS chunk import (`./name.js`, such as the
  WebLLM `lib-*.js` chunk) exists, and that a JS chunk to contain the manifest
  build string. A failure
  rejects the sync and keeps the old bundle, which covers a download that
  overlaps a live redeploy. `resolveActiveOtaDir` runs the same check on every
  cold start and deletes the stored bundle on failure, falling back to the
  bundled assets so a corrupt OTA cannot cause a persistent white screen.
- The APK's local assets match `dist/`: `version.json` lists 116 files, every
  listed file exists, and the `__APP_BUILD__` / `__APP_BUILD_TIME__` constants
  in the `App` chunk match the bundled `version.json`.
- `android/` is the Capacitor project (`capacitor.config.json`, app id
  `app.tomo.kitchen`).
  - `AndroidManifest.xml`: `allowBackup="false"`,
    `windowSoftInputMode="adjustResize"`.
  - `styles.xml`: light `Theme.AppCompat.Light.NoActionBar`, force-dark off,
    light status bar off.
  - `TomoRemindersPlugin.java` + `TomoReminderReceiver.java`: local reminders
    through `AlarmManager`. Actions schedule and cancel meal reminders (8:00,
    12:30, 18:30) and one cooking timer, request notification permission,
    open the app notification settings (`openNotificationSettings`), and
    reschedule meal alarms after boot (`RECEIVE_BOOT_COMPLETED`). Manifest adds
    `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED`; the plugin is registered
    in `MainActivity`.
  - `TomoDownloadPlugin.java` + `TomoDownloadService.java` +
    `TomoModelStore.java`: the foreground service (type `dataSync`, partial
    wake lock) downloads the model files in Java and shows the progress
    notification. Plugin methods: `start`, `getStatus`, `cancel`, `getBundle`,
    `readChunk` (base64 chunks up to 1 MB), `discard`, plus legacy
    `showProgress`/`complete`/`dismiss`/`isNative`. Files are stored by URL
    SHA-256 under `filesDir/model_store`; only HTTPS URLs are accepted and
    redirects must stay on HTTPS. The service posts a finished/stopped
    notification; `complete` posts the ready notification. Channel
    `tomo_model_download_v2` uses `IMPORTANCE_DEFAULT` with sound off. The
    manifest declares `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC` and
    `WAKE_LOCK`, plus `POST_NOTIFICATIONS` (runtime grant on Android 13+,
    requested before download starts). Called from `src/lib/localModel.js` via
    `src/lib/nativeModelDownload.js` and `src/lib/modelOpfs.js` (no-op on web).
    Registered in `MainActivity`.
  - `TomoUpdaterPlugin.java`: fixed origin; caller origin ignored; every URL
    must start with the origin; same-origin redirects are followed up to 3
    hops and any other host is refused; caps of 512 KB for the manifest, 12 MB
    per file and 80 MB total, at most 400 files; safe path regex plus
    canonical-path check against `dist`; one sync at a time with an
    `AtomicBoolean`. The safe path regex allows letters, numbers, dot,
    underscore, hyphen and slash only, so public asset names must not contain
    spaces.
- App update notice and "Check for updates" live in the Menu drop-down.
  "Update now" (banner or Menu) calls App's `handleApplyUpdate`, which shows the
  full-screen UpdatingScreen with the progress bar, file count and percentage
  while `applyAppUpdate` syncs (the web path waits 450ms so the screen paints
  before reload). If the sync fails, the screen closes and the banner or Menu
  shows the error so the cook can retry. The Menu panel lifts back up on close
  (`.menu-panel-out`, 160ms, transform + opacity).
- `SystemSettings.jsx` holds a draft of the editable prefs and applies them
  only through `onSave` (App's `handleSaveSettings`) when **Save changes** is
  pressed. Model Download/Cancel/Delete, Offline check, Check for updates and
  links apply immediately instead of waiting for Save. It reads the header
  height as `topOffset`, so the panel opens flush under the header stats line
  with a transform/opacity slide (`.menu-panel`, 220ms, origin top). The
  "Android app (APK)" download section is hidden inside the APK; Settings and
  About show `platformName(kind)` and keep "Tomo website" reachable in the APK.
- At `lg` and up the workspace is a fixed `100dvh` shell with the page scroll
  locked; the kitchen `<aside>` and the `#results` section are the only
  scroll containers. On phones the header hides on window scroll down and
  reveals on scroll up with a CSS transform transition; the landing header
  uses the same slide on screens under 640px.
- Notifications: on the web, `reminders.js` checks every 20 seconds while the
  page is open and posts through the Notification API; on Android the native
  plugin schedules `AlarmManager` alarms that fire when Tomo is closed.
  `cookTimer.js` is a shared persisted timer store used by `RecipeDrawer`;
  starting a timer also schedules a native alarm on Android and notifies on the
  web when it ends.

## 9. Public pages

- `Landing.jsx`: hero, interactive kitchen demo (ingredient picture chips +
  random style roll, no fake recipe list), three features, two Ask Nib modes,
  country section, Android install steps, footer. Links to
  `/terms?from=landing`. On phones the header slides away on scroll down and
  returns on scroll up. The full-page hamburger menu plays an exit wipe
  (`landing-menu-out`, 280ms) and item fall before unmounting.
- `Terms.jsx`: adaptive back button. `?from=landing` or a landing referrer
  gives "Back to landing" and "Open Tomo"; otherwise "Back to the app" and
  "About Tomo". Settings links to `/terms?from=app`.
- Menu includes an "Android app (APK)" download section when not running the
  APK. It uses the canonical APK URL
  (`https://github.com/carlotata/TOMO/releases/download/apk/tomo.apk`), the
  same one as the landing page, `version.json` and the `/tomo.apk` redirect.

## 10. Build and deploy notes

- Dev server: `127.0.0.1:5173`. Preview: `127.0.0.1:4173`.
- Vercel serves the Vite `dist` output and hosts `api/chat.js` with
  `GEMINI_API_KEY` in project environment variables.
- `vercel.json` adds security headers: `X-Content-Type-Options`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS and a
  narrow CSP (`frame-ancestors 'none'; base-uri 'self'; object-src 'none'`).
  It also redirects `/tomo.apk` to the `apk` release tag asset and sets CORS for
  `/version.json`, `/assets/*` and `/index.html` for the Android OTA sync.
- Icons: regenerate with `node scripts/make-icons.mjs`; keep
  `docs/nib-provenance.txt` with the generated mascot portrait.

## 11. Security summary

See `SECURITY.md` for full details and known risks. The main controls are:

- Server-only Gemini key; no secret in the browser bundle.
- Rate-limited (minute and daily), size-capped, same-origin `/api/chat` proxy
  with a small native-app origin allowlist.
- Hardened Android OTA plugin and no Android backup.
- Security headers from `vercel.json`.
- Docs are updated in the same commit as any change to these controls.
