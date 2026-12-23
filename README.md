<div align="center">
  <img src="public/nib.png" alt="Nib, the Tomo kitchen sprite" width="140" />
  <h1>Tomo</h1>
  <p><strong>Cook from what you have.</strong><br />
  Tick your kitchen. Roll a random meal. Ask Nib.</p>
  <p>
    <img alt="React 19" src="https://img.shields.io/badge/React-19-c3300f?style=flat-square" />
    <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6-16211b?style=flat-square" />
    <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-1d6b46?style=flat-square" />
    <img alt="PWA offline" src="https://img.shields.io/badge/PWA-offline-c3300f?style=flat-square" />
    <img alt="Android APK" src="https://img.shields.io/badge/Android-APK-1d6b46?style=flat-square" />
    <img alt="Gemini 3.5 Flash-Lite" src="https://img.shields.io/badge/Gemini-3.5_Flash--Lite-16211b?style=flat-square" />
  </p>
</div>

Tomo is a kitchen-first cooking helper for home cooks. Pick the ingredients you
already have (accordion list or picture tiles), or list what you have for a
random meal. Tomo rolls a cooking style and **Nib**, the tomato-red pixel
sprite, writes one meal around your list. Nib chats with you directly in
Online mode (Tomo Cloud) or Offline mode (downloaded Tomo Model), tuned to your
country. There is no bundled recipe catalogue and no local keyword search.

## Screens

Two builds of the same app, side by side: the website / installed web app
(PWA) in a browser, and the separate Android app (APK). The kitchen demo uses
image tiles.

| Web app | Android app |
| --- | --- |
| ![Tomo web app](docs/screenshots/web.png) | ![Tomo Android app](docs/screenshots/android.png) |

## Promo video

### 16:9 Widescreen Walkthrough

[`video/out/tomo-mograph-v2-16x9.mp4`](video/out/tomo-mograph-v2-16x9.mp4) (`16:9` motion-graphics walkthrough):

<video src="https://github.com/carlotata/TOMO/raw/main/video/out/tomo-mograph-v2-16x9.mp4" controls width="720"></video>

