const CACHE_NAME = 'ookm-muscle-sim-v28';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css?v=28',
  './css/theme-bold-v3.css?v=28',
  './js/i18n.js?v=28',
  './js/kinematics3d.js?v=28',
  './js/muscles.js?v=28',
  './js/exercises.js?v=28',
  './js/skeleton.js?v=28',
  './js/miniview.js?v=28',
  './js/resistanceCurve.js?v=28',
  './js/app.js?v=28',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/theme-bold/ookm-logo-lockup.svg',
  './assets/theme-bold/ookm-logo-mark.svg',
  './assets/theme-bold/bg-gym-desktop.webp',
  './assets/theme-bold/bg-gym-mobile.webp',
  './assets/theme-bold/BebasNeue-Bold.otf',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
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
