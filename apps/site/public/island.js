(() => {
  const prefetched = new Set();

  function addPrefetch(href, asType) {
    if (!href || prefetched.has(href)) return;
    if (navigator.connection && navigator.connection.saveData) return;
    prefetched.add(href);
    const link = document.createElement('link');
    link.rel = 'prefetch';
    if (asType) link.as = asType;
    link.href = href;
    document.head.appendChild(link);
  }

  function loadStylesheet(href) {
    if (!href || document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = () => resolve();
      link.onerror = () => resolve();
      document.head.appendChild(link);
    });
  }

  const launchButtons = document.querySelectorAll('[data-island-launch]');
  for (const btn of launchButtons) {
    if (!(btn instanceof HTMLButtonElement)) continue;
    const warm = () => {
      addPrefetch(btn.dataset.js, 'script');
      addPrefetch(btn.dataset.css, 'style');
    };
    btn.addEventListener('pointerenter', warm, { once: true, passive: true });
    btn.addEventListener('focus', warm, { once: true, passive: true });

    btn.addEventListener('click', async () => {
      const host = btn.closest('[data-game-island]');
      if (!(host instanceof HTMLElement) || host.dataset.loaded === 'true') return;
      host.dataset.loaded = 'true';
      btn.disabled = true;
      btn.textContent = 'Cargando juego…';

      const cssUrl = btn.dataset.css || '';
      const jsUrl = btn.dataset.js || '';
      const modeId = btn.dataset.mode || 'classic';
      const themeId = btn.dataset.theme || '';
      const status = host.querySelector('[data-island-status]');
      if (status) status.textContent = 'Preparando tablero interactivo…';

      try {
        await loadStylesheet(cssUrl);
        const mod = await import(jsUrl);
        const mountFn =
          typeof mod.mountSnakeGame === 'function'
            ? mod.mountSnakeGame
            : globalThis.__snakeJuegoMount;
        if (typeof mountFn !== 'function') {
          throw new Error('Game mount entrypoint unavailable.');
        }
        host.innerHTML = '';
        const mountTarget = document.createElement('div');
        mountTarget.dataset.gameMount = 'true';
        mountTarget.dataset.consent = 'external';
        host.appendChild(mountTarget);
        mountFn(mountTarget, {
          initialMode: modeId,
          ...(themeId ? { initialTheme: themeId } : {}),
          autoStart: true,
          manageConsent: false,
        });
      } catch {
        btn.disabled = false;
        host.dataset.loaded = 'false';
        btn.textContent = 'Reintentar';
        if (status) status.textContent = 'No se pudo cargar el tablero. Inténtalo de nuevo.';
      }
    });
  }
})();
