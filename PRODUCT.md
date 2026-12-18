# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React 19 + Vite + Tailwind CSS 4 (utility-first styling, tokens in
`src/index.css` `@theme`). Client-side only. PWA: web app manifest plus a
service worker (`public/sw.js`) so the built app installs and runs offline.
(inferred from the existing project and the rebuild request)

## Users

Home cooks standing in their kitchen, mostly on a phone in one hand, sometimes
on a laptop on the counter. They have some food at home and need to decide what
to cook tonight. (inferred from the project name and the recipe data)

## Product Purpose

Let a cook tick the ingredients they already have, then show the 40 bundled
simple recipes sorted by how few ingredients are missing. An on-device helper,
Nib, answers questions about the recipes in plain language without a network
connection. Success means the cook finds a meal they can make now, or sees that
they are one item away.

## Positioning

Pantry-first matching plus a fully offline recipe assistant: every recipe is
scored against the real kitchen, the results name the exact missing items, and
the chat retrieves and answers from the same local recipe set with no server.

## Operating Context

Used at home, before cooking, in short sessions, often one-handed on a phone.
The kitchen list is kept in the browser between visits. It must keep working
with no internet once loaded or installed.

## Capabilities and Constraints

- Brand name: **TOMO — Today's Original Meal Options**. Mascot and chat host:
  **Nib**, a pixel kitchen sprite.
- 40 recipes in `src/data/recipes.js`, each with id, title, description, emoji,
  accent, category, time, serves, level, ingredients and steps.
- 46 ingredients in 8 groups, defined in `src/lib/ingredients.js`.
- Match logic: count missing ingredients, rank by fewest missing, then by
  coverage; filter by All / Cook now / 1–2 missing.
- Ingredient search in the kitchen panel; recipe sheet with ingredient
  checklist (Have / Need) and numbered method.
- Mobile layout: bottom tab bar (Kitchen / Recipes / Ask Nib); desktop keeps the
  kitchen sidebar, the recipe index, and Ask Nib as a right-side panel.
- Loading state: a boot splash with the Nib sprite while fonts load, and a
  thinking bubble while the assistant composes an answer.
- Ask Nib chat: hybrid answers. `src/lib/rag.js` always retrieves the recipe
  cards (keyword scoring, intent filters, swaps, pantry-aware) and writes the
  plain recipe answer. The wording can come from Gemini 3.5 Flash-Lite when online
  through the server proxy `/api/chat` (key stays on the server), or from an
  optional on-device model through WebLLM when the cook turns it on (SmolLM2
  360M on phones, about 210 MB; Qwen2.5 1.5B on larger screens, about 870 MB;
  needs WebGPU and never downloads until the cook asks). Any error falls back to
  the plain answer, which is always one tap away. The online proxy enforces a
  per-IP rate limit, same-origin checks and a 16 KB request cap. Chat history
  and settings are saved in IndexedDB (Dexie); "Stay offline only" skips
  Gemini.
- Routes: `/` is a landing page with a "Launch Tomo" link; `/app` is the
  workspace (see `vercel.json` rewrites).
- Optional cloud backup: when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
  are set, unsynced messages and the kitchen state go to Supabase (schema in
  `supabase/schema.sql`); local IndexedDB is always the first copy. Device ids
  separate rows for guests.
- Optional Google sign-in: users can sign in with Google or continue as a guest.
  Signed-in users can create or join a family kitchen, share a pantry, chat
  with family, and export the recipe book.
- PWA: installable manifest and a cache-first service worker. Offline works in
  the browser after the first load and in the installed app. Lazy chunks (the
  on-device model library, the Supabase client) are not precached.
- Offline check: "Offline check" button in the masthead opens a dialog that
  tests, on the device, the installed-app mode, the saved files, and the local
  recipe helper, then lists install steps for Android (Chrome) and iPhone and
  iPad (Safari).
- Pantry list saved in `localStorage`.
- No backend, no accounts. The recipe data file is source content and must stay
  intact.

## Brand Commitments

- Name: Tomo. Short, punchy, not literal; the meaning is the product, not the
  word.
- Mascot: Nib, a tomato-red pixel sprite with a green sprout, shown in the
  masthead, loading splash, empty/welcome chat state, and the chat avatar.
- The recipe data file owns the title "Cook from what you have" as the tagline.

## Evidence on Hand

- `src/data/recipes.js`: the 40 recipes.
- `public/nib.png`: transparent RGBA export of the Nib pixel sprite, built from `scripts/make-icons.mjs` (see `public/nib-provenance.txt`).
- No photos or customer claims exist.

## Product Principles

1. Answer "what can I cook now?" before anything else.
2. Name what is missing, never hide it.
3. A working kitchen tool first: fast to scan, easy to operate in one hand.
4. Keep the seeded recipe and ingredient data unchanged.
5. Nothing in the core loop needs a network: recipes, matching, and the
   assistant all run on the device.

## Accessibility & Inclusion

Keyboard-operable controls, visible focus, WCAG AA contrast for text and
controls, reduced-motion support, and labels for icon-only controls.
(inferred requirement)
