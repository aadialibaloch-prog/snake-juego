import { HEADER_NAV_ITEMS } from '@snake-juego/shared/config';
import { describe, expect, it } from 'vitest';
import headerAstro from '../../../../apps/site/src/components/Header.astro?raw';
import indexHtml from '../../index.html?raw';

describe('responsive site header navigation', () => {
  it('defines a single non-gaming navigation header with exact 5 editorial links in game and site header', () => {
    expect(HEADER_NAV_ITEMS).toHaveLength(5);

    // Verify Astro site Header component sources shared editorial navigation without gaming controls
    expect(headerAstro).toContain('id="nav-toggle"');
    expect(headerAstro).toContain('id="nav-drawer"');
    expect(headerAstro).toContain('id="site-nav"');
    expect(headerAstro).toContain('SITE_CONFIG.headerNav.map');
    for (const gamingOption of ['Nueva partida', 'Clasificación', 'Ajustes', 'Modos']) {
      expect(headerAstro).not.toContain(gamingOption);
    }

    // Verify standalone game shell preserves the 5-item non-gaming navbar
    expect(indexHtml.match(/id="nav-toggle"/g)).toHaveLength(1);
    expect(indexHtml.match(/id="nav-drawer"/g)).toHaveLength(1);
    expect(indexHtml.match(/id="site-nav"/g)).toHaveLength(1);

    const navStart = indexHtml.indexOf('id="site-nav"');
    const navEnd = indexHtml.indexOf('</nav>', navStart);
    const navMarkup = indexHtml.slice(navStart, navEnd);

    for (const label of [
      'Jugar a Snake',
      'Todo sobre Snake',
      'Manual de Snake Juego',
      'Privacidad',
      'Contacto',
    ]) {
      expect(navMarkup).toContain(label);
    }

    for (const gamingOption of ['Nueva partida', 'Clasificación', 'Ajustes']) {
      expect(navMarkup).not.toContain(gamingOption);
    }

    expect(navMarkup).toContain('<a href="/" class="nav-link is-active" aria-current="page"');
  });
});
