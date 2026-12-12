/* Sunugal PWA service worker. The question bank is bundled in the app JS;
   caching the Expo script chunks therefore keeps the quiz questions available offline. */
const CACHE_PREFIX = "sunugal-pwa-";
const CACHE_NAME = CACHE_PREFIX + "v1";
const APP_ROOT = new URL("./", self.registration.scope);
const CORE_ASSETS = [
  APP_ROOT.href,
  new URL("manifest.webmanifest", APP_ROOT).href,
  new URL("icon.png", APP_ROOT).href
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Cache the already-loaded Expo bundles after first install; the question JSON is
// statically imported by src/game.ts and is included in these script chunks.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_URLS" || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => Promise.allSettled(
      event.data.urls.map((value) => {
        const url = new URL(value);
        if (
          url.origin !== self.location.origin ||
          !url.href.startsWith(APP_ROOT.href) ||
          url.pathname.endsWith("/sw.js")
        ) return Promise.resolve();
        return cache.add(url.href);
      })
    ))
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(APP_ROOT.href)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        return (await caches.match(request)) || (await caches.match(APP_ROOT.href)) || Response.error();
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }))
  );
});
