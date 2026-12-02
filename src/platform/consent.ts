import { type StorageLike } from './storage';

export type ConsentState = 'unknown' | 'granted' | 'denied';

export const CONSENT_KEY = 'sj.consent';

export interface ConsentManager {
  getState(): ConsentState;
  setConsent(granted: boolean): void;
  onChange(listener: (state: ConsentState) => void): () => void;
  mountBanner(parent: HTMLElement): void;
}

export function createConsentManager(backend?: StorageLike | null): ConsentManager {
  let resolvedBackend: StorageLike | null = null;
  if (backend !== undefined) {
    resolvedBackend = backend;
  } else if (typeof window !== 'undefined') {
    try {
      resolvedBackend = window.localStorage;
    } catch {
      resolvedBackend = null;
    }
  }

  let state: ConsentState = 'unknown';
  if (resolvedBackend) {
    try {
      const saved = resolvedBackend.getItem(CONSENT_KEY);
      if (saved === 'granted' || saved === 'denied') {
        state = saved;
      }
    } catch {
      state = 'unknown';
    }
  }

  const listeners = new Set<(next: ConsentState) => void>();

  function notify(): void {
    for (const listener of listeners) {
      try {
        listener(state);
      } catch {
        // Isolate consent listener failures (NFR-31)
      }
    }
  }

  return {
    getState(): ConsentState {
      return state;
    },

    setConsent(granted: boolean): void {
      state = granted ? 'granted' : 'denied';
      if (resolvedBackend) {
        try {
          resolvedBackend.setItem(CONSENT_KEY, state);
        } catch {
          // Ignore storage errors (NFR-32)
        }
      }
      notify();
    },

    onChange(listener: (next: ConsentState) => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    mountBanner(parent: HTMLElement): void {
      if (state !== 'unknown') {
        return;
      }
      const banner = document.createElement('aside');
      banner.className = 'consent-banner';
      banner.setAttribute('role', 'region');
      banner.setAttribute('aria-label', 'Preferencias de privacidad y cookies');
      banner.innerHTML = `
        <p class="consent-text">
          Usamos cookies propias y de terceros para mostrar publicidad y medir el uso de forma agregada.
          <a href="/cookies/">Política de cookies</a>
        </p>
        <div class="consent-actions">
          <button type="button" class="btn-secondary" data-consent="reject">Rechazar</button>
          <button type="button" class="btn-primary consent-accept" data-consent="accept">Aceptar</button>
        </div>
      `;

      const acceptBtn = banner.querySelector<HTMLButtonElement>('[data-consent="accept"]')!;
      const rejectBtn = banner.querySelector<HTMLButtonElement>('[data-consent="reject"]')!;

      acceptBtn.addEventListener('click', () => {
        this.setConsent(true);
        banner.remove();
      });

      rejectBtn.addEventListener('click', () => {
        this.setConsent(false);
        banner.remove();
      });

      parent.appendChild(banner);
    },
  };
}
