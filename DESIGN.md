---
name: Tomo
description: Pantry-first recipe matcher with an offline assistant; brand colours are fixed.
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
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "42px"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "0.015em"
  display-phone:
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "0.012em"
  figure:
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "38px"
    fontWeight: 800
    lineHeight: 0.85
    letterSpacing: "0.01em"
  figure-sm:
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 0.85
    letterSpacing: "0.01em"
  heading:
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "0.015em"
  heading-phone:
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 0.95
    letterSpacing: "0.015em"
  title:
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.012em"
  title-phone:
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.012em"
  status-figure:
    fontFamily: "Big Shoulders Display, Arial Narrow, Helvetica Neue, sans-serif"
    fontSize: "19px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.02em"
  body:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  meta:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
  label:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.08em"
  label-sm:
    fontFamily: "Schibsted Grotesk, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif"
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
    padding: "6px 10px"
  chip-selected:
    backgroundColor: "{colors.basil}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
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
    height: "42px"
  chat-bubble-user:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cream}"
    rounded: "{rounded.xl}"
    padding: "8px 12px"
  chat-bubble-assistant:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "8px 12px"
  bottom-nav-item:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-mute}"
    typography: "{typography.label-sm}"
    padding: "6px 8px"
    height: "56px"
---

# Design System: Tomo

## Component rules

Shared classes in `src/index.css` (`ui-page`, `ui-panel`, `ui-heading`, `ui-title`, `ui-label`, `ui-btn-primary`, `ui-btn-secondary`, `ui-btn-cream`, `ui-btn-cream-outline`, `ui-icon-btn`, `ui-input`, `ui-avatar`, `ui-chip`, `ui-link`) set one padding, type and colour rule per element type. Use them before adding one-off utility strings. Page gutters are 16px on phones and 24px from `sm`; panels use 16px / 20px padding; section blocks use a 24px / 32px vertical gap.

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
- Nib, a pixel-sprite mascot, appears in the masthead, splash, chat avatar and welcome card.
- Styling is Tailwind CSS 4 utilities with tokens declared in `@theme` in `src/index.css`.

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
- **Display** (800, 42px desktop / 34px phone, line-height 0.92, tracking 0.015em, uppercase): wordmark, drawer title.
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
- From 1024px (lg): two-pane workspace, 332px sticky kitchen checklist plus fluid results with a 36px gap; bottom bar hidden; "Ask Nib" button in the masthead opens the chat drawer.
- Recipe sheet is full-screen on phones and 560px on sm and up.
- Chat panel is full-screen on phones and 430px on sm and up.
- Content column max-width 1240px with 16px phone / 24px larger side padding.

## Elevation & Depth

Flat surfaces divided by rules. Only the two drawers carry a shadow
(`-24px 0 48px -24px rgb(8 16 12 / 0.45)`) so they read above the scrim
(`rgb(12 22 17 / 0.55)`).

## Shapes

Corners from one radius scale (2, 4, 6, 8, 10, 14 px): 6px on chips, tabs,
check boxes; 8px on search, buttons, tabs bar and dividers; 10px on recipe
monograms and chat bubbles; 14px on the kitchen panel and mascot portrait;
4px on the ready stamp and count badges; 2px on tally blocks. Pills are not used.

## Components

