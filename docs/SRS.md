# Snake Juego: Software Requirements Specification

Version 1.0 (draft) · 2 December 2026 · Prepared for development with Antigravity

## 1. Introduction

### 1.1 Purpose
This document specifies the requirements for Snake Juego, a free, browser-based Snake game for a Spanish-speaking audience in Spain. It is the source of truth for the build. Part B of this document (the design document) explains how to satisfy it. Requirements carry IDs (`FR` = functional, `NFR` = non-functional) so they can be traced in tasks and tests.

### 1.2 Scope
Snake Juego is a static web application. A visitor opens the link, sees the game ready, and plays after one click or tap on *Jugar*. The product is monetized by display ads, so the layout must reserve clean, non-intrusive ad space around a deliberately compact game board. The game must be light enough for slow connections and entry-level devices, and polished and well optimized enough to compete for search rankings against existing Snake sites.

Version 1 has no backend, no user accounts and no multiplayer.

### 1.3 Definitions
- **Tick**: one logic step; the snake moves one cell per tick.
- **Board**: the playfield grid.
- **HUD**: the score and controls bar above the board.
- **LCP / INP / CLS**: Core Web Vitals (largest contentful paint, interaction to next paint, cumulative layout shift).
- **CMP**: consent management platform for cookies and ads.
- **PWA**: progressive web app (installable and usable offline).

### 1.4 References
- UI inspiration only: `snake.es`. The supplied screenshots show a checkered green board, an apple counter, a sound toggle, and a game-over card with score, best score, a *Jugar* button and a settings gear. Snake Juego MUST use its own original artwork, characters and sounds, and must not copy assets from any other game.
- WCAG 2.2 AA, Core Web Vitals, GDPR and Spain’s LSSI-CE cookie rules, and the chosen ad network’s program policies.

### 1.5 Conventions
`MUST` means mandatory for v1, `SHOULD` means strongly recommended, `MAY` means optional.

## 2. Product Overview

### 2.1 Goals
1. **Zero friction**: open the link, press *Jugar*, play. No sign-up, no pop-ups, no loading screen before first play.
2. **Featherweight**: fast on 3G and on 2 GB RAM phones.
3. **Better feel than competitors**: smooth animation, responsive controls, charming animated characters and sound.
4. **Ad-friendly**: compact board, reserved ad slots, no layout shift, no ad ever over the game.
5. **Search-competitive**: speed, accessibility, structured data and genuinely useful Spanish content.

### 2.2 Users
Casual players in Spain, mostly on mobile (assume at least 65% of traffic) and the rest on desktop. Sessions are short (1 to 5 minutes) and often repeated. The site is a general-audience site and MUST NOT be designed or labelled as child-directed, because that changes ad and consent rules.

### 2.3 Operating environment
- **Browsers**: current and previous two major versions of Chrome, Edge, Firefox, Safari (including iOS 14+) and Samsung Internet.
- **Devices**: from entry-level Android (2 GB RAM, low-end CPU) to desktop.
- **Network**: usable on slow 3G; fully playable offline after the first visit.

### 2.4 Constraints and assumptions
- Static hosting behind a CDN; no server code in v1.
- The domain name is not final. Nothing in the code may hard-code it; use configuration.
- The ad network and CMP are chosen at launch. The design uses a provider-neutral slot abstraction.
- Ranking position cannot be guaranteed. The requirements maximize the factors within our control.

## 3. Functional Requirements

### 3.1 Start and flow
- **FR-01** The page MUST load straight into a ready state: board visible, snake in an idle animation, and one prominent *Jugar* button. No login, interstitial or modal before first play.
- **FR-02** The game MUST start within 100 ms of activating *Jugar* by click, tap, Enter or Space.
- **FR-03** On desktop, the first press of an arrow key or WASD MUST also start the game in that direction (if the direction is valid).
- **FR-04** After game over, Enter, Space, or a tap on *Jugar de nuevo* MUST restart immediately with no extra screens.
- **FR-05** The game MUST auto-pause when the tab loses focus or the page is hidden, and show a *Continuar* control.

