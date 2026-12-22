/*
 * Phantasm's service worker. It does one thing: when a page can't load because you're offline,
 * it shows a friendly offline page instead of the browser's error. It caches nothing of yours,
 * only that page and the logo it shows. Every other request goes straight to the network.
 */
const CACHE = 'phantasm-offline-v1';
const OFFLINE = '/offline.html';
const ICON = '/icon.svg?v=4';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE, ICON])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    // Pages start loading while the worker wakes up, so it never slows a page down.
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const preloaded = await event.preloadResponse;
        return preloaded || await fetch(request);
      } catch {
        return (await caches.match(OFFLINE)) || Response.error();
      }
    })());
    return;
  }
  if (new URL(request.url).pathname === '/icon.svg') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(ICON)) || Response.error()));
  }
});
