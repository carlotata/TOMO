# AGENTS.md

Read this file before you change anything in Tomo. It is the operating guide
for AI coding agents. Also read `docs/PRODUCT.md`, `docs/DESIGN.md` and
`docs/ARCHITECTURE.md` when your change touches product, visual design or
runtime behaviour.

## Project identity

- Product name: **Tomo**. Tagline: "Cook from what you have".
- Brand mark and chat helpers: **TOMO** keeps its original 16×16 red pixel tomato brand mark (`variant="tomo"` in masthead, splash, and icons). Each answer mode has its own companion sprite in `src/lib/Nib.jsx`: **Nib** (`variant="online"`, default, smooth geometric Jade-Teal vector bot) and **Pom** (`variant="offline"`, 16×16 Roasted Amber pixel pumpkin chef). Names and variant helpers live in `src/lib/characters.js`.
- Landing page (`src/Landing.jsx`): calm cream `#fff9f2` hero with ink ledger gridlines, tomato `HAVE.` slam stamp badge, interactive Dinner Ticket (Nib/Pom toggle, live shelf tally), infinite marquee ribbon, `900px` animated 2-line→X hamburger breakpoint, and logical content-driven section heights.
- App: React 19 + Vite 6 + Tailwind CSS 4 (`@tailwindcss/vite`). Plain
  JavaScript/JSX, no TypeScript. ES modules.
- No backend of our own except one Vercel serverless function: `api/chat.js`.
- Platform: web (PWA) and Android (Capacitor APK). No accounts, no server
  sync, no Supabase in the app.
