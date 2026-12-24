import { enqueueDirection, isOpposite } from './input-queue';
import { mulberry32, nextInt } from './rng';
import { resolveCell, stepCell } from './rules';
import { selectGameSeed } from './seed';
import { type Cell, type Direction } from './types';

export type TwoPlayerOutcome = 'none' | 'p1' | 'p2' | 'draw';

export interface TwoPlayerSnake {
  body: Cell[];
  dir: Direction;
  queue: Direction[];
  score: number;
  wins: number;
}

export interface TwoPlayerState {
  cols: number;
  rows: number;
  bestOf: 1 | 3;
  round: number;
  tickMs: number;
  status: 'READY' | 'PLAYING' | 'PAUSED' | 'ROUND_OVER' | 'MATCH_OVER';
  outcome: TwoPlayerOutcome;
  outcomeReason: string;
  p1: TwoPlayerSnake;
  p2: TwoPlayerSnake;
  food: Cell | null;
  rng: () => number;
}

function buildP1Start(rows: number): Cell[] {
  const y = Math.max(1, Math.floor(rows / 4));
  return [
    { x: 4, y },
    { x: 3, y },
    { x: 2, y },
  ];
}

function buildP2Start(cols: number, rows: number): Cell[] {
  const y = Math.min(rows - 2, rows - 1 - Math.floor(rows / 4));
  return [
    { x: cols - 5, y },
    { x: cols - 4, y },
    { x: cols - 3, y },
  ];
}

