(() => {
  const CONSENT_KEY = 'sj.consent';

  function readState() {
    try {
      const val = localStorage.getItem(CONSENT_KEY);
      return val === 'granted' || val === 'denied' ? val : 'unknown';
    } catch {
      return 'unknown';
    }
  }

  function writeState(granted) {
    const next = granted ? 'granted' : 'denied';
    try {
      localStorage.setItem(CONSENT_KEY, next);
    } catch {
      // Ignore private-mode storage errors
    }
    window.dispatchEvent(new CustomEvent('snake:consent-change', { detail: { granted } }));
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
        Usamos almacenamiento local esencial y, solo si aceptas, cookies de medición o publicidad.
        <a href="/cookies/">Política de cookies</a>.
      </p>
      <div class="consent-dock-actions">
        <button type="button" class="consent-btn consent-btn-reject" data-consent="reject">Rechazar</button>
        <button type="button" class="consent-btn consent-btn-accept" data-consent="accept">Aceptar</button>
      </div>
    `;
    const accept = dock.querySelector('[data-consent="accept"]');
    const reject = dock.querySelector('[data-consent="reject"]');
    accept?.addEventListener('click', () => {
      writeState(true);
      dock.remove();
      activeBanner = null;
    });
    reject?.addEventListener('click', () => {
      writeState(false);
      dock.remove();
      activeBanner = null;
    });
    activeBanner = dock;
    const footer = document.querySelector('.site-footer');
    if (footer && footer.parentNode) {
      footer.parentNode.insertBefore(dock, footer);
    } else {
      document.body.appendChild(dock);
    }
  }

  window.sjConsent = {
    getState: readState,
    setConsent: writeState,
    openPreferences: showBanner,
  };

  function bindFooterTrigger() {
    const btn = document.getElementById('manage-cookies-btn');
    if (btn) {
      btn.addEventListener('click', showBanner);
    }
  }

  const scheduleBanner = () => {
    window.setTimeout(showBanner, 80);
  };

  const shouldPrompt = () => document.body?.dataset?.cmpEnabled === 'true';

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        bindFooterTrigger();
        if (shouldPrompt() && readState() === 'unknown') scheduleBanner();
      },
      { once: true },
    );
  } else {
    bindFooterTrigger();
    if (shouldPrompt() && readState() === 'unknown') scheduleBanner();
  }
})();
