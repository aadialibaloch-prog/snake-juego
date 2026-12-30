import './styles/main.css';
import { type MusicPlayer } from './audio/music';
import { type AudioSynth, type SoundPack } from './audio/synth';
import { computeLevelFromXp, type SelectedCosmetics } from './cosmetics/catalog';
import { createCosmeticsStore } from './cosmetics/store';
import { createFixedLoop } from './game/loop';
import { GAME_MODES, getModeMeta } from './game/modes';
import { computeConfigSignature, type GameRunConfig, normalizeRunConfig } from './game/run-config';
import { selectGameSeed } from './game/seed';
import {
  createGameState,
  pauseGame,
  queueInput,
  restartGame,
  resumeGame,
  startGame,
  stepTick,
} from './game/state';
import {
  type Difficulty,
  type Direction,
  type FoodCount,
  type GameEvent,
  type GameModeId,
  type MapSize,
  MAP_DIMENSIONS,
  type WallMode,
} from './game/types';
import { createAdManager } from './platform/ads';
import { createAnalyticsManager } from './platform/analytics';
import { createConsentManager } from './platform/consent';
import { formatNumber, getStrings } from './platform/i18n';
import { createStorageManager, type StoredSettings } from './platform/storage';
import { type createProgressStore, type MISSION_POOL } from './progress/store';
import { type BoardReserve } from './render/canvas';
import { isCrashReason } from './render/concussion';
import { createRenderer } from './render/renderer';
import { type ThemeId } from './render/themes';
import { createLiveAnnouncer } from './ui/a11y';
import { createCards } from './ui/cards';
import { createHud } from './ui/hud';
import { ICON_SPRITE_HTML } from './ui/icons';
import { attachInputListeners } from './ui/input';
import {
  createDpadToggle,
  isTouchDevice,
  setDpadToggleState,
  watchTouchDevice,
} from './ui/touch-controls';

export interface MountGameOptions {
  readonly initialMode?: GameModeId;
  readonly initialDifficulty?: Difficulty;
  readonly initialTheme?: ThemeId;
  readonly mapSize?: MapSize;
  readonly foodCount?: FoodCount;
  readonly mode?: WallMode;
  readonly autoStart?: boolean;
  readonly manageConsent?: boolean;
  readonly seed?: number;
  readonly runConfig?: Partial<GameRunConfig>;
}

export function resolveDeepLinkOptions(search: string): MountGameOptions {
  const params = new URLSearchParams(search);
  const rawMode = (params.get('modo') ?? params.get('mode') ?? '').trim().toLowerCase();
  const matched = rawMode ? findModeBySlugOrId(rawMode) : undefined;
  const rawDiff = params.get('dificultad')?.trim();
  const diff: Difficulty | undefined =
    rawDiff === 'calm' || rawDiff === 'normal' || rawDiff === 'fast' ? rawDiff : undefined;
  const rawTheme = params.get('tema')?.trim().toLowerCase();
  const initialTheme: ThemeId | undefined =
    rawTheme === 'retro' ||
    rawTheme === 'alto_contraste' ||
    rawTheme === 'laguna' ||
    rawTheme === 'pradera' ||
    rawTheme === 'noche' ||
    rawTheme === 'desierto'
      ? rawTheme
      : undefined;
  const autoStart = params.get('jugar') === '1' || params.get('auto') === '1';
  const result: {
    initialMode?: GameModeId;
    initialDifficulty?: Difficulty;
    initialTheme?: ThemeId;
    autoStart?: boolean;
  } = {};
  if (matched) result.initialMode = matched;
  if (diff) result.initialDifficulty = diff;
  if (initialTheme) result.initialTheme = initialTheme;
  if (autoStart) result.autoStart = true;
  return result;
}

function findModeBySlugOrId(raw: string): GameModeId | undefined {
  return GAME_MODES.find((m) => m.slug === raw || m.id === raw)?.id;
}

const mountedCleanups = new WeakMap<HTMLElement, () => void>();

