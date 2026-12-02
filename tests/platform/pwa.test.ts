import { describe, expect, it } from 'vitest';
import { BRAND_NAME, SITE_URL } from '../../src/platform/config';
import {
  incrementSessionCount,
  shouldAllowInstallPrompt,
  VISITED_KEY,
} from '../../src/platform/pwa';
import { type StorageLike } from '../../src/platform/storage';

describe('pwa and config', () => {
  it('offers install prompt only on 3rd+ session (RET-09)', () => {
    const map = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, v);
      },
    };

    const s1 = incrementSessionCount(storage);
    expect(s1).toBe(1);
    expect(shouldAllowInstallPrompt(s1)).toBe(false);

    const s2 = incrementSessionCount(storage);
    expect(s2).toBe(2);
    expect(shouldAllowInstallPrompt(s2)).toBe(false);

    const s3 = incrementSessionCount(storage);
    expect(s3).toBe(3);
    expect(shouldAllowInstallPrompt(s3)).toBe(true);
    expect(map.get(VISITED_KEY)).toBe('3');
  });

  it('defaults to session 1 when storage is unavailable', () => {
    expect(incrementSessionCount(null)).toBe(1);
    expect(shouldAllowInstallPrompt(1)).toBe(false);
  });

  it('reads BRAND_NAME and SITE_URL from config without hard-coding', () => {
    expect(typeof BRAND_NAME).toBe('string');
    expect(BRAND_NAME.length).toBeGreaterThan(0);
    expect(typeof SITE_URL).toBe('string');
  });
});
