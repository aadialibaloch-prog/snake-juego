import { type Difficulty, type WallMode } from '../game/types';
import { getStrings } from '../platform/i18n';
import { type StoredSettings } from '../platform/storage';
import { type ThemeId } from '../render/themes';
import { iconSvg } from './icons';
import { isTouchDevice } from './touch-controls';

export interface SettingsCallbacks {
  onChange(next: StoredSettings): void;
  onOpenAudio?(trigger: HTMLElement): void;
  onExportCode(): string;
  onImportCode(code: string): boolean;
  onClose(): void;
}

export interface SettingsController {
  open(settings: StoredSettings, trigger: HTMLElement): void;
  close(): void;
  isOpen(): boolean;
}

export function createSettingsSheet(
  boardWrap: HTMLElement,
  callbacks: SettingsCallbacks,
): SettingsController {
  const s = getStrings();
  const sheet = document.createElement('section');
  sheet.className = 'settings-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', s.settings);

  sheet.innerHTML = `
    <div class="settings-header">
      <h2>${s.settings}</h2>
      <button type="button" class="icon-btn" data-set="close" aria-label="Cerrar ${s.settings}">
        ${iconSvg('close')}
      </button>
    </div>
    <label class="setting-row">
      <span>${s.difficulty}</span>
      <select id="sj-difficulty" name="difficulty" data-set="difficulty">
        <option value="calm">${s.difficulties.calm}</option>
        <option value="normal">${s.difficulties.normal}</option>
        <option value="fast">${s.difficulties.fast}</option>
      </select>
    </label>
    <label class="setting-row">
      <span>${s.mode}</span>
      <select id="sj-wallMode" name="wallMode" data-set="wallMode">
        <option value="walls">${s.modes.walls}</option>
        <option value="wrap">${s.modes.wrap}</option>
      </select>
    </label>
    <label class="setting-row">
      <span>${s.theme}</span>
      <select id="sj-theme" name="theme" data-set="theme">
        <option value="laguna">${s.themes.laguna}</option>
        <option value="pradera">${s.themes.pradera}</option>
        <option value="noche">${s.themes.noche}</option>
        <option value="desierto">${s.themes.desierto}</option>
        <option value="retro">Retro monocromo</option>
        <option value="alto_contraste">Alto contraste (accesible)</option>
      </select>
    </label>
    <div class="setting-row">
      <span>${s.audioSettings}</span>
      <button type="button" class="btn-secondary btn-compact" data-set="open-audio">
        ${iconSvg('sliders')} <span>Abrir mezclador</span>
      </button>
    </div>
    <label class="setting-row">
      <span>${s.masterVolume}</span>
      <input id="sj-volume" name="volume" type="range" min="0" max="100" step="5" data-set="volume" />
    </label>
    <label class="setting-row">
      <span>${s.music}</span>
      <input id="sj-musicEnabled" name="musicEnabled" type="checkbox" data-set="musicEnabled" />
    </label>
    <label class="setting-row">
      <span>${s.sound}</span>
      <input id="sj-sound" name="sound" type="checkbox" data-set="sound" />
    </label>
    <label class="setting-row">
      <span>${s.dizzySound}</span>
      <input id="sj-dizzySound" name="dizzySound" type="checkbox" data-set="dizzySound" />
    </label>
    <label class="setting-row">
      <span>Vibración</span>
      <input id="sj-haptics" name="haptics" type="checkbox" data-set="haptics" />
    </label>
    <label class="setting-row">
      <span>Misiones y racha</span>
      <input id="sj-showMissions" name="showMissions" type="checkbox" data-set="showMissions" />
    </label>
    <label class="setting-row">
      <span>${s.reducedMotion}</span>
      <input id="sj-reducedMotion" name="reducedMotion" type="checkbox" data-set="reducedMotion" />
    </label>
    <label class="setting-row">
      <span>${s.dpad}</span>
      <input id="sj-dpad" name="dpad" type="checkbox" data-set="dpad" />
    </label>
    <label class="setting-row">
      <span>${s.lowData}</span>
      <input id="sj-lowData" name="lowData" type="checkbox" data-set="lowData" />
    </label>
    <div class="setting-code">
      <button type="button" class="btn-secondary" data-set="export">Exportar código</button>
      <button type="button" class="btn-secondary" data-set="import">Importar código</button>
    </div>
    <p class="customize-status" data-set="code-status" aria-live="polite"></p>
  `;

  boardWrap.appendChild(sheet);

  const closeBtn = sheet.querySelector<HTMLButtonElement>('[data-set="close"]')!;
  const diffSelect = sheet.querySelector<HTMLSelectElement>('[data-set="difficulty"]')!;
  const modeSelect = sheet.querySelector<HTMLSelectElement>('[data-set="wallMode"]')!;
  const themeSelect = sheet.querySelector<HTMLSelectElement>('[data-set="theme"]')!;
  const openAudioBtn = sheet.querySelector<HTMLButtonElement>('[data-set="open-audio"]')!;
  const musicChk = sheet.querySelector<HTMLInputElement>('[data-set="musicEnabled"]')!;
  const soundChk = sheet.querySelector<HTMLInputElement>('[data-set="sound"]')!;
  const dizzySoundChk = sheet.querySelector<HTMLInputElement>('[data-set="dizzySound"]')!;
  const volumeRange = sheet.querySelector<HTMLInputElement>('[data-set="volume"]')!;
  const hapticsChk = sheet.querySelector<HTMLInputElement>('[data-set="haptics"]')!;
  const missionsChk = sheet.querySelector<HTMLInputElement>('[data-set="showMissions"]')!;
  const motionChk = sheet.querySelector<HTMLInputElement>('[data-set="reducedMotion"]')!;
  const dpadChk = sheet.querySelector<HTMLInputElement>('[data-set="dpad"]')!;
  const dpadRow = dpadChk.closest<HTMLElement>('.setting-row')!;
  const lowDataChk = sheet.querySelector<HTMLInputElement>('[data-set="lowData"]')!;
  const exportBtn = sheet.querySelector<HTMLButtonElement>('[data-set="export"]')!;
  const importBtn = sheet.querySelector<HTMLButtonElement>('[data-set="import"]')!;
  const codeStatus = sheet.querySelector<HTMLElement>('[data-set="code-status"]')!;

  let current: StoredSettings | null = null;
  let lastTrigger: HTMLElement | null = null;

  function emitChange(): void {
    if (!current) {
      return;
    }
    const updated: StoredSettings = {
      ...current,
      v: 1,
      difficulty: diffSelect.value as Difficulty,
      wallMode: modeSelect.value as WallMode,
      theme: themeSelect.value as ThemeId,
      sound: soundChk.checked,
      musicEnabled: musicChk.checked,
      dizzySound: dizzySoundChk.checked,
      volume: Number(volumeRange.value),
      haptics: hapticsChk.checked,
      showMissions: missionsChk.checked,
      reducedMotion: motionChk.checked,
      dpad: isTouchDevice() ? dpadChk.checked : current.dpad,
      lowData: lowDataChk.checked,
    };
    current = updated;
    callbacks.onChange(updated);
  }

  for (const el of [
    diffSelect,
    modeSelect,
    themeSelect,
    musicChk,
    soundChk,
    dizzySoundChk,
    volumeRange,
    hapticsChk,
    missionsChk,
    motionChk,
    dpadChk,
    lowDataChk,
  ]) {
    el.addEventListener('change', emitChange);
  }

  openAudioBtn.addEventListener('click', () => {
    sheet.hidden = true;
    callbacks.onOpenAudio?.(openAudioBtn);
  });

  exportBtn.addEventListener('click', () => {
    const code = callbacks.onExportCode();
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code);
    }
    codeStatus.textContent = `Código copiado (${code.length} car.)`;
  });

  importBtn.addEventListener('click', () => {
    const code = window.prompt('Pega tu código de progreso:');
    if (!code) {
      return;
    }
    codeStatus.textContent = callbacks.onImportCode(code)
      ? 'Progreso importado correctamente.'
      : 'Código inválido.';
  });

  function closeSheet(): void {
    if (sheet.hidden) {
      return;
    }
    sheet.hidden = true;
    callbacks.onClose();
    lastTrigger?.focus();
  }

  closeBtn.addEventListener('click', closeSheet);

  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeSheet();
      return;
    }
    if (e.key !== 'Tab') {
      return;
    }
    const focusables = Array.from(
      sheet.querySelectorAll<HTMLElement>('button, select, input'),
    ).filter((el) => !el.hasAttribute('disabled'));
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
    open(settings: StoredSettings, trigger: HTMLElement): void {
      current = { ...settings };
      lastTrigger = trigger;
      diffSelect.value = settings.difficulty;
      modeSelect.value = settings.wallMode;
      themeSelect.value = settings.theme;
      musicChk.checked = settings.musicEnabled;
      soundChk.checked = settings.sound;
      dizzySoundChk.checked = settings.dizzySound;
      volumeRange.value = String(settings.volume);
      hapticsChk.checked = settings.haptics;
      missionsChk.checked = settings.showMissions;
      motionChk.checked = settings.reducedMotion;
      dpadChk.checked = settings.dpad;
      dpadRow.hidden = !isTouchDevice();
      lowDataChk.checked = settings.lowData;
      sheet.hidden = false;
      closeBtn.focus();
    },
    close: closeSheet,
    isOpen(): boolean {
      return !sheet.hidden;
    },
  };
}
