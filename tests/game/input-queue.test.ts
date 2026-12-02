import { describe, expect, it } from 'vitest';
import { consumeDirection, enqueueDirection, isOpposite } from '../../src/game/input-queue';
import { type Direction } from '../../src/game/types';

describe('input-queue', () => {
  it('detects opposite directions', () => {
    expect(isOpposite('up', 'down')).toBe(true);
    expect(isOpposite('left', 'right')).toBe(true);
    expect(isOpposite('up', 'left')).toBe(false);
  });

  it('ignores 180-degree reversal and duplicate directions', () => {
    const queue: Direction[] = [];
    expect(enqueueDirection(queue, 'right', 'left')).toBe(false);
    expect(enqueueDirection(queue, 'right', 'right')).toBe(false);
    expect(queue).toEqual([]);
  });

  it('buffers up to 2 valid turns so fast double turns are preserved', () => {
    const queue: Direction[] = [];
    expect(enqueueDirection(queue, 'right', 'up')).toBe(true);
    expect(enqueueDirection(queue, 'right', 'left')).toBe(true);
    expect(enqueueDirection(queue, 'right', 'down')).toBe(false);
    expect(queue).toEqual(['up', 'left']);

    const first = consumeDirection(queue, 'right');
    expect(first).toBe('up');
    const second = consumeDirection(queue, first);
    expect(second).toBe('left');
    expect(consumeDirection(queue, second)).toBe('left');
  });

  it('rejects duplicate relative to last queued direction', () => {
    const queue: Direction[] = [];
    expect(enqueueDirection(queue, 'right', 'up')).toBe(true);
    expect(enqueueDirection(queue, 'right', 'up')).toBe(false);
    expect(enqueueDirection(queue, 'right', 'down')).toBe(false);
  });
});
