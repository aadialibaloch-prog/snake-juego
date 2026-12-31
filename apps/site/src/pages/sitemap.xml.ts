import type { APIRoute } from 'astro';
import { SITE_CONFIG, canonicalUrl } from '@snake-juego/shared/config';

export const INDEXABLE_SITEMAP_ROUTES = [
  '/',
  '/modos-de-juego/',
  '/modos/clasico/',
  '/modos/sin-paredes/',
  '/modos/fantasma/',
  '/modos/portales/',
  '/snake-game/',
  '/snake-nokia/',
  '/juego-de-la-serpiente-de-google/',
  '/como-jugar-snake-en-spotify/',
  '/como-hacer-el-juego-de-la-serpiente/',
  '/reto-diario/',
  '/snake-2-jugadores/',
  '/como-jugar/',
  '/trucos/',
  '/sobre-nosotros/',
  '/contacto/',
  '/aviso-legal/',
  '/privacidad/',
  '/cookies/',
];

export const GET: APIRoute = () => {
  const urls = INDEXABLE_SITEMAP_ROUTES.map(
    (path) => `  <url>
    <loc>${canonicalUrl(path, SITE_CONFIG.siteUrl)}</loc>
  </url>`,
  ).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
