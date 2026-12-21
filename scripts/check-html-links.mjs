import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { HtmlValidate } from 'html-validate';
import { SITE_BUDGETS } from '../packages/shared/src/constants.ts';
import { listModeSlugs } from '../packages/shared/src/validate-modes.ts';

const STRICT_LINKS = process.argv.includes('--strict');
const siteDist = resolve(process.cwd(), 'apps/site/dist');

const PLANNED_ROUTES = new Set([
  '/jugar/',
  '/offline/',
  '/todo-sobre-snake/',
  '/modos/',
  ...listModeSlugs().map((s) => `/modos/${s}/`),
  '/guias/',
  '/guias/como-jugar/',
  '/guias/trucos-y-estrategias/',
  '/guias/patron-para-llenar-el-tablero/',
  '/guias/snake-en-el-movil/',
  '/guias/historia-de-snake/',
  '/guias/nombres-de-snake/',
  '/guias/alternativa-al-snake-de-google/',
  '/personalizar/',
  '/logros/',
  '/mi-progreso/',
  '/reto-del-dia/',
  '/novedades/',
  '/sobre-nosotros/',
  '/como-verificamos/',
  '/contacto/',
  '/aviso-legal/',
  '/privacidad/',
  '/cookies/',
  '/mapa-del-sitio/',
]);

function collectHtml(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectHtml(full, out);
    else if (entry.endsWith('.html')) out.push(full);
  }
  return out;
}

function resolveRouteFile(pathname) {
  const clean = pathname.split('#')[0].split('?')[0];
  if (clean === '/') return join(siteDist, 'index.html');
  const trimmed = clean.replace(/^\/+/, '');
  const asIndex = join(siteDist, trimmed, 'index.html');
  if (existsSync(asIndex)) return asIndex;
  const asDirect = join(siteDist, trimmed);
  if (existsSync(asDirect) && statSync(asDirect).isFile()) return asDirect;
  return null;
}

const config = JSON.parse(readFileSync(resolve(process.cwd(), '.htmlvalidate.json'), 'utf8'));
const htmlValidate = new HtmlValidate(config);

const htmlFiles = collectHtml(siteDist);
if (htmlFiles.length === 0) {
  throw new Error('No built HTML files found in apps/site/dist. Run npm run build:site first.');
}

const seenTitles = new Map();
const seenDescriptions = new Map();
let plannedCount = 0;

