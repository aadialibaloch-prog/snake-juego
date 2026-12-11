export const GAME_VERSION = '2.1.0';
export const VERIFIED_DATE = '2026-12-11';

export const GRID_COLS = 15;
export const GRID_ROWS = 15;
export const TOTAL_CELLS = GRID_COLS * GRID_ROWS;
export const INITIAL_SNAKE_LENGTH = 3;
export const MAX_NORMAL_APPLES = TOTAL_CELLS - INITIAL_SNAKE_LENGTH;

export const FOOD_POINTS = 1;
export const BONUS_EVERY_FOODS = 7;
export const BONUS_DURATION_MS = 6000;
export const BONUS_POINTS = 5;

export const SPEED_STEP_FOODS = 5;
export const SPEED_STEP_MS = 4;

export const MODE_DIFFICULTY_SPEEDS = {
  calm: { baseMs: 180, floorMs: 100, label: 'Tranquilo' },
  normal: { baseMs: 140, floorMs: 70, label: 'Normal' },
  fast: { baseMs: 100, floorMs: 70, label: 'Rápido' },
} as const;

export const BOARD_DIMENSIONS = {
  small: { cols: 10, rows: 9, label: '10×9' },
  normal: { cols: 15, rows: 15, label: '15×15' },
  large: { cols: 21, rows: 19, label: '21×19' },
} as const;

export const CONTRARRELOJ_START_SECONDS = 60;
export const CONTRARRELOJ_BONUS_SECONDS = 3;

export const BOMBS_INITIAL_COUNT = 2;
export const BOMBS_SPAWN_EVERY_FOODS = 3;
export const BOMBS_ARM_TICKS = 4;
export const BOMBS_FUSE_TICKS = 24;

export const LLAVES_CHEST_POINTS = 5;
export const POISON_PENALTY_POINTS = 2;
export const POISON_ZIGZAG_TICKS = 28;
export const MAGIC_ORB_POINTS = 2;
export const MAGIC_SPELL_DURATION_TICKS = 36;
export const ICE_GEM_POINTS = 2;
export const ICE_CHILL_TICKS = 28;
export const MAGNET_PULL_RADIUS = 4;
export const CAVE_BASE_LIGHT_RADIUS = 3;
export const CAVE_MAX_LIGHT_RADIUS = 7;
export const BANQUETE_TOTAL_FRUITS = 4;
export const DOS_MUNDOS_ROCKS_PER_WORLD = 5;
export const SOL_Y_LUNA_START_LEN = 3;

export const SITE_BUDGETS = {
  contentMaxTransferBytes: 60 * 1024,
  contentMaxJsBytes: 10 * 1024,
  contentMaxHeroImageBytes: 40 * 1024,
  contentMaxGameplayImageBytes: 35 * 1024,
  contentMaxAftermathImageBytes: 25 * 1024,
  contentMaxDiagramSvgBytes: 6 * 1024,
  contentMaxFontBytes: 15 * 1024,
  gameMaxInitialBytes: 100 * 1024,
  gameMaxCoreJsBytes: 40 * 1024,
  gameMaxLazyJsBytes: 35 * 1024,
  gameMaxCssBytes: 8 * 1024,
  metaTitleMaxChars: 60,
  metaDescMaxChars: 155,
  minLighthouseScore: 95,
} as const;
