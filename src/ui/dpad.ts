import { type Direction } from '../game/types';
import { iconSvg } from './icons';

export function createDpad(onDirection: (dir: Direction) => void): HTMLElement {
  const nav = document.createElement('div');
  nav.className = 'dpad';
  nav.hidden = true;
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Controles de dirección');

  nav.innerHTML = `
    <button type="button" class="dpad-btn dpad-up" data-dir="up" aria-label="Arriba">${iconSvg('arrow-up')}</button>
    <button type="button" class="dpad-btn dpad-left" data-dir="left" aria-label="Izquierda">${iconSvg('arrow-left')}</button>
    <button type="button" class="dpad-btn dpad-down" data-dir="down" aria-label="Abajo">${iconSvg('arrow-down')}</button>
    <button type="button" class="dpad-btn dpad-right" data-dir="right" aria-label="Derecha">${iconSvg('arrow-right')}</button>
  `;

  nav.addEventListener('pointerdown', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-dir]');
    if (!btn) {
      return;
    }
    e.preventDefault();
    const dir = btn.dataset['dir'] as Direction | undefined;
    if (dir) {
      onDirection(dir);
    }
  });

  return nav;
}