- Project folder: `3. Cook from what you have` (inside the user's workspace).
- Git remote: `https://github.com/carlotata/TOMO.git`, branch `main`.

## Commands

Run from the project folder. Package manager: **npm**. `package-lock.json` is
the only lockfile; do not add `bun.lock` or another lockfile.

```bash
npm install
npm run dev       # Vite dev server on 127.0.0.1:5173, /api/chat proxy included
npm run build     # production build; emits dist/sw.js and dist/version.json
npm run preview   # preview build on 127.0.0.1:4173
npm test          # node --test "test/*.test.js"; pure helpers only, no browser
node scripts/make-icons.mjs             # regenerate PWA icons (PNG + favicon.ico) and public/nib.png
node scripts/make-ingredient-images.mjs # re-download ingredient pictures
```

There is no linter. `npm test` runs Node's built-in test runner
(`node --test "test/*.test.js"`) over the pure helpers in `test/helpers.test.js`:
`splitAnswer`, `extractLearned`, `parseIdeas`, `normalizeLearnedRecipe` and
`scoreRecipes`. Keep that suite dependency-free; do not add a test framework
unless asked. For code changes, run `npm run build` and fix the cause of any
failure; run `npm test` too when a helper in `src/lib/ai.js`, `src/lib/learn.js`
or `src/lib/scoreRecipes.js` changes.

## Non-negotiable rules

1. **No bundled recipe set and no RAG.** The old 40-recipe file and the local
   retrieval helper are removed. `src/lib/ingredients.js` is the kitchen data:
   77 ingredients in 9 groups, including Everyday basics (salt, sugar) and
   staples such as black pepper, vinegar, cooking oil, soy sauce, garlic and
   onion. Ingredient pictures live in `public/ingredients/` and are built by
   `scripts/make-ingredient-images.mjs` (Twemoji CC-BY 4.0 plus Tomo-drawn
   pictograms). Do not add a recipe data file or a keyword retrieval fallback
   unless the user asks.
2. **Design tokens are locked.** Colours and type tokens live in
   `src/index.css` `@theme` and in `docs/DESIGN.md`. Do not add new hues. Use
   existing tokens and Tailwind or `.ui-*` classes. Follow the "Pantry Label
   Index" style: flat tomato masthead, white ground, ink rules, squared
   controls, no pill shapes, no emoji icons (use `src/lib/icons.jsx`).
   Ingredient pictures are content images, not UI icons. Phone touch targets
   are 48px.
3. **Offline first.** The kitchen, custom items, own and saved recipes,
   settings, cooked log, cooking timer, daily ideas and chat history stay on
   the device and work with no network. `localStorage` holds the pantry, custom
   items, cooked log, timer, daily ideas and model markers; IndexedDB through
   Dexie (`src/lib/db.js`) holds chat, learned recipes and settings. Ask Nib
   needs either a connection (Online mode) or the downloaded Tomo Model
   (Offline mode).
4. **Nib talks directly to the model.** `src/lib/ai.js` builds the system and
   user prompt from the cook's kitchen, country, usual servings, recent chat and optional
   randomizer style. Tomo Cloud (online) and the Tomo Model (on-device) write
   the answer. Do not add a local, templated or keyword answer fallback. If
   the selected mode cannot answer (offline, no WebGPU, model missing, API
   error), Nib says so and tells the cook how to fix it.
5. **Exactly two Ask Nib modes.** `prefs.chatEngine` is `'online'` or
   `'offline'`. Do not add a "no AI" mode or old `forceOffline` / `aiEnabled`
   switches. Old stored prefs are migrated in `normalizePrefs()`.
6. **Secrets stay out of the repo and the browser.** Never commit `.env`,
   `.env.local` or any real key. Do not print or paste secret values in logs or
   replies. The user may ask an agent to write a local key to `.env.local`;
   that is acceptable for the ignored local file, but write it without echoing
   it. Production secrets belong in Vercel env or another host secret store,
   not in the repo. The app reads no `VITE_*` variable; never put a secret in
   one. `GEMINI_API_KEY` belongs on the server (Vercel env or local `.env.local`
   used by the Vite proxy).
7. **Hosted Supabase changes need permission.** The app no longer uses
   Supabase, but old hosted tables may still exist. Before anything changes in
   the hosted Supabase project, explain in plain words what will change and
   wait for the user's OK. This includes `db pull --remote`, `db push --remote`,
   config pushes and SQL table/row changes. Preview with `--dry-run` first
   where supported.
8. **Do not ask for secrets in chat.** If a secret is needed, point the user
   to the Vercel dashboard or Google AI Studio and ask them to add it to
   `.env.local` or Vercel themselves.
9. **Accessibility and motion.** Keep keyboard controls, visible focus,
   `aria-label`s on icon-only buttons, dialogs with `role="dialog"` and
   `aria-modal`, Escape and Back to close, `inert` on the covered shell, and
   reduced-motion support. Use CSS motion only; do not add animation libraries.
10. **Do not touch local tool state.** `.impeccable/questions/` is ignored local
    state. `node_modules/`, `dist/` and `.env*` (except `.env.example`) stay ignored.
11. **Keep the docs in sync on every change.** When code, environment
    variables, routes, API limits, Android config or deploy config change,
    update the affected `.md` files in the same commit: `README.md`,
    `docs/ARCHITECTURE.md`, `SECURITY.md`, `docs/PRODUCT.md`, `docs/DESIGN.md`
    and this file. Do not let the docs describe an old state.

## App behaviour to preserve

- Routes: `/` renders `src/Landing.jsx` on the first visit, then renders
  `src/App.jsx` (the workspace) after the cook enters the app once
  (`localStorage` key `tomo:entered-app`, set by every "Open Tomo" / "Launch
  Tomo" link). `/app` always renders the workspace; `/landing` always renders
  the landing page; `/terms` renders `src/Terms.jsx`. All three are lazy chunks
  switched in `src/main.jsx`. Onboarding, KitchenPanel and
  RecipeList are lazy chunks inside the workspace. `/` and `/app` preload the
  `App` chunk with a small inline script injected by the `tomo-sw` plugin;
  `/landing` and `/terms` skip it, and `/` preloads it only when
  `tomo:entered-app` is set or the page runs inside the native Android app.
  The installed Android app always opens the workspace at `/` (native sets
  `tomo:entered-app=1` and skips first-visit landing); the landing page stays
  reachable at `/landing`. The onboarding screen renders alone on first
  run and the workspace mounts after it closes. `index.html` holds the initial
  splash (`#boot-splash`), which paints before JS and is removed by
  `src/main.jsx` once React paints the route fallback. `vercel.json` rewrites
  `/app`, `/app/*`, `/landing` and `/terms` to `/index.html`.
- Onboarding (`src/Onboarding.jsx`): a four-step one-time flow, versioned by
  `ONBOARDING_VERSION` in `src/lib/db.js` (currently 3). A cook sees it when
  `prefs.onboardingVersion !== ONBOARDING_VERSION` or `!prefs.onboarded`, so
     existing local profiles see the new guide once. Step 1: optional name, a
   servings stepper (people you cook for, 1 to 12) and tappable ingredient
   picture picks that seed the kitchen. Step 2: country
  (guessed from the browser language) with a custom SelectMenu. Step 3:
  kitchen style with two live sample cards (Accordion / Images). Step 4: only
  "Online mode only" / "Download offline Tomo Model",
  a device-check loader with progress, and the "Save recipes Nib writes" and
  "Meal reminders" toggles. The offline card is disabled with a reason when
  WebGPU or the model is unavailable. Skip is always visible. Android Back
  moves one step back. Menu has "Replay setup guide" (sets
  `onboardingVersion: 0`).
- Kitchen (`src/components/KitchenPanel.jsx`): two styles from
  `prefs.kitchenStyle`: `accordion` (grouped folding lists) and `images`
  (picture tiles from `public/ingredients/`). Two views in a segmented
  control: **My kitchen** (the default when the kitchen has items) lists only
  the ticked items under their groups, and **All ingredients** lists the full
  catalogue. A search or the group filter always looks at the full list. An
  empty kitchen starts on All ingredients. Selected chips use a basil tint and
  inset ring (no solid green check chip). Custom items, add-everyday-basics
  shortcut, search, SelectMenu group filter, Randomize button and Ask Nib
  button.
- Randomizer (`src/components/Randomizer.jsx`): pre-filled with the ticked
  kitchen (or editable by hand), rolls a random cooking style as a preference
  using only the listed ingredients (plus water), or picks one saved recipe
  (preferring ready-to-cook recipes when kitchen items are ticked) at random
  and opens its drawer.
- Recipes page (`src/components/RecipeList.jsx`): Today's ideas rail (five AI
  meal ideas for the day, cached in `tomo:daily-ideas`, with Cook this), then
  only saved recipes split into three tabs: **Cooked** (marked cooked, newest
  first, with date and time from `cookedLog`), **My recipes**
  (`source: 'own'`, added by the cook) and **AI recipes** (`source: 'tomo'`,
  saved from Nib answers). Ready uncooked recipes show a peach **Pending**
  badge; finished rows show a basil Cooked stamp. Each row shows a My recipe /
  AI recipe tag. Long-press (520ms, cancelled by 10px movement) opens
  `QuickActions` (Open, I cooked this, Edit, Delete). Empty states have no
  duplicate action buttons; the header holds Add recipe and Randomize. Match rules: with anything
  ticked, sort by fewest missing, then most in-kitchen, then original order;
  with nothing ticked keep the original order.
- Workspace (`src/App.jsx`): phone bottom nav (Kitchen / Recipes / Ask Nib),
  desktop two-pane layout (360px kitchen column + results). Header has a
  borderless hamburger icon (no box) and the desktop Ask Nib button. The
  hamburger opens `SystemSettings` as a top drop-down attached under the
  measured header height, not a bottom sheet. The header measurement reruns
  when onboarding closes and the workspace mounts, so the first Menu open
  hangs under the header too. The Menu drops with a transform/opacity
  slide (`menu-panel`, 220ms) and lifts back up on close (160ms). Any render
  or lazy-chunk failure renders the paper error card with a Reload Tomo button
  (`AppErrorBoundary` in `src/main.jsx`) instead of a white screen. The error
  card names the Android app (APK) only in the APK; web users are told to
  update or reinstall the website. Header hides on scroll down and
  slides back on scroll up. The phone tab, open chat and open recipe drawer are
  kept in `sessionStorage` (`tomo:mobile-tab`, `tomo:chat-open`,
  `tomo:active-recipe`) so a reload stays on the same page. Kitchen, Recipes
  and Today's ideas loading fallbacks are full-size skeletons of the real
  panels, cards, tabs and rows, not short placeholder boxes. Settings use
  draft state and apply only on **Save changes**. No bundled recipe set.
  Overlays use history Back and Escape; the shell is `inert` while one is open.
- Recipe drawer (`src/components/RecipeDrawer.jsx`): spec table, sticky bottom
  cooking timer dock from `src/lib/cookTimer.js` (start, pause, resume, +1m,
  reset; scoped to the open recipe; adaptive to timed Method steps with
  active-step highlight and next-step shortcut; in-app Web Audio chime + native
  alarm with sound on Android; survives reloads), have/need checklist, numbered
  method, and the Cooked panel showing the saved date and time after logging.
- Ask Nib flow: pick the provider from `prefs.chatEngine`. Online mode uses
  Tomo Cloud when the browser is online; Offline mode uses the Tomo Model when
  WebGPU is available and the model is cached. Prompt includes kitchen names,
  country, usual servings, recent messages and randomizer style. The chat
  UI uses the matching sprite and name for the mode: Nib online and Pom
  offline. Past replies stay locked to the sprite that wrote them when switching modes. In Offline mode the kitchen list and
  randomizer style travel in the new user turn, so ticking an item does not
  change the system prompt and reset the KV cache. Recipe answers state servings
  and detailed steps with times, amounts, heat, doneness and what to look out
  for. Messages save to IndexedDB only. Nib may add up to 2 hidden `LEARN:`
  recipes in an answer; `splitAnswer()` hides them from the first LEARN marker
  onward while streaming, and `extractLearned()` brace-matches the JSON even if
  it is inline or spans lines. They save locally in IndexedDB (`learned`) when
  `prefs.learnRecipes` is on. A Stop button aborts the stream. Today's ideas
  use `IDEAS_SYSTEM`, `buildIdeasPrompt()` and `parseIdeas()` (compact JSON
  array, salvage of complete objects if truncated). The prompt asks for five
  ideas; `parseIdeas()` keeps up to six valid objects. Automatic idea fetching
  runs only in Online mode while connected; in Offline mode the cook taps
  "Suggest meals" so generation does not warm or reset the model before chat.
  Kitchen tiles, recipe rows and chat messages are memoized; long rows and
  messages use `content-visibility: auto` (`.ui-cv-row`, `.ui-cv-message`);
  heavy overlays mount only when opened and their chunks preload after idle.
- Default online model is `gemini-3.5-flash-lite` (override with
  `GEMINI_MODEL`). `api/chat.js` streams plain text from Gemini with
  temperature 0.8, topP 0.95 and 1400 output tokens (enough for detailed steps
  plus LEARN). Native builds call `https://tomokitchen.vercel.app/api/chat`;
  the server allows the Capacitor origins through CORS. `vite.config.js` runs
  the same handler as a dev proxy.
- On-device model (`src/lib/localModel.js` + `src/lib/nativeLlm.js` + `TomoLlmPlugin.java`):
  Native Android `llama.cpp` via `net.ladenthin:llama-android:6.0.0` (`arm64-v8a`,
  minSdk 28, no WebGPU/WebLLM). Single GGUF (`Q4_K_M`) model: **Pom**
  (`Qwen2.5-1.5B-Instruct-Q4_K_M`, about 1.0 GB). On web/PWA, Offline
  mode reports `android-only` and Online mode works normally. Delete asks for
  confirmation in Chat settings and Menu and deletes only the targeted model.
  WebGPU is required; local generation uses temperature 0.8, topP 0.95,
  frequency penalty 0.25, presence penalty 0.2 and 900 tokens, with a short
  `localSystemPrompt()` so the steps and the hidden LEARN recipe line fit.
  Local answers send true multi-turn messages (`buildLocalMessages()`), with
  the exact raw assistant reply saved on local messages so WebLLM can reuse
  its KV cache between turns. `localSystemPrompt()` holds only country,
  servings and the active character name. The local history window grows to
  12 turns (6 exchanges), then drops to 8 with a fixed start for three
  exchanges so the prompt prefix matches between trims and WebLLM keeps its
  KV cache. Chat UI updates while streaming are throttled
  to 50 ms to keep the main thread free for WebGPU. The stream uses one
  resettable watchdog timer (first token 120s, next token 60s), not a timer per
  token. When Offline mode is active and the selected model is cached,
  `useLocalModel` warms the engine in an idle callback after mount (never
  starting a network download). WebGPU is checked only when Offline mode is
  active or the onboarding
  model step opens (`useLocalModel(tier, enabled, warm)`). Nothing downloads until
  the user confirms in onboarding, Menu or Chat settings; download works on
  web and Android and has a Cancel button
  (`cancelDownload()`) and Delete model. Download state is tracked with a
  completion marker plus the model cache (OPFS backend on both web and
  Android). `localModel.js` builds the `MLCEngine` itself and calls
  `reload(id)`, so cancel, delete and timeouts call `unload()` to abort the
  fetch and stop cache writes. A new load or delete waits for an abandoned
  load to settle first. The download timer is 15 minutes without progress (not
  60s) because WebLLM reports progress per shard. Delete unloads the engine and
  refuses only while a real download is running. On Android, every download
  first opens `src/components/DownloadConfirm.jsx`. It checks the real
  notification permission (`getDownloadNotificationPermission()`), shows
  whether notifications are on or off, and offers Allow notifications / Open
  settings (`TomoReminders.openNotificationSettings`) plus Start download. On
  web the download starts at once. On Android the network download runs in
  the native `TomoDownloadService` foreground service (type `dataSync`, partial
  wake lock, progress notification) in Java, not in WebView JS. It writes the
  model files under `filesDir/model_store` keyed by the SHA-256 of each URL.
  When the WebView is active, `localModel.js` reads the saved files through the
  `TomoDownload` plugin in 1 MiB chunks (`.modelOpfs.CHUNK_SIZE`, matching the
  plugin's read limit) and copies them into the WebLLM OPFS cache
  (`src/lib/modelOpfs.js`). Progress is mapped so the bar never stalls at 99%:
  native network 0–85%, OPFS import 85–98%, model load 98–100%. WebLLM then
  loads from OPFS with no second
  network download. If the app was in the background when the service
  finished, `modelCached()` imports the bundle on the next open, with its own
  saving progress. Switching between Lite, Balanced and Full while a download or load is
  running cancels the old model (`cancelStaleDownload`), waits for it to
  settle, unloads the old engine, and starts the selected size; progress for
  the other size is hidden. Onboarding lifts the picked size into `App`
  (`onboardingTier`) so checking, downloading and the hook all follow the
  guide's choice. Delete also cancels the service and removes the native copy.
  The download state has `downloading` and `loading` phases; every model UI
  treats both as busy. `nativeMin` is 1.3.2 (1.3.2: exact-alarm permission and non-exported reminder receiver; the start call writes the first status itself and
  JS ignores an empty status for 15 s, so the first download no longer fails
  at once; Android also needs `startForeground()` before any `stopSelf()`). The offline model runs in a Web Worker (`src/lib/llm.worker.js`) with a main-thread fallback
  because older APKs lack these plugin methods.
  The WebLLM chunk is lazy and not
  precached by the service worker.
- Social preview: `index.html` carries the Open Graph and Twitter tags for
  `https://tomokitchen.vercel.app/` and points at
  `public/og-image.png` (1200x630, `summary_large_image`). The image is drawn
  from the real fonts and ingredient pictures by
  `perf-reports/make-og-image.mjs`; the harness is a local scratch file, so
  commit only the PNG. The image is not precached and not part of the OTA list.
- PWA: `public/manifest.webmanifest`; `sw.template.js` is filled with the
  app shell (static import closure of the entry and workspace `App` chunks),
  fonts by the `tomo-sw` Vite plugin during
  build and emitted as `dist/sw.js`, with `dist/version.json` (`version`,
  `nativeMin`, `build`, `buildTime`, `apkUrl`, full asset `files`). `version`
  and `__APP_VERSION__` come from `package.json` `version`; `nativeMin` comes
  from `package.json` `nativeMin` (defaults to `version`). Bump `version` (and
  the Android `versionName` / `versionCode`) for a release so users get the
  update notice only for a real new version. Raise `nativeMin` when a change
  needs new Android native code; old APKs then get the APK prompt instead of
  an over-the-air web bundle. `version.json` `files` lists every built JS/CSS
  asset, including the lazy WebLLM `lib-*.js` chunk (the Android OTA serves
  only the downloaded bundle, so a missing chunk breaks offline mode). Precache includes `/`,
  `/index.html`, icons, manifest, Nib portrait and shell assets. Lazy
  route and panel chunks (Landing, Terms, Onboarding, KitchenPanel, RecipeList,
  overlays), the WebLLM library and the `/ingredients/*.svg` pictures are not
  precached; the fetch handler caches them on first use (the kitchen caches
  the pictures when it first opens). The worker deletes only old `tomo-*` caches; `webllm/*` stays.
  `src/main.jsx` registers it only in production on the web (`!native`). Do not
  manually create `public/sw.js`. The APK does not use the service worker.
  Native boot unregisters any old worker and deletes `tomo-*` caches (keeping
  `webllm/*`). In `sw.template.js`, a worker running on `localhost` (the
  Capacitor origin) clears its `tomo-*` caches and unregisters itself on
  activate and does not intercept fetch. This stops a cached `/` from an old
  APK from hiding an OTA update.
- Icon asset names use hyphens, not spaces (`sweet-potato.svg`), because the
  Android OTA updater's safe path regex rejects spaces.
- Updates (`src/lib/updater.js`): compare the running `__APP_VERSION__` with
  `version` in `/version.json` (live origin in the APK). A newer version
  shows the update notice; the same version does not, even after a new deploy
  with a new build stamp. If a manifest has no `version` field, the old
  `build` / `buildTime` compare is used. On Android the app also reads the
  installed APK version with `TomoUpdater.getAppVersion` and compares it with
  `nativeMin`; when the APK is too old (or has no `getAppVersion` method), the
  notice and Menu show an **Install** / **Download new Android app** link
  instead of **Update now**, because an over-the-air sync only replaces web
  files and cannot add native code. Menu > About Tomo shows the current
  version. Web updates the service worker and removes
  `tomo-*` caches before reload. Android first clears any `tomo-*` cache and
  unregisters old service workers. That worker was the real update bug: old
  APKs registered the cache-first worker on `https://localhost`, and it served
  the previous `/index.html` after the OTA sync (a redirect was not the cause;
  `/index.html` returns 200; a simulation of the plugin download loop saved all
  116 files from live `version.json` with a matching `App` build constant).
  Android then calls `TomoUpdater.syncUpdate` with the fixed origin. The plugin
  reports live progress (`phase`, `filesDone`, `filesTotal`, `bytes`,
  `percent`) through `TomoUpdater.getProgress()`. The UpdatingScreen polls it
  every 150ms and shows a tomato progress bar, "N of M files" and the
  percentage; the manifest phase is indeterminate. Before a bundle replaces
  the active one, `isCompleteBundle` checks the manifest build/time, that
  every listed file exists, that every asset `index.html` points at is in the
  manifest, that every relative JS chunk import (`./name.js`, for example the
  WebLLM `lib-*.js` chunk) exists, and that a JS chunk contains the manifest
  build. A bundle that
  fails (for example, downloaded while the live site redeployed) stays out and
  the sync shows an error. Boot re-checks the active bundle and falls back to
  the bundled assets if it is missing or mismatched, so a broken OTA cannot
  leave a white screen. The plugin switches the local server to the new bundle
  with `hostFiles`, persists a pending-restart flag and restarts the activity
  instead of loading `/?tomo=<stamp>` directly, so an old worker cache cannot
  serve the previous index; `MainActivity` checks the flag on launch and
  foreground return and uses the same query on cold start. The JS fallback after sync is a cache-busting
  `location.replace('/?tomo=<stamp>')` after 3s, never a plain reload that an
  old worker could answer with a stale index. The Android
  plugin follows same-origin redirects up to 3 hops and refuses any redirect
  to another host. A failed sync shows an error in the update banner or Menu
  instead of failing silently.
- Terms (`src/Terms.jsx`): the back button is adaptive. `/terms?from=landing`
  or a landing referrer shows "Back to landing" and "Open Tomo"; coming from
  the app shows "Back to the app" and "About Tomo".
- Notifications and timers: `src/lib/reminders.js` handles three meal
  reminders (8:00 AM, 12:30 PM, 6:30 PM) and recipe timer alerts. Web uses the
  Notification API and a 20-second minute checker while the app is open
  (`tomo:meal-reminder-fired` stops duplicate firing). Android uses the
  `TomoRemindersPlugin` Capacitor plugin with `AlarmManager` and
  `TomoReminderReceiver`; the manifest declares `POST_NOTIFICATIONS` and
  `RECEIVE_BOOT_COMPLETED`. `src/lib/cookTimer.js` is the shared persisted
  timer (`tomo:cook-timer`).
- Direct Android APK: Capacitor wraps the built `dist/` with
  `capacitor.config.json` and the `android/` project. Build with
  `JAVA_HOME="$HOME/.jdks/jbr-21.0.11"`
  `ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"` `./gradlew assembleDebug --no-daemon`
  in `android/`. Copy `android/app/build/outputs/apk/debug/app-debug.apk` to
  `public/tomo.apk` (gitignored). The `tomo-drop-local-apk` Vite plugin
  deletes `dist/tomo.apk` after every build, so the next APK and the web deploy
  do not carry a copy of the APK. One canonical APK URL is used everywhere
  (landing page, Menu, `version.json` and the `/tomo.apk` redirect):
  `https://github.com/carlotata/TOMO/releases/download/apk/tomo.apk`. Do not use
  the `latest` path; a newer release without the APK would break it. The
  landing page keeps the release page as a fallback link. Upload each new APK
  to the `apk` release tag. Keep the manifest (`allowBackup="false"`, `adjustResize`,
  `SCHEDULE_EXACT_ALARM`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`,
  `WAKE_LOCK`), light theme (`styles.xml`), EdgeToEdge with system-bar
  insets injected as `--sa-*` CSS variables (before first paint via URL params),
  and `TomoUpdaterPlugin` hardening (fixed origin, URL prefix, same-origin
  redirects only, size and file caps, safe paths, single sync).

## Promo video

The 30-second vertical promo lives in `video/` and is separate from the app.
It uses Remotion and Tailwind: scenes in `video/src/scenes/`, colours and type
in `video/src/theme.ts`, audio cues in `video/src/AudioTrack.tsx`. The voice
over, sound effects and music come from `video/scripts/make-audio.mjs` and
`video/scripts/make-vo.mjs` (Google speech voice for the voice-over; no key).
Render with `cd video && npm run render`; the result is
`video/out/tomo-promo.mp4`. `video/scripts/capture-screens.mjs` makes the README
screenshots from the running dev server. The video copies of `nib.png`, the
fonts and ingredient pictures are static snapshots, so update them by hand if
the app assets change.

## Data and integrations

- Ingredient groups and ids: `src/lib/ingredients.js` (77 in 9 groups). `ingredientImage(id)` returns the per-ingredient file `/ingredients/<slug>.svg` so it works in `<img>` on every route and in the offline cache.
- Country list: `src/lib/countries.js`.
- Recipe schema: `id`, `title`, `description`, `emoji`, `accent`, `category`,
  `time`, `serves`, `level`, `ingredients`, `steps`. The UI uses an accent
  monogram, not the emoji.
- IndexedDB database name: `tomo`, Dexie version 3. Stores: `messages`
  (`id, createdAt, synced, threadId`), `threads` (`id, updatedAt`, legacy),
  `learned` (`id, createdAt`) and `settings` (`key`). Settings key `prefs`
  shape: `{ chatEngine, chatStyle, kitchenStyle, country, profileName,
  servings, learnRecipes, mealReminders, modelTier, onboarded,
  onboardingVersion }`. `modelTier` is `'lite'` or `'full'`. `servings` is the
  cook's usual number of people (1 to 12, default 2), cleaned by
  `clampServings()` in `src/lib/servings.js`, and it sets the default servings
  in every prompt. Chat is a single local thread
  (`threadId: 'main'`); Clear chat history removes every saved message. Chat
  settings open in a sheet inside the chat panel.
- Platform clarity (`src/lib/platform.js`): `isNativeApp()` (Capacitor or
  `capacitor:` / Android WebView localhost) is the single native check, shared
  by `main.jsx`, `App.jsx`, `Landing.jsx`, `SystemSettings.jsx`,
  `ChatSettings.jsx` and `Onboarding.jsx`. `platformKind()` returns `'apk'`
  (Android app installed from the APK), `'pwa'` (the website installed to the
  home screen as a web app) or `'web'` (the website in a browser tab);
  `platformName(kind)` gives the matching label. Settings, Offline check, the
  update notice, error card, download copy and landing page use these words
  so the website/PWA and the separate Android APK are never confused. Offline
  check hides the PWA install steps in the APK and explains that the APK bundles
  its own files.
- `localStorage` keys: `cook-from-what-you-have:pantry`,
  `cook-from-what-you-have:custom-items`, `tomo:cooked-log` (maps recipe id
  to ISO cooked time; legacy `tomo:cooked-ids` is migrated once and removed),
  `tomo:cook-timer`, `tomo:daily-ideas`, `tomo:meal-reminder-fired`,
  `tomo:entered-app`, and `tomo:model-ready:<modelId>` markers. Session keys
  (`sessionStorage`): `tomo:mobile-tab`, `tomo:chat-open`, `tomo:active-recipe`.
- Supabase is not used by the app. There is no `src/lib/sync.js` and no
  Supabase package; the legacy schema and migrations were removed. Do not
  reintroduce a Supabase client without the user's request.
- No account, no sign-in, no cloud backup. Do not add claims of sync or
  accounts to the UI or docs.

## Supabase rollout state (legacy)

- Hosted project: `zztqyfpqgcquzeiwbyde` (`https://zztqyfpqgcquzeiwbyde.supabase.co`).
- Earlier migrations created backup, thread, auth/family and recipe tables in
  the hosted project. The current app does not touch them.
- Local `.env.local` may still hold old Supabase values plus
  `GEMINI_API_KEY` and `GEMINI_MODEL`. Never commit it and never echo values.
- Before any hosted change, explain it in plain words and wait for the user's
  OK. Do not run `db pull --remote` without the user's OK.
- Do not store private data in the old tables while their policies remain
  public. See `SECURITY.md`.

## Security checks after a change

- Run `npm run build`.
- Run `git grep -n -E 'AIza[0-9A-Za-z_-]{20,}|sb_secret_[A-Za-z0-9_-]{10,}|service_role'`
  on tracked files and `git log --all -p | grep` for secrets before pushing.
- After a build, check `dist/` does not contain the Gemini key, a Supabase key
  or any local secret value. The WebLLM library has its own internal `AIza...`
  token string; that is not our key.
- Do not remove the controls in `api/chat.js` (same-origin check plus native
  origin allowlist, JSON only, 16 KB body cap, 15 requests per IP per minute,
  200 per IP per day, 30 s upstream timeout) or the headers in `vercel.json`
  without replacing them. Keep the native CORS allowlist narrow.
- Update `SECURITY.md` with any new control, risk or next step.

## Git workflow

- Commit style: Conventional Commits with scope, one feature or fix per
  commit, so changes can be reverted one by one:
  `type(scope): short summary` (for example `feat(ai): ...`,
  `fix(android): ...`, `docs(agents): ...`).
- **No AI attribution in commits.** Never add `Generated with Codebuff`,
  `Co-Authored-By: Codebuff`, `codebuff-team` or any other agent trailer to
  commit messages. The user asked for these to be removed from history.
- Do not make bulk commits that mix unrelated changes. Do not push unless the
  user asks. When asked to push, push `main` to `origin`.
- Keep `.env.local` ignored and verify no secret is staged before committing.

## Communication

- Reply briefly and in plain English. Use short sentences and common words.
- Explain what changed, what was checked, and what was not checked.
- End a task with what is still needed from the user, if anything.