### 3.2 Core gameplay
- **FR-10** The board is a square grid, 15 × 15 cells by default.
- **FR-11** The snake starts with length 3, heading right, near the left-center of the board. Exactly one food item exists at a time, at a random free cell.
- **FR-12** Eating food grows the snake by 1 cell and adds 1 point. A bonus fruit (golden) appears after every 7 normal foods, stays about 6 seconds with a visible shrinking timer, and gives 5 points.
- **FR-13** Movement is cell by cell, one cell per tick. The tick interval depends on difficulty (FR-17) and decreases slowly as the score rises, down to a floor.
- **FR-14** In *Con paredes* mode, hitting a wall or the snake’s own body ends the game. In *Sin paredes* mode the snake wraps around the edges and only self-collision ends the game.
- **FR-15** A 180° reversal into the snake’s own neck MUST be ignored. The game MUST buffer up to 2 queued direction changes so fast double turns are never lost.
- **FR-16** Filling the whole board wins the game and shows a distinct win screen.
- **FR-17** Difficulty levels: *Tranquilo* (180 ms per tick at start), *Normal* (140 ms), *Rápido* (100 ms). Speed improves by 4 ms every 5 foods down to a floor of 70 ms (*Tranquilo* floor: 100 ms).
- **FR-18** Pause is available via `P`, `Esc` or a HUD button.

### 3.3 Controls
- **FR-20** Keyboard: arrow keys and WASD.
- **FR-21** Touch: swipe on the board or the area around it, with a recognition threshold of about 24 px. Touch input MUST NOT scroll or zoom the page while playing.
- **FR-22** An optional on-screen D-pad MAY be switched on in settings.
- **FR-23** Gamepad support MAY be added later and is not required for v1.

### 3.4 Characters and animation
- **FR-30** The snake is an original mascot with smooth interpolated movement between ticks, blinking eyes that look toward the food, a tongue flick every few seconds while idle, a squash-and-stretch reaction on eating, and a short dizzy animation on game over.
- **FR-31** Food items MUST be distinguishable by shape and not by color alone (for example a round apple and a star-shaped golden fruit).
- **FR-32** Each theme has one or two small ambient characters (for example a bird, a butterfly or a frog) shown on the start and game-over cards with a looping animation. Ambient characters MUST NOT appear over the playfield during play.
- **FR-33** Eating triggers a tiny particle burst (at most 12 particles, at most 400 ms).
- **FR-34** All animation MUST respect reduced motion, both the system `prefers-reduced-motion` setting and an in-game toggle, by disabling non-essential effects.

### 3.5 Audio
- **FR-40** Sound effects: eat, bonus, game over, new record, UI click and a short ready cue. A subtle turn tick is optional.
- **FR-41** Audio MUST start only after the first user gesture (browser autoplay rules) and default to on at moderate volume.
- **FR-42** A visible mute button in the HUD toggles all sound, and the choice is persisted.
- **FR-43** Total audio payload MUST be at most 30 KB. Synthesized audio is preferred over audio files.
- **FR-44** Background music is out of scope for v1.

### 3.6 Screens and HUD
- **FR-50** The HUD shows the apple icon with the current score, the best score (trophy icon), a sound toggle and a pause button.
- **FR-51** The start card sits inside the board area (not a full-page modal) and shows the mascot, *Jugar* and a settings gear.
- **FR-52** The game-over card shows score, best score, a *¡Nuevo récord!* badge when applicable, *Jugar de nuevo*, settings, and *Compartir* (Web Share API with a copy-link fallback).
- **FR-53** Settings open as an inline sheet, not a new page, and contain: difficulty, wall mode, theme (3 themes), sound, reduced motion, on-screen D-pad, and low-data mode.

### 3.7 Persistence
- **FR-60** Best score per mode and difficulty, and all settings, are stored in `localStorage`.
- **FR-61** No accounts and no personal data are stored.
- **FR-62** If storage is unavailable or full, the game MUST continue working with in-memory values.

### 3.8 Localization
- **FR-70** The default and only v1 language is Spanish (`es-ES`), with `lang="es"` set on the page.
- **FR-71** All user-visible strings MUST live in a dictionary file, not in code, so `es-419` or English can be added without code changes.
- **FR-72** Numbers and dates are formatted with `Intl`.

