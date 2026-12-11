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
      const isImmutable = reqPath.startsWith('/_astro/') || reqPath.startsWith('/assets/');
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

const executablePath = findBrowser();
if (!executablePath) {
  throw new Error('Chrome/Edge executable not found on system.');
}

const { server, port } = await startStaticServer();
const targetUrl = `http://127.0.0.1:${port}/`;
const debugPort = 9333;

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: [`--remote-debugging-port=${debugPort}`, '--no-first-run', '--disable-gpu'],
});

try {
  // 1. Capture responsive S1 screenshots (Desktop, Mobile, Mobile Drawer Open)
  const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const desktopPage = await desktopCtx.newPage();
  const consoleErrors = [];
  desktopPage.on('pageerror', (err) => consoleErrors.push(err.message));
  desktopPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  await desktopPage.goto(targetUrl, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: join(outDir, 's1-desktop.png'), fullPage: true });
  await desktopCtx.close();

  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobilePage = await mobileCtx.newPage();
  await mobilePage.goto(targetUrl, { waitUntil: 'networkidle' });
  await mobilePage.screenshot({ path: join(outDir, 's1-mobile-closed.png'), fullPage: true });
  await mobilePage.click('#nav-toggle');
  await mobilePage.waitForTimeout(260);
  await mobilePage.screenshot({ path: join(outDir, 's1-mobile-open.png'), fullPage: true });
  const expanded = await mobilePage.getAttribute('#nav-toggle', 'aria-expanded');
  const overflowX = await mobilePage.evaluate(
    () =>
      globalThis.document.documentElement.scrollWidth >
      globalThis.document.documentElement.clientWidth,
  );
  if (expanded !== 'true' || overflowX) {
    throw new Error(`Mobile drawer check failed: expanded=${expanded}, overflowX=${overflowX}`);
  }
  await mobileCtx.close();

  if (consoleErrors.length > 0) {
    throw new Error(`Browser console/page errors detected: ${consoleErrors.join('; ')}`);
  }

  // 2. Run Lighthouse mobile emulation audit across all 4 categories
  const runnerResult = await lighthouse(targetUrl, {
    port: debugPort,
    output: 'json',
    logLevel: 'error',
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
  });

  if (!runnerResult || !runnerResult.lhr) {
    throw new Error('Lighthouse failed to return LHR result.');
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

  writeFileSync(
    join(outDir, 's1-lighthouse.json'),
    JSON.stringify({ scores, lcp, cls, tbt, transfer }, null, 2),
  );

  console.log('\n[Lighthouse Mobile Lab Results]');
  console.log(`  Performance:    ${scores.performance}`);
  console.log(`  Accessibility:  ${scores.accessibility}`);
  console.log(`  Best Practices: ${scores.bestPractices}`);
  console.log(`  SEO:            ${scores.seo}`);
  console.log(`  LCP=${lcp} | CLS=${cls} | TBT=${tbt} | Transfer=${Math.round(transfer)} B`);

  const failingAudits = [];
  for (const [key, val] of Object.entries(scores)) {
    if (val < SITE_BUDGETS.minLighthouseScore) {
      failingAudits.push(`${key}=${val} (< ${SITE_BUDGETS.minLighthouseScore})`);
    }
  }
  if (failingAudits.length > 0) {
    for (const cat of Object.values(categories)) {
      for (const ref of cat.auditRefs) {
        const audit = audits[ref.id];
        if (audit && audit.score !== null && audit.score < 1 && ref.weight > 0) {
          console.error(`  Audit < 100 [${cat.id}:${ref.id}] score=${audit.score}: ${audit.title}`);
        }
      }
    }
    throw new Error(`Lighthouse score threshold missed: ${failingAudits.join(', ')}`);
  }

  // Verify sitemap exists too
  const sitemapIndex = join(siteDist, 'sitemap-index.xml');
  if (!existsSync(sitemapIndex)) {
    throw new Error('sitemap-index.xml not generated.');
  }
  console.log('Sitemap generated:', readFileSync(sitemapIndex, 'utf8').trim());
} finally {
  await browser.close();
  server.close();
}
