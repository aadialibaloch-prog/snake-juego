import {
  COSMETIC_CATALOG,
  type CosmeticCategory,
  type CosmeticItem,
  describeUnlock,
  isItemUnlocked,
  type SelectedCosmetics,
  type UnlockContext,
} from '../cosmetics/catalog';
import { createGameState } from '../game/state';
import { createParticlePool } from '../render/effects';
import { drawApple, drawBonusFruit } from '../render/food';
import { drawSnake, type SnakeAnimState } from '../render/snake';
import { resolvePalette } from '../render/themes';
import { renderCosmeticThumbSvg } from './cosmetic-previews';
import { iconSvg } from './icons';
import { isTouchDevice } from './touch-controls';

export interface CustomizeCallbacks {
  onSelect(next: SelectedCosmetics): void;
  onSurprise(): SelectedCosmetics;
  onClose(): void;
}

export interface CustomizePanel {
  open(selected: SelectedCosmetics, ctx: UnlockContext, trigger: HTMLElement): void;
  close(): void;
  isOpen(): boolean;
}

interface TabDef {
  readonly id: string;
  readonly label: string;
  readonly categories: readonly CosmeticCategory[];
}

const TABS: readonly TabDef[] = [
  { id: 'snake', label: 'Serpiente', categories: ['color', 'pattern'] },
  { id: 'face', label: 'Cara', categories: ['head', 'accessory', 'eyes'] },
  { id: 'fruit', label: 'Fruta', categories: ['fruit', 'bonusFruit'] },
  { id: 'env', label: 'Entorno', categories: ['environment'] },
  { id: 'fx', label: 'Efectos', categories: ['effect'] },
  { id: 'sound', label: 'Sonido', categories: ['sound'] },
];

