/* eslint-disable no-undef */
/**
 * Service Worker Push Handler — Prudent Spirit MG
 * Importado automáticamente por Workbox (vite-plugin-pwa) vía importScripts.
 */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Prudent Spirit MG',
    body: 'Tienes una nueva actualización en el club.',
    url: '/',
    tag: 'psmg-general',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || payload.url,
        tag: parsed.tag || payload.tag,
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    icon: '/notification-icon.png?v=1',
    badge: '/notification-badge.png?v=3',
    tag: payload.tag,
    renotify: true,
    vibrate: [150, 75, 150],
    data: {
      url: payload.url,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetPath =
    (event.notification &&
      event.notification.data &&
      event.notification.data.url) ||
    '/';
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            if ('navigate' in client) {
              return client.navigate(targetUrl).then((navigated) => {
                if (navigated && 'focus' in navigated) return navigated.focus();
                return client.focus();
              });
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
