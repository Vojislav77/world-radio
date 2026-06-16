const CACHE_NAME = 'global-echoes-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json'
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
  
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      return cachedResponse || fetch(e.request);
    })
  );
});