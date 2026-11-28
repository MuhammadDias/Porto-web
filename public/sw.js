// Bump the version whenever caching rules change so old caches are dropped.
const CACHE_NAME = 'porto-web-v4';
// Supabase paths. On the VPS Supabase is served same-origin through Nginx,
// so these must be excluded explicitly or live data (theme, projects) gets cached.
const SUPABASE_PATHS = ['/rest/', '/auth/', '/storage/', '/realtime/', '/functions/', '/graphql/'];
const CORE_ASSETS = ['/', '/index.html', '/offline.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

const putInCache = (request, response) => {
  if (!response || response.status !== 200 || response.type !== 'basic') return;
  const clone = response.clone();
  caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Let the browser handle Supabase, fonts, EmailJS, embeds and the API directly.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (SUPABASE_PATHS.some((prefix) => url.pathname.startsWith(prefix))) return;

  const acceptsHtml = request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');

  if (acceptsHtml) {
    // Network first for pages so new deployments show up immediately.
    event.respondWith(
      fetch(request)
        .then((response) => {
          putInCache(request, response);
          return response;
        })
        .catch(async () => (await caches.match(request)) || caches.match('/offline.html'))
    );
    return;
  }

  // Hashed build assets and images: cache first.
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request)
          .then((response) => {
            putInCache(request, response);
            return response;
          })
          .catch(() => (request.destination === 'document' ? caches.match('/offline.html') : Response.error()))
    )
  );
});
