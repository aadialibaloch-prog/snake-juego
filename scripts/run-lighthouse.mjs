import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';
import { SITE_BUDGETS } from '../packages/shared/src/constants.ts';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

function findBrowser() {
  for (const candidate of CHROME_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

const siteDist = resolve(process.cwd(), 'apps/site/dist');
const outDir = resolve(
  process.env.ARTIFACT_OUT_DIR ||
    'C:/Users/Aadi/.gemini/antigravity/brain/baa69b92-5009-461c-a622-6b4949097ba7/scratch',
);
mkdirSync(outDir, { recursive: true });
const tagPrefix = process.env.SCREENSHOT_TAG || 's2';

function startStaticServer() {
  return new Promise((resolvePromise) => {
    const server = createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = join(siteDist, reqPath === '/' ? 'index.html' : reqPath);
      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = join(filePath, 'index.html');
      }
      if (!existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
      }

      const ext = extname(filePath);
      const isImmutable = reqPath.startsWith('/_astro/') || reqPath.startsWith('/game/assets/');
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
        'Cache-Control': isImmutable
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300',
      });
      createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolvePromise({ server, port: addr.port });
    });
  });
}

const NOINDEX_LABELS = new Set(['/offline/', '/mi-progreso/']);

async function runAudit(urlPath, label, debugPort) {
  const runnerResult = await lighthouse(urlPath, {
    port: debugPort,
    output: 'json',
    logLevel: 'error',
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
  });
  if (!runnerResult || !runnerResult.lhr) {
    throw new Error(`Lighthouse failed on ${label}`);
  }
  const { categories, audits } = runnerResult.lhr;
  const scores = {
    performance: Math.round((categories.performance?.score ?? 0) * 100),
    accessibility: Math.round((categories.accessibility?.score ?? 0) * 100),
    bestPractices: Math.round((categories['best-practices']?.score ?? 0) * 100),
    seo: Math.round((categories.seo?.score ?? 0) * 100),
  };
  const lcp = audits['largest-contentful-paint']?.displayValue ?? 'n/a';
  const cls = audits['cumulative-layout-shift']?.displayValue ?? 'n/a';
  const tbt = audits['total-blocking-time']?.displayValue ?? 'n/a';
  const transfer = audits['total-byte-weight']?.numericValue ?? 0;

  const isNoindex = NOINDEX_LABELS.has(label);
  const lcpEl =
    audits['largest-contentful-paint-element']?.details?.items?.[0]?.node?.snippet ?? '';
  const longTasks = (audits['long-tasks']?.details?.items ?? []).map(
    (t) => `${Math.round(t.duration)}ms`,
  );
  console.log(`\n[Lighthouse Mobile Lab Results — ${label}]`);
  console.log(
    `  Perf=${scores.performance} A11y=${scores.accessibility} BP=${scores.bestPractices} SEO=${scores.seo}${isNoindex ? ' (noindex expected)' : ''} | LCP=${lcp} (${lcpEl.slice(0, 60)}) CLS=${cls} TBT=${tbt} LongTasks=[${longTasks.join(',')}] Transfer=${Math.round(transfer)} B`,
  );

  for (const [key, val] of Object.entries(scores)) {
    if (isNoindex && key === 'seo') continue;
    if (val < SITE_BUDGETS.minLighthouseScore) {
      for (const cat of Object.values(categories)) {
        for (const ref of cat.auditRefs) {
          const audit = audits[ref.id];
          if (audit && audit.score !== null && audit.score < 1 && ref.weight > 0) {
            console.error(
              `  Audit < 100 [${cat.id}:${ref.id}] score=${audit.score}: ${audit.title}`,
            );
          }
        }
      }
      throw new Error(`${label}: Lighthouse ${key}=${val} (< ${SITE_BUDGETS.minLighthouseScore})`);
    }
  }
  return { scores, lcp, cls, tbt, transfer };
}

const executablePath = findBrowser();
if (!executablePath) {
  throw new Error('Chrome/Edge executable not found on system.');
}

const { server, port } = await startStaticServer();
const baseUrl = `http://127.0.0.1:${port}`;
const debugPort = 9333;

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: [`--remote-debugging-port=${debugPort}`, '--no-first-run', '--disable-gpu'],
});

