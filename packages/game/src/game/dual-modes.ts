import { DOS_MUNDOS_ROCKS_PER_WORLD, SOL_Y_LUNA_START_LEN } from '@snake-juego/shared/constants';
import { cellIndex, spawnFreeCell } from './food';
import { resolveCell, stepCell } from './rules';
import { type Cell, type Direction, type GameEvent, type GameState } from './types';

function cellsEqual(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

export function oppositeDir(dir: Direction): Direction {
  switch (dir) {
    case 'up':
      return 'down';
    case 'down':
      return 'up';
    case 'left':
      return 'right';
    case 'right':
      return 'left';
  }
}

export function initDualModeState(state: GameState, blocked: () => Uint8Array): void {
  if (state.gameMode === 'dos_mundos') {
    state.worldPhase = 'day';
    state.dayObstacles = [];
    state.nightObstacles = [];
    const seen = new Set<string>(state.snake.map((c) => `${c.x},${c.y}`));
    if (state.food) seen.add(`${state.food.x},${state.food.y}`);

    const spawnRock = (target: Cell[]) => {
      const candidate = spawnFreeCell(state.cols, state.rows, blocked(), null, state.rng);
      if (candidate && !seen.has(`${candidate.x},${candidate.y}`)) {
        seen.add(`${candidate.x},${candidate.y}`);
        target.push(candidate);
      }
    };

    for (let i = 0; i < DOS_MUNDOS_ROCKS_PER_WORLD; i++) spawnRock(state.dayObstacles);
    for (let i = 0; i < DOS_MUNDOS_ROCKS_PER_WORLD; i++) spawnRock(state.nightObstacles);
  }

  if (state.gameMode === 'sol_y_luna') {
    const mirrorHeadX = Math.max(2, state.cols - 4);
    const midY = Math.floor(state.rows / 2);
    const luna: Cell[] = [];
    for (let i = 0; i < SOL_Y_LUNA_START_LEN; i++) {
      luna.push({ x: Math.min(state.cols - 1, mirrorHeadX + i), y: midY });
    }
    state.lunaSnake = luna;
    state.lunaDir = oppositeDir(state.dir);
    if (state.food && luna.some((c) => cellsEqual(c, state.food!))) {
      state.food = spawnFreeCell(state.cols, state.rows, blocked(), null, state.rng);
    }
  }
}

export function getActiveDimensionRocks(state: GameState): readonly Cell[] {
  if (state.gameMode !== 'dos_mundos') return [];
  return state.worldPhase === 'day' ? state.dayObstacles : state.nightObstacles;
}

export function toggleDimensionWorld(state: GameState, events: GameEvent[]): void {
  if (state.gameMode !== 'dos_mundos') return;
  state.worldPhase = state.worldPhase === 'day' ? 'night' : 'day';
  events.push({ type: 'swap' });
}

export function peekLunaNextCell(state: GameState): Cell | null {
  if (state.gameMode !== 'sol_y_luna' || state.lunaSnake.length === 0) {
    return null;
  }
  const lunaDir = oppositeDir(state.dir);
  return resolveCell(stepCell(state.lunaSnake[0]!, lunaDir), state.cols, state.rows, state.mode);
}

export interface LunaEvalResult {
  readonly outcome: 'ok' | 'wall' | 'clash';
  readonly lunaNext: Cell | null;
  readonly lunaDir: Direction;
}

export function evaluateLunaStep(
  state: GameState,
  prevHead: Cell,
  nextHead: Cell,
  growBoth: boolean,
): LunaEvalResult {
  const lunaDir = oppositeDir(state.dir);
  if (state.gameMode !== 'sol_y_luna' || state.lunaSnake.length === 0) {
    return { outcome: 'ok', lunaNext: null, lunaDir };
  }

  const lunaHead = state.lunaSnake[0]!;
  const lunaNext = resolveCell(stepCell(lunaHead, lunaDir), state.cols, state.rows, state.mode);
  if (lunaNext === null) {
    return { outcome: 'wall', lunaNext: null, lunaDir };
  }

  const lunaBody = growBoth ? state.lunaSnake : state.lunaSnake.slice(0, -1);
  const solTail = state.snake[state.snake.length - 1];
  const hitSolHeadOn = cellsEqual(lunaNext, prevHead) && cellsEqual(nextHead, lunaHead);
  const hitSolNext = cellsEqual(lunaNext, nextHead);
  const hitSolBody =
    state.occupancy[cellIndex(lunaNext, state.cols)] === 1 &&
    (growBoth || !solTail || !cellsEqual(lunaNext, solTail));
  const solHitLuna = lunaBody.some((c) => cellsEqual(c, nextHead));
  const lunaSelfHit = lunaBody.some((c) => cellsEqual(c, lunaNext));

  if (hitSolHeadOn || hitSolNext || hitSolBody || solHitLuna || lunaSelfHit) {
    return { outcome: 'clash', lunaNext, lunaDir };
  }

  return { outcome: 'ok', lunaNext, lunaDir };
}

export function commitLunaStep(state: GameState, step: LunaEvalResult, growBoth: boolean): void {
  if (state.gameMode !== 'sol_y_luna' || !step.lunaNext) return;
  state.lunaDir = step.lunaDir;
  state.lunaSnake.unshift(step.lunaNext);
  if (!growBoth) {
    state.lunaSnake.pop();
  }
}
