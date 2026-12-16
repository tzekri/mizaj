import { api } from './api';

/** État des notifications sur ce téléphone. */
export type PushState = 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on';

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function registerServiceWorker() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

async function registration() {
  registerServiceWorker();
  return navigator.serviceWorker.ready;
}

export async function pushState(): Promise<PushState> {
  // iPhone : les notifications web ne marchent que depuis l'icône de l'écran d'accueil (iOS 16.4+)
  if (!supported()) return isIos() && !isStandalone() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const sub = await (await registration()).pushManager.getSubscription();
  if (!sub || Notification.permission !== 'granted') return 'off';
  // Abonnement connu du serveur pour ce client (sinon : le renvoyer, ex. après changement de compte)
  const { subscribed } = await api.pushStatus(sub.endpoint).catch(() => ({ subscribed: false }));
  if (!subscribed) await send(sub);
  return 'on';
}

function key(base64url: string) {
  const s = atob(base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function send(sub: PushSubscription) {
  const json = sub.toJSON();
  await api.pushSubscribe(sub.endpoint, json.keys?.p256dh ?? '', json.keys?.auth ?? '');
}

/** Demande l'autorisation puis abonne ce téléphone. */
export async function enablePush(): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';
  const reg = await registration();
  const { publicKey } = await api.pushKey();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(publicKey) }));
  await send(sub);
  return 'on';
}

export async function disablePush(): Promise<PushState> {
  const sub = await (await registration()).pushManager.getSubscription();
  if (sub) {
    await api.pushUnsubscribe(sub.endpoint).catch(() => {});
    await sub.unsubscribe();
  }
  return 'off';
}
