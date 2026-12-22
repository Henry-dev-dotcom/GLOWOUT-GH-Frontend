// The installed app's helper. It does one thing: when a page cannot be reached, it shows /offline.html
// instead of the browser's error. It keeps no prices, orders or personal details, so the shop is never out of date.
const CACHE = 'offline-1'; // change the number when offline.html changes
const PAGE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(PAGE, { cache: 'reload' }))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    await self.registration.navigationPreload?.enable(); // the page request does not wait for this file to start
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith((async () => {
    try {
      return (await event.preloadResponse) || (await fetch(event.request));
    } catch {
      return (await caches.match(PAGE)) || Response.error();
    }
  })());
});

// A notification from the shop. It is shown even when no page of the shop is open; pages that are open load the news.
self.addEventListener('push', (event) => {
  let m = {};
  try { m = event.data.json(); } catch {}
  event.waitUntil(Promise.all([
    self.registration.showNotification(m.title || 'News from the shop', {
      body: m.body || '', icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', data: { url: m.url || '/' }, ...(m.tag ? { tag: m.tag, renotify: true } : {})
    }),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((pages) => pages.forEach((page) => page.postMessage('refresh')))
  ]));
});

// A tap opens the order. A page of the shop that is open is left alone, unless it is that very page:
// someone may be halfway through the checkout.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  let to = new URL(event.notification.data?.url || '/', self.location.origin);
  if (to.origin !== self.location.origin) to = new URL('/', self.location.origin);
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = pages.find((page) => page.url === to.href);
    return open ? open.focus() : self.clients.openWindow(to.href);
  })());
});

// The browser gave this device a new address: pass it on, so nothing is missed.
self.addEventListener('pushsubscriptionchange', (event) => {
  const old = event.oldSubscription;
  if (!old) return; // the page does it on the next visit
  event.waitUntil((async () => {
    const sub = event.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: old.options.applicationServerKey });
    await fetch('/api/push', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), previous: old.endpoint }) });
  })());
});
