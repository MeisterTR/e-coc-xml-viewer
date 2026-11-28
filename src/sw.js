// Service Worker für die installierte App: erst Netz (immer aktuell), ohne Netz aus dem Zwischenspeicher.
// Lädt nur eigene Dateien dieser Seite. DATEIEN prüft bauen.mjs gegen site/.
const SPEICHER = 'e-coc-viewer';
const DATEIEN = ['./', 'viewer.js', 'style.css'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(DATEIEN)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((antwort) => {
        if (antwort.ok) { const kopie = antwort.clone(); caches.open(SPEICHER).then((c) => c.put(e.request, kopie)); }
        return antwort;
      })
      .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ?? Response.error()),
  );
});