try {
  // 1. Desktop home + consent dock + interactive game canvas + deep link check
  const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const desktopPage = await desktopCtx.newPage();
  const consoleErrors = [];
  desktopPage.on('pageerror', (err) => consoleErrors.push(err.message));
  desktopPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await desktopPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await desktopPage.waitForSelector('#board');
  await desktopPage.waitForSelector('.consent-dock');

  const tcfState = await desktopPage.evaluate(
    () =>
      new Promise((res) => {
        globalThis.window.__tcfapi('getTCData', 2, (data, ok) => res({ data, ok }));
      }),
  );
  if (!tcfState.ok || Object.keys(tcfState.data.purpose.consents).length !== 0) {
    throw new Error(`Expected TCF default denied, got ${JSON.stringify(tcfState)}`);
  }

  await desktopPage.screenshot({ path: join(outDir, `${tagPrefix}-desktop.png`) });
  // Accept consent so consent state persists cleanly when inspecting deep link & Lighthouse
  await desktopPage.click('[data-consent="reject"]');

  // Test deep-link mode /jugar/?modo=dos-mundos
  if (existsSync(join(siteDist, 'jugar/index.html'))) {
    await desktopPage.goto(`${baseUrl}/jugar/?modo=dos-mundos`, { waitUntil: 'networkidle' });
    await desktopPage.waitForSelector('#board');
    const modeChip = await desktopPage.textContent('[data-hud="mode-name"]');
    if (!modeChip || !modeChip.includes('Dos mundos')) {
      throw new Error(`Deep-link failed on /jugar/?modo=dos-mundos (hud=${modeChip})`);
    }
    await desktopPage.screenshot({ path: join(outDir, `${tagPrefix}-deeplink.png`) });
  }

  // Test click-to-load GameIsland on /modos/clasico/ when built
  if (existsSync(join(siteDist, 'modos/clasico/index.html'))) {
    await desktopPage.goto(`${baseUrl}/modos/clasico/`, { waitUntil: 'networkidle' });
    const preBoard = await desktopPage.locator('#board').count();
    if (preBoard !== 0) {
      throw new Error('Mode page loaded #board prematurely before clicking Jugar ahora.');
    }
    await desktopPage.screenshot({ path: join(outDir, `${tagPrefix}-mode-clasico.png`) });
    await desktopPage.click('[data-island-launch]');
    await desktopPage.waitForSelector('#board');
    await desktopPage.waitForTimeout(250);
    await desktopPage.screenshot({ path: join(outDir, `${tagPrefix}-mode-island-open.png`) });
  }
  await desktopCtx.close();

  // 2. Mobile drawer & home view
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobilePage = await mobileCtx.newPage();
  mobilePage.on('pageerror', (err) => consoleErrors.push(`[mobile] ${err.message}`));
  mobilePage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[mobile] ${msg.text()}`);
  });
  await mobilePage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await mobilePage.waitForSelector('#board');
  await mobilePage.screenshot({ path: join(outDir, `${tagPrefix}-mobile.png`) });
  await mobilePage.click('#nav-toggle');
  await mobilePage.waitForTimeout(260);
  const expanded = await mobilePage.getAttribute('#nav-toggle', 'aria-expanded');
  const overflowX = await mobilePage.evaluate(
    () =>
      globalThis.document.documentElement.scrollWidth >
      globalThis.document.documentElement.clientWidth,
  );
  if (consoleErrors.length > 0) {
    throw new Error(`Browser console/page errors detected: ${consoleErrors.join('; ')}`);
  }
  if (expanded !== 'true' || overflowX) {
    throw new Error(`Mobile drawer check failed: expanded=${expanded}, overflowX=${overflowX}`);
  }
  await mobileCtx.close();

  // 3. Lighthouse audit on home page (game) and extra pages via LIGHTHOUSE_PATHS if set
  const extraPaths = (process.env.LIGHTHOUSE_PATHS || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const results = {};
  results['/'] = await runAudit(`${baseUrl}/`, 'Home /', debugPort);
  for (const p of extraPaths) {
    results[p] = await runAudit(`${baseUrl}${p}`, p, debugPort);
  }

  writeFileSync(join(outDir, `${tagPrefix}-lighthouse.json`), JSON.stringify(results, null, 2));

  const sitemapIndex = join(siteDist, 'sitemap-index.xml');
  if (!existsSync(sitemapIndex)) {
    throw new Error('sitemap-index.xml not generated.');
  }
  console.log('Sitemap generated:', readFileSync(sitemapIndex, 'utf8').trim());
} finally {
  await browser.close();
  server.close();
}
