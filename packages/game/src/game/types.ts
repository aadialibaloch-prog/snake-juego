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
export type MapSize = 'small' | 'normal' | 'large';
export type FoodCount = 1 | 3 | 5;

export type GameModeId =
  | 'clasico'
  | 'sin_paredes'
  | 'ladrillos'
  | 'portales'
  | 'dos_bocas'
  | 'banquete'
  | 'fruta_maldita'
  | 'cueva'
  | 'almacen'
  | 'mariposas'
  | 'fantasma'
  | 'llaves'
  | 'estatuas'
  | 'contrarreloj'
  | 'zen'
  | 'caos'
  | 'bombas'
  | 'imanes'
  | 'fruta_magica'
  | 'hielo'
  | 'dos_mundos'
  | 'sol_y_luna';

export const MAP_DIMENSIONS: Record<MapSize, { readonly cols: number; readonly rows: number }> = {
  small: { cols: 10, rows: 9 },
  normal: { cols: 15, rows: 15 },
  large: { cols: 21, rows: 19 },
};

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export interface BonusFruit {
  readonly cell: Cell;
  remainingMs: number;
}

export interface PortalPair {
  readonly a: Cell;
  readonly b: Cell;
}

export interface BombItem {
  readonly cell: Cell;
  armTicks: number;
  fuseTicks: number;
}

export type MagicSpell = 'shield' | 'mini' | 'feast';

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
  | { readonly type: 'portal'; readonly to: Cell }
  | { readonly type: 'swap' }
  | { readonly type: 'poison'; readonly score: number }
  | { readonly type: 'key_collect' }
  | { readonly type: 'chest_open'; readonly score: number }
  | { readonly type: 'crate_goal'; readonly score: number }
  | { readonly type: 'boom' }
  | { readonly type: 'bomb_defuse' }
  | { readonly type: 'magnet_pull' }
  | { readonly type: 'spell_cast'; readonly score: number; readonly spell: MagicSpell }
  | { readonly type: 'ice_chill'; readonly score: number }
  | { readonly type: 'pause' }
  | { readonly type: 'resume' }
  | {
      readonly type: 'game_over';
      readonly score: number;
      readonly reason: 'wall' | 'self' | 'obstacle' | 'time';
    }
  | { readonly type: 'won'; readonly score: number };

export interface GameState {
  readonly cols: number;
  readonly rows: number;
  mode: WallMode;
  gameMode: GameModeId;
  foodCount: FoodCount;
  difficulty: Difficulty;
  snake: Cell[];
  occupancy: Uint8Array;
  dir: Direction;
  queue: Direction[];
  food: Cell | null;
  extraFoods: Cell[];
  bonus: BonusFruit | null;
  obstacles: Cell[];
  poisonFood: Cell | null;
  portals: PortalPair | null;
  crates: Cell[];
  pads: Cell[];
  keyCell: Cell | null;
  chestCell: Cell | null;
  hasKey: boolean;
  bombs: BombItem[];
  spellOrbs: Cell[];
  iceGems: Cell[];
  shieldTicks: number;
  freezeTicks: number;
  activeSpell: MagicSpell | null;
  worldPhase: 'day' | 'night';
  dayObstacles: Cell[];
  nightObstacles: Cell[];
  lunaSnake: Cell[];
  lunaDir: Direction;
  timeRemainingMs: number | null;
  poisonedUntilTick: number;
  tickCount: number;
  score: number;
  foodsEaten: number;
  tickMs: number;
  status: GameStatus;
  activeSeed: number;
  rng: () => number;
}

export interface GameOptions {
  cols?: number;
  rows?: number;
  mode?: WallMode;
  gameMode?: GameModeId;
  foodCount?: FoodCount;
  difficulty?: Difficulty;
  seed?: number;
}
