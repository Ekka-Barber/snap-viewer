const assets = /* precache */ [];
const cacheName = "snapviewer-static-" + "BUILD_ID";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(path => new Request(path, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("snapviewer-static-") && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // The document is cached under "/" because hosts redirect "/index.html" to "/",
  // and a redirected cache entry makes the browser reject the navigation.
  const path = req.mode === "navigate" ? "/" : url.pathname;
  if (!assets.includes(path)) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    const cached = await cache.match(path);
    return cached && !cached.redirected ? cached : fetch(req);
  }));
});
