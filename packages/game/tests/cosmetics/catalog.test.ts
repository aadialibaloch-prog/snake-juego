import { describe, expect, it } from 'vitest';
import {
  computeLevelFromXp,
  COSMETIC_CATALOG,
  DEFAULT_COSMETICS,
  isItemUnlocked,
  xpForNextLevel,
} from '../../src/cosmetics/catalog';
import { COSMETICS_KEY, createCosmeticsStore } from '../../src/cosmetics/store';
import { mulberry32 } from '../../src/game/rng';
import { type StorageLike } from '../../src/platform/storage';

describe('cosmetics catalog and store', () => {
  it('contains 68 original items with 28 free and L2-L36 level unlocks', () => {
    expect(COSMETIC_CATALOG).toHaveLength(68);
    const freeItems = COSMETIC_CATALOG.filter((i) => i.unlock.type === 'free');
    expect(freeItems).toHaveLength(28);
    const bonusItems = COSMETIC_CATALOG.filter((i) => i.category === 'bonusFruit');
    expect(bonusItems).toHaveLength(5);

    const levels = COSMETIC_CATALOG.filter((i) => i.unlock.type === 'level').map((i) =>
      i.unlock.type === 'level' ? i.unlock.level : 0,
    );
    expect(levels).toHaveLength(35);
    expect(new Set(levels).size).toBe(35);
    expect(Math.min(...levels)).toBe(2);
    expect(Math.max(...levels)).toBe(36);
  });

  it('computes XP needed per level as 80 + 10 * (level - 1)', () => {
    expect(xpForNextLevel(1)).toBe(80);
    expect(xpForNextLevel(2)).toBe(90);
    expect(xpForNextLevel(10)).toBe(170);

    expect(computeLevelFromXp(0)).toEqual({ level: 1, xpIntoLevel: 0, xpNeeded: 80 });
    expect(computeLevelFromXp(80)).toEqual({ level: 2, xpIntoLevel: 0, xpNeeded: 90 });
    expect(computeLevelFromXp(170)).toEqual({ level: 3, xpIntoLevel: 0, xpNeeded: 100 });
  });

  it('persists sj.cosmetics and randomizes only unlocked items on Sorpresa', () => {
    const map = new Map<string, string>();
    const backend: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, v);
      },
    };
    const store = createCosmeticsStore(backend);
    expect(store.getSelected()).toEqual(DEFAULT_COSMETICS);

    const rng = mulberry32(42);
    const ctx = { level: 1, maxStreak: 1, bestEverScore: 5 };
    const picked = store.randomizeUnlocked(ctx, rng);
    expect(map.get(COSMETICS_KEY)).toContain('"v":1');

    for (const [cat, id] of Object.entries(picked)) {
      const item = COSMETIC_CATALOG.find((i) => i.category === cat && i.id === id);
      expect(item).toBeDefined();
      expect(isItemUnlocked(item!, ctx)).toBe(true);
    }
  });
});
