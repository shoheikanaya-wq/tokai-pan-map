const CACHE_NAME = 'puratto-tokai-v257';

const FILES = [
  './',
  './index.html',
  './hikitsugi.html',
  './new-pan.html',
  './gluten-free.html',
  './ramen.html',
  './panrush.html',
  './autumn-rush.html',
  './winter-rush.html',
  './assets/rush-data.js?v=1',
  './yorimichi.html',
  './toyokawa-toyohashi.html',
  './aeon.html',
  './assets/puratto-aeon.css?v=2',
  './assets/puratto-aeon.js?v=6',
  './assets/aeon-link.js?v=1',
  './manifest.webmanifest',
  './data/static-catalog.json',
  './aichi-top10.json',
  './assets/home-variants/home-a1.webp',
  './assets/home-variants/home-d1.webp',
  './assets/home-variants/home-a2.webp',
  './assets/home-variants/home-d2.webp',
  './puratto-tokai-mobile.png',
  './puratto-tokai-pc.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(FILES))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request, {ignoreSearch:true}).then(hit => hit || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(response => response || fetch(event.request))
  );
});
