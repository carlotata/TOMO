import { useEffect, useState } from 'react';
import { RECIPES } from '../data/recipes.js';
import { askNib } from './rag.js';
import Nib from './Nib.jsx';
import { IconCheck, IconClose } from './icons.jsx';

const ANDROID_STEPS = [
  'Open Tomo in Chrome.',
  'Tap the three-dot menu at the top right.',
  'Tap “Install app” or “Add to Home screen”.',
  'Tap “Install”.',
  'Open Tomo from your home screen.',
];

const IOS_STEPS = [
  'Open Tomo in Safari.',
  'Tap the Share button (a square with an up arrow).',
  'Tap “Add to Home Screen”.',
  'Tap “Add”.',
  'Open Tomo from your home screen.',
];

// On-device offline check. Reads the installed-app mode, the files saved by
// Tomo's service worker, and the local recipe helper. Makes no network request.
async function checkOffline(have) {
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.navigator.standalone === true;

  let workerActive = false;
  const files = [];
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    workerActive = registration?.active?.state === 'activated';
    // Only the caches made by Tomo's service worker.
    const names = (await caches.keys()).filter((name) =>
      name.startsWith('tomo-')
    );
    for (const name of names) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        files.push(new URL(request.url).pathname);
      }
    }
  } catch {
    // No service worker or cache storage on this page.
  }

  const paths = new Set(files);
  const hasShell = paths.has('/');
  const hasScript = [...paths].some((path) => /^\/assets\/.*\.js$/.test(path));
  const hasStyle = [...paths].some((path) => /^\/assets\/.*\.css$/.test(path));
  const fonts = [...paths].filter((path) => /\.woff2?$/.test(path)).length;
  const hasIcons = [
    '/icon-192.png',
    '/icon-512.png',
    '/apple-touch-icon.png',
  ].every((path) => paths.has(path));
  const savedOk =
    workerActive && hasShell && hasScript && hasStyle && fonts >= 2 && hasIcons;
  const saveDetail = savedOk
    ? `${paths.size} files saved on this device: app, script, styles, ${fonts} fonts and icons.`
    : import.meta.env.DEV
      ? 'This is the dev server. The built app and the installed app save files for offline use.'
      : 'Files are not ready yet. Keep Tomo open online for a moment, then run the check again.';

  let ragOk = false;
  let ragDetail = 'The recipe helper did not answer. Reload the app.';
  try {
    const answer = askNib('what can I cook with eggs and rice?', have);
    ragOk =
      RECIPES.length > 0 &&
      answer.paragraphs.length > 0 &&
      answer.suggestions.length > 0;
    if (ragOk) {
      ragDetail = `${RECIPES.length} recipes are built into the app. Nib answers from them on this device.`;
    }
  } catch {
    // Keep the failure message above.
  }

  return { standalone, savedOk, saveDetail, ragOk, ragDetail };
}