export function mountSnakeGame(app: HTMLElement, mountOpts: MountGameOptions = {}): () => void {
  const prevCleanup = mountedCleanups.get(app);
  if (prevCleanup) {
    prevCleanup();
  }
  const ac = new AbortController();
  let disposed = false;

  const s = getStrings();
  const storage = createStorageManager();
  const systemReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let settings = storage.loadSettings(systemReduced);

  const hasExplicitChallenge =
    mountOpts.runConfig?.kind === 'daily' ||
    mountOpts.runConfig?.kind === 'friend' ||
    mountOpts.runConfig?.kind === 'replay';

  let activeRun: GameRunConfig | null = hasExplicitChallenge
    ? normalizeRunConfig({
        ...mountOpts.runConfig,
        ...(mountOpts.initialMode ? { initialMode: mountOpts.initialMode } : {}),
        ...(mountOpts.initialDifficulty ? { initialDifficulty: mountOpts.initialDifficulty } : {}),
        ...(mountOpts.mapSize ? { mapSize: mountOpts.mapSize } : {}),
        ...(mountOpts.foodCount ? { foodCount: mountOpts.foodCount } : {}),
        ...(mountOpts.mode ? { mode: mountOpts.mode } : {}),
        ...(typeof mountOpts.seed === 'number' ? { seed: mountOpts.seed } : {}),
      })
    : null;

  const effectiveModeId: GameModeId =
    activeRun?.gameMode ?? mountOpts.initialMode ?? settings.gameMode;
  const effectiveMeta = getModeMeta(effectiveModeId);
  const effectiveDifficulty: Difficulty =
    activeRun?.difficulty ?? mountOpts.initialDifficulty ?? settings.difficulty;
  const effectiveMapSize: MapSize = activeRun?.mapSize ?? mountOpts.mapSize ?? settings.mapSize;
  const effectiveFoodCount: FoodCount =
    activeRun?.foodCount ?? mountOpts.foodCount ?? settings.foodCount;
  const effectiveWallMode: WallMode =
    activeRun?.mode ??
    mountOpts.mode ??
    (mountOpts.initialMode ? effectiveMeta.wallMode : settings.wallMode);
  const effectiveTheme =
    mountOpts.initialTheme ??
    (mountOpts.initialMode || activeRun ? effectiveMeta.defaultEnv : settings.theme);

  if (
    !activeRun &&
    (mountOpts.initialMode || mountOpts.initialDifficulty || mountOpts.initialTheme)
  ) {
    settings = {
      ...settings,
      gameMode: effectiveModeId,
      wallMode: effectiveWallMode,
      difficulty: effectiveDifficulty,
      theme: effectiveTheme,
    };
  }

  if (!document.getElementById('sj-icon-sprite')) {
    const spriteWrap = document.createElement('div');
    spriteWrap.innerHTML = ICON_SPRITE_HTML;
    const spriteEl = spriteWrap.firstElementChild;
    if (spriteEl) {
      spriteEl.id = 'sj-icon-sprite';
      document.body.prepend(spriteEl);
    }
  }

  document.documentElement.dataset['theme'] = effectiveTheme;

  const card = document.createElement('section');
  card.className = 'game-card';
  card.setAttribute('aria-label', 'Juego de Snake');

  const boardStage = document.createElement('div');
  boardStage.className = 'board-stage';

  const boardWrap = document.createElement('div');
  boardWrap.className = 'board-wrap';
  boardWrap.classList.toggle('no-motion', settings.reducedMotion);
  boardStage.appendChild(boardWrap);

  const canvas = document.createElement('canvas');
  canvas.id = 'board';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Tablero del juego de Snake');
  boardWrap.appendChild(canvas);

  const announcer = createLiveAnnouncer(card);
  const dims = MAP_DIMENSIONS[effectiveMapSize];
  const initialSeed = activeRun?.seed ?? mountOpts.seed ?? selectGameSeed({ kind: 'normal' });
  let state = createGameState({
    cols: dims.cols,
    rows: dims.rows,
    mode: effectiveWallMode,
    gameMode: effectiveModeId,
    foodCount: effectiveFoodCount,
    difficulty: effectiveDifficulty,
    seed: initialSeed,
  });

  const cosmeticsStore = createCosmeticsStore();
  let progressMod: {
    store: ReturnType<typeof createProgressStore>;
    missions: typeof MISSION_POOL;
  } | null = null;
  let progressPromise: Promise<{
    store: ReturnType<typeof createProgressStore>;
    missions: typeof MISSION_POOL;
  }> | null = null;
  function loadProgress(): Promise<{
    store: ReturnType<typeof createProgressStore>;
    missions: typeof MISSION_POOL;
  }> {
    if (progressMod) return Promise.resolve(progressMod);
    if (!progressPromise) {
      progressPromise = import('./progress/store').then((m) => {
        progressMod = { store: m.createProgressStore(), missions: m.MISSION_POOL };
        return progressMod;
      });
    }
    return progressPromise;
  }
  let selectedCosmetics: SelectedCosmetics = cosmeticsStore.getSelected();
  if (mountOpts.initialTheme || mountOpts.initialMode || activeRun) {
    selectedCosmetics = {
      ...selectedCosmetics,
      environment: mountOpts.initialTheme ?? effectiveMeta.defaultEnv,
    };
  }

  const renderer = createRenderer(canvas, {
    themeId: effectiveTheme,
    reducedMotion: settings.reducedMotion,
    cosmetics: selectedCosmetics,
  });
  let dpadEl: HTMLElement | null = null;
  let dpadToggleBtn: HTMLButtonElement | null = null;

  const fitBoard = (): void => {
    const vw = Math.min(
      window.innerWidth,
      document.documentElement.clientWidth || window.innerWidth,
    );
    const vh = Math.round(window.visualViewport?.height ?? window.innerHeight);
    const dpadVisible = isTouchDevice() && settings.dpad;
    const isCompact = vw < 640 || vh <= 540;
    const sideDpad = dpadVisible && vw > vh && vh <= 640;
    card.classList.toggle('has-dpad', dpadVisible);
    card.classList.toggle('dpad-side', sideDpad);

    let reserve: BoardReserve | undefined;
    if (dpadVisible || isCompact) {
      const cardTop = Math.max(0, Math.round(card.getBoundingClientRect().top + window.scrollY));
      const hudH = card.querySelector<HTMLElement>('.hud')?.offsetHeight || 44;
      const cardPadY = vw < 640 ? 14 : vh <= 520 ? 22 : 64;
      const cardPadX = vw < 640 ? 14 : vh <= 520 ? 30 : 62;
      const availableHeightPx = Math.max(150, vh - cardTop - hudH - cardPadY - 6);
      const cardMaxW = sideDpad ? Math.min(vw - 8, 760) : vw < 640 ? vw - 8 : 600;
      const innerW = Math.max(180, cardMaxW - cardPadX);
      if (dpadVisible) {
        if (sideDpad) {
          const measuredW = dpadEl && !dpadEl.hidden ? dpadEl.offsetWidth : 0;
          const dpadReserveW = (measuredW > 0 ? measuredW : 168) + 18;
          reserve = {
            widthPx: dpadReserveW,
            availableHeightPx,
            fillWidthPx: Math.max(150, innerW - dpadReserveW),
            fillHeightPx: availableHeightPx,
          };
        } else {
          const measuredH = dpadEl && !dpadEl.hidden ? dpadEl.offsetHeight : 0;
          const dpadReserveH = (measuredH > 0 ? measuredH : 132) + 18;
          reserve = {
            heightPx: dpadReserveH,
            availableHeightPx,
            ...(isCompact
              ? {
                  fillWidthPx: innerW,
                  fillHeightPx: Math.max(150, availableHeightPx - dpadReserveH),
                }
              : {}),
          };
        }
      } else {
        reserve = {
          availableHeightPx,
          fillWidthPx: innerW,
          fillHeightPx: availableHeightPx,
        };
      }
    }
    renderer.resize(vw, state, vh, reserve);
  };
  let synth: AudioSynth | null = null;
  let synthPromise: Promise<AudioSynth> | null = null;
  let audioMuted = settings.muted;
  let audioMasterVol = settings.volume;
  let audioPack = selectedCosmetics.sound as SoundPack;
  let audioSfxEnabled = settings.sound;
  let audioSfxVol = settings.sfxVolume;
  let audioMusicEnabled = settings.musicEnabled;
  let audioMusicVol = settings.musicVolume;
  const ensureAudio = (): Promise<AudioSynth> => {
    if (synth) return Promise.resolve(synth);
    if (!synthPromise) {
      synthPromise = import('./audio/synth').then((m) => {
        synth = m.createAudioSynth(audioMuted, undefined, audioMasterVol);
        synth.setPack(audioPack);
        synth.setSfxEnabled(audioSfxEnabled);
        synth.setSfxVolume(audioSfxVol);
        synth.setMusicEnabled(audioMusicEnabled);
        synth.setMusicVolume(audioMusicVol);
        return synth;
      });
    }
    return synthPromise;
  };
  const audio = {
    setPack(pack: SoundPack): void {
      audioPack = pack;
      synth?.setPack(pack);
    },
    setMuted(muted: boolean): void {
      audioMuted = muted;
      synth?.setMuted(muted);
    },
    setMasterVolume(vol: number): void {
      audioMasterVol = vol;
      synth?.setMasterVolume(vol);
    },
    setSfxEnabled(enabled: boolean): void {
      audioSfxEnabled = enabled;
      synth?.setSfxEnabled(enabled);
    },
    setSfxVolume(vol: number): void {
      audioSfxVol = vol;
      synth?.setSfxVolume(vol);
    },
    setMusicEnabled(enabled: boolean): void {
      audioMusicEnabled = enabled;
      synth?.setMusicEnabled(enabled);
    },
    setMusicVolume(vol: number): void {
      audioMusicVol = vol;
      synth?.setMusicVolume(vol);
    },
    unlock(): void {
      if (synth) {
        synth.unlock();
      } else {
        void ensureAudio().then((a) => a.unlock());
      }
    },
    play(...args: Parameters<AudioSynth['play']>): void {
      if (synth) {
        synth.play(...args);
      } else {
        void ensureAudio().then((a) => a.play(...args));
      }
    },
    getMusicChannel(): ReturnType<AudioSynth['getMusicChannel']> {
      return synth?.getMusicChannel() ?? null;
    },
  };
  let musicPlayer: MusicPlayer | null = null;
  let musicPromise: Promise<MusicPlayer> | null = null;
  const isMusicAllowed = (): boolean =>
    settings.musicEnabled && !settings.muted && settings.volume > 0 && settings.musicVolume > 0;
  function loadMusic(): Promise<MusicPlayer> {
    if (musicPlayer) return Promise.resolve(musicPlayer);
    if (!musicPromise) {
      musicPromise = Promise.all([ensureAudio(), import('./audio/music')]).then(([, m]) => {
        musicPlayer = m.createMusicPlayer(() => audio.getMusicChannel());
        return musicPlayer;
      });
    }
    return musicPromise;
  }
  function startMusicIfAllowed(fadeSec: number): void {
    if (!isMusicAllowed()) return;
    void loadMusic().then((m) => {
      if (isMusicAllowed() && (state.status === 'PLAYING' || audioPanel?.isOpen())) {
        m.startFadeIn(fadeSec);
      }
    });
  }

  const consent = createConsentManager();
  const ads = createAdManager();
  window.setTimeout(() => {
    void import('./platform/pwa').then((m) => m.initPwa());
    ads.load();
    void loadProgress().then(() => {
      if (state.status === 'READY') {
        cards.showState(
          state.status,
          state.score,
          bestScore,
          isNewRecord,
          !hasPlayedOnce,
          buildRetentionSummary(),
        );
      }
    });
  }, 180);
  const analytics = createAnalyticsManager();

  const applyConsent = (granted: boolean): void => {
    ads.setConsentGranted(granted);
    analytics.setConsentGranted(granted);
  };
  applyConsent(consent.getState() === 'granted');
  consent.onChange((next) => applyConsent(next === 'granted'));
  if (mountOpts.manageConsent !== false) {
    consent.mountBanner(document.body);
  }
  window.addEventListener('snake:consent-change', (ev: Event) => {
    const granted = (ev as CustomEvent<{ granted?: boolean }>).detail?.granted;
    if (typeof granted === 'boolean') {
      applyConsent(granted);
    }
  });

  ads.registerSlot('ad-editorial-below', [[728, 90]], false);

  let hasPlayedOnce = false;
  let isRestartingRun = false;
  let isNewRecord = false;
  let activePlayMs = 0;
  let lastActiveFrameMs: number | null = null;
  let gameBonusEaten = 0;
  let attemptSeq = 0;
  const recordedInputs: Array<{ tick: number; dir: Direction }> = [];
  let bestScore = storage.getBestScore(
    state.mode,
    state.difficulty,
    state.gameMode,
    effectiveMapSize,
    state.foodCount,
    activeRun?.kind ?? 'normal',
  );

  function buildRetentionSummary() {
    if (!progressMod) return undefined;
    const p = progressMod.store.getState();
    const lvl = computeLevelFromXp(p.xp);
    const openMission = p.missions.find((m) => !m.completed);
    const missionDef = openMission
      ? progressMod.missions.find((d) => d.id === openMission.id)
      : null;
    const missionLabel =
      openMission && missionDef
        ? `${missionDef.label} (${openMission.progress}/${missionDef.target})`
        : null;
    return {
      totalApples: p.totalApples,
      streak: p.streak,
      level: lvl.level,
      xpPct: Math.round((lvl.xpIntoLevel / lvl.xpNeeded) * 100),
      missionLabel,
      showMissions: settings.showMissions,
    };
  }

  const hud = createHud({
    onToggleSound(): void {
      audio.unlock();
      const nextMuted = !settings.muted;
      applyAudioSettings({ ...settings, muted: nextMuted });
      analytics.track({ name: 'mute_toggle', sound: !nextMuted });
      if (!nextMuted) {
        audio.play('click');
      }
    },
    onOpenAudio(trigger): void {
      audio.unlock();
      void openAudio(trigger);
    },
    onTogglePause(): void {
      audio.unlock();
      if (state.status === 'PLAYING') {
        handlePause();
      } else if (state.status === 'PAUSED') {
        handleResume();
      }
    },
    onOpenModes(trigger): void {
      audio.unlock();
      void openModes(trigger);
    },
  });

  hud.setSound(!settings.muted && (settings.sound || settings.musicEnabled), settings.volume);
  hud.setMode(effectiveMeta.name);
  hud.updateScore(0, bestScore);
  hud.setPaused(false, false);
  renderer.setBestScore(bestScore);

  let audioPanel: Awaited<ReturnType<typeof loadAudio>> | null = null;
  let settingsSheet: Awaited<ReturnType<typeof loadSettings>> | null = null;
  let customizePanel: Awaited<ReturnType<typeof loadCustomize>> | null = null;
  let modesPanel: Awaited<ReturnType<typeof loadModes>> | null = null;

  function isAnyDrawerOpen(): boolean {
    return (
      (settingsSheet?.isOpen() ?? false) ||
      (audioPanel?.isOpen() ?? false) ||
      (customizePanel?.isOpen() ?? false) ||
      (modesPanel?.isOpen() ?? false)
    );
  }

  function syncPlayChrome(): void {
    const playing = state.status === 'PLAYING';
    card.classList.toggle('is-playing', playing);
    document.documentElement.classList.toggle('sj-playing', playing);
    document.body.classList.toggle('sj-playing', playing);
  }

  function syncModalChrome(): void {
    const open = isAnyDrawerOpen();
    document.documentElement.classList.toggle('sj-modal-open', open);
    document.body.classList.toggle('sj-modal-open', open);
  }

  function syncDpad(): void {
    syncModalChrome();
    const touch = isTouchDevice();
    if (touch) {
      if (!dpadToggleBtn) {
        dpadToggleBtn = createDpadToggle(() => {
          audio.unlock();
          audio.play('click');
          settings = { ...settings, dpad: !settings.dpad };
          storage.saveSettings(settings);
          syncDpad();
          fitBoard();
          renderer.render(state, 0, performance.now());
        });
        boardWrap.appendChild(dpadToggleBtn);
      }
      setDpadToggleState(dpadToggleBtn, settings.dpad);
      dpadToggleBtn.hidden = isAnyDrawerOpen();
    } else if (dpadToggleBtn) {
      dpadToggleBtn.remove();
      dpadToggleBtn = null;
    }

    const showDpad = touch && settings.dpad;
    card.classList.toggle('has-dpad', showDpad);
    if (showDpad) {
      if (!dpadEl) {
        void import('./ui/dpad').then((m) => {
          if (disposed) return;
          if (!dpadEl) {
            dpadEl = m.createDpad((dir) => handleDirection(dir, 'dpad'));
            boardStage.appendChild(dpadEl);
          }
          const visible = isTouchDevice() && settings.dpad;
          dpadEl.hidden = !visible;
          card.classList.toggle('has-dpad', visible);
          fitBoard();
          renderer.render(state, 0, performance.now());
        });
      } else {
        dpadEl.hidden = false;
      }
    } else if (dpadEl) {
      dpadEl.hidden = true;
    }
  }

  card.append(hud.element, boardStage);
  app.replaceChildren(card);
  syncDpad();
  syncPlayChrome();

  app.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest('button');
    if (!btn || btn.disabled) {
      return;
    }
    if (btn.dataset['hud'] === 'sound' || btn.dataset['aud'] === 'mute') {
      return;
    }
    audio.unlock();
    audio.play('click');
  });

  function applyAudioSettings(next: StoredSettings): void {
    settings = { ...next };
    storage.saveSettings(settings);
    audio.setMuted(settings.muted);
    audio.setMasterVolume(settings.volume);
    audio.setSfxEnabled(settings.sound);
    audio.setSfxVolume(settings.sfxVolume);
    audio.setMusicEnabled(settings.musicEnabled);
    audio.setMusicVolume(settings.musicVolume);
    hud.setSound(!settings.muted && (settings.sound || settings.musicEnabled), settings.volume);
    audioPanel?.sync(settings);

    if (!isMusicAllowed()) {
      if (musicPlayer && musicPlayer.getState() !== 'stopped') {
        musicPlayer.stopImmediate();
      }
    } else if (
      (state.status === 'PLAYING' || audioPanel?.isOpen()) &&
      musicPlayer?.getState() !== 'playing'
    ) {
      startMusicIfAllowed(0.4);
    }
  }

  async function loadAudio() {
    const mod = await import('./ui/audio-panel');
    return mod.createAudioPanel(boardWrap, {
      onChange(next): void {
        applyAudioSettings(next);
        analytics.track({ name: 'settings_change', setting: 'audio' });
      },
      onPreviewSfx(): void {
        audio.unlock();
        audio.play('click');
      },
      onClose(): void {
        if (state.status !== 'PLAYING' && musicPlayer?.getState() === 'playing') {
          musicPlayer.fadeOutAndStop(0.28);
        }
        syncDpad();
        renderer.render(state, 0, performance.now());
      },
    });
  }

  function closeAllDrawers(): void {
    if (customizePanel?.isOpen()) customizePanel.close();
    if (modesPanel?.isOpen()) modesPanel.close();
    if (audioPanel?.isOpen()) audioPanel.close();
    if (settingsSheet?.isOpen()) settingsSheet.close();
  }

  const headerEl = document.getElementById('site-header');
  const navToggleBtn = document.getElementById('nav-toggle');

  if (headerEl?.dataset['navManaged'] === 'true') {
    window.addEventListener('snake:nav-open', () => {
      if (state.status === 'PLAYING') {
        handlePause();
      }
    });
  } else if (headerEl && navToggleBtn) {
    const setNavOpen = (open: boolean): void => {
      headerEl.classList.toggle('is-open', open);
      navToggleBtn.setAttribute('aria-expanded', String(open));
      navToggleBtn.setAttribute(
        'aria-label',
        open ? 'Cerrar menú de navegación' : 'Abrir menú de navegación',
      );
      if (open && state.status === 'PLAYING') {
        handlePause();
      }
    };

    navToggleBtn.addEventListener('click', () => {
      audio.unlock();
      audio.play('click');
      const isOpen = headerEl.classList.contains('is-open');
      setNavOpen(!isOpen);
    });

    headerEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && headerEl.classList.contains('is-open')) {
        e.preventDefault();
        setNavOpen(false);
        navToggleBtn.focus();
      }
    });

    document.addEventListener('click', (e) => {
      if (headerEl.classList.contains('is-open') && !headerEl.contains(e.target as Node | null)) {
        setNavOpen(false);
      }
    });

    headerEl.querySelector('#site-nav')?.addEventListener('click', (e) => {
      const link = (e.target as HTMLElement | null)?.closest('a');
      if (!link) return;
      setNavOpen(false);
    });
  }

  async function openAudio(trigger: HTMLElement): Promise<void> {
    closeAllDrawers();
    if (state.status === 'PLAYING') {
      handlePause();
    }
    if (!audioPanel) {
      audioPanel = await loadAudio();
    }
    audioPanel.open(settings, trigger);
    syncDpad();
    startMusicIfAllowed(0.45);
  }

  async function loadSettings() {
    const mod = await import('./ui/settings');
    return mod.createSettingsSheet(boardWrap, {
      onChange(next): void {
        const modeChanged =
          next.difficulty !== settings.difficulty || next.wallMode !== settings.wallMode;
        const themeChanged = next.theme !== settings.theme;
        applyAudioSettings(next);
        document.documentElement.dataset['theme'] = settings.theme;
        syncDpad();
        if (themeChanged) {
          selectedCosmetics = { ...selectedCosmetics, environment: settings.theme };
          cosmeticsStore.setSelected(selectedCosmetics);
        }
        renderer.setOptions({
          themeId: settings.theme,
          reducedMotion: settings.reducedMotion,
          cosmetics: selectedCosmetics,
        });
        boardWrap.classList.toggle('no-motion', settings.reducedMotion);
        fitBoard();
        cards.setTheme(settings.theme, !settings.reducedMotion && !renderer.isLowPower());

        if (modeChanged) {
          activeRun = null;
          state.difficulty = settings.difficulty;
          state.mode = settings.wallMode;
          bestScore = storage.getBestScore(
            state.mode,
            state.difficulty,
            state.gameMode,
            settings.mapSize,
            state.foodCount,
            'normal',
          );
          hud.updateScore(state.score, bestScore);
        }
        analytics.track({ name: 'settings_change', setting: 'updated' });
      },
      onOpenAudio: (trigger) => void openAudio(trigger),
      onExportCode: () => progressMod?.store.exportCode() ?? '',
      onImportCode: (code) => progressMod?.store.importCode(code) ?? false,
      onClose(): void {
        cards.showState(
          state.status,
          state.score,
          bestScore,
          isNewRecord,
          !hasPlayedOnce,
          buildRetentionSummary(),
        );
        syncDpad();
        renderer.render(state, 0, performance.now());
      },
    });
  }

  async function openSettings(trigger: HTMLElement): Promise<void> {
    closeAllDrawers();
    if (!settingsSheet) {
      settingsSheet = await loadSettings();
    }
    settingsSheet.open(settings, trigger);
    syncDpad();
  }

  function syncThemeFromEnv(env: string): void {
    if (env === 'laguna' || env === 'pradera' || env === 'noche' || env === 'desierto') {
      settings = { ...settings, theme: env };
      storage.saveSettings(settings);
      document.documentElement.dataset['theme'] = settings.theme;
      cards.setTheme(settings.theme, !settings.reducedMotion && !renderer.isLowPower());
    }
  }

  async function loadCustomize() {
    const mod = await import('./ui/customize');
    return mod.createCustomizePanel(boardWrap, {
      onSelect(next): void {
        selectedCosmetics = { ...next };
        cosmeticsStore.setSelected(selectedCosmetics);
        audio.setPack(selectedCosmetics.sound as SoundPack);
        audio.play('click');
        analytics.track({ name: 'cosmetic_change', category: 'customize' });
        syncThemeFromEnv(selectedCosmetics.environment);
        renderer.setOptions({ cosmetics: selectedCosmetics, themeId: settings.theme });
        fitBoard();
        renderer.render(state, 0, performance.now());
      },
      onSurprise(): SelectedCosmetics {
        return applySurprise();
      },
      onClose(): void {
        syncDpad();
        renderer.render(state, 0, performance.now());
      },
    });
  }

  function currentUnlockCtx() {
    if (!progressMod) return { level: 1, maxStreak: 0, bestEverScore: 0 };
    const p = progressMod.store.getState();
    const { level } = computeLevelFromXp(p.xp);
    return { level, maxStreak: p.maxStreak, bestEverScore: p.bestEverScore };
  }

  function applySurprise(): SelectedCosmetics {
    selectedCosmetics = cosmeticsStore.randomizeUnlocked(currentUnlockCtx());
    audio.setPack(selectedCosmetics.sound as SoundPack);
    syncThemeFromEnv(selectedCosmetics.environment);
    renderer.setOptions({ cosmetics: selectedCosmetics, themeId: settings.theme });
    fitBoard();
    renderer.render(state, 0, performance.now());
    audio.play('click');
    return selectedCosmetics;
  }

  async function openCustomize(trigger: HTMLElement): Promise<void> {
    closeAllDrawers();
    if (state.status === 'PLAYING') {
      handlePause();
    }
    if (!customizePanel) {
      customizePanel = await loadCustomize();
    }
    customizePanel.open(selectedCosmetics, currentUnlockCtx(), trigger);
    syncDpad();
  }

  const teaserBtn = document.getElementById('teaser-customize');
  teaserBtn?.addEventListener('click', () => {
    void openCustomize(teaserBtn);
  });

  async function loadModes() {
    const mod = await import('./ui/modes');
    return mod.createModesPanel(boardWrap, {
      onApply(next): void {
        activeRun = null;
        const meta = getModeMeta(next.gameMode);
        settings = {
          ...settings,
          gameMode: next.gameMode,
          wallMode: meta.wallMode,
          mapSize: next.mapSize,
          foodCount: next.foodCount,
          difficulty: next.difficulty,
        };
        storage.saveSettings(settings);
        const nextDims = MAP_DIMENSIONS[settings.mapSize];
        state = createGameState({
          cols: nextDims.cols,
          rows: nextDims.rows,
          mode: settings.wallMode,
          gameMode: settings.gameMode,
          foodCount: settings.foodCount,
          difficulty: settings.difficulty,
          seed: selectGameSeed({ kind: 'normal' }),
        });
        selectedCosmetics = { ...selectedCosmetics, environment: meta.defaultEnv };
        cosmeticsStore.setSelected(selectedCosmetics);
        syncThemeFromEnv(meta.defaultEnv);
        clearEndSequenceTimers();
        musicPlayer?.stopImmediate();
        renderer.clearEffects();
        cards.setCollapseScreenshot(null);
        renderer.setOptions({ cosmetics: selectedCosmetics, themeId: settings.theme });
        fitBoard();
        bestScore = storage.getBestScore(
          state.mode,
          state.difficulty,
          state.gameMode,
          settings.mapSize,
          state.foodCount,
          'normal',
        );
        renderer.setBestScore(bestScore);
        hud.setMode(meta.name);
        hud.updateScore(0, bestScore);
        hud.setPaused(false, false);
        cards.showState(state.status, 0, bestScore, false, !hasPlayedOnce, buildRetentionSummary());
        renderer.render(state, 0, performance.now());
        ensureRaf();
      },
      onClose(): void {
        syncDpad();
        renderer.render(state, 0, performance.now());
      },
    });
  }

  async function openModes(trigger: HTMLElement): Promise<void> {
    closeAllDrawers();
    if (state.status === 'PLAYING') {
      handlePause();
    }
    if (!modesPanel) {
      modesPanel = await loadModes();
    }
    modesPanel.open(
      {
        gameMode: settings.gameMode,
        mapSize: settings.mapSize,
        foodCount: settings.foodCount,
        difficulty: settings.difficulty,
      },
      trigger,
    );
    syncDpad();
  }

  const cards = createCards(boardWrap, {
    onStart: () => handleStart(),
    onResume: () => handleResume(),
    onRestart: () => handleRestart(),
    onOpenModes: (trigger) => void openModes(trigger),
    onOpenSettings: (trigger) => void openSettings(trigger),
    onOpenCustomize: (trigger) => void openCustomize(trigger),
    onSurprise: () => void applySurprise(),
    onShare: async () => {
      const pm = await loadProgress();
      const p = pm.store.getState();
      const { shareScoreCard } = await import('./progress/share-card');
      const result = await shareScoreCard(
        state.score,
        bestScore,
        p.streak,
        selectedCosmetics.environment,
        selectedCosmetics.color,
      );
      if (result === 'copied' || result === 'downloaded') {
        cards.setShareFeedback(true);
      }
      analytics.track({ name: 'share' });
    },
  });

  cards.setTheme(settings.theme, !settings.reducedMotion && !renderer.isLowPower());
  cards.showState(
    state.status,
    state.score,
    bestScore,
    false,
    !hasPlayedOnce,
    buildRetentionSummary(),
  );

  let currentFrameNow = 0;
  let crashAnimUntilMs = 0;
  const loop = createFixedLoop(
    () => {
      renderer.capturePrevPositions(state);
      const events = stepTick(state);
      processEvents(events);
    },
    (alpha) => {
      renderer.render(state, alpha, currentFrameNow);
    },
    () => state.tickMs,
    () => state.status === 'PLAYING',
  );

  let rafId = 0;
  let dizzyTimerId = 0;
  let gameOverSfxTimerId = 0;
  let recordTimerId = 0;
  let crashShotTimerId = 0;
  let crashRevealTimerId = 0;
  let runLevel = 1;
  let lastMagnetSfxMs = -1000;

  function clearEndSequenceTimers(): void {
    window.clearTimeout(dizzyTimerId);
    window.clearTimeout(gameOverSfxTimerId);
    window.clearTimeout(recordTimerId);
    window.clearTimeout(crashShotTimerId);
    window.clearTimeout(crashRevealTimerId);
    dizzyTimerId = 0;
    gameOverSfxTimerId = 0;
    recordTimerId = 0;
    crashShotTimerId = 0;
    crashRevealTimerId = 0;
  }

  function captureCollapseScreenshot(): string | null {
    if (canvas.width <= 0 || canvas.height <= 0) {
      return null;
    }
    try {
      const shotW = 280;
      const shotH = 168;
      const off = document.createElement('canvas');
      off.width = shotW;
      off.height = shotH;
      const octx = off.getContext('2d');
      if (!octx) {
        return null;
      }
      const head = state.snake[0];
      const fracW = Math.min(1, 7 / Math.max(6, state.cols));
      let cropW = canvas.width * fracW;
      let cropH = cropW * (shotH / shotW);
      if (cropH > canvas.height) {
        cropH = canvas.height;
        cropW = cropH * (shotW / shotH);
      }
      const hx = head ? ((head.x + 0.5) / state.cols) * canvas.width : canvas.width / 2;
      const hy = head ? ((head.y + 0.5) / state.rows) * canvas.height : canvas.height / 2;
      const sx = Math.max(0, Math.min(canvas.width - cropW, hx - cropW / 2));
      const sy = Math.max(0, Math.min(canvas.height - cropH, hy - cropH / 2));
      octx.drawImage(canvas, sx, sy, cropW, cropH, 0, 0, shotW, shotH);
      return off.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  function crashReasonCaption(reason: 'wall' | 'self' | 'obstacle' | 'time'): string {
    switch (reason) {
      case 'self':
        return '😵 Chispa se mordió a sí misma';
      case 'obstacle':
        return state.gameMode === 'bombas' ? '💣 ¡Bomba detonada!' : '🧱 Choque contra un muro';
      case 'time':
        return '⏰ Se acabó el tiempo';
      default:
        return '💥 Choque contra el borde';
    }
  }
  const frame = (now: number): void => {
    if (disposed) {
      rafId = 0;
      return;
    }
    currentFrameNow = now;
    if (state.status === 'PLAYING') {
      if (!document.hidden) {
        if (lastActiveFrameMs !== null) {
          activePlayMs += Math.min(250, Math.max(0, now - lastActiveFrameMs));
        }
        lastActiveFrameMs = now;
      } else {
        lastActiveFrameMs = null;
      }
      loop.onFrame(now);
    } else {
      lastActiveFrameMs = null;
      renderer.render(state, 0, now);
    }

    if (
      !document.hidden &&
      !isAnyDrawerOpen() &&
      (state.status === 'PLAYING' || (state.status === 'GAME_OVER' && now < crashAnimUntilMs))
    ) {
      rafId = window.requestAnimationFrame(frame);
    } else {
      rafId = 0;
    }
  };

  function ensureRaf(): void {
    if (rafId === 0 && !document.hidden) {
      rafId = window.requestAnimationFrame(frame);
    }
  }

  function vibrate(pattern: number | number[]): void {
    if (settings.haptics && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  }

  function processEvents(events: readonly GameEvent[]): void {
    const nowMs = performance.now();
    const xNorm = (state.snake[0]?.x ?? 7) / state.cols;
    renderer.handleEvents(events, state, nowMs);
    for (const ev of events) {
      if (ev.type === 'start') {
        activePlayMs = 0;
        lastActiveFrameMs = nowMs;
        recordedInputs.length = 0;
        gameBonusEaten = 0;
        runLevel = 1;
        audio.play(isRestartingRun ? 'restart' : 'ready');
        isRestartingRun = false;
      } else if (ev.type === 'eat' || ev.type === 'bonus_eat') {
        if (ev.type === 'bonus_eat') {
          gameBonusEaten += 1;
        }
        audio.play(ev.type === 'eat' ? 'eat' : 'bonus', { xNorm, nowMs });
        vibrate(ev.type === 'eat' ? 15 : [20, 20, 20]);
        if (ev.score > bestScore) {
          bestScore = ev.score;
          isNewRecord = true;
        }
        const nextRunLevel = Math.floor(state.foodsEaten / 5) + 1;
        if (nextRunLevel > runLevel) {
          runLevel = nextRunLevel;
          audio.play('levelUp', { xNorm, nowMs });
          cards.showToast(`⚡ ¡Nivel ${runLevel}!`);
        } else if (ev.score === 10 || ev.score === 25 || ev.score === 50 || ev.score === 100) {
          audio.play('milestone');
        }
        hud.updateScore(ev.score, bestScore);
        if (ev.score > 0 && ev.score % 5 === 0) {
          announcer.announce(`${s.score}: ${formatNumber(ev.score)}`);
        }
      } else if (ev.type === 'portal') {
        audio.play('portal', { xNorm, nowMs });
      } else if (ev.type === 'bonus_spawn') {
        audio.play('bonusSpawn', { xNorm, nowMs });
      } else if (ev.type === 'bonus_expire') {
        audio.play('bonusExpire', { xNorm, nowMs });
      } else if (ev.type === 'magnet_pull') {
        if (nowMs - lastMagnetSfxMs >= 650) {
          lastMagnetSfxMs = nowMs;
          audio.play('magnet', { xNorm, nowMs });
        }
      } else if (
        ev.type === 'swap' ||
        ev.type === 'key_collect' ||
        ev.type === 'chest_open' ||
        ev.type === 'crate_goal' ||
        ev.type === 'bomb_defuse' ||
        ev.type === 'ice_chill'
      ) {
        const eventSound =
          ev.type === 'swap'
            ? 'swap'
            : ev.type === 'key_collect'
              ? 'key'
              : ev.type === 'chest_open'
                ? 'chest'
                : ev.type === 'crate_goal'
                  ? 'crate'
                  : ev.type === 'bomb_defuse'
                    ? 'defuse'
                    : 'ice';
        audio.play(eventSound, { xNorm, nowMs });
        if ('score' in ev) {
          if (ev.score > bestScore) {
            bestScore = ev.score;
            isNewRecord = true;
          }
          hud.updateScore(ev.score, bestScore);
        }
      } else if (ev.type === 'spell_cast') {
        audio.play('spell', { xNorm, nowMs });
        cards.showToast(
          ev.spell === 'shield'
            ? '🛡️ Escudo arcano'
            : ev.spell === 'mini'
              ? '✨ Talla Mini (-2)'
              : '🍎 Festín mágico',
        );
        if (ev.score > bestScore) {
          bestScore = ev.score;
          isNewRecord = true;
        }
        hud.updateScore(ev.score, bestScore);
      } else if (ev.type === 'boom') {
        audio.play('boom', { xNorm, nowMs });
      } else if (ev.type === 'poison') {
        audio.play('poison', { xNorm, nowMs });
        hud.updateScore(ev.score, bestScore);
      } else if (ev.type === 'game_over' || ev.type === 'won') {
        const currentRunKind = activeRun?.kind ?? 'normal';
        const currentMapSize = activeRun?.mapSize ?? settings.mapSize;
        if (
          storage.updateBestScore(
            state.mode,
            state.difficulty,
            state.score,
            state.gameMode,
            currentMapSize,
            state.foodCount,
            currentRunKind,
          )
        ) {
          isNewRecord = true;
        }
        attemptSeq += 1;
        lastActiveFrameMs = null;
        const durationSec = Math.round(activePlayMs / 1000);
        const endScore = state.score;
        const endApples = state.foodsEaten;
        const endLen = state.snake.length;
        const endMode = state.mode;
        const endGameMode = state.gameMode;
        const endDiff = state.difficulty;
        const endBonus = gameBonusEaten;
        const prevXpLevel = progressMod
          ? computeLevelFromXp(progressMod.store.getState().xp).level
          : 1;
        let nextXpLevel = prevXpLevel;
        void loadProgress().then((pm) => {
          const recorded = pm.store.recordGame({
            score: endScore,
            apples: endApples,
            bonusEaten: endBonus,
            durationSec,
            snakeLength: endLen,
            mode: endMode,
            gameMode: endGameMode,
            difficulty: endDiff,
          });
          nextXpLevel = computeLevelFromXp(recorded.state.xp).level;
          if (nextXpLevel > prevXpLevel) {
            cards.showToast(`🌟 ¡Subiste al Nivel ${nextXpLevel}!`);
          } else if (settings.showMissions && recorded.newAchievements.length > 0) {
            cards.showToast(`🏆 Logro: ${recorded.newAchievements[0]!.label}`);
            analytics.track({ name: 'unlock', id: recorded.newAchievements[0]!.id });
          }
        });
        window.dispatchEvent(
          new CustomEvent('snake:game-over', {
            detail: {
              score: state.score,
              seed: state.activeSeed,
              gameMode: state.gameMode,
              mode: state.mode,
              difficulty: state.difficulty,
              mapSize: currentMapSize,
              foodCount: state.foodCount,
              runKind: currentRunKind,
              runVersion: activeRun?.version ?? 2,
              dateKey: activeRun?.dateKey,
              configSignature: activeRun ? computeConfigSignature(activeRun) : undefined,
              attemptId: `${state.activeSeed}-${attemptSeq}`,
              inputs: recordedInputs.slice(0, 4000),
            },
          }),
        );
        clearEndSequenceTimers();
        musicPlayer?.fadeOutAndStop(0.65);
        if (ev.type === 'won') {
          audio.play('win', { xNorm });
        } else {
          const isCrash = isCrashReason(ev.reason);
          const crashSfx =
            ev.reason === 'self'
              ? 'selfHit'
              : ev.reason === 'wall' || ev.reason === 'obstacle'
                ? 'wallHit'
                : 'gameOver';
          audio.play(crashSfx, { xNorm });
          if (isCrash) {
            crashAnimUntilMs = performance.now() + 2200;
            if (settings.dizzySound) {
              dizzyTimerId = window.setTimeout(() => {
                if (state.status === 'GAME_OVER') {
                  audio.play('dizzyEyes', { xNorm });
                }
              }, 140);
            }
            gameOverSfxTimerId = window.setTimeout(() => {
              if (state.status === 'GAME_OVER') {
                audio.play('gameOver', { xNorm });
              }
            }, 340);
          }
          if (isNewRecord || nextXpLevel > prevXpLevel) {
            const recordDelayMs = !isCrash ? 360 : settings.reducedMotion ? 520 : 1720;
            recordTimerId = window.setTimeout(() => {
              if (state.status === 'GAME_OVER') {
                audio.play(isNewRecord ? 'newRecord' : 'levelUp', { xNorm });
              }
            }, recordDelayMs);
          }
        }
        vibrate([40, 30, 60]);
        bestScore = Math.max(
          bestScore,
          storage.getBestScore(state.mode, state.difficulty, state.gameMode, settings.mapSize),
        );
        hud.updateScore(state.score, bestScore);
        hud.setPaused(false, false);
        syncPlayChrome();
        cards.setTheme(settings.theme, !settings.reducedMotion && !renderer.isLowPower());

        const revealEndCard = (): void => {
          cards.showState(
            state.status,
            state.score,
            bestScore,
            isNewRecord,
            false,
            buildRetentionSummary(),
          );
          const prefix = ev.type === 'won' ? s.won : s.score;
          announcer.announce(`${prefix}: ${formatNumber(state.score)}`);
        };

        if (ev.type === 'won') {
          cards.setCollapseScreenshot(null);
          revealEndCard();
        } else {
          const isCrash = isCrashReason(ev.reason);
          const caption = crashReasonCaption(ev.reason);
          renderer.render(state, 0, performance.now());
          cards.setCollapseScreenshot(captureCollapseScreenshot(), caption);
          if (!isCrash) {
            revealEndCard();
          } else {
            const shotDelayMs = settings.reducedMotion ? 180 : 540;
            const revealDelayMs = settings.reducedMotion ? 420 : 1680;
            crashShotTimerId = window.setTimeout(() => {
              if (state.status === 'GAME_OVER') {
                renderer.render(state, 0, performance.now());
                cards.setCollapseScreenshot(captureCollapseScreenshot(), caption);
              }
            }, shotDelayMs);
            crashRevealTimerId = window.setTimeout(() => {
              if (state.status === 'GAME_OVER') {
                revealEndCard();
              }
            }, revealDelayMs);
          }
        }
        analytics.track({
          name: 'game_over',
          score: state.score,
          mode: state.mode,
          difficulty: state.difficulty,
        });
      }
    }
  }

  function handleStart(initialDir?: Direction): void {
    if (state.status !== 'READY') {
      return;
    }
    clearEndSequenceTimers();
    renderer.clearEffects();
    cards.setCollapseScreenshot(null);
    audio.unlock();
    ads.markInteractive();
    analytics.track({ name: 'game_start' });
    hasPlayedOnce = true;
    isNewRecord = false;
    const events = startGame(state, initialDir);
    processEvents(events);
    syncPlayChrome();
    hud.setPaused(false, true);
    cards.showState(state.status, state.score, bestScore, false, false);
    startMusicIfAllowed(0.55);
    loop.prime();
    ensureRaf();
  }

  function handlePause(): void {
    const events = pauseGame(state);
    if (events.length > 0) {
      lastActiveFrameMs = null;
      syncPlayChrome();
      audio.play('pause');
      musicPlayer?.pause(0.08);
      hud.setPaused(true, true);
      cards.showState(state.status, state.score, bestScore, false, false);
      renderer.render(state, 0, performance.now());
    }
  }

  function handleResume(): void {
    const events = resumeGame(state);
    if (events.length > 0) {
      syncPlayChrome();
      audio.play('resume');
      if (isMusicAllowed()) {
        void loadMusic().then((m) => {
          if (isMusicAllowed() && state.status === 'PLAYING') {
            m.resume(0.25);
          }
        });
      }
      hud.setPaused(false, true);
      cards.showState(state.status, state.score, bestScore, false, false);
      loop.reset();
      ensureRaf();
    }
  }

  function handleRestart(): void {
    clearEndSequenceTimers();
    renderer.clearEffects();
    cards.setCollapseScreenshot(null);
    audio.unlock();
    isNewRecord = false;
    isRestartingRun = true;
    analytics.track({ name: 'restart' });
    const runKind = activeRun?.kind ?? 'normal';
    const restartMode = activeRun?.mode ?? settings.wallMode;
    const restartGameMode = activeRun?.gameMode ?? settings.gameMode;
    const restartFood = activeRun?.foodCount ?? settings.foodCount;
    const restartDiff = activeRun?.difficulty ?? settings.difficulty;
    const restartSize = activeRun?.mapSize ?? settings.mapSize;
    bestScore = storage.getBestScore(
      restartMode,
      restartDiff,
      restartGameMode,
      restartSize,
      restartFood,
      runKind,
    );
    renderer.setBestScore(bestScore);
    const events = restartGame(state, {
      mode: restartMode,
      gameMode: restartGameMode,
      foodCount: restartFood,
      difficulty: restartDiff,
      seed: activeRun?.seed ?? selectGameSeed({ kind: 'normal' }),
    });
    hud.updateScore(0, bestScore);
    hud.setPaused(false, true);
    syncPlayChrome();
    cards.showState(state.status, 0, bestScore, false, false);
    processEvents(events);
    startMusicIfAllowed(0.55);
    loop.prime();
    ensureRaf();
  }

  function handleDirection(dir: Direction, source: 'key' | 'swipe' | 'dpad' = 'key'): void {
    if (state.status === 'READY') {
      handleStart(dir);
    } else if (state.status === 'PLAYING') {
      if (queueInput(state, dir)) {
        recordedInputs.push({ tick: state.tickCount, dir });
        if ((source === 'swipe' || source === 'dpad') && !settings.reducedMotion) {
          vibrate(8);
        }
      }
    }
  }

  const detachInput = attachInputListeners(app, {
    isBlocked: isAnyDrawerOpen,
    isPlaying: () => state.status === 'PLAYING',
    getBoardShortSide: () => Math.min(canvas.clientWidth || 300, canvas.clientHeight || 300),
    onDirection: handleDirection,
    onTap(): void {
      if (state.status === 'READY') {
        handleStart();
      } else if (state.status === 'PAUSED') {
        handleResume();
      }
    },
    onTwoFingerTap(): void {
      if (state.status === 'PLAYING') {
        handlePause();
      }
    },
    onActionKey(): void {
      if (state.status === 'READY') {
        handleStart();
      } else if (state.status === 'PAUSED') {
        handleResume();
      } else if (state.status === 'GAME_OVER' || state.status === 'WON') {
        handleRestart();
      }
    },
    onPauseKey(): void {
      if (state.status === 'PLAYING') {
        handlePause();
      } else if (state.status === 'PAUSED') {
        handleResume();
      }
    },
  });

  const handleViewportChange = (): void => {
    fitBoard();
    renderer.render(state, 0, performance.now());
  };

  window.addEventListener('resize', handleViewportChange, { signal: ac.signal });
  window.visualViewport?.addEventListener('resize', handleViewportChange, { signal: ac.signal });

  watchTouchDevice(() => {
    syncDpad();
    fitBoard();
    renderer.render(state, 0, performance.now());
  }, ac.signal);

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      handleViewportChange();
    });
    resizeObserver.observe(app);
  }

  const handleOrientationChange = (): void => {
    if (state.status === 'PLAYING') {
      handlePause();
      cards.showToast('Orientación cambiada · Toca para continuar');
    }
    requestAnimationFrame(() => {
      if (disposed) return;
      handleViewportChange();
    });
  };

  window.addEventListener('orientationchange', handleOrientationChange, { signal: ac.signal });
  try {
    screen.orientation?.addEventListener?.('change', handleOrientationChange, {
      signal: ac.signal,
    });
  } catch {
    // Some browsers don't support AbortSignal on screen.orientation
  }

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        if (state.status === 'PLAYING') {
          handlePause();
        } else {
          musicPlayer?.pause(0.05);
        }
      } else if (!document.hidden && state.status !== 'PAUSED') {
        ensureRaf();
      }
    },
    { signal: ac.signal },
  );

  window.addEventListener(
    'blur',
    () => {
      if (state.status === 'PLAYING') {
        handlePause();
      }
    },
    { signal: ac.signal },
  );

  window.addEventListener(
    'pagehide',
    () => {
      musicPlayer?.stopImmediate();
    },
    { signal: ac.signal },
  );

  requestAnimationFrame(() => {
    if (disposed) return;
    fitBoard();
    ensureRaf();
    if (mountOpts.autoStart && state.status === 'READY') {
      handleStart();
    }
  });

  const cleanup = (): void => {
    if (disposed) return;
    disposed = true;
    ac.abort();
    resizeObserver?.disconnect();
    resizeObserver = null;
    detachInput();
    clearEndSequenceTimers();
    document.documentElement.classList.remove('sj-playing', 'sj-modal-open');
    document.body.classList.remove('sj-playing', 'sj-modal-open');
    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    musicPlayer?.stopImmediate();
    mountedCleanups.delete(app);
  };
  mountedCleanups.set(app, cleanup);
  return cleanup;
}

if (typeof document !== 'undefined') {
  Object.assign(globalThis, { __snakeJuegoMount: mountSnakeGame });
  const autoTarget = document.getElementById('app');
  if (autoTarget && autoTarget.dataset['autoMount'] !== 'false') {
    const startMount = () => {
      const deepOpts = resolveDeepLinkOptions(window.location.search);
      mountSnakeGame(autoTarget, {
        ...deepOpts,
        manageConsent: autoTarget.dataset['consent'] !== 'external',
      });
    };
    const cssHref = autoTarget.dataset['gameCss'];
    if (cssHref && !document.querySelector(`link[rel="stylesheet"][href="${cssHref}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = cssHref;
      link.onload = startMount;
      link.onerror = startMount;
      document.head.appendChild(link);
    } else {
      startMount();
    }
  }
}
