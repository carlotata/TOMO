# Product

<!-- impeccable:product-schema 1 -->

## Platform

web and Android (Capacitor APK and installable PWA)

## Stack

React 19 + Vite 6 + Tailwind CSS 4 (utility-first styling, tokens and shared
classes in `src/index.css`). Client-side only, with one optional Vercel
serverless function (`api/chat.js`) for Online mode. PWA: web app manifest plus
a service worker generated from `sw.template.js` at build so the built app
installs and runs offline. Android: Capacitor wrapper over the built `dist/`.

## Users

Home cooks standing in their kitchen, mostly on a phone in one hand, sometimes
on a laptop on the counter. They have some food at home and need to decide what
to cook tonight. Android phones are the first target.

## Product Purpose

Let a cook pick the ingredients in their kitchen, list what they have for a
random meal, and chat with Nib about what to cook. Nib picks a cooking style,
writes a meal around the real ingredients, and adapts ideas, seasonings and
cooking style to the cook's country. Recipes Nib gives can be saved to the
cook's own list. Success means the cook gets a meal they can make now without
being handed a static recipe catalogue.

## Positioning

A kitchen-first AI cooking helper instead of a recipe library: Tomo knows what
is in the kitchen, rolls a random cooking style when the cook wants a surprise,
and tunes its answers to the cook's country. Nib talks directly to Tomo Cloud
(Online mode) or the downloaded Tomo Model on the device (Offline mode). There
is no bundled recipe set and no keyword retrieval layer.

## Operating Context

Used at home, before cooking, in short sessions, often one-handed on a phone.
The kitchen list, own recipes, saved recipes, settings and chat are kept on the
device between visits. The app shell and local data work with no internet;
Ask Nib needs either a connection or the downloaded Tomo Model.

## Capabilities and Constraints

- Brand name: **TOMO — Today's Original Meal Options**. Mascot and chat host:
  **Nib**, a pixel kitchen sprite.
- 77 ingredients in 9 groups, defined in `src/lib/ingredients.js`. Groups
  include Everyday basics (salt, sugar) and the kitchen includes black pepper,
  vinegar, cooking oil, soy sauce, olive oil, sesame oil, garlic and onion
  (bawang at sibuyas). `public/ingredients/` holds one picture per ingredient
  for the image style (Twemoji CC-BY 4.0 plus simple Tomo-drawn pictograms).
- Kitchen style setting: **Accordion** (grouped folding lists) or **Images**
  (picture tile grid), shown with live sample cards in onboarding and Menu.
  Saved as `prefs.kitchenStyle`. Ingredient group filter uses the custom
  `SelectMenu` combobox, not the native select.
- Cooks can add their own kitchen items (up to 80) and add, edit or delete
  their own recipes in the local recipe editor. "Add everyday basics" ticks
  the common staples in one tap.
- **Randomizer:** a sheet where the cook lists everything they have (or reuses
  the ticked kitchen). Tomo rolls a random cooking style (stir-fry, soup,
  curry, traybake, rice bowl and more) and asks Nib for one meal in that style
  with the ingredients listed. A second section picks one saved recipe (own or
  AI-saved) at random and opens it directly in the recipe drawer.
- **Country-aware cooking:** onboarding asks for the cook's country (guessed
  from the browser language, optional) and Settings can change it. The country
  goes into the Nib prompt so meals, seasonings and cooking style fit home
  cooking from that place.
- **Recipes page:** no bundled recipes. A **Today's ideas** horizontal snap
  rail shows up to five short AI meal ideas for the kitchen and time of day
  (the prompt asks for five; `parseIdeas()` keeps up to six), cached per day in
  `tomo:daily-ideas`; in Offline mode the cook taps "Suggest meals" instead of
  auto-generating so the model is free for chat. "Cook this" asks Nib for the
  full recipe.
  Below are three tabs: **Cooked** (finished meals, newest first, with the date
  and time cooked, from `tomo:cooked-log`), **My recipes** (recipes the cook
  wrote) and **AI recipes** (recipes Nib wrote and saved from chat). Ready
  uncooked recipes show a peach **Pending** badge. Each saved recipe is scored
  against the kitchen (missing count, tally, Have/Need checklist) and tagged My
  recipe or AI recipe. Long-press a recipe row on a phone to open QuickActions
  (Open, I cooked this, Edit, Delete).
