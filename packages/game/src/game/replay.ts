import { type StorageLike } from '../platform/storage';
import {
  type Difficulty,
  type Direction,
  type FoodCount,
  type GameModeId,
  type MapSize,
  type WallMode,
} from './types';

export const REPLAY_VERSION = 1;
export const REPLAY_STORAGE_KEY = 'sj.last_replay';
export const MAX_REPLAY_INPUTS = 4000;

export interface ReplayInputEntry {
  readonly tick: number;
  readonly dir: Direction;
}

export interface GameReplayRecord {
  readonly v: 1;
  readonly seed: number;
  readonly gameMode: GameModeId;
  readonly mode: WallMode;
  readonly difficulty: Difficulty;
  readonly mapSize: MapSize;
  readonly foodCount: FoodCount;
  readonly score: number;
  readonly inputs: readonly ReplayInputEntry[];
  readonly recordedAt: string;
}

const VALID_DIRS = new Set<Direction>(['up', 'down', 'left', 'right']);

export function validateReplayRecord(raw: unknown): GameReplayRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<GameReplayRecord>;
  if (r.v !== REPLAY_VERSION) return null;
  if (typeof r.seed !== 'number' || !Number.isInteger(r.seed) || r.seed <= 0) return null;
  if (typeof r.gameMode !== 'string' || !Array.isArray(r.inputs)) return null;
  if (r.mode !== 'walls' && r.mode !== 'wrap') return null;
  if (r.difficulty !== 'calm' && r.difficulty !== 'normal' && r.difficulty !== 'fast') return null;
  if (r.mapSize !== 'small' && r.mapSize !== 'normal' && r.mapSize !== 'large') return null;
  if (r.foodCount !== 1 && r.foodCount !== 3 && r.foodCount !== 5) return null;
  if (typeof r.score !== 'number' || !Number.isFinite(r.score) || r.score < 0) return null;

  const cleanInputs: ReplayInputEntry[] = [];
  for (const item of r.inputs.slice(0, MAX_REPLAY_INPUTS)) {
    if (
      item &&
      typeof item === 'object' &&
      typeof item.tick === 'number' &&
      Number.isInteger(item.tick) &&
      item.tick >= 0 &&
      VALID_DIRS.has(item.dir)
    ) {
      cleanInputs.push({ tick: item.tick, dir: item.dir });
    }
  }

  return {
    v: 1,
    seed: r.seed,
    gameMode: r.gameMode,
    mode: r.mode,
    difficulty: r.difficulty,
    mapSize: r.mapSize,
    foodCount: r.foodCount,
    score: Math.floor(r.score),
    inputs: cleanInputs,
    recordedAt: typeof r.recordedAt === 'string' ? r.recordedAt : new Date().toISOString(),
  };
}

export function saveLastReplay(record: GameReplayRecord, backend?: StorageLike | null): void {
  let resolved: StorageLike | null = null;
  if (backend !== undefined) resolved = backend;
  else if ('localStorage' in globalThis) {
    try {
      resolved = globalThis.localStorage;
    } catch {
      resolved = null;
    }
  }
  if (!resolved) return;
  try {
    const trimmed: GameReplayRecord = {
      ...record,
      inputs: record.inputs.slice(0, MAX_REPLAY_INPUTS),
    };
    resolved.setItem(REPLAY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLastReplay(backend?: StorageLike | null): GameReplayRecord | null {
  let resolved: StorageLike | null = null;
  if (backend !== undefined) resolved = backend;
  else if ('localStorage' in globalThis) {
    try {
      resolved = globalThis.localStorage;
    } catch {
      resolved = null;
    }
  }
  if (!resolved) return null;
  try {
    const raw = resolved.getItem(REPLAY_STORAGE_KEY);
    if (!raw) return null;
    return validateReplayRecord(JSON.parse(raw));
  } catch {
    return null;
  }
}
