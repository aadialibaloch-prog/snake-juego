import { describe, expect, it } from 'vitest';
import { formatNumber, getStrings } from '../../src/platform/i18n';
import {
  classifySwipe,
  computeSwipeThreshold,
  createSwipeRecognizer,
  mapKeyToDirection,
  resolveSwipeDirection,
} from '../../src/ui/input';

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

  it('scales swipe threshold cleanly between 14px and 24px', () => {
    expect(computeSwipeThreshold(0)).toBe(24);
    expect(computeSwipeThreshold(-100)).toBe(24);
    expect(computeSwipeThreshold(220)).toBe(14);
    expect(computeSwipeThreshold(350)).toBe(16);
    expect(computeSwipeThreshold(450)).toBe(20);
    expect(computeSwipeThreshold(900)).toBe(24);
  });

  it('enforces 1.25x axis lock on diagonals and force-commits long ambiguous swipes', () => {
    expect(classifySwipe(24, 24, 24)).toBeNull();
    expect(classifySwipe(26, 22, 24)).toBeNull();
    expect(classifySwipe(28, 20, 24)).toBe('right');
    expect(classifySwipe(20, -28, 24)).toBe('up');
    // Long ambiguous swipe (major >= threshold * 1.75) commits to dominant axis
    expect(classifySwipe(44, 40, 24)).toBe('right');
    expect(classifySwipe(-39, -44, 24)).toBe('up');
  });

  it('recognizes straight swipes, curved arcs, L-turns, duplicates, taps, and cancel', () => {
    const rec = createSwipeRecognizer(() => 20);

    // Straight swipe + duplicate suppression within one drag
    rec.begin(100, 100, 0);
    expect(rec.move(110, 102)).toBeNull();
    expect(rec.move(124, 104)).toBe('right');
    expect(rec.move(150, 105)).toBeNull();
    expect(rec.end(155, 105, 120)).toBe('swipe');

    // Same direction works again in a fresh drag
    rec.begin(100, 100, 200);
    expect(rec.move(126, 102)).toBe('right');
    expect(rec.end(130, 102, 260)).toBe('swipe');

    // L-turn continuous multi-segment gesture
    rec.begin(100, 100, 300);
    expect(rec.move(128, 104)).toBe('right');
    expect(rec.move(132, 132)).toBe('down');
    expect(rec.end(132, 140, 420)).toBe('swipe');

    // Curved thumb arc commits cleanly once dominant axis clears (threshold 20, axisRatio 1.25)
    rec.begin(100, 200, 500);
    expect(rec.move(112, 188)).toBeNull(); // too short & diagonal early
    expect(rec.move(116, 172)).toBe('up'); // |dy|=28 >= 1.25 * |dx|=16
    expect(rec.end(116, 160, 590)).toBe('swipe');

    // Short tap
    rec.begin(50, 50, 600);
    expect(rec.move(54, 53)).toBeNull();
    expect(rec.end(55, 54, 720)).toBe('tap');

    // Long press is not a tap
    rec.begin(50, 50, 800);
    expect(rec.end(52, 52, 1200)).toBe('none');

    // Press that moved past tap slop without hitting swipe threshold is not a tap
    rec.begin(50, 50, 1300);
    expect(rec.move(62, 62)).toBeNull();
    expect(rec.end(62, 62, 1380)).toBe('none');

    // Cancel clears active state
    rec.begin(50, 50, 1400);
    expect(rec.isActive()).toBe(true);
    rec.cancel();
    expect(rec.isActive()).toBe(false);
    expect(rec.move(100, 50)).toBeNull();
    expect(rec.end(100, 50, 1450)).toBe('none');
  });

  it('exposes Spanish dictionary and formats numbers with es-ES', () => {
    const s = getStrings();
    expect(s.play).toBe('Jugar');
    expect(s.playAgain).toBe('Jugar de nuevo');
    expect(formatNumber(1234)).toBe('1234');
  });
});
