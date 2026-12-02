import { type StorageLike } from './storage';

export const VISITED_KEY = 'sj.visited';

export interface PwaOptions {
  storage?: StorageLike | null;
  swPath?: string;
}

export function isFirstSession(backend?: StorageLike | null): boolean {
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
  if (!resolved) {
    return true;
  }
  try {
    const visited = resolved.getItem(VISITED_KEY);
    if (visited === '1') {
      return false;
    }
    resolved.setItem(VISITED_KEY, '1');
    return true;
  } catch {
    return true;
  }
}

export function initPwa(options: PwaOptions = {}): void {
  if (typeof window === 'undefined') {
    return;
  }

  const firstSession = isFirstSession(options.storage);

  // FR-102: suppress automatic install prompt in the first session
  window.addEventListener('beforeinstallprompt', (e) => {
    if (firstSession) {
      e.preventDefault();
    }
  });

  if ('serviceWorker' in navigator) {
    const swPath = options.swPath ?? '/sw.js';
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register(swPath).catch(() => undefined);
    });
  }
}
