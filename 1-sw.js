/* =========================================================
   Service worker: يخزّن التطبيق كله على الجهاز عشان يفتح
   بدون إنترنت بعد أول تحميل. كل الملفات ثابتة، فالإستراتيجية
   هي "الكاش أولًا" مع تحديث هادي في الخلفية عند توفر الشبكة.
   ========================================================= */

var VERSION = 'v1';
var CACHE = 'payroll-tax-' + VERSION;

var ASSETS = [
  './',
  './index.html',
  './calc.js',
  './fonts.css',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './plex-arabic-400.woff2',
  './plex-arabic-600.woff2',
  './plex-arabic-700.woff2',
  './plex-latin-400.woff2',
  './plex-latin-600.woff2',
  './plex-latin-700.woff2'
];

function absolute(path) {
  return new URL(path, self.registration.scope).toString();
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS.map(absolute));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;

      return fetch(request).then(function (response) {
        if (response && response.ok && response.type === 'basic') {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () {
        // فتح الصفحة نفسها بدون إنترنت: رجّع النسخة المخزّنة
        if (request.mode === 'navigate') {
          return caches.match(absolute('./index.html'));
        }
        return new Response('', { status: 504, statusText: 'offline' });
      });
    })
  );
});
