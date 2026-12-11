import { describe, expect, it } from 'vitest';
import { mulberry32, nextInt } from '../../src/game/rng';

describe('rng', () => {
  it('produces identical sequences for the same seed', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    for (let i = 0; i < 20; i++) {
      expect(a()).toBe(b());
    }
  });

  it('produces different sequences for different seeds', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    expect(a()).not.toBe(b());
  });

  it('nextInt returns values in [0, maxExclusive)', () => {
    const rng = mulberry32(99);
    for (let i = 0; i < 100; i++) {
      const value = nextInt(rng, 10);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(10);
      expect(Number.isInteger(value)).toBe(true);
    }
  });

  it('nextInt throws when maxExclusive <= 0', () => {
    const rng = mulberry32(1);
    expect(() => nextInt(rng, 0)).toThrow(RangeError);
    expect(() => nextInt(rng, -5)).toThrow(RangeError);
  });
});
