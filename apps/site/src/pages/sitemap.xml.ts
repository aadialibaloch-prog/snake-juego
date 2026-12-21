import type { APIRoute } from 'astro';
import { SITE_CONFIG, canonicalUrl } from '@snake-juego/shared/config';
import { VERIFIED_DATE } from '@snake-juego/shared/constants';

const INDEXABLE_ROUTES = [
  '/',
  '/jugar/',
  '/modos-de-juego/',
  '/modos/clasico/',
  '/modos/sin-paredes/',
  '/modos/fantasma/',
  '/reto-diario/',
  '/snake-2-jugadores/',
  '/mis-estadisticas/',
  '/como-jugar/',
  '/trucos/',
  '/sobre-nosotros/',
  '/contacto/',
  '/aviso-legal/',
  '/privacidad/',
  '/cookies/',
];

export const GET: APIRoute = () => {
  const urls = INDEXABLE_ROUTES.map(
    (path) => `  <url>
    <loc>${canonicalUrl(path, SITE_CONFIG.siteUrl)}</loc>
    <lastmod>${VERIFIED_DATE}</lastmod>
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
