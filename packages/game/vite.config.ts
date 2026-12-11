import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = dirname(fileURLToPath(import.meta.url));
const sharedSrcDir = resolve(rootDir, '../shared/src');

function injectSiteConfig() {
  return {
    name: 'inject-site-config',
    transformIndexHtml: {
      order: 'pre' as const,
      handler(html: string) {
        const siteUrl = process.env['VITE_SITE_URL'] || 'https://dominio-pendiente.example';
        const brandName = process.env['VITE_BRAND_NAME'] || '[MARCA]';
        return html.replace(/%VITE_SITE_URL%/g, siteUrl).replace(/%VITE_BRAND_NAME%/g, brandName);
      },
    },
  };
}

/**
 * Keep only runtime gameplay metadata from shared/modes.json inside the game bundle
 * so editorial SEO/FAQ copy does not consume the game CoreJS budget.
 */
function trimModesMetadataPlugin() {
  return {
    name: 'trim-modes-metadata',
    load(id: string) {
      const cleanId = id.split('?')[0] ?? id;
      if (!cleanId.replace(/\\/g, '/').endsWith('/shared/src/modes.json')) {
        return null;
      }
      const parsed = JSON.parse(readFileSync(cleanId, 'utf8')) as Array<Record<string, unknown>>;
      const slim = parsed.map((m) => ({
        id: m['id'],
        slug: m['slug'],
        name: m['name'],
        costumeName: m['costumeName'],
        tagline: m['tagline'],
        badgeColor: m['badgeColor'],
        defaultEnv: m['defaultEnv'],
        wallMode: m['wallMode'],
      }));
      return JSON.stringify(slim);
    },
  };
}

export default defineConfig({
  plugins: [injectSiteConfig(), trimModesMetadataPlugin()],
  resolve: {
    alias: [
      { find: '@snake-juego/shared/modes.json', replacement: resolve(sharedSrcDir, 'modes.json') },
      { find: '@snake-juego/shared/modes', replacement: resolve(sharedSrcDir, 'modes.schema.ts') },
      { find: '@snake-juego/shared/config', replacement: resolve(sharedSrcDir, 'site-config.ts') },
      { find: '@snake-juego/shared/constants', replacement: resolve(sharedSrcDir, 'constants.ts') },
      {
        find: '@snake-juego/shared/validate',
        replacement: resolve(sharedSrcDir, 'validate-modes.ts'),
      },
      { find: '@snake-juego/shared', replacement: resolve(sharedSrcDir, 'index.ts') },
    ],
  },
  build: {
    manifest: true,
    target: 'es2022',
    minify: 'esbuild',
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 4096,
    rollupOptions: {
      preserveEntrySignatures: 'exports-only',
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/game/**/*.ts'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
  },
});
