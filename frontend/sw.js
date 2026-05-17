const CACHE_NAME = 'mi-web-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/indexeddb.js'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS).catch(function () {});
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (e) {
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        if (e.request.method === 'GET') cache.put(e.request, copy);
      });
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (cached) {
        return cached || caches.match('/');
      });
    })
  );
});

self.addEventListener('message', function (e) {
  if (!e.data) return;

  if (e.data.type === 'CACHE_STATUS') {
    caches.open(CACHE_NAME).then(function (cache) {
      cache.keys().then(function (keys) {
        var files = keys.map(function (k) { return k.url; });
        self.clients.matchAll().then(function (clients) {
          clients.forEach(function (client) {
            client.postMessage({
              type: 'CACHE_STATUS',
              files: files,
              total: files.length
            });
          });
        });
      });
    });
  }
});
