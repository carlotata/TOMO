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
    body: 'Online answers come from Gemini. Offline, add a small on-device model or use the plain recipe search. Recipe cards always come from the 40 local recipes.',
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
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="bg-tomato text-cream">
        <div className="mx-auto flex max-w-[1080px] flex-wrap items-end justify-between gap-x-6 gap-y-4 px-4 pb-6 pt-4 sm:px-6 sm:pb-8 sm:pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 grid size-10 flex-none place-items-center rounded-lg bg-cream sm:size-11">
              <Nib size={34} title="Nib, the Tomo kitchen sprite" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-hero-sm font-extrabold uppercase tracking-[0.015em] text-cream sm:text-hero">
                Tomo
              </p>
              <p className="mt-1 max-w-[40ch] text-sm leading-snug text-cream-soft text-pretty sm:text-body">
                Cook from what you have.
              </p>
            </div>
          </div>
          <a
            href="/app"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-cream px-3.5 py-2 text-sm font-semibold text-tomato-deep transition-colors hover:bg-cream-soft"
          >
            Launch the app
            <IconArrow width={16} height={16} />
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-[1080px] px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        <section className="max-w-[58ch]">
          <h1 className="font-display text-hero-sm font-extrabold uppercase tracking-[0.012em] text-ink text-balance sm:text-hero">
            What can you cook right now?
          </h1>
          <p className="mt-3 max-w-[52ch] text-body leading-relaxed text-ink-soft text-pretty">
            Tick what is in your kitchen. Tomo sorts forty simple recipes by
            what you can make now, names what is missing, and lets you ask Nib
            for ideas — even with no connection.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href="/app"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-ink-deep"
            >
              Launch Tomo
              <IconArrow width={16} height={16} />
            </a>
            <span className="text-meta font-medium text-ink-mute">
              Free. No account. Install it as an app if you like.
            </span>
          </div>
        </section>

        <section aria-labelledby="features-title" className="mt-10 sm:mt-12">
          <h2
            id="features-title"
            className="font-display text-title font-bold uppercase tracking-[0.015em] text-ink text-balance sm:text-heading"
          >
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
          className="mt-10 rounded-2xl border border-line bg-panel p-4 sm:p-6"
        >
          <h2
            id="install-title"
            className="font-display text-title font-bold uppercase tracking-[0.015em] text-ink text-balance sm:text-heading"
          >
            Put Tomo on your home screen
          </h2>
          <p className="mt-1.5 max-w-[56ch] text-sm text-ink-mute text-pretty">
            Open Tomo online once, then add it to your home screen. It opens
            like an app and keeps working without internet.
          </p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 sm:gap-7">
            <InstallList title="Android (Chrome)" steps={ANDROID} />
            <InstallList title="iPhone and iPad (Safari)" steps={IOS} />
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1080px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-meta text-ink-mute sm:px-6">
          <p>Tomo — cook from what you have.</p>
          <a
            href="/app"
            className="font-semibold text-tomato-deep underline underline-offset-[3px] transition-colors hover:text-ink"
          >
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
      <h3 className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
        {title}
      </h3>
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
