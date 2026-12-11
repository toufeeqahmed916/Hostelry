// Push alerts (Phase 9). Loaded into the app's service worker
// (vite.config.ts → workbox.importScripts). Shows the alert sent by the
// send-push Edge Function and opens the right page when it is tapped.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'Hostelry', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Hostelry';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || undefined,
      renotify: !!data.tag,
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (w.url.startsWith(self.location.origin) && 'focus' in w) {
          w.focus();
          return 'navigate' in w ? w.navigate(url) : undefined;
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
