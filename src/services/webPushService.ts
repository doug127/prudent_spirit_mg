import type { PushDevicePlatform } from '../models/pushModel';

const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '').trim();

export interface SerializedPushSubscription {
  endpoint: string;
  p256dhKey: string;
  authKey: string;
  devicePlatform: PushDevicePlatform;
  userAgent: string;
}

export function isVapidPublicKeyConfigured(): boolean {
  return VAPID_PUBLIC_KEY.length > 20;
}

export function detectDevicePlatform(): PushDevicePlatform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermission(): NotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function getReadyRegistration(
  timeoutMs = 5000
): Promise<ServiceWorkerRegistration | null> {
  if (!isWebPushSupported()) return null;

  const existing = await navigator.serviceWorker.getRegistration();
  if (existing && existing.active) return existing;

  return Promise.race<ServiceWorkerRegistration | null>([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

export async function getCurrentBrowserPushSubscription(): Promise<PushSubscription | null> {
  const reg = await getReadyRegistration(3500);
  if (!reg) return null;
  return reg.pushManager.getSubscription();
}

export async function subscribeBrowserToPush(): Promise<SerializedPushSubscription> {
  if (!isWebPushSupported()) {
    throw new Error(
      'Este navegador no soporta notificaciones Web Push. Usa Chrome en Android o instala la app en pantalla de inicio en iPhone.'
    );
  }

  if (!isVapidPublicKeyConfigured()) {
    throw new Error(
      'Falta configurar VITE_VAPID_PUBLIC_KEY en las variables de entorno de la aplicación.'
    );
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Bloqueaste los permisos de notificación en tu navegador. Habilítalos desde los ajustes del sitio.'
        : 'Debes aceptar el permiso de notificaciones para activarlas.'
    );
  }

  const reg = await getReadyRegistration(6000);
  if (!reg) {
    throw new Error(
      'El Service Worker aún no está activo. Recarga la app o ábrela desde el despliegue HTTPS en Vercel.'
    );
  }

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }

  const p256dhKey = arrayBufferToBase64Url(sub.getKey('p256dh'));
  const authKey = arrayBufferToBase64Url(sub.getKey('auth'));

  if (!sub.endpoint || !p256dhKey || !authKey) {
    throw new Error('No se pudieron obtener las llaves criptográficas de suscripción Push.');
  }

  return {
    endpoint: sub.endpoint,
    p256dhKey,
    authKey,
    devicePlatform: detectDevicePlatform(),
    userAgent: navigator.userAgent,
  };
}

export async function unsubscribeBrowserFromPush(): Promise<string | null> {
  const sub = await getCurrentBrowserPushSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return endpoint;
}
