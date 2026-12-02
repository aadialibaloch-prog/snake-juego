import {
  COSMETIC_CATALOG,
  type CosmeticCategory,
  type CosmeticItem,
  describeUnlock,
  isItemUnlocked,
  type SelectedCosmetics,
  type UnlockContext,
} from '../cosmetics/catalog';
import { iconSvg } from './icons';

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
  { id: 'fruit', label: 'Fruta', categories: ['fruit'] },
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
        <button type="button" class="icon-btn" data-cus="close" aria-label="Cerrar Personalizar">
          ${iconSvg('close')}
        </button>
      </div>
    </div>
    <div class="customize-tabs" role="tablist" data-cus="tabs"></div>
    <p class="customize-status" data-cus="status" aria-live="polite"></p>
    <div class="customize-grid" data-cus="grid"></div>
  `;

  boardWrap.appendChild(sheet);

  const closeBtn = sheet.querySelector<HTMLButtonElement>('[data-cus="close"]')!;
  const surpriseBtn = sheet.querySelector<HTMLButtonElement>('[data-cus="surprise"]')!;
  const tabsEl = sheet.querySelector<HTMLElement>('[data-cus="tabs"]')!;
  const statusEl = sheet.querySelector<HTMLElement>('[data-cus="status"]')!;
  const gridEl = sheet.querySelector<HTMLElement>('[data-cus="grid"]')!;

  let activeTab = TABS[0]!;
  let currentSelected: SelectedCosmetics | null = null;
  let currentCtx: UnlockContext = { level: 1, maxStreak: 0, bestEverScore: 0 };
  let lastTrigger: HTMLElement | null = null;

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
        statusEl.textContent = '';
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
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.setAttribute(
        'aria-label',
        unlocked ? item.name : `${item.name} (${describeUnlock(item)})`,
      );

      const swatchStyle = item.swatch ? `style="background:${item.swatch}"` : '';
      btn.innerHTML = `
        <span class="cosmetic-swatch" ${swatchStyle}>${unlocked ? '' : '🔒'}</span>
        <span class="cosmetic-name">${item.name}</span>
      `;

      btn.addEventListener('click', () => {
        handleItemTap(item, unlocked);
      });
      gridEl.appendChild(btn);
    }
  }

  function handleItemTap(item: CosmeticItem, unlocked: boolean): void {
    if (!unlocked) {
      statusEl.textContent = `${item.name}: ${describeUnlock(item)}`;
      return;
    }
    if (!currentSelected) {
      return;
    }
    currentSelected = { ...currentSelected, [item.category]: item.id };
    statusEl.textContent = '';
    callbacks.onSelect(currentSelected);
    renderGrid();
  }

  function closePanel(): void {
    if (sheet.hidden) {
      return;
    }
    sheet.hidden = true;
    callbacks.onClose();
    lastTrigger?.focus();
  }

  closeBtn.addEventListener('click', closePanel);
  surpriseBtn.addEventListener('click', () => {
    currentSelected = callbacks.onSurprise();
    statusEl.textContent = '¡Combinación sorpresa aplicada!';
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
      currentCtx = ctx;
      lastTrigger = trigger;
      statusEl.textContent = '';
      renderTabs();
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
