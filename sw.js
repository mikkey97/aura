/* AURA service worker: makes AURA installable, opens instantly, and works offline.
   It shows the saved copy right away and quietly downloads the newest version in the
   background, so updates you push appear the next time AURA is opened.
   The database library files (Firebase on gstatic.com, Supabase on jsdelivr) are saved too, so a slow network can't hold AURA up. */
const CACHE = 'aura-v4';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const mine = url.origin === location.origin;
  const firebaseLib = url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  const cdnLib = url.hostname === 'cdn.jsdelivr.net' && /^\/npm\/(@supabase\/supabase-js@2|htm@)/.test(url.pathname);   // Supabase + Money's UI library
  if (!mine && !firebaseLib && !cdnLib) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: mine && req.mode === 'navigate' });
    const fresh = fetch(req, mine ? { cache: 'no-cache' } : undefined)
      .then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; })
      .catch(() => null);
    if (cached) { e.waitUntil(fresh); return cached; }          // instant: saved copy now, update in the background
    const res = await fresh;                                     // first visit: wait for the network
    return res || (await cache.match('./')) || Response.error();
  }));
});

/* iPhone notifications (sent by the "AURA notifications" GitHub job, see notify-job.mjs) */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'AURA', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'AURA', {
    body: d.body || '', tag: d.tag || undefined, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return clients.openWindow ? clients.openWindow(url) : undefined;
  }));
});
