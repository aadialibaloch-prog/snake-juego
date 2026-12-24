import { iconSvg } from './icons';

/** Matches devices whose primary input is a finger: phones, tablets, foldables. */
export const TOUCH_PRIMARY_QUERY = '(hover: none) and (pointer: coarse)';

type MatchMediaLike = (query: string) => { matches: boolean };

let touchSeen = false;

/**
 * Capability-based detection (no user-agent sniffing: iPadOS reports a desktop UA,
 * and narrow desktop windows are not phones).
 */
export function detectTouchPrimary(matchMediaFn?: MatchMediaLike): boolean {
  const mm =
    matchMediaFn ??
    (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia.bind(window)
      : undefined);
  if (!mm) {
    return false;
  }
  try {
    return mm(TOUCH_PRIMARY_QUERY).matches;
  } catch {
    return false;
  }
}

/** True on touch-primary devices, or on hybrids once a real finger touch was seen. */
export function isTouchDevice(): boolean {
  return touchSeen || detectTouchPrimary();
}

/** Test hook. */
export function resetTouchSeenForTests(): void {
  touchSeen = false;
}

/**
 * Notifies when touch capability changes: media-query changes (e.g. tablet docked to a
 * keyboard) and the first genuine touch on hybrid laptops.
 */
export function watchTouchDevice(onChange: (isTouch: boolean) => void, signal: AbortSignal): void {
  if (typeof window === 'undefined') {
    return;
  }
  if (typeof window.matchMedia === 'function') {
    const mql = window.matchMedia(TOUCH_PRIMARY_QUERY);
    mql.addEventListener?.('change', () => onChange(isTouchDevice()), { signal });
  }
  window.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch' && !touchSeen) {
        touchSeen = true;
        onChange(true);
      }
    },
    { capture: true, passive: true, signal },
  );
}

export const DPAD_TOGGLE_LABEL_SHOW = 'Mostrar flechas de dirección';
export const DPAD_TOGGLE_LABEL_HIDE = 'Ocultar flechas de dirección';

/** Floating round button (touch devices only) that shows/hides the on-screen arrows. */
export function createDpadToggle(onToggle: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dpad-toggle';
  btn.dataset['touch'] = 'dpad-toggle';
  btn.hidden = true;
  btn.setAttribute('aria-pressed', 'false');
  btn.setAttribute('aria-label', DPAD_TOGGLE_LABEL_SHOW);
  btn.title = DPAD_TOGGLE_LABEL_SHOW;
  btn.innerHTML = iconSvg('dpad');
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onToggle();
  });
  return btn;
}

export function setDpadToggleState(btn: HTMLButtonElement, enabled: boolean): void {
  const label = enabled ? DPAD_TOGGLE_LABEL_HIDE : DPAD_TOGGLE_LABEL_SHOW;
  btn.setAttribute('aria-pressed', String(enabled));
  btn.setAttribute('aria-label', label);
  btn.title = label;
}