### 3.9 Advertising
- **FR-80** The layout MUST reserve fixed-size ad slots. Desktop (1024 px and wider): a right rail with a 300×250 slot and a 300×600 slot, plus a 728×90 slot below the game. Tablet and mobile: a 320×100 or 300×250 slot directly below the game card and one more 300×250 within the content below.
- **FR-81** Ads MUST never overlap, cover or move the board, HUD or buttons. No sticky overlays, no pop-ups and no interstitials in v1.
- **FR-82** Slot containers have fixed dimensions so that ad loading causes zero layout shift.
- **FR-83** Ad scripts load only after consent (where legally required) and only after the game is interactive: on first interaction or after at least 2 seconds of idle time.
- **FR-84** Ads MUST NOT refresh during active play. Any refresh happens only while paused or on the game-over card, no more often than every 30 seconds, and only if the network’s policy allows it.
- **FR-85** If ads are blocked or fail, the layout stays intact and gameplay is unaffected.
- **FR-86** A consent banner (CMP) MUST appear for visitors in the EEA, with equal-weight accept and reject options and no pre-ticked choices.

### 3.10 SEO and content
- **FR-90** Below the game there is static Spanish content: how to play, tips, and an FAQ (about 400 to 700 words) under a single `H1`.
- **FR-91** The page has a unique title, meta description, canonical URL, hreflang (`es-ES`), and Open Graph and Twitter tags.
- **FR-92** Structured data (JSON-LD): `VideoGame` or `WebApplication`, plus `FAQPage`.
- **FR-93** `sitemap.xml` and `robots.txt` are provided.
- **FR-94** Legal pages: *Política de privacidad*, *Política de cookies*, *Aviso legal* (LSSI-CE) and *Contacto*.
- **FR-95** All SEO content MUST be present in the server-delivered HTML, not injected by JavaScript.

### 3.11 PWA and offline
- **FR-100** A web manifest and icons make the game installable.
- **FR-101** A service worker precaches the app shell so the game works offline after the first visit.
- **FR-102** The install prompt MUST NOT appear automatically in the first session.

### 3.12 Analytics
- **FR-110** Privacy-friendly analytics loads after consent where required.
- **FR-111** Events: `game_start`, `game_over` (score, mode, difficulty), `restart`, `mute_toggle`, `settings_change`, `share`. No personal data.
- **FR-112** Analytics failure MUST NOT affect the game.

## 4. Non-Functional Requirements

### 4.1 Performance
- **NFR-01** Initial transfer of HTML, CSS, JS and inline assets MUST be at most 100 KB compressed (brotli or gzip), excluding third-party ads and analytics.
- **NFR-02** Game JavaScript at most 40 KB compressed; CSS at most 8 KB.
- **NFR-03** No image files are needed for gameplay (vector and canvas drawing). Icons come from one inline SVG sprite of at most 6 KB. Use the system font stack; if a web font is unavoidable, a single subset of at most 15 KB with `font-display: swap`.
- **NFR-04** On mobile at Slow 4G throttling with ads lazy-loaded: LCP at most 1.5 s, INP at most 100 ms, CLS at most 0.05. Lighthouse mobile scores of at least 95 for Performance, Accessibility, Best Practices and SEO (Performance at least 90 with ads enabled).
- **NFR-05** Target 60 FPS, and at least 30 FPS on a 2 GB RAM Android Go device. An automatic low-power mode reduces effects if frames run slow.
- **NFR-06** Memory use stays under 60 MB with no growth over a 30-minute session.
- **NFR-07** Pause `requestAnimationFrame` and timers when the page is hidden or the game is paused. Cap device pixel ratio at 2.

### 4.2 Compatibility
- **NFR-10** The browsers and devices in section 2.3.
- **NFR-11** Responsive from 320 px wide to 4K, portrait and landscape, with no horizontal scrolling.

### 4.3 Accessibility and usability
- **NFR-20** WCAG 2.2 AA conformance.
- **NFR-21** Everything playable and operable by keyboard; visible focus states.
- **NFR-22** Text contrast at least 4.5:1; a colorblind-safe palette; touch targets at least 44 px.
- **NFR-23** Score milestones and game over are announced through an `aria-live` region; all buttons have accessible names in Spanish.

### 4.4 Reliability
- **NFR-30** Works offline after the first visit.
- **NFR-31** Failure of ads, analytics or consent scripts is isolated and never blocks gameplay.
- **NFR-32** No crash if `localStorage` is disabled.

