import { GAME_MODES } from '../game/modes';
import { type Difficulty, type FoodCount, type GameModeId, type MapSize } from '../game/types';
import { iconSvg } from './icons';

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

export function createModesPanel(
  boardWrap: HTMLElement,
  callbacks: {
    onApply(next: ModesSelection): void;
    onClose(): void;
  },
): ModesPanel {
  const sheet = document.createElement('section');
  sheet.className = 'customize-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', 'Modos de juego');

  sheet.innerHTML = `
    <div class="settings-header">
      <h2>Modos y tablero</h2>
      <button type="button" class="icon-btn" data-modes="close" aria-label="Cerrar Modos">
        ${iconSvg('close')}
      </button>
    </div>
    <div class="modes-controls">
      <label class="setting-row">
        <span>Velocidad</span>
        <select data-modes="speed">
          <option value="calm">🐢 Tranquilo</option>
          <option value="normal">🐍 Normal</option>
          <option value="fast">🐇 Rápido</option>
        </select>
      </label>
      <label class="setting-row">
        <span>Tamaño</span>
        <select data-modes="size">
          <option value="small">Pequeño (10×9)</option>
          <option value="normal">Normal (15×15)</option>
          <option value="large">Grande (21×19)</option>
        </select>
      </label>
      <label class="setting-row">
        <span>Frutas</span>
        <select data-modes="foodCount">
          <option value="1">1 fruta</option>
          <option value="3">3 frutas</option>
          <option value="5">5 frutas</option>
        </select>
      </label>
    </div>
    <div class="modes-grid" data-modes="grid"></div>
  `;

  boardWrap.appendChild(sheet);

  const closeBtn = sheet.querySelector<HTMLButtonElement>('[data-modes="close"]')!;
  const speedSel = sheet.querySelector<HTMLSelectElement>('[data-modes="speed"]')!;
  const sizeSel = sheet.querySelector<HTMLSelectElement>('[data-modes="size"]')!;
  const foodSel = sheet.querySelector<HTMLSelectElement>('[data-modes="foodCount"]')!;
  const gridEl = sheet.querySelector<HTMLElement>('[data-modes="grid"]')!;

  let current: ModesSelection = {
    gameMode: 'clasico',
    mapSize: 'normal',
    foodCount: 1,
    difficulty: 'normal',
  };
  let lastTrigger: HTMLElement | null = null;

  function emit(): void {
    current = {
      gameMode: current.gameMode,
      mapSize: sizeSel.value as MapSize,
      foodCount: Number(foodSel.value) as FoodCount,
      difficulty: speedSel.value as Difficulty,
    };
    callbacks.onApply(current);
  }

  for (const el of [speedSel, sizeSel, foodSel]) {
    el.addEventListener('change', emit);
  }

  function renderGrid(): void {
    gridEl.innerHTML = '';
    for (const m of GAME_MODES) {
      const selected = m.id === current.gameMode;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mode-card${selected ? ' is-selected' : ''}`;
      btn.setAttribute('aria-pressed', String(selected));
      btn.innerHTML = `
        <span class="mode-badge" style="background:${m.badgeColor}">🐍</span>
        <span class="mode-name">${m.name}</span>
        <span class="mode-sub">${m.costumeName}</span>
      `;
      btn.title = m.desc;
      btn.addEventListener('click', () => {
        current = { ...current, gameMode: m.id };
        renderGrid();
        emit();
      });
      gridEl.appendChild(btn);
    }
  }

  function closePanel(): void {
    if (sheet.hidden) return;
    sheet.hidden = true;
    callbacks.onClose();
    lastTrigger?.focus();
  }

  closeBtn.addEventListener('click', closePanel);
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
      speedSel.value = sel.difficulty;
      sizeSel.value = sel.mapSize;
      foodSel.value = String(sel.foodCount);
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
