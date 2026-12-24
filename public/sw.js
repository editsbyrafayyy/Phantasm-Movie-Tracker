/*
 * Phantasm's service worker.
 *  - Offline, a page that can't load shows a friendly offline page instead of the browser's error.
 *  - Your Vault works without signal: the Vault and the film pages you've opened are kept, and
 *    shown when there's no connection. Online, pages always come fresh from the network.
 *  - The app's own script and style files (named by their content, so they never change) are
 *    kept, so a kept page still works offline.
 * Nothing else is touched: posters, the API and streaming go straight to the network.
 */
const CACHE = 'phantasm-offline-v2';
const PAGES = 'phantasm-pages-v1';
const ASSETS = 'phantasm-assets-v1';
const KEEP = [CACHE, PAGES, ASSETS];
const OFFLINE = '/offline.html';
const ICON = '/icon.svg?v=4';
const MAX_PAGES = 150;
const MAX_ASSETS = 400;
/** A kept page fetched again in the background only once it's this old. */
const FRESH_MS = 6 * 60 * 60 * 1000;

/** The Vault and its film pages; not the scoring screen. */
const isVaultPage = (path) => path === '/vault' || (/^\/vault\/[\w-]+$/.test(path) && path !== '/vault/rate');
const pageKey = (url) => new URL(url).origin + new URL(url).pathname;

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  // Oldest first: keys come back in the order they were stored.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)));
}

async function keepPage(url, res) {
  if (!res || !res.ok || res.redirected || res.type !== 'basic') return;
  if (!(res.headers.get('content-type') || '').includes('text/html')) return;
  const cache = await caches.open(PAGES);
  await cache.put(pageKey(url), res);
  await trim(PAGES, MAX_PAGES);
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE, ICON])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => !KEEP.includes(key)).map((key) => caches.delete(key)));
    // Pages start loading while the worker wakes up, so it never slows a page down.
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = (await event.preloadResponse) || await fetch(request);
        if (isVaultPage(url.pathname)) event.waitUntil(keepPage(request.url, res.clone()));
        return res;
      } catch {
        const kept = isVaultPage(url.pathname) ? await caches.match(pageKey(request.url), { cacheName: PAGES }) : null;
        return kept || (await caches.match(OFFLINE)) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSETS);
      const hit = await cache.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) event.waitUntil(cache.put(request, res.clone()).then(() => trim(ASSETS, MAX_ASSETS)));
      return res;
    })());
    return;
  }

  if (url.pathname === '/icon.svg') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(ICON)) || Response.error()));
  }
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (event.origin && event.origin !== self.location.origin) return;

  // A film page you opened inside the app (no full page load, so nothing was kept): keep it now.
  if (data.type === 'keep-page' && typeof data.url === 'string') {
    event.waitUntil((async () => {
      const url = new URL(data.url, self.location.origin);
      if (url.origin !== self.location.origin || !isVaultPage(url.pathname)) return;
      const kept = await caches.match(pageKey(url.href), { cacheName: PAGES });
      const age = kept ? Date.now() - new Date(kept.headers.get('date') || 0).getTime() : Infinity;
      if (age < FRESH_MS) return;
      try {
        await keepPage(url.href, await fetch(url.pathname, { credentials: 'same-origin' }));
      } catch { /* offline: try another time */ }
    })());
  }

  // Someone else signed in, or you signed out: what was kept was theirs.
  if (data.type === 'forget-pages') event.waitUntil(caches.delete(PAGES));
});