### 4.5 Security and privacy
- **NFR-40** HTTPS only with HSTS.
- **NFR-41** A strict Content Security Policy that allows only the ad, consent and analytics domains.
- **NFR-42** No third-party scripts other than ads, consent and analytics; use Subresource Integrity where the vendor allows it.
- **NFR-43** Compliance with GDPR, LSSI-CE and the AEPD cookie guidance. No non-essential cookies before consent.

### 4.6 Maintainability and deployment
- **NFR-50** Game logic is separated from rendering, audio and UI, and is deterministic with a seedable random generator for tests.
- **NFR-51** Unit-test coverage of at least 80% for game logic.
- **NFR-52** A single command builds the project; linting and formatting are enforced.
- **NFR-60** Deployed as static files on a CDN. Hashed assets get long immutable caching; HTML gets short caching.

## 5. External Interface Requirements

### 5.1 User interface
A single page with: header (logo and nothing else), the game card (HUD and board), ad slots, SEO content, and a footer with legal links. Detailed layout is in the design document.

### 5.2 Software interfaces (browser APIs)
Canvas 2D, Web Audio, `localStorage`, Service Worker and Cache Storage, Page Visibility, Pointer and Touch events, Web Share (optional), Vibration (optional haptic feedback on mobile, off by default).

### 5.3 Third-party services
An ad network, a CMP and a privacy-friendly analytics tool, each loaded lazily and each replaceable without touching game code.

## 6. Data Requirements
- `sj.settings`: JSON with `version`, `difficulty`, `wallMode`, `theme`, `sound`, `reducedMotion`, `dpad`, `lowData`.
- `sj.best`: JSON with `version` and a map keyed by `mode:difficulty` to the best score.
- Nothing else is stored. Both keys are versioned so future changes can migrate safely.

## 7. Acceptance Criteria and Success Metrics

### Release gates
1. A new visitor reaches a running game in at most two actions (open, then *Jugar*).
2. All `MUST` requirements pass in manual and automated tests.
3. The performance and accessibility budgets in section 4 are met on a throttled mid-range Android profile and on a real entry-level device.
4. Ads load without any measurable layout shift and without covering the game.
5. The game works offline after the first visit.

### Post-launch metrics (targets to tune)
- Time to first play under 3 seconds on 4G.
- Average session at least 3 minutes with at least 3 games per session.
- Ad viewability of at least 60%.
- Core Web Vitals ‘good’ for at least 90% of real users.

## 8. Out of Scope for v1
User accounts, global leaderboards, multiplayer, additional languages, in-app purchases, and background music. These may be added later without changing the architecture.

## 9. Risks and Assumptions
- **Asset ownership**: the reference screenshots resemble a well-known Snake game. Use only original art and sounds to avoid copyright and trade-dress problems.
- **Ad approval**: networks often require real content and legal pages before approving a site, which is why the content and legal pages are in scope.
- **Ads versus speed**: third-party ad scripts are the biggest threat to performance, so they are strictly lazy-loaded and isolated.
- **Safari and iOS audio**: audio unlocks only after a user gesture and must be tested on real iPhones.
- **Competition**: matching the reference is not enough to rank above it; the plan relies on speed, accessibility, polish and useful content.

---

# Part B: Design Document

This part describes how to build what Part A specifies. Where a choice is a recommendation rather than a requirement, it is marked as such. The budgets in Part A always win.

## 1. Design Principles
- **Pay only for what you use**: no framework, no image files, no web fonts, no heavy libraries.
- **Draw everything in code**: vector drawing keeps the payload tiny and the art crisp on every screen.
- **Separate concerns**: game logic, rendering, audio and UI never import each other directly.
- **Ads and analytics are guests**: lazy, isolated and never allowed to block play.
- **Feel first**: input buffering, interpolation and instant restart matter more than extra features.

## 2. Technology Stack (recommended)
- **Language and build**: TypeScript compiled to ES modules with Vite or esbuild; minified, hashed filenames, brotli output.
- **Game rendering**: one Canvas 2D element. At 15 × 15 cells it has the lowest overhead and no start-up cost, unlike WebGL; DOM or SVG would cost more per frame on weak phones.
- **UI chrome**: plain HTML and CSS (HUD, cards, settings, ad slots) with CSS variables for themes. No UI framework.
- **Audio**: Web Audio API with synthesized sounds.
- **Testing**: Vitest for logic, Playwright for end-to-end, axe-core for accessibility, Lighthouse CI for budgets.
- **Hosting**: static hosting with a CDN (Cloudflare Pages, Netlify or Vercel), HTTP/2 or HTTP/3 and brotli.

