---
name: Tomo
description: Pantry-first cooking app with offline assistant; brand colours are fixed.
colors:
  primary: "#c3300f"
  primary-deep: "#9d260c"
  ink: "#16211b"
  ink-deep: "#101812"
  ink-soft: "#3b463e"
  ink-mute: "#4d5951"
  ink-placeholder: "#56625a"
  line: "#d7ddd6"
  line-strong: "#c5cdc4"
  paper: "#ffffff"
  panel: "#f2f4ef"
  basil: "#1d6b46"
  basil-deep: "#175a3a"
  basil-tint: "#eaf3ec"
  basil-tint-hover: "#e0eee3"
  tally-line: "#8a978d"
  cream: "#fff9f2"
  cream-soft: "#ffe7da"
  scrim: "rgb(12 22 17 / 0.55)"
  drawer-shadow: "rgb(8 16 12 / 0.45)"
typography:
  display:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "42px"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "0.015em"
  display-phone:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "0.012em"
  figure:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "38px"
    fontWeight: 800
    lineHeight: 0.85
    letterSpacing: "0.01em"
  figure-sm:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 0.85
    letterSpacing: "0.01em"
  heading:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "0.015em"
  heading-phone:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "0.015em"
  title:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.012em"
  title-phone:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.012em"
  status-figure:
    fontFamily: "Big Shoulders Display, Big Shoulders Fallback, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "19px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.02em"
  body:
    fontFamily: "Schibsted Grotesk, Schibsted Fallback, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Schibsted Grotesk, Schibsted Fallback, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  meta:
    fontFamily: "Schibsted Grotesk, Schibsted Fallback, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "Schibsted Grotesk, Schibsted Fallback, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.08em"
  label-sm:
    fontFamily: "Schibsted Grotesk, Schibsted Fallback, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.08em"
rounded:
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "10px"
  xxl: "14px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "14px"
  lg: "18px"
  xl: "26px"
  xxl: "36px"
components:
  chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  chip-selected:
    backgroundColor: "{colors.basil-tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  tab:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  tab-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cream}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  recipe-row:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "16px 10px"
  recipe-row-ready:
    backgroundColor: "{colors.basil-tint}"
    textColor: "{colors.ink}"
    padding: "16px 10px"
  stamp:
    backgroundColor: "transparent"
    textColor: "{colors.basil}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  search:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "48px"
  chat-bubble-user:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cream}"
    rounded: "{rounded.xl}"
    padding: "10px 14px"
  chat-bubble-assistant:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "10px 14px"
  bottom-nav-item:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-mute}"
    typography: "{typography.label-sm}"
    padding: "6px 8px"
    height: "56px"
---

# Design System: Tomo

## Component rules

Shared classes in `src/index.css` (`ui-page`, `ui-panel`, `ui-heading`, `ui-title`, `ui-title-sm`, `ui-title-lg`, `ui-label`, `ui-body`, `ui-btn-primary`, `ui-btn-secondary`, `ui-btn-cream`, `ui-btn-cream-outline`, `ui-icon-btn`, `ui-input`, `ui-avatar`, `ui-chip`, `ui-link`, `ui-spinner`) set one padding, type and colour rule per element type. Use them before adding one-off utility strings. Phone controls have a 48px minimum touch target (`min-h-12` and 48px icon buttons and inputs) for Android; they tighten slightly from `sm` up (44px buttons and 40px chips). Page gutters are 16px on phones and 24px from `sm`; panels use 16px / 20px padding. Safe-area utilities (`pt-safe`, `pb-safe`, `px-safe`) keep content clear of notches and gesture bars.

## Overview

**Creative North Star: "The Pantry Label Index"**

Tomo borrows the visual language of a well-ordered pantry shelf: a flat
tomato-red label band carries the name and the mascot, and the working area
below is a clean white ruled index. It is a tool first. Colour does real work:
red owns the shell and the "need" state, basil green owns selection and "ready
to cook", and ink rules separate rows without cards.

**Palette is fixed.** The colour tokens below are locked for this project. Do
not add new hues; use existing tokens and their alpha tints.

