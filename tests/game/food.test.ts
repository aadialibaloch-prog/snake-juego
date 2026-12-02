import { describe, expect, it } from 'vitest';
import { cellIndex, cellsEqual, spawnFreeCell } from '../../src/game/food';
import { mulberry32 } from '../../src/game/rng';

describe('food', () => {
  it('never spawns on occupied or excluded cells', () => {
    const cols = 3;
    const rows = 3;
    const occupancy = new Uint8Array(cols * rows);
    // Occupy all cells except (2, 2) and (1, 1)
    for (let i = 0; i < occupancy.length; i++) {
      occupancy[i] = 1;
    }
    occupancy[cellIndex({ x: 1, y: 1 }, cols)] = 0;
    occupancy[cellIndex({ x: 2, y: 2 }, cols)] = 0;

    const rng = mulberry32(42);
    for (let i = 0; i < 20; i++) {
      const cell = spawnFreeCell(cols, rows, occupancy, { x: 1, y: 1 }, rng);
      expect(cell).toEqual({ x: 2, y: 2 });
    }
  });

  it('returns null when no free cell exists', () => {
    const occupancy = new Uint8Array(4).fill(1);
    const rng = mulberry32(1);
    expect(spawnFreeCell(2, 2, occupancy, null, rng)).toBeNull();
  });

  it('cellsEqual compares coordinates accurately', () => {
    expect(cellsEqual({ x: 1, y: 2 }, { x: 1, y: 2 })).toBe(true);
    expect(cellsEqual({ x: 1, y: 2 }, { x: 2, y: 1 })).toBe(false);
  });
});
