export type AdSize = readonly [number, number];

export interface AdSlot {
  readonly id: string;
  readonly sizes: readonly AdSize[];
  readonly aboveFold: boolean;
}

export interface AdAdapter {
  loadSlot(slot: AdSlot): Promise<void>;
  destroySlot(id: string): void;
}

export const AD_IDLE_DELAY_MS = 2_000;

export function createNoopAdAdapter(): AdAdapter {
  return {
    async loadSlot(): Promise<void> {
      // Advertising remains disabled until owner supplies AdSense client ID and consent integration
    },
    destroySlot(): void {},
  };
}

export interface AdManager {
  registerSlot(id: string, sizes: readonly AdSize[], aboveFold?: boolean): void;
  setConsentGranted(granted: boolean): void;
  markInteractive(): void;
  load(): void;
  destroy(): void;
  isLoaded(): boolean;
  isEnabled(): boolean;
}

export function createAdManager(
  adapter: AdAdapter = createNoopAdAdapter(),
  enabled = false,
): AdManager {
  const slots = new Map<string, AdSlot>();
  let consentGranted = false;
  let interactive = false;
  let loaded = false;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  function tryLoad(): void {
    if (!enabled || loaded || !consentGranted || !interactive) {
      return;
    }
    loaded = true;
    for (const slot of slots.values()) {
      void adapter.loadSlot(slot).catch(() => undefined);
    }
  }

  return {
    registerSlot(id: string, sizes: readonly AdSize[], aboveFold = false): void {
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
      if (!enabled) {
        return;
      }
      if (idleTimer === null && !interactive) {
        idleTimer = setTimeout(() => {
          idleTimer = null;
          interactive = true;
          tryLoad();
        }, AD_IDLE_DELAY_MS);
      }
      tryLoad();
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
          // Isolate ad teardown failures
        }
      }
      slots.clear();
      loaded = false;
    },

    isLoaded(): boolean {
      return loaded;
    },

    isEnabled(): boolean {
      return enabled;
    },
  };
}
