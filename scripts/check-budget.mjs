import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { SITE_BUDGETS } from '../packages/shared/src/constants.ts';

function gzipBytes(bufOrStr) {
  return gzipSync(bufOrStr, { level: 9 }).byteLength;
}

function collectFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectFiles(full, out);
    else out.push(full);
  }
  return out;
}

function verifyGameBudget() {
  const distDir = resolve(process.cwd(), 'packages/game/dist');
  const htmlPath = join(distDir, 'index.html');
  if (!existsSync(htmlPath)) {
    throw new Error('packages/game/dist/index.html missing. Run npm run build:game first.');
  }
  const html = readFileSync(htmlPath, 'utf8');
  const assetsDir = join(distDir, 'assets');
  const files = existsSync(assetsDir) ? readdirSync(assetsDir) : [];

  const referencedCss = new Set();
  for (const m of html.matchAll(/href="\.?\/?assets\/([^"]+\.css)"/g)) referencedCss.add(m[1]);
  const referencedJs = new Set();
  for (const m of html.matchAll(/src="\.?\/?assets\/([^"]+\.js)"/g)) referencedJs.add(m[1]);

  let cssTotal = 0;
  let coreJsTotal = 0;
  let maxLazyJs = 0;
  const rows = [];

  for (const file of files) {
    const ext = extname(file);
    if (ext !== '.css' && ext !== '.js') continue;
    const raw = readFileSync(join(assetsDir, file));
    const gz = gzipBytes(raw);
    if (ext === '.css' && (referencedCss.size === 0 || referencedCss.has(file))) {
      cssTotal += gz;
      rows.push({ kind: 'game-CSS', file, gz });
    } else if (ext === '.js') {
      const isInitial = referencedJs.size === 0 || referencedJs.has(file);
      if (isInitial) {
        coreJsTotal += gz;
        rows.push({ kind: 'game-CoreJS', file, gz });
      } else {
        maxLazyJs = Math.max(maxLazyJs, gz);
        rows.push({ kind: 'game-LazyJS', file, gz });
      }
    }
  }

  for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    cssTotal += gzipBytes(m[1]);
  }
  const htmlBodyWithoutInlineCss = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  const htmlGz = gzipBytes(htmlBodyWithoutInlineCss);
  const initialTotal = htmlGz + cssTotal + coreJsTotal;

  console.log('\n[Game Bundle Report — packages/game/dist]');
  for (const r of rows) {
    console.log(`  ${r.kind.padEnd(11)} ${r.file.padEnd(34)} ${r.gz.toLocaleString()} B gz`);
  }
  console.log(
    `  Initial Total (HTML+CSS+CoreJS): ${initialTotal.toLocaleString()} B / ${SITE_BUDGETS.gameMaxInitialBytes.toLocaleString()} B`,
  );

  if (cssTotal > SITE_BUDGETS.gameMaxCssBytes) {
    throw new Error(`Game CSS budget exceeded: ${cssTotal} > ${SITE_BUDGETS.gameMaxCssBytes}`);
  }
  if (coreJsTotal > SITE_BUDGETS.gameMaxCoreJsBytes) {
    throw new Error(
      `Game CoreJS budget exceeded: ${coreJsTotal} > ${SITE_BUDGETS.gameMaxCoreJsBytes}`,
    );
  }
  if (maxLazyJs > SITE_BUDGETS.gameMaxLazyJsBytes) {
    throw new Error(
      `Game LazyJS budget exceeded: ${maxLazyJs} > ${SITE_BUDGETS.gameMaxLazyJsBytes}`,
    );
  }
  if (initialTotal > SITE_BUDGETS.gameMaxInitialBytes) {
    throw new Error(
      `Game InitialTotal budget exceeded: ${initialTotal} > ${SITE_BUDGETS.gameMaxInitialBytes}`,
    );
  }
}