- **Ask Nib:** direct chat in exactly two modes. **Online mode**: Tomo Cloud
  (Gemini 3.5 Flash-Lite through `/api/chat`; key stays on the server;
  temperature 0.8, topP 0.95, up to 1,400 output tokens). **Offline mode**: the
  downloaded on-device model through WebLLM, chosen by `prefs.modelTier`:
  **Lite** (default, SmolLM2 360M GGUF, about 270 MB, faster and lighter),
  **Balanced** (Qwen2.5 0.5B GGUF, about 400 MB, everyday mix) or **Full** (Qwen2.5 1.5B GGUF, about 1.0 GB) via native `llama.cpp` in the Android app (APK)
  (Qwen2.5 1.5B, about 1.6 GB, smarter); needs WebGPU; temperature 0.8, topP
  0.95, penalties 0.25 / 0.2, up to 900 tokens, with a short local system
  prompt. Offline answers run as multi-turn chat so the model reuses its KV
  cache between turns: the system prompt holds only country, servings and the
  sprite name, the kitchen and randomizer style travel in the new user turn,
  and the history window grows to 12 turns before dropping to 8 with a fixed
  start. A cached model is warmed in the background while Offline mode is
  idle. Nothing downloads until the cook confirms, and a download can be
  cancelled. Answers give servings, amounts, timed steps and
  what to look out for, and end with a hidden `LEARN:` recipe line. The prompt
  carries the kitchen list, country, usual servings, recent chat and optional
  randomizer style. Every recipe defaults to the cook's usual number of people
  and the amounts scale to it.
  There is **no local RAG or templated answer fallback**: when the selected
  mode cannot answer (offline, no WebGPU, model missing, API error), Nib writes
  a short note that says why and how to fix it. Chat history and settings are
  saved in IndexedDB (Dexie). The proxy enforces per-IP minute and daily
  limits, same-origin checks (plus the native app origins), a 16 KB request
  cap and a 30 s timeout.
- **Cooking timer and reminders:** every recipe drawer has a cooking timer
  (start, pause, resume, +1 min, reset) that survives closing the drawer and
  reloading. Three meal reminders fire at 8:00 AM, 12:30 PM and 6:30 PM: on
  the web while Tomo is open, and on Android through local alarms even when
  Tomo is closed.
- **Menu:** borderless two-line hamburger in the top right of the header
  morphs into an X and opens a top drop-down flush under the header stats
  line. On desktop the app fills the viewport with no page scrollbar; the
  kitchen and recipe panes scroll on their own. It holds profile name, usual servings, country, kitchen
  style samples, answer mode, Tomo Model size with download/cancel/delete,
  save recipes, meal reminders, Android APK, offline check, app updates, About
  Tomo and Terms. Changes are held as a draft and applied only with **Save
  changes**. On phones the header hides while scrolling down and slides back
  when scrolling up. The Menu slides down and lifts back up with transform and
  opacity. The phone tab, open chat and open recipe survive a page reload via
  session storage. "Update now" shows an updating screen with a tomato progress
  bar, file count and percentage while the Android bundle downloads, then
  restarts; a failed or incomplete update shows a short error instead of
  replacing the working app. Boot validates the stored bundle and falls back
  to the bundled app if it is incomplete, and a render or chunk failure shows a
  paper recovery card with Reload Tomo instead of a white screen.
- **Onboarding:** a four-step one-time guide, versioned so returning cooks
  see the new flow once. Step 1: optional name, a servings stepper (how many
  people you usually cook for) and tappable ingredient pictures that seed the
  kitchen. Step 2: country select. Step 3: kitchen
  style with live Accordion / Images sample cards. Step 4: exactly two mode
  cards, model size, a device-check loader with progress, and the save-recipe
  and meal-reminder toggles. There is no "no AI" option. Skip is always
  available, Android Back moves one step back, and Menu has "Replay setup
  guide".
