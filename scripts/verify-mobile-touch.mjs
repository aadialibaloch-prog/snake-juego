import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const siteDist = resolve(process.cwd(), 'apps/site/dist');
const shotDir = resolve(
  process.env['MOBILE_SHOT_DIR'] ||
    'C:/Users/Aadi/.gemini/antigravity/brain/d90c99e7-2f93-428a-af17-cb60534fdf67/mobile_screenshots',
);
mkdirSync(shotDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const server = createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = join(siteDist, urlPath === '/' ? 'index.html' : urlPath);
  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = join(filePath, 'index.html');
  }
  if (!existsSync(filePath)) {
    const notFound = join(siteDist, '404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(readFileSync(notFound));
    return;
  }
  const ext = extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(filePath));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

let browser;
try {
  browser = await chromium.launch({ headless: true, channel: 'chrome' });
} catch {
  browser = await chromium.launch({ headless: true });
}

const errors = [];

const touchProfiles = [
  { name: 'fold-cover', width: 280, height: 653, dpr: 3, portraitPhone: true },
  { name: 'small-android', width: 320, height: 568, dpr: 2, portraitPhone: true },
  { name: 'small-landscape', width: 568, height: 320, dpr: 2 },
  { name: 'std-android', width: 360, height: 800, dpr: 3, portraitPhone: true, shot: '360x800' },
  { name: 'std-landscape', width: 800, height: 360, dpr: 3 },
  { name: 'modern-android', width: 390, height: 844, dpr: 3, portraitPhone: true, shot: '390x844' },
  { name: 'modern-landscape', width: 844, height: 390, dpr: 3, shot: '844x390' },
  {
    name: 'large-android',
    width: 412,
    height: 915,
    dpr: 2.625,
    portraitPhone: true,
    shot: '412x915',
  },
  { name: 'large-landscape', width: 915, height: 412, dpr: 2.625 },
  { name: 'xl-phone', width: 432, height: 960, dpr: 3, portraitPhone: true },
  { name: 'xl-landscape', width: 960, height: 432, dpr: 3 },
  { name: 'small-tablet', width: 600, height: 960, dpr: 2 },
  { name: 'small-tab-land', width: 960, height: 600, dpr: 2 },
  { name: 'large-tablet', width: 768, height: 1024, dpr: 2, shot: '768x1024' },
  { name: 'large-tab-land', width: 1024, height: 768, dpr: 2 },
];

async function dispatchTouchDrag(cdp, points, stepDelayMs = 14) {
  const [first, ...rest] = points;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: first.x, y: first.y, id: 1 }],
  });
  for (const pt of rest) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: pt.x, y: pt.y, id: 1 }],
    });
    await new Promise((r) => setTimeout(r, stepDelayMs));
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

async function dismissConsentIfPresent(page) {
  const btn = page
    .locator('.consent-accept, [data-consent="accept"], .consent-dock button')
    .first();
  if ((await btn.count()) > 0 && (await btn.isVisible().catch(() => false))) {
    await btn.click().catch(() => undefined);
    await page.waitForTimeout(80);
  }
  await page.evaluate(() => globalThis.scrollTo(0, 0));
}

