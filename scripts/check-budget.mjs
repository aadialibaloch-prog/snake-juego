import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST_DIR = 'dist';
const ASSETS_DIR = join(DIST_DIR, 'assets');

const BUDGETS = {
  cssGzipBytes: 8 * 1024,
  jsGzipBytes: 40 * 1024,
  totalGzipBytes: 100 * 1024,
};

function gzipSize(filePath) {
  return gzipSync(readFileSync(filePath), { level: 9 }).length;
}

const htmlPath = join(DIST_DIR, 'index.html');
const htmlGzip = gzipSize(htmlPath);

const assetFiles = readdirSync(ASSETS_DIR);
let cssGzip = 0;
let jsGzip = 0;

for (const file of assetFiles) {
  const fullPath = join(ASSETS_DIR, file);
  if (file.endsWith('.css')) {
    cssGzip += gzipSize(fullPath);
  } else if (file.endsWith('.js')) {
    jsGzip += gzipSize(fullPath);
  }
}

const totalGzip = htmlGzip + cssGzip + jsGzip;

console.log(
  `Payload (gzip): HTML=${htmlGzip} B, CSS=${cssGzip} B (limit ${BUDGETS.cssGzipBytes} B), JS=${jsGzip} B (limit ${BUDGETS.jsGzipBytes} B), Total=${totalGzip} B (limit ${BUDGETS.totalGzipBytes} B)`,
);

const failures = [];
if (cssGzip > BUDGETS.cssGzipBytes) {
  failures.push(`CSS gzip ${cssGzip} B exceeds ${BUDGETS.cssGzipBytes} B`);
}
if (jsGzip > BUDGETS.jsGzipBytes) {
  failures.push(`JS gzip ${jsGzip} B exceeds ${BUDGETS.jsGzipBytes} B`);
}
if (totalGzip > BUDGETS.totalGzipBytes) {
  failures.push(`Total gzip ${totalGzip} B exceeds ${BUDGETS.totalGzipBytes} B`);
}

if (failures.length > 0) {
  console.error('Budget check failed:\n' + failures.join('\n'));
  process.exit(1);
}

console.log('All payload budgets passed.');
