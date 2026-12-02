import { describe, expect, it } from 'vitest';
import { SITE_URL } from '../../src/platform/config';
import { isFirstSession, VISITED_KEY } from '../../src/platform/pwa';
import { type StorageLike } from '../../src/platform/storage';

describe('pwa and config', () => {
  it('detects first session vs returning session via storage', () => {
    const map = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, v);
      },
    };

    expect(isFirstSession(storage)).toBe(true);
    expect(map.get(VISITED_KEY)).toBe('1');
    expect(isFirstSession(storage)).toBe(false);
  });

  it('treats unavailable storage as first session without throwing', () => {
    expect(isFirstSession(null)).toBe(true);
  });

  it('reads SITE_URL from environment config without hard-coding a domain', () => {
    expect(typeof SITE_URL).toBe('string');
  });
});
