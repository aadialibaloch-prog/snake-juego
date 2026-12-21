# Jugar Snake (`https://jugarsnake.com`)

Static TypeScript + HTML5 Canvas Snake game (`es-ES`) built as an npm workspaces monorepo (`packages/shared`, `packages/game`, `apps/site`) for static hosting on Hostinger `public_html/`.

See [docs/HOSTINGER_DEPLOYMENT.md](docs/HOSTINGER_DEPLOYMENT.md) for deployment, SEO routes, AdSense activation, and owner launch checklist, and [docs/SRS.md](docs/SRS.md) for historical engine specs.

## Commands

- `npm run dev` — start Astro dev server (`apps/site`)
- `npm run dev:game` — start standalone Vite game server (`packages/game`)
- `npm run build` — build `@snake-juego/game`, sync assets, build `@snake-juego/site`, and generate `dist/sw.js`
- `npm run typecheck` — TypeScript checks across all workspaces
- `npm run lint` — ESLint check across the repo
- `npm run format:check` — Prettier formatting check
- `npm run test` / `npm run test:coverage` — run unit tests and V8 coverage (`>= 80%` threshold on `src/game/`)
- `npm run check:modes` — validate all 22 modes in `packages/shared/src/modes.json`
- `npm run check:budget` — verify gzip payload limits (`CoreJS <= 40 KB`, `CSS <= 8 KB`, `Initial Total <= 100 KB`, content transfer budgets)
- `npm run check:site -- --strict` — HTML validation, canonical/hreflang/meta, JSON-LD, sitemap & internal links check
- `npm run check:accuracy` — editorial word counts, grounded parameter checks, and headless engine replay verification

## Public Environment Variables

Copy `.env.example` to `.env` if customizing public build settings (`PUBLIC_SITE_URL`, `PUBLIC_BRAND_NAME`, `PUBLIC_DOMAIN_NAME`, optional `PUBLIC_ADSENSE_CLIENT`, `PUBLIC_GA_MEASUREMENT_ID`, `PUBLIC_CMP_ID`, `PUBLIC_CONTACT_EMAIL`). Never place private credentials in client-side `PUBLIC_*` or `VITE_*` variables.
