import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COUNTRY_STAPLE_MAP,
  GROUPS,
  INGREDIENT_MAP,
  INGREDIENTS,
  countryStaplesFor,
  ingredientImage,
} from './lib/ingredients.js';
import { guessCountry } from './lib/countries.js';
import { isNativeApp } from './lib/platform.js';
import Nib from './lib/Nib.jsx';
import { dismissBootSplash } from './lib/Splash.jsx';
import {
  IconArrow,
  IconChat,
  IconCheck,
  IconChevron,
  IconClose,
  IconCloud,
  IconCpu,
  IconDownload,
  IconGlobe,
  IconGrid,
  IconKitchen,
  IconList,
  IconMenu,
  IconPlay,
  IconShuffle,
} from './lib/icons.jsx';

// Direct tag URL. The "latest" path adds an extra redirect that some
// browsers and download managers drop. The release page is the fallback.
const APK_URL =
  'https://github.com/carlotata/TOMO/releases/download/apk/tomo.apk';
const RELEASE_URL = 'https://github.com/carlotata/TOMO/releases/tag/apk';
const PROMO_VIDEO_URL =
  'https://github.com/carlotata/TOMO/raw/main/video/out/tomo-promo.mp4';

function enterApp() {
  try {
    window.localStorage.setItem('tomo:entered-app', '1');
  } catch {
    // Storage can be blocked. The app still opens.
  }
}

const DEMO_INGREDIENTS = [
  'egg',
  'rice',
  'onion',
  'garlic',
  'tomato',
  'chicken',
  'pasta',
  'soy sauce',
  'vinegar',
];

const DEMO_STYLES = [
  'stir-fry',
  'fried rice',
  'soup',
  'one-pot braise',
  'omelette',
  'rice bowl',
  'traybake',
  'curry',
];

const FEATURES = [
  {
    mark: '01',
    title: 'Tick your kitchen',
    body: `Pick from ${INGREDIENTS.length} everyday ingredients in ${GROUPS.length} groups plus your home country’s local staples (like Magic Sarap, Vetsin, Calamansi, Miso, or Gochujang). Accordion or image tiles, your choice.`,
    Icon: IconKitchen,
  },
  {
    mark: '02',
    title: 'Roll a random meal',
    body: 'List everything you have. Tomo picks a random cooking style and Nib writes one meal around your list, with your country and kitchen in mind.',
    Icon: IconShuffle,
  },
  {
    mark: '03',
    title: 'Ask Nib anything',
    body: 'Chat about what to cook, swaps, timing or meal ideas with your dietary and allergy rules respected. Scale servings, copy missing items to a grocery list, and back up your recipes as JSON.',
    Icon: IconChat,
  },
];

const MENU_LINKS = [
  { href: '#demo', label: 'Try the kitchen' },
  { href: '#features', label: 'Three steps' },
  { href: '#modes', label: 'Ask Nib' },
  { href: '#android', label: 'Android app' },
  { href: '/app', label: 'Open Tomo' },
  { href: '/terms?from=landing', label: 'Terms' },
];

const APK_STEPS = [
  'Tap “Download Android APK”.',
  'Open the file when it finishes.',
  'If Android asks, allow installs from your browser for this one file.',
  'Tap “Install”, then open Tomo from your home screen.',
];

const CHROME_STEPS = [
  'Open Tomo in Chrome.',
  'Tap the three-dot menu at the top right.',
  'Tap “Install app” or “Add to Home screen”.',
  'Tap “Install”, then open Tomo from your home screen.',
];

const SAFARI_STEPS = [
  'Open Tomo in Safari.',
  'Tap the Share button (a square with an up arrow).',
  'Tap “Add to Home Screen”.',
  'Tap “Add”, then open Tomo from your home screen.',
];

