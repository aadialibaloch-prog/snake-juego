import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const astroBin = resolve(rootDir, 'node_modules/astro/astro.js');
const args = process.argv.slice(2);

const res = spawnSync(process.execPath, [astroBin, ...args], {
  stdio: 'inherit',
  env: {
    ...process.env,
    ASTRO_TELEMETRY_DISABLED: '1',
    CI: process.env.CI || 'true',
  },
});

process.exit(res.status ?? 1);