- **Kitchen panel:** Clear all in the header; the app header already shows
  the in-kitchen count. A segmented control switches between **My kitchen**,
  which shows only the cook's items under their groups and is the default, and
  **All ingredients**, the full list. The cook ticks and unticks in place;
  picked chips and tiles carry the basil tint.
- **Routes:** `/` shows the landing page on the first web visit and opens the
  workspace after the cook enters the app once (`tomo:entered-app`); the
  installed Android app always opens the workspace at `/`; `/app` is
  always the workspace; `/landing` is always the landing page
  with a kitchen demo that switches between Accordion chips and Image tiles, a
  style roll, a full-page mobile menu with enter and exit motion, a phone
  header that slides on scroll, the two Ask Nib modes, country section
  and install steps for the separate Android app (APK) plus the website/PWA on
  Android (Chrome) and iPhone/iPad (Safari); `/terms` is Terms and Services with
  an adaptive back button ("Back to landing" when coming from the landing page,
  "Back to the app" when coming from the app).
- No account, no sign-in, no server sync and no cloud backup. The app does not
  use Supabase. Kitchen, recipes, settings and chat stay on the device.
- PWA and Android: installable manifest. The web / installed PWA uses a
  cache-first service worker; the APK does not use the service worker and
  clears any old `tomo-*` cache on boot and update. Precache includes the app
  shell (`/`, `/index.html`, entry JS/CSS, fonts, icons, manifest, Nib
  portrait). Lazy route and panel chunks, the WebLLM chunk, model weights and
  the `/ingredients/*.svg` pictures are not precached; they are cached on first
  use and model weights are never deleted by an app update. The app checks `/version.json` for a newer version number
  and, in the Android app, syncs the new web bundle through the updater
  plugin. When a release needs new Android native code (`nativeMin`), the app
  asks the cook to install the new APK instead. Before the offline model
  downloads on Android, a confirm dialog shows whether notifications are on
  or off and lets the cook allow them. The Android download then runs in a
  native foreground service with a progress notification, so it does not stop
  just because the WebView is in the background. Tomo imports the files into
  the WebLLM cache used for offline answers, showing network progress (0–85%),
  saving progress (85–98%) and loading (98–100%). Switching Lite/Full during a
  download or load cancels the old size and starts the selected one.
- Offline check dialog: tests where Tomo runs (Android app (APK), installed
  web app (PWA), or website in a browser tab), saved files, Tomo Model
  availability and connection status. It lists web app install steps for
  Android (Chrome) and iPhone/iPad (Safari) only outside the APK; in the APK it
  explains that files are bundled with the app.
- Pantry list, custom items, cooked log with timestamps, cooking timer, daily
  ideas and model markers are saved in `localStorage`; chat, saved recipes and
  settings live in IndexedDB.

## Brand Commitments

- Name: Tomo. Short, punchy, not literal; the meaning is the product, not the
  word.
- Mascots: Nib, a tomato-red pixel sprite with a green sprout, shown in the
  masthead, loading splash, welcome chat card, and the Online chat avatar.
  Offline Lite uses Pip, a green pea sprite, Offline Balanced uses Pod, a basil
  pod sprite, and Offline Full uses Pom, a
  tomato-red pumpkin chef sprite. The chat header, avatars, greeting, thinking
  state, source lines and prompts use the active sprite name for the mode.
- The tagline is "Cook from what you have".

## Evidence on Hand

- `src/lib/ingredients.js` and `public/ingredients/`: the kitchen picture set.
- `public/nib.png`: transparent RGBA export of the Nib pixel sprite, built from
  `scripts/make-icons.mjs` (see `docs/nib-provenance.txt`).
- No photos or customer claims exist.

## Product Principles

1. Answer "what can I cook now?" before anything else.
2. Work from the real kitchen list and name what is still missing.
3. A working kitchen tool first: fast to scan, easy to operate in one hand.
4. Keep the conversation natural; do not hand the cook a fixed catalogue.
5. Show the truth about mode and connection: never pretend an answer exists
   when the chosen mode cannot reach a model.

## Accessibility & Inclusion

Keyboard-operable controls, visible focus, WCAG AA contrast for text and
controls, reduced-motion support, and labels for icon-only controls.
(inferred requirement)
