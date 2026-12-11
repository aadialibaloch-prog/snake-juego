import {
  type Cell,
  DIFFICULTY_CONFIG,
  type Difficulty,
  type Direction,
  SPEED_STEP_FOODS,
  SPEED_STEP_MS,
  type WallMode,
} from './types';

export function computeTickMs(difficulty: Difficulty, foodsEaten: number): number {
  const { baseMs, floorMs } = DIFFICULTY_CONFIG[difficulty];
  const reduction = SPEED_STEP_MS * Math.floor(foodsEaten / SPEED_STEP_FOODS);
  return Math.max(floorMs, baseMs - reduction);
}

export function stepCell(head: Cell, dir: Direction): Cell {
  switch (dir) {
    case 'up':
      return { x: head.x, y: head.y - 1 };
    case 'down':
      return { x: head.x, y: head.y + 1 };
    case 'left':
      return { x: head.x - 1, y: head.y };
    case 'right':
      return { x: head.x + 1, y: head.y };
  }
}

export function resolveCell(cell: Cell, cols: number, rows: number, mode: WallMode): Cell | null {
  if (mode === 'walls') {
    if (cell.x < 0 || cell.x >= cols || cell.y < 0 || cell.y >= rows) {
      return null;
    }
    return cell;
  }

  return {
    x: ((cell.x % cols) + cols) % cols,
    y: ((cell.y % rows) + rows) % rows,
  };
}
