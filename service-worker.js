const CACHE_NAME = 'mytasks-v1';
const urlsToCache = [
  '/TO-DO-APP-main/',
  '/TO-DO-APP-main/index.html',
  '/TO-DO-APP-main/style.css',
  '/TO-DO-APP-main/script.js',
  '/TO-DO-APP-main/manifest.json'
];

// Install: cache files
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
  );
});

// Activate: clean up old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
});

// Fetch: serve from cache, fallback to network
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(response => response || fetch(event.request))
  );
});
