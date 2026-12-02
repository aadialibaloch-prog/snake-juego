import { type StorageLike } from './storage';

export const VISITED_KEY = 'sj.visited';

export interface PwaOptions {
  storage?: StorageLike | null;
  swPath?: string;
}

export function incrementSessionCount(backend?: StorageLike | null): number {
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
    return 1;
  }
  try {
    const raw = resolved.getItem(VISITED_KEY);
    const prev = raw ? Math.max(0, Number.parseInt(raw, 10) || 0) : 0;
    const next = prev + 1;
    resolved.setItem(VISITED_KEY, String(next));
    return next;
  } catch {
    return 1;
  }
}

export function shouldAllowInstallPrompt(sessionCount: number): boolean {
  // RET-09: offer install on 3rd+ session, never on 1st session
  return sessionCount >= 3;
}

export function initPwa(options: PwaOptions = {}): void {
  if (typeof window === 'undefined') {
    return;
  }

  const sessionCount = incrementSessionCount(options.storage);

  window.addEventListener('beforeinstallprompt', (e) => {
    if (!shouldAllowInstallPrompt(sessionCount)) {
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
