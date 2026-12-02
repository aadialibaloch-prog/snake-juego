# Snake Juego

A featherweight, accessible, static browser-based Snake game for Spanish-speaking audiences (`es-ES`).

See [docs/SRS.md](docs/SRS.md) for the full Software Requirements Specification and Design Document.

## Commands

- `npm run dev` — start local Vite dev server
- `npm run build` — build static production bundle into `dist/`
- `npm run check:budget` — verify gzip payload budgets (HTML+CSS+JS ≤ 100 KB, JS ≤ 40 KB, CSS ≤ 8 KB)
- `npm run test` / `npm run test:coverage` — run unit tests and verify ≥ 80% coverage on `src/game/`
- `npm run lint` / `npm run format:check` / `npm run typecheck` — static checks

## Deployment & Launch Checklist

Set `VITE_SITE_URL=https://your-domain.example` at build time so canonical, `hreflang`, and Open Graph URLs resolve to your production domain.

1. Configure domain, HTTPS, HSTS, and static headers (`public/_headers` is included for Cloudflare Pages / Netlify).
2. Verify legal pages (`/privacidad/`, `/cookies/`, `/aviso-legal/`, `/contacto/`) are live and linked in the footer.
3. Connect your CMP and ad network adapter in `src/platform/consent.ts` and `src/platform/ads.ts`, and publish `ads.txt`.
4. Submit `/sitemap.xml` in Search Console and verify Lighthouse CI / Core Web Vitals on a real entry-level Android device.
