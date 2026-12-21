import { describe, expect, it, vi } from 'vitest';
import { AD_IDLE_DELAY_MS, createAdManager } from '../../src/platform/ads';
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

  it('keeps ads disabled by default and never loads without explicit configuration', () => {
    vi.useFakeTimers();
    const loadSlot = vi.fn().mockResolvedValue(undefined);
    const destroySlot = vi.fn();

    const disabledAds = createAdManager({ loadSlot, destroySlot });
    disabledAds.registerSlot('ad-editorial-below', [[728, 90]], false);
    disabledAds.load();
    disabledAds.setConsentGranted(true);
    disabledAds.markInteractive();
    vi.advanceTimersByTime(AD_IDLE_DELAY_MS);
    expect(disabledAds.isEnabled()).toBe(false);
    expect(disabledAds.isLoaded()).toBe(false);
    expect(loadSlot).not.toHaveBeenCalled();

    const ads = createAdManager({ loadSlot, destroySlot }, true);
    ads.registerSlot('ad-editorial-below', [[728, 90]], false);
    ads.load();
    expect(ads.isLoaded()).toBe(false);

    vi.advanceTimersByTime(AD_IDLE_DELAY_MS);
    expect(ads.isLoaded()).toBe(false);

    ads.setConsentGranted(true);
    expect(ads.isLoaded()).toBe(true);
    expect(loadSlot).toHaveBeenCalledTimes(1);

    ads.destroy();
    expect(destroySlot).toHaveBeenCalledWith('ad-editorial-below');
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
