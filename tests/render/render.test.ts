import { describe, expect, it } from 'vitest';
import { computeCellSize, computeDpr } from '../../src/render/canvas';
import {
  createParticlePool,
  createPerfMonitor,
  PARTICLE_POOL_SIZE,
} from '../../src/render/effects';
import { buildSnakePoints, splitWrapSegments } from '../../src/render/snake';

describe('render helpers', () => {
  it('computes responsive cell size for 1920x1080, 1366x657, and 390x844', () => {
    expect(computeCellSize(1920, 15, 1080, 15)).toBe(36);
    expect(computeCellSize(1366, 15, 768, 15)).toBe(36);
    expect(computeCellSize(1366, 15, 657, 15)).toBe(30);
    expect(computeCellSize(390, 15, 844, 15)).toBe(23);
    expect(computeCellSize(320, 15, 568, 15)).toBe(18);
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

  it('triggers low-power mode only when 60-frame average exceeds 22ms', () => {
    const fastMonitor = createPerfMonitor();
    for (let i = 0; i < 60; i++) {
      expect(fastMonitor.recordFrame(16.6)).toBe(false);
    }

    const slowMonitor = createPerfMonitor();
    for (let i = 0; i < 59; i++) {
      expect(slowMonitor.recordFrame(25)).toBe(false);
    }
    expect(slowMonitor.recordFrame(25)).toBe(true);
  });
});