export default function OfflineDialog({ have, closeRef, onClose }) {
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(true);
  const [online, setOnline] = useState(() => navigator.onLine);

  const run = () => {
    setChecking(true);
    checkOffline(have).then((next) => {
      setResult(next);
      setChecking(false);
    });
  };

  useEffect(() => {
    run();
  }, [have]);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const ready = !!result && result.standalone && result.savedOk && result.ragOk;
  let verdict = 'Not ready offline yet';
  let verdictText =
    'Open Tomo online once in the built app. Let it finish loading, then run the check again.';
  if (ready) {
    verdict = 'Ready offline';
    verdictText =
      'Tomo runs as an installed app with no internet. Turn on airplane mode, then run the check again to prove it.';
  } else if (result && result.savedOk && result.ragOk) {
    verdict = 'Saved, not installed';
    verdictText =
      'The files are saved in this browser tab. Install Tomo to your home screen, open it from there, and run the check again.';
  } else if (result && import.meta.env.DEV) {
    verdictText =
      'This is the dev server. Offline files are saved only in the built app and the installed app.';
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-scrim animate-scrim-in sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-2xl bg-paper animate-msg-in sm:max-h-[88dvh] sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="offline-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-line bg-panel px-4 py-3 sm:px-5">
          <span className="grid size-10 flex-none place-items-center rounded-lg border border-line bg-cream">
            <Nib size={32} />
          </span>
          <h2
            id="offline-title"
            className="min-w-0 flex-1 font-display text-title font-bold uppercase leading-none tracking-[0.015em] text-ink"
          >
            Offline check
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close offline check"
            className="grid size-10 flex-none place-items-center rounded-lg border border-ink/25 bg-paper text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
          >
            <IconClose width={18} height={18} />
          </button>
        </header>

        <div className="overflow-y-auto overscroll-contain px-4 pb-6 pt-4 sm:px-5">
          <p className="text-sm text-ink-soft text-pretty">
            This check runs on this device. It needs no internet.
          </p>

          {result ? (
            <>
              <div
                className={`mt-3 rounded-lg border px-3 py-2.5 ${
                  ready
                    ? 'border-basil bg-basil-tint'
                    : 'border-line-strong bg-panel'
                }`}
                role="status"
                aria-live="polite"
              >
                <p
                  className={`font-display text-status font-bold uppercase tracking-[0.015em] ${
                    ready ? 'text-basil-deep' : 'text-ink'
                  }`}
                >
                  {verdict}
                </p>
                <p className="mt-1 text-sm text-ink-soft text-pretty">
                  {verdictText}
                </p>
              </div>

              <ul className="mt-3 list-none border-t border-line p-0">
                <CheckRow
                  ok={result.standalone}
                  label="Installed app"
                  value={result.standalone ? 'Installed' : 'Browser tab'}
                  detail={
                    result.standalone
                      ? 'Tomo is open as an installed app.'
                      : 'Tomo is open in a browser tab. Install it to run it as an app.'
                  }
                />
                <CheckRow
                  ok={result.savedOk}
                  label="Saved for offline"
                  value={result.savedOk ? 'Saved' : 'Not saved'}
                  detail={result.saveDetail}
                />
                <CheckRow
                  ok={result.ragOk}
                  label="Nib and recipes"
                  value={result.ragOk ? 'Ready' : 'Not ready'}
                  detail={result.ragDetail}
                />
                <CheckRow
                  ok={null}
                  label="Connection"
                  value={online ? 'Online' : 'Offline'}
                  detail={
                    online
                      ? 'Turn on airplane mode, then run the check again.'
                      : 'No connection. This is the offline test.'
                  }
                />
              </ul>

              <button
                type="button"
                onClick={run}
                disabled={checking}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-ink px-3.5 py-2 text-sm font-semibold text-cream transition-colors hover:bg-ink-deep disabled:cursor-not-allowed disabled:opacity-50"
              >
                {checking ? 'Checking…' : 'Run check again'}
              </button>
            </>
          ) : (
            <p
              className="mt-3 text-sm font-semibold text-ink-mute"
              role="status"
            >
              Checking this device…
            </p>
          )}

          <section className="mt-6" aria-labelledby="install-title">
            <h3
              id="install-title"
              className="font-display text-title font-bold uppercase tracking-[0.015em] text-ink"
            >
              Install on a phone
            </h3>
            <p className="mt-1.5 text-sm text-ink-mute text-pretty">
              Open Tomo online once. Then add it to your home screen.
            </p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 sm:gap-6">
              <InstallSteps title="Android (Chrome)" steps={ANDROID_STEPS} />
              <InstallSteps title="iPhone and iPad (Safari)" steps={IOS_STEPS} />
            </div>
            <p className="mt-4 rounded-lg bg-panel px-3 py-2.5 text-sm text-ink-soft text-pretty">
              <strong className="font-semibold text-ink">
                To test offline:
              </strong>{' '}
              open Tomo from the home screen, turn on airplane mode, then run
              this check again. The first row shows Installed, and Ask Nib
              still answers.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function CheckRow({ ok, label, value, detail }) {
  return (
    <li className="flex items-start gap-3 border-b border-line py-3">
      <span
        className={`mt-0.5 grid size-5 flex-none place-items-center rounded-full border-2 ${
          ok === null
            ? 'border-ink-mute bg-paper'
            : ok
              ? 'border-basil bg-basil text-paper'
              : 'border-tomato bg-paper text-tomato-deep'
        }`}
        aria-hidden="true"
      >
        {ok === null ? (
          <span className="size-1.5 rounded-full bg-ink-mute" />
        ) : ok ? (
          <IconCheck width={11} height={11} />
        ) : (
          <IconClose width={10} height={10} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span className="text-body font-semibold text-ink">{label}</span>
          <span
            className={`text-label font-bold uppercase tracking-[0.07em] ${
              ok === null
                ? 'text-ink-mute'
                : ok
                  ? 'text-basil'
                  : 'text-tomato-deep'
            }`}
          >
            {value}
          </span>
        </span>
        <span className="mt-0.5 block text-sm text-ink-mute text-pretty">
          {detail}
        </span>
      </span>
    </li>
  );
}

function InstallSteps({ title, steps }) {
  return (
    <div>
      <h4 className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
        {title}
      </h4>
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
