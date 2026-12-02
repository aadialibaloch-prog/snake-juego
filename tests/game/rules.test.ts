import { describe, expect, it } from 'vitest';
import { computeTickMs, resolveCell, stepCell } from '../../src/game/rules';

describe('rules', () => {
  it('computes speed curve and floors per difficulty', () => {
    expect(computeTickMs('calm', 0)).toBe(180);
    expect(computeTickMs('calm', 5)).toBe(176);
    expect(computeTickMs('calm', 200)).toBe(100);

    expect(computeTickMs('normal', 0)).toBe(140);
    expect(computeTickMs('normal', 4)).toBe(140);
    expect(computeTickMs('normal', 5)).toBe(136);
    expect(computeTickMs('normal', 500)).toBe(70);

    expect(computeTickMs('fast', 0)).toBe(100);
    expect(computeTickMs('fast', 10)).toBe(92);
    expect(computeTickMs('fast', 500)).toBe(70);
  });

  it('steps in all four directions', () => {
    expect(stepCell({ x: 5, y: 5 }, 'up')).toEqual({ x: 5, y: 4 });
    expect(stepCell({ x: 5, y: 5 }, 'down')).toEqual({ x: 5, y: 6 });
    expect(stepCell({ x: 5, y: 5 }, 'left')).toEqual({ x: 4, y: 5 });
    expect(stepCell({ x: 5, y: 5 }, 'right')).toEqual({ x: 6, y: 5 });
  });

  it('returns null out of bounds in walls mode and wraps in wrap mode', () => {
    expect(resolveCell({ x: -1, y: 0 }, 15, 15, 'walls')).toBeNull();
    expect(resolveCell({ x: 15, y: 0 }, 15, 15, 'walls')).toBeNull();
    expect(resolveCell({ x: 0, y: -1 }, 15, 15, 'walls')).toBeNull();
    expect(resolveCell({ x: 0, y: 15 }, 15, 15, 'walls')).toBeNull();

    expect(resolveCell({ x: -1, y: 0 }, 15, 15, 'wrap')).toEqual({ x: 14, y: 0 });
    expect(resolveCell({ x: 15, y: 15 }, 15, 15, 'wrap')).toEqual({ x: 0, y: 0 });
  });
});
