import { describe, expect, it } from 'vitest';
import { formatNumber, getStrings } from '../../src/platform/i18n';
import { mapKeyToDirection, resolveSwipeDirection } from '../../src/ui/input';

describe('input & i18n helpers', () => {
  it('maps arrow keys and WASD to directions', () => {
    expect(mapKeyToDirection('ArrowUp')).toBe('up');
    expect(mapKeyToDirection('w')).toBe('up');
    expect(mapKeyToDirection('S')).toBe('down');
    expect(mapKeyToDirection('a')).toBe('left');
    expect(mapKeyToDirection('D')).toBe('right');
    expect(mapKeyToDirection('x')).toBeNull();
  });

  it('resolves swipe direction only past 24px threshold on dominant axis', () => {
    expect(resolveSwipeDirection(10, 20)).toBeNull();
    expect(resolveSwipeDirection(24, 5)).toBe('right');
    expect(resolveSwipeDirection(-30, 10)).toBe('left');
    expect(resolveSwipeDirection(10, 28)).toBe('down');
    expect(resolveSwipeDirection(-5, -25)).toBe('up');
  });

  it('exposes Spanish dictionary and formats numbers with es-ES', () => {
    const s = getStrings();
    expect(s.play).toBe('Jugar');
    expect(s.playAgain).toBe('Jugar de nuevo');
    expect(formatNumber(1234)).toBe('1234');
  });
});
