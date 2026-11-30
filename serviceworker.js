const CACHE_NAME = 'calc-salario-v2';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  // Si tienes un archivo CSS o JS separado, agrégalo aquí
];

// Instalación: Guarda los archivos en caché
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting()) // Fuerza la activación inmediata
  );
});

// Activación: Limpia cachés antiguos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim()) // Toma el control de las páginas abiertas
  );
});

// Fetch: Estrategia Cache First, luego Red
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      // Si el recurso está en caché, lo devuelve
      if (response) {
        return response;
      }
      // Si no, lo busca en la red
      return fetch(event.request).then((networkResponse) => {
        // Opcional: Guardar en caché los nuevos recursos solicitados
        return caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, networkResponse.clone());
          return networkResponse;
        });
      }).catch(() => {
        // Si falla la red (offline), puedes devolver una página de respaldo
        // return caches.match('/offline.html');
      });
    })
  );
});
