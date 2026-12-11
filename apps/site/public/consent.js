(() => {
  const CONSENT_KEY = 'sj.consent';
  const listeners = new Map();
  let nextListenerId = 1;

  function readState() {
    try {
      const val = localStorage.getItem(CONSENT_KEY);
      return val === 'granted' || val === 'denied' ? val : 'unknown';
    } catch {
      return 'unknown';
    }
  }

  function buildTcData(state, listenerId) {
    const granted = state === 'granted';
    return {
      tcString: granted ? 'CP-GRANTED-SHELL-v2' : '',
      tcfPolicyVersion: 4,
      cmpId: 0,
      cmpVersion: 2,
      gdprApplies: true,
      eventStatus: state === 'unknown' ? 'cmpuishown' : 'useractioncomplete',
      cmpStatus: 'loaded',
      listenerId,
      isServiceSpecific: true,
      purpose: {
        consents: granted ? { 1: true, 2: true, 3: true, 4: true } : {},
      },
      vendor: {
        consents: {},
      },
    };
  }

  function writeState(granted) {
    const next = granted ? 'granted' : 'denied';
    try {
      localStorage.setItem(CONSENT_KEY, next);
    } catch {
      // Ignore private-mode storage errors
    }
    window.dispatchEvent(new CustomEvent('snake:consent-change', { detail: { granted } }));
    for (const [id, fn] of listeners.entries()) {
      try {
        fn(buildTcData(next, id), true);
      } catch {
        // Isolate external CMP callback failure
      }
    }
  }

  if (typeof window.__tcfapi !== 'function') {
    window.__tcfapi = (command, version, callback, parameter) => {
      if (typeof callback !== 'function') return;
      if (command === 'ping') {
        callback(
          {
            gdprApplies: true,
            cmpLoaded: true,
            cmpStatus: 'loaded',
            displayStatus: readState() === 'unknown' ? 'visible' : 'hidden',
            apiVersion: '2.2',
            cmpVersion: 2,
            cmpId: 0,
            tcfPolicyVersion: 4,
          },
          true,
        );
      } else if (command === 'getTCData') {
        callback(buildTcData(readState(), undefined), true);
      } else if (command === 'addEventListener') {
        const id = nextListenerId++;
        listeners.set(id, callback);
        callback(buildTcData(readState(), id), true);
      } else if (command === 'removeEventListener') {
        const removed = listeners.delete(Number(parameter));
        callback(removed, true);
      }
    };
  }

  let activeBanner = null;
  function showBanner() {
    if (activeBanner) return;
    const dock = document.createElement('aside');
    dock.className = 'consent-dock';
    dock.setAttribute('role', 'region');
    dock.setAttribute('aria-label', 'Preferencias de privacidad y cookies');
    dock.innerHTML = `
      <p class="consent-dock-text">
        Usamos almacenamiento local esencial y, solo si aceptas, cookies de publicidad y medición.
        <a href="/cookies/">Política de cookies</a>.
      </p>
      <div class="consent-dock-actions">
        <button type="button" class="consent-btn consent-btn-reject" data-consent="reject">Rechazar</button>
        <button type="button" class="consent-btn consent-btn-accept" data-consent="accept">Aceptar</button>
      </div>
    `;
    const accept = dock.querySelector('[data-consent="accept"]');
    const reject = dock.querySelector('[data-consent="reject"]');
    const finish = (granted) => {
      writeState(granted);
      dock.remove();
      activeBanner = null;
    };
    if (accept) accept.addEventListener('click', () => finish(true));
    if (reject) reject.addEventListener('click', () => finish(false));
    document.body.appendChild(dock);
    activeBanner = dock;
  }

  window.addEventListener('snake:open-consent', showBanner);
  if (readState() === 'unknown') {
    window.setTimeout(() => {
      if (readState() === 'unknown') showBanner();
    }, 500);
  }
})();
