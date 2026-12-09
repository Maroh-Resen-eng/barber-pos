const CACHE_NAME = 'manonegra-pos-v2.1.1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app_caja.js',
  './app_nominas.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './version.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const req = event.request;
  const isNav = req.mode === 'navigate';
  const isCode = /\.(html|css|js)(\?.*)?$/i.test(req.url) || req.url.indexOf('version.json') !== -1;

  if (isNav || isCode) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((r) => {
            if (r) return r;
            return isNav ? caches.match('./index.html') : Response.error();
          })
        )
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => cached || fetch(req))
  );
});
