importScripts('/sw-policy.js');

const CACHE = 'wealth-command-shell-v6';
const LEGACY_CACHES = new Set(['wealth-command-v4']);
const SHELL = Object.freeze([
  '/',
  '/index.html',
  '/src/base.css',
  '/src/components.css',
  '/src/views.css',
  '/src/responsive.css',
  '/src/data-boundary.js',
  '/src/core.js',
  '/src/widgets.js',
  '/src/pages-overview.js',
  '/src/pages-planning.js',
  '/src/runtime.js',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/sw-policy.js',
]);
const SHELL_PATHS = new Set(SHELL);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async path => {
      const response = await fetch(new Request(path, { cache: 'reload', credentials: 'same-origin' }));
      if (WealthSWPolicy.canCacheResponse(response)) await cache.put(path, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key !== CACHE && (LEGACY_CACHES.has(key) || key.startsWith('wealth-command')))
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const origin = self.location.origin;
  if (request.method !== 'GET' || !WealthSWPolicy.isSameOrigin(request, origin) || WealthSWPolicy.isSensitiveRequest(request, origin)) return;

  const url = new URL(request.url);
  if (WealthSWPolicy.canUseNavigationFallback(request, origin)) {
    event.respondWith(fetch(request).catch(async error => {
      const fallback = await caches.match('/index.html');
      if (fallback) return fallback;
      throw error;
    }));
    return;
  }

  if (SHELL_PATHS.has(url.pathname)) {
    event.respondWith(caches.match(url.pathname).then(cached => cached || fetch(request)));
  }
});
