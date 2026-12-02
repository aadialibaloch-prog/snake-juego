import { type Direction, MAX_QUEUE_SIZE } from './types';

const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export function isOpposite(a: Direction, b: Direction): boolean {
  return OPPOSITE[a] === b;
}

/**
 * Enqueues a direction change if it differs from and is not opposite to
 * the last queued direction (or current direction when empty). Max 2 entries.
 */
export function enqueueDirection(
  queue: Direction[],
  currentDir: Direction,
  nextDir: Direction,
): boolean {
  if (queue.length >= MAX_QUEUE_SIZE) {
    return false;
  }
  const refDir = queue.length > 0 ? queue[queue.length - 1]! : currentDir;
  if (nextDir === refDir || isOpposite(nextDir, refDir)) {
    return false;
  }
  queue.push(nextDir);
  return true;
}

/**
 * Consumes the next valid non-opposite direction from the queue, or returns currentDir.
 */
export function consumeDirection(queue: Direction[], currentDir: Direction): Direction {
  while (queue.length > 0) {
    const next = queue.shift()!;
    if (!isOpposite(next, currentDir)) {
      return next;
    }
  }
  return currentDir;
}
