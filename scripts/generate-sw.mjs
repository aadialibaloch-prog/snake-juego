import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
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

function resolveDiskPath(urlPath) {
  if (urlPath === '/' || urlPath === '/?source=pwa') return join(siteDist, 'index.html');
  const clean = urlPath.split('?')[0];
  return clean.endsWith('/')
    ? join(siteDist, clean.slice(1), 'index.html')
    : join(siteDist, clean.slice(1));
}

const gameAssets = walkFiles(join(siteDist, 'game', 'assets'), '/game/assets').map((f) => f.rel);
const astroAssets = walkFiles(join(siteDist, '_astro'), '/_astro').map((f) => f.rel);
const audioAssets = walkFiles(join(siteDist, 'audio'), '/audio').map((f) => f.rel);

const essentialRoutes = [
  '/',
  '/?source=pwa',
  '/jugar/',
  '/offline/',
  '/manifest.webmanifest',
  '/icons/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/nav.js',
  '/consent.js',
  '/island.js',
  '/stage-tools.js',
];

const optionalRoutes = [
  '/reto-diario/',
  '/snake-2-jugadores/',
  '/modos-de-juego/',
  '/modos/clasico/',
  '/modos/sin-paredes/',
  '/modos/fantasma/',
  '/como-jugar/',
  '/trucos/',
  '/mis-estadisticas/',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
];

const filterExisting = (list) =>
  Array.from(new Set(list)).filter((u) => existsSync(resolveDiskPath(u)));

const essentialUrls = filterExisting([...essentialRoutes, ...gameAssets, ...astroAssets]);
const optionalUrls = filterExisting([...optionalRoutes, ...audioAssets]);

// Hash actual file contents (not just filenames) so unhashed shell/script edits bump CACHE_VERSION
const contentHasher = createHash('sha256');
for (const url of [...essentialUrls, ...optionalUrls]) {
  contentHasher.update(url);
  contentHasher.update(readFileSync(resolveDiskPath(url)));
}
const hash = contentHasher.digest('hex').slice(0, 12);

const swSource = `const CACHE_PREFIX = 'jugarsnake-v';
const CACHE_VERSION = CACHE_PREFIX + '${hash}';
const ESSENTIAL_URLS = ${JSON.stringify(essentialUrls, null, 2)};
const OPTIONAL_URLS = ${JSON.stringify(optionalUrls, null, 2)};
const GAME_SHELL_ROUTES = new Set(['/', '/jugar/']);
const ALLOWED_GAME_PARAMS = new Set(['modo', 'mode', 'dificultad', 'jugar', 'auto', 'source']);

function isSupportedGameShellNavigation(url) {
  if (!GAME_SHELL_ROUTES.has(url.pathname)) return false;
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_GAME_PARAMS.has(key)) return false;
  }
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // Fail installation cleanly if essential gameplay or shell assets fail to cache
      await cache.addAll(ESSENTIAL_URLS.map((u) => new Request(u, { cache: 'reload' })));
      await Promise.allSettled(
        OPTIONAL_URLS.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => undefined)),
      );
    }),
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

  // Exclude non-cacheable sw.js and sitemaps
  if (url.pathname === '/sw.js' || url.pathname === '/sitemap.xml' || url.pathname === '/sitemap-index.xml') {
    return;
  }

  // Hashed Vite/Astro static assets & audio masters: cache-first
  if (
    url.pathname.startsWith('/_astro/') ||
    url.pathname.startsWith('/game/assets/') ||
    url.pathname.startsWith('/audio/')
  ) {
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

  // HTML navigations & app shell: network-first with safe deep-link cache + /offline/ fallback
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
        const directCached = await caches.match(request);
        if (directCached) return directCached;
        if (request.mode === 'navigate' && isSupportedGameShellNavigation(url)) {
          const shellCached = await caches.match(url.pathname);
          if (shellCached) return shellCached;
        }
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
console.log(
  `Generated ${swOutPath} (jugarsnake-v${hash}, ${essentialUrls.length} essential + ${optionalUrls.length} optional URLs).`,
);
