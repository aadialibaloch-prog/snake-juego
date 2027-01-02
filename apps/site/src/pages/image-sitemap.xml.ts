import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { SITE_CONFIG } from '@snake-juego/shared/config';
import { MODES_DATA } from '@snake-juego/shared/validate';
import { PILOT_MODE_SLUGS } from '../data/mode-guides';

export function GET() {
  const publicImagesDir = resolve(process.cwd(), 'public/images/modos');
  const altDir = resolve(process.cwd(), 'apps/site/public/images/modos');
  const imgRoot = existsSync(publicImagesDir) ? publicImagesDir : altDir;

  const publicRootDir = resolve(process.cwd(), 'public/images');
  const altRootDir = resolve(process.cwd(), 'apps/site/public/images');
  const rootImgDir = existsSync(publicRootDir) ? publicRootDir : altRootDir;

  const builtModes = MODES_DATA.filter((m) => PILOT_MODE_SLUGS.has(m.slug));

  const extraEntries: string[] = [];
  const homeImgs = [
    {
      file: 'serp-snake-clasico-1x1.png',
      caption:
        'Jugar Snake online gratis: serpiente Chispa con manzana roja y estrella dorada en tablero clásico',
    },
    {
      file: 'og-jugarsnake-gameplay.png',
      caption: 'Vista previa de Jugar Snake con 22 modos y emulador clásico Nokia 3310 de píxeles',
    },
  ]
    .filter((img) => existsSync(resolve(rootImgDir, img.file)))
    .map(
      (img) => `    <image:image>
      <image:loc>${SITE_CONFIG.siteUrl}/images/${img.file}</image:loc>
      <image:caption>${img.caption}</image:caption>
    </image:image>`,
    );

  if (homeImgs.length > 0) {
    extraEntries.push(`  <url>
    <loc>${SITE_CONFIG.siteUrl}/</loc>
${homeImgs.join('\n')}
  </url>`);
  }

  if (existsSync(resolve(rootImgDir, 'snake-2-jugadores-duelo.avif'))) {
    extraEntries.push(`  <url>
    <loc>${SITE_CONFIG.siteUrl}/snake-2-jugadores/</loc>
    <image:image>
      <image:loc>${SITE_CONFIG.siteUrl}/images/snake-2-jugadores-duelo.avif</image:loc>
      <image:caption>Partida real de Snake para 2 jugadores en el tablero de 19×15 casillas</image:caption>
    </image:image>
  </url>`);
  }

  const trucosImgs = [
    {
      file: 'trucos-patron-zigzag-15x15.svg',
      caption: 'Patrón en zigzag con pasillo de retorno para llenar el tablero de Snake 15×15',
    },
    {
      file: 'trucos-giro-bufer.svg',
      caption: 'Giro en U compacto con búfer de dos pulsaciones en Snake',
    },
  ]
    .filter((img) => existsSync(resolve(rootImgDir, img.file)))
    .map(
      (img) => `    <image:image>
      <image:loc>${SITE_CONFIG.siteUrl}/images/${img.file}</image:loc>
      <image:caption>${img.caption}</image:caption>
    </image:image>`,
    );

  if (trucosImgs.length > 0) {
    extraEntries.push(`  <url>
    <loc>${SITE_CONFIG.siteUrl}/trucos/</loc>
${trucosImgs.join('\n')}
  </url>`);
  }

  if (existsSync(resolve(rootImgDir, 'como-jugar-movil-cruceta.avif'))) {
    extraEntries.push(`  <url>
    <loc>${SITE_CONFIG.siteUrl}/como-jugar/</loc>
    <image:image>
      <image:loc>${SITE_CONFIG.siteUrl}/images/como-jugar-movil-cruceta.avif</image:loc>
      <image:caption>Vista real de Jugar Snake en teléfono móvil con tablero a pantalla completa y cruceta táctil activa</image:caption>
    </image:image>
  </url>`);
  }

  const nokiaImgs = [
    {
      file: 'serp-snake-nokia-1x1.png',
      caption: 'Snake Nokia 3310 clásico con serpiente de píxeles en pantalla LCD verde lima',
    },
    {
      file: 'snake-nokia-3310-lcd.avif',
      caption: 'Captura real del emulador Nokia 3310 Snake II con pantalla LCD verde lima',
    },
    {
      file: 'snake-nokia-1110-lcd.avif',
      caption: 'Captura real del emulador Nokia 1110 Snake Xenzia con pantalla LCD oliva',
    },
    {
      file: 'snake-nokia-color-lcd.avif',
      caption: 'Captura real del emulador Snake Xenzia Color con serpiente roja y muros laterales',
    },
  ]
    .filter((img) => existsSync(resolve(rootImgDir, img.file)))
    .map(
      (img) => `    <image:image>
      <image:loc>${SITE_CONFIG.siteUrl}/images/${img.file}</image:loc>
      <image:caption>${img.caption}</image:caption>
    </image:image>`,
    );

  if (nokiaImgs.length > 0) {
    extraEntries.push(`  <url>
    <loc>${SITE_CONFIG.siteUrl}/snake-nokia/</loc>
${nokiaImgs.join('\n')}
  </url>`);
  }

  if (existsSync(resolve(rootImgDir, 'como-jugar-snake-spotify-pasos.svg'))) {
    extraEntries.push(`  <url>
    <loc>${SITE_CONFIG.siteUrl}/como-jugar-snake-en-spotify/</loc>
    <image:image>
      <image:loc>${SITE_CONFIG.siteUrl}/images/como-jugar-snake-spotify-pasos.svg</image:loc>
      <image:caption>Pasos para activar Eat This Playlist (Snake oculto) en Spotify</image:caption>
    </image:image>
  </url>`);
  }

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

  const allEntries = [urlEntries, ...extraEntries].filter(Boolean).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${allEntries}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