function verifySiteBudget() {
  const siteDist = resolve(process.cwd(), 'apps/site/dist');
  const htmlFiles = collectFiles(siteDist).filter((f) => f.endsWith('.html'));
  if (htmlFiles.length === 0) {
    throw new Error('apps/site/dist has no HTML files. Run npm run build:site first.');
  }

  const GAME_PAGE_PATHS = new Set(['/index.html', '/jugar/index.html']);

  console.log('\n[Astro Site Page Budgets — apps/site/dist]');
  for (const htmlFile of htmlFiles) {
    const rel = htmlFile.slice(siteDist.length).replace(/\\/g, '/');
    const isGamePage = GAME_PAGE_PATHS.has(rel);
    const html = readFileSync(htmlFile, 'utf8');
    const htmlGz = gzipBytes(html);

    const seenAssets = new Set();
    let cssGz = 0;
    let jsGz = 0;
    let aboveFoldMediaGz = 0;
    let fontGz = 0;

    for (const match of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/gi)) {
      const href = match[1].split('?')[0];
      if (!href.startsWith('/') || seenAssets.has(href)) continue;
      seenAssets.add(href);
      const assetPath = join(siteDist, href);
      if (existsSync(assetPath)) cssGz += gzipBytes(readFileSync(assetPath));
    }

    for (const match of html.matchAll(/<script[^>]+src="([^"]+)"/gi)) {
      const src = match[1].split('?')[0];
      if (!src.startsWith('/') || seenAssets.has(src)) continue;
      seenAssets.add(src);
      const assetPath = join(siteDist, src);
      if (existsSync(assetPath)) jsGz += gzipBytes(readFileSync(assetPath));
    }

    for (const match of html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
      const fullTag = match[0];
      if (/application\/ld\+json/i.test(fullTag)) continue;
      jsGz += gzipBytes(match[1]);
    }

    for (const match of html.matchAll(/<link[^>]+rel="preload"[^>]+href="([^"]+)"/gi)) {
      const href = match[1].split('?')[0];
      const assetPath = join(siteDist, href);
      if (!href.startsWith('/') || !existsSync(assetPath)) continue;
      const bytes = readFileSync(assetPath);
      if (/\.(woff2?|ttf|otf)$/i.test(href)) {
        if (bytes.byteLength > SITE_BUDGETS.contentMaxFontBytes) {
          throw new Error(`Font ${href} exceeds 15 KB (${bytes.byteLength} B).`);
        }
        fontGz += bytes.byteLength;
      } else {
        if (
          /\.(avif|webp|png|jpe?g)$/i.test(href) &&
          bytes.byteLength > SITE_BUDGETS.contentMaxHeroImageBytes
        ) {
          throw new Error(`Hero image ${href} exceeds 40 KB (${bytes.byteLength} B).`);
        }
        aboveFoldMediaGz += bytes.byteLength;
      }
    }

    const transferBytes = htmlGz + cssGz + jsGz + aboveFoldMediaGz + fontGz;
    const budgetType = isGamePage ? 'game   ' : 'content';
    console.log(
      `  [${budgetType}] ${rel.padEnd(26)} total=${transferBytes.toLocaleString()} B gz (html=${htmlGz} css=${cssGz} js=${jsGz} media=${aboveFoldMediaGz})`,
    );

    if (isGamePage) {
      if (transferBytes > SITE_BUDGETS.gameMaxInitialBytes) {
        throw new Error(
          `${rel}: Game page initial budget exceeded (${transferBytes} B > ${SITE_BUDGETS.gameMaxInitialBytes} B).`,
        );
      }
    } else {
      if (jsGz > SITE_BUDGETS.contentMaxJsBytes) {
        throw new Error(
          `${rel}: JS budget exceeded (${jsGz} B > ${SITE_BUDGETS.contentMaxJsBytes} B).`,
        );
      }
      if (transferBytes > SITE_BUDGETS.contentMaxTransferBytes) {
        throw new Error(
          `${rel}: Total transfer budget exceeded (${transferBytes} B > ${SITE_BUDGETS.contentMaxTransferBytes} B).`,
        );
      }
    }
  }
}

verifyGameBudget();
verifySiteBudget();
console.log('\nPASS: All game and Astro site budgets satisfied.');
