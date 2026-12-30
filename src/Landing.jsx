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
  IconDownload,
  IconGrid,
  IconKitchen,
  IconList,
  IconShuffle,
} from './lib/icons.jsx';

// Direct tag URL. The "latest" path adds an extra redirect that some
// browsers and download managers drop. The release page is the fallback.
const APK_URL =
  'https://github.com/carlotata/TOMO/releases/download/apk/tomo.apk';
const RELEASE_URL = 'https://github.com/carlotata/TOMO/releases/tag/apk';
const PROMO_VIDEO_URL = '/tomo-mograph-v2-16x9.mp4';

function enterApp() {
  try {
    window.localStorage.setItem('tomo:entered-app', '1');
  } catch {
    // Storage can be blocked. The app still opens.
  }
}

const HERO_TICKET_ITEMS = ['egg', 'rice', 'garlic', 'tomato', 'chicken', 'onion'];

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

const SHOWCASE_COUNTRIES = [
  'Philippines',
  'Japan',
  'South Korea',
  'India',
  'Mexico',
  'Italy',
  'Thailand',
  'United States',
];

const TOTAL_LOCAL_STAPLES = Object.keys(COUNTRY_STAPLE_MAP).length;

const MARQUEE_ITEMS = [
  'No bundled recipes',
  'Accordion or image tiles',
  'Native llama.cpp offline model',
  'Built-in cooking timer & alarms',
  `${INGREDIENTS.length} ingredients · ${GROUPS.length} groups`,
  `${TOTAL_LOCAL_STAPLES} country staples`,
  'Zero accounts · Local-first',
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
    body: 'Chat about what to cook, swaps, timing, or meal ideas with your dietary and allergy rules respected. Scale servings, use the built-in cooking timer, and keep your saved recipes locally on your device.',
    Icon: IconChat,
  },
];

const MENU_LINKS = [
  { href: '#demo', label: 'Try the kitchen' },
  { href: '#features', label: 'Three steps' },
  { href: '#modes', label: 'Ask Nib' },
  { href: '#android', label: 'Android app' },
  { href: '/terms?from=landing', label: 'Terms' },
];

const APK_STEPS = [
  'Tap “Download Android APK”.',
  'Open the file when it finishes.',
  'Allow installs from your browser for this one file.',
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
  'Tap the Share button (square with up arrow).',
  'Tap “Add to Home Screen”.',
  'Tap “Add”, then open Tomo from your home screen.',
];

