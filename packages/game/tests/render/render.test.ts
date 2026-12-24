import { describe, expect, it } from 'vitest';
import { computeCellSize, computeDpr } from '../../src/render/canvas';
import {
  createParticlePool,
  createPerfMonitor,
  PARTICLE_POOL_SIZE,
} from '../../src/render/effects';
import { computePopScale, POP_IN_MS } from '../../src/render/food';
import {
  buildSnakePoints,
  resolveChispaExpression,
  splitWrapSegments,
} from '../../src/render/snake';

describe('render helpers', () => {
  it('computes responsive cell size for 1920x1080, 1366x657, and 390x844', () => {
    expect(computeCellSize(1920, 15, 1080, 15)).toBe(36);
    expect(computeCellSize(1366, 15, 768, 15)).toBe(36);
    expect(computeCellSize(1366, 15, 657, 15)).toBe(30);
    expect(computeCellSize(390, 15, 844, 15)).toBe(23);
    expect(computeCellSize(320, 15, 568, 15)).toBe(18);
  });

  it('never overflows narrow 320px boards (21x19) and adapts to short landscape screens', () => {
    const smallLarge = computeCellSize(320, 21, 568, 19);
    expect(smallLarge * 21).toBeLessThanOrEqual(276);
    expect(computeCellSize(667, 15, 375, 15)).toBe(17);
    expect(computeCellSize(844, 15, 390, 15)).toBe(18);
  });

  it('fits narrow 280x653 foldable cover screens and reserves space for D-pad', () => {
    const foldCell = computeCellSize(280, 15, 653, 15);
    expect(foldCell * 15).toBeLessThanOrEqual(280);

    const noReservePortrait = computeCellSize(390, 15, 600, 15);
    const withPortraitDpad = computeCellSize(390, 15, 600, 15, { heightPx: 150 });
    expect(withPortraitDpad).toBeLessThan(noReservePortrait);
    expect(withPortraitDpad * 15 + 150).toBeLessThanOrEqual(600);

    const withSideDpad = computeCellSize(844, 15, 390, 15, { widthPx: 186 });
    expect(withSideDpad * 15 + 186 + 60).toBeLessThanOrEqual(760);
    expect(withSideDpad * 15).toBeLessThanOrEqual(390 - 42 - 44 - 28);
  });

  it('caps DPR at 2 and forces 1 in low-power mode', () => {
    expect(computeDpr(3, false)).toBe(2);
    expect(computeDpr(1.5, false)).toBe(1.5);
    expect(computeDpr(3, true)).toBe(1);
    expect(computeDpr(0, false)).toBe(1);
  });

  it('splits wrap-around polylines at edge jumps', () => {
    const segments = splitWrapSegments(
      [
        { x: 14, y: 14 },
        { x: 42, y: 14 },
        { x: 406, y: 14 },
        { x: 378, y: 14 },
      ],
      28,
    );
    expect(segments).toHaveLength(2);
    expect(segments[0]).toHaveLength(2);
    expect(segments[1]).toHaveLength(2);
  });

  it('interpolates only head and tail smoothly', () => {
    const points = buildSnakePoints(
      [
        { x: 4, y: 7 },
        { x: 3, y: 7 },
        { x: 2, y: 7 },
      ],
      { x: 3, y: 7 },
      { x: 1, y: 7 },
      0.5,
      15,
      15,
      'walls',
      20,
    );
    expect(points).toEqual([
      { x: 80, y: 150 },
      { x: 70, y: 150 },
      { x: 40, y: 150 },
    ]);
  });

  it('reuses a fixed pool of 12 particles', () => {
    const pool = createParticlePool();
    expect(pool.items).toHaveLength(PARTICLE_POOL_SIZE);
    pool.spawnBurst(100, 100, 28);
    expect(pool.items.every((p) => p.active)).toBe(true);
    pool.clear();
    expect(pool.items.every((p) => !p.active)).toBe(true);
  });

  it('downgrades effect tier from 2 -> 1 -> 0 when 60-frame average exceeds 22ms', () => {
    const fastMonitor = createPerfMonitor();
    for (let i = 0; i < 60; i++) {
      expect(fastMonitor.recordFrame(16.6)).toBe(2);
    }

    const slowMonitor = createPerfMonitor();
    for (let i = 0; i < 60; i++) {
      slowMonitor.recordFrame(25);
    }
    expect(slowMonitor.getTier()).toBe(1);
    for (let i = 0; i < 60; i++) {
      slowMonitor.recordFrame(25);
    }
    expect(slowMonitor.getTier()).toBe(0);
  });

  it('resolves all 7 Chispa expressions accurately', () => {
    const base = {
      isDead: false,
      isEating: false,
      foodDist: 5,
      score: 3,
      bestScore: 5,
      idleMs: 0,
      hasFood: true,
    };
    expect(resolveChispaExpression({ ...base, isDead: true })).toBe('dizzy');
    expect(resolveChispaExpression({ ...base, isEating: true })).toBe('happy');
    expect(resolveChispaExpression({ ...base, foodDist: 2 })).toBe('surprised');
    expect(resolveChispaExpression({ ...base, idleMs: 5000 })).toBe('sleepy');
    expect(resolveChispaExpression({ ...base, score: 6 })).toBe('determined');
    expect(resolveChispaExpression(base)).toBe('looking');
    expect(resolveChispaExpression({ ...base, hasFood: false })).toBe('neutral');
  });

  it('computes apple pop-in spring scale over 180ms', () => {
    expect(computePopScale(0)).toBeLessThan(0.1);
    expect(computePopScale(POP_IN_MS * 0.65)).toBeCloseTo(1.1, 2);
    expect(computePopScale(POP_IN_MS)).toBe(1);
  });
});
