import { useEffect, useRef, useState } from 'react';
import { isNativeApp, isStandalone } from './platform.js';
import { useFocusTrap } from './useFocusTrap.js';
import { useClosing } from './useClosing.js';
import { useOnlineStatus } from './useOnlineStatus.js';
import Nib from './Nib.jsx';
import { nibCharacter, offlineVariantForTier } from './characters.js';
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

// On-device offline check. Reads the installed-app mode and the files saved by
// Tomo's service worker. Makes no network request.
async function checkOffline() {
  const native = isNativeApp();
  const standalone = native || isStandalone();

  let workerActive = false;
  const files = [];
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    workerActive = registration?.active?.state === 'activated';
    const names = (await caches.keys()).filter((name) => name.startsWith('tomo-'));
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
  const hasIcons = ['/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'].every(
    (path) => paths.has(path)
  );
  const savedOk =
    native || (workerActive && hasShell && hasScript && hasStyle && fonts >= 2 && hasIcons);
  const saveDetail = native
    ? 'Bundled inside the installed app on this device. Works offline immediately.'
    : savedOk
      ? `${paths.size} files saved on this device: app, script, styles, ${fonts} fonts and icons.`
      : import.meta.env.DEV
        ? 'This is the dev server. The built app and the installed app save files for offline use.'
        : 'Files are not ready yet. Keep Tomo open online for a moment, then run the check again.';

  return { standalone, savedOk, saveDetail };
}

export default function OfflineDialog({ open = true, modelApi, onClose }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const { mounted, closing } = useClosing(open, 200);
  useFocusTrap(panelRef, mounted, closeRef);
  if (!mounted) return null;
  const online = useOnlineStatus();

  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(true);

  const run = () => {
    setChecking(true);
    checkOffline().then((next) => {
      setResult(next);
      setChecking(false);
    });
  };

  useEffect(() => {
    let alive = true;
    setChecking(true);
    checkOffline().then((next) => {
      if (!alive) return;
      setResult(next);
      setChecking(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  const ready = Boolean(result && result.standalone && result.savedOk);
  let verdict = 'Not ready offline yet';
  let verdictText =
    'Open Tomo online once in the built app. Let it finish loading, then run the check again.';
  if (ready) {
    verdict = 'Ready offline';
    verdictText =
      'Tomo runs as an installed app with no internet. For Tomo chat with no internet, download the Tomo Model in Chat settings.';
  } else if (result && result.savedOk) {
    verdict = 'Saved, not installed';
    verdictText =
      'The files are saved in this browser tab. Install Tomo to your home screen, open it from there, and run the check again.';
  } else if (result && import.meta.env.DEV) {
    verdictText =
      'This is the dev server. Offline files are saved only in the built app and the installed app.';
  }

  const offlineVariant = offlineVariantForTier(modelApi?.model?.tier);
  const offlineChar = nibCharacter(offlineVariant);
  const modelCached = Boolean(modelApi?.cached);
  const modelText =
    modelApi?.support?.phase === 'unsupported'
      ? 'Not supported in this browser'
      : modelCached
        ? 'Downloaded'
        : modelApi?.downloadState?.phase === 'downloading'
          ? 'Downloading'
          : 'Not downloaded';

  return (
    <div
      className={`fixed inset-0 z-[70] flex items-end justify-center bg-scrim pb-[var(--sa-bottom)] ${closing ? 'scrim-out' : 'animate-scrim-in'} sm:items-center sm:p-6`}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`flex max-h-[92dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-2xl bg-paper ${closing ? 'sheet-out' : 'animate-sheet-in'} sm:max-h-[88dvh] sm:rounded-2xl`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="offline-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex flex-none items-center gap-3 border-b border-line bg-panel px-4 py-3 sm:px-5">
          <span className="ui-avatar size-10">
            <Nib size={32} variant={offlineVariant} title={`${offlineChar.name}, ${offlineChar.description}`} />
          </span>
          <h2 id="offline-title" className="ui-title min-w-0 flex-1">
            Offline check
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close offline check"
            className="ui-icon-btn"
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
                  ready ? 'border-basil bg-basil-tint' : 'border-line-strong bg-panel'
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
                <p className="mt-1 text-sm text-ink-soft text-pretty">{verdictText}</p>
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
                  ok={modelCached}
                  label="Tomo Model (offline AI)"
                  value={modelText}
                  detail={
                    modelCached
                      ? 'Offline mode can use the downloaded model with no internet.'
                      : 'Needed for Ask Tomo with no internet. Download it in Chat settings. Online mode needs a connection.'
                  }
                />
                <CheckRow
                  ok={null}
                  label="Connection"
                  value={online ? 'Online' : 'Offline'}
                  detail={
                    online
                      ? 'Turn on airplane mode, then run the check again.'
                      : 'No connection. Online mode needs internet; Offline mode uses the downloaded Tomo Model.'
                  }
                />
              </ul>

              <button
                type="button"
                onClick={run}
                disabled={checking}
                className="ui-btn-primary mt-4"
              >
                {checking ? 'Checking…' : 'Run check again'}
              </button>
            </>
          ) : (
            <p className="mt-3 text-sm font-semibold text-ink-mute" role="status">
              Checking this device…
            </p>
          )}

          <section className="mt-6" aria-labelledby="install-title">
            <h3 id="install-title" className="ui-title">
              Install on a phone
            </h3>
            <p className="mt-1.5 text-sm text-ink-mute text-pretty">
              Open Tomo online once, then add it to your home screen.
            </p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 sm:gap-6">
              <InstallSteps title="Android (Chrome)" steps={ANDROID_STEPS} />
              <InstallSteps title="iPhone and iPad (Safari)" steps={IOS_STEPS} />
            </div>
            <p className="mt-4 rounded-lg bg-panel px-3 py-2.5 text-sm text-ink-soft text-pretty">
              <strong className="font-semibold text-ink">To test offline:</strong>{' '}
              open Tomo from the home screen, turn on airplane mode, then run
              this check again. The first row shows Installed. For chat with no
              internet, download the Tomo Model first.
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
      <h4 className="ui-label">{title}</h4>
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
