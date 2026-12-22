/* Companion Pass 1 Service Worker
 * Asset cache is strictly versioned and separated from localStorage companion state.
 */
const BUILD_ID = 'pass-5-20261221.1';
const ASSET_CACHE_PREFIX = 'companion-assets-';
const ASSET_CACHE_NAME = `${ASSET_CACHE_PREFIX}${BUILD_ID}`;
const FONT_CACHE_NAME = 'companion-fonts-v1';

// __PRECACHE_ASSETS__ is replaced at production build time by vite.config.ts
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

const EXTRA_BUILD_ASSETS = /* __PRECACHE_ASSETS__ */ [];

self.addEventListener('install', (event) => {
  const toCache = Array.from(new Set([...CORE_ASSETS, ...EXTRA_BUILD_ASSETS]));
  event.waitUntil(
    caches.open(ASSET_CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        toCache.map(async (url) => {
          try {
            const response = await fetch(new Request(url, { cache: 'reload' }));
            if (response && response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Keep install resilient if an optional asset is unreachable
          }
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(ASSET_CACHE_PREFIX) && key !== ASSET_CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'GET_SW_INFO') {
    const port = event.ports && event.ports[0];
    if (port) {
      port.postMessage({
        buildId: BUILD_ID,
        cacheName: ASSET_CACHE_NAME,
      });
    }
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cache Google Fonts stylesheets and font binaries separately for offline typography
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request, { ignoreVary: true });
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && (response.ok || response.type === 'opaque')) {
            await cache.put(request, response.clone());
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Only cache same-origin app assets; never intercept external requests
  if (url.origin !== self.location.origin) return;

  // Never cache HMR / vite internal WebSocket probes or service worker script itself
  if (url.pathname === '/sw.js' || url.pathname.startsWith('/@vite/')) return;

  // Navigation requests: network-first with cached app shell fallback for offline reload
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE_NAME);
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.ok) {
            await cache.put('/', networkResponse.clone());
            await cache.put('/index.html', networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return (
            (await cache.match(request, { ignoreSearch: true, ignoreVary: true })) ||
            (await cache.match('/index.html', { ignoreVary: true })) ||
            (await cache.match('/', { ignoreVary: true })) ||
            new Response('Offline. Open Companion once while online to cache app files.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        }
      })()
    );
    return;
  }

  // Static same-origin assets: cache-first (ignoreVary prevents Vary: Origin misses on module/crossorigin tags)
  event.respondWith(
    (async () => {
      const cache = await caches.open(ASSET_CACHE_NAME);
      const cached =
        (await cache.match(request, { ignoreVary: true })) ||
        (await cache.match(url.pathname, { ignoreVary: true }));
      if (cached) {
        // Refresh in background for non-hashed assets while serving fast
        if (!url.pathname.startsWith('/assets/')) {
          fetch(request)
            .then((res) => {
              if (res && res.ok) cache.put(url.pathname, res.clone());
            })
            .catch(() => {});
        }
        return cached;
      }
      try {
        const response = await fetch(request);
        if (response && response.ok && !url.searchParams.has('no-sw-cache')) {
          await cache.put(url.pathname, response.clone());
        }
        return response;
      } catch {
        return cached || Response.error();
      }
    })()
  );
});
