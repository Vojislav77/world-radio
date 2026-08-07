const CACHE_NAME = 'global-echoes-v2';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './radio.png'
];

// Installation event lifecycle
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
});

// Activation cleanup processes
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
});

// Network intercept strategies handling online runtime queries natively
self.addEventListener('fetch', (e) => {
  // Direct ignore streaming audio endpoint pathways or global radio browser API configurations directly from static local storage cache logic
  if (e.request.url.includes('radio-browser') || e.request.url.includes('stream')) {
     return; 
  }

  // Stale-while-revalidate: serve cached assets instantly, then refresh the cache in the background
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      const fetchPromise = fetch(e.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
          }
          return response;
        })
        .catch(() => cachedResponse);
      return cachedResponse || fetchPromise;
    })
  );
});
