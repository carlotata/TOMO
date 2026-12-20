# Tomo project audit

Audit date: 2026-12-19, refreshed 2026-12-20.
Scope: existing repository at `3. Cook from what you have`. No application
code changed by this audit.
Protocol used: `PROJECT_AUDIT.md` (that file is the audit protocol, so this
report lives in its own file).

## 1. Repository snapshot

- Git: branch `main`, tracking `origin/main`, last commit before this change
  `c3ae9d0` (2026-12-20). Remote `https://github.com/carlotata/TOMO.git`.
  (Verified: `git log`, `git status`)
- At this refresh the pure-helper test suite and the L7 static files
  (`public/favicon.ico`, `public/robots.txt`) are already committed. This
  report is committed with the step-split fix in `src/lib/learn.js` and its
  test. (Verified: `git status --short`)
- Packed repo size: 43.37 MiB. (Verified: `git count-objects -vH`)
- Ignored local files stay out of git: `.env.local`, `dist/`,
  `public/tomo.apk`, `.impeccable/`. (Verified: `git check-ignore`)
- Node 25.9.0, npm 11.11.0. (Verified)

## 2. Verified stack and architecture

- React 19, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), plain JSX.
  (Verified: `package.json`, `vite.config.js`)
- Dexie 4 (`dexie ^4.4.7`) for IndexedDB; `@mlc-ai/web-llm ^0.2.89` for the
  on-device model; Capacitor 9 for Android. (Verified: `package.json`)
- One serverless function, `api/chat.js`, plus a dev/preview proxy in
  `vite.config.js` that calls the same handler. (Verified)
- Client routing is a manual pathname switch in `src/main.jsx`
  (`/`, `/app`, `/landing`, `/terms`), no router library. (Verified)
- `npm run build` passes and writes `dist/sw.js` and `dist/version.json`
  (`files: 114`, 77 of them ingredient pictures). (Verified: local build, 6.4 s)
- Service worker precache: 11 entries, no ingredient pictures. Pictures and
  lazy chunks load through the fetch handler on first use. (Verified:
  `dist/sw.js`)
- `npm test` runs Node's built-in test runner (`node:test`, no framework) over
  the pure helpers: 19 tests in `test/helpers.test.js`. No linter and no CI
  workflow. (Verified: `package.json` scripts, no `.github/`)

## 3. Strengths to preserve

- Clear, enforced product boundaries in `AGENTS.md`: exactly two AI modes, no
  bundled recipes, no RAG fallback, no local template answers. Code matches
  (`src/lib/ai.js`, `src/App.jsx`). (Verified)
- Server-only model key with layered abuse controls: same-origin check, native
  origin allowlist, JSON-only, 16 KB body cap, per-IP minute and daily limits,
  30 s upstream timeout (`api/chat.js`). (Verified)
- Security headers and narrow CORS in `vercel.json`; no
  `dangerouslySetInnerHTML` in `src/` or `api/`. (Verified)
- Offline story is real: service worker template with a small shell precache,
  runtime caching for lazy chunks and ingredient pictures, `webllm/*` caches
  preserved (`sw.template.js`, `vite.config.js`). (Verified)
- The APK no longer packs itself: the `tomo-drop-local-apk` plugin deletes
  `dist/tomo.apk` after every build, so the web deploy and the next APK stay
  small. (Verified: build log line, `dist/tomo.apk` absent afterwards)
- Shared state lives in focused hooks: `usePrefs`, `usePantry`, `useCookedLog`,
  `useDailyIdeas`, `useNibChat` (`src/lib/`), so kitchen, recipes and chat
  changes rarely touch the same file. (Verified)
- Android OTA path has unusual care: fixed origin, same-origin redirects only,
  size and file caps, bundle validation, boot fallback
  (`android/.../TomoUpdaterPlugin.java`, `src/lib/updater.js`). (Verified from
  code and docs; not run on a device.)
- Documentation is dense and current: README, PRODUCT, DESIGN, ARCHITECTURE,
  SECURITY and AGENTS agree on modes, storage keys, limits and routes.
  (Verified)

## 4. Findings, by impact

### High

None open.

### Medium

**M3. No CI, no error telemetry, and the tests cover only pure helpers. (Partly
fixed)**
`npm test` now guards `splitAnswer`, `extractLearned`, `parseIdeas`,
`normalizeLearnedRecipe` and `scoreRecipes` (19 tests, all pass). The hooks, the
UI and `api/chat.js` still have no automated check, and there is no `.github/`,
so nothing runs the tests except a person. `AGENTS.md` says the build is the
main check. Residual risk: a helper regression now fails a test, but a UI,
storage or API regression still appears only as odd behaviour. (Verified: test
run, `package.json` scripts, no `.github/`)

### Low

