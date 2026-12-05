// Offline support: use the network when there is one (so updates show at once), the cache when there isn't
const CACHE = 'loadscreen-v7';
const SHARED = 'loadscreen-shared';   // holds a photo sent from another app until the page picks it up
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'js/app.js', 'js/util.js', 'js/machines.js', 'js/convert.js', 'js/qr.js',
  'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== SHARED).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  // Share target: another app sent a photo. Park it in a cache and open the app, which loads it from there.
  if (e.request.method === 'POST' && new URL(e.request.url).pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const file = (await e.request.formData()).get('image');
        if (file) await (await caches.open(SHARED)).put('image', new Response(file, { headers: { 'Content-Type': file.type || 'image/jpeg' } }));
      } catch (err) { /* open the app anyway */ }
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;   // e.g. visit statistics: straight to the network, never cached
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
