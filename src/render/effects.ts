export const PARTICLE_POOL_SIZE = 12;
export const PARTICLE_DURATION_MS = 380;

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  radius: number;
  colorIdx: number;
}

export interface ParticlePool {
  readonly items: readonly Particle[];
  spawnBurst(xPx: number, yPx: number, cellSize: number): void;
  updateAndDraw(
    ctx: CanvasRenderingContext2D,
    dtMs: number,
    colors: readonly [string, string, string],
    disabled: boolean,
  ): void;
  clear(): void;
}

export function createParticlePool(): ParticlePool {
  const items: Particle[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    lifeMs: 0,
    radius: 2,
    colorIdx: 0,
  }));

  return {
    items,

    spawnBurst(xPx: number, yPx: number, cellSize: number): void {
      const speed = cellSize * 0.14;
      const baseRadius = Math.max(2, cellSize * 0.11);
      for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
        const p = items[i]!;
        const angle = (i / PARTICLE_POOL_SIZE) * Math.PI * 2 + (i % 2) * 0.2;
        const speedScale = 0.7 + (i % 3) * 0.25;
        p.active = true;
        p.x = xPx;
        p.y = yPx;
        p.vx = Math.cos(angle) * speed * speedScale;
        p.vy = Math.sin(angle) * speed * speedScale;
        p.lifeMs = PARTICLE_DURATION_MS;
        p.radius = baseRadius * (i % 2 === 0 ? 1 : 0.75);
        p.colorIdx = i % 3;
      }
    },

    updateAndDraw(
      ctx: CanvasRenderingContext2D,
      dtMs: number,
      colors: readonly [string, string, string],
      disabled: boolean,
    ): void {
      if (disabled) {
        return;
      }
      const stepFactor = Math.min(dtMs, 50) / 16.67;
      for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
        const p = items[i]!;
        if (!p.active) {
          continue;
        }
        p.lifeMs -= dtMs;
        if (p.lifeMs <= 0) {
          p.active = false;
          continue;
        }
        p.x += p.vx * stepFactor;
        p.y += p.vy * stepFactor;
        p.vx *= 0.94;
        p.vy *= 0.94;

        const ratio = p.lifeMs / PARTICLE_DURATION_MS;
        ctx.globalAlpha = ratio;
        ctx.fillStyle = colors[p.colorIdx]!;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * ratio, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },

    clear(): void {
      for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
        items[i]!.active = false;
      }
    },
  };
}

export interface PerfMonitor {
  recordFrame(frameDurationMs: number): boolean;
  reset(): void;
}

const PERF_WINDOW = 60;
const LOW_POWER_THRESHOLD_MS = 22;

export function createPerfMonitor(): PerfMonitor {
  let sumMs = 0;
  let count = 0;
  let triggered = false;

  return {
    recordFrame(frameDurationMs: number): boolean {
      if (triggered) {
        return true;
      }
      sumMs += frameDurationMs;
      count++;
      if (count >= PERF_WINDOW) {
        if (sumMs / count > LOW_POWER_THRESHOLD_MS) {
          triggered = true;
        }
        sumMs = 0;
        count = 0;
      }
      return triggered;
    },
    reset(): void {
      sumMs = 0;
      count = 0;
      triggered = false;
    },
  };
}
