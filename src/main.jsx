import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import Landing from './Landing.jsx';
import './index.css';

// `/` is the landing page; `/app` is the workspace. Both are served from the
// same index.html, so the service worker can serve the app offline.
const path = window.location.pathname.replace(/\/+$/, '') || '/';
const isApp = path === '/app' || path.startsWith('/app/');

createRoot(document.getElementById('root')).render(
  <StrictMode>{isApp ? <App /> : <Landing />}</StrictMode>
);

// Offline app shell: the service worker only runs in the production build.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // The app still works online if registration is blocked.
    });
  });
}
