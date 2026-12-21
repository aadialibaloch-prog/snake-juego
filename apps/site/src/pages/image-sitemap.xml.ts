import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { SITE_CONFIG } from '@snake-juego/shared/config';
import { MODES_DATA } from '@snake-juego/shared/validate';
import { PILOT_MODE_SLUGS } from '../data/mode-guides';

export function GET() {
  const publicImagesDir = resolve(process.cwd(), 'public/images/modos');
  const altDir = resolve(process.cwd(), 'apps/site/public/images/modos');
  const imgRoot = existsSync(publicImagesDir) ? publicImagesDir : altDir;

  const builtModes = MODES_DATA.filter((m) => PILOT_MODE_SLUGS.has(m.slug));

  const urlEntries = builtModes
    .map((m) => {
      const pageUrl = `${SITE_CONFIG.siteUrl}/modos/${m.slug}/`;
      const heroCaption = m.costumeName.startsWith('Chispa')
        ? `${m.costumeName} en el modo ${m.name}`
        : `Chispa con ${m.costumeName} en el modo ${m.name}`;
      const imgs = [
        { file: `${m.slug}-hero.avif`, caption: heroCaption },
        { file: `${m.slug}-juego.avif`, caption: `Captura del modo ${m.name} en ejecución` },
        { file: `${m.slug}-choque.avif`, caption: `Secuencia tras colisión en modo ${m.name}` },
        { file: `${m.slug}-paso-1.svg`, caption: `Paso 1 de ${m.name}` },
        { file: `${m.slug}-paso-2.svg`, caption: `Paso 2 de ${m.name}` },
        { file: `${m.slug}-paso-3.svg`, caption: `Paso 3 de ${m.name}` },
        { file: `${m.slug}-estrategia.svg`, caption: `Estrategia de ${m.name}` },
        { file: `${m.slug}-disfraz.svg`, caption: `Disfraz ${m.costumeName}` },
      ]
        .filter((img) => existsSync(resolve(imgRoot, img.file)))
        .map(
          (img) => `    <image:image>
      <image:loc>${SITE_CONFIG.siteUrl}/images/modos/${img.file}</image:loc>
      <image:caption>${img.caption}</image:caption>
    </image:image>`,
        )
        .join('\n');

      return `  <url>
    <loc>${pageUrl}</loc>
${imgs}
  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlEntries}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
