import { type StorageLike } from '../platform/storage';
import {
  COSMETIC_CATALOG,
  type CosmeticCategory,
  DEFAULT_COSMETICS,
  isItemUnlocked,
  type SelectedCosmetics,
  type UnlockContext,
} from './catalog';

export const COSMETICS_KEY = 'sj.cosmetics';

export interface StoredCosmetics {
  v: 1;
  selected: SelectedCosmetics;
}

export function createCosmeticsStore(backend?: StorageLike | null) {
  let resolved: StorageLike | null = null;
  if (backend !== undefined) {
    resolved = backend;
  } else if (typeof window !== 'undefined') {
    try {
      resolved = window.localStorage;
    } catch {
      resolved = null;
    }
  }

  let mem: StoredCosmetics = { v: 1, selected: { ...DEFAULT_COSMETICS } };

  function load(): StoredCosmetics {
    if (!resolved) {
      return { v: 1, selected: { ...mem.selected } };
    }
    try {
      const raw = resolved.getItem(COSMETICS_KEY);
      if (!raw) {
        return { v: 1, selected: { ...mem.selected } };
      }
      const parsed = JSON.parse(raw) as Partial<StoredCosmetics>;
      if (parsed.v !== 1 || !parsed.selected) {
        return { v: 1, selected: { ...DEFAULT_COSMETICS } };
      }
      mem = { v: 1, selected: { ...DEFAULT_COSMETICS, ...parsed.selected } };
      return { v: 1, selected: { ...mem.selected } };
    } catch {
      return { v: 1, selected: { ...mem.selected } };
    }
  }

  function save(selected: SelectedCosmetics): void {
    mem = { v: 1, selected: { ...selected } };
    if (!resolved) {
      return;
    }
    try {
      resolved.setItem(COSMETICS_KEY, JSON.stringify(mem));
    } catch {
      // Ignore storage errors
    }
  }

  return {
    getSelected(): SelectedCosmetics {
      return load().selected;
    },

    setSelected(next: SelectedCosmetics): void {
      save(next);
    },

    randomizeUnlocked(ctx: UnlockContext, rng: () => number = Math.random): SelectedCosmetics {
      const next: SelectedCosmetics = { ...DEFAULT_COSMETICS };
      const categories: CosmeticCategory[] = [
        'color',
        'pattern',
        'head',
        'accessory',
        'eyes',
        'fruit',
        'bonusFruit',
        'environment',
        'effect',
        'sound',
      ];
      for (const cat of categories) {
        const pool = COSMETIC_CATALOG.filter((i) => i.category === cat && isItemUnlocked(i, ctx));
        if (pool.length > 0) {
          const pick = pool[Math.floor(rng() * pool.length)]!;
          next[cat] = pick.id;
        }
      }
      save(next);
      return next;
    },
  };
}
