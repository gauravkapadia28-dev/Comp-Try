/* Companion service worker
 *
 * Caches app files only. Saved work lives in localStorage and is never read, written or
 * cleared here, so an update can't touch it.
 *
 * Paths are relative to this file, so the build works at a domain root or in a subfolder.
 */
const BUILD_ID = 'pass-7-20261222.1';
const ASSET_CACHE_PREFIX = 'companion-assets-';
const ASSET_CACHE_NAME = `${ASSET_CACHE_PREFIX}${BUILD_ID}`;
const RETIRED_CACHES = ['companion-fonts-v1'];
const NAVIGATION_TIMEOUT_MS = 4000;

const BASE = new URL('./', self.location.href).pathname;

// Replaced with the hashed scripts, styles and fonts at build time by vite.config.ts
const BUILD_ASSETS = /* __PRECACHE_ASSETS__ */ [];

const OPTIONAL_ASSETS = [
  'manifest.webmanifest',
  'icon.svg',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'apple-touch-icon.png',
];

async function fetchFresh(path) {
  const response = await fetch(new Request(BASE + path, { cache: 'reload' }));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  // Browsers refuse a redirected response for a page load, so store a plain copy.
  return response.redirected
    ? new Response(await response.blob(), { status: 200, headers: response.headers })
    : response;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(ASSET_CACHE_NAME);
      // The page and its hashed files belong together. If any of them is missing, this
      // install fails and the previous version keeps working offline.
      await Promise.all(
        ['', ...BUILD_ASSETS].map(async (path) => cache.put(BASE + path, await fetchFresh(path)))
      );
      await Promise.allSettled(
        OPTIONAL_ASSETS.map(async (path) => cache.put(BASE + path, await fetchFresh(path)))
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              RETIRED_CACHES.includes(key) ||
              (key.startsWith(ASSET_CACHE_PREFIX) && key !== ASSET_CACHE_NAME)
          )
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'GET_SW_INFO') {
    const port = event.ports && event.ports[0];
    if (port) port.postMessage({ buildId: BUILD_ID, cacheName: ASSET_CACHE_NAME });
  }
});

/** Newest page when online, the cached page when offline or the connection stalls. */
async function respondToNavigation(request) {
  const cached = await caches.match(BASE, { cacheName: ASSET_CACHE_NAME, ignoreVary: true });
  const network = fetch(request);
  if (!cached) {
    return network.catch(
      () =>
        new Response('Offline. Open Companion once while online to use it offline.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
    );
  }
  const stalled = new Promise((resolve) => setTimeout(resolve, NAVIGATION_TIMEOUT_MS));
  const response = await Promise.race([network.catch(() => undefined), stalled]);
  return response && response.status < 500 ? response : cached;
}

async function respondWithAsset(request, pathname) {
  const cached = await caches.match(pathname, {
    cacheName: ASSET_CACHE_NAME,
    ignoreVary: true,
  });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && pathname.startsWith(`${BASE}assets/`)) {
    const copy = response.clone();
    const cache = await caches.open(ASSET_CACHE_NAME);
    await cache.put(pathname, copy);
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  if (url.pathname === `${BASE}sw.js`) return;

  if (request.mode === 'navigate') {
    event.respondWith(respondToNavigation(request));
    return;
  }
  event.respondWith(respondWithAsset(request, url.pathname));
});
