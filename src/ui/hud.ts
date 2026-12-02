import { formatNumber, getStrings } from '../platform/i18n';
import { iconSvg } from './icons';

export interface HudCallbacks {
  onToggleSound(): void;
  onTogglePause(): void;
}

export interface HudController {
  readonly element: HTMLElement;
  updateScore(score: number, best: number): void;
  setSound(enabled: boolean): void;
  setPaused(paused: boolean, canPause: boolean): void;
}

export function createHud(callbacks: HudCallbacks): HudController {
  const s = getStrings();
  const hud = document.createElement('div');
  hud.className = 'hud';

  hud.innerHTML = `
    <div class="hud-scores">
      <div class="hud-stat" aria-label="${s.score}">
        ${iconSvg('apple')}
        <span data-hud="score">0</span>
      </div>
      <div class="hud-stat" aria-label="${s.bestScore}">
        ${iconSvg('trophy')}
        <span data-hud="best">0</span>
      </div>
    </div>
    <div class="hud-actions">
      <button type="button" class="icon-btn" data-hud="sound" aria-label="${s.sound}" aria-pressed="true">
        ${iconSvg('sound-on')}
      </button>
      <button type="button" class="icon-btn" data-hud="pause" aria-label="${s.pause}" disabled>
        ${iconSvg('pause')}
      </button>
    </div>
  `;

  const scoreEl = hud.querySelector<HTMLElement>('[data-hud="score"]')!;
  const bestEl = hud.querySelector<HTMLElement>('[data-hud="best"]')!;
  const soundBtn = hud.querySelector<HTMLButtonElement>('[data-hud="sound"]')!;
  const pauseBtn = hud.querySelector<HTMLButtonElement>('[data-hud="pause"]')!;

  soundBtn.addEventListener('click', () => callbacks.onToggleSound());
  pauseBtn.addEventListener('click', () => callbacks.onTogglePause());

  return {
    element: hud,
    updateScore(score: number, best: number): void {
      scoreEl.textContent = formatNumber(score);
      bestEl.textContent = formatNumber(best);
    },
    setSound(enabled: boolean): void {
      soundBtn.setAttribute('aria-pressed', String(enabled));
      soundBtn.innerHTML = iconSvg(enabled ? 'sound-on' : 'sound-off');
    },
    setPaused(paused: boolean, canPause: boolean): void {
      pauseBtn.disabled = !canPause;
      pauseBtn.setAttribute('aria-label', paused ? s.resume : s.pause);
      pauseBtn.innerHTML = iconSvg(paused ? 'play' : 'pause');
    },
  };
}
