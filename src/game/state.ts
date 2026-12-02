import { cellIndex, cellsEqual, spawnFreeCell } from './food';
import { consumeDirection, enqueueDirection, isOpposite } from './input-queue';
import { mulberry32 } from './rng';
import { computeTickMs, resolveCell, stepCell } from './rules';
import {
  BONUS_DURATION_MS,
  BONUS_EVERY_FOODS,
  BONUS_POINTS,
  type Cell,
  type Direction,
  FOOD_POINTS,
  GRID_SIZE,
  type GameEvent,
  type GameOptions,
  type GameState,
} from './types';

const DEFAULT_SEED = 0x534e414b;

function buildInitialSnake(cols: number, rows: number): Cell[] {
  const y = Math.floor(rows / 2);
  const headX = Math.max(2, Math.floor(cols / 4) + 1);
  return [
    { x: headX, y },
    { x: headX - 1, y },
    { x: headX - 2, y },
  ];
}

function buildOccupancy(cols: number, rows: number, snake: readonly Cell[]): Uint8Array {
  const occupancy = new Uint8Array(cols * rows);
  for (const segment of snake) {
    occupancy[cellIndex(segment, cols)] = 1;
  }
  return occupancy;
}

export function createGameState(options: GameOptions = {}): GameState {
  const cols = options.cols ?? GRID_SIZE;
  const rows = options.rows ?? GRID_SIZE;
  const mode = options.mode ?? 'walls';
  const difficulty = options.difficulty ?? 'normal';
  const rng = mulberry32(options.seed ?? DEFAULT_SEED);

  const snake = buildInitialSnake(cols, rows);
  const occupancy = buildOccupancy(cols, rows, snake);
  const food = spawnFreeCell(cols, rows, occupancy, null, rng);

  return {
    cols,
    rows,
    mode,
    difficulty,
    snake,
    occupancy,
    dir: 'right',
    queue: [],
    food,
    bonus: null,
    score: 0,
    foodsEaten: 0,
    tickMs: computeTickMs(difficulty, 0),
    status: 'READY',
    rng,
  };
}

export function startGame(state: GameState, initialDir?: Direction): GameEvent[] {
  if (state.status !== 'READY') {
    return [];
  }
  if (initialDir !== undefined && !isOpposite(initialDir, state.dir)) {
    state.dir = initialDir;
  }
  state.status = 'PLAYING';
  return [{ type: 'start' }];
}

export function pauseGame(state: GameState): GameEvent[] {
  if (state.status !== 'PLAYING') {
    return [];
  }
  state.status = 'PAUSED';
  return [{ type: 'pause' }];
}

export function resumeGame(state: GameState): GameEvent[] {
  if (state.status !== 'PAUSED') {
    return [];
  }
  state.status = 'PLAYING';
  return [{ type: 'resume' }];
}

export function restartGame(state: GameState, options: GameOptions = {}): GameEvent[] {
  const fresh = createGameState({
    cols: options.cols ?? state.cols,
    rows: options.rows ?? state.rows,
    mode: options.mode ?? state.mode,
    difficulty: options.difficulty ?? state.difficulty,
    seed: options.seed ?? DEFAULT_SEED,
  });

  state.mode = fresh.mode;
  state.difficulty = fresh.difficulty;
  state.snake = fresh.snake;
  state.occupancy = fresh.occupancy;
  state.dir = fresh.dir;
  state.queue = [];
  state.food = fresh.food;
  state.bonus = null;
  state.score = 0;
  state.foodsEaten = 0;
  state.tickMs = fresh.tickMs;
  state.rng = fresh.rng;
  state.status = 'PLAYING';

  return [{ type: 'start' }];
}

export function queueInput(state: GameState, dir: Direction): boolean {
  if (state.status !== 'PLAYING') {
    return false;
  }
  return enqueueDirection(state.queue, state.dir, dir);
}

export function stepTick(state: GameState): GameEvent[] {
  if (state.status !== 'PLAYING') {
    return [];
  }

  const events: GameEvent[] = [];
  state.dir = consumeDirection(state.queue, state.dir);

  const rawHead = stepCell(state.snake[0]!, state.dir);
  const nextHead = resolveCell(rawHead, state.cols, state.rows, state.mode);
  if (nextHead === null) {
    state.status = 'GAME_OVER';
    events.push({ type: 'game_over', score: state.score, reason: 'wall' });
    return events;
  }

  const ateFood = state.food !== null && cellsEqual(nextHead, state.food);
  const tail = state.snake[state.snake.length - 1]!;
  const nextHeadIdx = cellIndex(nextHead, state.cols);
  const hittingTailWhileMoving = !ateFood && cellsEqual(nextHead, tail);

  if (state.occupancy[nextHeadIdx] === 1 && !hittingTailWhileMoving) {
    state.status = 'GAME_OVER';
    events.push({ type: 'game_over', score: state.score, reason: 'self' });
    return events;
  }

  if (!ateFood) {
    const removedTail = state.snake.pop()!;
    state.occupancy[cellIndex(removedTail, state.cols)] = 0;
  }

  state.snake.unshift(nextHead);
  state.occupancy[nextHeadIdx] = 1;

  if (state.bonus !== null) {
    if (cellsEqual(nextHead, state.bonus.cell)) {
      state.score += BONUS_POINTS;
      state.bonus = null;
      events.push({ type: 'bonus_eat', score: state.score });
    } else {
      state.bonus.remainingMs -= state.tickMs;
      if (state.bonus.remainingMs <= 0) {
        state.bonus = null;
        events.push({ type: 'bonus_expire' });
      }
    }
  }

  if (ateFood) {
    state.score += FOOD_POINTS;
    state.foodsEaten += 1;
    state.tickMs = computeTickMs(state.difficulty, state.foodsEaten);
    events.push({ type: 'eat', score: state.score, foodsEaten: state.foodsEaten });

    if (state.snake.length === state.cols * state.rows) {
      state.food = null;
      state.bonus = null;
      state.status = 'WON';
      events.push({ type: 'won', score: state.score });
      return events;
    }

    state.food = spawnFreeCell(
      state.cols,
      state.rows,
      state.occupancy,
      state.bonus?.cell ?? null,
      state.rng,
    );

    if (state.foodsEaten % BONUS_EVERY_FOODS === 0 && state.bonus === null) {
      const bonusCell = spawnFreeCell(
        state.cols,
        state.rows,
        state.occupancy,
        state.food,
        state.rng,
      );
      if (bonusCell !== null) {
        state.bonus = { cell: bonusCell, remainingMs: BONUS_DURATION_MS };
        events.push({ type: 'bonus_spawn', cell: bonusCell });
      }
    }
  }

  return events;
}
