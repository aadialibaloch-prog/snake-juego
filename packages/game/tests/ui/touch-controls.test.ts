import { describe, expect, it } from 'vitest';
import { detectTouchPrimary, TOUCH_PRIMARY_QUERY } from '../../src/ui/touch-controls';

describe('touch-controls capability detection', () => {
  it('returns true when (hover: none) and (pointer: coarse) matches', () => {
    const seen: string[] = [];
    const result = detectTouchPrimary((query) => {
      seen.push(query);
      return { matches: query === TOUCH_PRIMARY_QUERY };
    });
    expect(result).toBe(true);
    expect(seen).toEqual([TOUCH_PRIMARY_QUERY]);
  });

  it('returns false on mouse/desktop devices', () => {
    expect(detectTouchPrimary(() => ({ matches: false }))).toBe(false);
  });

  it('returns false safely when matchMedia is unavailable or throws', () => {
    expect(detectTouchPrimary(undefined)).toBe(false);
    expect(
      detectTouchPrimary(() => {
        throw new Error('unsupported');
      }),
    ).toBe(false);
  });
});
