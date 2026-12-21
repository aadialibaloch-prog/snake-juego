import { createHash } from 'node:crypto';
import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const siteDist = resolve(process.cwd(), 'apps/site/dist');
const swOutPath = join(siteDist, 'sw.js');

if (!existsSync(siteDist)) {
  throw new Error('apps/site/dist not found. Run build:site first.');
}

function walkFiles(dir, prefix = '', out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = `${prefix}/${entry}`;
    if (statSync(full).isDirectory()) {
      walkFiles(full, rel, out);
    } else {
      out.push({ full, rel });
    }
  }
  return out;
}

const gameAssets = walkFiles(join(siteDist, 'game', 'assets'), '/game/assets').map((f) => f.rel);
const astroAssets = walkFiles(join(siteDist, '_astro'), '/_astro').map((f) => f.rel);

const coreRoutes = [
  '/',
  '/?source=pwa',
  '/jugar/',
  '/reto-diario/',
  '/snake-2-jugadores/',
  '/modos-de-juego/',
  '/como-jugar/',
  '/trucos/',
  '/mis-estadisticas/',
  '/offline/',
  '/manifest.webmanifest',
  '/icons/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
  '/nav.js',
  '/consent.js',
  '/island.js',
  '/stage-tools.js',
];

const precacheSet = new Set([...coreRoutes, ...gameAssets, ...astroAssets]);
const precacheUrls = Array.from(precacheSet).filter((u) => {
  if (u === '/' || u === '/?source=pwa') return true;
  const clean = u.split('?')[0];
  const disk = clean.endsWith('/')
    ? join(siteDist, clean.slice(1), 'index.html')
    : join(siteDist, clean.slice(1));
  return existsSync(disk);
});

const hash = createHash('sha256').update(JSON.stringify(precacheUrls)).digest('hex').slice(0, 10);

const swSource = `const CACHE_PREFIX = 'jugarsnake-v';
const CACHE_VERSION = CACHE_PREFIX + '${hash}';
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined),
        ),
      ),
    ),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Exclude analytics/ads/third-party paths & non-cacheable sw.js
  if (url.pathname === '/sw.js' || url.pathname === '/sitemap.xml') return;

  // Hashed Vite/Astro static assets: cache-first
  if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/game/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
    return;
  }

  // HTML navigations & app shell: network-first with cache + /offline/ fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: url.search === '?source=pwa' });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const offlinePage = await caches.match('/offline/');
          if (offlinePage) return offlinePage;
        }
        return Response.error();
      }),
  );
});
`;

writeFileSync(swOutPath, swSource, 'utf8');
console.log(`Generated ${swOutPath} (jugarsnake-v${hash}, ${precacheUrls.length} precached URLs).`);
