/* ظرفان — Service Worker (Sama v2)
   Pages: network first (saved copy when offline or slow), so updates show at once.
   Fonts and icons: cache first.
   Bump CACHE when shipping a new version so users get the fresh shell. */
const CACHE = 'zarfan-v3-sama10';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './fonts/IBMPlexSansArabic-Regular.woff2',
  './fonts/IBMPlexSansArabic-Medium.woff2',
  './fonts/IBMPlexSansArabic-SemiBold.woff2',
  './fonts/IBMPlexSansArabic-Bold.woff2',
  './icon-512.png',
  './apple-touch-icon.png',
  './og.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('zarfan-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // AI worker & anything external: straight to network

  if (req.mode === 'navigate') {
    const scope = new URL(self.registration.scope).pathname;
    if (url.pathname !== scope && url.pathname !== scope + 'index.html') return; // other pages: untouched
    event.respondWith((async () => {
      const saved = await caches.match('./index.html');
      const net = fetch(req, { cache: 'no-cache' }).then(async (res) => {
        if (res.ok) (await caches.open(CACHE)).put('./index.html', res.clone());
        return res;
      });
      if (!saved) return net;
      const slow = new Promise((r) => setTimeout(() => r(saved), 3000));
      return Promise.race([net.then((r) => (r.ok ? r : saved)).catch(() => saved), slow]);
    })());
    return;
  }

  // Static shell assets: cache-first, fall back to network (and cache the result).
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
      }
      return res;
    }))
  );
});
