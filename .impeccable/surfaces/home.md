# Surface brief: home (kitchen index)

Mode: Operate
Primary target: `src/App.jsx` (route `/`)
Product: see `PRODUCT.md`.

## Direction contract

THESIS: A pantry-label shell and a ruled recipe index that answer "what can I
cook now?" at a glance. It refuses the soft beige card grid with emoji tiles
that every AI recipe app ships.

OWN-WORLD: Flat tomato-red masthead (#c3300f) with the wordmark "Tomo" in Big
Shoulders Display and the pixel mascot Nib, a white working ground with
sage-grey utility panel (#f2f4ef), ink rules instead of shadows, basil green
(#1d6b46) for "in my kitchen / ready" and deep red (#9d260c) for "still need".
Controls are squared 6px labels, not pills. The recipe list is a ruled index,
not a card grid. Palette is locked.

STORY: The cook ticks ingredients in the kitchen checklist; the recipe index
re-sorts by fewest missing items; each row states the exact missing items and a
tally; opening a row slides in the recipe with Have/Need checklist and method.
Ask Nib, an offline assistant that searches the same 40 recipes on the device,
answers questions, suggests recipes and swaps, and opens recipes from chat.

FIRST VIEWPORT: Phone: tomato masthead with Nib tile, "Tomo", tagline and
status line; below it the kitchen checklist pane and a fixed bottom tab bar
(Kitchen / Recipes / Ask Nib). Desktop: the two-pane tool — a 332px sticky
kitchen checklist with search, and the ruled recipe index headed "Best
matches" with tabs and rows carrying a 52px accent monogram, condensed
uppercase title, a large fraction and a tally of ingredient blocks — plus an
"Ask Nib" button in the masthead.

FORM: Grounded candidate 4, seed: b2af8fe715f2bc55. Code-led build; no comps.
Rebuild revision: Tailwind CSS 4 utilities, brand renamed to Tomo with mascot
Nib, mobile bottom navigation, offline PWA shell, offline RAG chat.

FINISH: unreviewed and undocumented is unfinished; this build ends with the
finish review, the verdict, DESIGN.md, and every shipping raster carrying its
provenance.
