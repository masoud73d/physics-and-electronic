const CACHE_NAME = 'physics-electronic-cache-v1';
const LOCAL_ASSETS = ['./', './index.html'];
const CDN_HOSTS = new Set(['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com']);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(LOCAL_ASSETS);
    const firstVisitAssets = [
      'https://cdn.tailwindcss.com',
      'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap'
    ];
    await Promise.all(firstVisitAssets.map(async url => {
      try {
        const response = await fetch(url, { mode: 'no-cors' });
        if (response && (response.ok || response.type === 'opaque')) await cache.put(url, response);
      } catch (_) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('physics-electronic-cache-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isLocal = url.origin === self.location.origin;
  const isCdnAsset = CDN_HOSTS.has(url.hostname) && ['script', 'style', 'font'].includes(request.destination);
  if (!isLocal && !isCdnAsset) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (isLocal && request.mode === 'navigate') {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) cache.put(request, fresh.clone());
        return fresh;
      } catch (_) {
        return (await cache.match(request)) || (await cache.match('./index.html'));
      }
    }
    try {
      const fresh = await fetch(request);
      if (fresh && (fresh.ok || fresh.type === 'opaque')) cache.put(request, fresh.clone());
      return fresh;
    } catch (_) {
      const cached = await cache.match(request);
      if (cached) return cached;
      if (isLocal) return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
