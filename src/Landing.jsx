import { useEffect, useState } from 'react';
import { GROUPS, INGREDIENT_MAP, INGREDIENTS, ingredientImage } from './lib/ingredients.js';
import Nib from './lib/Nib.jsx';
import { dismissBootSplash } from './lib/Splash.jsx';
import {
  IconArrow,
  IconChat,
  IconCheck,
  IconCloud,
  IconCpu,
  IconDownload,
  IconGlobe,
  IconKitchen,
  IconShuffle,
} from './lib/icons.jsx';

const APK_URL =
  'https://github.com/carlotata/TOMO/releases/latest/download/tomo.apk';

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
    body: `Pick from ${INGREDIENTS.length} everyday ingredients in ${GROUPS.length} groups, including basics like salt, vinegar, soy sauce, garlic and onion. Accordion or image tiles, your choice.`,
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
    body: 'Chat about what to cook, swaps, timing or meal ideas. Online mode uses Tomo Cloud; Offline mode uses the Tomo Model on your device. Save recipes Nib writes to your own list.',
    Icon: IconChat,
  },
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

export default function Landing() {
  useEffect(() => {
    dismissBootSplash();
  }, []);
  const [downloading, setDownloading] = useState(false);
  const [demoHave, setDemoHave] = useState(() => new Set(['egg', 'rice', 'onion']));
  const [rolled, setRolled] = useState('');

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

  const handleDownload = (event) => {
    if (downloading) {
      event.preventDefault();
      return;
    }
    setDownloading(true);
    window.setTimeout(() => setDownloading(false), 6000);
  };

  const pickedNames = [...demoHave].map((id) => INGREDIENT_MAP[id]?.name || id);

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="bg-tomato pt-safe text-cream">
        <div className="ui-page flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3.5 sm:py-4">
          <a href="/landing" className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-10 flex-none place-items-center rounded-lg bg-cream sm:size-11">
              <Nib size={34} title="Nib, the Tomo kitchen sprite" />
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
          <nav aria-label="Landing links" className="flex flex-none items-center gap-2">
            <a
              href="/terms?from=landing"
              className="min-h-11 px-2 py-2 text-sm font-semibold text-cream-soft hover:text-cream"
            >
              Terms
            </a>
            <a href="/app" className="ui-btn-cream">
              Open Tomo
              <IconArrow width={16} height={16} />
            </a>
          </nav>
        </div>
      </header>

      <main className="ui-page pb-16 pt-7 sm:pt-10">
        <section className="max-w-[62ch]">
          <h1 className="font-display text-hero font-extrabold uppercase leading-[0.95] tracking-[0.012em] text-ink text-balance">
            Cook from what you have
          </h1>
          <p className="mt-3 max-w-[54ch] text-body leading-relaxed text-ink-soft text-pretty">
            Tick what is in your kitchen or list what you have for a random
            meal. Nib picks a style, writes a recipe and chats with you about
            cooking. Your kitchen, chat and saved recipes stay on this device.
          </p>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <a href="/app" className="ui-btn-primary">
              Launch Tomo
              <IconArrow width={16} height={16} />
            </a>
            <a
              href={APK_URL}
              download
              onClick={handleDownload}
              aria-disabled={downloading}
              className={`ui-btn-secondary ${downloading ? 'pointer-events-none opacity-70' : ''}`}
            >
              {downloading ? (
                <>
                  <span className="ui-spinner" aria-hidden="true" />
                  Downloading…
                </>
              ) : (
                <>
                  <IconDownload width={16} height={16} />
                  Download Android app
                </>
              )}
            </a>
            <span className="text-meta font-medium text-ink-mute">
              Free. No account. Works offline.
            </span>
          </div>
        </section>

        <section aria-labelledby="demo-title" className="mt-9 sm:mt-11">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div className="min-w-0">
              <h2 id="demo-title" className="ui-heading">
                Try the kitchen
              </h2>
              <p className="mt-1.5 max-w-[58ch] text-sm text-ink-mute text-pretty">
                Tap ingredients you have, then roll a cooking style. In the app,
                Nib writes the meal around this list.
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
            <div className="flex flex-wrap gap-2" role="group" aria-label="Demo ingredients">
              {DEMO_INGREDIENTS.map((id) => {
                const active = demoHave.has(id);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleDemo(id)}
                    className={`inline-flex min-h-12 items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors active:scale-[0.98] sm:min-h-11 ${
                      active
                        ? 'border-basil bg-basil text-paper hover:bg-basil-deep'
                        : 'border-line-strong bg-paper text-ink-soft hover:border-ink hover:text-ink'
                    }`}
                  >
                    <img
                      src={ingredientImage(id)}
                      alt=""
                      loading="lazy"
                      draggable="false"
                      className="size-6 flex-none select-none object-contain"
                    />
                    {INGREDIENT_MAP[id]?.name || id}
                  </button>
                );
              })}
            </div>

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
                {INGREDIENTS.length} ingredients in {GROUPS.length} groups,
                with everyday basics included.
              </p>
              <a href="/app" className="ui-link inline-flex items-center gap-1.5">
                Open Tomo with your own kitchen
                <IconArrow width={15} height={15} />
              </a>
            </div>
          </div>
        </section>

        <section aria-labelledby="features-title" className="mt-9 sm:mt-11">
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

        <section aria-labelledby="nib-title" className="mt-9 sm:mt-11">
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
                  Two sizes: Lite (about 380 MB, faster) and Full (about
                  1.6 GB, smarter). Download on web or Android, and cancel any
                  time.
                </li>
                <li className="flex items-start gap-2">
                  <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                  Needs WebGPU in your browser. Supported Android phones can
                  download it in the app.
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
              Tell Tomo your country in onboarding or Settings. Nib adjusts meal
              ideas, seasonings and cooking style to home cooking from where you
              live, and it remembers everyday basics such as salt, pepper,
              vinegar, cooking oil, soy sauce, garlic and onion.
            </p>
          </div>
        </section>

        <section aria-labelledby="install-title" className="mt-9 sm:mt-11">
          <div className="rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
            <p className="ui-label">Android first</p>
            <h2 id="install-title" className="ui-heading mt-1.5">
              Put Tomo on your Android phone
            </h2>
            <p className="mt-1.5 max-w-[62ch] text-sm text-ink-soft text-pretty">
              Use the Android app for the full offline experience, including
              safe-area layout, Back button support and home-screen access. The
              web app also installs from Chrome or Safari.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href={APK_URL}
                download
                onClick={handleDownload}
                aria-disabled={downloading}
                className={`ui-btn-primary ${downloading ? 'pointer-events-none opacity-70' : ''}`}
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
              <a href="/app" className="ui-btn-secondary">
                Open the web app
                <IconArrow width={16} height={16} />
              </a>
            </div>
            <p className="mt-2 text-meta text-ink-mute text-pretty">
              Direct install for Android. The APK is debug-signed. Allow installs
              from your browser when Android asks.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-3 sm:gap-6">
              <InstallList title="Android app (APK)" steps={APK_STEPS} />
              <InstallList title="Android (Chrome)" steps={CHROME_STEPS} />
              <InstallList title="iPhone and iPad (Safari)" steps={SAFARI_STEPS} />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="ui-page flex flex-col gap-2 py-5 text-meta text-ink-mute sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p>TOMO — Today&apos;s Original Meal Options · cook from what you have.</p>
          <nav aria-label="Footer links" className="flex flex-wrap gap-x-4 gap-y-2">
            <a href="/app" className="ui-link">
              Open the app
            </a>
            <a href="/terms?from=landing" className="ui-link">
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
