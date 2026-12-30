import { Component, lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import Nib from './lib/Nib.jsx';
import Splash from './lib/Splash.jsx';
import { isNativeApp } from './lib/platform.js';
import './index.css';

const App = lazy(() => import('./App.jsx'));
const Landing = lazy(() => import('./Landing.jsx'));
const Terms = lazy(() => import('./Terms.jsx'));

// The workspace is the app: `/app` always opens it, and `/` opens the
// workspace after the cook has entered the app once. On the first visit to
// `/`, `/` shows the landing page. The landing page also lives at `/landing`.
// Terms and Services live at `/terms`.
const ENTERED_KEY = 'tomo:entered-app';
const path = window.location.pathname.replace(/\/+$/, '') || '/';

function hasEnteredApp() {
  try {
    return window.localStorage.getItem(ENTERED_KEY) === '1';
  } catch {
    return false;
  }
}

const native = isNativeApp();
// The installed Android app opens the workspace directly. The landing page
// stays reachable at /landing.
if (native) {
  try {
    window.localStorage.setItem(ENTERED_KEY, '1');
  } catch {
    // Storage can be blocked. Native still opens the workspace.
  }
}

const isLanding =
  path === '/landing' || (path === '/' && !native && !hasEnteredApp());
const isTerms = path === '/terms';

// A failed chunk load or render must never leave a plain white screen. Show
// a recovery card on the paper ground with a reload button instead.
class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    try {
      document.getElementById('boot-splash')?.remove();
      console.error('Tomo could not start', error);
    } catch {
      // Nothing else to clear.
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        className="fixed inset-0 z-[130] grid place-items-center bg-paper px-6 text-center"
        role="alert"
      >
        <div className="flex max-w-sm flex-col items-center">
          <Nib size={80} mood="think" variant="tomo" />
          <p className="mt-4 font-display text-title font-extrabold uppercase tracking-[0.02em] text-ink">
            Tomo could not start
          </p>
          <p className="mt-2 text-body text-ink-soft text-pretty">
            Your kitchen is saved on this device. Reload Tomo to try again.
            {isNativeApp()
              ? ' If it keeps happening, install the latest Android app (APK).'
              : ' If it keeps happening, update the website or reinstall the web app.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="ui-btn-primary mt-4"
          >
            Reload Tomo
          </button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      {isLanding ? (
        <Suspense fallback={<PageSkeleton />}>
          <Landing />
        </Suspense>
      ) : isTerms ? (
        <Suspense fallback={<PageSkeleton />}>
          <Terms />
        </Suspense>
      ) : (
        <Suspense fallback={<Splash />}>
          <App />
        </Suspense>
      )}
      {!native && <Analytics />}
    </AppErrorBoundary>
  </StrictMode>
);

function PageSkeleton() {
  return (
    <div
      className="min-h-dvh bg-paper"
      role="status"
      aria-live="polite"
      aria-label="Loading Tomo"
    >
      <div className="bg-tomato pb-3.5 pt-3.5">
        <div className="ui-page flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <div className="size-10 animate-skeleton rounded-lg bg-cream/40 sm:size-11" />
            <div>
              <div className="h-6 w-20 animate-skeleton rounded-sm bg-cream/40" />
              <div className="mt-1.5 h-2.5 w-40 max-w-[50vw] animate-skeleton rounded-sm bg-cream/30" />
            </div>
          </div>
          <div className="hidden h-10 w-32 animate-skeleton rounded-lg bg-cream/30 sm:block" />
          <div className="size-12 animate-skeleton rounded-lg bg-cream/30 sm:hidden" />
        </div>
      </div>
      <div className="ui-page pb-16 pt-7 sm:pt-10">
        <div className="h-11 w-full max-w-[520px] animate-skeleton rounded-sm bg-line sm:h-12" />
        <div className="mt-2 h-11 w-3/4 max-w-[420px] animate-skeleton rounded-sm bg-line" />
        <div className="mt-4 space-y-2">
          <div className="h-4 w-full max-w-[540px] animate-skeleton rounded-sm bg-line" />
          <div className="h-4 w-2/3 max-w-[380px] animate-skeleton rounded-sm bg-line" />
        </div>
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <div className="h-12 w-full animate-skeleton rounded-lg bg-line sm:w-44" />
          <div className="h-12 w-full animate-skeleton rounded-lg bg-panel sm:w-52" />
        </div>
        <div className="mt-10 rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-line-strong bg-paper p-1">
            <div className="h-12 animate-skeleton rounded-md bg-line sm:h-11" />
            <div className="h-12 animate-skeleton rounded-md bg-line sm:h-11" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4, 5, 6].map((index) => (
              <div
                key={index}
                className="h-12 w-24 animate-skeleton rounded-md bg-line sm:h-11"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Offline app shell: the service worker runs only on the web in the
// production build. Inside the APK the bundle is already local, and an old
// cache-first service worker could serve the previous index.html after an
// OTA update. Clear any worker and `tomo-*` cache left by older APKs.
if (native) {
  try {
    navigator.serviceWorker
      ?.getRegistrations?.()
      .then((regs) => {
        regs.forEach((reg) => reg.unregister().catch(() => {}));
      })
      .catch(() => {});
  } catch {
    // Service workers are unavailable. Nothing to clear.
  }
  try {
    if (typeof caches !== 'undefined') {
      caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((name) => name.startsWith('tomo-'))
              .map((name) => caches.delete(name))
          )
        )
        .catch(() => {});
    }
  } catch {
    // Cache storage is unavailable. Nothing to clear.
  }
}

if (!native) {
  // Never pop up the browser's PWA install banner; steer Android users to the
  // APK instead (offline Pom AI + native cooking alarms).
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
  });
}

if ('serviceWorker' in navigator && import.meta.env.PROD && !native) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // The app still works online if registration is blocked.
    });
  });
}