function CountUpNumber({ target, pad = 2 }) {
  const [value, setValue] = useState(target);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce) {
      setValue(target);
      return undefined;
    }
    let rafId = 0;
    const duration = 820;
    const start = performance.now();
    setValue(0);
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setValue(Math.round(eased * target));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target]);

  return <>{String(value).padStart(pad, '0')}</>;
}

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
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 min-[900px]:grid-cols-6">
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
                      className="size-11 flex-none select-none object-contain"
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
  const [downloadCount, setDownloadCount] = useState(() => {
    try {
      const saved = window.localStorage.getItem('tomo:apk-downloads');
      const parsed = saved === null ? NaN : Number(saved);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    let alive = true;
    const loadDownloads = async () => {
      try {
        const res = await fetch('/api/downloads');
        if (!res.ok) return;
        const data = await res.json();
        if (alive && data?.ok && typeof data.downloads === 'number') {
          setDownloadCount(data.downloads);
          try {
            window.localStorage.setItem('tomo:apk-downloads', String(data.downloads));
          } catch {
            // Storage can be blocked.
          }
        }
      } catch {
        // Live count is optional when offline or unreachable.
      }
    };
    loadDownloads();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadDownloads();
    }, 60_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);
  const [heroMode, setHeroMode] = useState('online');
  const [heroHave, setHeroHave] = useState(() => new Set(['egg', 'rice', 'garlic', 'tomato']));
  const [heroStyle, setHeroStyle] = useState('stir-fry');
  const [tallyTick, setTallyTick] = useState(0);

  const [demoHave, setDemoHave] = useState(() => new Set(['egg', 'rice', 'onion']));
  const [rolled, setRolled] = useState('');
  const [kitchenStyle, setKitchenStyle] = useState('accordion');

  const initialCountry = useMemo(() => {
    const guessed = guessCountry();
    return SHOWCASE_COUNTRIES.includes(guessed) ? guessed : SHOWCASE_COUNTRIES[0];
  }, []);
  const [selectedCountry, setSelectedCountry] = useState(initialCountry);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuClosing, setMenuClosing] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);

  const closeBtnRef = useRef(null);
  const menuBtnRef = useRef(null);
  const menuCloseTimerRef = useRef(null);
  const closeMenuRef = useRef(null);
  const mainRef = useRef(null);

  const openMenu = () => {
    window.clearTimeout(menuCloseTimerRef.current);
    setMenuClosing(false);
    setMenuOpen(true);
  };

  const closeMenu = ({ restoreFocus = true } = {}) => {
    if (!menuOpen || menuClosing) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const finish = () => {
      setMenuOpen(false);
      setMenuClosing(false);
      if (restoreFocus) menuBtnRef.current?.focus({ preventScroll: true });
    };
    if (reduce) {
      finish();
      return;
    }
    setMenuClosing(true);
    window.clearTimeout(menuCloseTimerRef.current);
    menuCloseTimerRef.current = window.setTimeout(finish, 290);
  };
  closeMenuRef.current = closeMenu;

  useEffect(() => () => window.clearTimeout(menuCloseTimerRef.current), []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') closeMenuRef.current?.();
    };
    const scrollY = window.scrollY || 0;
    const prev = {
      overflow: document.body.style.overflow,
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
    };
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(
      () => closeBtnRef.current?.focus({ preventScroll: true }),
      40
    );
    return () => {
      document.body.style.overflow = prev.overflow;
      document.body.style.position = prev.position;
      document.body.style.top = prev.top;
      document.body.style.left = prev.left;
      document.body.style.right = prev.right;
      document.body.style.width = prev.width;
      window.scrollTo(0, scrollY);
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [menuOpen]);

  // GPU-composited scroll reveals for below-the-fold sections.
  useEffect(() => {
    const root = mainRef.current;
    if (!root) return undefined;
    const sections = Array.from(root.querySelectorAll('.reveal-sec'));
    if (sections.length === 0) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      sections.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // On phones the landing header slides away on scroll down and returns on scroll up.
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

  const toggleHeroItem = (id) => {
    setHeroHave((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setTallyTick((n) => n + 1);
  };

  const rollHeroStyle = () => {
    const pool = DEMO_STYLES.filter((style) => style !== heroStyle);
    const pick = pool[Math.floor(Math.random() * pool.length)] || DEMO_STYLES[0];
    setHeroStyle(pick);
    setTallyTick((n) => n + 1);
  };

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
    setDownloadCount((count) => (typeof count === 'number' ? count + 1 : count));
    window.setTimeout(() => setDownloading(false), 6000);
  };

  const heroPickedNames = HERO_TICKET_ITEMS.filter((id) => heroHave.has(id)).map(
    (id) => INGREDIENT_MAP[id]?.name || id
  );
  const heroReady = heroPickedNames.length >= 2;
  const heroNeeded = Math.max(0, 2 - heroPickedNames.length);
  const activeHelper = heroMode === 'offline' ? 'Pom' : 'Nib';

  const pickedNames = [...demoHave].map(
    (id) => INGREDIENT_MAP[id]?.name || COUNTRY_STAPLE_MAP[id]?.name || id
  );

  const showcaseStaples = useMemo(
    () => countryStaplesFor(selectedCountry),
    [selectedCountry]
  );

  return (
    <div className="min-h-dvh bg-paper text-ink">
      {/* ==================== MASTHEAD ==================== */}
      <header
        className={`on-tomato sticky top-0 z-40 border-b border-cream/15 bg-tomato pt-safe text-cream transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
          headerHidden && !menuOpen ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div className="ui-page flex items-center justify-between gap-4 py-3">
          <a
            href={native ? '/app' : '/landing'}
            onClick={enterApp}
            className="flex min-w-0 items-center gap-2.5"
            aria-label="TOMO home"
          >
            <span className="grid size-[42px] flex-none place-items-center rounded-lg border-[1.5px] border-ink bg-cream max-[399px]:size-[38px]">
              <Nib size={30} variant="tomo" title="Tomo kitchen logo" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-[30px] font-extrabold uppercase leading-[0.9] tracking-[0.02em] text-cream max-[399px]:text-[26px]">
                Tomo
              </span>
              <span
                className={`mt-0.5 block truncate text-[10px] font-bold uppercase tracking-[0.09em] text-cream-soft transition-[opacity,transform] duration-200 max-[399px]:text-[9px] max-[399px]:tracking-[0.055em] ${
                  menuOpen && !menuClosing ? '-translate-y-1 opacity-0' : 'translate-y-0 opacity-100'
                }`}
              >
                Today&apos;s Original Meal Options
              </span>
            </span>
          </a>

          <nav aria-label="Primary navigation" className="landing-desktop-nav flex-none">
            <a
              href="#demo"
              className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-semibold text-cream-soft transition-colors hover:bg-cream/12 hover:text-cream"
            >
              Try the kitchen
            </a>
            <a
              href="#features"
              className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-semibold text-cream-soft transition-colors hover:bg-cream/12 hover:text-cream"
            >
              Three steps
            </a>
            <a
              href="#modes"
              className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-semibold text-cream-soft transition-colors hover:bg-cream/12 hover:text-cream"
            >
              Ask Nib
            </a>
            {!native && (
              <a
                href="#android"
                className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-semibold text-cream-soft transition-colors hover:bg-cream/12 hover:text-cream"
              >
                Android app
              </a>
            )}
            <a
              href={termsHref}
              className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-semibold text-cream-soft transition-colors hover:bg-cream/12 hover:text-cream"
            >
              Terms
            </a>
            <a
              href="/app"
              onClick={enterApp}
              className="ui-btn-cream ml-1 !min-h-10 shadow-[0_2px_0_rgba(16,24,18,0.16)]"
            >
              Open Tomo
              <IconArrow width={15} height={15} />
            </a>
          </nav>

          <button
            ref={menuBtnRef}
            type="button"
            onClick={() => (menuOpen ? closeMenu() : openMenu())}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen && !menuClosing}
            aria-haspopup="dialog"
            className={`landing-menu-trigger on-tomato size-12 flex-none rounded-lg text-cream transition-colors hover:bg-cream/15 active:scale-95 ${
              menuOpen && !menuClosing ? 'is-open' : ''
            }`}
          >
            <span className="burger-box" aria-hidden="true">
              <span className="burger-line burger-top" />
              <span className="burger-line burger-bot" />
            </span>
          </button>
        </div>
      </header>

      {/* ==================== FULL-PAGE MOBILE MENU ==================== */}
      {menuOpen && (
        <div
          className={`landing-menu on-tomato fixed inset-0 z-50 flex flex-col overflow-hidden overscroll-none touch-none bg-tomato pt-safe text-cream ${
            menuClosing ? 'landing-menu-out' : ''
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Landing menu"
        >
          <div className="ui-page flex flex-none items-center justify-between border-b border-cream/20 py-3">
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-[42px] flex-none place-items-center rounded-lg border-[1.5px] border-ink bg-cream max-[399px]:size-[38px]">
                <Nib size={30} variant="tomo" title="" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-[30px] font-extrabold uppercase leading-[0.9] tracking-[0.02em] text-cream max-[399px]:text-[26px]">
                  Tomo
                </span>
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
            className="ui-page flex min-h-0 flex-1 flex-col justify-center py-4"
          >
            <ul className="list-none p-0">
              {MENU_LINKS.filter((link) => !(native && link.href === '#android')).map(
                (link, index) => (
                  <li
                    key={link.href}
                    className="landing-menu-item border-b border-cream/20"
                    style={{ '--i': index }}
                  >
                    <a
                      href={link.href === '/terms?from=landing' ? termsHref : link.href}
                      onClick={() => {
                        if (link.href.startsWith('#')) closeMenu({ restoreFocus: false });
                        else setMenuOpen(false);
                      }}
                      className="group flex min-h-[58px] items-center justify-between gap-4 py-2 font-display text-hero-sm font-extrabold uppercase leading-none tracking-[0.015em] text-cream transition-colors hover:text-cream-soft max-h-[620px]:min-h-12"
                    >
                      <span>{link.label}</span>
                      <IconArrow
                        width={22}
                        height={22}
                        className="flex-none transition-transform duration-200 group-hover:translate-x-1"
                      />
                    </a>
                  </li>
                )
              )}
            </ul>
          </nav>

          <div className="landing-menu-foot ui-page flex flex-none flex-col gap-3 border-t border-cream/20 py-4 pb-[max(1.25rem,var(--sa-bottom))]">
            <a
              href="/app"
              onClick={() => {
                enterApp();
                setMenuOpen(false);
              }}
              className="ui-btn-cream w-full !min-h-[52px] border-2 border-ink text-[15px] font-bold shadow-[4px_4px_0_var(--color-ink)]"
            >
              Launch Tomo
              <IconArrow width={16} height={16} />
            </a>
          </div>
        </div>
      )}

      {/* ==================== MAIN ==================== */}
      <main id="top" ref={mainRef}>
        {/* CALM CREAM HERO */}
        <section className="landing-hero" aria-labelledby="hero-title">
          <div className="relative z-[2] flex flex-1 items-center">
            <div className="ui-page pb-7 pt-5 sm:pb-9 sm:pt-6 min-[900px]:py-8">
            {/* Top Pantry Index Coordinates Bar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-line-strong pb-3 text-[11px] font-bold uppercase tracking-[0.09em] text-ink-mute max-[639px]:mb-3.5 max-[639px]:text-[10px]">
              <span className="inline-flex items-center gap-2.5">
                <span className="inline-flex gap-[3px]" aria-hidden="true">
                  <span className="size-[9px] rounded-xs border-[1.5px] border-tomato bg-tomato" />
                  <span className="size-[9px] rounded-xs border-[1.5px] border-tomato bg-tomato" />
                  <span className="size-[9px] rounded-xs border-[1.5px] border-tomato bg-tomato" />
                  <span className="size-[9px] rounded-xs border-[1.5px] border-tomato bg-tomato" />
                  <span className="eyebrow-block-pulse size-[9px] rounded-xs border-[1.5px] border-ink bg-transparent" />
                  <span className="size-[9px] rounded-xs border-[1.5px] border-ink bg-transparent" />
                </span>
                Pantry-First AI Cooking · Web &amp; Android
              </span>
              <span>0 Accounts · Local-First · Online + Offline AI</span>
            </div>

            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-11">
              {/* LEFT: MONUMENTAL HEADLINE & CTAs */}
              <div className="min-w-0">
                <h1
                  id="hero-title"
                  className="m-0 font-display text-[clamp(3rem,6.6vw,5.75rem)] font-extrabold uppercase leading-[0.88] tracking-[0.005em] text-ink max-[399px]:text-[clamp(2.5rem,13.5vw,3.35rem)]"
                >
                  <span className="block whitespace-nowrap max-[399px]:whitespace-normal">
                    Cook from
                  </span>
                  <span className="block whitespace-nowrap text-ink-soft max-[399px]:whitespace-normal">
                    what you
                  </span>
                  <span className="block">
                    <span className="hero-stamp-word">have.</span>
                  </span>
                </h1>

                <p className="mt-4 max-w-[46ch] text-base font-medium leading-[1.5] text-ink-soft text-pretty sm:text-[17px]">
                  Tick what&apos;s in your kitchen. Get dinner built strictly from it.
                </p>

                <div className="mt-5 flex flex-col gap-3 min-[480px]:flex-row min-[480px]:flex-wrap min-[480px]:items-center">
                  <a
                    href="/app"
                    onClick={enterApp}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg border-2 border-ink bg-ink px-6 text-[15px] font-bold text-cream shadow-[4px_4px_0_var(--color-tomato)] transition-[transform,box-shadow,background-color] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-ink-deep hover:shadow-[5px_5px_0_var(--color-tomato)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_var(--color-tomato)]"
                  >
                    Launch Tomo
                    <IconArrow width={17} height={17} />
                  </a>

                  {!native && (
                    <a
                      href={APK_URL}
                      onClick={handleDownload}
                      aria-disabled={downloading}
                      className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg border-[1.5px] border-line-strong bg-paper px-5 text-sm font-bold text-ink transition-colors hover:border-ink ${
                        downloading ? 'opacity-70' : ''
                      }`}
                    >
                      {downloading ? (
                        <>
                          <span className="ui-spinner" aria-hidden="true" />
                          Downloading…
                        </>
                      ) : (
                        <>
                          <IconDownload width={17} height={17} />
                          Download Android APK
                        </>
                      )}
                    </a>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-ink-mute">
                  <span>Free · Local-first</span>
                  {typeof downloadCount === 'number' && (
                    <span
                      className="inline-flex items-center rounded border border-line-strong bg-paper px-2 py-0.5 text-[12px] font-bold tabular text-ink"
                      title="Android APK download count from GitHub Releases"
                    >
                      <CountUpNumber target={downloadCount} pad={1} />{' '}
                      {downloadCount === 1 ? 'APK download' : 'APK downloads'}
                    </span>
                  )}
                  {!native && (
                    <a
                      href={RELEASE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center font-semibold text-ink-soft underline underline-offset-[3px] hover:text-ink"
                    >
                      Release page
                    </a>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 border-t-[1.5px] border-line-strong pt-3.5 min-[540px]:grid-cols-4 min-[540px]:gap-4">
                  <div>
                    <div className="font-display text-[36px] font-extrabold leading-[0.88] tracking-[0.01em] text-ink tabular">
                      <CountUpNumber target={INGREDIENTS.length} pad={2} />
                    </div>
                    <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.07em] text-ink-mute">
                      Ingredients
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-[36px] font-extrabold leading-[0.88] tracking-[0.01em] text-ink tabular">
                      <CountUpNumber target={GROUPS.length} pad={2} />
                    </div>
                    <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.07em] text-ink-mute">
                      Pantry groups
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-[36px] font-extrabold leading-[0.88] tracking-[0.01em] text-ink tabular">
                      <CountUpNumber target={TOTAL_LOCAL_STAPLES} pad={2} />
                    </div>
                    <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.07em] text-ink-mute">
                      Local staples
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-[36px] font-extrabold leading-[0.88] tracking-[0.01em] text-ink tabular">
                      <CountUpNumber target={2} pad={2} />
                    </div>
                    <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.07em] text-ink-mute">
                      AI modes
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT: INTERACTIVE LIVE DINNER TICKET */}
              <div className="mx-auto w-full min-w-0 max-w-[560px] pb-2 pr-2 lg:max-w-none">
                <div
                  className="overflow-hidden rounded-2xl border-[2.5px] border-ink bg-cream text-ink shadow-[10px_10px_0_var(--color-ink)] max-[639px]:shadow-[6px_6px_0_var(--color-ink)] max-[399px]:shadow-[5px_5px_0_var(--color-ink)]"
                  role="region"
                  aria-label="Interactive hero kitchen ticket"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5 bg-ink px-4 py-3 text-cream max-[399px]:px-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid size-[38px] flex-none place-items-center rounded-md bg-cream">
                        <Nib
                          size={30}
                          variant={heroMode}
                          mood="idle"
                          title={heroMode === 'offline' ? 'Pom, offline kitchen chef' : 'Nib, online kitchen bot'}
                        />
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-[22px] font-extrabold uppercase leading-[0.95] tracking-[0.02em] max-[399px]:text-[20px]">
                          Ask {activeHelper}
                        </div>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-cream-soft max-[399px]:text-[10px]">
                          {heroMode === 'offline'
                            ? 'Tomo Model · Offline'
                            : 'Tomo Cloud · Online'}
                        </div>
                      </div>
                    </div>

                    <div
                      className="inline-grid flex-none grid-cols-2 gap-0.5 rounded-md border border-cream/20 bg-cream/15 p-[3px]"
                      role="group"
                      aria-label="Switch AI sprite mode"
                    >
                      {[
                        { id: 'online', label: 'Nib' },
                        { id: 'offline', label: 'Pom' },
                      ].map((mode) => {
                        const active = heroMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setHeroMode(mode.id)}
                            className={`min-h-8 rounded-sm px-2.5 text-[11px] font-bold uppercase tracking-[0.06em] transition-colors ${
                              active
                                ? 'bg-cream text-ink'
                                : 'bg-transparent text-cream-soft hover:text-cream'
                            }`}
                          >
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-4 sm:p-[18px] max-[399px]:p-3">
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-mute">
                      <span>Tap what&apos;s on your shelf</span>
                      <span className="tabular">
                        {heroPickedNames.length} / {HERO_TICKET_ITEMS.length} picked
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 max-[399px]:gap-1.5">
                      {HERO_TICKET_ITEMS.map((id) => {
                        const item = INGREDIENT_MAP[id];
                        const active = heroHave.has(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleHeroItem(id)}
                            className={`flex min-h-[74px] flex-col items-center justify-center gap-1 rounded-lg border-[1.5px] px-1.5 py-2 text-center text-[12px] leading-[1.15] transition-[transform,background-color,border-color,box-shadow] duration-150 active:scale-[0.96] max-[399px]:min-h-[70px] max-[399px]:text-[11px] ${
                              active
                                ? 'border-basil bg-basil-tint font-bold text-ink shadow-[inset_0_0_0_1px_var(--color-basil)]'
                                : 'border-line-strong bg-paper font-semibold text-ink-soft hover:border-ink'
                            }`}
                          >
                            <img
                              src={ingredientImage(id)}
                              alt=""
                              draggable="false"
                              className="size-[34px] select-none object-contain max-[399px]:size-[30px]"
                            />
                            <span>{item?.name || id}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-3 border-b-[1.5px] border-t-[1.5px] border-b-line-strong border-t-ink border-b-dashed py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          key={`frac-${tallyTick}`}
                          className="tally-fraction-bump font-display text-[36px] font-extrabold leading-[0.85] text-ink tabular max-[399px]:text-[30px]"
                        >
                          {heroPickedNames.length}/{HERO_TICKET_ITEMS.length}
                        </span>
                        <div className="flex items-center gap-1" aria-hidden="true">
                          {HERO_TICKET_ITEMS.map((id, index) => {
                            const filled = index < heroPickedNames.length;
                            return (
                              <span
                                key={`${id}-${filled ? tallyTick : 0}`}
                                className={`size-[11px] rounded-xs border-[1.5px] transition-colors max-[399px]:size-[9px] ${
                                  filled
                                    ? 'tally-sq-filled border-basil bg-basil'
                                    : 'border-tally bg-transparent'
                                }`}
                                style={
                                  filled ? { animationDelay: `${index * 30}ms` } : undefined
                                }
                              />
                            );
                          })}
                        </div>
                      </div>

                      <span
                        key={`stamp-${tallyTick}`}
                        className={`ready-stamp-pop inline-flex items-center gap-1 rounded-sm border-[1.5px] px-2 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] ${
                          heroReady
                            ? 'border-basil bg-basil-tint text-basil-deep'
                            : 'border-tomato-deep bg-paper text-tomato-deep'
                        }`}
                      >
                        {heroReady
                          ? 'Cook now'
                          : `Need ${heroNeeded} more`}
                      </span>
                    </div>

                    <div className="mt-3 rounded-lg border-[1.5px] border-line-strong bg-paper px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.07em] text-ink-mute">
                        <span>STYLE · {heroStyle}</span>
                        <span>
                          {activeHelper} · {heroMode === 'offline' ? 'OFFLINE' : 'ONLINE'}
                        </span>
                      </div>
                      <h2 className="mt-1.5 font-display text-[25px] font-extrabold uppercase leading-[0.96] tracking-[0.015em] text-ink">
                        {heroReady
                          ? `${heroPickedNames.slice(0, 3).join(', ')} ${heroStyle}`
                          : 'Pick at least 2 items'}
                      </h2>
                      <p className="mt-1 text-[13px] leading-[1.42] text-ink-soft">
                        {heroReady
                          ? `${activeHelper} writes a ${heroStyle} using only your ${heroPickedNames
                              .map((n) => n.toLowerCase())
                              .join(', ')} — no extra groceries.`
                          : `Tap any two ingredients above to see how ${activeHelper} builds a ${heroStyle} strictly from your shelf.`}
                      </p>
                    </div>

                    <div className="mt-3 grid grid-cols-[1fr_auto] gap-2 max-[399px]:grid-cols-1">
                      <button
                        type="button"
                        onClick={rollHeroStyle}
                        className="ui-btn-primary"
                      >
                        <IconShuffle width={15} height={15} />
                        Roll dinner style
                      </button>
                      <a href="#demo" className="ui-btn-secondary">
                        Full demo
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            </div>
          </div>

          {/* INFINITE MARQUEE RIBBON — anchored to the bottom of the adaptive hero */}
          <div
            className="relative z-[2] overflow-hidden border-t-[2.5px] border-ink bg-ink text-cream"
            aria-label="Key product highlights"
          >
            <div className="marquee-viewport">
              <div className="marquee-track">
                {MARQUEE_ITEMS.map((item) => (
                  <span
                    key={item}
                    className="inline-flex flex-none items-center gap-2 whitespace-nowrap text-cream-soft"
                  >
                    <span className="size-[7px] rounded-xs bg-tomato" aria-hidden="true" />
                    {item}
                  </span>
                ))}
                {MARQUEE_ITEMS.map((item) => (
                  <span
                    key={`dup-${item}`}
                    aria-hidden="true"
                    className="inline-flex flex-none items-center gap-2 whitespace-nowrap text-cream-soft"
                  >
                    <span className="size-[7px] rounded-xs bg-tomato" />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* #PROMO: INLINE 16:9 VIDEO SHOWCASE */}
        <section
          id="promo"
          aria-labelledby="promo-sec-title"
          className="reveal-sec ui-page scroll-mt-20 pt-9 sm:pt-12"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-tomato-deep">
            See Tomo in action
          </p>
          <h2
            id="promo-sec-title"
            className="mt-1 font-display text-[32px] font-extrabold uppercase leading-[0.96] tracking-[0.015em] text-ink sm:text-[40px]"
          >
            Watch the walkthrough
          </h2>
          <p className="mt-1.5 max-w-[58ch] text-body text-ink-mute text-pretty">
            From ticking your shelf to cooking dinner — online with Nib or offline with Pom.
          </p>
          <div className="mt-5 overflow-hidden rounded-2xl border-[2.5px] border-ink bg-ink shadow-[8px_8px_0_var(--color-ink)] max-[639px]:shadow-[5px_5px_0_var(--color-ink)]">
            <video
              src={PROMO_VIDEO_URL}
              controls
              playsInline
              preload="metadata"
              className="block aspect-video w-full bg-ink"
            />
          </div>
        </section>

        {/* #DEMO: INTERACTIVE KITCHEN WORKBENCH */}
        <section
          id="demo"
          aria-labelledby="demo-title"
          className="reveal-sec ui-page scroll-mt-20 pt-9 sm:pt-12"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-tomato-deep">
            Live Workbench
          </p>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div className="min-w-0">
              <h2
                id="demo-title"
                className="font-display text-[32px] font-extrabold uppercase leading-[0.96] tracking-[0.015em] text-ink sm:text-[40px]"
              >
                Try the kitchen
              </h2>
              <p className="mt-1.5 max-w-[58ch] text-body text-ink-mute text-pretty">
                Toggle ingredients, switch styles, roll dinner.
              </p>
            </div>
            <p
              className="text-[12px] font-bold uppercase tracking-[0.08em] text-ink-mute tabular"
              role="status"
            >
              {demoHave.size === 0 ? 'Nothing ticked yet' : `${demoHave.size} in kitchen`}
            </p>
          </div>

          <div className="mt-5 rounded-2xl border-[1.5px] border-line-strong bg-panel p-4 sm:p-6">
            <div
              role="group"
              aria-label="Kitchen style"
              className="grid grid-cols-2 gap-1 rounded-lg border-[1.5px] border-line-strong bg-paper p-1"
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
                    className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-3 text-sm font-bold transition-colors sm:min-h-11 ${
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

            <div className="mt-5 flex flex-col gap-3 border-t-2 border-ink pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="ui-label">Your list</p>
                <p className="mt-1 text-sm font-semibold text-ink-soft text-pretty">
                  {pickedNames.length > 0
                    ? pickedNames.join(', ')
                    : 'Pick a few ingredients first.'}
                </p>
                {rolled && pickedNames.length > 0 && (
                  <p className="mt-1.5 text-sm font-bold text-basil" role="status">
                    Rolled style: {rolled} — Nib would cook these as a {rolled}.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-[auto_1fr] gap-2 sm:flex sm:flex-none">
                <button
                  type="button"
                  onClick={() => {
                    setDemoHave(new Set());
                    setRolled('');
                  }}
                  disabled={demoHave.size === 0}
                  className="ui-btn-secondary"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={rollStyle}
                  disabled={demoHave.size === 0}
                  className="ui-btn-primary"
                >
                  <IconShuffle width={15} height={15} />
                  Roll a style
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-mute text-pretty">
                {INGREDIENTS.length} ingredients in {GROUPS.length} groups.
              </p>
              <a
                href="/app"
                onClick={enterApp}
                className="ui-link inline-flex items-center gap-1.5"
              >
                Open Tomo with your own kitchen
                <IconArrow width={15} height={15} />
              </a>
            </div>
          </div>
        </section>

        {/* #FEATURES: THREE STEPS TO DINNER */}
        <section
          id="features"
          aria-labelledby="features-title"
          className="reveal-sec ui-page scroll-mt-20 pt-9 sm:pt-12"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-tomato-deep">
            How it works
          </p>
          <h2
            id="features-title"
            className="mt-1 font-display text-[32px] font-extrabold uppercase leading-[0.96] tracking-[0.015em] text-ink sm:text-[40px]"
          >
            Three steps to dinner
          </h2>
          <ol className="mt-5 list-none border-t-[2.5px] border-ink p-0">
            {FEATURES.map(({ mark, title, body, Icon }) => (
              <li
                key={mark}
                className="grid grid-cols-[44px_minmax(0,1fr)] items-start gap-4 border-b border-line py-5 sm:grid-cols-[64px_minmax(0,1fr)] sm:gap-6 sm:py-6"
              >
                <span
                  className="font-display text-[44px] font-extrabold leading-[0.85] text-tomato tabular"
                  aria-hidden="true"
                >
                  {mark}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 flex-none place-items-center rounded-md border border-line bg-panel text-ink-mute">
                      <Icon width={16} height={16} />
                    </span>
                    <h3 className="font-display text-[28px] font-extrabold uppercase leading-[0.96] text-ink">
                      {title}
                    </h3>
                  </div>
                  <p className="mt-2 max-w-[62ch] text-body leading-relaxed text-ink-soft text-pretty">
                    {body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* #MODES: ASK NIB vs ASK POM */}
        <section
          id="modes"
          aria-labelledby="modes-title"
          className="reveal-sec ui-page scroll-mt-20 pt-9 sm:pt-12"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-tomato-deep">
            Two Honest AI Modes
          </p>
          <h2
            id="modes-title"
            className="mt-1 font-display text-[32px] font-extrabold uppercase leading-[0.96] tracking-[0.015em] text-ink sm:text-[40px]"
          >
            Ask Nib online, or Pom offline
          </h2>
          <p className="mt-2 max-w-[58ch] text-body text-ink-mute text-pretty">
            Two modes. No fake fallbacks.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-[18px]">
            <article className="flex flex-col rounded-2xl border-[1.5px] border-line-strong bg-paper p-5">
              <div className="flex items-center gap-3.5">
                <span className="grid size-14 flex-none place-items-center rounded-xl border-[1.5px] border-ink bg-cream">
                  <Nib size={42} variant="online" title="Nib, online kitchen bot" />
                </span>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-tomato-deep">
                    Online Mode · Tomo Cloud
                  </div>
                  <h3 className="mt-0.5 font-display text-[28px] font-extrabold uppercase leading-[0.96] text-ink">
                    Ask Nib
                  </h3>
                </div>
              </div>
              <p className="mt-3.5 text-sm leading-relaxed text-ink-soft text-pretty">
                No download. Tomo Cloud writes replies from your kitchen, country, and
                recent chat whenever you are online.
              </p>
              <ul className="mt-4 grid list-none gap-2.5 border-t border-line p-0 pt-3.5 text-sm text-ink-soft">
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
                  Messages go to Tomo&apos;s server only when you send them.
                </li>
              </ul>
            </article>

            <article className="flex flex-col rounded-2xl border-[1.5px] border-line-strong bg-panel p-5">
              <div className="flex items-center gap-3.5">
                <span className="grid size-14 flex-none place-items-center rounded-xl border-[1.5px] border-ink bg-cream">
                  <Nib size={42} variant="offline" title="Pom, offline kitchen chef" />
                </span>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-basil-deep">
                    Offline Mode · Native llama.cpp
                  </div>
                  <h3 className="mt-0.5 font-display text-[28px] font-extrabold uppercase leading-[0.96] text-ink">
                    Ask Pom
                  </h3>
                </div>
              </div>
              <p className="mt-3.5 text-sm leading-relaxed text-ink-soft text-pretty">
                Download once, then cook and chat with zero internet. Powered natively by
                llama.cpp in the Android app.
              </p>
              <ul className="mt-4 grid list-none gap-2.5 border-t border-line p-0 pt-3.5 text-sm text-ink-soft">
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  ~1.0 GB one-time download. Cancel or delete any time.
                </li>
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  Runs natively on Android 9+ phones — no WebGPU needed.
                </li>
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  If missing, Pom clearly prompts you to download or switch.
                </li>
              </ul>
            </article>
          </div>
        </section>

        {/* #COUNTRY: LOCAL STAPLES */}
        <section
          id="country"
          aria-labelledby="country-title"
          className="reveal-sec ui-page scroll-mt-20 pt-9 sm:pt-12"
        >
          <div className="rounded-2xl border-[1.5px] border-line-strong bg-panel p-5 sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-tomato-deep">
              Country-Aware Pantry
            </p>
            <h2
              id="country-title"
              className="mt-1 font-display text-[32px] font-extrabold uppercase leading-[0.96] tracking-[0.015em] text-ink sm:text-[40px]"
            >
              Cooking that fits your country
            </h2>
            <p className="mt-2 max-w-[58ch] text-body text-ink-mute text-pretty">
              Real local staples added for your home kitchen.
            </p>

            <div
              className="mt-4 flex flex-nowrap gap-2 overflow-x-auto pb-1.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
              role="group"
              aria-label="Select country"
            >
              {SHOWCASE_COUNTRIES.map((country) => {
                const active = selectedCountry === country;
                return (
                  <button
                    key={country}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedCountry(country)}
                    className={`min-h-11 flex-none rounded-md border px-3 text-[13px] font-semibold transition-colors sm:min-h-10 ${
                      active
                        ? 'border-ink bg-ink text-cream'
                        : 'border-line-strong bg-paper text-ink-soft hover:border-ink hover:text-ink'
                    }`}
                  >
                    {country}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {showcaseStaples.map((staple) => (
                <span
                  key={staple.id}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-basil bg-basil-tint px-3 text-sm font-semibold text-ink"
                >
                  {staple.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* #ANDROID: INSTALL SECTION */}
        {!native && (
          <section
            id="android"
            aria-labelledby="install-title"
            className="reveal-sec ui-page scroll-mt-20 pt-9 sm:pt-12"
          >
            <div className="rounded-2xl border-[1.5px] border-line-strong bg-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-tomato-deep">
                  Website and Android App
                </p>
                {typeof downloadCount === 'number' && (
                  <span
                    className="inline-flex items-center rounded border border-line-strong bg-paper px-2.5 py-1 text-[12px] font-bold tabular text-ink"
                    aria-live="polite"
                  >
                    {downloadCount.toLocaleString()}{' '}
                    {downloadCount === 1 ? 'download' : 'downloads'}
                  </span>
                )}
              </div>
              <h2
                id="install-title"
                className="mt-1 font-display text-[32px] font-extrabold uppercase leading-[0.96] tracking-[0.015em] text-ink sm:text-[40px]"
              >
                Put Tomo on your phone
              </h2>
              <p className="mt-2 max-w-[60ch] text-body text-ink-mute text-pretty">
                Install as a PWA in your browser, or grab the Android APK for native
                offline Pom.
              </p>

              <div className="mt-4 flex flex-wrap gap-2.5">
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

              <p className="mt-2.5 text-meta text-ink-mute text-pretty">
                Direct APK install for Android, separate from the website. The APK is
                debug-signed. Allow installs from your browser when Android asks.
              </p>

              <div className="landing-install-grid mt-6">
                <InstallList title="Android app (APK)" steps={APK_STEPS} />
                <InstallList
                  title="Website on Android (Chrome PWA)"
                  steps={CHROME_STEPS}
                />
                <InstallList
                  title="Website on iPhone & iPad (Safari PWA)"
                  steps={SAFARI_STEPS}
                />
              </div>
            </div>
          </section>
        )}
      </main>

      {/* ==================== FOOTER ==================== */}
      <footer className="mt-12 border-t-[1.5px] border-line pb-[max(2rem,calc(1rem+var(--sa-bottom)))] pt-6 text-meta text-ink-mute">
        <div className="ui-page flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p className="m-0">
            TOMO — Today&apos;s Original Meal Options · cook from what you have.
          </p>
          <nav aria-label="Footer links" className="flex flex-wrap gap-x-5 gap-y-2">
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
      <ol className="mt-2 list-none border-t-[1.5px] border-ink p-0">
        {steps.map((step, index) => (
          <li
            key={step}
            className="grid grid-cols-[20px_1fr] items-start gap-2.5 border-b border-line py-2.5"
          >
            <span
              className="font-display text-[20px] font-extrabold leading-none text-basil tabular"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <span className="text-sm leading-snug text-ink-soft text-pretty">
              {step}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
