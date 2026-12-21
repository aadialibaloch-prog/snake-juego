import { type StorageLike } from '../platform/storage';
import { getModeMeta } from './modes';
import { type GameRunConfig } from './run-config';
import { selectGameSeed } from './seed';
import {
  type Difficulty,
  type FoodCount,
  type GameModeId,
  type MapSize,
  type WallMode,
} from './types';

export const DAILY_CHALLENGE_VERSION = 1;
export const DAILY_STORAGE_KEY = 'sj.daily';

export interface DailyChallengeConfig {
  readonly version: number;
  readonly dateKey: string;
  readonly seed: number;
  readonly gameMode: GameModeId;
  readonly mode: WallMode;
  readonly difficulty: Difficulty;
  readonly mapSize: MapSize;
  readonly foodCount: FoodCount;
  readonly targetScore: number;
  readonly title: string;
  readonly objective: string;
}

interface CuratedDailySpec {
  readonly gameMode: GameModeId;
  readonly difficulty: Difficulty;
  readonly targetScore: number;
}

const CURATED_POOL: readonly CuratedDailySpec[] = [
  { gameMode: 'clasico', difficulty: 'normal', targetScore: 15 },
  { gameMode: 'sin_paredes', difficulty: 'normal', targetScore: 18 },
  { gameMode: 'ladrillos', difficulty: 'normal', targetScore: 12 },
  { gameMode: 'portales', difficulty: 'normal', targetScore: 14 },
  { gameMode: 'dos_bocas', difficulty: 'normal', targetScore: 14 },
  { gameMode: 'banquete', difficulty: 'normal', targetScore: 20 },
  { gameMode: 'fruta_maldita', difficulty: 'calm', targetScore: 12 },
  { gameMode: 'mariposas', difficulty: 'normal', targetScore: 12 },
  { gameMode: 'llaves', difficulty: 'normal', targetScore: 15 },
  { gameMode: 'estatuas', difficulty: 'calm', targetScore: 10 },
  { gameMode: 'contrarreloj', difficulty: 'normal', targetScore: 14 },
  { gameMode: 'bombas', difficulty: 'calm', targetScore: 12 },
  { gameMode: 'imanes', difficulty: 'normal', targetScore: 16 },
  { gameMode: 'fruta_magica', difficulty: 'normal', targetScore: 14 },
  { gameMode: 'hielo', difficulty: 'normal', targetScore: 14 },
  { gameMode: 'dos_mundos', difficulty: 'normal', targetScore: 14 },
  { gameMode: 'sol_y_luna', difficulty: 'calm', targetScore: 12 },
];

