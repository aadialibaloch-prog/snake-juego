import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { SITE_BUDGETS } from '../packages/shared/src/constants.ts';
import { THEMES } from '../packages/game/src/render/themes.ts';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

function findBrowser() {
  for (const c of CHROME_CANDIDATES) {
    if (existsSync(c)) return c;
  }
  return undefined;
}

const args = process.argv.slice(2);
const modesArg = args.find((a) => a.startsWith('--modes='))?.split('=')[1];
const runAll = args.includes('--all');
const targetSlugs = runAll
  ? null
  : new Set((modesArg || 'clasico,sin-paredes,fantasma').split(',').map((s) => s.trim()));

const modesJson = JSON.parse(
  readFileSync(resolve(process.cwd(), 'packages/shared/src/modes.json'), 'utf8'),
);
const modes = targetSlugs ? modesJson.filter((m) => targetSlugs.has(m.slug)) : modesJson;
if (modes.length === 0) {
  throw new Error('No matching mode slugs supplied to capture-mode-media.');
}

const gameDist = resolve(process.cwd(), 'packages/game/dist');
if (!existsSync(join(gameDist, 'index.html'))) {
  throw new Error('packages/game/dist missing. Run npm run build:game first.');
}

const outDir = resolve(process.cwd(), 'apps/site/public/images/modos');
mkdirSync(outDir, { recursive: true });

function startGameServer() {
  return new Promise((res) => {
    const server = createServer((req, resp) => {
      const p = (req.url || '/').split('?')[0];
      const f = join(gameDist, p === '/' ? 'index.html' : p);
      if (!existsSync(f) || statSync(f).isDirectory()) {
        resp.writeHead(404);
        resp.end('404');
        return;
      }
      resp.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' });
      createReadStream(f).pipe(resp);
    });
    server.listen(0, '127.0.0.1', () => res({ server, port: server.address().port }));
  });
}

function costumeDecoration(modeId, cx, cy) {
  if (modeId === 'sin_paredes') {
    return `<rect x="${cx - 56}" y="${cy - 18}" width="46" height="28" rx="9" fill="#0C2423"/>
      <rect x="${cx + 10}" y="${cy - 18}" width="46" height="28" rx="9" fill="#0C2423"/>
      <line x1="${cx - 10}" y1="${cy - 6}" x2="${cx + 10}" y2="${cy - 6}" stroke="#0C2423" stroke-width="6"/>
      <line x1="${cx - 46}" y1="${cy - 10}" x2="${cx - 32}" y2="${cy - 4}" stroke="rgba(255,255,255,0.6)" stroke-width="4" stroke-linecap="round"/>`;
  }
  if (modeId === 'fantasma') {
    return `<path d="M${cx - 90} ${cy + 55} V${cy - 20} C${cx - 90} ${cy - 98}, ${cx + 90} ${cy - 98}, ${cx + 90} ${cy - 20} V${cy + 55} L${cx + 55} ${cy + 34} L${cx + 18} ${cy + 56} L${cx - 18} ${cy + 34} L${cx - 55} ${cy + 56} Z" fill="#FFFFFF" opacity="0.72"/>`;
  }
  if (modeId === 'portales') {
    return `<circle cx="${cx}" cy="${cy - 8}" r="118" fill="rgba(186,230,253,0.18)" stroke="#7DD3FC" stroke-width="7"/>
      <path d="M${cx - 72} ${cy - 68} Q${cx - 32} ${cy - 104} ${cx + 10} ${cy - 88}" fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="8" stroke-linecap="round"/>
      <rect x="${cx - 76}" y="${cy + 78}" width="152" height="22" rx="11" fill="#334155" stroke="#94A3B8" stroke-width="3"/>`;
  }
  return '';
}

