const CACHE_NAME = 'ookm-muscle-sim-v32';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css?v=31',
  './js/i18n.js?v=31',
  './js/kinematics3d.js?v=31',
  './js/muscles.js?v=31',
  './js/exercises.js?v=31',
  './js/skeleton.js?v=31',
  './js/miniview.js?v=31',
  './js/resistanceCurve.js?v=31',
  './js/constraints.js?v=31',
  './js/priority1.js?v=31',
  './js/app.js?v=31',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './mechanics/face-pull.html',
  './mechanics/index.html',
  './mechanics/lower-all.html',
  './mechanics/lower.html',
  './mechanics/muscle-demand.js',
  './mechanics/press-all.html',
  './mechanics/pull-all.html',
  './mechanics/rdl-hip.html',
  './mechanics/release-nav.js',
  './mechanics/routes.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith('ookm-muscle-sim-') && key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const isNavigate = event.request.mode === 'navigate';
  const fresh = isNavigate || /\.(?:html|js|css)$/.test(url.pathname);
  event.respondWith(
    fetch(event.request, fresh && !isNavigate ? { cache: 'no-cache' } : undefined)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (isNavigate) return caches.match('./index.html');
        return new Response('', { status: 504, statusText: 'Offline' });
      })
  );
});
