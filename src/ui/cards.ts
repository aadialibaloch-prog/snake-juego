import { type GameStatus } from '../game/types';
import { formatNumber, getStrings } from '../platform/i18n';
import { getAmbientCharacterSvg } from '../render/characters';
import { type ThemeId } from '../render/themes';
import { iconSvg } from './icons';

export interface CardCallbacks {
  onStart(): void;
  onResume(): void;
  onRestart(): void;
  onOpenSettings(trigger: HTMLElement): void;
  onShare(): Promise<void> | void;
}

export interface CardsController {
  showState(
    status: GameStatus,
    score: number,
    best: number,
    isNewRecord: boolean,
    showHint: boolean,
  ): void;
  setTheme(theme: ThemeId, animate: boolean): void;
  setShareFeedback(copied: boolean): void;
}

export function createCards(boardWrap: HTMLElement, callbacks: CardCallbacks): CardsController {
  const s = getStrings();

  const startCard = document.createElement('section');
  startCard.className = 'overlay-card';
  startCard.setAttribute('aria-label', s.play);
  startCard.innerHTML = `
    <div class="ambient-slot" data-card="ambient-start"></div>
    <h2 class="card-title">Snake Juego</h2>
    <p class="first-hint" data-card="hint">${s.hint}</p>
    <button type="button" class="btn-primary" data-card="play">${s.play}</button>
    <button type="button" class="btn-secondary" data-card="start-settings">
      ${iconSvg('gear')} <span>${s.settings}</span>
    </button>
  `;

  const pauseCard = document.createElement('section');
  pauseCard.className = 'overlay-card';
  pauseCard.hidden = true;
  pauseCard.setAttribute('aria-label', s.pause);
  pauseCard.innerHTML = `
    <h2 class="card-title">${s.pause}</h2>
    <button type="button" class="btn-primary" data-card="resume">${s.resume}</button>
    <button type="button" class="btn-secondary" data-card="pause-settings">
      ${iconSvg('gear')} <span>${s.settings}</span>
    </button>
  `;

  const endCard = document.createElement('section');
  endCard.className = 'overlay-card';
  endCard.hidden = true;
  endCard.setAttribute('aria-label', s.playAgain);
  endCard.innerHTML = `
    <div class="ambient-slot" data-card="ambient-end"></div>
    <span class="record-badge" data-card="record" hidden>${s.newRecord}</span>
    <h2 class="card-title" data-card="end-title"></h2>
    <div class="card-scores">
      <div class="card-score-item">
        <span>${s.score}</span>
        <strong data-card="end-score">0</strong>
      </div>
      <div class="card-score-item">
        <span>${s.bestScore}</span>
        <strong data-card="end-best">0</strong>
      </div>
    </div>
    <button type="button" class="btn-primary" data-card="restart">${s.playAgain}</button>
    <div class="card-secondary-actions">
      <button type="button" class="btn-secondary" data-card="end-settings">
        ${iconSvg('gear')} <span>${s.settings}</span>
      </button>
      <button type="button" class="btn-secondary" data-card="share">
        ${iconSvg('share')} <span data-card="share-label">${s.share}</span>
      </button>
    </div>
  `;

  boardWrap.append(startCard, pauseCard, endCard);

  const ambientStart = startCard.querySelector<HTMLElement>('[data-card="ambient-start"]')!;
  const ambientEnd = endCard.querySelector<HTMLElement>('[data-card="ambient-end"]')!;
  const hintEl = startCard.querySelector<HTMLElement>('[data-card="hint"]')!;
  const playBtn = startCard.querySelector<HTMLButtonElement>('[data-card="play"]')!;
  const startSettingsBtn = startCard.querySelector<HTMLButtonElement>(
    '[data-card="start-settings"]',
  )!;
  const resumeBtn = pauseCard.querySelector<HTMLButtonElement>('[data-card="resume"]')!;
  const pauseSettingsBtn = pauseCard.querySelector<HTMLButtonElement>(
    '[data-card="pause-settings"]',
  )!;
  const recordBadge = endCard.querySelector<HTMLElement>('[data-card="record"]')!;
  const endTitle = endCard.querySelector<HTMLElement>('[data-card="end-title"]')!;
  const endScore = endCard.querySelector<HTMLElement>('[data-card="end-score"]')!;
  const endBest = endCard.querySelector<HTMLElement>('[data-card="end-best"]')!;
  const restartBtn = endCard.querySelector<HTMLButtonElement>('[data-card="restart"]')!;
  const endSettingsBtn = endCard.querySelector<HTMLButtonElement>('[data-card="end-settings"]')!;
  const shareBtn = endCard.querySelector<HTMLButtonElement>('[data-card="share"]')!;
  const shareLabel = endCard.querySelector<HTMLElement>('[data-card="share-label"]')!;

  playBtn.addEventListener('click', () => callbacks.onStart());
  resumeBtn.addEventListener('click', () => callbacks.onResume());
  restartBtn.addEventListener('click', () => callbacks.onRestart());
  startSettingsBtn.addEventListener('click', () => callbacks.onOpenSettings(startSettingsBtn));
  pauseSettingsBtn.addEventListener('click', () => callbacks.onOpenSettings(pauseSettingsBtn));
  endSettingsBtn.addEventListener('click', () => callbacks.onOpenSettings(endSettingsBtn));
  shareBtn.addEventListener('click', () => void callbacks.onShare());

  return {
    showState(
      status: GameStatus,
      score: number,
      best: number,
      isNewRecord: boolean,
      showHint: boolean,
    ): void {
      startCard.hidden = status !== 'READY';
      pauseCard.hidden = status !== 'PAUSED';
      endCard.hidden = status !== 'GAME_OVER' && status !== 'WON';

      hintEl.hidden = !showHint;

      if (status === 'PAUSED') {
        resumeBtn.focus();
      } else if (status === 'GAME_OVER' || status === 'WON') {
        endTitle.textContent = status === 'WON' ? s.won : s.score;
        endScore.textContent = formatNumber(score);
        endBest.textContent = formatNumber(best);
        recordBadge.hidden = !isNewRecord;
        shareLabel.textContent = s.share;
        restartBtn.focus();
      }
    },

    setTheme(theme: ThemeId, animate: boolean): void {
      const svg = getAmbientCharacterSvg(theme);
      ambientStart.innerHTML = svg;
      ambientEnd.innerHTML = svg;
      ambientStart.classList.toggle('no-motion', !animate);
      ambientEnd.classList.toggle('no-motion', !animate);
    },

    setShareFeedback(copied: boolean): void {
      shareLabel.textContent = copied ? '✓' : s.share;
    },
  };
}
