import { SITE_BUDGETS } from './constants.ts';

export const GAME_MODE_IDS = [
  'clasico',
  'sin_paredes',
  'ladrillos',
  'portales',
  'dos_bocas',
  'banquete',
  'fruta_maldita',
  'cueva',
  'almacen',
  'mariposas',
  'fantasma',
  'llaves',
  'estatuas',
  'contrarreloj',
  'zen',
  'caos',
  'bombas',
  'imanes',
  'fruta_magica',
  'hielo',
  'dos_mundos',
  'sol_y_luna',
] as const;

export type GameModeId = (typeof GAME_MODE_IDS)[number];

export type ModeGroupId = 'esenciales' | 'aventura' | 'trucos' | 'relax';
export type MoodTag = 'relajante' | 'rapido' | 'estrategico' | 'caotico';
export type ThemeId =
  'laguna' | 'pradera' | 'noche' | 'desierto' | 'nieve' | 'playa' | 'otono' | 'volcan';
export type WallMode = 'walls' | 'wrap';

export interface ModeFaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface ModeSpec {
  readonly id: GameModeId;
  readonly slug: string;
  readonly name: string;
  readonly tagline: string;
  readonly seoTitle: string;
  readonly metaDescription: string;
  readonly primaryKeyword: string;
  readonly description: string;
  readonly ruleBullets: readonly string[];
  readonly params: Readonly<Record<string, number | string | boolean>>;
  readonly costumeName: string;
  readonly environmentName: string;
  readonly defaultEnv: ThemeId;
  readonly wallMode: WallMode;
  readonly badgeColor: string;
  readonly difficulty: 1 | 2 | 3 | 4 | 5;
  readonly moodTags: readonly MoodTag[];
  readonly group: ModeGroupId;
  readonly sessionMinutes: string;
  readonly soundIds: readonly string[];
  readonly aftermathIds: readonly string[];
  readonly relatedSlugs: readonly [string, string, string];
  readonly faq: readonly ModeFaqItem[];
  readonly unlockInfo: string;
  readonly verifiedAt: string;
  readonly gameVersion: string;
}

export interface ValidationIssue {
  readonly modeId: string;
  readonly field: string;
  readonly message: string;
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const VALID_GROUPS = new Set<ModeGroupId>(['esenciales', 'aventura', 'trucos', 'relax']);
const VALID_MOODS = new Set<MoodTag>(['relajante', 'rapido', 'estrategico', 'caotico']);
const VALID_THEMES = new Set<ThemeId>([
  'laguna',
  'pradera',
  'noche',
  'desierto',
  'nieve',
  'playa',
  'otono',
  'volcan',
]);
const VALID_WALLS = new Set<WallMode>(['walls', 'wrap']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown, minLen = 1): value is string[] {
  return (
    Array.isArray(value) &&
    value.length >= minLen &&
    value.every((item) => typeof item === 'string' && item.trim().length > 0)
  );
}

export function validateModes(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!Array.isArray(input)) {
    return [{ modeId: 'root', field: 'modes', message: 'Expected top-level array of modes.' }];
  }

  if (input.length !== GAME_MODE_IDS.length) {
    issues.push({
      modeId: 'root',
      field: 'length',
      message: `Expected ${GAME_MODE_IDS.length} modes, found ${input.length}.`,
    });
  }

  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenTitles = new Set<string>();
  const seenDescriptions = new Set<string>();
  const allSlugs = new Set<string>();

  for (const raw of input) {
    if (isRecord(raw) && typeof raw['slug'] === 'string') {
      allSlugs.add(raw['slug']);
    }
  }

  for (let i = 0; i < input.length; i++) {
    const raw = input[i];
    if (!isRecord(raw)) {
      issues.push({
        modeId: `index:${i}`,
        field: 'mode',
        message: 'Mode entry must be an object.',
      });
      continue;
    }

    const modeId = typeof raw['id'] === 'string' ? raw['id'] : `index:${i}`;
    const fail = (field: string, message: string) => issues.push({ modeId, field, message });

    if (
      typeof raw['id'] !== 'string' ||
      !(GAME_MODE_IDS as readonly string[]).includes(raw['id'])
    ) {
      fail('id', `Invalid GameModeId "${modeId}".`);
    } else if (seenIds.has(raw['id'])) {
      fail('id', `Duplicate mode id "${raw['id']}".`);
    } else {
      seenIds.add(raw['id']);
    }

    const slug = raw['slug'];
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) {
      fail('slug', `Invalid slug "${String(slug)}" (must be lowercase hyphenated ASCII).`);
    } else if (seenSlugs.has(slug)) {
      fail('slug', `Duplicate slug "${slug}".`);
    } else {
      seenSlugs.add(slug);
    }

    for (const reqStr of [
      'name',
      'tagline',
      'primaryKeyword',
      'description',
      'costumeName',
      'environmentName',
      'sessionMinutes',
      'unlockInfo',
    ] as const) {
      if (typeof raw[reqStr] !== 'string' || raw[reqStr].trim().length < 2) {
        fail(reqStr, `Field "${reqStr}" must be a non-empty string.`);
      }
    }

