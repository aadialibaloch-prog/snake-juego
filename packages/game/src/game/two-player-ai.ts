import { isOpposite } from './input-queue';
import { resolveCell, stepCell } from './rules';
import { type TwoPlayerState } from './two-player';
import { type Cell, type Direction } from './types';

export type CpuDifficulty = 'facil' | 'normal' | 'dificil';

const DIRS: readonly Direction[] = ['up', 'down', 'left', 'right'];

function isSafeCell(cell: Cell | null, state: TwoPlayerState): boolean {
  if (!cell) return false;
  for (const c of state.p1.body.slice(0, -1)) {
    if (c.x === cell.x && c.y === cell.y) return false;
  }
  for (const c of state.p2.body.slice(0, -1)) {
    if (c.x === cell.x && c.y === cell.y) return false;
  }
  return true;
}

function countFreeNeighbors(cell: Cell, state: TwoPlayerState): number {
  let count = 0;
  for (const d of DIRS) {
    const nb = resolveCell(stepCell(cell, d), state.cols, state.rows, 'walls');
    if (isSafeCell(nb, state)) count += 1;
  }
  return count;
}

/**
 * Computes a fair next direction for Player 2 when playing against the computer,
 * strictly obeying the same collision and non-reversal rules as a human player.
 */
export function chooseCpuDirection(
  state: TwoPlayerState,
  level: CpuDifficulty,
  rng: () => number = state.rng,
): Direction {
  const head = state.p2.body[0]!;
  const currentDir = state.p2.dir;
  const legal = DIRS.filter((d) => !isOpposite(d, currentDir));

  const safeCandidates = legal
    .map((dir) => {
      const next = resolveCell(stepCell(head, dir), state.cols, state.rows, 'walls');
      return { dir, next, safe: isSafeCell(next, state) };
    })
    .filter((c) => c.safe);

  if (safeCandidates.length === 0) {
    return currentDir;
  }

  // Easy: mostly avoids immediate wall/body crashes, picks randomly occasionally
  if (level === 'facil') {
    if (rng() < 0.45) {
      return safeCandidates[Math.floor(rng() * safeCandidates.length)]!.dir;
    }
  }

  const target = state.food;
  let bestDir = safeCandidates[0]!.dir;
  let bestScore = -Infinity;

  for (const cand of safeCandidates) {
    const c = cand.next!;
    let score = 0;
    if (target) {
      const dist = Math.abs(c.x - target.x) + Math.abs(c.y - target.y);
      score -= dist * 10;
    }
    if (level === 'dificil') {
      // Look ahead 1 step to avoid dead-end corridors and head-on traps
      score += countFreeNeighbors(c, state) * 6;
      const p1Next = resolveCell(
        stepCell(state.p1.body[0]!, state.p1.dir),
        state.cols,
        state.rows,
        'walls',
      );
      if (p1Next && p1Next.x === c.x && p1Next.y === c.y) {
        score -= 50;
      }
    } else if (level === 'normal') {
      score += countFreeNeighbors(c, state) * 2;
    }
    if (cand.dir === currentDir) score += 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestDir = cand.dir;
    }
  }

  return bestDir;
}