## 3. Architecture

### 3.1 Project structure
```text
src/
  main.ts                bootstrap and wiring
  game/                  pure logic, no DOM
    state.ts  rules.ts  food.ts  input-queue.ts  rng.ts  loop.ts
  render/                canvas drawing
    canvas.ts  snake.ts  food.ts  effects.ts  themes.ts  characters.ts
  audio/synth.ts         Web Audio sounds
  ui/                    HUD, cards, settings, a11y live region
  platform/              storage, i18n, ads, consent, analytics, pwa
  i18n/es.json           all Spanish strings
public/
  index.html             includes the static SEO content
  manifest.webmanifest  sw.js  robots.txt  sitemap.xml
  como-jugar/ privacidad/ cookies/ aviso-legal/ contacto/
```

### 3.2 Data flow
Input (keyboard or swipe) goes to the input queue. The fixed-step loop consumes the queue and updates the game state once per tick. The renderer reads the state every animation frame and interpolates between ticks. Game events (eat, bonus, game over, record) are published once and consumed by audio, HUD and analytics.

## 4. Game Engine Design

### 4.1 State machine
`READY` → `PLAYING` ⇄ `PAUSED` → `GAME_OVER` or `WON` → `PLAYING` (restart goes straight to play, never back through `READY`).

### 4.2 State shape
- `cols`, `rows`, `mode` (walls or wrap), `difficulty`.
- `snake`: a head-first list of cells plus an occupancy array (`Uint8Array`, `cols × rows`) for O(1) collision checks.
- `dir`, `queue` (max 2), `food`, `bonus` (cell and remaining ms, or none).
- `score`, `foodsEaten`, `tickMs`, `status`.

### 4.3 Fixed timestep loop
Logic advances in fixed steps; drawing runs every frame and receives an interpolation value `alpha` between 0 and 1.
```text
onFrame(now):
  acc += min(now - last, 250)
  while acc >= tickMs: tick(); acc -= tickMs
  render(state, alpha = acc / tickMs)
```
The 250 ms cap prevents a catch-up burst after a stall. When paused or hidden, the loop stops completely.

### 4.4 Tick algorithm
1. Take the next direction from the queue if it is not the reverse of the current direction.
2. Compute the next head cell; wrap it in *Sin paredes* mode.
3. In *Con paredes* mode, leaving the board ends the game.
4. If the next cell is part of the body, end the game. The tail cell is free when the snake is not growing this tick.
5. Move the head. If it reaches the food, grow, add 1 point, spawn new food and update speed. If it reaches the bonus fruit, add 5 points.
6. If the snake fills the board, the status becomes `WON`.

### 4.5 Rules and formulas
- **Speed**: `tickMs = max(floor, base - 4 * floor(foodsEaten / 5))`.
- **Food spawn**: pick a random index among free cells (the board has only 225 cells, so a simple scan is cheap). Never spawn on the snake or the bonus.
- **Bonus fruit**: spawns after every 7th normal food and counts down in tick time, so pausing never burns its timer.
- **Input queue**: a new direction is accepted only if it differs from, and is not opposite to, the last queued direction. Maximum 2 entries.
- **Swipe**: use pointer events; compare movement against a 24 px threshold; use the dominant axis; call `preventDefault` on touch moves inside the play area only.
- **Determinism**: all randomness comes from a seedable generator (for example `mulberry32`) so tests can replay games.

## 5. Rendering Design

### 5.1 Canvas setup
- Logical size is `cols × cell size`, with a maximum cell size of 28 px (a 420 px board). On small screens the cell size is `floor(min(viewportWidth - 24, 420) / 15)`.
- The backing store is the CSS size times `min(devicePixelRatio, 2)`.
- The checkerboard is drawn once per theme and size into the canvas element’s CSS background or an offscreen canvas, then reused every frame.

