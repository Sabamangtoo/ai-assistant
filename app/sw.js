// Service worker: makes the app shell available offline.
// Strategy: network-first for our own files (always fresh when online),
// falling back to the cache when offline. Requests to other sites are not touched.
const CACHE = 'assistant-shell-v3';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/app.css',
  './config/app-config.js',
  './src/main.js',
  './src/core/capabilities.js',
  './src/core/context.js',
  './src/core/log.js',
  './src/core/permissions.js',
  './src/core/tools.js',
  './src/data/crypto.js',
  './src/data/db.js',
  './src/data/repository.js',
  './src/data/self-test.js',
  './src/data/vault.js',
  './src/ui/confirm.js',
  './src/ui/dom.js',
  './src/ui/settings.js',
  './src/ui/views.js',
  './src/voice/voices.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
  );
});
