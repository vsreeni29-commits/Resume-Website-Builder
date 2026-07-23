/**
 * Minimal service worker for PWA/TWA installability.
 * Network-first for page navigations with an offline fallback; never touches
 * API, print or non-GET requests, so app data always comes from the server
 * (or localStorage in the static edition). All paths are scope-relative so
 * the worker also functions under a GitHub Pages basePath.
 */
const CACHE = "compactcv-shell-v2";
const OFFLINE_URL = new URL("offline.html", self.registration.scope).pathname;
const ICON_URL = new URL("icons/icon-192.png", self.registration.scope).pathname;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE_URL, ICON_URL])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.pathname.includes("/api/") || url.pathname.includes("/print/")) return;

  event.respondWith(
    fetch(request).catch(() =>
      caches.match(OFFLINE_URL).then((cached) => cached ?? Response.error()),
    ),
  );
});