    const seoTitle = raw['seoTitle'];
    if (typeof seoTitle !== 'string' || seoTitle.trim().length < 10) {
      fail('seoTitle', 'SEO title is required.');
    } else {
      if (seoTitle.length > SITE_BUDGETS.metaTitleMaxChars) {
        fail(
          'seoTitle',
          `SEO title exceeds ${SITE_BUDGETS.metaTitleMaxChars} chars (${seoTitle.length}).`,
        );
      }
      if (seenTitles.has(seoTitle)) fail('seoTitle', 'Duplicate SEO title.');
      seenTitles.add(seoTitle);
    }

    const metaDesc = raw['metaDescription'];
    if (typeof metaDesc !== 'string' || metaDesc.trim().length < 40) {
      fail('metaDescription', 'Meta description must be at least 40 chars.');
    } else {
      if (metaDesc.length > SITE_BUDGETS.metaDescMaxChars) {
        fail(
          'metaDescription',
          `Meta description exceeds ${SITE_BUDGETS.metaDescMaxChars} chars (${metaDesc.length}).`,
        );
      }
      if (seenDescriptions.has(metaDesc)) fail('metaDescription', 'Duplicate meta description.');
      seenDescriptions.add(metaDesc);
    }

    if (!isStringArray(raw['ruleBullets'], 2)) {
      fail('ruleBullets', 'Must provide at least 2 rule bullets.');
    }

    if (!isRecord(raw['params']) || Object.keys(raw['params']).length === 0) {
      fail('params', 'Params object must define at least one numeric/config parameter.');
    } else {
      for (const [k, v] of Object.entries(raw['params'])) {
        if (typeof v !== 'number' && typeof v !== 'string' && typeof v !== 'boolean') {
          fail(`params.${k}`, 'Parameter values must be number, string, or boolean.');
        }
      }
    }

    if (typeof raw['defaultEnv'] !== 'string' || !VALID_THEMES.has(raw['defaultEnv'] as ThemeId)) {
      fail('defaultEnv', `Invalid defaultEnv "${String(raw['defaultEnv'])}".`);
    }

    if (typeof raw['wallMode'] !== 'string' || !VALID_WALLS.has(raw['wallMode'] as WallMode)) {
      fail('wallMode', `Invalid wallMode "${String(raw['wallMode'])}".`);
    }

    if (typeof raw['badgeColor'] !== 'string' || !HEX_COLOR_RE.test(raw['badgeColor'])) {
      fail('badgeColor', `Invalid hex badgeColor "${String(raw['badgeColor'])}".`);
    }

    const diff = raw['difficulty'];
    if (typeof diff !== 'number' || !Number.isInteger(diff) || diff < 1 || diff > 5) {
      fail('difficulty', `Difficulty must be an integer 1..5 (got ${String(diff)}).`);
    }

    if (
      !Array.isArray(raw['moodTags']) ||
      raw['moodTags'].length === 0 ||
      !raw['moodTags'].every((t) => typeof t === 'string' && VALID_MOODS.has(t as MoodTag))
    ) {
      fail('moodTags', 'moodTags must be non-empty array of valid mood tags.');
    }

    if (typeof raw['group'] !== 'string' || !VALID_GROUPS.has(raw['group'] as ModeGroupId)) {
      fail('group', `Invalid group "${String(raw['group'])}".`);
    }

    if (!isStringArray(raw['soundIds'], 1)) {
      fail('soundIds', 'soundIds must contain at least 1 sound identifier.');
    }
    if (!isStringArray(raw['aftermathIds'], 1)) {
      fail('aftermathIds', 'aftermathIds must contain at least 1 aftermath identifier.');
    }

    if (!Array.isArray(raw['relatedSlugs']) || raw['relatedSlugs'].length !== 3) {
      fail('relatedSlugs', 'relatedSlugs must contain exactly 3 related mode slugs.');
    } else {
      const uniqueRelated = new Set<string>();
      for (const rel of raw['relatedSlugs']) {
        if (typeof rel !== 'string' || !allSlugs.has(rel)) {
          fail('relatedSlugs', `Unknown related slug "${String(rel)}".`);
        } else if (rel === slug) {
          fail('relatedSlugs', 'relatedSlugs cannot link to the mode itself.');
        } else if (uniqueRelated.has(rel)) {
          fail('relatedSlugs', `Duplicate related slug "${rel}".`);
        } else {
          uniqueRelated.add(rel);
        }
      }
    }

    if (!Array.isArray(raw['faq']) || raw['faq'].length < 2) {
      fail('faq', 'At least 2 FAQ entries are required.');
    } else {
      for (let f = 0; f < raw['faq'].length; f++) {
        const entry = raw['faq'][f];
        if (
          !isRecord(entry) ||
          typeof entry['question'] !== 'string' ||
          entry['question'].trim().length < 5 ||
          typeof entry['answer'] !== 'string' ||
          entry['answer'].trim().length < 10
        ) {
          fail(`faq[${f}]`, 'FAQ item must have non-empty question and answer.');
        }
      }
    }

    if (typeof raw['verifiedAt'] !== 'string' || !ISO_DATE_RE.test(raw['verifiedAt'])) {
      fail('verifiedAt', 'verifiedAt must be YYYY-MM-DD.');
    }
    if (typeof raw['gameVersion'] !== 'string' || !SEMVER_RE.test(raw['gameVersion'])) {
      fail('gameVersion', 'gameVersion must be x.y.z semver.');
    }
  }

  for (const id of GAME_MODE_IDS) {
    if (!seenIds.has(id)) {
      issues.push({ modeId: id, field: 'id', message: `Missing mode definition for "${id}".` });
    }
  }

  return issues;
}
