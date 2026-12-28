import { execSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  BONUS_EVERY_FOODS,
  BONUS_POINTS,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_SNAKE_LENGTH,
  MAX_NORMAL_APPLES,
  SITE_BUDGETS,
  TOTAL_CELLS,
} from '../packages/shared/src/constants.ts';
import { MODES_DATA } from '../packages/shared/src/validate-modes.ts';

const siteDist = resolve(process.cwd(), 'apps/site/dist');
const imagesDir = resolve(process.cwd(), 'apps/site/public/images/modos');
const builtSlugs = ['clasico', 'sin-paredes', 'fantasma', 'portales'];

const REQUIRED_SECTION_ORDER = [
  '<h1>',
  'id="como-funciona"',
  'id="reglas-exactas"',
  'id="controles-atajos"',
  'id="estrategia-modo"',
  'id="errores-comunes"',
  'id="que-pasa-chocas"',
  'id="conoce-personaje"',
  'id="faq-modo"',
  'id="modos-relacionados"',
  'class="mode-verify-footer"',
];

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildAllowedNumbers(mode) {
  const allowed = new Set([
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    14,
    15,
    20,
    22,
    24,
    31,
    90,
    100,
    180,
    222,
    225,
    377,
    GRID_COLS,
    GRID_ROWS,
    TOTAL_CELLS,
    INITIAL_SNAKE_LENGTH,
    MAX_NORMAL_APPLES,
    BONUS_EVERY_FOODS,
    BONUS_POINTS,
    MODES_DATA.length,
    mode.difficulty,
  ]);

  for (const val of Object.values(mode.params)) {
    if (typeof val === 'number') allowed.add(val);
  }
  for (const part of mode.verifiedAt.split('-')) allowed.add(Number(part));
  for (const part of mode.gameVersion.split('.')) allowed.add(Number(part));
  for (const part of mode.sessionMinutes.match(/\d+/g) ?? []) allowed.add(Number(part));
  return allowed;
}

for (const slug of builtSlugs) {
  const mode = MODES_DATA.find((m) => m.slug === slug);
  if (!mode) throw new Error(`Missing mode metadata for ${slug}`);

  const htmlFile = join(siteDist, 'modos', slug, 'index.html');
  if (!existsSync(htmlFile)) {
    throw new Error(`Built mode page missing: ${htmlFile}`);
  }
  const html = readFileSync(htmlFile, 'utf8');

  let lastPos = -1;
  for (const marker of REQUIRED_SECTION_ORDER) {
    const pos = html.indexOf(marker);
    if (pos === -1 || pos <= lastPos) {
      throw new Error(`${slug}: missing or out-of-order section marker "${marker}".`);
    }
    lastPos = pos;
  }

  const articleStart = html.indexOf('<article class="mode-article">');
  const articleEnd = html.indexOf('</article>', articleStart);
  let proseHtml = html.slice(articleStart, articleEnd);
  proseHtml = proseHtml.replace(
    /<section[^>]*data-generated-rules[^>]*>[\s\S]*?<\/section>/gi,
    ' ',
  );
  const proseText = stripTags(proseHtml);
  const words = proseText.split(/\s+/).filter((w) => w.length > 0);
  if (words.length < 600 || words.length > 900) {
    throw new Error(`${slug}: word count ${words.length} outside 600..900 editorial requirement.`);
  }

  const allowed = buildAllowedNumbers(mode);
  const numbersInProse = proseText.match(/\b\d+\b/g) ?? [];
  for (const numStr of numbersInProse) {
    const num = Number(numStr);
    if (!allowed.has(num)) {
      throw new Error(`${slug}: ungrounded number "${num}" found in prose.`);
    }
  }

  const checks = [
    [`${slug}-hero.avif`, SITE_BUDGETS.contentMaxHeroImageBytes],
    [`${slug}-hero.webp`, 65 * 1024],
    [`${slug}-juego.avif`, SITE_BUDGETS.contentMaxGameplayImageBytes],
    [`${slug}-juego.webp`, 65 * 1024],
    [`${slug}-choque.avif`, SITE_BUDGETS.contentMaxAftermathImageBytes],
    [`${slug}-choque.webp`, 55 * 1024],
    [`${slug}-paso-1.svg`, SITE_BUDGETS.contentMaxDiagramSvgBytes],
    [`${slug}-paso-2.svg`, SITE_BUDGETS.contentMaxDiagramSvgBytes],
    [`${slug}-paso-3.svg`, SITE_BUDGETS.contentMaxDiagramSvgBytes],
    [`${slug}-estrategia.svg`, SITE_BUDGETS.contentMaxDiagramSvgBytes],
    [`${slug}-disfraz.svg`, SITE_BUDGETS.contentMaxDiagramSvgBytes],
  ];
  for (const [fileName, maxBytes] of checks) {
    const f = join(imagesDir, fileName);
    if (!existsSync(f)) throw new Error(`Missing generated mode media: ${fileName}`);
    const sz = statSync(f).size;
    if (sz > maxBytes) throw new Error(`${fileName} exceeds ${maxBytes} B (${sz} B).`);
  }

  console.log(`[Accuracy] /modos/${slug}/ PASS (${words.length} words, all numbers grounded)`);
}

// Run Vitest live engine replay suite verifying claims directly against @snake-juego/game
const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execSync(`${npmBin} run test -w @snake-juego/game -- tests/game/accuracy-claims.test.ts`, {
  stdio: 'inherit',
});
console.log('PASS: Live headless engine replay claims & S3 pilot accuracy verified.');