function signatureObjectSvg(modeId) {
  if (modeId === 'portales') {
    return `<g transform="translate(870,300)">
      <path d="M-92 -28 Q0 -115 92 -28" fill="none" stroke="#E2E8F0" stroke-width="5" stroke-dasharray="10 8" opacity="0.8"/>
      <g transform="translate(-95,0)">
        <ellipse cx="0" cy="0" rx="54" ry="86" fill="rgba(56,189,248,0.22)" stroke="#38BDF8" stroke-width="14"/>
        <ellipse cx="0" cy="0" rx="32" ry="56" fill="#0284C7" opacity="0.65"/>
        <ellipse cx="-10" cy="-18" rx="8" ry="22" fill="rgba(255,255,255,0.55)"/>
      </g>
      <g transform="translate(95,0)">
        <ellipse cx="0" cy="0" rx="54" ry="86" fill="rgba(251,146,60,0.22)" stroke="#FB923C" stroke-width="14"/>
        <ellipse cx="0" cy="0" rx="32" ry="56" fill="#EA580C" opacity="0.65"/>
        <ellipse cx="-10" cy="-18" rx="8" ry="22" fill="rgba(255,255,255,0.55)"/>
      </g>
    </g>`;
  }
  if (modeId === 'sin_paredes') {
    return `<g transform="translate(860,295)">
      <circle cx="0" cy="0" r="88" fill="rgba(14,165,233,0.18)"/>
      <path d="M-70 20 Q-20 -45 60 -20 Q15 45 -70 20 Z" fill="#0EA5E9" stroke="#0369A1" stroke-width="6"/>
      <circle cx="66" cy="-58" r="24" fill="#FFC93C"/>
    </g>`;
  }
  if (modeId === 'fantasma') {
    return `<g transform="translate(860,295)">
      <circle cx="0" cy="0" r="90" fill="rgba(167,139,250,0.22)"/>
      <rect x="-46" y="-58" width="92" height="106" rx="34" fill="#FEF08A" stroke="#6D28D9" stroke-width="6"/>
      <circle cx="-16" cy="-16" r="8" fill="#4C1D95"/><circle cx="16" cy="-16" r="8" fill="#4C1D95"/>
    </g>`;
  }
  return `<g transform="translate(860,305)">
    <ellipse cx="0" cy="76" rx="58" ry="12" fill="rgba(12,36,35,0.25)"/>
    <path d="M0 -62 C6 -92, 22 -102, 32 -108" stroke="#6B4A2B" stroke-width="10" stroke-linecap="round" fill="none"/>
    <ellipse cx="34" cy="-84" rx="28" ry="14" transform="rotate(-24 34 -84)" fill="#3FBF72"/>
    <path d="M0 -56 C62 -86, 86 2, 36 60 C10 74, 0 64, 0 54 C0 64, -10 74, -36 60 C-86 2, -62 -86, 0 -56 Z" fill="#FF5148" stroke="#991B1B" stroke-width="5"/>
    <ellipse cx="-26" cy="-18" rx="16" ry="9" transform="rotate(-30 -26 -18)" fill="rgba(255,255,255,0.52)"/>
  </g>`;
}