function DemoKitchen({ demoHave, toggleDemo, kitchenStyle }) {
  const [openGroup, setOpenGroup] = useState('vegetables');
  const country = useMemo(() => guessCountry(), []);
  const localStaples = useMemo(() => countryStaplesFor(country).slice(0, 4), [country]);

  const demoGroups = useMemo(() => {
    const core = GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => DEMO_INGREDIENTS.includes(item.id)),
    })).filter((group) => group.items.length > 0);
    if (localStaples.length > 0) {
      return [
        { id: 'local', label: `Local staples · ${country}`, isLocal: true, items: localStaples },
        ...core,
      ];
    }
    return core;
  }, [country, localStaples]);

  if (kitchenStyle === 'images') {
    return (
      <div className="mt-4 space-y-4">
        {demoGroups.map((group) => (
          <section key={group.id}>
            <h3 className="flex items-center gap-2 text-label font-bold uppercase tracking-[0.08em] text-ink-soft">
              {group.label}
              {group.isLocal && (
                <span className="rounded bg-basil-tint px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.07em] text-basil-deep">
                  Home
                </span>
              )}
            </h3>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {group.items.map((item) => {
                const active = demoHave.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleDemo(item.id)}
                    className={`flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-lg border px-1.5 py-2 text-center transition-colors active:scale-[0.98] ${
                      active
                        ? 'border-basil bg-basil-tint shadow-[inset_0_0_0_1px_var(--color-basil)] hover:bg-basil-tint-hover'
                        : 'border-line-strong bg-paper hover:border-ink'
                    }`}
                  >
                    <img
                      src={ingredientImage(item.id)}
                      alt=""
                      loading="lazy"
                      draggable="false"
                      className="size-12 flex-none select-none object-contain"
                    />
                    <span
                      className={`text-[12px] leading-tight ${
                        active ? 'font-bold text-ink' : 'font-semibold text-ink-soft'
                      }`}
                    >
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-4" role="group" aria-label="Demo ingredients">
      {demoGroups.map((group) => {
        const open = openGroup === group.id;
        return (
          <section key={group.id} className="border-t border-line">
            <button
              type="button"
              onClick={() => setOpenGroup(open ? null : group.id)}
              aria-expanded={open}
              className="flex min-h-12 w-full items-center justify-between gap-2 py-2 text-left"
            >
              <span className="flex items-center gap-2 text-label font-bold uppercase tracking-[0.08em] text-ink-soft">
                {group.label}
                {group.isLocal && (
                  <span className="rounded bg-basil-tint px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.07em] text-basil-deep">
                    Home
                  </span>
                )}
              </span>
              <span className="flex items-center gap-2 text-label font-semibold tabular text-ink-mute">
                {group.items.filter((item) => demoHave.has(item.id)).length > 0 && (
                  <span className="text-basil">
                    {group.items.filter((item) => demoHave.has(item.id)).length} picked
                  </span>
                )}
                <span>{group.items.length}</span>
                <IconChevron
                  width={16}
                  height={16}
                  className={`flex-none text-ink-mute transition-transform duration-200 ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>
            {open && (
              <div className="flex flex-wrap gap-2 pb-3">
                {group.items.map((item) => {
                  const active = demoHave.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDemo(item.id)}
                      className="ui-chip !min-h-12 sm:!min-h-11"
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function Landing() {
  const native = isNativeApp();
  const termsHref = native ? '/terms?from=app' : '/terms?from=landing';
  useEffect(() => {
    dismissBootSplash();
  }, []);
  const [downloading, setDownloading] = useState(false);
  const [demoHave, setDemoHave] = useState(() => new Set(['egg', 'rice', 'onion']));
  const [rolled, setRolled] = useState('');
  const [kitchenStyle, setKitchenStyle] = useState('accordion');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuClosing, setMenuClosing] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const closeBtnRef = useRef(null);
  const menuBtnRef = useRef(null);
  const menuCloseTimerRef = useRef(null);
  const closeMenuRef = useRef(null);

  const openMenu = () => {
    window.clearTimeout(menuCloseTimerRef.current);
    setMenuClosing(false);
    setMenuOpen(true);
  };

  // Closing plays the exit wipe before the overlay unmounts.
  const closeMenu = ({ restoreFocus = true } = {}) => {
    if (!menuOpen || menuClosing) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const finish = () => {
      setMenuOpen(false);
      setMenuClosing(false);
      if (restoreFocus) menuBtnRef.current?.focus();
    };
    if (reduce) {
      finish();
      return;
    }
    setMenuClosing(true);
    window.clearTimeout(menuCloseTimerRef.current);
    menuCloseTimerRef.current = window.setTimeout(finish, 280);
  };
  closeMenuRef.current = closeMenu;

  useEffect(() => () => window.clearTimeout(menuCloseTimerRef.current), []);

  useEffect(() => {
    if (!videoOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setVideoOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [videoOpen]);

  // Full-page menu: Escape closes, body scroll locks, focus moves to close.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') closeMenuRef.current?.();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => closeBtnRef.current?.focus(), 40);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [menuOpen]);

  // On phones the landing header slides away on scroll down and returns on
  // scroll up, matching the workspace masthead.
  useEffect(() => {
    if (menuOpen) {
      setHeaderHidden(false);
      return undefined;
    }
    let last = window.scrollY || 0;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        if (window.matchMedia('(min-width: 640px)').matches) {
          setHeaderHidden(false);
          last = 0;
          return;
        }
        const y = window.scrollY || 0;
        const delta = y - last;
        if (y <= 24) setHeaderHidden(false);
        else if (delta > 8 && y > 72) setHeaderHidden(true);
        else if (delta < -8) setHeaderHidden(false);
        last = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [menuOpen]);

  const toggleDemo = (id) => {
    setDemoHave((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const rollStyle = () => {
    const pool = DEMO_STYLES.filter((style) => style !== rolled);
    const pick = pool[Math.floor(Math.random() * pool.length)] || DEMO_STYLES[0];
    setRolled(pick);
  };

  const handleDownload = () => {
    setDownloading(true);
    window.setTimeout(() => setDownloading(false), 6000);
  };

  const pickedNames = [...demoHave].map(
    (id) => INGREDIENT_MAP[id]?.name || COUNTRY_STAPLE_MAP[id]?.name || id
  );

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header
        className={`sticky top-0 z-30 bg-tomato pt-safe text-cream transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
          headerHidden && !menuOpen ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="ui-page flex items-center justify-between gap-x-6 gap-y-3 py-3.5 sm:py-4">
          <a
            href={native ? '/app' : '/landing'}
            onClick={enterApp}
            className="flex min-w-0 items-center gap-2.5"
          >
            <span className="grid size-10 flex-none place-items-center rounded-lg bg-cream sm:size-11">
              <Nib size={32} title="Nib, the Tomo kitchen sprite" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-hero-sm font-extrabold uppercase leading-none tracking-[0.015em] text-cream">
                Tomo
              </span>
              <span className="mt-1 block text-label font-semibold uppercase tracking-[0.08em] text-cream-soft">
                Today&apos;s Original Meal Options
              </span>
            </span>
          </a>
          <nav aria-label="Landing links" className="hidden flex-none items-center gap-2 sm:flex">
            <a
              href={termsHref}
              className="min-h-11 px-2 py-2 text-sm font-semibold text-cream-soft hover:text-cream"
            >
              Terms
            </a>
            <a href="/app" onClick={enterApp} className="ui-btn-cream">
              Open Tomo
              <IconArrow width={16} height={16} />
            </a>
          </nav>
          <button
            ref={menuBtnRef}
            type="button"
            onClick={openMenu}
            aria-label="Open menu"
            aria-expanded={menuOpen && !menuClosing}
            aria-haspopup="dialog"
            className="on-tomato grid size-12 flex-none place-items-center rounded-lg text-cream transition-colors hover:bg-cream/15 active:scale-95 sm:hidden"
          >
            <IconMenu width={24} height={24} />
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          className={`landing-menu fixed inset-0 z-50 flex flex-col bg-tomato pt-safe text-cream ${
            menuClosing ? 'landing-menu-out' : ''
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Landing menu"
        >
          <div className="ui-page flex flex-none items-center justify-between py-3.5">
            <span className="flex items-center gap-2.5">
              <span className="grid size-10 flex-none place-items-center rounded-lg bg-cream">
                <Nib size={32} title="" />
              </span>
              <span className="font-display text-hero-sm font-extrabold uppercase leading-none tracking-[0.015em]">
                Tomo
              </span>
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => closeMenu()}
              aria-label="Close menu"
              disabled={menuClosing}
              className="on-tomato grid size-12 flex-none place-items-center rounded-lg text-cream transition-colors hover:bg-cream/15 active:scale-95"
            >
              <IconClose width={24} height={24} />
            </button>
          </div>

          <nav
            aria-label="Landing sections"
            className="ui-page flex min-h-0 flex-1 flex-col justify-center"
          >
            <ul className="list-none p-0">
              {MENU_LINKS.filter((link) => !(native && link.href === '#android')).map((link, index) => (
                <li
                  key={link.href}
                  className="landing-menu-item border-b border-cream/20"
                  style={{ '--i': index }}
                >
                  <a
                    href={link.href === '/terms?from=landing' ? termsHref : link.href}
                    onClick={() => {
                      if (link.href === '/app') enterApp();
                      if (link.href.startsWith('#')) closeMenu({ restoreFocus: false });
                      else setMenuOpen(false);
                    }}
                    className="group flex min-h-16 items-center justify-between gap-4 py-2 font-display text-hero-sm font-extrabold uppercase leading-none tracking-[0.015em] text-cream transition-colors hover:text-cream-soft"
                  >
                    <span>{link.label}</span>
                    <IconArrow
                      width={24}
                      height={24}
                      className="flex-none -translate-x-2 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="landing-menu-foot ui-page flex flex-none flex-wrap items-center justify-between gap-3 border-t border-cream/20 py-4 pb-[max(1rem,var(--sa-bottom))]">
            <p className="text-meta font-semibold text-cream-soft">
              Cook from what you have.
            </p>
            <a
              href="/app"
              onClick={() => {
                enterApp();
                setMenuOpen(false);
              }}
              className="ui-btn-cream"
            >
              Launch Tomo
              <IconArrow width={16} height={16} />
            </a>
          </div>
        </div>
      )}

      <main className="ui-page pb-16 pt-7 sm:pt-10">
        <section className="max-w-[62ch]">
          <h1 className="font-display text-hero font-extrabold uppercase leading-[0.95] tracking-[0.012em] text-ink text-balance max-[359px]:text-[28px]">
            Cook from what you have
          </h1>
          <p className="mt-3 max-w-[54ch] text-body leading-relaxed text-ink-soft text-pretty max-[359px]:mt-2 max-[359px]:text-sm">
            Tick what is in your kitchen or list what you have for a random
            meal. Nib picks a style, writes a recipe and chats with you about
            cooking. Your kitchen, chat and saved recipes stay on this device.
          </p>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 max-[359px]:mt-4 max-[359px]:gap-2">
            <a href="/app" onClick={enterApp} className="ui-btn-primary">
              Launch Tomo
              <IconArrow width={16} height={16} />
            </a>
            {!native && (
              <a
                href={APK_URL}
                onClick={handleDownload}
                aria-disabled={downloading}
                className={`ui-btn-secondary ${downloading ? 'opacity-70' : ''}`}
              >
                {downloading ? (
                  <>
                    <span className="ui-spinner" aria-hidden="true" />
                    Downloading…
                  </>
                ) : (
                  <>
                    <IconDownload width={16} height={16} />
                    Download Android APK
                  </>
                )}
              </a>
            )}
            <span className="text-meta font-medium text-ink-mute">
              Free. No account. Works offline.
            </span>
            {!native && (
              <a
                href={RELEASE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-meta font-semibold text-tomato-deep underline underline-offset-[3px] hover:text-ink"
              >
                Download not starting? Open the release page
              </a>
            )}
            <button
              type="button"
              onClick={() => setVideoOpen(true)}
              className="ui-link inline-flex items-center gap-1.5"
            >
              <IconPlay width={14} height={14} />
              Watch the 30-second promo
            </button>
          </div>
        </section>

        <section id="demo" aria-labelledby="demo-title" className="mt-9 scroll-mt-24 sm:mt-11">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div className="min-w-0">
              <h2 id="demo-title" className="ui-heading">
                Try the kitchen
              </h2>
              <p className="mt-1.5 max-w-[58ch] text-sm text-ink-mute text-pretty">
                Tap ingredients you have, then roll a style. Pick the kitchen
                style you like best.
              </p>
            </div>
            <p
              className="text-meta font-semibold uppercase tracking-[0.07em] text-ink-mute"
              role="status"
            >
              {demoHave.size === 0
                ? 'Nothing ticked yet'
                : `${demoHave.size} in kitchen`}
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
            <div
              role="group"
              aria-label="Kitchen style"
              className="grid grid-cols-2 gap-1 rounded-lg border border-line-strong bg-paper p-1"
            >
              {[
                { id: 'accordion', label: 'Accordion', Icon: IconList },
                { id: 'images', label: 'Images', Icon: IconGrid },
              ].map((option) => {
                const active = kitchenStyle === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setKitchenStyle(option.id)}
                    className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold transition-colors sm:min-h-11 ${
                      active
                        ? 'bg-ink text-cream'
                        : 'text-ink-soft hover:bg-panel hover:text-ink'
                    }`}
                  >
                    <option.Icon width={16} height={16} />
                    {option.label}
                  </button>
                );
              })}
            </div>

            <DemoKitchen
              demoHave={demoHave}
              toggleDemo={toggleDemo}
              kitchenStyle={kitchenStyle}
            />

            <div className="mt-4 flex flex-col gap-3 border-t-2 border-ink pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="ui-label">Your list</p>
                <p className="mt-1 text-sm font-medium text-ink-soft text-pretty">
                  {pickedNames.length > 0 ? pickedNames.join(', ') : 'Pick a few ingredients first.'}
                </p>
                {rolled && pickedNames.length > 0 && (
                  <p className="mt-1.5 text-sm font-semibold text-basil" role="status">
                    Rolled style: {rolled} — Nib would cook these as a {rolled}.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={rollStyle}
                disabled={demoHave.size === 0}
                className="ui-btn-primary flex-none disabled:opacity-50"
              >
                <IconShuffle width={16} height={16} />
                Roll a style
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-mute text-pretty">
                {INGREDIENTS.length} ingredients in {GROUPS.length} groups.
              </p>
              <a href="/app" onClick={enterApp} className="ui-link inline-flex items-center gap-1.5">
                Open Tomo with your own kitchen
                <IconArrow width={15} height={15} />
              </a>
            </div>
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="mt-9 scroll-mt-24 sm:mt-11">
          <h2 id="features-title" className="ui-heading">
            Three steps to dinner
          </h2>
          <ol className="mt-3 list-none border-t-2 border-ink p-0">
            {FEATURES.map(({ mark, title, body, Icon }) => (
              <li key={mark} className="flex items-start gap-3.5 border-b border-line py-4 sm:gap-5">
                <span
                  className="w-8 flex-none font-display text-heading font-extrabold tabular leading-none text-tomato"
                  aria-hidden="true"
                >
                  {mark}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="grid size-7 flex-none place-items-center rounded-md border border-line bg-panel text-ink-mute">
                      <Icon width={16} height={16} />
                    </span>
                    <span className="font-display text-title font-bold uppercase leading-none tracking-[0.012em] text-ink">
                      {title}
                    </span>
                  </span>
                  <span className="mt-1.5 block max-w-[62ch] text-sm leading-relaxed text-ink-soft text-pretty sm:text-body">
                    {body}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section id="modes" aria-labelledby="nib-title" className="mt-9 scroll-mt-24 sm:mt-11">
          <h2 id="nib-title" className="ui-heading">
            Ask Nib in two ways
          </h2>
          <p className="mt-1.5 max-w-[60ch] text-sm text-ink-mute text-pretty">
            Pick one mode when you start. You can switch later in Chat settings.
            Nib chats with you directly and tunes ideas to your country.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <article className="flex flex-col rounded-xl border border-line-strong bg-paper p-4 sm:p-5">
              <span className="flex items-center gap-2">
                <span className="grid size-9 flex-none place-items-center rounded-lg border border-line bg-panel text-tomato-deep">
                  <IconCloud width={18} height={18} />
                </span>
                <h3 className="font-display text-title font-bold uppercase leading-none tracking-[0.012em] text-ink">
                  Online mode only
                </h3>
              </span>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-soft text-pretty">
                No download. When you send a message, Tomo Cloud writes the reply
                using your kitchen, country and recent chat. It needs an internet
                connection. If you are offline, Nib asks you to connect or switch
                to Offline mode.
              </p>
              <ul className="mt-3 list-none space-y-1.5 border-t border-line p-0 pt-3 text-sm text-ink-soft">
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  Works on the web and in the Android app.
                </li>
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  Nothing to download or store on your device.
                </li>
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  Messages go to Tomo&apos;s server and its AI provider only when
                  you send them.
                </li>
              </ul>
            </article>

            <article className="flex flex-col rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
              <span className="flex items-center gap-2">
                <span className="grid size-9 flex-none place-items-center rounded-lg border border-line bg-paper text-basil">
                  <IconCpu width={18} height={18} />
                </span>
                <h3 className="font-display text-title font-bold uppercase leading-none tracking-[0.012em] text-ink">
                  Download offline Tomo Model
                </h3>
              </span>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-soft text-pretty">
                Download the Tomo Model once. After that, Nib writes answers on
                your device with no internet. Works without internet for every
                part of Tomo, including Ask Nib.
              </p>
              <ul className="mt-3 list-none space-y-1.5 border-t border-line p-0 pt-3 text-sm text-ink-soft">
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  Three sizes: Lite (~270 MB, fastest), Balanced (~400 MB,
                  everyday mix), and Full (~1.0 GB, best quality). Cancel or
                  delete any time.
                </li>
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  Runs natively in the Android app (APK) on Android 9+ phones
                  using llama.cpp — no WebGPU or browser support needed.
                </li>
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  If the model is missing, Nib asks you to download it or switch
                  to Online mode.
                </li>
              </ul>
              <p className="mt-3 border-t border-line pt-3 text-sm text-ink-mute text-pretty">
                A small model for short answers. It can be wrong. You can delete
                the model in Chat settings at any time.
              </p>
            </article>
          </div>
        </section>

        <section aria-labelledby="country-title" className="mt-9 sm:mt-11">
          <div className="rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
            <span className="grid size-9 place-items-center rounded-lg border border-line bg-paper text-ink-mute">
              <IconGlobe width={18} height={18} />
            </span>
            <h2 id="country-title" className="ui-heading mt-2.5">
              Cooking that fits your country
            </h2>
            <p className="mt-1.5 max-w-[62ch] text-sm text-ink-soft text-pretty">
              Tell Tomo your country in onboarding or Settings. Your Kitchen
              adds a badged Local staples section for your home country, and
              Nib tunes meal ideas, seasonings, and dietary rules to how you
              actually cook at home.
            </p>
          </div>
        </section>

        {!native && (
        <section id="android" aria-labelledby="install-title" className="mt-9 scroll-mt-24 sm:mt-11">
          <div className="rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
            <p className="ui-label">Website and Android app</p>
            <h2 id="install-title" className="ui-heading mt-1.5">
              Put Tomo on your phone
            </h2>
            <p className="mt-1.5 max-w-[62ch] text-sm text-ink-soft text-pretty">
              Tomo comes in two forms. The website runs in your browser and
              installs to your home screen as a web app (PWA) from Chrome or
              Safari, with no APK. The separate Android app (APK) adds native
              offline AI answers (Tomo Model), the Android Back button, and
              meal alarms when Tomo is closed.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href={APK_URL}
                onClick={handleDownload}
                aria-disabled={downloading}
                className={`ui-btn-primary ${downloading ? 'opacity-70' : ''}`}
              >
                {downloading ? (
                  <>
                    <span className="ui-spinner" aria-hidden="true" />
                    Downloading…
                  </>
                ) : (
                  <>
                    <IconDownload width={16} height={16} />
                    Download Android APK
                  </>
                )}
              </a>
              <a href="/app" onClick={enterApp} className="ui-btn-secondary">
                Open the web app
                <IconArrow width={16} height={16} />
              </a>
            </div>
            <p className="mt-2 text-meta text-ink-mute text-pretty">
              Direct APK install for Android, separate from the website. The
              APK is debug-signed. Allow installs from your browser when Android
              asks.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-3 sm:gap-6">
              <InstallList title="Android app (APK)" steps={APK_STEPS} />
              <InstallList title="Website on Android (Chrome PWA)" steps={CHROME_STEPS} />
              <InstallList title="Website on iPhone and iPad (Safari PWA)" steps={SAFARI_STEPS} />
            </div>
          </div>
        </section>
        )}
      </main>

      {videoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tomo promo video"
          onClick={() => setVideoOpen(false)}
        >
          <div
            className="relative w-full max-w-sm"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setVideoOpen(false)}
              aria-label="Close promo video"
              className="absolute -top-10 right-0 grid size-9 place-items-center rounded-lg text-cream hover:bg-cream/15"
            >
              <IconClose width={20} height={20} />
            </button>
            <video
              src={PROMO_VIDEO_URL}
              controls
              playsInline
              className="w-full rounded-xl border border-line-strong bg-ink"
            />
          </div>
        </div>
      )}

      <footer className="border-t border-line">
        <div className="ui-page flex flex-col gap-2 py-5 text-meta text-ink-mute sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p>TOMO — Today&apos;s Original Meal Options · cook from what you have.</p>
          <nav aria-label="Footer links" className="flex flex-wrap gap-x-4 gap-y-2">
            <a href="/app" onClick={enterApp} className="ui-link">
              Open the app
            </a>
            <a href={termsHref} className="ui-link">
              Terms and Services
            </a>
            <a
              href="https://github.com/carlotata/TOMO/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="ui-link"
            >
              Report a problem
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function InstallList({ title, steps }) {
  return (
    <div>
      <h3 className="ui-label">{title}</h3>
      <ol className="mt-1.5 list-none border-t border-line p-0">
        {steps.map((step, index) => (
          <li key={step} className="flex items-start gap-2.5 border-b border-line py-2">
            <span
              className="w-4 flex-none font-display text-status font-extrabold tabular leading-none text-basil"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <span className="pt-0.5 text-sm leading-snug text-ink-soft text-pretty">
              {step}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
