import { type Direction } from '../game/types';

export const SWIPE_THRESHOLD_PX = 24;

const KEY_TO_DIR: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  W: 'up',
  s: 'down',
  S: 'down',
  a: 'left',
  A: 'left',
  d: 'right',
  D: 'right',
};

export function mapKeyToDirection(key: string): Direction | null {
  return KEY_TO_DIR[key] ?? null;
}

export function resolveSwipeDirection(
  dx: number,
  dy: number,
  threshold = SWIPE_THRESHOLD_PX,
): Direction | null {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < threshold && absY < threshold) {
    return null;
  }
  if (absX >= absY) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

export interface InputHandlers {
  isBlocked(): boolean;
  onDirection(dir: Direction): void;
  onActionKey(): void;
  onPauseKey(): void;
}

export function attachInputListeners(
  swipeTarget: HTMLElement,
  handlers: InputHandlers,
): () => void {
  let activePointerId: number | null = null;
  let startX = 0;
  let startY = 0;

  const onKeyDown = (e: KeyboardEvent): void => {
    if (handlers.isBlocked()) {
      return;
    }
    const dir = mapKeyToDirection(e.key);
    if (dir !== null) {
      e.preventDefault();
      handlers.onDirection(dir);
      return;
    }
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      e.preventDefault();
      handlers.onPauseKey();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'SELECT')) {
        return;
      }
      e.preventDefault();
      handlers.onActionKey();
    }
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (handlers.isBlocked()) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (activePointerId !== e.pointerId) {
      return;
    }
    const dir = resolveSwipeDirection(e.clientX - startX, e.clientY - startY);
    if (dir !== null) {
      handlers.onDirection(dir);
      startX = e.clientX;
      startY = e.clientY;
    }
  };

  const onPointerUp = (e: PointerEvent): void => {
    if (activePointerId === e.pointerId) {
      activePointerId = null;
    }
  };

  const onTouchMove = (e: TouchEvent): void => {
    // Prevent page scroll/zoom while swiping inside the play area (FR-21)
    e.preventDefault();
  };

  window.addEventListener('keydown', onKeyDown);
  swipeTarget.addEventListener('pointerdown', onPointerDown);
  swipeTarget.addEventListener('pointermove', onPointerMove);
  swipeTarget.addEventListener('pointerup', onPointerUp);
  swipeTarget.addEventListener('pointercancel', onPointerUp);
  swipeTarget.addEventListener('touchmove', onTouchMove, { passive: false });

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    swipeTarget.removeEventListener('pointerdown', onPointerDown);
    swipeTarget.removeEventListener('pointermove', onPointerMove);
    swipeTarget.removeEventListener('pointerup', onPointerUp);
    swipeTarget.removeEventListener('pointercancel', onPointerUp);
    swipeTarget.removeEventListener('touchmove', onTouchMove);
  };
}