**L3. WebLLM chunk detection depends on a file-name heuristic. (Verified)**
`isWebllmChunk()` in `vite.config.js` treats any chunk named `lib-*` as WebLLM,
and the OTA list filters with the same `/(^|\/)lib-/` regex. It works now
(`dist/assets/lib-*.js`, 6.1 MB). A chunk-name change would silently drop a real
chunk from the OTA files or precache a 6 MB library.

**L4. Quota exposure without an Origin header. (Verified)**
`isSameOrigin()` in `api/chat.js:67` returns `true` when there is no `Origin`
header, so a plain script can call the endpoint. The per-IP limiter applies, and
`SECURITY.md` lists this as a known risk. No change needed unless the app is
promoted publicly.

**L5. Accessibility not verified in a browser. (Unknown)**
`role="dialog"`/`aria-modal` sites and `useFocusTrap` are in place, there is one
shell `inert` binding in `src/App.jsx`, and `src/index.css` has reduced-motion
rules. The Kitchen panel was checked at 390 px and 320 px (no overflow, no
console errors, 48 px controls), but keyboard traps, Escape/Back order and focus
return were not exercised. Not checked.

**L6. Device behaviour is unknown.** WebGPU model download, Android OTA, alarms
and the APK install were not run in this audit. The APK was last synced with
`npx cap sync android`; no build or install was tested. (Unknown)

**L8. Social preview image not confirmed by a live validator. (Unknown)**
`index.html` now has `og:image` and `twitter:image` pointing at
`https://tomokitchen.vercel.app/og-image.png` (1200x630, `summary_large_image`).
The tags were read from the built file; X and Facebook preview tools were not
run, and their caches can keep an old preview.

## 5. Fixed since the first audit

These were findings in the first version of this report. They are fixed, so
they are no longer listed as open work:

- **H1** The APK packed a copy of itself (`assets/public/tomo.apk`, 167 MB).
  Fixed by the `tomo-drop-local-apk` Vite plugin; `dist/tomo.apk` is gone after
  a build.
- **H2** Stale marketing copy in `index.html` ("Today's Original Meal Options",
  instant recipe ideas). Rewritten to the chat-first Tomo description, with
  Open Graph, Twitter and JSON-LD tags that match `PRODUCT.md`.
- **M1** Dead files: `src/lib/match.js`, `public/ingredients/sprite.svg` and
  `scripts/make-ingredient-sprite.mjs` are removed, with docs updated.
- **M2** `src/App.jsx` monolith (was 1,958 lines). State moved into five hooks;
  `App.jsx` is now 1,440 lines. The panels were already lazy chunks.
- **M4** Two lockfiles. Only `package-lock.json` remains; `AGENTS.md` names npm.
- **L1** Two APK download targets. One canonical URL
  (`releases/download/apk/tomo.apk`) is used in the landing page, the Menu,
  `version.json` and `vercel.json`.
- **L2** `.env.example` started with a stray `[TEMPLATE]` line. Removed.
- **L7** The live site had no `/favicon.ico` and no `/robots.txt`. Both were
  404. `public/favicon.ico` is now a 32x32 ICO drawn by
  `scripts/make-icons.mjs` (same Nib pixel grid), and `public/robots.txt`
  allows every crawler and blocks `/api/`. The build copies both to `dist/`.
  (Verified: local build and `npm run preview`; the deployed URLs were not
  checked after this change because nothing was pushed.)
- **M3 (part)** No test runner. `npm test` now runs Node's built-in runner over
  19 pure-helper tests, and `AGENTS.md` and `README.md` name the command. The
  suite found a real bug: `extractLearned` dropped a LEARN object that came
  after a ` ```json ` fence. The step split is fixed too: a text step keeps
  its dot (`Boil it.` stays `Boil it.`), one line with several sentences is
  split after the dot, step numbering is dropped and `3.5` is not split. CI and
  error telemetry stay open.

## 6. Recommended improvements

Small and low risk:

1. Make the WebLLM chunk exclusion explicit (for example a named manual chunk
   plus a build assertion) instead of the `lib-` prefix test (L3).

Larger work, needs approval:

2. Add a light CI workflow that runs `npm test` and `npm run build` on pull
   requests, once a remote workflow is wanted (M3).
3. Keyboard and screen-reader pass over the overlays, chat and recipe drawer,
   with findings recorded in the report (L5).
4. Device pass for the WebGPU download, Android OTA and reminders (L6).

## 7. Proposed sequence

1. L3 manual chunk name and build assertion.
2. Only after approval: CI, then the accessibility and device passes.

Each step is a separate Conventional Commit. No push without a request.

## 8. Open questions

None open. The L7 question (serve `robots.txt` and `favicon.ico`) and the step
split question (keep the dot) are both answered by changes committed with this
report. A step keeps its dot because the dot ends a sentence; only line breaks
and clear numbering separate steps.
