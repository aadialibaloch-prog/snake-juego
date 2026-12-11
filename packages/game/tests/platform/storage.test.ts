import { describe, expect, it } from 'vitest';
import {
  BEST_KEY,
  createStorageManager,
  defaultSettings,
  SETTINGS_KEY,
  type StorageLike,
} from '../../src/platform/storage';

function createMemoryBackend(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('storage', () => {
  it('persists settings and best scores per mode and difficulty', () => {
    const backend = createMemoryBackend();
    const mgr = createStorageManager(backend);

    const custom = {
      ...defaultSettings(),
      difficulty: 'fast' as const,
      theme: 'noche' as const,
      muted: true,
      musicEnabled: false,
      musicVolume: 42,
      sfxVolume: 90,
    };
    mgr.saveSettings(custom);
    expect(mgr.loadSettings()).toEqual(custom);
    expect(backend.getItem(SETTINGS_KEY)).toContain('"v":1');

    expect(mgr.updateBestScore('walls', 'normal', 8)).toBe(true);
    expect(mgr.updateBestScore('walls', 'normal', 5)).toBe(false);
    expect(mgr.updateBestScore('wrap', 'fast', 12)).toBe(true);

    expect(mgr.getBestScore('walls', 'normal')).toBe(8);
    expect(mgr.getBestScore('wrap', 'fast')).toBe(12);
    expect(backend.getItem(BEST_KEY)).toContain('"walls:normal":8');
  });

  it('falls back to in-memory values when storage throws or is unavailable', () => {
    const throwingBackend: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const mgr = createStorageManager(throwingBackend);

    const updated = { ...defaultSettings(), sound: false };
    mgr.saveSettings(updated);
    expect(mgr.loadSettings().sound).toBe(false);

    expect(mgr.updateBestScore('walls', 'calm', 15)).toBe(true);
    expect(mgr.getBestScore('walls', 'calm')).toBe(15);
  });

  it('handles corrupted JSON gracefully', () => {
    const backend = createMemoryBackend();
    backend.setItem(SETTINGS_KEY, '{bad json');
    backend.setItem(BEST_KEY, '{"v":999}');
    const mgr = createStorageManager(backend);

    expect(mgr.loadSettings()).toEqual(defaultSettings());
    expect(mgr.getBestScore('walls', 'normal')).toBe(0);
  });
});
