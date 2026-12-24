import { MAX_FRAME_DELTA_MS } from './types';

export interface FixedLoop {
  onFrame(nowMs: number): void;
  prime(): void;
  reset(): void;
}

export function createFixedLoop(
  onTick: () => void,
  onRender: (alpha: number) => void,
  getTickMs: () => number,
  isRunning: () => boolean,
): FixedLoop {
  let lastTimeMs: number | null = null;
  let accumulatorMs = 0;

  return {
    onFrame(nowMs: number): void {
      if (!isRunning()) {
        lastTimeMs = null;
        return;
      }

      const deltaMs =
        lastTimeMs === null ? 0 : Math.min(Math.max(0, nowMs - lastTimeMs), MAX_FRAME_DELTA_MS);
      lastTimeMs = nowMs;
      accumulatorMs += deltaMs;

      while (isRunning()) {
        const tickMs = getTickMs();
        if (accumulatorMs < tickMs) {
          break;
        }
        accumulatorMs -= tickMs;
        onTick();
      }

      const currentTickMs = getTickMs();
      const alpha = isRunning() && currentTickMs > 0 ? accumulatorMs / currentTickMs : 0;
      onRender(alpha);
    },

    prime(): void {
      lastTimeMs = null;
      accumulatorMs = Math.max(0, getTickMs());
    },

    reset(): void {
      lastTimeMs = null;
      accumulatorMs = 0;
    },
  };
}
