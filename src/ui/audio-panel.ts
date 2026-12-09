import { getStrings } from '../platform/i18n';
import { type StoredSettings } from '../platform/storage';
import { iconSvg, resolveVolumeIcon } from './icons';

export interface AudioPanelCallbacks {
  onChange(next: StoredSettings): void;
  onPreviewSfx(): void;
  onClose(): void;
}

export interface AudioPanelController {
  open(settings: StoredSettings, trigger: HTMLElement): void;
  sync(settings: StoredSettings): void;
  close(): void;
  isOpen(): boolean;
}

export function createAudioPanel(
  boardWrap: HTMLElement,
  callbacks: AudioPanelCallbacks,
): AudioPanelController {
  const s = getStrings();
  const sheet = document.createElement('section');
  sheet.className = 'audio-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', s.audioSettings);

  sheet.innerHTML = `
    <div class="settings-header">
      <div class="audio-title-wrap">
        <span class="audio-eq" data-aud="eq" aria-hidden="true"><i></i><i></i><i></i></span>
        <h2>${s.audioSettings}</h2>
      </div>
      <button type="button" class="icon-btn" data-aud="close" aria-label="Cerrar ${s.audioSettings}">
        ${iconSvg('close')}
      </button>
    </div>

    <div class="audio-mute-bar">
      <button type="button" class="audio-mute-btn" data-aud="mute" aria-pressed="false">
        <span class="audio-btn-icon" data-aud="mute-icon">${iconSvg('sound-high')}</span>
        <span data-aud="mute-label">Audio activado</span>
      </button>
    </div>

    <div class="audio-channel-card" data-aud="master-card">
      <div class="audio-row-top">
        <span class="audio-ch-title">
          <span class="audio-dyn-icon" data-aud="master-icon">${iconSvg('sound-high')}</span>
          <label for="sj-master-vol">${s.masterVolume}</label>
        </span>
        <span class="audio-pct-pill" data-aud="master-pct">70%</span>
      </div>
      <input
        id="sj-master-vol"
        name="masterVolume"
        class="audio-range"
        type="range"
        min="0"
        max="100"
        step="1"
        data-aud="master-vol"
      />
    </div>

    <div class="audio-channel-card" data-aud="music-card">
      <div class="audio-row-top">
        <span class="audio-ch-title">
          <span class="audio-dyn-icon" data-aud="music-icon">${iconSvg('music')}</span>
          <label for="sj-music-vol">${s.music}</label>
        </span>
        <div class="audio-row-right">
          <span class="audio-pct-pill" data-aud="music-pct">65%</span>
          <button
            type="button"
            class="audio-switch"
            data-aud="music-toggle"
            aria-label="Activar o desactivar música"
            aria-pressed="true"
          >
            <span class="audio-switch-knob"></span>
          </button>
        </div>
      </div>
      <input
        id="sj-music-vol"
        name="musicVolume"
        class="audio-range"
        type="range"
        min="0"
        max="100"
        step="1"
        data-aud="music-vol"
      />
    </div>

    <div class="audio-channel-card" data-aud="sfx-card">
      <div class="audio-row-top">
        <span class="audio-ch-title">
          <span class="audio-dyn-icon" data-aud="sfx-icon">${iconSvg('sound-high')}</span>
          <label for="sj-sfx-vol">${s.sfxVolume}</label>
        </span>
        <div class="audio-row-right">
          <span class="audio-pct-pill" data-aud="sfx-pct">80%</span>
          <button
            type="button"
            class="audio-switch"
            data-aud="sfx-toggle"
            aria-label="Activar o desactivar efectos de sonido"
            aria-pressed="true"
          >
            <span class="audio-switch-knob"></span>
          </button>
        </div>
      </div>
      <input
        id="sj-sfx-vol"
        name="sfxVolume"
        class="audio-range"
        type="range"
        min="0"
        max="100"
        step="1"
        data-aud="sfx-vol"
      />
      <label class="audio-sub-toggle">
        <span>${s.dizzySound}</span>
        <input id="sj-aud-dizzy" type="checkbox" data-aud="dizzy-toggle" />
      </label>
    </div>
  `;

  boardWrap.appendChild(sheet);

  const eqEl = sheet.querySelector<HTMLElement>('[data-aud="eq"]')!;
  const closeBtn = sheet.querySelector<HTMLButtonElement>('[data-aud="close"]')!;
  const muteBtn = sheet.querySelector<HTMLButtonElement>('[data-aud="mute"]')!;
  const muteIcon = sheet.querySelector<HTMLElement>('[data-aud="mute-icon"]')!;
  const muteLabel = sheet.querySelector<HTMLElement>('[data-aud="mute-label"]')!;

  const masterIcon = sheet.querySelector<HTMLElement>('[data-aud="master-icon"]')!;
  const masterPct = sheet.querySelector<HTMLElement>('[data-aud="master-pct"]')!;
  const masterRange = sheet.querySelector<HTMLInputElement>('[data-aud="master-vol"]')!;

  const musicCard = sheet.querySelector<HTMLElement>('[data-aud="music-card"]')!;
  const musicIcon = sheet.querySelector<HTMLElement>('[data-aud="music-icon"]')!;
  const musicPct = sheet.querySelector<HTMLElement>('[data-aud="music-pct"]')!;
  const musicToggle = sheet.querySelector<HTMLButtonElement>('[data-aud="music-toggle"]')!;
  const musicRange = sheet.querySelector<HTMLInputElement>('[data-aud="music-vol"]')!;

  const sfxCard = sheet.querySelector<HTMLElement>('[data-aud="sfx-card"]')!;
  const sfxIcon = sheet.querySelector<HTMLElement>('[data-aud="sfx-icon"]')!;
  const sfxPct = sheet.querySelector<HTMLElement>('[data-aud="sfx-pct"]')!;
  const sfxToggle = sheet.querySelector<HTMLButtonElement>('[data-aud="sfx-toggle"]')!;
  const sfxRange = sheet.querySelector<HTMLInputElement>('[data-aud="sfx-vol"]')!;
  const dizzyChk = sheet.querySelector<HTMLInputElement>('[data-aud="dizzy-toggle"]')!;

  let current: StoredSettings | null = null;
  let lastTrigger: HTMLElement | null = null;

  function pulsePct(el: HTMLElement): void {
    el.classList.remove('vol-pop');
    void el.offsetWidth;
    el.classList.add('vol-pop');
  }

  function setRangeVisual(range: HTMLInputElement, val: number): void {
    range.value = String(val);
    range.style.setProperty('--pct', `${val}%`);
  }

  function renderView(st: StoredSettings, pulseTarget?: HTMLElement): void {
    const activeMaster = !st.muted && st.volume > 0;
    const activeMusic = activeMaster && st.musicEnabled && st.musicVolume > 0;
    const activeSfx = activeMaster && st.sound && st.sfxVolume > 0;

    eqEl.classList.toggle('is-active', activeMusic);

    const masterIconName = resolveVolumeIcon(st.volume, !st.muted);
    muteBtn.setAttribute('aria-pressed', String(st.muted));
    muteBtn.classList.toggle('is-muted', st.muted);
    muteIcon.innerHTML = iconSvg(masterIconName);
    muteLabel.textContent = st.muted ? 'Audio silenciado' : 'Audio activado';

    masterIcon.innerHTML = iconSvg(masterIconName);
    masterPct.textContent = `${st.volume}%`;
    setRangeVisual(masterRange, st.volume);

    musicIcon.innerHTML = iconSvg(activeMusic ? 'music' : 'sound-off');
    musicPct.textContent = `${st.musicVolume}%`;
    setRangeVisual(musicRange, st.musicVolume);
    musicToggle.setAttribute('aria-pressed', String(st.musicEnabled));
    musicToggle.classList.toggle('is-on', st.musicEnabled);
    musicCard.classList.toggle('is-dimmed', st.muted || !st.musicEnabled);

    sfxIcon.innerHTML = iconSvg(resolveVolumeIcon(st.sfxVolume, activeSfx));
    sfxPct.textContent = `${st.sfxVolume}%`;
    setRangeVisual(sfxRange, st.sfxVolume);
    sfxToggle.setAttribute('aria-pressed', String(st.sound));
    sfxToggle.classList.toggle('is-on', st.sound);
    sfxCard.classList.toggle('is-dimmed', st.muted || !st.sound);
    dizzyChk.checked = st.dizzySound;
    dizzyChk.disabled = !st.sound;

    if (pulseTarget) {
      pulsePct(pulseTarget);
    }
  }

  function emitUpdate(patch: Partial<StoredSettings>, pulseTarget?: HTMLElement): void {
    if (!current) {
      return;
    }
    const updated: StoredSettings = { ...current, v: 1, ...patch };
    current = updated;
    renderView(updated, pulseTarget);
    callbacks.onChange(updated);
  }

  muteBtn.addEventListener('click', () => {
    if (!current) return;
    const nextMuted = !current.muted;
    emitUpdate({ muted: nextMuted }, masterPct);
    if (!nextMuted) {
      callbacks.onPreviewSfx();
    }
  });

  musicToggle.addEventListener('click', () => {
    if (!current) return;
    emitUpdate({ musicEnabled: !current.musicEnabled, muted: false }, musicPct);
  });

  sfxToggle.addEventListener('click', () => {
    if (!current) return;
    const nextSound = !current.sound;
    emitUpdate({ sound: nextSound, muted: false }, sfxPct);
    if (nextSound) {
      callbacks.onPreviewSfx();
    }
  });

  dizzyChk.addEventListener('change', () => {
    emitUpdate({ dizzySound: dizzyChk.checked });
  });

  masterRange.addEventListener('input', () => {
    const val = Number(masterRange.value);
    const autoUnmute = val > 0 && current?.muted ? { muted: false } : {};
    emitUpdate({ volume: val, ...autoUnmute }, masterPct);
  });
  masterRange.addEventListener('change', () => callbacks.onPreviewSfx());

  musicRange.addEventListener('input', () => {
    const val = Number(musicRange.value);
    const autoEnable = val > 0 && !current?.musicEnabled ? { musicEnabled: true } : {};
    emitUpdate({ musicVolume: val, ...autoEnable }, musicPct);
  });

  sfxRange.addEventListener('input', () => {
    const val = Number(sfxRange.value);
    const autoEnable = val > 0 && !current?.sound ? { sound: true } : {};
    emitUpdate({ sfxVolume: val, ...autoEnable }, sfxPct);
  });
  sfxRange.addEventListener('change', () => callbacks.onPreviewSfx());

  function closePanel(): void {
    if (sheet.hidden) {
      return;
    }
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
      return;
    }
    if (e.key !== 'Tab') {
      return;
    }
    const focusables = Array.from(sheet.querySelectorAll<HTMLElement>('button, input')).filter(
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
    open(settings: StoredSettings, trigger: HTMLElement): void {
      current = { ...settings };
      lastTrigger = trigger;
      renderView(current);
      sheet.hidden = false;
      closeBtn.focus();
    },

    sync(settings: StoredSettings): void {
      current = { ...settings };
      if (!sheet.hidden) {
        renderView(current);
      }
    },

    close: closePanel,

    isOpen(): boolean {
      return !sheet.hidden;
    },
  };
}