function spawnSharedFood(
  cols: number,
  rows: number,
  p1: readonly Cell[],
  p2: readonly Cell[],
  rng: () => number,
): Cell | null {
  const occupied = new Set<string>();
  for (const c of p1) occupied.add(`${c.x},${c.y}`);
  for (const c of p2) occupied.add(`${c.x},${c.y}`);
  const free: Cell[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[nextInt(rng, free.length)]!;
}

export function createTwoPlayerState(
  options: {
    cols?: number;
    rows?: number;
    bestOf?: 1 | 3;
    tickMs?: number;
    seed?: number;
  } = {},
): TwoPlayerState {
  const cols = options.cols ?? 19;
  const rows = options.rows ?? 15;
  const bestOf = options.bestOf ?? 3;
  const tickMs = options.tickMs ?? 150;
  const seed = options.seed ?? selectGameSeed({ kind: 'normal' });
  const rng = mulberry32(seed);
  const p1Body = buildP1Start(rows);
  const p2Body = buildP2Start(cols, rows);
  return {
    cols,
    rows,
    bestOf,
    round: 1,
    tickMs,
    status: 'READY',
    outcome: 'none',
    outcomeReason: '',
    p1: { body: p1Body, dir: 'right', queue: [], score: 0, wins: 0 },
    p2: { body: p2Body, dir: 'left', queue: [], score: 0, wins: 0 },
    food: spawnSharedFood(cols, rows, p1Body, p2Body, rng),
    rng,
  };
}

export function queueP1Input(state: TwoPlayerState, dir: Direction): void {
  if (state.status !== 'PLAYING' && state.status !== 'READY') return;
  enqueueDirection(state.p1.queue, state.p1.dir, dir);
}

export function queueP2Input(state: TwoPlayerState, dir: Direction): void {
  if (state.status !== 'PLAYING' && state.status !== 'READY') return;
  enqueueDirection(state.p2.queue, state.p2.dir, dir);
}

export function resetTwoPlayerRound(state: TwoPlayerState, seed?: number): void {
  const freshRng = mulberry32(seed ?? selectGameSeed({ kind: 'normal' }));
  state.rng = freshRng;
  state.p1.body = buildP1Start(state.rows);
  state.p1.dir = 'right';
  state.p1.queue = [];
  state.p1.score = 0;

  state.p2.body = buildP2Start(state.cols, state.rows);
  state.p2.dir = 'left';
  state.p2.queue = [];
  state.p2.score = 0;

  state.food = spawnSharedFood(state.cols, state.rows, state.p1.body, state.p2.body, state.rng);
  state.outcome = 'none';
  state.outcomeReason = '';
  if (state.status === 'MATCH_OVER') {
    state.round = 1;
    state.p1.wins = 0;
    state.p2.wins = 0;
  } else {
    state.round += 1;
  }
  state.status = 'PLAYING';
}

export function stepTwoPlayerTick(state: TwoPlayerState): TwoPlayerOutcome {
  if (state.status !== 'PLAYING') return 'none';

  const nextDir1 = state.p1.queue.shift();
  if (nextDir1 && !isOpposite(nextDir1, state.p1.dir)) state.p1.dir = nextDir1;
  const nextDir2 = state.p2.queue.shift();
  if (nextDir2 && !isOpposite(nextDir2, state.p2.dir)) state.p2.dir = nextDir2;

  const head1 = state.p1.body[0]!;
  const head2 = state.p2.body[0]!;
  const next1 = resolveCell(stepCell(head1, state.p1.dir), state.cols, state.rows, 'walls');
  const next2 = resolveCell(stepCell(head2, state.p2.dir), state.cols, state.rows, 'walls');

  const eat1 = Boolean(next1 && state.food && next1.x === state.food.x && next1.y === state.food.y);
  const eat2 = Boolean(next2 && state.food && next2.x === state.food.x && next2.y === state.food.y);

  const p1BodyCheck = eat1 ? state.p1.body : state.p1.body.slice(0, -1);
  const p2BodyCheck = eat2 ? state.p2.body : state.p2.body.slice(0, -1);

  const p1Wall = next1 === null;
  const p2Wall = next2 === null;
  const p1Self = Boolean(next1 && p1BodyCheck.some((c) => c.x === next1.x && c.y === next1.y));
  const p2Self = Boolean(next2 && p2BodyCheck.some((c) => c.x === next2.x && c.y === next2.y));
  const p1HitOpp = Boolean(next1 && p2BodyCheck.some((c) => c.x === next1.x && c.y === next1.y));
  const p2HitOpp = Boolean(next2 && p1BodyCheck.some((c) => c.x === next2.x && c.y === next2.y));

  const headSame = Boolean(next1 && next2 && next1.x === next2.x && next1.y === next2.y);
  const headSwap = Boolean(
    next1 &&
    next2 &&
    next1.x === head2.x &&
    next1.y === head2.y &&
    next2.x === head1.x &&
    next2.y === head1.y,
  );

  const p1Dead = p1Wall || p1Self || p1HitOpp || headSame || headSwap;
  const p2Dead = p2Wall || p2Self || p2HitOpp || headSame || headSwap;

  if (p1Dead || p2Dead) {
    if (p1Dead && p2Dead) {
      state.outcome = 'draw';
      state.outcomeReason =
        headSame || headSwap ? 'Choque frontal simultáneo' : 'Colisión simultánea';
    } else if (p1Dead) {
      state.outcome = 'p2';
      state.p2.wins += 1;
      state.outcomeReason = p1Wall
        ? 'Jugador 1 chocó contra la pared'
        : p1Self
          ? 'Jugador 1 se mordió a sí mismo'
          : 'Jugador 1 chocó contra Jugador 2';
    } else {
      state.outcome = 'p1';
      state.p1.wins += 1;
      state.outcomeReason = p2Wall
        ? 'Jugador 2 chocó contra la pared'
        : p2Self
          ? 'Jugador 2 se mordió a sí mismo'
          : 'Jugador 2 chocó contra Jugador 1';
    }
    const targetWins = state.bestOf === 3 ? 2 : 1;
    state.status =
      state.p1.wins >= targetWins || state.p2.wins >= targetWins ? 'MATCH_OVER' : 'ROUND_OVER';
    return state.outcome;
  }

  state.p1.body = eat1 ? [next1!, ...state.p1.body] : [next1!, ...state.p1.body.slice(0, -1)];
  state.p2.body = eat2 ? [next2!, ...state.p2.body] : [next2!, ...state.p2.body.slice(0, -1)];

  if (eat1) state.p1.score += 1;
  if (eat2) state.p2.score += 1;
  if (eat1 || eat2) {
    state.food = spawnSharedFood(state.cols, state.rows, state.p1.body, state.p2.body, state.rng);
  }
  return 'none';
}
