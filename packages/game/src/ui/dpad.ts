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

  const activePointers = new Map<number, HTMLButtonElement>();

  const releasePointer = (e: PointerEvent): void => {
    const prev = activePointers.get(e.pointerId);
    if (!prev) {
      return;
    }
    activePointers.delete(e.pointerId);
    let stillHeld = false;
    for (const held of activePointers.values()) {
      if (held === prev) {
        stillHeld = true;
        break;
      }
    }
    if (!stillHeld) {
      delete prev.dataset['pressed'];
    }
  };

  nav.addEventListener('pointerdown', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-dir]');
    if (!btn) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    activePointers.set(e.pointerId, btn);
    btn.dataset['pressed'] = 'true';
    const dir = btn.dataset['dir'] as Direction | undefined;
    if (dir) {
      onDirection(dir);
    }
  });

  nav.addEventListener('pointerup', releasePointer);
  nav.addEventListener('pointercancel', releasePointer);
  nav.addEventListener('pointerleave', () => {
    for (const btn of activePointers.values()) {
      delete btn.dataset['pressed'];
    }
    activePointers.clear();
  });
  nav.addEventListener('pointerout', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-pressed]');
    if (btn && !btn.contains(e.relatedTarget as Node | null)) {
      for (const [id, held] of activePointers) {
        if (held === btn) {
          activePointers.delete(id);
        }
      }
      delete btn.dataset['pressed'];
    }
  });

  return nav;
}
