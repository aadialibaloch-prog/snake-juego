import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const gameDist = resolve(process.cwd(), 'packages/game/dist');
const manifestPath = resolve(gameDist, '.vite/manifest.json');
const siteGamePublic = resolve(process.cwd(), 'apps/site/public/game');

if (!existsSync(manifestPath)) {
  throw new Error('packages/game/dist/.vite/manifest.json missing. Run npm run build:game first.');
}

const rawManifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const entry = rawManifest['index.html'] || Object.values(rawManifest).find((v) => v && v.isEntry);
if (!entry || !entry.file) {
  throw new Error('Unable to locate main game JS entry inside Vite manifest.');
}

rmSync(siteGamePublic, { recursive: true, force: true });
mkdirSync(resolve(siteGamePublic, 'assets'), { recursive: true });
cpSync(resolve(gameDist, 'assets'), resolve(siteGamePublic, 'assets'), { recursive: true });

const outManifest = {
  js: `/game/${entry.file}`,
  css: Array.isArray(entry.css) && entry.css[0] ? `/game/${entry.css[0]}` : '',
  lazyChunks: Object.values(rawManifest)
    .filter((v) => v && !v.isEntry && v.file)
    .map((v) => `/game/${v.file}`),
};
writeFileSync(resolve(siteGamePublic, 'manifest.json'), JSON.stringify(outManifest, null, 2));
console.log(`Synced game assets to apps/site/public/game (${outManifest.js}).`);
