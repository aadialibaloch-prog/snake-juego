import { formatNumber, getStrings } from '../platform/i18n';
import { iconSvg, resolveVolumeIcon } from './icons';

export interface HudCallbacks {
  onToggleSound(): void;
  onTogglePause(): void;
  onOpenAudio?: (trigger: HTMLElement) => void;
  onOpenModes?: (trigger: HTMLElement) => void;
}

export interface HudController {
  readonly element: HTMLElement;
  updateScore(score: number, best: number): void;
  setSound(enabled: boolean, masterVolume?: number): void;
  setPaused(paused: boolean, canPause: boolean): void;
  setMode(modeName: string): void;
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
      <div class="hud-progress" aria-hidden="true">
        <div class="hud-progress-fill" data-hud="progress"></div>
      </div>
    </div>
    <div class="hud-actions">
      <button type="button" class="icon-btn hud-mode-btn" data-hud="modes" aria-label="Cambiar modo de juego">
        ${iconSvg('gamepad')}
        <span class="hud-mode-label" data-hud="mode-name">Clásico</span>
      </button>
      <button type="button" class="icon-btn" data-hud="sound" aria-label="${s.sound}" aria-pressed="true">
        ${iconSvg('sound-high')}
      </button>
      <button type="button" class="icon-btn" data-hud="audio" aria-label="Controles de audio">
        ${iconSvg('music')}
      </button>
      <button type="button" class="icon-btn" data-hud="pause" aria-label="${s.pause}" disabled>
        ${iconSvg('pause')}
      </button>
    </div>
  `;

  const scoreEl = hud.querySelector<HTMLElement>('[data-hud="score"]')!;
  const bestEl = hud.querySelector<HTMLElement>('[data-hud="best"]')!;
  const progressEl = hud.querySelector<HTMLElement>('[data-hud="progress"]')!;
  const modesBtn = hud.querySelector<HTMLButtonElement>('[data-hud="modes"]')!;
  const modeNameEl = hud.querySelector<HTMLElement>('[data-hud="mode-name"]')!;
  const soundBtn = hud.querySelector<HTMLButtonElement>('[data-hud="sound"]')!;
  const audioBtn = hud.querySelector<HTMLButtonElement>('[data-hud="audio"]')!;
  const pauseBtn = hud.querySelector<HTMLButtonElement>('[data-hud="pause"]')!;

  modesBtn.addEventListener('click', () => callbacks.onOpenModes?.(modesBtn));
  soundBtn.addEventListener('click', () => callbacks.onToggleSound());
  audioBtn.addEventListener('click', () => callbacks.onOpenAudio?.(audioBtn));
  pauseBtn.addEventListener('click', () => callbacks.onTogglePause());

  return {
    element: hud,
    updateScore(score: number, best: number): void {
      const formatted = formatNumber(score);
      if (scoreEl.textContent !== formatted) {
        scoreEl.textContent = formatted;
        scoreEl.classList.remove('pop');
        void scoreEl.offsetWidth;
        scoreEl.classList.add('pop');
      }
      bestEl.textContent = formatNumber(best);
      const pct = best > 0 ? Math.min(100, Math.round((score / best) * 100)) : 0;
      progressEl.style.width = `${pct}%`;
    },
    setSound(enabled: boolean, masterVolume = 70): void {
      soundBtn.setAttribute('aria-pressed', String(enabled));
      soundBtn.setAttribute('aria-label', enabled ? 'Silenciar todo el audio' : 'Activar audio');
      soundBtn.innerHTML = iconSvg(resolveVolumeIcon(masterVolume, enabled));
    },
    setPaused(paused: boolean, canPause: boolean): void {
      pauseBtn.disabled = !canPause;
      pauseBtn.setAttribute('aria-label', paused ? s.resume : s.pause);
      pauseBtn.innerHTML = iconSvg(paused ? 'play' : 'pause');
    },
    setMode(modeName: string): void {
      modeNameEl.textContent = modeName;
      modesBtn.setAttribute('aria-label', `Modo: ${modeName}. Cambiar modo`);
    },
  };
}
