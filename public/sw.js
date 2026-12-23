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

// The message format is PushMessage in src/shared/push.ts.
self.addEventListener('push', (event) => {
  const { title, body, path, actions } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      actions,
      icon: '/icons/icon-192.png',
      data: { path },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.path, self.location.origin);
  if (url.origin !== self.location.origin) return;
  if (event.action) url.searchParams.set('aktion', event.action);
  event.waitUntil(openApp(url.href));
});

async function openApp(url) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const existing = windows[0];
  if (!existing) return self.clients.openWindow(url);
  try {
    await existing.focus();
    return await existing.navigate(url);
  } catch {
    // Some browsers refuse to steer a window that this worker does not control yet.
    return self.clients.openWindow(url);
  }
}
