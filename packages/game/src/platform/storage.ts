import { getModeMeta } from '../game/modes';
import { effectiveFoodCount, type GameRunCategory } from '../game/run-config';
import {
  type Difficulty,
  type FoodCount,
  type GameModeId,
  type MapSize,
  type WallMode,
} from '../game/types';
import { type ThemeId } from '../render/themes';

export const SETTINGS_KEY = 'sj.settings';
export const BEST_KEY = 'sj.best';

export interface StoredSettings {
  v: 1;
  difficulty: Difficulty;
  wallMode: WallMode;
  gameMode: GameModeId;
  mapSize: MapSize;
  foodCount: FoodCount;
  theme: ThemeId;
  sound: boolean;
  muted: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
  dizzySound: boolean;
  volume: number;
  haptics: boolean;
  showMissions: boolean;
  reducedMotion: boolean;
  dpad: boolean;
  lowData: boolean;
}

export interface StoredBest {
  v: 1;
  scores: Record<string, number>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function defaultSettings(systemReducedMotion = false): StoredSettings {
  return {
    v: 1,
    difficulty: 'normal',
    wallMode: 'walls',
    gameMode: 'clasico',
    mapSize: 'normal',
    foodCount: 1,
    theme: 'laguna',
    sound: true,
    muted: false,
    musicEnabled: true,
    musicVolume: 65,
    sfxVolume: 80,
    dizzySound: true,
    volume: 70,
    haptics: false,
    showMissions: true,
    reducedMotion: systemReducedMotion,
    dpad: false,
    lowData: false,
  };
}

export function bestScoreKey(
  mode: WallMode,
  difficulty: Difficulty,
  gameMode: GameModeId = 'clasico',
  mapSize: MapSize = 'normal',
  foodCount: FoodCount = 1,
  challengeCategory: GameRunCategory = 'normal',
): string {
  const effFood = effectiveFoodCount(gameMode, foodCount);
  const defaultWall = getModeMeta(gameMode).wallMode;
  if (
    challengeCategory === 'normal' &&
    foodCount === 1 &&
    mode === defaultWall &&
    (gameMode === 'clasico' || gameMode === 'sin_paredes')
  ) {
    return mapSize === 'normal' ? `${mode}:${difficulty}` : `${mode}:${difficulty}:${mapSize}`;
  }
  if (challengeCategory === 'normal' && foodCount === 1 && mode === defaultWall) {
    return `${gameMode}:${difficulty}:${mapSize}`;
  }
  const catSuffix = challengeCategory === 'normal' ? '' : `:${challengeCategory}`;
  return `${gameMode}:${difficulty}:${mapSize}:f${effFood}:${mode}${catSuffix}`;
}

export function createStorageManager(backend?: StorageLike | null) {
  let resolvedBackend: StorageLike | null = null;
  if (backend !== undefined) {
    resolvedBackend = backend;
  } else if (typeof window !== 'undefined') {
    try {
      resolvedBackend = window.localStorage;
    } catch {
      resolvedBackend = null;
    }
  }

  let memSettings: StoredSettings | null = null;
  let memBest: StoredBest = { v: 1, scores: {} };

  function safeGet(key: string): string | null {
    if (!resolvedBackend) {
      return null;
    }
    try {
      return resolvedBackend.getItem(key);
    } catch {
      return null;
    }
  }

  function safeSet(key: string, value: string): void {
    if (!resolvedBackend) {
      return;
    }
    try {
      resolvedBackend.setItem(key, value);
    } catch {
      // Ignore quota/security errors; in-memory state remains valid (FR-62, NFR-32)
    }
  }

  return {
    loadSettings(systemReducedMotion = false): StoredSettings {
      const defaults = defaultSettings(systemReducedMotion);
      const raw = safeGet(SETTINGS_KEY);
      if (!raw) {
        return memSettings ? { ...memSettings } : defaults;
      }
      try {
        const parsed = JSON.parse(raw) as Partial<StoredSettings>;
        if (parsed.v !== 1) {
          return defaults;
        }
        const merged: StoredSettings = {
          v: 1,
          difficulty:
            parsed.difficulty === 'calm' ||
            parsed.difficulty === 'normal' ||
            parsed.difficulty === 'fast'
              ? parsed.difficulty
              : defaults.difficulty,
          wallMode:
            parsed.wallMode === 'walls' || parsed.wallMode === 'wrap'
              ? parsed.wallMode
              : defaults.wallMode,
          gameMode: typeof parsed.gameMode === 'string' ? parsed.gameMode : defaults.gameMode,
          mapSize:
            parsed.mapSize === 'small' || parsed.mapSize === 'normal' || parsed.mapSize === 'large'
              ? parsed.mapSize
              : defaults.mapSize,
          foodCount:
            parsed.foodCount === 1 || parsed.foodCount === 3 || parsed.foodCount === 5
              ? parsed.foodCount
              : defaults.foodCount,
          theme:
            parsed.theme === 'laguna' ||
            parsed.theme === 'pradera' ||
            parsed.theme === 'noche' ||
            parsed.theme === 'desierto' ||
            parsed.theme === 'nieve' ||
            parsed.theme === 'playa' ||
            parsed.theme === 'otono' ||
            parsed.theme === 'volcan' ||
            parsed.theme === 'retro' ||
            parsed.theme === 'alto_contraste'
              ? parsed.theme
              : defaults.theme,
          sound: typeof parsed.sound === 'boolean' ? parsed.sound : defaults.sound,
          muted: typeof parsed.muted === 'boolean' ? parsed.muted : defaults.muted,
          musicEnabled:
            typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : defaults.musicEnabled,
          musicVolume:
            typeof parsed.musicVolume === 'number' &&
            parsed.musicVolume >= 0 &&
            parsed.musicVolume <= 100
              ? Math.round(parsed.musicVolume)
              : defaults.musicVolume,
          sfxVolume:
            typeof parsed.sfxVolume === 'number' && parsed.sfxVolume >= 0 && parsed.sfxVolume <= 100
              ? Math.round(parsed.sfxVolume)
              : defaults.sfxVolume,
          dizzySound:
            typeof parsed.dizzySound === 'boolean' ? parsed.dizzySound : defaults.dizzySound,
          volume:
            typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 100
              ? Math.round(parsed.volume)
              : defaults.volume,
          haptics: typeof parsed.haptics === 'boolean' ? parsed.haptics : defaults.haptics,
          showMissions:
            typeof parsed.showMissions === 'boolean' ? parsed.showMissions : defaults.showMissions,
          reducedMotion:
            typeof parsed.reducedMotion === 'boolean'
              ? parsed.reducedMotion
              : defaults.reducedMotion,
          dpad: typeof parsed.dpad === 'boolean' ? parsed.dpad : defaults.dpad,
          lowData: typeof parsed.lowData === 'boolean' ? parsed.lowData : defaults.lowData,
        };
        memSettings = merged;
        return { ...merged };
      } catch {
        return defaults;
      }
    },

    saveSettings(settings: StoredSettings): void {
      memSettings = { ...settings };
      safeSet(SETTINGS_KEY, JSON.stringify(settings));
    },

    loadBestScores(): StoredBest {
      const raw = safeGet(BEST_KEY);
      if (!raw) {
        return { v: 1, scores: { ...memBest.scores } };
      }
      try {
        const parsed = JSON.parse(raw) as Partial<StoredBest>;
        if (parsed.v !== 1 || !parsed.scores || typeof parsed.scores !== 'object') {
          return { v: 1, scores: { ...memBest.scores } };
        }
        const cleanScores: Record<string, number> = {};
        for (const [k, v] of Object.entries(parsed.scores)) {
          if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
            cleanScores[k] = Math.floor(v);
          }
        }
        memBest = { v: 1, scores: cleanScores };
        return { v: 1, scores: { ...cleanScores } };
      } catch {
        return { v: 1, scores: { ...memBest.scores } };
      }
    },

    getBestScore(
      mode: WallMode,
      difficulty: Difficulty,
      gameMode: GameModeId = 'clasico',
      mapSize: MapSize = 'normal',
      foodCount: FoodCount = 1,
      challengeCategory: GameRunCategory = 'normal',
    ): number {
      const best = this.loadBestScores();
      const key = bestScoreKey(mode, difficulty, gameMode, mapSize, foodCount, challengeCategory);
      const exact = best.scores[key];
      return typeof exact === 'number' ? exact : 0;
    },

    getLegacyBestScores(): Record<string, number> {
      const best = this.loadBestScores();
      const legacy: Record<string, number> = {};
      for (const [k, v] of Object.entries(best.scores)) {
        if (!k.includes(':f')) {
          legacy[k] = v;
        }
      }
      return legacy;
    },

    updateBestScore(
      mode: WallMode,
      difficulty: Difficulty,
      score: number,
      gameMode: GameModeId = 'clasico',
      mapSize: MapSize = 'normal',
      foodCount: FoodCount = 1,
      challengeCategory: GameRunCategory = 'normal',
    ): boolean {
      const best = this.loadBestScores();
      const key = bestScoreKey(mode, difficulty, gameMode, mapSize, foodCount, challengeCategory);
      const prev = best.scores[key] ?? 0;
      if (score <= prev) {
        return false;
      }
      best.scores[key] = score;
      memBest = { v: 1, scores: { ...best.scores } };
      safeSet(BEST_KEY, JSON.stringify(memBest));
      return true;
    },

    importBestScores(scores: Record<string, number>): void {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(scores)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          clean[k] = Math.floor(v);
        }
      }
      memBest = { v: 1, scores: clean };
      safeSet(BEST_KEY, JSON.stringify(memBest));
    },
  };
}