### 5.2 Snake drawing
- The body is a single smoothed path through the cell centers, stroked with round caps and joins at about 0.78 of the cell width. One stroke gives a continuous body without per-segment seams.
- Smooth motion costs almost nothing: interpolate only the head and the tail between ticks; the cells in between stay fixed.
- A thinner, lighter second stroke makes a belly stripe. The last segment is drawn slightly narrower for a tapered tail.
- In wrap mode, a path crossing an edge is split and drawn on both sides.
- The head is a rounded shape with two eyes. Pupils point toward the food (clamped), eyes blink for about 120 ms every 3 to 5 seconds, and a forked tongue flicks for about 250 ms every 4 to 7 seconds and when the food is one cell away.
- On eating, the head scales to about 1.15 for 120 ms. A visible swallow bulge travelling along the body is a `SHOULD` if it fits the frame budget.
- On game over, the snake desaturates, small stars circle the head, and the game-over card slides in over about 200 ms.

### 5.3 Food and effects
- **Apple**: circle with a leaf and a highlight, gently bobbing between 95% and 105% scale.
- **Golden fruit**: star-shaped, with a shimmer and a shrinking ring timer.
- **Particles**: a fixed pool of 12 reused objects, so there are no allocations while playing.

### 5.4 Performance rules for drawing
No `shadowBlur`, no CSS or canvas filters, no gradients created per frame (create once and cache), no object allocation inside the loop. If the average frame time exceeds 22 ms over 60 frames, switch to low-power mode: drop particles, bobbing and ambient animation, and set the pixel ratio to 1.

## 6. Visual and UX Design

### 6.1 Layout
The board is deliberately compact (420 px on desktop, at most about 360 px on phones) so it stays above the fold and leaves room for ads.

Desktop (1024 px and wider):
```text
+------------------------------------------------+
| Logo                                            |
+-----------------------------+------------------+
| HUD: apple 3  trophy 8  sound  pause            | Ad 300x250       |
| Board 420x420 (start / game-over card inside)   | Ad 300x600       |
+-----------------------------+------------------+
| Ad 728x90                                       |
| Content: Como jugar, consejos, FAQ              |
| Footer: legal links                             |
```
Mobile (below 600 px): compact logo, HUD, board at full width minus 12 px margins, Ad 320×100, optional on-screen D-pad, Ad 300×250, content, footer. Keep at least 16 px (24 px on mobile) between any ad and the game or D-pad to avoid accidental clicks.

### 6.2 Themes (original palettes)
- **Pradera**: soft mint-green checkerboard, deep green frame, violet snake with a pale belly.
- **Noche**: deep navy checkerboard, lime snake, white fruit highlights.
- **Desierto**: warm sand checkerboard, teal snake, terracotta frame.

All graphics keep at least 3:1 contrast against the board, and text keeps 4.5:1. Themes are CSS variables and canvas palette objects, so a theme costs about 1 KB.

### 6.3 Components
- **Typography**: system font stack; bold 20 px tabular numerals for the score.
- **Jugar button**: 52 px tall, at least 200 px wide, high-contrast fill, 14 px corner radius, press feedback at 0.97 scale.
- **Motion**: 120 to 200 ms ease-out for cards and buttons; nothing flashes more than 3 times per second.
- **First-run hint**: a small *“Desliza o usa las flechas”* shown once, then faded.

### 6.4 How this beats the reference experience
- Start with a key press or a tap anywhere on the board, not only the button.
- Input buffering means quick double turns are never swallowed.
- Swipe works anywhere and never scrolls the page.
- Enter or Space restarts instantly; there are no extra screens.
- Auto-pause on tab switch; the mute choice and best scores persist.
- A smaller board, faster load and no layout jumps when ads arrive.
- Optional haptic feedback on supported phones (off by default).

### 6.5 Spanish UI strings (initial set)
Jugar · Jugar de nuevo · Pausa · Continuar · Compartir · ¡Nuevo récord! · Puntos · Récord · Ajustes · Dificultad (Tranquilo, Normal, Rápido) · Modo (Con paredes, Sin paredes) · Tema (Pradera, Noche, Desierto) · Sonido · Reducir movimiento · Botones en pantalla · Modo ahorro de datos · Publicidad.

## 7. Audio Design
One `AudioContext`, created on the first user gesture, with a master gain node. A small helper plays a tone with a frequency, waveform, duration, volume and optional pitch slide. At most 4 voices play at once. On iOS, unlock the context on the first touch. If Web Audio is unavailable, the game stays silent without errors.
- **Eat**: triangle wave, rising from about 520 to 780 Hz over 80 ms.
- **Bonus**: four quick notes (C6, E6, G6, C7), 40 ms each.
- **Game over**: sawtooth sliding from about 330 to 110 Hz over 450 ms through a low-pass filter.
- **New record**: five-note major arpeggio, 60 ms per note.
- **UI click**: 1 kHz sine, 20 ms.
- **Ready cue**: two short beeps (440 Hz, then 660 Hz).