for (const file of htmlFiles) {
  const rel = file.slice(siteDist.length).replace(/\\/g, '/');
  const html = readFileSync(file, 'utf8');

  // 1. HTML Validation
  const report = await htmlValidate.validateString(html, file);
  if (!report.valid) {
    for (const res of report.results) {
      for (const msg of res.messages) {
        console.error(
          `HTML-VALIDATE [${rel}:${msg.line}:${msg.column}] ${msg.message} (${msg.ruleId})`,
        );
      }
    }
    throw new Error(`HTML validation failed for ${rel}.`);
  }

  // 2. Title, Description, Canonical, hreflang, H1, JSON-LD checks
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const titleText = titleMatch ? titleMatch[1].trim() : '';
  if (!titleText || titleText.length > SITE_BUDGETS.metaTitleMaxChars) {
    throw new Error(`${rel}: invalid/overlong <title> (${titleText.length} chars): "${titleText}"`);
  }
  if (seenTitles.has(titleText)) {
    throw new Error(`Duplicate <title> "${titleText}" on ${rel} and ${seenTitles.get(titleText)}`);
  }
  seenTitles.set(titleText, rel);

  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  const descText = descMatch ? descMatch[1].trim() : '';
  if (!descText || descText.length > SITE_BUDGETS.metaDescMaxChars) {
    throw new Error(
      `${rel}: invalid/overlong meta description (${descText.length} chars): "${descText}"`,
    );
  }
  if (seenDescriptions.has(descText)) {
    throw new Error(`Duplicate meta description on ${rel} and ${seenDescriptions.get(descText)}`);
  }
  seenDescriptions.set(descText, rel);

  if (!/<link\s+[^>]*rel="canonical"/i.test(html)) {
    throw new Error(`${rel}: missing canonical link.`);
  }
  if (!/<link\s+[^>]*hreflang="es-ES"/i.test(html)) {
    throw new Error(`${rel}: missing hreflang="es-ES" link.`);
  }

  const h1Matches = html.match(/<h1[\s>]/gi) ?? [];
  if (h1Matches.length !== 1) {
    throw new Error(`${rel}: expected exactly 1 <h1>, found ${h1Matches.length}.`);
  }

  for (const ld of html.matchAll(
    /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    const parsed = JSON.parse(ld[1]);
    if (parsed['@context'] !== 'https://schema.org') {
      throw new Error(`${rel}: invalid JSON-LD @context.`);
    }
  }

  // 3. Asset references (<link href>, <script src>, <img src>, <source srcset>)
  for (const asset of html.matchAll(/<(?:script|img)\b[^>]*\bsrc="([^"]+)"/gi)) {
    const src = asset[1].split('?')[0];
    if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:'))
      continue;
    const disk = resolveRouteFile(src);
    if (!disk) throw new Error(`${rel}: broken asset src "${src}".`);
  }
  for (const srcTag of html.matchAll(/<source\b[^>]*\bsrcset="([^"]+)"/gi)) {
    for (const candidate of srcTag[1].split(',')) {
      const urlPart = candidate.trim().split(/\s+/)[0]?.split('?')[0];
      if (!urlPart || !urlPart.startsWith('/')) continue;
      const disk = resolveRouteFile(urlPart);
      if (!disk) throw new Error(`${rel}: broken <source srcset> "${urlPart}".`);
    }
  }
  for (const ln of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/gi)) {
    const relType = (ln[0].match(/rel="([^"]+)"/i) ?? ['', ''])[1];
    if (relType === 'canonical' || relType === 'alternate') continue;
    const href = ln[1].split('?')[0];
    if (!href.startsWith('/')) continue;
    const disk = resolveRouteFile(href);
    if (!disk) throw new Error(`${rel}: broken link href "${href}".`);
  }

  // 4. Internal links & fragment anchors
  const ids = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (m) => m[1]));
  for (const a of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
    const href = a[1];
    if (
      href.startsWith('http://') ||
      href.startsWith('https://') ||
      href.startsWith('mailto:') ||
      href.startsWith('tel:')
    ) {
      continue;
    }
    if (href.startsWith('#')) {
      const targetId = href.slice(1);
      if (!ids.has(targetId)) {
        throw new Error(`${rel}: broken same-page fragment "#${targetId}".`);
      }
      continue;
    }
    const cleanPath = href.split('#')[0].split('?')[0];
    const resolved = resolveRouteFile(cleanPath);
    if (!resolved) {
      if (!STRICT_LINKS && PLANNED_ROUTES.has(cleanPath)) {
        plannedCount += 1;
        continue;
      }
      throw new Error(`${rel}: broken internal link "${href}" (not built and not planned).`);
    }
  }
}

const imageSitemapPath = join(siteDist, 'image-sitemap.xml');
if (!existsSync(imageSitemapPath)) {
  throw new Error('Missing apps/site/dist/image-sitemap.xml.');
}
const imageSitemap = readFileSync(imageSitemapPath, 'utf8');
for (const imgLoc of imageSitemap.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)) {
  const urlPath = new URL(imgLoc[1]).pathname;
  if (!resolveRouteFile(urlPath)) {
    throw new Error(`image-sitemap.xml references missing asset "${urlPath}".`);
  }
}

const sitemapPath = join(siteDist, 'sitemap.xml');
if (!existsSync(sitemapPath)) {
  throw new Error('Missing apps/site/dist/sitemap.xml.');
}
const sitemapXml = readFileSync(sitemapPath, 'utf8');
const EXCLUDED_FROM_SITEMAP = new Set(['/jugar/', '/mis-estadisticas/', '/offline/', '/404.html']);
for (const locMatch of sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const urlPath = new URL(locMatch[1]).pathname;
  if (EXCLUDED_FROM_SITEMAP.has(urlPath)) {
    throw new Error(`sitemap.xml must not include utility/noindex route "${urlPath}".`);
  }
  if (!resolveRouteFile(urlPath)) {
    throw new Error(`sitemap.xml references missing route "${urlPath}".`);
  }
}

console.log(
  `PASS: HTML validation, metadata, JSON-LD, assets & links checked on ${htmlFiles.length} built page(s) (${plannedCount} roadmap links reserved).`,
);