export function createCustomizePanel(
  boardWrap: HTMLElement,
  callbacks: CustomizeCallbacks,
): CustomizePanel {
  const sheet = document.createElement('section');
  sheet.className = 'customize-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', 'Personalizar');

  sheet.innerHTML = `
    <div class="settings-header">
      <h2>Personalizar</h2>
      <div class="hud-actions">
        <button type="button" class="btn-secondary customize-surprise" data-cus="surprise" aria-label="Sorpresa">
          ${iconSvg('dice')} <span>Sorpresa</span>
        </button>
        <button type="button" class="btn-secondary customize-surprise" data-cus="done">Listo</button>
        <button type="button" class="icon-btn" data-cus="close" aria-label="Cerrar Personalizar">
          ${iconSvg('close')}
        </button>
      </div>
    </div>
    <div class="customize-preview-stage">
      <canvas class="customize-live-canvas" width="380" height="96" aria-label="Vista previa en vivo"></canvas>
    </div>
    <div class="customize-tabs" role="tablist" data-cus="tabs"></div>
    <p class="customize-status" data-cus="status" aria-live="polite"></p>
    <div class="customize-grid" data-cus="grid"></div>
  `;

  boardWrap.appendChild(sheet);

  const closeBtn = sheet.querySelector<HTMLButtonElement>('[data-cus="close"]')!;
  const doneBtn = sheet.querySelector<HTMLButtonElement>('[data-cus="done"]')!;
  const surpriseBtn = sheet.querySelector<HTMLButtonElement>('[data-cus="surprise"]')!;
  const previewCanvas = sheet.querySelector<HTMLCanvasElement>('.customize-live-canvas')!;
  const previewCtx = previewCanvas.getContext('2d');
  const tabsEl = sheet.querySelector<HTMLElement>('[data-cus="tabs"]')!;
  const statusEl = sheet.querySelector<HTMLElement>('[data-cus="status"]')!;
  const gridEl = sheet.querySelector<HTMLElement>('[data-cus="grid"]')!;

  const previewState = createGameState({ cols: 10, rows: 3, seed: 1 });
  previewState.snake = [
    { x: 5, y: 1 },
    { x: 4, y: 1 },
    { x: 3, y: 1 },
    { x: 2, y: 1 },
  ];
  previewState.food = { x: 8, y: 1 };
  const previewAnim: SnakeAnimState = {
    prevHead: null,
    prevTail: null,
    eatUntilMs: 0,
    bulgeStartMs: 0,
    lastMoveMs: 0,
    headAngle: 0,
    targetAngle: 0,
    angleFrom: 0,
    angleStartMs: 0,
    deathStartMs: 0,
    bestScore: 0,
  };
  const previewParticles = createParticlePool();

  let activeTab = TABS[0]!;
  let currentSelected: SelectedCosmetics | null = null;
  let previewCosmetics: SelectedCosmetics | null = null;
  let currentCtx: UnlockContext = { level: 1, maxStreak: 0, bestEverScore: 0 };
  let lastTrigger: HTMLElement | null = null;
  let rafId = 0;
  let lastFrameMs = 0;

  const idleHint = (): string =>
    isTouchDevice()
      ? `Nivel ${currentCtx.level} · Toca una opción para equipar`
      : `Nivel ${currentCtx.level} · Pasa el ratón para previsualizar`;

  function drawPreviewFrame(nowMs: number): void {
    if (sheet.hidden || !previewCtx || !previewCosmetics) {
      rafId = 0;
      return;
    }
    if (lastFrameMs !== 0 && nowMs - lastFrameMs < 32) {
      rafId = window.requestAnimationFrame(drawPreviewFrame);
      return;
    }
    const dt = lastFrameMs === 0 ? 33.33 : Math.min(60, nowMs - lastFrameMs);
    lastFrameMs = nowMs;

    const cellSize = 32;
    const cols = 12;
    const rows = 3;
    const palette = resolvePalette(previewCosmetics.environment, previewCosmetics.color);

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        previewCtx.fillStyle = (x + y) % 2 === 0 ? palette.boardLight : palette.boardDark;
        previewCtx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
      }
    }

    if (previewState.food) {
      drawApple(
        previewCtx,
        previewState.food,
        cellSize,
        nowMs,
        0,
        palette,
        2,
        previewCosmetics.fruit,
      );
    }
    if (activeTab.id === 'fruit') {
      drawBonusFruit(
        previewCtx,
        { cell: { x: 10, y: 1 }, remainingMs: 4800 },
        cellSize,
        nowMs,
        palette,
        2,
        previewCosmetics.bonusFruit,
      );
    }
    drawSnake(
      previewCtx,
      previewState,
      previewAnim,
      0,
      cellSize,
      nowMs,
      palette,
      2,
      previewCosmetics,
    );
    previewParticles.updateAndDraw(
      previewCtx,
      dt,
      palette.particleColors,
      previewCosmetics.effect === 'ninguno',
    );

    rafId = window.requestAnimationFrame(drawPreviewFrame);
  }

  function ensurePreviewLoop(): void {
    if (rafId === 0 && !sheet.hidden) {
      lastFrameMs = 0;
      rafId = window.requestAnimationFrame(drawPreviewFrame);
    }
  }

  function renderTabs(): void {
    tabsEl.innerHTML = '';
    for (const tab of TABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'customize-tab';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(tab.id === activeTab.id));
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        activeTab = tab;
        statusEl.textContent = idleHint();
        renderTabs();
        renderGrid();
      });
      tabsEl.appendChild(btn);
    }
  }

  function renderGrid(): void {
    if (!currentSelected) {
      return;
    }
    gridEl.innerHTML = '';
    const items = COSMETIC_CATALOG.filter((i) => activeTab.categories.includes(i.category));

    for (const item of items) {
      const unlocked = isItemUnlocked(item, currentCtx);
      const isSelected = currentSelected[item.category] === item.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cosmetic-item${isSelected ? ' is-selected' : ''}${unlocked ? '' : ' is-locked'}`;
      btn.dataset['itemId'] = item.id;
      btn.dataset['category'] = item.category;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.setAttribute(
        'aria-label',
        unlocked ? item.name : `${item.name} (${describeUnlock(item)})`,
      );

      btn.innerHTML = `
        <span class="cosmetic-thumb-wrap">
          ${renderCosmeticThumbSvg(item)}
          ${unlocked ? '' : '<span class="lock-pip" aria-hidden="true">🔒</span>'}
        </span>
        <span class="cosmetic-name">${item.name}</span>
      `;

      const previewHover = (): void => {
        if (!currentSelected) return;
        if (unlocked) {
          previewCosmetics = { ...currentSelected, [item.category]: item.id };
          statusEl.textContent = `Vista previa: ${item.name}`;
          if (item.category === 'effect' && item.id !== 'ninguno') {
            previewParticles.spawnBurst(8.5 * 32, 1.5 * 32, 32);
          }
        } else {
          statusEl.textContent = `🔒 ${item.name}: ${describeUnlock(item)}`;
        }
      };

      btn.addEventListener('mouseenter', previewHover);
      btn.addEventListener('focus', previewHover);
      btn.addEventListener('click', () => {
        handleItemTap(item, unlocked);
      });
      gridEl.appendChild(btn);
    }
  }

  gridEl.addEventListener('mouseleave', () => {
    if (currentSelected) {
      previewCosmetics = { ...currentSelected };
      statusEl.textContent = idleHint();
    }
  });

  function handleItemTap(item: CosmeticItem, unlocked: boolean): void {
    if (!unlocked) {
      statusEl.textContent = `🔒 ${item.name}: ${describeUnlock(item)}`;
      return;
    }
    if (!currentSelected) {
      return;
    }
    currentSelected = { ...currentSelected, [item.category]: item.id };
    previewCosmetics = { ...currentSelected };
    statusEl.textContent = `✓ ${item.name} seleccionado`;
    if (item.category === 'effect' && item.id !== 'ninguno') {
      previewParticles.spawnBurst(8.5 * 32, 1.5 * 32, 32);
    }
    callbacks.onSelect(currentSelected);
    for (const el of gridEl.querySelectorAll<HTMLButtonElement>(
      `[data-category="${item.category}"]`,
    )) {
      const selected = el.dataset['itemId'] === item.id;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-pressed', String(selected));
    }
  }

  function closePanel(): void {
    if (sheet.hidden) {
      return;
    }
    sheet.hidden = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    callbacks.onClose();
    lastTrigger?.focus();
  }

  closeBtn.addEventListener('click', closePanel);
  doneBtn.addEventListener('click', closePanel);
  surpriseBtn.addEventListener('click', () => {
    currentSelected = callbacks.onSurprise();
    previewCosmetics = { ...currentSelected };
    previewParticles.spawnBurst(8.5 * 32, 1.5 * 32, 32);
    statusEl.textContent = '🎲 ¡Combinación sorpresa aplicada!';
    renderGrid();
  });

  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closePanel();
      return;
    }
    if (e.key !== 'Tab') {
      return;
    }
    const focusables = Array.from(sheet.querySelectorAll<HTMLElement>('button')).filter(
      (el) => !el.hasAttribute('disabled'),
    );
    if (focusables.length === 0) {
      return;
    }
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  return {
    open(selected: SelectedCosmetics, ctx: UnlockContext, trigger: HTMLElement): void {
      currentSelected = { ...selected };
      previewCosmetics = { ...selected };
      currentCtx = ctx;
      lastTrigger = trigger;
      statusEl.textContent = idleHint();
      renderTabs();
      renderGrid();
      sheet.hidden = false;
      ensurePreviewLoop();
      closeBtn.focus();
    },
    close: closePanel,
    isOpen(): boolean {
      return !sheet.hidden;
    },
  };
}
