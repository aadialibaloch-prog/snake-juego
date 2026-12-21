import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const siteDist = resolve(process.cwd(), 'apps/site/dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = join(siteDist, urlPath === '/' ? 'index.html' : urlPath);
  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = join(filePath, 'index.html');
  }
  if (!existsSync(filePath)) {
    const notFound = join(siteDist, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(readFileSync(notFound));
    return;
  }
  const ext = extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(filePath));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const errors = [];

try {
  // 1. Test all 11 viewports + mobile landscape for zero horizontal overflow & non-obstructing consent
  const viewports = [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [412, 915],
    [430, 932],
    [844, 390], // mobile landscape
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ];

  for (const [width, height] of viewports) {
    const ctx = await browser.newContext({ viewport: { width, height } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[${width}x${height}] ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`[${width}x${height}] ${m.text()}`);
    });
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#board');

    const check = await page.evaluate(() => {
      const doc = globalThis.document.documentElement;
      const overflow = doc.scrollWidth > doc.clientWidth;
      const board = globalThis.document.getElementById('board')?.getBoundingClientRect();
      const consent = globalThis.document.querySelector('.consent-dock')?.getBoundingClientRect();
      const modesBtn = globalThis.document
        .querySelector('[data-action="modes"], [data-hud="modes"]')
        ?.getBoundingClientRect();

      const overlaps = (a, b) =>
        Boolean(
          a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
        );

      return {
        overflow,
        consentOverlapsBoard: overlaps(consent, board),
        consentOverlapsModes: overlaps(consent, modesBtn),
      };
    });

    if (check.overflow) throw new Error(`Horizontal overflow at ${width}x${height}`);
    if (check.consentOverlapsBoard)
      throw new Error(`Consent banner overlaps #board at ${width}x${height}`);
    if (check.consentOverlapsModes)
      throw new Error(`Consent banner overlaps Modos button at ${width}x${height}`);
    await ctx.close();
  }
  console.log(`PASS: All ${viewports.length} viewports passed overflow & zero-obstruction checks.`);

  // 2. Test interactive routes (Reto diario, 2P, Stats, 404, Canonical)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[routes] ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[routes] ${m.text()}`);
  });

  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  const canonical = await page.getAttribute('link[rel="canonical"]', 'href');
  if (canonical !== 'https://jugarsnake.com/') {
    throw new Error(`Unexpected home canonical: ${canonical}`);
  }

  await page.goto(`${baseUrl}/reto-diario/`, { waitUntil: 'networkidle' });
  await page.click('#btn-launch-daily');
  await page.waitForSelector('#board');

  await page.goto(`${baseUrl}/snake-2-jugadores/`, { waitUntil: 'networkidle' });
  await page.click('#two-p-start');
  await page.waitForTimeout(150);

  await page.goto(`${baseUrl}/mis-estadisticas/`, { waitUntil: 'networkidle' });
  const kpiCount = await page.locator('.stat-kpi-card').count();
  if (kpiCount < 8)
    throw new Error(`Expected >= 8 KPI cards on /mis-estadisticas/, got ${kpiCount}`);

  // 3. Test Offline PWA after SW activation (including Modos menu lazy chunk)
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.evaluate(async () => {
    const reg = await globalThis.navigator.serviceWorker.ready;
    if (!reg.active) throw new Error('Service Worker did not become active.');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await ctx.setOffline(true);
  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#board');
  await page.click('[data-hud="modes"]');
  await page.waitForSelector('.modes-sheet:not([hidden])');
  console.log('PASS: Offline PWA navigation & lazy Modos menu verified.');

  if (errors.length > 0) {
    throw new Error(`Console/page errors detected: ${errors.join('; ')}`);
  }
  await ctx.close();

  // 4. Verify custom 404 status on an isolated context
  const errCtx = await browser.newContext();
  const errPage = await errCtx.newPage();
  const resp404 = await errPage.goto(`${baseUrl}/ruta-inexistente-xyz/`);
  if (resp404?.status() !== 404) throw new Error(`Expected 404 status, got ${resp404?.status()}`);
  await errCtx.close();
  console.log('PASS: Genuine 404 status verified.');
} finally {
  await browser.close();
  server.close();
}
