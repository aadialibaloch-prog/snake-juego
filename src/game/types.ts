export const GRID_SIZE = 15;
export const MAX_QUEUE_SIZE = 2;
export const FOOD_POINTS = 1;
export const BONUS_EVERY_FOODS = 7;
export const BONUS_DURATION_MS = 6000;
export const BONUS_POINTS = 5;
export const SPEED_STEP_MS = 4;
export const SPEED_STEP_FOODS = 5;
export const MAX_FRAME_DELTA_MS = 250;

export type Direction = 'up' | 'down' | 'left' | 'right';
export type WallMode = 'walls' | 'wrap';
export type Difficulty = 'calm' | 'normal' | 'fast';
export type GameStatus = 'READY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'WON';

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export interface BonusFruit {
  readonly cell: Cell;
  remainingMs: number;
}

export interface DifficultyConfig {
  readonly baseMs: number;
  readonly floorMs: number;
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  calm: { baseMs: 180, floorMs: 100 },
  normal: { baseMs: 140, floorMs: 70 },
  fast: { baseMs: 100, floorMs: 70 },
};

export type GameEvent =
  | { readonly type: 'start' }
  | { readonly type: 'eat'; readonly score: number; readonly foodsEaten: number }
  | { readonly type: 'bonus_spawn'; readonly cell: Cell }
  | { readonly type: 'bonus_eat'; readonly score: number }
  | { readonly type: 'bonus_expire' }
  | { readonly type: 'pause' }
  | { readonly type: 'resume' }
  | { readonly type: 'game_over'; readonly score: number; readonly reason: 'wall' | 'self' }
  | { readonly type: 'won'; readonly score: number };

export interface GameState {
  readonly cols: number;
  readonly rows: number;
  mode: WallMode;
  difficulty: Difficulty;
  snake: Cell[];
  occupancy: Uint8Array;
  dir: Direction;
  queue: Direction[];
  food: Cell | null;
  bonus: BonusFruit | null;
  score: number;
  foodsEaten: number;
  tickMs: number;
  status: GameStatus;
  rng: () => number;
}

export interface GameOptions {
  cols?: number;
  rows?: number;
  mode?: WallMode;
  difficulty?: Difficulty;
  seed?: number;
}
