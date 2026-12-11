import { GAME_MODES, getModeMeta } from '../game/modes';
import { type Difficulty, type FoodCount, type GameModeId, type MapSize } from '../game/types';
import { iconSvg } from './icons';
import { renderModeBadgeSvg, renderModePreviewBoardSvg } from './mode-badges';

export interface ModesSelection {
  gameMode: GameModeId;
  mapSize: MapSize;
  foodCount: FoodCount;
  difficulty: Difficulty;
}

export interface ModesPanel {
  open(current: ModesSelection, trigger: HTMLElement): void;
  close(): void;
  isOpen(): boolean;
}

const SPEED_OPTS: readonly { id: Difficulty; label: string }[] = [
  { id: 'calm', label: '🐢 Lento' },
  { id: 'normal', label: '🐍 Normal' },
  { id: 'fast', label: '🐇 Rápido' },
];

const SIZE_OPTS: readonly { id: MapSize; label: string }[] = [
  { id: 'small', label: '10×9' },
  { id: 'normal', label: '15×15' },
  { id: 'large', label: '21×19' },
];

const FOOD_OPTS: readonly FoodCount[] = [1, 3, 5];

export function createModesPanel(
  boardWrap: HTMLElement,
  callbacks: {
    onApply(next: ModesSelection): void;
    onClose(): void;
  },
): ModesPanel {
  const sheet = document.createElement('section');
  sheet.className = 'customize-sheet modes-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', 'Modos de juego');

  sheet.innerHTML = `
    <div class="settings-header">
      <h2>Modos de juego</h2>
      <div class="hud-actions">
        <button type="button" class="btn-secondary customize-surprise" data-modes="done">Listo</button>
        <button type="button" class="icon-btn" data-modes="close" aria-label="Cerrar Modos">
          ${iconSvg('close')}
        </button>
      </div>
    </div>
    <div class="mode-preview-stage" data-modes="preview"></div>
    <div class="pill-groups" data-modes="pills"></div>
    <div class="modes-grid" data-modes="grid"></div>
  `;

  boardWrap.appendChild(sheet);

  const closeBtn = sheet.querySelector<HTMLButtonElement>('[data-modes="close"]')!;
  const doneBtn = sheet.querySelector<HTMLButtonElement>('[data-modes="done"]')!;
  const previewEl = sheet.querySelector<HTMLElement>('[data-modes="preview"]')!;
  const pillsEl = sheet.querySelector<HTMLElement>('[data-modes="pills"]')!;
  const gridEl = sheet.querySelector<HTMLElement>('[data-modes="grid"]')!;

  let current: ModesSelection = {
    gameMode: 'clasico',
    mapSize: 'normal',
    foodCount: 1,
    difficulty: 'normal',
  };
  let previewModeId: GameModeId = 'clasico';
  let lastTrigger: HTMLElement | null = null;

  function renderPreview(modeId: GameModeId): void {
    previewModeId = modeId;
    const m = getModeMeta(modeId);
    const wallLabel = m.wallMode === 'wrap' ? 'Sin paredes' : 'Con paredes';
    previewEl.innerHTML = `
      <div class="mode-preview-info">
        <div class="mode-preview-head">
          ${renderModeBadgeSvg(m.id, 44)}
          <div>
            <div class="mode-preview-title">${m.name}</div>
            <div class="mode-preview-meta">${m.costumeName} · ${wallLabel}</div>
          </div>
        </div>
        <p class="mode-preview-desc">${m.desc}</p>
      </div>
      ${renderModePreviewBoardSvg(m.id)}
    `;
  }

  function renderPills(): void {
    pillsEl.innerHTML = '';

    const makeGroup = (
      label: string,
      items: readonly { label: string; active: boolean; onClick: () => void }[],
    ) => {
      const wrap = document.createElement('div');
      wrap.className = 'pill-group';
      const lbl = document.createElement('span');
      lbl.className = 'pill-label';
      lbl.textContent = label;
      const row = document.createElement('div');
      row.className = 'pill-row';
      for (const item of items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `pill-btn${item.active ? ' is-active' : ''}`;
        b.setAttribute('aria-pressed', String(item.active));
        b.textContent = item.label;
        b.addEventListener('click', item.onClick);
        row.appendChild(b);
      }
      wrap.append(lbl, row);
      pillsEl.appendChild(wrap);
    };

    makeGroup(
      'Velocidad',
      SPEED_OPTS.map((o) => ({
        label: o.label,
        active: current.difficulty === o.id,
        onClick: () => {
          current = { ...current, difficulty: o.id };
          renderPills();
          callbacks.onApply(current);
        },
      })),
    );

    makeGroup(
      'Tablero',
      SIZE_OPTS.map((o) => ({
        label: o.label,
        active: current.mapSize === o.id,
        onClick: () => {
          current = { ...current, mapSize: o.id };
          renderPills();
          callbacks.onApply(current);
        },
      })),
    );

    makeGroup(
      'Frutas',
      FOOD_OPTS.map((n) => ({
        label: String(n),
        active: current.foodCount === n,
        onClick: () => {
          current = { ...current, foodCount: n };
          renderPills();
          callbacks.onApply(current);
        },
      })),
    );
  }

  function renderGrid(): void {
    gridEl.innerHTML = '';
    for (const m of GAME_MODES) {
      const selected = m.id === current.gameMode;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mode-card${selected ? ' is-selected' : ''}`;
      btn.setAttribute('aria-pressed', String(selected));
      btn.setAttribute('aria-label', `${m.name}: ${m.desc}`);
      btn.innerHTML = `
        ${renderModeBadgeSvg(m.id, 40)}
        <span class="mode-name">${m.name}</span>
      `;
      btn.addEventListener('mouseenter', () => {
        if (previewModeId !== m.id) renderPreview(m.id);
      });
      btn.addEventListener('focus', () => {
        if (previewModeId !== m.id) renderPreview(m.id);
      });
      btn.addEventListener('click', () => {
        current = { ...current, gameMode: m.id };
        renderPreview(m.id);
        renderGrid();
        callbacks.onApply(current);
      });
      gridEl.appendChild(btn);
    }
  }

  gridEl.addEventListener('mouseleave', () => {
    if (previewModeId !== current.gameMode) {
      renderPreview(current.gameMode);
    }
  });

  function closePanel(): void {
    if (sheet.hidden) return;
    sheet.hidden = true;
    callbacks.onClose();
    lastTrigger?.focus();
  }

  closeBtn.addEventListener('click', closePanel);
  doneBtn.addEventListener('click', closePanel);
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closePanel();
    }
  });

  return {
    open(sel: ModesSelection, trigger: HTMLElement): void {
      current = { ...sel };
      lastTrigger = trigger;
      renderPreview(sel.gameMode);
      renderPills();
      renderGrid();
      sheet.hidden = false;
      closeBtn.focus();
    },
    close: closePanel,
    isOpen(): boolean {
      return !sheet.hidden;
    },
  };
}
