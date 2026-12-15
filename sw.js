// Caches the app shell for fast starts on hotel Wi-Fi. Data and photos always come from the network
// (entries.json is never served from this cache), and the Worker and map tiles are not touched.
const VERSION = 'bic-shell-v1';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'favicon.svg',
  'assets/css/app.css',
  'assets/vendor/leaflet/leaflet.js',
  'assets/vendor/leaflet/leaflet.css',
  'assets/vendor/markercluster/leaflet.markercluster.js',
  'assets/vendor/markercluster/MarkerCluster.css',
  'assets/fonts/dm-serif-display-latin-400-normal.woff2',
  'assets/fonts/dm-serif-display-latin-ext-400-normal.woff2',
  'assets/fonts/inter-latin-400-normal.woff2',
  'assets/fonts/inter-latin-ext-400-normal.woff2',
  'assets/fonts/inter-latin-500-normal.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/data/') || url.pathname.includes('/photos/')) return;
  // Network first, so edits to the site show up at once; the cache covers bad connections.
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))),
  );
});