Download: [tomo-mograph-v2-16x9.mp4](https://github.com/carlotata/TOMO/raw/main/video/out/tomo-mograph-v2-16x9.mp4)

### 30-second vertical promo

A 30-second vertical video (`1080x1920`, 30 fps, 900 frames) lives in
[`video/out/tomo-promo.mp4`](video/out/tomo-promo.mp4). It uses the Remotion
scenes in `video/src/scenes/`, the real Nib sprite and ingredient pictures, a
voice-over, sound effects and a music bed.

<video src="https://github.com/carlotata/TOMO/raw/main/video/out/tomo-promo.mp4" poster="docs/assets/screens/tomo-poster.png" controls width="320"></video>

Download: [tomo-promo.mp4](https://github.com/carlotata/TOMO/raw/main/video/out/tomo-promo.mp4)

### Mobile web recording

A short screen recording of the mobile web app (exact 1:1, not a rendered mockup):

<video src="https://github.com/carlotata/TOMO/raw/main/video/out/tomo-mobile.mp4" controls width="320"></video>

Download: [tomo-mobile.mp4](https://github.com/carlotata/TOMO/raw/main/video/out/tomo-mobile.mp4)

```bash
cd video
npm install
npm run audio   # rebuild the voice-over, sound effects and music
npm run dev     # open Remotion Studio
npm run render  # write out/tomo-promo.mp4
```

`npm run audio` rebuilds the voice-over (`video/scripts/make-vo.mjs`, Google
speech voice, no key), the sound effects and the music bed. It needs a network
connection for the voice.

## At a glance

| | |
| --- | --- |
| **Kitchen** | 77 ingredients in 9 groups, including Everyday basics (salt, sugar) and staples such as black pepper, vinegar, cooking oil, soy sauce, garlic and onion (bawang at sibuyas). Accordion or image tiles. Plus your own items. Saved on this device. |
| **Randomizer** | List everything you have (or reuse your ticked kitchen). Tomo picks a random cooking style and Nib writes one detailed meal in that style. You can also pick one of your saved recipes (your own or AI-saved) at random. |
| **Ask Nib** | Two modes only. **Online mode**: Nib asks Tomo Cloud. **Offline mode**: Pom uses the downloaded Tomo Model on the device. Offline chat sends real multi-turn messages so the model reuses its KV cache for faster replies. Answers give servings, amounts, timed steps and what to look out for, and end with a hidden recipe line. Each mode needs its source (internet or model); when it cannot answer, Nib or Pom says why and how to fix it. No RAG fallback. |
| **Country** | Set in onboarding or Menu. Nib adjusts meals, seasonings and cooking style to home cooking from your country. |
| **Servings** | Tell Tomo how many people you usually cook for (1 to 12, default 2) in onboarding or Menu. Every recipe defaults to that number, and the amounts scale to it. |
| **Recipes** | No bundled recipes. Today's ideas rail (five AI meal ideas requested, up to six parsed, cached for the day) plus three tabs: **Cooked** (finished meals with date and time), **My recipes** (yours) and **AI recipes** (saved from Nib). Ready meals show a peach Pending badge until cooked. Long-press a row for quick actions. Scored against your kitchen. |
| **Tomo Model** | On-device GGUF model in the Android app (APK) via native `llama.cpp`: **Pom** (Qwen2.5 1.5B, about 1.0 GB). Download, Cancel, or Delete (with confirmation) in onboarding, Menu, or Chat settings. |
| **Timers and reminders** | Each recipe has a cooking timer with pause, resume, +1 minute and reset, saved across reloads. Three meal reminders (8:00 AM, 12:30 PM, 6:30 PM) work on web while Tomo is open and on Android with local alarms even when Tomo is closed. |
| **Menu** | Borderless two-line hamburger in the header opens a top drop-down flush under the header stats line. Profile name, servings, country, kitchen style samples, answer mode, model size, save recipes and meal reminders, and the APK link where relevant (hidden in the APK). Settings save with **Save changes**. Model Download, Cancel, retry and Delete act at once; Offline check, Check for updates and About Tomo links are separate actions. On phones the header hides while scrolling down and slides back when scrolling up; on desktop the kitchen and recipes panes scroll inside a fixed viewport. "Update now" shows an updating screen with a progress bar and percentage while the new files download, then restarts, and a short error if it cannot finish. Android update sync validates the downloaded bundle before switching and falls back to the bundled app if the stored bundle is incomplete; a render or chunk failure shows a Reload Tomo recovery card instead of a white screen. Android update sync follows safe same-origin redirects. The Menu slides down and lifts back up on close with transform and opacity. |
| **Offline** | Installable PWA and Android APK. The web / PWA uses a cache-first service worker; the APK serves its own files and clears any old `tomo-*` cache so updates show the new bundle. Kitchen, saved recipes, cooked log, timers, settings and chat history work with no network. Chat needs Online mode or the downloaded model. |
| **Data** | No account and no sign-in. Kitchen, recipes, cooked log, settings, timer and chat stay on the device. |
| **Routes** | `/` landing on the first web visit, then workspace after the first "Open Tomo"; the installed Android app always opens the workspace · `/app` workspace · `/landing` landing page · `/terms` Terms and Services (adaptive back button). Phone tab, open chat and open recipe survive a reload. |

## How it works

```mermaid
flowchart LR
    A["1. Tick your kitchen<br/>77 ingredients + your own"] --> B["2. Roll a meal<br/>random style + your list"]
    B --> C["3. Nib writes a meal<br/>country + kitchen aware"]
    A --> D["3. Ask Nib<br/>chat about anything"]
    C --> E["4. Save recipes<br/>score against kitchen"]
    D --> E

    style A fill:#eaf3ec,stroke:#1d6b46,color:#16211b
    style B fill:#ffffff,stroke:#16211b,color:#16211b
    style C fill:#fff9f2,stroke:#c3300f,color:#16211b
    style D fill:#eaf3ec,stroke:#1d6b46,color:#16211b
    style E fill:#f2f4ef,stroke:#16211b,color:#16211b
```

### Ask Nib answers

Nib talks directly to the chosen model. The prompt carries the kitchen list,
your country, recent chat and any randomizer style.

```mermaid
flowchart TD
    Q["Message or Randomizer roll"] --> MODE{"Mode?"}
    MODE -- "Online mode" --> ON{"Online?"}
    ON -- yes --> GEM["Tomo Cloud (Gemini)<br/>through /api/chat"]
    ON -- no --> NOTE["Short note:<br/>connect or switch mode"]
    MODE -- "Offline mode" --> SUP{"Android APK and<br/>Tomo Model cached?"}
    SUP -- yes --> LLM["Tomo Model (llama.cpp GGUF)<br/>on this device"]
    SUP -- no --> NOTE
    GEM -- ok --> DONE["Answer<br/>optional saved recipe"]
    GEM -. error .-> ERR["Short note:<br/>try again or switch mode"]
    LLM -- ok --> DONE
    LLM -. error .-> ERR

    style GEM fill:#fff9f2,stroke:#c3300f,color:#16211b
    style LLM fill:#eaf3ec,stroke:#1d6b46,color:#16211b
    style NOTE fill:#f2f4ef,stroke:#16211b,color:#16211b
    style ERR fill:#f2f4ef,stroke:#16211b,color:#16211b
    style DONE fill:#16211b,stroke:#16211b,color:#fff9f2
```

## Quick start

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. On the web, `/` shows the landing page on the
first visit and the workspace after you enter once; `/app` opens the workspace
directly. The landing page is always at `/landing` and Terms is at `/terms`.
The installed Android app opens the workspace at `/`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server and `/api/chat` proxy. |
| `npm run build` | Build for production and generate `dist/sw.js` and `dist/version.json`. |
| `npm run preview` | Serve the production build on `127.0.0.1:4173`. |
| `npm test` | Run the pure-helper tests with `node --test` (no framework). |
| `node scripts/make-icons.mjs` | Regenerate the PWA icons (PNG and `favicon.ico`) from Nib. |
| `node scripts/make-ingredient-images.mjs` | Refresh `public/ingredients/*.svg`. |

There is no linter. `npm run build` is the main check. `npm test` runs Node's
built-in test runner over the pure helpers in `test/`: answer and idea
parsing, hidden LEARN recipes, learned-recipe cleaning and recipe matching.

## Environment

Copy `.env.example` to `.env.local` and fill values yourself. Never commit
`.env.local` or paste secrets into chat. A local `.env.local` holds the
server-only Gemini key. Treat that file as secret.

| Variable | Where | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | server | Server-only. Set in `.env.local` or Vercel env. Never use `VITE_`. |
| `GEMINI_MODEL` | server | Optional. Defaults to `gemini-3.5-flash-lite`. |

The app reads no `VITE_*` variable. `VITE_*` values are visible to anyone who
loads the page, so never put a secret key or database password in one.

## Project map

| Path | Role |
| --- | --- |
| `src/App.jsx` | Workspace (lazy chunk): kitchen, saved recipes, randomizer, Ask Nib flow, settings, onboarding gate. |
| `src/Landing.jsx`, `src/Terms.jsx` | Landing page at `/landing` and Terms at `/terms`. |
| `src/Onboarding.jsx` | Four-step one-time guide: kitchen picks and name, country, kitchen style with samples, answer mode and model size with toggles. |
| `src/components/` | Kitchen panel, randomizer, saved recipe list with Today's ideas, recipe drawer with timer, recipe editor, confirm dialog, QuickActions long-press sheet, SelectMenu, KitchenStylePicker. |
| `src/lib/ChatPanel.jsx`, `ChatSettings.jsx`, `SystemSettings.jsx` | Ask Nib chat, mode and model settings, top drop-down Menu with draft Save. |
| `src/lib/ai.js`, `src/lib/learn.js` | Prompt building, answer split and saved recipe parsing. |
| `src/lib/ingredients.js`, `src/lib/countries.js` | Kitchen data and country list. |
| `src/lib/gemini.js`, `api/chat.js` | Online path and server proxy. |
| `src/lib/localModel.js`, `useLocalModel.js`, `nativeLlm.js` | Native Android `llama.cpp` Tomo Model (Pom · Qwen2.5 1.5B GGUF download, cancel, delete, load and token streaming). |
| `src/lib/platform.js`, `src/lib/characters.js` | Platform detection/labels (`apk` / `pwa` / `web`) and the Nib / Pom sprite helpers. |
| `src/lib/reminders.js`, `src/lib/cookTimer.js` | Meal reminders, native Android notifications and the shared recipe timer. |
| `src/lib/db.js` | IndexedDB storage (Dexie) and prefs migration. |
| `src/lib/usePrefs.js`, `usePantry.js`, `useCookedLog.js`, `useDailyIdeas.js`, `useNibChat.js` | Workspace state hooks: settings, kitchen, cooked log, Today's ideas and the Ask Nib chat. |
| `src/lib/updater.js`, `sw.template.js` | Offline service worker (precaches the app shell only), update check and Android OTA sync. |
| `src/lib/OfflineCheck.jsx` | Offline self-check, platform label (APK / installed PWA / browser tab) and web app install steps (hidden in the APK). |
| `src/index.css` | Locked design tokens, shared classes, self-hosted fonts and metric-matched fallback faces. |
| `public/ingredients/` | Ingredient pictures (Twemoji CC-BY 4.0 + Tomo pictograms). |
| `public/` | Manifest, icons, `favicon.ico`, `robots.txt`, Nib portrait. |
| `android/` | Capacitor Android project. |

## Android APK

The `android/` project wraps the built `dist/` with Capacitor. Build it with
JDK 21 and the local Android SDK:

```bash
npx cap sync android
cd android
JAVA_HOME="$HOME/.jdks/jbr-21.0.11" \
ANDROID_HOME="$LOCALAPPDATA/Android/Sdk" \
./gradlew assembleDebug --no-daemon
```

Copy `android/app/build/outputs/apk/debug/app-debug.apk` to `public/tomo.apk`
(gitignored). The build removes that file from `dist/` again, so the next APK
and the web deploy do not carry a copy of the APK. The landing page and the in-app Menu link to the
GitHub Releases APK. The APK is debug-signed. Online mode works in the APK by
calling `https://tomokitchen.vercel.app/api/chat`; the server allows the
Capacitor origins through CORS.

## Supabase status

The app no longer uses Supabase: there is no account, sign-in, family kitchen
or sync code, and the Supabase packages are removed. The legacy schema and
migrations were removed from this repo. Hosted tables may still exist in the
hosted project `zztqyfpqgcquzeiwbyde` but the app does not read or write them.
Do not store private data there; the old policies are public. Any hosted
change needs the user's OK first. See `SECURITY.md`.

## Security

- Never commit `.env.local` or real keys.
- The Gemini key stays server-side in `api/chat.js`. The proxy accepts JSON
  POST only, rejects cross-origin browser calls except the Capacitor app
  origins, caps the body at 16 KB, limits each IP to 15 requests per minute and
  200 per day per warm serverless instance, caps output at 1,400 tokens, and
  times out upstream calls.
- `vercel.json` sends security headers on every response.
- Read `SECURITY.md` for the full list, known limits and next steps.

## Docs

| File | For |
| --- | --- |
| `docs/PRODUCT.md` | Product purpose, users, capabilities and brand rules. |
| `docs/DESIGN.md` | Locked colours, type, layout, components and motion. |
| `docs/ARCHITECTURE.md` | End-to-end runtime flows and integrations. |
| `AGENTS.md` | Rules and handoff notes for AI coding agents. |
| `SECURITY.md` | Security controls, secrets rules, known risks and next steps. |
