import { nextInt } from './rng';
import { type Cell } from './types';

export function cellIndex(cell: Cell, cols: number): number {
  return cell.y * cols + cell.x;
}

export function cellsEqual(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

/**
 * Picks a random free cell not occupied by the snake or an optional excluded cell.
 */
export function spawnFreeCell(
  cols: number,
  rows: number,
  occupancy: Uint8Array,
  exclude: Cell | null,
  rng: () => number,
): Cell | null {
  const total = cols * rows;
  const excludeIdx = exclude ? cellIndex(exclude, cols) : -1;

  let freeCount = 0;
  for (let i = 0; i < total; i++) {
    if (occupancy[i] === 0 && i !== excludeIdx) {
      freeCount++;
    }
  }

  if (freeCount === 0) {
    return null;
  }

  let target = nextInt(rng, freeCount);
  for (let i = 0; i < total; i++) {
    if (occupancy[i] === 0 && i !== excludeIdx) {
      if (target === 0) {
        return { x: i % cols, y: Math.floor(i / cols) };
      }
      target--;
    }
  }

  return null;
}
