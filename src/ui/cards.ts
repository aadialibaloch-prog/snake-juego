import { type GameStatus } from '../game/types';
import { formatNumber, getStrings } from '../platform/i18n';
import { getSunriseBackdropSvg } from '../render/backdrop';
import { getAmbientCharacterSvg } from '../render/characters';
import { type ThemeId } from '../render/themes';
import { iconSvg } from './icons';

export interface CardCallbacks {
  onStart(): void;
  onResume(): void;
  onRestart(): void;
  onOpenModes(trigger: HTMLElement): void;
  onOpenSettings(trigger: HTMLElement): void;
  onOpenCustomize(trigger: HTMLElement): void;
  onSurprise(): void;
  onShare(): Promise<void> | void;
}

export interface RetentionSummary {
  totalApples: number;
  streak: number;
  level: number;
  xpPct: number;
  missionLabel: string | null;
  showMissions: boolean;
}

export interface CardsController {
  showState(
    status: GameStatus,
    score: number,
    best: number,
    isNewRecord: boolean,
    showHint: boolean,
    retention?: RetentionSummary,
  ): void;
  setTheme(theme: ThemeId, animate: boolean): void;
  setShareFeedback(copied: boolean): void;
  showToast(text: string): void;
}

export function createCards(boardWrap: HTMLElement, callbacks: CardCallbacks): CardsController {
  const s = getStrings();

  const startCard = document.createElement('section');
  startCard.className = 'overlay-card start-card';
  startCard.setAttribute('aria-label', s.play);
  startCard.innerHTML = `
    ${getSunriseBackdropSvg()}
    <div class="card-content">
      <div class="ambient-slot" data-card="ambient-start"></div>
      <div class="start-stats" data-card="start-stats">
        <span>${iconSvg('trophy')} <strong data-card="start-best">0</strong></span>
        <span>${iconSvg('apple')} <strong data-card="start-apples">0</strong></span>
        <span data-card="streak-wrap">🔥 <strong data-card="start-streak">0</strong></span>
      </div>
      <div class="mission-chip" data-card="mission-chip" hidden></div>
      <p class="first-hint" data-card="hint">${s.hint}</p>
      <button type="button" class="btn-primary btn-pulse" data-card="play">
        ${iconSvg('play')} <span>${s.play}</span>
      </button>
      <div class="card-secondary-actions">
        <button type="button" class="btn-secondary" data-card="start-modes" aria-label="Modos">
          ${iconSvg('gamepad')} <span>Modos</span>
        </button>
        <button type="button" class="btn-secondary" data-card="start-customize" aria-label="${s.customize}">
          ${iconSvg('palette')}
        </button>
        <button type="button" class="btn-secondary" data-card="start-surprise" aria-label="${s.surprise}">
          ${iconSvg('dice')}
        </button>
        <button type="button" class="btn-secondary" data-card="start-settings" aria-label="${s.settings}">
          ${iconSvg('gear')}
        </button>
      </div>
    </div>
  `;

  const pauseCard = document.createElement('section');
  pauseCard.className = 'overlay-card';
  pauseCard.hidden = true;
  pauseCard.setAttribute('aria-label', s.pause);
  pauseCard.innerHTML = `
    <h2 class="card-title">${s.pause}</h2>
    <button type="button" class="btn-primary" data-card="resume">${s.resume}</button>
    <div class="card-secondary-actions">
      <button type="button" class="btn-secondary" data-card="pause-modes" aria-label="Modos">
        ${iconSvg('gamepad')} <span>Modos</span>
      </button>
      <button type="button" class="btn-secondary" data-card="pause-settings">
        ${iconSvg('gear')} <span>${s.settings}</span>
      </button>
    </div>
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
    <div class="xp-wrap" data-card="xp-wrap" hidden>
      <span class="xp-label" data-card="xp-label">Nivel 1</span>
      <div class="xp-bar"><div class="xp-bar-fill" data-card="xp-fill"></div></div>
    </div>
    <button type="button" class="btn-primary" data-card="restart">
      ${iconSvg('play')} <span>${s.playAgain}</span>
    </button>
    <div class="card-secondary-actions">
      <button type="button" class="btn-secondary" data-card="end-modes" aria-label="Modos">
        ${iconSvg('gamepad')}
      </button>
      <button type="button" class="btn-secondary" data-card="end-customize" aria-label="${s.customize}">
        ${iconSvg('palette')}
      </button>
      <button type="button" class="btn-secondary" data-card="end-settings" aria-label="${s.settings}">
        ${iconSvg('gear')}
      </button>
      <button type="button" class="btn-secondary" data-card="share">
        ${iconSvg('share')} <span data-card="share-label">${s.share}</span>
      </button>
    </div>
  `;

  boardWrap.append(startCard, pauseCard, endCard);

  const ambientStart = startCard.querySelector<HTMLElement>('[data-card="ambient-start"]')!;
  const ambientEnd = endCard.querySelector<HTMLElement>('[data-card="ambient-end"]')!;
  const startBest = startCard.querySelector<HTMLElement>('[data-card="start-best"]')!;
  const startApples = startCard.querySelector<HTMLElement>('[data-card="start-apples"]')!;
  const startStreak = startCard.querySelector<HTMLElement>('[data-card="start-streak"]')!;
  const streakWrap = startCard.querySelector<HTMLElement>('[data-card="streak-wrap"]')!;
  const missionChip = startCard.querySelector<HTMLElement>('[data-card="mission-chip"]')!;
  const hintEl = startCard.querySelector<HTMLElement>('[data-card="hint"]')!;
  const playBtn = startCard.querySelector<HTMLButtonElement>('[data-card="play"]')!;
  const startModesBtn = startCard.querySelector<HTMLButtonElement>('[data-card="start-modes"]')!;
  const startCustomizeBtn = startCard.querySelector<HTMLButtonElement>(
    '[data-card="start-customize"]',
  )!;
  const startSurpriseBtn = startCard.querySelector<HTMLButtonElement>(
    '[data-card="start-surprise"]',
  )!;
  const startSettingsBtn = startCard.querySelector<HTMLButtonElement>(
    '[data-card="start-settings"]',
  )!;
  const resumeBtn = pauseCard.querySelector<HTMLButtonElement>('[data-card="resume"]')!;
  const pauseModesBtn = pauseCard.querySelector<HTMLButtonElement>('[data-card="pause-modes"]')!;
  const pauseSettingsBtn = pauseCard.querySelector<HTMLButtonElement>(
    '[data-card="pause-settings"]',
  )!;
  const recordBadge = endCard.querySelector<HTMLElement>('[data-card="record"]')!;
  const endTitle = endCard.querySelector<HTMLElement>('[data-card="end-title"]')!;
  const endScore = endCard.querySelector<HTMLElement>('[data-card="end-score"]')!;
  const endBest = endCard.querySelector<HTMLElement>('[data-card="end-best"]')!;
  const xpWrap = endCard.querySelector<HTMLElement>('[data-card="xp-wrap"]')!;
  const xpLabel = endCard.querySelector<HTMLElement>('[data-card="xp-label"]')!;
  const xpFill = endCard.querySelector<HTMLElement>('[data-card="xp-fill"]')!;
  const restartBtn = endCard.querySelector<HTMLButtonElement>('[data-card="restart"]')!;
  const endModesBtn = endCard.querySelector<HTMLButtonElement>('[data-card="end-modes"]')!;
  const endCustomizeBtn = endCard.querySelector<HTMLButtonElement>('[data-card="end-customize"]')!;
  const endSettingsBtn = endCard.querySelector<HTMLButtonElement>('[data-card="end-settings"]')!;
  const shareBtn = endCard.querySelector<HTMLButtonElement>('[data-card="share"]')!;
  const shareLabel = endCard.querySelector<HTMLElement>('[data-card="share-label"]')!;

  let countUpRaf = 0;

  function animateScoreCountUp(target: number): void {
    if (countUpRaf) {
      window.cancelAnimationFrame(countUpRaf);
      countUpRaf = 0;
    }
    if (target <= 0) {
      endScore.textContent = formatNumber(0);
      return;
    }
    const startMs = performance.now();
    const durationMs = 600;
    const step = (now: number): void => {
      const t = Math.min(1, (now - startMs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      endScore.textContent = formatNumber(Math.round(target * eased));
      if (t < 1) {
        countUpRaf = window.requestAnimationFrame(step);
      } else {
        countUpRaf = 0;
      }
    };
    countUpRaf = window.requestAnimationFrame(step);
  }

  playBtn.addEventListener('click', () => callbacks.onStart());
  resumeBtn.addEventListener('click', () => callbacks.onResume());
  restartBtn.addEventListener('click', () => callbacks.onRestart());
  startModesBtn.addEventListener('click', () => callbacks.onOpenModes(startModesBtn));
  startCustomizeBtn.addEventListener('click', () => callbacks.onOpenCustomize(startCustomizeBtn));
  startSurpriseBtn.addEventListener('click', () => callbacks.onSurprise());
  startSettingsBtn.addEventListener('click', () => callbacks.onOpenSettings(startSettingsBtn));
  pauseModesBtn.addEventListener('click', () => callbacks.onOpenModes(pauseModesBtn));
  pauseSettingsBtn.addEventListener('click', () => callbacks.onOpenSettings(pauseSettingsBtn));
  endModesBtn.addEventListener('click', () => callbacks.onOpenModes(endModesBtn));
  endCustomizeBtn.addEventListener('click', () => callbacks.onOpenCustomize(endCustomizeBtn));
  endSettingsBtn.addEventListener('click', () => callbacks.onOpenSettings(endSettingsBtn));
  shareBtn.addEventListener('click', () => void callbacks.onShare());

  return {
    showState(
      status: GameStatus,
      score: number,
      best: number,
      isNewRecord: boolean,
      showHint: boolean,
      retention?: RetentionSummary,
    ): void {
      startCard.hidden = status !== 'READY';
      pauseCard.hidden = status !== 'PAUSED';
      endCard.hidden = status !== 'GAME_OVER' && status !== 'WON';

      startBest.textContent = formatNumber(best);
      hintEl.hidden = !showHint;

      if (retention) {
        startApples.textContent = formatNumber(retention.totalApples);
        streakWrap.hidden = !retention.showMissions;
        startStreak.textContent = formatNumber(retention.streak);
        missionChip.hidden = !retention.showMissions || !retention.missionLabel;
        missionChip.textContent = retention.missionLabel ?? '';
        xpWrap.hidden = !retention.showMissions;
        xpLabel.textContent = `Nivel ${retention.level}`;
        xpFill.style.width = `${retention.xpPct}%`;
      }

      if (status === 'PAUSED') {
        resumeBtn.focus();
      } else if (status === 'GAME_OVER' || status === 'WON') {
        endTitle.textContent = status === 'WON' ? s.won : s.score;
        animateScoreCountUp(score);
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

    showToast(text: string): void {
      const toast = document.createElement('div');
      toast.className = 'toast-banner';
      toast.setAttribute('role', 'status');
      toast.textContent = text;
      document.body.appendChild(toast);
      window.setTimeout(() => toast.remove(), 2600);
    },
  };
}
