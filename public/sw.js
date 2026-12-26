// network first. if there's no signal, use the last copy we saw.
const cache_name = 'ig-feeding';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok) {
        const copy = fresh.clone();
        e.waitUntil(caches.open(cache_name).then((cache) => cache.put(e.request, copy)));
      }
      return fresh;
    } catch {
      return (await caches.match(e.request)) || Response.error();
    }
  })());
});
