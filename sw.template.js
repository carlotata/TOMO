// Tomo offline service worker.
// Precache on install: the app shell, the icons, the mascot and every built
// JS, CSS and font file (the build fills in __BUILT_ASSETS__). Then serve
// everything cache-first so the app and the Nib assistant work with no network
// after the very first visit.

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
        await cache.addAll(
          PRECACHE.map((url) => new Request(url, { cache: 'reload' }))
        );
        // Drop files from older builds so the cache lists only this version.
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
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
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
  // Always bypass cache for version checks and API endpoints.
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
