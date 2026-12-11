(() => {
  const header = document.getElementById('site-header');
  const toggle = document.getElementById('nav-toggle');
  const drawer = document.getElementById('nav-drawer');

  if (header && toggle && drawer) {
    const closeDrawer = () => {
      header.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Abrir menú');
    };

    const openDrawer = () => {
      header.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Cerrar menú');
      window.dispatchEvent(new CustomEvent('snake:nav-open'));
    };

    toggle.addEventListener('click', () => {
      if (header.classList.contains('is-open')) {
        closeDrawer();
      } else {
        openDrawer();
      }
    });

    drawer.addEventListener('click', (event) => {
      if (event.target instanceof HTMLAnchorElement) {
        closeDrawer();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && header.classList.contains('is-open')) {
        closeDrawer();
        toggle.focus();
      }
    });
  }

  const consentBtn = document.getElementById('manage-cookies-btn');
  if (consentBtn) {
    consentBtn.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('snake:open-consent'));
    });
  }

  try {
    const prefetchedUrls = new Set([window.location.pathname]);
    const queuePrefetch = (pathname) => {
      if (!pathname || !pathname.startsWith('/') || prefetchedUrls.has(pathname)) return;
      if (navigator.connection && navigator.connection.saveData) return;
      prefetchedUrls.add(pathname);
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = pathname;
      document.head.appendChild(link);
    };

    for (const anchor of document.querySelectorAll('a[href^="/"]')) {
      if (!(anchor instanceof HTMLAnchorElement)) continue;
      const prefetchTarget = () => queuePrefetch(anchor.pathname);
      anchor.addEventListener('pointerenter', prefetchTarget, { once: true, passive: true });
      anchor.addEventListener('touchstart', prefetchTarget, { once: true, passive: true });
    }

    if (window.location.pathname === '/') {
      const prefetchCoreRoutes = () => {
        queuePrefetch('/jugar/');
      };
      window.addEventListener('pointerdown', prefetchCoreRoutes, { once: true, passive: true });
      window.addEventListener('keydown', prefetchCoreRoutes, { once: true, passive: true });
    }
  } catch {
    // Prefetch hints are progressive enhancement
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener(
      'load',
      () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {
          // Service worker registration is progressive enhancement
        });
      },
      { once: true },
    );
  }
})();
