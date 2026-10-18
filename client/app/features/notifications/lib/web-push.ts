import { notificationsService } from "../api";

/** Next to the app's other static files, so it is scoped to the app (`/app/`). */
const SERVICE_WORKER_URL = `${import.meta.env.BASE_URL}service-worker.js`;

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = window.atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function keyToBase64Url(key: ArrayBuffer | null): string {
  if (!key) return "";
  return window
    .btoa(String.fromCharCode(...new Uint8Array(key)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
    scope: import.meta.env.BASE_URL,
  });
  return navigator.serviceWorker.ready;
}

/**
 * Subscribes this browser and saves the subscription on the server. Only asks
 * for permission when `prompt` is set — browsers allow that from a user action.
 * Returns the permission the browser ends up with.
 */
export async function enableWebPush(
  { prompt }: { prompt: boolean },
): Promise<NotificationPermission> {
  if (!isWebPushSupported()) return "denied";
  let permission = Notification.permission;
  if (permission === "default" && prompt) {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") return permission;

  const { publicKey } = await notificationsService.vapidPublicKey();
  // No VAPID keys on the server — web push is off there.
  if (!publicKey) return permission;

  const reg = await registration();
  const subscription =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }));

  // The server upserts by endpoint, so re-sending on every load is safe and
  // re-links the browser after a logout / user switch.
  await notificationsService.subscribePush({
    endpoint: subscription.endpoint,
    keys: {
      p256dh: keyToBase64Url(subscription.getKey("p256dh")),
      auth: keyToBase64Url(subscription.getKey("auth")),
    },
  });
  return permission;
}

/** Drops this browser's subscription here and on the server. */
export async function disableWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration(
    import.meta.env.BASE_URL,
  );
  const subscription = await reg?.pushManager.getSubscription();
  if (!subscription) return;
  await notificationsService.unsubscribePush(subscription.endpoint);
  await subscription.unsubscribe();
}
