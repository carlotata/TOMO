import { useState } from 'react';
import Nib from './lib/Nib.jsx';
import { IconArrow, IconChat, IconKitchen, IconList } from './lib/icons.jsx';

const FEATURES = [
  {
    mark: '01',
    title: 'Tick your kitchen',
    body: 'Pick from 46 everyday ingredients in eight groups. Tomo keeps your list on the device.',
    Icon: IconKitchen,
  },
  {
    mark: '02',
    title: 'See what is ready',
    body: 'Forty simple recipes sort by what is missing. Each row names the items you still need.',
    Icon: IconList,
  },
  {
    mark: '03',
    title: 'Ask Nib',
    body: 'Online answers come from Tomo Cloud. Offline, add a small Tomo Model or use the plain recipe search. Recipe cards always come from the local recipes.',
    Icon: IconChat,
  },
];

const ANDROID = [
  'Open Tomo in Chrome.',
  'Tap the three-dot menu at the top right.',
  'Tap “Install app” or “Add to Home screen”.',
  'Tap “Install”.',
  'Open Tomo from your home screen.',
];

const IOS = [
  'Open Tomo in Safari.',
  'Tap the Share button (a square with an up arrow).',
  'Tap “Add to Home Screen”.',
  'Tap “Add”.',
  'Open Tomo from your home screen.',
];

export default function Landing() {
  const [downloading, setDownloading] = useState(false);
  const handleDownload = (event) => {
    if (downloading) {
      event.preventDefault();
      return;
    }
    setDownloading(true);
    window.setTimeout(() => setDownloading(false), 6000);
  };
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="bg-tomato text-cream">
        <div className="ui-page flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-5 pt-4 sm:pb-6 sm:pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 grid size-10 flex-none place-items-center rounded-lg bg-cream sm:size-11">
              <Nib size={34} title="Nib, the Tomo kitchen sprite" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-hero-sm font-extrabold uppercase tracking-[0.015em] text-cream sm:text-hero">
                Tomo
              </p>
              <p className="mt-1 text-sm font-semibold uppercase tracking-[0.08em] text-cream-soft">
                Today's Original Meal Options
              </p>
              <p className="mt-1 max-w-[40ch] text-sm leading-snug text-cream-soft text-pretty sm:text-body">
                Cook from what you have.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="ui-page pb-16 pt-6 sm:pt-8">
        <section className="max-w-[58ch]">
          <h1 className="font-display text-hero-sm font-extrabold uppercase tracking-[0.012em] text-ink text-balance sm:text-hero">
            Cook from what you have
          </h1>
          <p className="mt-2 text-sm font-semibold uppercase tracking-[0.08em] text-ink-mute">
            Today's Original Meal Options
          </p>
          <p className="mt-3 max-w-[52ch] text-body leading-relaxed text-ink-soft text-pretty">
            Tick what is in your kitchen. Tomo sorts forty simple recipes by
            what you can make now, names what is missing, and lets you ask Nib
            for ideas — even with no connection.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href="/app"
              className="ui-btn-primary min-h-11 px-4"
            >
              Launch Tomo
              <IconArrow width={16} height={16} />
            </a>
            <a
              href="https://github.com/carlotata/TOMO/releases/latest/download/tomo.apk"
              download
              onClick={handleDownload}
              aria-disabled={downloading}
              className={`ui-btn-secondary min-h-11 px-4 ${downloading ? 'pointer-events-none opacity-70' : ''}`}
            >
              {downloading ? (
                <>
                  <span className="ui-spinner" aria-hidden="true" />
                  Downloading…
                </>
              ) : (
                <>
                  Download Android app
                  <IconArrow width={16} height={16} />
                </>
              )}
            </a>
            <span className="text-meta font-medium text-ink-mute">
              Free. No account. Works offline.
            </span>
          </div>
        </section>

        <section aria-labelledby="features-title" className="mt-8 sm:mt-10">
          <h2 id="features-title" className="ui-heading">
            Three steps to dinner
          </h2>
          <ol className="mt-3 list-none border-t-2 border-ink p-0">
            {FEATURES.map(({ mark, title, body, Icon }) => (
              <li
                key={mark}
                className="flex items-start gap-3.5 border-b border-line py-4 sm:gap-5"
              >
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
                  <span className="mt-1.5 block max-w-[60ch] text-sm leading-relaxed text-ink-soft text-pretty sm:text-body">
                    {body}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="install-title"
          className="ui-panel mt-8 sm:mt-10"
        >
          <h2 id="install-title" className="ui-heading">
            Put Tomo on your home screen
          </h2>
          <p className="mt-1.5 max-w-[56ch] text-sm text-ink-mute text-pretty">
            Open Tomo online once, then add it to your home screen. It opens
            like an app and keeps working without internet.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/carlotata/TOMO/releases/latest/download/tomo.apk"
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
                  Download Android APK
                  <IconArrow width={16} height={16} />
                </>
              )}
            </a>
            <span className="text-meta text-ink-mute">
              Direct install for Android. Allow installs from your browser when
              asked.
            </span>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 sm:gap-7">
            <InstallList title="Android (Chrome)" steps={ANDROID} />
            <InstallList title="iPhone and iPad (Safari)" steps={IOS} />
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="ui-page flex flex-wrap items-center justify-between gap-3 py-5 text-meta text-ink-mute">
          <p>TOMO — Today's Original Meal Options · cook from what you have.</p>
          <a href="/app" className="ui-link">
            Open the app
          </a>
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
          <li
            key={step}
            className="flex items-start gap-2.5 border-b border-line py-2"
          >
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
