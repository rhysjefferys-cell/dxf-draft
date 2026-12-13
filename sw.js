/* DXF Draft offline worker: newest version when online, saved copy when offline or slow. */
const PREFIX = 'dxfdraft-', CACHE = PREFIX + 'v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Only clear this app's old copies: other sites on the same github.io address share this storage.
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const key = req.mode === 'navigate' ? './' : req;
  const net = (async () => {
    const res = await fetch(req.url, {cache: 'no-cache'});
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  })();
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key, {ignoreSearch: true});
    if (!saved) return net;
    const slow = new Promise(r => setTimeout(() => r(saved), 3000));
    return Promise.race([net.then(r => r.ok ? r : saved, () => saved), slow]);
  })());
});
