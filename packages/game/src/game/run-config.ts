import { getModeMeta } from './modes';
import { selectGameSeed } from './seed';
import {
  type Difficulty,
  type FoodCount,
  type GameModeId,
  type MapSize,
  type WallMode,
} from './types';

export type GameRunCategory = 'normal' | 'daily' | 'friend' | 'replay' | 'tutorial';

export const RULES_VERSION = 2;

export interface GameRunConfig {
  readonly kind: GameRunCategory;
  readonly version: number;
  readonly seed: number;
  readonly gameMode: GameModeId;
  readonly difficulty: Difficulty;
  readonly mapSize: MapSize;
  readonly foodCount: FoodCount;
  readonly mode: WallMode;
  readonly targetScore?: number;
  readonly dateKey?: string;
  readonly challengeSource?: string;
}

export function effectiveFoodCount(gameMode: GameModeId, foodCount: FoodCount): number {
  if (gameMode === 'banquete') return Math.max(4, foodCount);
  return foodCount;
}

export function computeConfigSignature(cfg: GameRunConfig): string {
  return [
    cfg.kind,
    cfg.version,
    cfg.gameMode,
    cfg.difficulty,
    cfg.mapSize,
    effectiveFoodCount(cfg.gameMode, cfg.foodCount),
    cfg.mode,
    cfg.dateKey ?? '',
  ].join(':');
}

export function normalizeRunConfig(
  partial: Partial<GameRunConfig> & {
    initialMode?: GameModeId;
    initialDifficulty?: Difficulty;
  } = {},
): GameRunConfig {
  const kind: GameRunCategory = partial.kind ?? 'normal';
  const gameMode: GameModeId = partial.gameMode ?? partial.initialMode ?? 'clasico';
  const meta = getModeMeta(gameMode);
  const difficulty: Difficulty = partial.difficulty ?? partial.initialDifficulty ?? 'normal';
  const mapSize: MapSize = partial.mapSize ?? 'normal';
  const foodCount: FoodCount = partial.foodCount ?? 1;
  const mode: WallMode = partial.mode ?? meta.wallMode;
  const version = partial.version ?? RULES_VERSION;

  const seed =
    typeof partial.seed === 'number' && Number.isFinite(partial.seed) && partial.seed > 0
      ? Math.floor(partial.seed) >>> 0 || 1
      : selectGameSeed({
          kind: kind === 'tutorial' ? 'normal' : kind,
          ...(partial.dateKey ? { madridDateKey: partial.dateKey } : {}),
          ...(kind === 'daily' ? { challengeVersion: version } : {}),
        });

  return {
    kind,
    version,
    seed,
    gameMode,
    difficulty,
    mapSize,
    foodCount,
    mode,
    ...(typeof partial.targetScore === 'number' ? { targetScore: partial.targetScore } : {}),
    ...(partial.dateKey ? { dateKey: partial.dateKey } : {}),
    ...(partial.challengeSource ? { challengeSource: partial.challengeSource } : {}),
  };
}