function buildHeroSvg(mode, palette) {
  const deco = costumeDecoration(mode.id, 460, 295);
  const obj = signatureObjectSvg(mode.id);
  const gridCells = [];
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 13; c++) {
      gridCells.push(
        `<rect x="${c * 96}" y="${r * 96}" width="96" height="96" fill="${(r + c) % 2 === 0 ? palette.boardLight : palette.boardDark}" opacity="0.34"/>`,
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${palette.boardLight}"/>
        <stop offset="100%" stop-color="${palette.boardDark}"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    ${gridCells.join('')}
    <ellipse cx="460" cy="495" rx="220" ry="30" fill="rgba(12,36,35,0.2)"/>
    <path d="M160 410 C190 270, 320 440, 440 315" fill="none" stroke="${palette.snakeBody}" stroke-width="96" stroke-linecap="round" opacity="${mode.id === 'fantasma' ? 0.52 : 1}"/>
    <path d="M175 395 C205 280, 315 415, 420 320" fill="none" stroke="${palette.snakeHighlight}" stroke-width="24" stroke-linecap="round" opacity="0.55"/>
    <ellipse cx="460" cy="300" rx="108" ry="94" fill="${palette.snakeBody}" stroke="${palette.snakeShade}" stroke-width="8" opacity="${mode.id === 'fantasma' ? 0.78 : 1}"/>
    <circle cx="420" cy="285" r="24" fill="#FFFFFF"/><circle cx="426" cy="285" r="13" fill="#1B1340"/><circle cx="431" cy="279" r="4.5" fill="#FFFFFF"/>
    <circle cx="500" cy="285" r="24" fill="#FFFFFF"/><circle cx="506" cy="285" r="13" fill="#1B1340"/><circle cx="511" cy="279" r="4.5" fill="#FFFFFF"/>
    <ellipse cx="392" cy="322" rx="18" ry="10" fill="${palette.cheek}"/>
    <ellipse cx="528" cy="322" rx="18" ry="10" fill="${palette.cheek}"/>
    <path d="M440 330 Q460 348 480 330" stroke="#1B1340" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path d="M460 342 V378 L446 394 M460 378 L474 394" stroke="${palette.tongue}" stroke-width="9" fill="none" stroke-linecap="round"/>
    ${deco}
    ${obj}
    <rect x="64" y="48" width="280" height="58" rx="29" fill="#0C2423"/>
    <text x="204" y="86" text-anchor="middle" font-family="system-ui, sans-serif" font-size="28" font-weight="800" fill="#FFC93C">${mode.name.toUpperCase()}</text>
  </svg>`;
}

function writeModeSvgs(mode, palette) {
  const baseBody = (extra) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
      <rect width="640" height="360" rx="20" fill="${palette.boardLight}"/>
      <rect x="24" y="24" width="592" height="312" rx="16" fill="${palette.boardDark}" stroke="#0C2423" stroke-width="4" opacity="0.4"/>
      ${extra}
    </svg>`;

  const step1Extra =
    mode.id === 'portales'
      ? `<ellipse cx="180" cy="180" rx="34" ry="56" fill="rgba(56,189,248,0.28)" stroke="#38BDF8" stroke-width="10"/>
         <text x="180" y="188" text-anchor="middle" font-family="system-ui, sans-serif" font-size="26" font-weight="800" fill="#FFFFFF">A</text>
         <ellipse cx="460" cy="180" rx="34" ry="56" fill="rgba(251,146,60,0.28)" stroke="#FB923C" stroke-width="10"/>
         <text x="460" y="188" text-anchor="middle" font-family="system-ui, sans-serif" font-size="26" font-weight="800" fill="#FFFFFF">B</text>
         <path d="M224 140 Q320 88 416 140" fill="none" stroke="#E2E8F0" stroke-width="5" stroke-dasharray="10 8"/>`
      : mode.id === 'sin_paredes'
        ? `<path d="M40 180 H180" stroke="${palette.snakeBody}" stroke-width="32" stroke-linecap="round"/>
         <path d="M460 180 H580" stroke="${palette.snakeBody}" stroke-width="32" stroke-linecap="round"/>
         <circle cx="460" cy="180" r="24" fill="${palette.snakeBody}"/><circle cx="452" cy="172" r="5" fill="#FFF"/>
         <path d="M585 180 H625 M25 180 H60" stroke="#0EA5E9" stroke-width="6" stroke-dasharray="10 6"/>`
        : mode.id === 'fantasma'
          ? `<path d="M120 180 H420" stroke="${palette.snakeBody}" stroke-width="34" stroke-linecap="round" opacity="0.45"/>
           <circle cx="430" cy="180" r="26" fill="${palette.snakeBody}" opacity="0.8"/>
           <circle cx="436" cy="172" r="6" fill="#FFF"/><circle cx="438" cy="172" r="3" fill="#1B1340"/>`
          : `<path d="M110 180 H360" stroke="${palette.snakeBody}" stroke-width="34" stroke-linecap="round"/>
           <circle cx="375" cy="180" r="26" fill="${palette.snakeBody}"/>
           <circle cx="382" cy="172" r="6" fill="#FFF"/><circle cx="384" cy="172" r="3" fill="#1B1340"/>
           <circle cx="510" cy="180" r="22" fill="#FF5148"/>`;

  const step2Extra =
    mode.id === 'portales'
      ? `<path d="M75 180 H195" stroke="${palette.snakeBody}" stroke-width="30" stroke-linecap="round"/>
         <ellipse cx="215" cy="180" rx="28" ry="52" fill="rgba(56,189,248,0.25)" stroke="#38BDF8" stroke-width="9"/>
         <ellipse cx="410" cy="180" rx="28" ry="52" fill="rgba(251,146,60,0.25)" stroke="#FB923C" stroke-width="9"/>
         <path d="M430 180 H505" stroke="${palette.snakeBody}" stroke-width="30" stroke-linecap="round"/>
         <circle cx="515" cy="180" r="24" fill="${palette.snakeBody}"/><circle cx="522" cy="172" r="5" fill="#FFF"/><circle cx="524" cy="172" r="2.5" fill="#1B1340"/>
         <path d="M250 180 H370" fill="none" stroke="#E2E8F0" stroke-width="5" stroke-dasharray="8 8"/>`
      : mode.id === 'sin_paredes'
        ? `<rect x="40" y="40" width="560" height="280" rx="16" fill="none" stroke="#0EA5E9" stroke-width="6" stroke-dasharray="14 8"/>
         <circle cx="130" cy="180" r="24" fill="#FF5148"/>
         <path d="M560 180 L470 180" stroke="${palette.snakeBody}" stroke-width="32" stroke-linecap="round"/>
         <circle cx="455" cy="180" r="26" fill="${palette.snakeBody}"/>`
        : mode.id === 'fantasma'
          ? `<path d="M170 250 V110 H360 V250 H210" fill="none" stroke="${palette.snakeBody}" stroke-width="30" stroke-linecap="round" opacity="0.5"/>
           <circle cx="290" cy="110" r="26" fill="${palette.snakeBody}" opacity="0.85"/>
           <circle cx="290" cy="110" r="38" fill="none" stroke="#FFC93C" stroke-width="5" stroke-dasharray="8 6"/>`
          : `<circle cx="320" cy="180" r="46" fill="rgba(255,210,63,0.35)"/>
           <polygon points="320,136 331,164 360,168 338,186 344,216 320,200 296,216 302,186 280,168 309,164" fill="#FFD23F" stroke="#B45309" stroke-width="4"/>
           <text x="320" y="270" text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" font-weight="800" fill="#0C2423">Cada 7 frutas = +5 puntos</text>`;

  const step3Extra =
    mode.id === 'portales'
      ? `<rect x="40" y="40" width="560" height="280" rx="16" fill="none" stroke="#38BDF8" stroke-width="6" stroke-dasharray="14 8"/>
         <ellipse cx="525" cy="180" rx="24" ry="44" fill="rgba(251,146,60,0.28)" stroke="#FB923C" stroke-width="8"/>
         <path d="M555 180 H605 M35 180 H125" stroke="#38BDF8" stroke-width="7" stroke-dasharray="8 6"/>
         <circle cx="145" cy="180" r="24" fill="${palette.snakeBody}"/><circle cx="152" cy="172" r="5" fill="#FFF"/>
         <text x="320" y="292" text-anchor="middle" font-family="system-ui, sans-serif" font-size="22" font-weight="800" fill="#FFFFFF">Portales + bordes envolventes</text>`
      : mode.id === 'fantasma'
        ? `<circle cx="320" cy="175" r="56" fill="#0C2423" opacity="0.85"/>
         <text x="320" y="185" text-anchor="middle" font-family="system-ui, sans-serif" font-size="30" font-weight="800" fill="#FFC93C">15×15 · Zen</text>`
        : `<rect x="570" y="40" width="24" height="280" rx="8" fill="#0C2423"/>
         <circle cx="515" cy="180" r="28" fill="${palette.snakeBody}"/>
         <circle cx="515" cy="130" r="9" fill="#FFD23F"/><circle cx="555" cy="145" r="8" fill="#FFD23F"/><circle cx="480" cy="145" r="8" fill="#FFD23F"/>`;

  const strategySvg =
    mode.id === 'portales'
      ? baseBody(
          `<path d="M70 190 H195" stroke="${palette.snakeBody}" stroke-width="28" stroke-linecap="round"/>
           <ellipse cx="215" cy="190" rx="28" ry="54" fill="rgba(56,189,248,0.25)" stroke="#38BDF8" stroke-width="9"/>
           <ellipse cx="385" cy="190" rx="28" ry="54" fill="rgba(251,146,60,0.25)" stroke="#FB923C" stroke-width="9"/>
           <path d="M416 190 H520 V95" fill="none" stroke="#38BDF8" stroke-width="7" stroke-dasharray="10 7" stroke-linecap="round" stroke-linejoin="round"/>
           <circle cx="520" cy="95" r="20" fill="#FF5148"/>
           <text x="480" y="278" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="800" fill="#FFFFFF">Salida libre + giro 90°</text>`,
        )
      : baseBody(
          `<path d="M90 80 H530 V135 H140 V190 H530 V245 H140 V290 H530" fill="none" stroke="${palette.snakeBody}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round" opacity="0.82"/>
           <circle cx="530" cy="290" r="20" fill="${palette.snakeBody}"/><circle cx="536" cy="284" r="5" fill="#FFF"/><circle cx="538" cy="284" r="2.5" fill="#1B1340"/>
           <path d="M515 70 L535 80 L515 90" fill="none" stroke="#0C2423" stroke-width="5" stroke-linecap="round"/>`,
        );

  const costumeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
    <rect width="400" height="400" rx="28" fill="${palette.boardLight}"/>
    <circle cx="200" cy="210" r="115" fill="${palette.boardDark}" opacity="0.55"/>
    <path d="M95 290 C125 220, 175 295, 200 225" fill="none" stroke="${palette.snakeBody}" stroke-width="64" stroke-linecap="round" opacity="${mode.id === 'fantasma' ? 0.55 : 1}"/>
    <ellipse cx="200" cy="195" rx="74" ry="66" fill="${palette.snakeBody}" stroke="${palette.snakeShade}" stroke-width="6"/>
    <circle cx="172" cy="184" r="17" fill="#FFF"/><circle cx="176" cy="184" r="9" fill="#1B1340"/>
    <circle cx="228" cy="184" r="17" fill="#FFF"/><circle cx="232" cy="184" r="9" fill="#1B1340"/>
    <ellipse cx="152" cy="212" rx="12" ry="7" fill="${palette.cheek}"/>
    <ellipse cx="248" cy="212" rx="12" ry="7" fill="${palette.cheek}"/>
    <path d="M185 216 Q200 230 215 216" stroke="#1B1340" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M200 226 V252 L190 264 M200 252 L210 264" stroke="${palette.tongue}" stroke-width="6" fill="none" stroke-linecap="round"/>
    ${costumeDecoration(mode.id, 200, 192)}
    <rect x="65" y="328" width="270" height="44" rx="22" fill="#0C2423"/>
    <text x="200" y="357" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="800" fill="#FFC93C">${mode.costumeName}</text>
  </svg>`;

  const files = {
    [`${mode.slug}-paso-1.svg`]: baseBody(step1Extra),
    [`${mode.slug}-paso-2.svg`]: baseBody(step2Extra),
    [`${mode.slug}-paso-3.svg`]: baseBody(step3Extra),
    [`${mode.slug}-estrategia.svg`]: strategySvg,
    [`${mode.slug}-disfraz.svg`]: costumeSvg,
  };

  for (const [name, content] of Object.entries(files)) {
    const buf = Buffer.from(content, 'utf8');
    if (buf.byteLength > SITE_BUDGETS.contentMaxDiagramSvgBytes) {
      throw new Error(`SVG ${name} exceeds 6 KB (${buf.byteLength} B).`);
    }
    writeFileSync(join(outDir, name), buf);
  }
}

async function encodeRasterPair(imgSharp, baseName, maxAvifBytes) {
  let quality = 66;
  let avifBuf = await imgSharp.clone().avif({ quality, effort: 6 }).toBuffer();
  while (avifBuf.byteLength > maxAvifBytes && quality > 30) {
    quality -= 8;
    avifBuf = await imgSharp.clone().avif({ quality, effort: 6 }).toBuffer();
  }
  if (avifBuf.byteLength > maxAvifBytes) {
    throw new Error(`${baseName}.avif exceeds ${maxAvifBytes} B (${avifBuf.byteLength} B).`);
  }
  const webpBuf = await imgSharp.clone().webp({ quality: 78 }).toBuffer();
  writeFileSync(join(outDir, `${baseName}.avif`), avifBuf);
  writeFileSync(join(outDir, `${baseName}.webp`), webpBuf);
  return { avif: avifBuf.byteLength, webp: webpBuf.byteLength };
}

const executablePath = findBrowser();
if (!executablePath) {
  throw new Error('Chrome/Edge executable not found.');
}

const { server, port } = await startGameServer();
const browser = await chromium.launch({ executablePath, headless: true });

try {
  for (const mode of modes) {
    const palette = THEMES[mode.defaultEnv] || THEMES.laguna;
    writeModeSvgs(mode, palette);

    const heroSvg = buildHeroSvg(mode, palette);
    const heroSizes = await encodeRasterPair(
      sharp(Buffer.from(heroSvg)).resize(1200, 630),
      `${mode.slug}-hero`,
      SITE_BUDGETS.contentMaxHeroImageBytes,
    );

    const ctx = await browser.newContext({ viewport: { width: 960, height: 920 } });
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${port}/?modo=${mode.slug}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#board');
    await page.click('.btn-primary');
    await page.waitForTimeout(260);
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(240);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(180);

    const captureCanvasPng = async () => {
      const dataUrl = await page.evaluate(() =>
        globalThis.document.getElementById('board').toDataURL('image/png'),
      );
      return Buffer.from(dataUrl.split(',')[1], 'base64');
    };

    const playShot = await captureCanvasPng();

    // Frame 1 for storyboard: active play
    const frame1 = await sharp(playShot).resize(280, 280).toBuffer();

    let frame2;
    let frame3;
    if (mode.id === 'clasico') {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(1300);
      await page.waitForTimeout(100);
      frame2 = await sharp(await captureCanvasPng())
        .resize(280, 280)
        .toBuffer();
      await page.waitForTimeout(550);
      frame3 = await sharp(await captureCanvasPng())
        .resize(280, 280)
        .toBuffer();
    } else if (mode.id === 'portales') {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(480);
      frame2 = await sharp(await captureCanvasPng())
        .resize(280, 280)
        .toBuffer();
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(420);
      frame3 = await sharp(await captureCanvasPng())
        .resize(280, 280)
        .toBuffer();
    } else if (mode.id === 'sin_paredes') {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(680);
      frame2 = await sharp(await captureCanvasPng())
        .resize(280, 280)
        .toBuffer();
      await page.waitForTimeout(450);
      frame3 = await sharp(await captureCanvasPng())
        .resize(280, 280)
        .toBuffer();
    } else {
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(280);
      frame2 = await sharp(await captureCanvasPng())
        .resize(280, 280)
        .toBuffer();
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(320);
      frame3 = await sharp(await captureCanvasPng())
        .resize(280, 280)
        .toBuffer();
    }
    await ctx.close();

    // Composite 960x540 gameplay showcase
    const playBoardResized = await sharp(playShot).resize(480, 480).toBuffer();
    const gameplayComposite = sharp({
      create: {
        width: 960,
        height: 540,
        channels: 4,
        background: '#0C2423',
      },
    }).composite([{ input: playBoardResized, left: 240, top: 30 }]);
    const playSizes = await encodeRasterPair(
      gameplayComposite,
      `${mode.slug}-juego`,
      SITE_BUDGETS.contentMaxGameplayImageBytes,
    );

    // Composite 960x320 3-frame collision/aftermath storyboard
    const storyComposite = sharp({
      create: {
        width: 960,
        height: 320,
        channels: 4,
        background: '#0C2423',
      },
    }).composite([
      { input: frame1, left: 30, top: 20 },
      { input: frame2, left: 340, top: 20 },
      { input: frame3, left: 650, top: 20 },
    ]);
    const storySizes = await encodeRasterPair(
      storyComposite,
      `${mode.slug}-choque`,
      SITE_BUDGETS.contentMaxAftermathImageBytes,
    );

    console.log(
      `[Media] ${mode.slug.padEnd(14)} hero=${heroSizes.avif}B play=${playSizes.avif}B story=${storySizes.avif}B (AVIF)`,
    );
  }
} finally {
  await browser.close();
  server.close();
}
