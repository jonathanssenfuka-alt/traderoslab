// Trader OS Lab Service Worker
// This service worker enables PWA installability with network-only strategy

const CACHE_NAME = 'trader-os-cache-v1';

// Install event - required for PWA
self.addEventListener('install', event => {
  console.log('Service Worker installed');
  // Skip waiting to become active immediately
  self.skipWaiting();
});

// Activate event - clean up old caches and claim clients
self.addEventListener('activate', event => {
  console.log('Service Worker activated');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  // Take control of all clients immediately
  return self.clients.claim();
});

// Fetch event - NETWORK FIRST strategy (always fetch from network)
self.addEventListener('fetch', event => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }
  
  // For HTML pages, try network first, then fallback to network (no offline fallback)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .catch(error => {
          console.log('Fetch failed:', error);
          // Return a simple offline page or just reject
          return new Response('You are offline. Please check your internet connection.', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: new Headers({
              'Content-Type': 'text/html',
            })
          });
        })
    );
    return;
  }
  
  // For all other requests (JS, CSS, images), always go to network
  event.respondWith(
    fetch(event.request)
      .catch(error => {
        console.log('Resource fetch failed:', event.request.url, error);
        // Return a simple error response
        return new Response('Resource not available offline', {
          status: 503,
          statusText: 'Service Unavailable'
        });
      })
  );
});