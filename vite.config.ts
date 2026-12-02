import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const siteUrl = (env['VITE_SITE_URL'] ?? '').replace(/\/+$/, '');
  const brandName = env['VITE_BRAND_NAME'] || 'Snake Juego';

  return {
    plugins: [
      {
        name: 'inject-site-config',
        transformIndexHtml(html) {
          return html
            .replaceAll('%VITE_SITE_URL%', siteUrl)
            .replaceAll('%VITE_BRAND_NAME%', brandName);
        },
      },
    ],
    build: {
      target: 'es2022',
      minify: 'esbuild',
      sourcemap: false,
      reportCompressedSize: true,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
    test: {
      environment: 'node',
      include: ['tests/**/*.test.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/game/**/*.ts'],
        thresholds: {
          lines: 80,
          functions: 80,
          branches: 80,
          statements: 80,
        },
      },
    },
  };
});
