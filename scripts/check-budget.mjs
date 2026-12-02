import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST_DIR = 'dist';
const ASSETS_DIR = join(DIST_DIR, 'assets');

const BUDGETS = {
  cssGzipBytes: 8 * 1024,
  coreJsGzipBytes: 40 * 1024,
  lazyJsGzipBytes: 35 * 1024,
  totalGzipBytes: 100 * 1024,
};

function gzipSize(filePath) {
  return gzipSync(readFileSync(filePath), { level: 9 }).length;
}

const htmlPath = join(DIST_DIR, 'index.html');
const htmlGzip = gzipSize(htmlPath);

const assetFiles = readdirSync(ASSETS_DIR);
let cssGzip = 0;
let coreJsGzip = 0;
let maxLazyJsGzip = 0;

for (const file of assetFiles) {
  const fullPath = join(ASSETS_DIR, file);
  if (file.endsWith('.css')) {
    cssGzip += gzipSize(fullPath);
  } else if (file.startsWith('index-') && file.endsWith('.js')) {
    coreJsGzip += gzipSize(fullPath);
  } else if (file.endsWith('.js')) {
    maxLazyJsGzip = Math.max(maxLazyJsGzip, gzipSize(fullPath));
  }
}

const totalInitialGzip = htmlGzip + cssGzip + coreJsGzip;

console.log(
  `Payload (gzip): HTML=${htmlGzip} B, CSS=${cssGzip} B (limit ${BUDGETS.cssGzipBytes} B), CoreJS=${coreJsGzip} B (limit ${BUDGETS.coreJsGzipBytes} B), MaxLazyJS=${maxLazyJsGzip} B (limit ${BUDGETS.lazyJsGzipBytes} B), InitialTotal=${totalInitialGzip} B (limit ${BUDGETS.totalGzipBytes} B)`,
);

const failures = [];
if (cssGzip > BUDGETS.cssGzipBytes) {
  failures.push(`CSS gzip ${cssGzip} B exceeds ${BUDGETS.cssGzipBytes} B`);
}
if (coreJsGzip > BUDGETS.coreJsGzipBytes) {
  failures.push(`Core JS gzip ${coreJsGzip} B exceeds ${BUDGETS.coreJsGzipBytes} B`);
}
if (maxLazyJsGzip > BUDGETS.lazyJsGzipBytes) {
  failures.push(`Lazy JS gzip ${maxLazyJsGzip} B exceeds ${BUDGETS.lazyJsGzipBytes} B`);
}
if (totalInitialGzip > BUDGETS.totalGzipBytes) {
  failures.push(`Total initial gzip ${totalInitialGzip} B exceeds ${BUDGETS.totalGzipBytes} B`);
}

if (failures.length > 0) {
  console.error('Budget check failed:\n' + failures.join('\n'));
  process.exit(1);
}

console.log('All payload budgets passed.');