- **Masthead:** sticky tomato field. Row one: Nib sprite in a cream tile, "Tomo" wordmark and the short tagline, with the offline check button (icon only on phones) and the desktop "Ask Nib" button. Row two: a three-column stats strip for In kitchen, Ready now and One or two short, in cream with display figures.
- **Chat header:** Nib avatar, "Ask Nib" title and "Works offline" status, then three square icon buttons: Chat history, Answer settings and Close. Settings and history open in their own sheets, never inline in the message list.
- **Chat history sheet:** a "New chat" button and saved local conversations (title, date, open marker). Each conversation stores its own messages in IndexedDB (`threads` store); cloud backup keeps `thread_id` per row.
- **Chips (ingredient toggles):** 40px on phones, 36px from sm; 1px border, white ground; hover border ink; pressed is basil with paper text and a drawn check icon.
- **Search field:** 42px tall, 1px border, white ground; focus shows an ink border and 1px ring; placeholder #56625a on white.
- **Filter tabs:** segmented control on the sage panel; selected tab is ink ground with cream text; counts in tabular numerals.
- **Recipe row:** ruled list row with accent monogram, uppercase title, description, meta line, missing items, and a right score column (fraction, tally blocks, "Cook now" stamp or "n items short" label). Ready rows carry a basil tint.
- **Signature component, the tally:** one 10px block per recipe ingredient; filled basil when the ingredient is in the kitchen, hollow with a #8a978d outline otherwise. It is paired with the fraction and never appears without it.
- **Recipe sheet:** accent top band (8px), accent-tinted head, spec table, Have/Need checklist with drawn boxes, numbered method. Closes on Close button, Escape, or scrim click; focus moves to the Close button.
- **Ask Nib panel:** chat drawer with Nib avatar, "Kitchen helper · works offline" badge, AI settings button, welcome card (Nib portrait, intro, starter prompts), user and assistant bubbles, a source line under each answer (Plain recipe search, Gemini · online, On-device AI) with a Plain answer toggle, suggestion rows that open the recipe sheet, thinking bubble with animated Nib, input with send button (a square Stop button while a model streams). Closes on Close button, Escape, or scrim click.
- **Answer settings (inside Ask Nib):** sage panel with a heading, an ink on/off switch for "Stay offline only", the on-device AI row (model name, size, download button, progress bar, Turn off / Delete model), a current-mode line, and "Clear chat history". Keep the switch square (rounded-md), not a pill.
- **Landing page (`/`):** same tomato masthead with Nib tile and "Launch the app" cream button; display headline, short intro and ink "Launch Tomo" button; a ruled three-step index (tomato numerals 01–03, sage icon tiles); a sage panel with Android and iPhone install steps (basil numerals). No kicker text above the headline.
- **Offline check dialog:** masthead "Offline check" button (outlined cream) opens a sheet with four status rows (installed app, saved for offline, Nib and recipes, connection), a verdict block (basil tint when ready, sage panel otherwise), a "Run check again" button, and install steps for Android (Chrome) and iPhone and iPad (Safari).
- **Loading state:** full-screen boot splash with animated Nib sprite, wordmark, and six tally blocks filling in sequence while fonts load.
- **Bottom navigation (phones):** three 56px buttons, active item in tomato, `aria-current="page"`.
- **Icons:** one inline SVG set (`src/lib/icons.jsx`), 20px grid, 1.8 stroke. The mascot is a pixel-grid SVG (`src/lib/Nib.jsx`) plus one transparent RGBA PNG export of the same grid (`public/nib.png`, built by `scripts/make-icons.mjs`).

## Motion

- Drawer slide-in: 320ms `cubic-bezier(0.16, 1, 0.3, 1)` with scrim fade 200ms.
- Ready stamp pop: 260ms `cubic-bezier(0.16, 1, 0.3, 1)`; chat message rise: 240ms.
- Nib sprite: bob 1.8s, think 0.9s; eye blink every 4.2s; splash tally fill 1.2s staggered.
- Colour transitions on controls: 140ms ease.
- `prefers-reduced-motion: reduce` collapses all durations.

## Accessibility

Ink focus outline (2px, 2px offset) on every control; text contrast at or above
WCAG AA on light, panel and tomato surfaces; live status line for kitchen
changes; skip link to recipes; dialogs use `role="dialog"`, `aria-modal`,
labelled headings and Escape close; icon-only buttons have aria-labels; inputs
have labels.

## Browser Surfaces

Selection is tomato with cream text; input caret is tomato; thin scrollbars
tinted from the neutral line colour; tabular numerals on counts, fractions and
times.
