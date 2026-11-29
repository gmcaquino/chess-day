// Chess Day service worker: makes the app open offline and installable.
//
// - Page loads: network first, falling back to the cached page offline.
// - Built assets, engine and icons: cache first (file names are hashed or fixed).
// - Puzzle and openings data: stale-while-revalidate, so puzzles already
//   loaded keep working offline and updates arrive on the next visit.
//
// Cached responses keep the headers they were fetched with, including the
// COOP/COEP headers that make the page cross-origin isolated for Stockfish.
// Never build a new Response here without copying those headers.

const VERSION = 'v1';
const SHELL = `chess-day-shell-${VERSION}`;
const STATIC = `chess-day-static-${VERSION}`;
const DATA = `chess-day-data-${VERSION}`;
const KEEP = [SHELL, STATIC, DATA];

const PRECACHE = ['/', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then(async (cache) => {
      await cache.addAll(PRECACHE);
      // Also cache the built JS and CSS the page references, so the first offline open works.
      const html = await (await cache.match('/')).text();
      const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      if (assets.length) await (await caches.open(STATIC)).addAll(assets);
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('chess-day-') && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put('/', response.clone());
    return response;
  } catch {
    return (await cache.match('/')) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(DATA);
  const hit = await cache.match(request);
  const update = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => hit || Response.error());
  return hit || update;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') return event.respondWith(networkFirst(request));
  if (url.pathname.startsWith('/data/')) return event.respondWith(staleWhileRevalidate(request));
  if (/^\/(assets|engine|icons)\//.test(url.pathname) || url.pathname === '/favicon.svg') {
    return event.respondWith(cacheFirst(request));
  }
});
