// Tomo offline service worker.
// Precache on install: the app shell, the icons, the mascot and the entry JS,
// CSS and font files except the lazy WebLLM library (the build fills in
// __BUILT_ASSETS__). Lazy route and panel chunks are cached by the fetch
// handler on first use. Then serve everything cache-first so the app, the chat
// panel and the Nib assistant work with no network after the first visit. The
// downloaded Tomo Model lives in webllm/* caches and is never deleted by a
// Tomo app update.

const CACHE = __CACHE_VERSION__;
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-maskable.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-192.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/nib.png',
  ...__BUILT_ASSETS__,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        // Add files one by one so one missing optional file does not cancel
        // the whole install. Requests use cache: 'reload' to skip HTTP cache.
        await Promise.all(
          PRECACHE.map(async (url) => {
            try {
              await cache.add(new Request(url, { cache: 'reload' }));
            } catch {
              // Keep going. The fetch handler can cache it later.
            }
          })
        );
        // Drop files from older Tomo builds so the cache lists only this version.
        const keep = new Set(
          PRECACHE.map((url) => new URL(url, self.location.origin).href)
        );
        for (const request of await cache.keys()) {
          if (!keep.has(request.url)) await cache.delete(request);
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('tomo-') && key !== CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Always go to the network for version checks and API calls.
  if (url.pathname === '/version.json' || url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  const MATCH = { ignoreVary: true };
  event.respondWith(
    caches.match(request, MATCH).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(CACHE)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(() => {
          if (request.mode === 'navigate') return caches.match('/', MATCH);
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
    })
  );
});
