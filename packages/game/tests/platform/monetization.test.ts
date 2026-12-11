import { describe, expect, it, vi } from 'vitest';
import { AD_IDLE_DELAY_MS, AD_REFRESH_MIN_MS, createAdManager } from '../../src/platform/ads';
import { createAnalyticsManager } from '../../src/platform/analytics';
import { createConsentManager } from '../../src/platform/consent';
import { type StorageLike } from '../../src/platform/storage';

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('consent, ads, and analytics', () => {
  it('defaults consent to unknown and notifies listeners on change', () => {
    const storage = memoryStorage();
    const mgr = createConsentManager(storage);
    expect(mgr.getState()).toBe('unknown');

    const listener = vi.fn();
    mgr.onChange(listener);
    mgr.setConsent(true);
    expect(mgr.getState()).toBe('granted');
    expect(listener).toHaveBeenCalledWith('granted');
  });

  it('gates ads behind consent + interaction/idle and blocks refresh during play', () => {
    vi.useFakeTimers();
    const loadSlot = vi.fn().mockResolvedValue(undefined);
    const refreshSlot = vi.fn().mockResolvedValue(undefined);
    const destroySlot = vi.fn();

    const ads = createAdManager({ loadSlot, refreshSlot, destroySlot });
    ads.registerSlot('ad-rail-top', [[300, 250]], true);
    ads.load();
    expect(ads.isLoaded()).toBe(false);

    // 2s idle alone without consent does not load
    vi.advanceTimersByTime(AD_IDLE_DELAY_MS);
    expect(ads.isLoaded()).toBe(false);

    // Granting consent now loads immediately because idle already elapsed
    ads.setConsentGranted(true);
    expect(ads.isLoaded()).toBe(true);
    expect(loadSlot).toHaveBeenCalledTimes(1);

    const baseNow = Date.now();
    // Blocked during active play even after 30s
    expect(ads.refreshIfAllowed('PLAYING', baseNow + AD_REFRESH_MIN_MS + 1000)).toBe(false);
    // Blocked on GAME_OVER before 30s cooldown
    expect(ads.refreshIfAllowed('GAME_OVER', baseNow + 5000)).toBe(false);
    // Allowed on GAME_OVER after 30s cooldown
    expect(ads.refreshIfAllowed('GAME_OVER', baseNow + AD_REFRESH_MIN_MS + 1000)).toBe(true);
    expect(refreshSlot).toHaveBeenCalledTimes(1);

    ads.destroy();
    expect(destroySlot).toHaveBeenCalledWith('ad-rail-top');
    vi.useRealTimers();
  });

  it('gates analytics behind consent and isolates adapter errors', () => {
    const send = vi.fn(() => {
      throw new Error('network error');
    });
    const analytics = createAnalyticsManager({ send });

    analytics.track({ name: 'game_start' });
    expect(send).not.toHaveBeenCalled();

    analytics.setConsentGranted(true);
    expect(() => analytics.track({ name: 'game_start' })).not.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
