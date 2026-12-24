import { type Direction } from '../game/types';
import {
  classifySwipe,
  computeSwipeThreshold,
  createSwipeRecognizer,
  DEFAULT_SWIPE_THRESHOLD_PX,
  TAP_MAX_MS,
  TAP_SLOP_PX,
} from './swipe';

export { classifySwipe, computeSwipeThreshold, createSwipeRecognizer };

export const SWIPE_THRESHOLD_PX = DEFAULT_SWIPE_THRESHOLD_PX;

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

const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [role="button"], .dpad';

export function mapKeyToDirection(key: string): Direction | null {
  return KEY_TO_DIR[key] ?? null;
}

export function resolveSwipeDirection(
  dx: number,
  dy: number,
  threshold = SWIPE_THRESHOLD_PX,
): Direction | null {
  return classifySwipe(dx, dy, threshold);
}

export interface InputHandlers {
  isBlocked(): boolean;
  isPlaying?(): boolean;
  getBoardShortSide?(): number;
  onDirection(dir: Direction, source?: 'key' | 'swipe'): void;
  onTap?(): void;
  onTwoFingerTap?(): void;
  onActionKey(): void;
  onPauseKey(): void;
}

interface TouchPoint {
  x: number;
  y: number;
  t: number;
  maxTravel: number;
}

export function attachInputListeners(
  swipeTarget: HTMLElement,
  handlers: InputHandlers,
): () => void {
  const recognizer = createSwipeRecognizer(() =>
    computeSwipeThreshold(handlers.getBoardShortSide?.() ?? 0),
  );
  let activePointerId: number | null = null;
  const activeTouches = new Map<number, TouchPoint>();
  let twoFingerArmed = false;
  let twoFingerStartMs = 0;

  const eventTime = (e: PointerEvent): number =>
    Number.isFinite(e.timeStamp) && e.timeStamp > 0 ? e.timeStamp : performance.now();

  const onKeyDown = (e: KeyboardEvent): void => {
    if (handlers.isBlocked() || e.repeat) {
      return;
    }
    const dir = mapKeyToDirection(e.key);
    if (dir !== null) {
      e.preventDefault();
      handlers.onDirection(dir, 'key');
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
    if (e.pointerType === 'mouse') {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest(INTERACTIVE_SELECTOR)) {
      return;
    }

    const now = eventTime(e);
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now, maxTravel: 0 });

    if (activeTouches.size >= 2) {
      recognizer.cancel();
      activePointerId = null;
      if (activeTouches.size === 2 && (handlers.isPlaying?.() ?? false)) {
        twoFingerArmed = true;
        twoFingerStartMs = now;
      } else {
        twoFingerArmed = false;
      }
      return;
    }

    twoFingerArmed = false;
    activePointerId = e.pointerId;
    recognizer.begin(e.clientX, e.clientY, now);
    try {
      swipeTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic events where pointer capture is unavailable
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    const coalesced = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    const samples = coalesced.length > 0 ? coalesced : [e];
    const tracked = activeTouches.get(e.pointerId);
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i]!;
      if (tracked) {
        tracked.maxTravel = Math.max(
          tracked.maxTravel,
          Math.hypot(s.clientX - tracked.x, s.clientY - tracked.y),
        );
        if (twoFingerArmed && tracked.maxTravel > TAP_SLOP_PX) {
          twoFingerArmed = false;
        }
      }
      if (activePointerId === e.pointerId) {
        const dir = recognizer.move(s.clientX, s.clientY);
        if (dir !== null) {
          handlers.onDirection(dir, 'swipe');
        }
      }
    }
  };

  const onPointerUp = (e: PointerEvent): void => {
    const now = eventTime(e);
    const tracked = activeTouches.get(e.pointerId);
    if (tracked) {
      tracked.maxTravel = Math.max(
        tracked.maxTravel,
        Math.hypot(e.clientX - tracked.x, e.clientY - tracked.y),
      );
      if (twoFingerArmed && tracked.maxTravel > TAP_SLOP_PX) {
        twoFingerArmed = false;
      }
      activeTouches.delete(e.pointerId);
    }

    try {
      swipeTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic events where pointer capture was not acquired
    }
    if (twoFingerArmed && activeTouches.size === 0) {
      twoFingerArmed = false;
      if (now - twoFingerStartMs <= TAP_MAX_MS && !handlers.isBlocked()) {
        handlers.onTwoFingerTap?.();
      }
      return;
    }

    if (activePointerId === e.pointerId) {
      activePointerId = null;
      const outcome = recognizer.end(e.clientX, e.clientY, now);
      if (outcome === 'tap' && !handlers.isBlocked()) {
        handlers.onTap?.();
      }
    }
  };

  const onPointerCancel = (e: PointerEvent): void => {
    activeTouches.delete(e.pointerId);
    twoFingerArmed = false;
    try {
      swipeTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic events where pointer capture was not acquired
    }
    if (activePointerId === e.pointerId) {
      activePointerId = null;
      recognizer.cancel();
    }
  };

  const onTouchMove = (e: TouchEvent): void => {
    if (handlers.isBlocked()) {
      return;
    }
    const inBoard = (e.target as HTMLElement | null)?.closest('.board-wrap') !== null;
    if ((handlers.isPlaying?.() ?? false) || inBoard) {
      e.preventDefault();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  swipeTarget.addEventListener('pointerdown', onPointerDown);
  swipeTarget.addEventListener('pointermove', onPointerMove);
  swipeTarget.addEventListener('pointerup', onPointerUp);
  swipeTarget.addEventListener('pointercancel', onPointerCancel);
  swipeTarget.addEventListener('touchmove', onTouchMove, { passive: false });

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    swipeTarget.removeEventListener('pointerdown', onPointerDown);
    swipeTarget.removeEventListener('pointermove', onPointerMove);
    swipeTarget.removeEventListener('pointerup', onPointerUp);
    swipeTarget.removeEventListener('pointercancel', onPointerCancel);
    swipeTarget.removeEventListener('touchmove', onTouchMove);
  };
}
