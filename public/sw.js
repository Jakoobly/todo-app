// Deliberately small: the app needs a connection. The only cached files are the page that says so
// and its stylesheet. Everything else, above all /api, always goes to the network untouched.
const cacheName = 'offline-v1';
const offlinePage = '/offline.html';
const offlineStyles = '/offline.css';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll([
          new Request(offlinePage, { cache: 'reload' }),
          new Request(offlineStyles, { cache: 'reload' }),
        ]),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== cacheName).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(offlinePage)));
  } else if (new URL(request.url).pathname === offlineStyles) {
    event.respondWith(fetch(request).catch(() => caches.match(offlineStyles)));
  }
});