If synthesized sounds do not feel polished enough, fall back to a tiny original audio sprite, still within the 30 KB limit.

## 8. Characters
- **Mascot snake**: working name “Serpi” (rename freely). It reacts with happy eyes when eating, surprised eyes when about to hit something (optional), and dizzy stars on game over.
- **Ambient characters** appear on the start and game-over cards only: a butterfly in *Pradera*, a blinking firefly or owl in *Noche*, and a friendly cactus with blinking eyes in *Desierto*. Each is built from a few canvas paths or inline SVG with a CSS animation, about 1 KB each, and disabled in low-power and reduced-motion modes.
- All characters must be original artwork.

## 9. Ads and Consent Integration
- **Abstraction**: `ads.ts` exposes `registerSlot(id, sizes)`, `load()` and `destroy()`, with an adapter per ad network, so the network can change without touching game code.
- **Slot markup**: each slot is a container with a fixed width and min-height, a small *“Publicidad”* label, and `aria-label="Publicidad"`. Above-the-fold slots keep their space even when empty; only slots far below the fold may collapse after a no-fill.
- **Loading order**: consent first (where required), then the first user interaction or a 2-second idle timeout, then ads. Below-the-fold slots load via `IntersectionObserver` with a 200 px margin.
- **Consent banner**: a compact fixed bottom sheet (no layout shift, at most about 25% of the screen height on phones) with equally prominent accept and reject buttons. Default state is denied for EEA visitors.
- **Breakpoints**: 1024 px and wider, 600 to 1023 px, below 600 px, each with its own slot set from FR-80.
- **Policy hygiene**: never encourage clicks, never place ads where a finger lands during play, and add `ads.txt` at launch.

## 10. Performance Plan

### 10.1 Payload budget (compressed)
- HTML with inline critical CSS: about 12 KB.
- Game JavaScript: 40 KB at most.
- Remaining CSS: 8 KB at most.
- SVG icon sprite: 6 KB at most.
- Audio: 0 KB (synthesized).
- **Total initial transfer**: under 100 KB.

### 10.2 Techniques
Inline critical CSS; load the game as a deferred module with no render-blocking resources; no preconnects to ad domains until after first interaction; `content-visibility: auto` for the SEO content below the fold; typed arrays and object pools in the loop; pre-rendered backgrounds; service-worker caching of the shell; immutable caching for hashed files.

### 10.3 Measurement
Lighthouse CI with a performance budget file on every build, WebPageTest on a low-end Android profile with 3G throttling, and at least one real entry-level phone for manual checks.

## 11. SEO Design
- **URLs**: `/` plus `/como-jugar/`, `/privacidad/`, `/cookies/`, `/aviso-legal/`, `/contacto/`. Extra landing pages (for example a no-walls mode page) can come later, each with unique content.
- **Title and H1**: the title stays under 60 characters (for example *“Juego de Snake Online Gratis”*) and the single `H1` matches the main search intent. The meta description stays under about 155 characters and invites a click.
- **Target phrases**: `juego snake`, `snake online`, `juego de la serpiente`, `juego de la culebrita`, `snake gratis`.
- **Content outline**: *Cómo jugar* (controls), *Consejos para conseguir más puntos*, *Modos y dificultades*, *Preguntas frecuentes* (5 to 6 real questions), *Sobre el juego*. Write it for people first; thin or duplicated text will not help ranking.
- **Structured data**: `VideoGame` (or `WebApplication`) with name, description, genre, language, free offer and platform, plus `FAQPage` matching the visible FAQ.
- **Technical**: server-delivered HTML, canonical URL, hreflang, sitemap, mobile-first layout, passing Core Web Vitals, and no intrusive interstitials (consistent with FR-81).
- **Off-page (outside the code)**: a press kit, listing in game directories, and a share button that makes players your best link source.

## 12. PWA and Caching
- **Manifest**: name, short name, `start_url` with a source parameter, `display: standalone`, theme color, and 192 and 512 px icons (including a maskable icon). The icons are fetched only at install time, not during play.
- **Service worker**: precache the HTML, hashed JS and CSS, the SVG sprite and the language file. Hashed assets use cache-first; the HTML uses stale-while-revalidate. A new version activates on the next visit. Ad, consent and analytics requests are never cached.

