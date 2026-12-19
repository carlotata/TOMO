import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import Nib from './lib/Nib.jsx';
import Splash from './lib/Splash.jsx';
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

const isLanding = path === '/landing' || (path === '/' && !hasEnteredApp());
const isTerms = path === '/terms';

createRoot(document.getElementById('root')).render(
  <StrictMode>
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
  </StrictMode>
);

function PageSkeleton() {
  return (
    <div
      className="min-h-dvh bg-paper p-4"
      role="status"
      aria-live="polite"
      aria-label="Loading Tomo"
    >
      <div className="mx-auto flex max-w-[1240px] flex-col items-center gap-4 pt-24">
        <Nib size={56} mood="think" />
        <div className="h-4 w-32 animate-skeleton rounded-sm bg-line" />
        <div className="h-3 w-48 animate-skeleton rounded-sm bg-line" />
      </div>
    </div>
  );
}

// Offline app shell: the service worker only runs in the production build.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // The app still works online if registration is blocked.
    });
  });
}