export function getMadridDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function addCalendarDays(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function getMadridParts(date: Date): {
  dateKey: string;
  hour: number;
  minute: number;
  second: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
  const dateKey = `${get('year')}-${get('month')}-${get('day')}`;
  return {
    dateKey,
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
    second: Number(get('second')),
  };
}

/**
 * Computes exact remaining time until the next 00:00:00 in Europe/Madrid,
 * accurately handling 23-hour spring-forward and 25-hour fall-back DST transitions.
 */
export function getTimeUntilNextMadridMidnight(date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  ms: number;
} {
  const cur = getMadridParts(date);
  const targetDateKey = addCalendarDays(cur.dateKey, 1);
  const [ty, tm, td] = targetDateKey.split('-').map(Number);
  // Start with UTC midnight of next calendar date, then refine by checking Madrid local time
  let candidateMs = Date.UTC(ty!, tm! - 1, td!, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const p = getMadridParts(new Date(candidateMs));
    const dayDiff =
      (Date.UTC(
        Number(p.dateKey.slice(0, 4)),
        Number(p.dateKey.slice(5, 7)) - 1,
        Number(p.dateKey.slice(8, 10)),
      ) -
        Date.UTC(ty!, tm! - 1, td!)) /
      86_400_000;
    const offsetSec = dayDiff * 86_400 + p.hour * 3600 + p.minute * 60 + p.second;
    candidateMs -= offsetSec * 1000;
  }
  const remainingMs = Math.max(1000, candidateMs - date.getTime());
  const totalSec = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { hours, minutes, seconds, ms: totalSec * 1000 };
}

export function getDailyChallengeConfig(madridDateKey = getMadridDateKey()): DailyChallengeConfig {
  const seed = selectGameSeed({
    kind: 'daily',
    madridDateKey,
    challengeVersion: DAILY_CHALLENGE_VERSION,
  });
  const spec = CURATED_POOL[seed % CURATED_POOL.length]!;
  const meta = getModeMeta(spec.gameMode);
  const diffLabel =
    spec.difficulty === 'calm' ? 'Tranquilo' : spec.difficulty === 'fast' ? 'Rápido' : 'Normal';
  return {
    version: DAILY_CHALLENGE_VERSION,
    dateKey: madridDateKey,
    seed,
    gameMode: spec.gameMode,
    mode: meta.wallMode,
    difficulty: spec.difficulty,
    mapSize: 'normal',
    foodCount: 1,
    targetScore: spec.targetScore,
    title: `Reto diario · ${meta.name}`,
    objective: `Alcanza ${spec.targetScore} puntos en modo ${meta.name} (${diffLabel}, tablero 15×15).`,
  };
}

export function toDailyRunConfig(daily: DailyChallengeConfig): GameRunConfig {
  return {
    kind: 'daily',
    version: daily.version,
    seed: daily.seed,
    gameMode: daily.gameMode,
    difficulty: daily.difficulty,
    mapSize: daily.mapSize,
    foodCount: daily.foodCount,
    mode: daily.mode,
    targetScore: daily.targetScore,
    dateKey: daily.dateKey,
    challengeSource: `daily:${daily.dateKey}:v${daily.version}`,
  };
}

export interface DailyChallengeRecord {
  dateKey: string;
  version?: number;
  bestScore: number;
  attempts: number;
  completed: boolean;
  targetScore: number;
  gameMode: GameModeId;
  configIdentity?: string;
}

export interface StoredDailyState {
  v: 1;
  history: Record<string, DailyChallengeRecord>;
}

export function createDailyChallengeStore(backend?: StorageLike | null) {
  let resolved: StorageLike | null = null;
  if (backend !== undefined) {
    resolved = backend;
  } else if ('localStorage' in globalThis) {
    try {
      resolved = globalThis.localStorage;
    } catch {
      resolved = null;
    }
  }

  let mem: StoredDailyState = { v: 1, history: {} };
  const recordedAttemptTokens = new Set<string>();

  function load(): StoredDailyState {
    if (!resolved) return mem;
    try {
      const raw = resolved.getItem(DAILY_STORAGE_KEY);
      if (!raw) return mem;
      const parsed = JSON.parse(raw) as Partial<StoredDailyState>;
      if (parsed.v !== 1 || !parsed.history || typeof parsed.history !== 'object') {
        return mem;
      }
      const clean: Record<string, DailyChallengeRecord> = {};
      for (const [k, rec] of Object.entries(parsed.history)) {
        if (
          /^\d{4}-\d{2}-\d{2}$/.test(k) &&
          rec &&
          typeof rec === 'object' &&
          typeof rec.bestScore === 'number' &&
          Number.isFinite(rec.bestScore)
        ) {
          clean[k] = {
            dateKey: k,
            version: typeof rec.version === 'number' ? rec.version : DAILY_CHALLENGE_VERSION,
            bestScore: Math.max(0, Math.floor(rec.bestScore)),
            attempts: Math.max(0, Math.floor(Number(rec.attempts) || 0)),
            completed: Boolean(rec.completed),
            targetScore: Math.max(1, Math.floor(Number(rec.targetScore) || 10)),
            gameMode: typeof rec.gameMode === 'string' ? rec.gameMode : 'clasico',
            ...(typeof rec.configIdentity === 'string'
              ? { configIdentity: rec.configIdentity }
              : {}),
          };
        }
      }
      mem = { v: 1, history: clean };
      return mem;
    } catch {
      return mem;
    }
  }

  function save(data: StoredDailyState): void {
    const keys = Object.keys(data.history).sort();
    while (keys.length > 60) {
      const oldest = keys.shift()!;
      delete data.history[oldest];
    }
    mem = data;
    if (resolved) {
      try {
        resolved.setItem(DAILY_STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  return {
    getRecord(dateKey = getMadridDateKey()): DailyChallengeRecord | null {
      const st = load();
      return st.history[dateKey] ?? null;
    },

    getHistory(): DailyChallengeRecord[] {
      const st = load();
      return Object.values(st.history).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    },

    exportState(): StoredDailyState {
      return load();
    },

    importState(raw: StoredDailyState): void {
      save(raw);
    },

    recordAttempt(
      config: DailyChallengeConfig,
      score: number,
      attemptToken?: string,
    ): DailyChallengeRecord {
      const st = load();
      const prev = st.history[config.dateKey];
      if (attemptToken) {
        if (recordedAttemptTokens.has(attemptToken) && prev) {
          return prev;
        }
        recordedAttemptTokens.add(attemptToken);
      }
      const cleanScore = Math.max(0, Math.floor(score));
      const bestScore = Math.max(prev?.bestScore ?? 0, cleanScore);
      const completed = Boolean(prev?.completed) || bestScore >= config.targetScore;
      const next: DailyChallengeRecord = {
        dateKey: config.dateKey,
        version: config.version,
        bestScore,
        attempts: (prev?.attempts ?? 0) + 1,
        completed,
        targetScore: config.targetScore,
        gameMode: config.gameMode,
        configIdentity: `${config.gameMode}:${config.difficulty}:${config.mapSize}:f${config.foodCount}:${config.mode}`,
      };
      st.history[config.dateKey] = next;
      save(st);
      return next;
    },
  };
}
