import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { SITE_CONFIG } from '../../packages/shared/src/site-config.ts';

const rootDir = dirname(fileURLToPath(import.meta.url));
const sharedSrcDir = resolve(rootDir, '../../packages/shared/src');

export default defineConfig({
  site: SITE_CONFIG.siteUrl,
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    mdx(),
    sitemap({
      filter: (page) =>
        !page.endsWith('/mi-progreso/') && !page.endsWith('/offline/') && !page.endsWith('/404/'),
    }),
  ],
  build: {
    inlineStylesheets: 'never',
  },
  vite: {
    resolve: {
      alias: [
        {
          find: '@snake-juego/shared/modes.json',
          replacement: resolve(sharedSrcDir, 'modes.json'),
        },
        {
          find: '@snake-juego/shared/modes',
          replacement: resolve(sharedSrcDir, 'modes.schema.ts'),
        },
        {
          find: '@snake-juego/shared/config',
          replacement: resolve(sharedSrcDir, 'site-config.ts'),
        },
        {
          find: '@snake-juego/shared/constants',
          replacement: resolve(sharedSrcDir, 'constants.ts'),
        },
        {
          find: '@snake-juego/shared/validate',
          replacement: resolve(sharedSrcDir, 'validate-modes.ts'),
        },
        { find: '@snake-juego/shared', replacement: resolve(sharedSrcDir, 'index.ts') },
      ],
    },
  },
});
