/* eslint-disable no-restricted-globals */
// Web Push: the server sends JSON { title, body, data: { id, type, entityType } }.
// Served at /app/service-worker.js, so its scope is the client app.

const APP_ROOT = new URL("./", self.location.href).href;

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const data = payload.data || {};
  event.waitUntil(
    self.registration.showNotification(payload.title || "Payback Billing", {
      body: payload.body || "",
      icon: `${APP_ROOT}android-chrome-192x192.png`,
      badge: `${APP_ROOT}favicon-32x32.png`,
      data,
      tag: data.id || undefined,
      renotify: Boolean(data.id),
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        const open = clients.find((c) => c.url.startsWith(APP_ROOT));
        if (open) return open.focus();
        return self.clients.openWindow(APP_ROOT);
      }),
  );
});
