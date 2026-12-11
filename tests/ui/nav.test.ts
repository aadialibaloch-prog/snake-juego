import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import comoJugarHtml from '../../public/como-jugar/index.html?raw';
import contactoHtml from '../../public/contacto/index.html?raw';
import privacidadHtml from '../../public/privacidad/index.html?raw';
import todoSobreHtml from '../../public/todo-sobre-snake/index.html?raw';

const PAGES = [
  { name: 'index', html: indexHtml, expectedActiveHref: '/' },
  { name: 'todo-sobre-snake', html: todoSobreHtml, expectedActiveHref: '/todo-sobre-snake/' },
  { name: 'como-jugar', html: comoJugarHtml, expectedActiveHref: '/como-jugar/' },
  { name: 'privacidad', html: privacidadHtml, expectedActiveHref: '/privacidad/' },
  { name: 'contacto', html: contactoHtml, expectedActiveHref: '/contacto/' },
] as const;

const EXPECTED_ITEMS = [
  'href="/"',
  'Jugar a Snake',
  'href="/todo-sobre-snake/"',
  'Todo sobre Snake',
  'href="/como-jugar/"',
  'Manual de Snake Juego',
  'href="/privacidad/"',
  'Privacidad',
  'href="/contacto/"',
  'Contacto',
] as const;

describe('responsive site header navigation', () => {
  it('defines a single non-gaming navigation header with exact 5 editorial links across all pages', () => {
    for (const page of PAGES) {
      expect(page.html.match(/id="nav-toggle"/g)).toHaveLength(1);
      expect(page.html.match(/id="nav-drawer"/g)).toHaveLength(1);
      expect(page.html.match(/id="site-nav"/g)).toHaveLength(1);

      const navStart = page.html.indexOf('id="site-nav"');
      const navEnd = page.html.indexOf('</nav>', navStart);
      const navMarkup = page.html.slice(navStart, navEnd);

      for (const token of EXPECTED_ITEMS) {
        expect(navMarkup).toContain(token);
      }

      // Guard: header menu bar excludes in-game options
      for (const gamingOption of ['Nueva partida', 'Clasificación', 'Ajustes']) {
        expect(navMarkup).not.toContain(gamingOption);
      }

      expect(navMarkup).toContain(
        `<a href="${page.expectedActiveHref}" class="nav-link is-active" aria-current="page"`,
      );
    }
  });
});
