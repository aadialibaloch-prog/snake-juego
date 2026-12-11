import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface GameBundleManifest {
  readonly js: string;
  readonly css: string;
  readonly lazyChunks: readonly string[];
}

export function getGameManifest(): GameBundleManifest {
  const pathsToCheck = [
    resolve(process.cwd(), 'public/game/manifest.json'),
    resolve(process.cwd(), 'apps/site/public/game/manifest.json'),
  ];
  for (const p of pathsToCheck) {
    if (existsSync(p)) {
      return JSON.parse(readFileSync(p, 'utf8')) as GameBundleManifest;
    }
  }
  throw new Error(
    'Game manifest not found. Run npm run build:game before building @snake-juego/site.',
  );
}