**Key Characteristics:**
- Flat red masthead, white ground, sage-grey utility panel.
- Condensed uppercase display type for titles and figures; one grotesque for UI text.
- Ruled index rows and a numbered kitchen checklist instead of cards and pills.
- One signature data mark: the ingredient tally beside a large fraction.
- Nib, a pixel-sprite mascot, appears in the masthead, splash, chat avatar and welcome card. Offline mode swaps the chat sprite to Pom (pumpkin chef with tall toque), drawn on a distinct 16×16 pixel grid in the locked palette.
- Styling is Tailwind CSS 4 utilities with tokens declared in `@theme` in `src/index.css`.
- Motion is pure CSS keyframes and transitions; `prefers-reduced-motion: reduce` turns it off.

## Colors

Committed tomato-red shell over a white working ground, with basil green for progress and deep red for missing items. Locked.

### Primary
- **Tomato** (#c3300f): masthead field, text selection, brand mark, send button, active mobile tab.
- **Tomato Deep** (#9d260c): "Still need" text, text links, header "Ask Nib" button text.

### Secondary
- **Basil** (#1d6b46): selected chips, "Cook now" stamp, filled tally blocks.
- **Basil Deep** (#175a3a): hover on selected chips.
- **Basil Tint** (#eaf3ec): ready recipe rows; hover #e0eee3.

### Neutral
- **Ink** (#16211b): primary text, rules, selected filter tab, user chat bubble.
- **Ink Deep** (#101812): monogram initials on accent tiles.
- **Ink Soft** (#3b463e) and **Ink Mute** (#4d5951): body and metadata text.
- **Ink Placeholder** (#56625a): input placeholder text.
- **Paper** (#ffffff) and **Panel** (#f2f4ef): working ground and utility panel.
- **Line** (#d7ddd6) and **Line Strong** (#c5cdc4): row rules, input and chip borders.
- **Tally Line** (#8a978d): hollow tally block outline.
- **Cream** (#fff9f2) and **Cream Soft** (#ffe7da): text on red; mascot tile ground.
- **Scrim** (rgb(12 22 17 / 0.55)) and **Drawer Shadow** (rgb(8 16 12 / 0.45)): drawer overlay layer.

## Typography

**Display Font:** Big Shoulders Display (700, 800), self-hosted WOFF2 in `src/assets/fonts`.
**Body Font:** Schibsted Grotesk (400–700), self-hosted WOFF2 in `src/assets/fonts`.

Type ramp in use: 11, 12, 13, 14, 15, 19, 24, 26, 30, 34, 38, 42 px (Tailwind
`--text-label` … `--text-hero` tokens). Display titles use leading 1.05–1.08
and tracking 0.02em so letter shapes are not clipped. Labels use tracking
0.08em. Body copy uses line-height 1.5 and `text-pretty`; headings use
`text-balance`.

### Hierarchy
- **Display** (800, 42px desktop / 34px phone, line-height 0.92, tracking 0.015em, uppercase): wordmark, page titles, drawer title.
- **Heading** (700, 30px desktop / 26px phone, line-height 0.95, uppercase): panel and results headings.
- **Title** (700, 26px desktop / 24px phone, line-height 1, uppercase): recipe row titles.
- **Figure** (800, 38px desktop / 30px phone, tabular): match fraction; method numerals at 30px.
- **Status figure** (800, 19px, tabular): masthead status numbers and chat suggestion titles.
- **Body** (400, 15px, line-height 1.5): descriptions, chat bubbles, method; max-width 60ch.
- **Body small** (400, 14px, line-height 1.45): phone descriptions, hints, notes.
- **Meta** (500, 13px): time, serves, level, type, labels, chat input helper.
- **Label** (700, 11–12px, tracking 0.07–0.08em, uppercase): group headings, "Still need", spec terms, tags, bottom navigation.

## Layout

Mobile-first Tailwind layout.

- Base (phone, 360–430px): masthead, then one pane at a time (Kitchen or Recipes) with a fixed 56px bottom tab bar (Kitchen / Recipes / Ask Nib) and safe-area padding.
- From 640px (sm): larger paddings, wider masthead type, row meta label visible.
- From 1024px (lg): two-pane workspace inside a fixed viewport shell (`100dvh`, page never scrolls), 360px full-height kitchen checklist plus fluid results with a 32px gap; the kitchen column and the recipe column each scroll on their own; bottom bar hidden; "Ask Nib" button in the masthead opens the chat drawer.
- Recipe drawer is full-screen on phones and 560px on sm and up.
- Chat panel is full-screen on phones and 440px on sm and up.
- The Menu (system settings) is a top drop-down: it opens flush under the header stats line at the measured header height, full width on phones and 440px wide on sm and up with its right edge aligned to the page content, with a scrim below the header only. The header is measured again after onboarding closes and when the Menu opens, so the panel never covers the header on the first open. It slides out of the header line with a transform and opacity animation (`menu-panel`, 220ms ease-out), never a bottom sheet.
- Offline check dialog: 560px max width, bottom sheet on phones.
- Content column max-width 1240px with 16px phone / 24px larger side padding.
- Light colour scheme only (`color-scheme: light`), app-styled status bar on Android.

## Elevation & Depth

Flat surfaces divided by rules. Only drawers and sheets carry a shadow
(`-24px 0 48px -24px rgb(8 16 12 / 0.45)` or a soft sheet shadow) so they read
above the scrim (`rgb(12 22 17 / 0.55)`).

## Shapes

Corners from one radius scale (2, 4, 6, 8, 10, 14 px): 6px on chips, tabs,
check boxes, segmented controls; 8px on search, buttons, inputs and icon
buttons; 10px on chat bubbles; 14px on recipe monograms and panels; 4px on the
ready stamp and count badges; 2px on tally blocks. Pills are not used.

## Components

- **Masthead:** sticky tomato field. Row one: Nib sprite in a cream tile, "Tomo" wordmark and the short tagline, with one borderless two-line hamburger icon (no box or border, `aria-label="Open menu"`) that morphs into an X with a transform-only rotation, and a soft cream tint on hover (no bright fill), plus the desktop "Ask Nib" button. On phones the header hides on scroll down and slides back on scroll up with a 300ms `cubic-bezier(0.23, 1, 0.32, 1)` transform; on desktop it stays in place. Row two: a three-column stats strip for In kitchen, Saved meals and Meals cooked, in cream with display figures, plus a skip link to recipes. Offline check and updates live in the Menu.
- **Chat header:** active mode sprite and name (Nib for Online, Pom for Offline), "Ask Nib / Ask Pom" title and a live status line (TOMO ONLINE · Tomo Cloud / TOMO ONLINE · no connection / TOMO OFFLINE · Pom / TOMO OFFLINE · Pom · model not downloaded), then two square icon buttons: Chat settings and Close. Settings open in a sheet inside the panel, never inline in the message list.
- **Chat settings sheet:** segmented control for Answer mode (Online mode / Offline model), the Tomo Model row (model name, size, Download button, progress bar, Delete model), chat style (Bubbles or Plain), a current-mode line, and "Clear chat history" with a confirm dialog. Keep controls squared (rounded-md), not pills. Copy explains that each mode needs its source (internet or model) and there is no fallback answer.
- **Kitchen panel:** heading with Clear all, a two-part view switch ("My kitchen" is the default and lists only the cook's picked items under their groups; "All ingredients" lists the full catalogue) built like the Recipes tabs, search field, group select, custom item add, and the ingredient list in one of two styles from `prefs.kitchenStyle`: **Accordion** (folding group rows with text chips) or **Images** (3-column picture tiles from `public/ingredients/`, 92px minimum, monogram tile for custom items). Picked chips and tiles use a basil tint with a 1px inset basil ring and ink text, never a solid green block or floating check badge. Includes "Add everyday basics" when the kitchen is empty, a primary "Randomize a meal" button (shuffle icon) and a secondary "Ask Nib" button.
- **Randomizer sheet:** 520px max width, bottom sheet on phones. Header with shuffle icon, "Randomize dinner" and the country line. Textarea "List everything you have", "Use my ticked kitchen" link, basics hint panel, and an "Or pick from your saved recipes" section with a "Pick a saved recipe (n)" button that opens one of the cook's saved recipes at random. Cancel and "Roll a meal with Nib" buttons. Rolling closes the sheet and opens Ask Nib with the rolled style.
- **Menu (top drop-down):** header "Menu" (no Close button; the scrim, Escape and Android Back close it), scrollable body and a sticky footer with "Everything is saved." or error text plus a full-width **Save changes** button (disabled until a draft differs). Body: profile name, a servings stepper (people you cook for, 1 to 12), country (searchable `SelectMenu`), kitchen style sample cards (`KitchenStylePicker`), answer mode segmented control, Tomo Model size radio cards (Lite · about 380 MB, Full · about 1.6 GB) with download/import progress bar, Cancel, retry and Delete model, save-recipes toggle, meal reminders toggle, an "Android app (APK)" download section (hidden while running the APK, with platform wording for website/PWA), Offline check, App updates, and About Tomo with Replay setup guide, Tomo website and Terms links (`/terms?from=app`), plus the current platform label. Settings fields save with **Save changes**; model actions, Offline check, Check for updates and links act immediately. Square switches, not pills. "Update now" shows a full-screen paper status screen with Nib, "Updating Tomo", a squared 8px tomato progress bar (striped indeterminate while checking the manifest; determinate with "N of M files" and a percentage while downloading; 100% while restarting) and a short keep-open note. A failed update closes the screen and shows the error. Any boot or chunk failure shows the paper recovery card (Nib, "Tomo could not start", Reload Tomo) instead of a white screen.
- **Chips (ingredient toggles):** 48px minimum on phones, 40px from sm; 1px border, white ground; pressed is basil tint with a 1px inset basil ring, ink semibold text and no check icon (`aria-pressed`). Custom kitchen items use the same chip plus a small remove control.
- **Search and inputs:** 48px tall on phones, 44px from sm, 1px border, white ground; focus shows an ink border and 1px ring; placeholder #56625a on white; 16px text on phones to stop iOS zoom.
- **SelectMenu (`src/components/SelectMenu.jsx`):** custom accessible combobox/listbox used for country and ingredient group, with a drawn chevron, optional search field, checked option, ink active border, 48px rows and panel styling that matches the ruled index (no native select chrome).
- **Recipes page tabs:** three-tab segmented control (Cooked / My recipes / AI recipes) with counts, squared corners, ink active state. Each tab has a short empty state with no duplicate action buttons (Add recipe and Randomize live once in the section toolbar). Recipe rows carry a My recipe or AI recipe tag, a peach **Pending** badge when ready and uncooked, and a basil **Cooked** stamp plus date/time in the Cooked tab. Long-press opens the QuickActions sheet (Open recipe, I cooked this!, Edit recipe, Delete recipe).
- **Today's ideas rail:** heading with bulb icon and "New ideas" link, horizontal snap-scroll cards (76–270px wide, edge-to-edge bleed with padded snap), title, short why line, time/serves meta, ingredient line and "Cook this" button; skeleton while loading and a "Suggest meals" prompt when empty.
- **Signature component, the tally:** one 10px block per recipe ingredient; filled basil when the ingredient is in the kitchen, hollow with a #8a978d outline otherwise. It is paired with the fraction and never appears without it.
- **Recipe drawer:** accent top band (8px), accent-tinted head, spec table, a ruled **Cooking timer** panel (display clock, Start, Pause/Resume, +1 min, Reset, running/paused/done status), Have/Need checklist with drawn boxes, numbered method, Edit/Delete for saved recipes, and a Cooked panel that shows the logged date and time after marking. Closes on Close button, Escape, or scrim click; focus moves to Close.
- **Recipe editor and confirm dialog:** sheet forms with labelled inputs and a clear Save/Cancel pair; destructive actions ask first in a 420px confirm dialog.
- **Ask Nib panel:** chat drawer (440px on sm and up) with the active sprite avatar (Nib online, Pom offline), live status line, Chat settings button, welcome card (sprite portrait, optional greeting by name, intro, starter prompts), user and assistant bubbles (or plain style), a source line under each answer (Tomo Cloud · online, Pom · Tomo Model · on this device, active sprite name) locked to the sprite that wrote each reply, a short notice when a mode cannot answer, generated recipe cards with "Add to Recipe Book", a thinking state with animated sprite, and an input with send button (square Stop button while a model streams). There is no plain-answer toggle and no recipe-search suggestion list. Closes on Close button, Escape, or scrim click.
- **Onboarding:** full-screen four-step guide with a tomato header (Nib tile, "Step 1 of 4", four tally blocks, Skip button) and a fixed footer action bar above the safe area. Step 1 (Kitchen): Nib, display headline, optional name, a squared servings stepper ("People you cook for", − / +, 1 to 12, default 2), and a 3-column grid of tappable ingredient picture tiles with check badges. Step 2 (Country): globe tile, searchable SelectMenu and a "What changes" ruled panel. Step 3 (Style): two live sample cards showing Accordion and Images kitchens (`KitchenStylePicker`). Step 4 (Mode): exactly two radio cards, "Online mode only" and "Download offline Tomo Model"; the offline card shows a disabled state and reason when WebGPU or the model is unavailable; a device-check loader runs while WebGPU and the model are checked; model size radio cards (Lite / Full) and two switches (save Nib recipes, meal reminders) follow. Content scrolls in the middle; the footer holds Back and Continue / Download and start cooking / Start cooking. Android Back moves one step back; 48px controls; safe areas respected.
- **Landing page (`/` on first visit and `/landing`):** same tomato masthead with Nib tile, Terms link (`/terms?from=landing`) and "Open Tomo" cream button on sm and up; on phones a borderless hamburger opens a full-page tomato menu that wipes down from the top with staggered rising display links (Escape/Close dismiss, scroll locked, focus moves to Close). Display headline "Cook from what you have", short intro, "Launch Tomo" and "Download Android APK" buttons; an interactive kitchen demo with an Accordion / Images style toggle (picture tiles use `/ingredients/<slug>.svg`), ingredient toggles and a "Roll a style" button that shows a random cooking style (no fake results); a ruled three-step index (tomato numerals 01–03, sage icon tiles); a two-mode Ask Nib section (Online mode only / Download offline Tomo Model, both with notes and limits); a country section; a "Website and Android app" install section that explains the website/PWA (Chrome and Safari steps) and the separate Android app (APK) with its own steps; footer with the app link, Terms and Services and Report a problem.
- **Terms page (`/terms`):** tomato header with Nib, a Back link and "Open the app"; plain ruled sections for use, no account and local data, Online mode and the AI provider, Offline Tomo Model, acceptable use, changes and contact, and food icon credit. The primary back button is adaptive: "Back to landing" with "Open Tomo" when `/terms?from=landing` or a landing referrer, otherwise "Back to the app" with "About Tomo".
- **Offline check dialog:** opened from the Menu. Shows where Tomo runs (Android app (APK), installed web app (PWA), or website in a browser tab), then rows for saved for offline, Tomo Model and connection, a verdict block (basil tint when ready, sage panel otherwise), and a "Run check again" button. Outside the APK it shows web app install steps for Android (Chrome) and iPhone and iPad (Safari); inside the APK it explains that the APK bundles its own files and uses the Android app wording.
- **Loading state:** full-screen boot splash with animated Nib sprite, wordmark, and six tally blocks filling in sequence while fonts load. Route and panel Suspense fallbacks are full-size layout skeletons that match the real containers: page header/hero for Landing, Kitchen panel layout, Recipes ideas rail and rows, and ideas rail cards.
- **Bottom navigation (phones):** three 56px buttons, active item in tomato, `aria-current="page"`.
- **Update banner:** cream/ink bar fixed above the bottom nav with "Update now" (or "Get APK" when the installed APK is older than `nativeMin`) and dismiss, shown when `/version.json` reports a newer app or website version. Its wording names the Android app (APK) or the Tomo website. Menu > About Tomo shows "Tomo version X.Y.Z" and the platform label.
- **Download confirm dialog:** shown on Android before an offline model download starts. It checks the notification permission and shows "Notifications are on" (basil) or "Notifications are off" with Allow notifications / Open settings buttons. The copy says the download runs in the background and asks the cook to keep notifications on for progress, with a short note about background activity on some phones, and Cancel / Start download.
- **Icons:** one inline SVG set (`src/lib/icons.jsx`), 20px grid, 1.8 stroke. The mascot is a pixel-grid SVG (`src/lib/Nib.jsx`) plus one transparent RGBA PNG export of the same grid (`public/nib.png`, built by `scripts/make-icons.mjs`).

## Motion

- Drawer slide-in: 300ms `cubic-bezier(0.23, 1, 0.32, 1)` with scrim fade 200ms; sheet rise for dialogs.
- Landing mobile menu: full-page clip-path wipe 460ms `cubic-bezier(0.77, 0, 0.175, 1)` with staggered link rise (55ms steps). Closing plays a faster 280ms wipe back up with items falling away (160ms) and the foot fading (140ms); reduced-motion fallback closes at once.
- Menu drop-down: transform and opacity only (`.menu-panel`: `translateY(-12px) scaleY(0.96)` to rest, 220ms, origin top) with header-height attachment; closing lifts back up (`.menu-panel-out`, 160ms) while the scrim fades out (160ms).
- Header hide/reveal uses a 300ms transform transition on phones in both the workspace and the landing page (under 640px).
- Loading fallbacks: full-size skeletons mirror the real Kitchen panel (search, group select, group rows, chips, action buttons), the Recipes page (ideas rail cards, summary panel, toolbar, tabs, recipe rows) and the landing page header/hero/demo panel, so the page looks ready to load instead of shrinking to a small placeholder box.
- Ready stamp pop: 240ms (`--animate-stamp-in`) `cubic-bezier(0.23, 1, 0.32, 1)`; chat message rise: 220ms (only fresh messages animate); button press scale 0.98 on active.
- Nib sprite: bob 1.8s, think 0.9s; eye blink every 4.2s; splash tally fill 1.2s staggered.
- Colour transitions on controls: 140ms ease; touch-action manipulation on buttons and chips.
- `prefers-reduced-motion: reduce` collapses all durations and animations.

## Accessibility

Ink focus outline on light surfaces (2px ring, 2px offset) and a cream focus ring on tomato surfaces; the focus ring on tomato uses `on-tomato`. Text contrast at or above WCAG AA on light, panel and tomato surfaces; live status line for kitchen changes; skip link to recipes; dialogs use `role="dialog"`, `aria-modal`, labelled headings and Escape close; the app shell is `inert` while an overlay is open; history Back closes overlays; icon-only buttons have aria-labels; inputs have labels; 48px phone touch targets; 16px mobile input text.

## Browser Surfaces

Selection is tomato with cream text; input caret is tomato; thin scrollbars
tinted from the neutral line colour; tabular numerals on counts, fractions and
times. HTML declares `color-scheme: light`.


## Approved Landing & Companion Sprite Overrides

- **TOMO brand logo (`variant="tomo"`):** Unchanged 16×16 red pixel tomato sprite used in the masthead, mobile menu header, splash screen, favicon, and PWA icons.
- **Nib (`variant="online"` · Tomo Cloud):** Smooth geometric vector companion in Jade-Teal (`#0f766e` / `#14b8a6` body, `#115e59` stem, `#fff9f2` visor, `#f9a8a0` blush, `#fde047` sparkle). Assets also exported in `public/sprites/nib-vector.{svg,192.png,512.png}`.
- **Pom (`variant="offline"` · Tomo Model):** 16×16 pixel-art pumpkin chef in Roasted Amber (`#d97706` / `#b45309` / `#78350f` body, `#f59e0b` highlight, `#1d6b46` basil stem, `#fff9f2` / `#e8ded0` fluted toque, `#16211b` boots). Assets also exported in `public/sprites/pom-pixel.{svg,192.png,512.png}`.
- **Landing hero (`src/Landing.jsx`):** Calm cream `#fff9f2` hero with subtle ink ledger gridlines under the flat tomato `#c3300f` masthead, tomato `HAVE.` slam stamp badge, count-up proof metrics, live interactive Dinner Ticket, infinite marquee ribbon, logical content-driven section heights (no forced `svh` locks), and a `900px` animated 2-line→X hamburger breakpoint.