## 13. Accessibility Design
- Semantic landmarks: `header`, `main`, `aside` (ads), `footer`.
- The canvas has `role="img"` and a Spanish label, and a visually hidden `aria-live="polite"` region announces score milestones and game over.
- No autofocus on load (it can cause scrolling); focus moves to *Jugar de nuevo* after game over. The settings sheet traps focus and closes with `Esc`.
- Reduced motion, colorblind-safe palettes, shape-coded food, and no flashing above 3 per second.

## 14. Testing Strategy
- **Unit (Vitest)**: collisions, wrap mode, growth, no-reverse, input queue limits, food never spawning on the snake, bonus timing and pausing, speed curve, win condition, all with a seeded generator.
- **End-to-end (Playwright)**: first play in two actions, swipe on a mobile viewport, auto-pause on blur, offline reload, ads blocked, consent denied, and measured CLS during ad load.
- **Performance**: Lighthouse CI budgets, 3G throttling, and real-device checks.
- **Devices**: a recent iPhone, an older iPhone SE, a mid-range Android and a low-end Android Go phone.
- **Accessibility**: `axe-core`, keyboard-only play, and a pass with VoiceOver and TalkBack.

## 15. Implementation Plan for Antigravity

### 15.1 How to work
Give Antigravity both parts of this document. For each milestone, ask the agent to write a plan first (files, tests, risks), review it, then let it implement. Require every milestone to report bundle size and test results, and use the browser agent to verify the first-play flow with screenshots.

### 15.2 Milestones
- **M0 Setup**: Vite and TypeScript, linting, tests, CI, performance budgets, folder structure, `index.html` skeleton, CSP.
- **M1 Game core**: all logic modules with unit tests and no UI. Done when every rule in section 4 is covered and passing.
- **M2 Rendering**: canvas sizing, checkerboard, interpolated snake, food, idle animations. Done when motion is smooth at 60 FPS on a throttled profile.
- **M3 UI and flow**: HUD, start and game-over cards, settings, persistence, i18n, keyboard and swipe input, pause and auto-pause. Done when FR-01 to FR-05 and FR-50 to FR-62 pass.
- **M4 Audio and polish**: synthesized sounds, mute, particles, mascot reactions, ambient characters, three themes.
- **M5 Monetization and compliance**: ad slot layout and abstraction, CMP, analytics, legal pages. Done when ads cause zero layout shift and consent gating works.
- **M6 SEO and PWA**: content, meta tags, JSON-LD, sitemap, manifest, service worker.
- **M7 Hardening**: performance tuning to budget, accessibility audit, cross-device tests, launch checklist.

### 15.3 Starter prompt for the agent
You are building Snake Juego according to the attached SRS and design document. Start with milestones M0 and M1. Before writing code, list the files you will create and the tests you will write. Do not add any dependency beyond the stack in section 2 without asking me. Keep the total compressed initial payload under 100 KB. After each milestone, report bundle size, test results and any requirement you could not meet.

## 16. Appendices

### A. Constants
- Grid 15 × 15; maximum cell size 28 px.
- Base tick: *Tranquilo* 180 ms, *Normal* 140 ms, *Rápido* 100 ms. Floor: *Tranquilo* 100 ms, others 70 ms. Speed step: 4 ms per 5 foods.
- Bonus every 7 foods, lasts 6000 ms, worth 5 points.
- Swipe threshold 24 px; input queue maximum 2; particle pool 12.

### B. Storage example
```json
sj.settings = {"v":1,"difficulty":"normal","wallMode":"walls","theme":"pradera","sound":true,"reducedMotion":false,"dpad":false,"lowData":false}
sj.best = {"v":1,"scores":{"walls:normal":8}}
```

### C. Launch checklist
1. Domain, HTTPS and HSTS configured; domain value set in configuration only.
2. Legal pages live and linked in the footer.
3. CMP configured and tested for EEA and non-EEA visitors.
4. Ad network approved; `ads.txt` published.
5. Search Console and analytics set up; sitemap submitted.
6. Lighthouse budgets and Core Web Vitals pass; real-device test done.
7. Social preview image and icons added; share button tested.