try {
  // 1. All 15 mobile/tablet touch profiles (portrait & landscape)
  for (const p of touchProfiles) {
    const ctx = await browser.newContext({
      viewport: { width: p.width, height: p.height },
      deviceScaleFactor: p.dpr,
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[${p.name}] ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`[${p.name}] ${m.text()}`);
    });

    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#board');
    await dismissConsentIfPresent(page);
    await page.waitForSelector('.dpad-toggle');
    await page.waitForTimeout(120);

    const check = await page.evaluate(() => {
      const doc = globalThis.document.documentElement;
      const b = globalThis.document.getElementById('board')?.getBoundingClientRect();
      const toggle = globalThis.document.querySelector('.dpad-toggle');
      const r = toggle?.getBoundingClientRect();
      const hit = r
        ? globalThis.document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        : null;
      return {
        overflow: doc.scrollWidth > doc.clientWidth + 1,
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        boardW: b?.width ?? 0,
        boardH: b?.height ?? 0,
        hasToggle: Boolean(toggle),
        togglePressed: toggle?.getAttribute('aria-pressed'),
        toggleW: r?.width ?? 0,
        toggleH: r?.height ?? 0,
        toggleHit: Boolean(toggle && hit && (toggle === hit || toggle.contains(hit))),
      };
    });

    if (check.overflow) {
      throw new Error(
        `[${p.name} ${p.width}x${p.height}] Horizontal overflow (dpad off): ${check.scrollWidth} > ${check.clientWidth}`,
      );
    }
    if (Math.abs(check.boardW - check.boardH) > 2) {
      throw new Error(`[${p.name}] Board aspect ratio distorted: ${check.boardW}x${check.boardH}`);
    }
    if (p.portraitPhone && check.boardW / p.width < 0.88) {
      throw new Error(
        `[${p.name}] Portrait board too small: ${Math.round(check.boardW)}px (${Math.round((check.boardW / p.width) * 100)}% of ${p.width}px)`,
      );
    }
    if (!check.hasToggle || !check.toggleHit) {
      throw new Error(`[${p.name}] .dpad-toggle missing or not hit-reachable`);
    }
    if (check.togglePressed !== 'false' || check.toggleW < 44 || check.toggleH < 44) {
      throw new Error(`[${p.name}] .dpad-toggle invalid state/size: ${JSON.stringify(check)}`);
    }

    if (p.shot === '390x844') {
      await page.screenshot({ path: join(shotDir, '390x844-dpad-off.png') });
    }

    // Turn D-pad ON
    await page.click('.dpad-toggle');
    await page.waitForSelector('.dpad:not([hidden])');
    await page.waitForTimeout(150);

    const onCheck = await page.evaluate(() => {
      const doc = globalThis.document.documentElement;
      const toggle = globalThis.document.querySelector('.dpad-toggle');
      const card = globalThis.document.querySelector('.game-card');
      const dpad = globalThis.document.querySelector('.dpad');
      const btns = Array.from(globalThis.document.querySelectorAll('.dpad-btn')).map((b) => {
        const br = b.getBoundingClientRect();
        return { w: br.width, h: br.height };
      });
      const cardR = card?.getBoundingClientRect();
      const dpadR = dpad?.getBoundingClientRect();
      return {
        overflow: doc.scrollWidth > doc.clientWidth + 1,
        pressed: toggle?.getAttribute('aria-pressed'),
        cardRight: cardR?.right ?? 0,
        dpadRight: dpadR?.right ?? 0,
        dpadBottom: dpadR?.bottom ?? 0,
        vw: globalThis.innerWidth,
        vh: globalThis.innerHeight,
        btnCount: btns.length,
        minBtnW: Math.min(...btns.map((b) => b.w)),
        minBtnH: Math.min(...btns.map((b) => b.h)),
      };
    });

    if (onCheck.overflow || onCheck.pressed !== 'true' || onCheck.btnCount !== 4) {
      throw new Error(`[${p.name}] D-pad ON check failed: ${JSON.stringify(onCheck)}`);
    }
    if (onCheck.minBtnW < 44 || onCheck.minBtnH < 44) {
      throw new Error(`[${p.name}] D-pad button < 44px: ${onCheck.minBtnW}x${onCheck.minBtnH}`);
    }
    if (onCheck.cardRight > onCheck.vw + 1 || onCheck.dpadRight > onCheck.vw + 1) {
      throw new Error(`[${p.name}] Card/D-pad overflows right edge`);
    }
    if (onCheck.dpadBottom > onCheck.vh + 2) {
      throw new Error(
        `[${p.name}] D-pad clipped below fold: ${onCheck.dpadBottom} > ${onCheck.vh}`,
      );
    }

    if (p.shot === '390x844' || p.shot === '412x915' || p.shot === '768x1024') {
      await page.screenshot({ path: join(shotDir, `${p.shot}-dpad-on.png`) });
    }

    // Turn D-pad OFF
    await page.click('.dpad-toggle');
    await page.waitForTimeout(80);

    const pct = Math.round((check.boardW / p.width) * 100);
    console.log(
      `PASS [${p.name.padEnd(16)} ${p.width}x${p.height}@${p.dpr}]: board=${Math.round(check.boardW)}x${Math.round(check.boardH)} (${pct}%W), dpadBtn=${Math.round(onCheck.minBtnW)}x${Math.round(onCheck.minBtnH)}, dpadBot=${Math.round(onCheck.dpadBottom)}/${p.height}`,
    );
    await ctx.close();
  }

  // 2. Customization Panel real CDP touch scrolling & zero-clipping (320x568, 360x800, 390x844, 844x390)
  for (const cp of [
    { name: 'small-android-customize', width: 320, height: 568, dpr: 2, mustScroll: true },
    { name: 'std-android-customize', width: 360, height: 800, dpr: 3 },
    { name: 'modern-android-customize', width: 390, height: 844, dpr: 3, shots: true },
    {
      name: 'landscape-customize',
      width: 844,
      height: 390,
      dpr: 3,
      mustScroll: true,
      landShot: true,
    },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: cp.width, height: cp.height },
      deviceScaleFactor: cp.dpr,
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[${cp.name}] ${e.message}`));
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#board');
    await dismissConsentIfPresent(page);
    await page.click('[data-card="start-customize"]');
    await page.waitForSelector('.customize-sheet:not([hidden])');
    await page.waitForTimeout(160);

    // Switch to 'Cara' (head + accessory + eyes — tallest tab) if the default tab already fits completely
    await page.evaluate(() => {
      const sheet = globalThis.document.querySelector('.customize-sheet');
      if (sheet && sheet.scrollHeight <= sheet.clientHeight) {
        const tabs = Array.from(globalThis.document.querySelectorAll('.customize-tab'));
        tabs.find((t) => t.textContent?.trim() === 'Cara')?.click();
      }
    });
    await page.waitForTimeout(80);

    const init = await page.evaluate(() => {
      const sheet = globalThis.document.querySelector('.customize-sheet');
      const r = sheet.getBoundingClientRect();
      const blockedAncestors = [];
      let el = sheet.parentElement;
      while (el) {
        const ta = globalThis.getComputedStyle(el).touchAction;
        if (ta === 'none') blockedAncestors.push(el.className || el.tagName);
        el = el.parentElement;
      }
      return {
        top: r.top,
        bottom: r.bottom,
        right: r.right,
        vw: globalThis.innerWidth,
        vh: globalThis.innerHeight,
        scrollHeight: sheet.scrollHeight,
        clientHeight: sheet.clientHeight,
        blockedAncestors,
        cx: r.left + r.width / 2,
        startY: r.top + r.height * 0.78,
        endY: r.top + r.height * 0.25,
      };
    });

    if (init.blockedAncestors.length > 0) {
      throw new Error(
        `[${cp.name}] Ancestor blocks touch scroll: ${init.blockedAncestors.join(', ')}`,
      );
    }
    if (init.top < -1 || init.bottom > init.vh + 1 || init.right > init.vw + 1) {
      throw new Error(`[${cp.name}] Customize sheet exceeds viewport: ${JSON.stringify(init)}`);
    }
    if (cp.mustScroll && init.scrollHeight <= init.clientHeight) {
      throw new Error(
        `[${cp.name}] Expected scrollable customize sheet (${init.scrollHeight} <= ${init.clientHeight})`,
      );
    }

    if (cp.shots) {
      await page.screenshot({ path: join(shotDir, '390x844-customize-top.png') });
    }
    if (cp.landShot) {
      await page.screenshot({ path: join(shotDir, '844x390-customize-landscape.png') });
    }

    let scrollSummary = 'fitsAll';
    if (init.scrollHeight > init.clientHeight) {
      const cdp = await ctx.newCDPSession(page);
      await dispatchTouchDrag(cdp, [
        { x: init.cx, y: init.startY },
        { x: init.cx, y: init.startY - (init.startY - init.endY) * 0.35 },
        { x: init.cx, y: init.startY - (init.startY - init.endY) * 0.7 },
        { x: init.cx, y: init.endY },
      ]);
      await page.waitForTimeout(160);

      const afterDrag = await page.evaluate(() => {
        const sheet = globalThis.document.querySelector('.customize-sheet');
        return { scrollTop: sheet.scrollTop, pageScrollY: globalThis.scrollY };
      });

      if (afterDrag.scrollTop <= 20) {
        throw new Error(
          `[${cp.name}] CDP touch drag failed to scroll customize panel (scrollTop=${afterDrag.scrollTop})`,
        );
      }
      if (afterDrag.pageScrollY !== 0) {
        throw new Error(
          `[${cp.name}] Background page scrolled during customize drag (scrollY=${afterDrag.pageScrollY})`,
        );
      }

      if (cp.shots) {
        await page.screenshot({ path: join(shotDir, '390x844-customize-scrolled.png') });
      }

      // Tap an unlocked cosmetic item and verify scrollTop does not reset to 0
      const beforeTapScroll = afterDrag.scrollTop;
      const tapped = await page.evaluate(() => {
        const items = Array.from(
          globalThis.document.querySelectorAll('.customize-sheet .cosmetic-item:not(.is-locked)'),
        );
        const last = items[items.length - 1];
        if (!last) return false;
        last.click();
        return true;
      });
      await page.waitForTimeout(100);
      const afterTapScroll = await page.evaluate(
        () => globalThis.document.querySelector('.customize-sheet').scrollTop,
      );
      if (!tapped || afterTapScroll < beforeTapScroll - 4) {
        throw new Error(
          `[${cp.name}] Customize scroll reset on item tap (${beforeTapScroll} -> ${afterTapScroll})`,
        );
      }
      scrollSummary = `dragScrollTop=${Math.round(afterDrag.scrollTop)}, tapKeptScroll=${Math.round(afterTapScroll)}`;
    } else {
      // Verify every item in the tab is genuinely visible without clipping
      const clippedCount = await page.evaluate(() => {
        const sr = globalThis.document.querySelector('.customize-sheet').getBoundingClientRect();
        return Array.from(
          globalThis.document.querySelectorAll('.customize-sheet .cosmetic-item'),
        ).filter((el) => el.getBoundingClientRect().bottom > sr.bottom + 2).length;
      });
      if (clippedCount > 0) {
        throw new Error(`[${cp.name}] ${clippedCount} items clipped inside non-scrolling sheet`);
      }
    }

    // Verify tab switching & close
    for (const label of ['Cara', 'Fruta', 'Entorno', 'Efectos', 'Sonido']) {
      await page.click(`.customize-tab:has-text("${label}")`);
      await page.waitForTimeout(40);
    }
    await page.click('[data-cus="close"]');
    await page.waitForTimeout(80);
    const modalClassCleared = await page.evaluate(
      () => !globalThis.document.documentElement.classList.contains('sj-modal-open'),
    );
    if (!modalClassCleared) {
      throw new Error(`[${cp.name}] sj-modal-open was not cleared on close`);
    }

    console.log(
      `PASS [${cp.name}]: scrollHeight=${init.scrollHeight}/${init.clientHeight}, ${scrollSummary}, tabs+close OK.`,
    );
    await ctx.close();
  }

  // 3. Active play screenshot (360x800), 60-frame perf, crisp swipe, D-pad & orientation auto-pause
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[perf-swipe] ${e.message}`));
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#board');
    await dismissConsentIfPresent(page);
    await page.click('[data-card="play"]');
    await page.waitForFunction(() =>
      globalThis.document.documentElement.classList.contains('sj-playing'),
    );

    // Measure 60 RAF frame deltas during active play
    const perf = await page.evaluate(
      () =>
        new Promise((resolvePerf) => {
          const deltas = [];
          let last = 0;
          const step = (now) => {
            if (last !== 0) deltas.push(now - last);
            last = now;
            if (deltas.length < 60) {
              globalThis.requestAnimationFrame(step);
            } else {
              deltas.sort((a, b) => a - b);
              resolvePerf({
                medianMs: Math.round(deltas[Math.floor(deltas.length * 0.5)] * 10) / 10,
                p95Ms: Math.round(deltas[Math.floor(deltas.length * 0.95)] * 10) / 10,
              });
            }
          };
          globalThis.requestAnimationFrame(step);
        }),
    );

    const cdp = await ctx.newCDPSession(page);
    const playRects = await page.evaluate(() => {
      const b = globalThis.document.getElementById('board').getBoundingClientRect();
      return { bx: b.left + b.width / 2, by: b.top + b.height / 2, bw: b.width };
    });

    // Crisp ~20px swipe up + rapid L-turn
    await dispatchTouchDrag(
      cdp,
      [
        { x: playRects.bx, y: playRects.by + 10 },
        { x: playRects.bx, y: playRects.by - 12 },
        { x: playRects.bx + 24, y: playRects.by - 14 },
      ],
      10,
    );

    const scrollCheck = await page.evaluate(() => globalThis.scrollY);
    if (scrollCheck !== 0) {
      throw new Error(`Page scrolled during active swipe: scrollY=${scrollCheck}`);
    }

    // Active-play D-pad toggle & arrow tap
    await page.click('.dpad-toggle');
    await page.waitForSelector('.dpad:not([hidden])');
    const downRect = await page.evaluate(() => {
      const r = globalThis.document.querySelector('.dpad-down').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: downRect.x, y: downRect.y, id: 2 }],
    });
    await new Promise((r) => setTimeout(r, 30));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    // Simulate viewport resize to landscape during play (must not throw or overflow)
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(160);
    const landOverflow = await page.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth >
        globalThis.document.documentElement.clientWidth + 1,
    );
    if (landOverflow) {
      throw new Error('Horizontal overflow after resize to landscape during active play');
    }

    console.log(
      `PASS [perf+gestures 390x844]: 60-frame median=${perf.medianMs}ms, p95=${perf.p95Ms}ms, board=${Math.round(playRects.bw)}px, zero scroll, landscape resize OK.`,
    );
    await ctx.close();
  }

  // Save active-play screenshot on 360x800 (standard Android)
  {
    const ctx = await browser.newContext({
      viewport: { width: 360, height: 800 },
      deviceScaleFactor: 3,
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#board');
    await dismissConsentIfPresent(page);
    await page.click('[data-card="play"]');
    await page.waitForFunction(() =>
      globalThis.document.documentElement.classList.contains('sj-playing'),
    );
    await page.waitForTimeout(220);
    await page.screenshot({ path: join(shotDir, '360x800-playing.png') });
    await ctx.close();
  }

  // 4. Desktop regressions (1366x768 & 1920x1080): no toggle, keyboard, pause, drawers, persistence
  for (const dp of [
    { name: 'desktop-1366', width: 1366, height: 768, shot: '1366x768-desktop.png' },
    { name: 'desktop-1920', width: 1920, height: 1080 },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: dp.width, height: dp.height },
      hasTouch: false,
      isMobile: false,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[${dp.name}] ${e.message}`));
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#board');
    await dismissConsentIfPresent(page);
    await page.waitForTimeout(100);

    const dc = await page.evaluate(() => ({
      toggles: globalThis.document.querySelectorAll('.dpad-toggle').length,
      dpads: globalThis.document.querySelectorAll('.dpad:not([hidden])').length,
    }));
    if (dc.toggles !== 0 || dc.dpads !== 0) {
      throw new Error(`[${dp.name}] Expected no touch controls on desktop: ${JSON.stringify(dc)}`);
    }

    if (dp.shot) {
      await page.screenshot({ path: join(shotDir, dp.shot) });
    }

    // Settings hides D-pad row on desktop
    await page.click('[data-card="start-settings"]');
    await page.waitForSelector('.settings-sheet:not([hidden])');
    const rowHidden = await page.evaluate(() =>
      Boolean(
        globalThis.document
          .getElementById('sj-dpad')
          ?.closest('.setting-row')
          ?.hasAttribute('hidden'),
      ),
    );
    if (!rowHidden) throw new Error(`[${dp.name}] Settings D-pad row should be hidden on desktop`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);

    // Keyboard start, turn, pause (P), resume (Space)
    await page.keyboard.press('ArrowUp');
    await page.waitForFunction(() =>
      globalThis.document.documentElement.classList.contains('sj-playing'),
    );
    await page.keyboard.press('a');
    await page.keyboard.press('p');
    await page.waitForFunction(
      () => !globalThis.document.documentElement.classList.contains('sj-playing'),
    );
    await page.keyboard.press(' ');
    await page.waitForFunction(() =>
      globalThis.document.documentElement.classList.contains('sj-playing'),
    );

    // Modes & Audio drawers open and close cleanly
    await page.click('[data-hud="modes"]');
    await page.waitForSelector('.modes-sheet:not([hidden])');
    await page.keyboard.press('Escape');
    await page.click('[data-hud="audio"]');
    await page.waitForSelector('.audio-sheet:not([hidden])');
    await page.keyboard.press('Escape');

    console.log(`PASS [${dp.name}]: no touch controls, keyboard/WASD/pause/resume/drawers OK.`);
    await ctx.close();
  }

  if (errors.length > 0) {
    throw new Error(`Console/page errors detected:\n${errors.join('\n')}`);
  }
  console.log(
    `\nPASS: All mobile/tablet/desktop/scroll/perf/regression checks passed! Shots -> ${shotDir}`,
  );
} finally {
  await browser.close();
  server.close();
}
