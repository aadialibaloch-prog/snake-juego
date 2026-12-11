import { type GameStatus } from '../game/types';

export type AdSize = readonly [number, number];

export interface AdSlot {
  readonly id: string;
  readonly sizes: readonly AdSize[];
  readonly aboveFold: boolean;
}

export interface AdAdapter {
  loadSlot(slot: AdSlot): Promise<void>;
  refreshSlot(slot: AdSlot): Promise<void>;
  destroySlot(id: string): void;
}

export const AD_REFRESH_MIN_MS = 30_000;
export const AD_IDLE_DELAY_MS = 2_000;

export function createNoopAdAdapter(): AdAdapter {
  return {
    async loadSlot(): Promise<void> {
      // Provider-neutral placeholder until an ad network adapter is configured at launch
    },
    async refreshSlot(): Promise<void> {},
    destroySlot(): void {},
  };
}

export interface AdManager {
  registerSlot(id: string, sizes: readonly AdSize[], aboveFold?: boolean): void;
  setConsentGranted(granted: boolean): void;
  markInteractive(): void;
  load(): void;
  refreshIfAllowed(status: GameStatus, nowMs?: number): boolean;
  destroy(): void;
  isLoaded(): boolean;
}

export function createAdManager(adapter: AdAdapter = createNoopAdAdapter()): AdManager {
  const slots = new Map<string, AdSlot>();
  let consentGranted = false;
  let interactive = false;
  let loaded = false;
  let lastRefreshMs = 0;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  function tryLoad(): void {
    if (loaded || !consentGranted || !interactive) {
      return;
    }
    loaded = true;
    lastRefreshMs = Date.now();
    for (const slot of slots.values()) {
      void adapter.loadSlot(slot).catch(() => undefined);
    }
  }

  return {
    registerSlot(id: string, sizes: readonly AdSize[], aboveFold = true): void {
      slots.set(id, { id, sizes, aboveFold });
    },

    setConsentGranted(granted: boolean): void {
      consentGranted = granted;
      tryLoad();
    },

    markInteractive(): void {
      interactive = true;
      if (idleTimer !== null) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      tryLoad();
    },

    load(): void {
      if (idleTimer === null && !interactive) {
        idleTimer = setTimeout(() => {
          idleTimer = null;
          interactive = true;
          tryLoad();
        }, AD_IDLE_DELAY_MS);
      }
      tryLoad();
    },

    refreshIfAllowed(status: GameStatus, nowMs = Date.now()): boolean {
      if (!loaded || !consentGranted) {
        return false;
      }
      // FR-84: never refresh during active play; >= 30s cooldown on pause/end screens
      if (status === 'PLAYING' || status === 'READY') {
        return false;
      }
      if (nowMs - lastRefreshMs < AD_REFRESH_MIN_MS) {
        return false;
      }
      lastRefreshMs = nowMs;
      for (const slot of slots.values()) {
        void adapter.refreshSlot(slot).catch(() => undefined);
      }
      return true;
    },

    destroy(): void {
      if (idleTimer !== null) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      for (const id of slots.keys()) {
        try {
          adapter.destroySlot(id);
        } catch {
          // Isolate ad teardown failures (NFR-31)
        }
      }
      slots.clear();
      loaded = false;
    },

    isLoaded(): boolean {
      return loaded;
    },
  };
}
