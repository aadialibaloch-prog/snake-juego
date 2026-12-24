import { type Direction } from '../game/types';

/** Smallest swipe distance (CSS px) that can register a turn, even on tiny boards. */
export const SWIPE_MIN_PX = 14;
/** Largest swipe distance (CSS px) ever required, even on tablet-sized boards. */
export const SWIPE_MAX_PX = 24;
/** Swipe threshold as a fraction of the board's shortest side. */
export const SWIPE_BOARD_RATIO = 0.045;
/** The dominant axis must travel this many times further than the other axis. */
export const AXIS_LOCK_RATIO = 1.25;
/** Past threshold × this factor an ambiguous (diagonal) swipe commits to its dominant axis. */
export const FORCE_COMMIT_FACTOR = 1.75;
/** A touch shorter than this (ms) that barely moves is treated as a tap. */
export const TAP_MAX_MS = 250;
/** Maximum finger travel (CSS px) that still counts as a tap. */
export const TAP_SLOP_PX = 10;
/** Fallback threshold used before the board has been measured. */
export const DEFAULT_SWIPE_THRESHOLD_PX = 24;

/**
 * Scales the swipe threshold with the rendered board so a 280px foldable cover screen
 * and a 540px tablet board feel equally responsive.
 */
export function computeSwipeThreshold(boardShortSidePx: number): number {
  if (!Number.isFinite(boardShortSidePx) || boardShortSidePx <= 0) {
    return DEFAULT_SWIPE_THRESHOLD_PX;
  }
  const scaled = boardShortSidePx * SWIPE_BOARD_RATIO;
  return Math.round(Math.min(SWIPE_MAX_PX, Math.max(SWIPE_MIN_PX, scaled)));
}

/**
 * Classifies a finger displacement into a direction, or null when the movement is still
 * too short or too diagonal to be confident. Very long ambiguous movements commit to the
 * dominant axis so sloppy arcs never feel "dead".
 */
export function classifySwipe(
  dx: number,
  dy: number,
  threshold: number,
  axisRatio = AXIS_LOCK_RATIO,
): Direction | null {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const major = Math.max(absX, absY);
  const minor = Math.min(absX, absY);
  if (major < threshold) {
    return null;
  }
  if (major < minor * axisRatio && major < threshold * FORCE_COMMIT_FACTOR) {
    return null;
  }
  if (absX >= absY) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

export type GestureOutcome = 'tap' | 'swipe' | 'none';

export interface SwipeRecognizer {
  begin(x: number, y: number, timeMs: number): void;
  /** Returns a new direction when the gesture commits to one, otherwise null. */
  move(x: number, y: number): Direction | null;
  end(x: number, y: number, timeMs: number): GestureOutcome;
  cancel(): void;
  isActive(): boolean;
}

/**
 * Stateful gesture recogniser. Supports several turns in one continuous gesture
 * (e.g. an "L" shape) by re-anchoring after every committed segment, and suppresses
 * repeats of the direction that was just emitted.
 */
export function createSwipeRecognizer(
  getThreshold: () => number = () => DEFAULT_SWIPE_THRESHOLD_PX,
): SwipeRecognizer {
  let active = false;
  let originX = 0;
  let originY = 0;
  let anchorX = 0;
  let anchorY = 0;
  let startMs = 0;
  let maxTravel = 0;
  let swiped = false;
  let lastDir: Direction | null = null;

  const track = (x: number, y: number): void => {
    maxTravel = Math.max(maxTravel, Math.hypot(x - originX, y - originY));
  };

  return {
    begin(x, y, timeMs): void {
      active = true;
      originX = anchorX = x;
      originY = anchorY = y;
      startMs = timeMs;
      maxTravel = 0;
      swiped = false;
      lastDir = null;
    },

    move(x, y): Direction | null {
      if (!active) {
        return null;
      }
      track(x, y);
      const dir = classifySwipe(x - anchorX, y - anchorY, getThreshold());
      if (dir === null) {
        return null;
      }
      anchorX = x;
      anchorY = y;
      swiped = true;
      if (dir === lastDir) {
        return null;
      }
      lastDir = dir;
      return dir;
    },

    end(x, y, timeMs): GestureOutcome {
      if (!active) {
        return 'none';
      }
      active = false;
      track(x, y);
      if (swiped) {
        return 'swipe';
      }
      if (timeMs - startMs <= TAP_MAX_MS && maxTravel <= TAP_SLOP_PX) {
        return 'tap';
      }
      return 'none';
    },

    cancel(): void {
      active = false;
    },

    isActive(): boolean {
      return active;
    },
  };
}
