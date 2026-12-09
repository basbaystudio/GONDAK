/* GÖNDAK Üye Paneli — Service Worker
   Kişisel veriler (sayfalar, belgeler, fotoğraflar) önbelleğe ALINMAZ; yalnızca statik dosyalar saklanır. */
const VERSION = 'gondak-v2';
const SCOPE = self.registration.scope;
const STATIC = ['offline.html', 'icons/logo-192.png', 'icons/logo-96.png', 'icons/dijispark-dark.png', 'icons/favicon-32.png'].map((p) => new URL(p, SCOPE).href);

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(STATIC)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/_next/static/') || url.pathname.includes('/icons/')) {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) c.put(req, r.clone());
      return r;
    }));
    return;
  }
  if (req.mode === 'navigate') e.respondWith(fetch(req).catch(() => caches.match(new URL('offline.html', SCOPE).href)));
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'GÖNDAK', {
    body: d.body || '',
    icon: new URL('icons/logo-192.png', SCOPE).href,
    badge: new URL('icons/logo-96.png', SCOPE).href,
    tag: d.tag || 'gondak',
    renotify: true,
    requireInteraction: !!d.urgent,
    vibrate: d.urgent ? [400, 150, 400, 150, 400] : [200, 100, 200],
    data: { url: d.url || SCOPE },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || SCOPE;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(SCOPE) && 'focus' in c) { c.navigate(target); return c.focus(); }
    return self.clients.openWindow(target);
  }));
});
