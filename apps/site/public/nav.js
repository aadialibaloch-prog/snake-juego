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
