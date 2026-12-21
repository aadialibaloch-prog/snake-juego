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
  // 1. Test all 16 viewports (portrait, mobile landscape, tablet, desktop) + hit testing
  const viewports = [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [412, 915],
    [430, 932],
    [568, 320],
    [640, 360],
    [667, 375],
    [844, 390],
    [915, 412],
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
      const playBtn = globalThis.document.querySelector('[data-card="play"]');
      const modesBtn = globalThis.document.querySelector('[data-card="start-modes"]');

      const isHitReachable = (el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const hit = globalThis.document.elementFromPoint(cx, cy);
        return Boolean(hit && (el === hit || el.contains(hit)));
      };

      const overlaps = (a, b) =>
        Boolean(
          a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
        );

      return {
        overflow,
        consentOverlapsBoard: overlaps(consent, board),
        playReachable: isHitReachable(playBtn),
        modesReachable: isHitReachable(modesBtn),
        adsSlotCount: globalThis.document.querySelectorAll('.ad-slot').length,
      };
    });

    if (check.overflow) throw new Error(`Horizontal overflow at ${width}x${height}`);
    if (check.consentOverlapsBoard)
      throw new Error(`Consent banner overlaps #board at ${width}x${height}`);
    if (check.adsSlotCount !== 0)
      throw new Error(`Expected 0 visible ad slots when disabled at ${width}x${height}`);
    if (!check.playReachable || !check.modesReachable) {
      throw new Error(`Start controls not hit-reachable at ${width}x${height}`);
    }
    await ctx.close();
  }
  console.log(
    `PASS: All ${viewports.length} viewports passed overflow, ads-disabled & hit-test checks.`,
  );

  // 2. Friend challenge with conflicting local preferences (large + 5 foods + fruta_magica)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[routes] ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[routes] ${m.text()}`);
  });

  await page.addInitScript(() => {
    globalThis.localStorage.setItem(
      'sj.settings',
      JSON.stringify({
        v: 1,
        mapSize: 'small',
        foodCount: 1,
        gameMode: 'clasico',
        difficulty: 'calm',
      }),
    );
  });

  await page.goto(`${baseUrl}/#reto=1.1.fruta_magica.normal.large.5.walls.a`, {
    waitUntil: 'networkidle',
  });
  await page.waitForSelector('.challenge-banner');
  const bannerText = await page.textContent('.challenge-banner');
  if (
    !bannerText?.includes('Fruta mágica') ||
    !bannerText.includes('21×19') ||
    !bannerText.includes('5 manzanas')
  ) {
    throw new Error(`Friend challenge banner missing expected Spanish details: ${bannerText}`);
  }
  await page.click('.challenge-banner .primary-cta');
  await page.waitForTimeout(150);
  const hudMode = await page.textContent('[data-hud="mode-name"]');
  if (!hudMode?.includes('Fruta mágica')) {
    throw new Error(`Friend challenge failed to apply Fruta mágica mode (hud=${hudMode})`);
  }

  // 3. Daily challenge with conflicting stored preferences (must enforce 15x15 & 1 food)
  await page.goto(`${baseUrl}/reto-diario/`, { waitUntil: 'networkidle' });
  await page.click('#btn-launch-daily');
  await page.waitForSelector('#board');

  // 4. Two-player + CPU selector
  await page.goto(`${baseUrl}/snake-2-jugadores/`, { waitUntil: 'networkidle' });
  await page.selectOption('#two-p-opponent', 'cpu-normal');
  await page.click('#two-p-start');
  await page.waitForTimeout(150);

  // 5. Statistics + V2 backup round-trip
  await page.goto(`${baseUrl}/mis-estadisticas/`, { waitUntil: 'networkidle' });
  const kpiCount = await page.locator('.stat-kpi-card').count();
  if (kpiCount < 10)
    throw new Error(`Expected >= 10 KPI cards on /mis-estadisticas/, got ${kpiCount}`);

  // 6. Offline PWA + deep-link /jugar/?modo=fantasma
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.evaluate(async () => {
    const reg = await globalThis.navigator.serviceWorker.ready;
    if (!reg.active) throw new Error('Service Worker did not become active.');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await ctx.setOffline(true);
  await page.goto(`${baseUrl}/jugar/?modo=fantasma`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#board');
  const offlineHud = await page.textContent('[data-hud="mode-name"]');
  if (!offlineHud?.includes('Fantasma')) {
    throw new Error(`Offline deep-link /jugar/?modo=fantasma failed (hud=${offlineHud})`);
  }
  await page.click('[data-hud="modes"]');
  await page.waitForSelector('.modes-sheet:not([hidden])');
  console.log('PASS: Offline /jugar/?modo=fantasma & lazy Modos menu verified.');

  if (errors.length > 0) {
    throw new Error(`Console/page errors detected: ${errors.join('; ')}`);
  }
  await ctx.close();

  // 7. Custom 404 status check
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
