import { mulberry32 } from '../game/rng';
import { type Difficulty, type WallMode } from '../game/types';
import { type StorageLike } from '../platform/storage';

export const PROGRESS_KEY = 'sj.progress';

export interface MissionDef {
  readonly id: string;
  readonly label: string;
  readonly target: number;
}

export const MISSION_POOL: readonly MissionDef[] = [
  { id: 'eat_25', label: 'Come 25 manzanas', target: 25 },
  { id: 'score_20', label: 'Llega a 20 puntos', target: 20 },
  { id: 'play_3', label: 'Juega 3 partidas', target: 3 },
  { id: 'bonus_3', label: 'Recoge 3 frutas doradas', target: 3 },
  { id: 'survive_60', label: 'Sobrevive 60 segundos', target: 60 },
  { id: 'wrap_1', label: 'Juega en Sin paredes', target: 1 },
];

export interface MissionProgress {
  readonly id: string;
  progress: number;
  completed: boolean;
}

export interface AchievementDef {
  readonly id: string;
  readonly label: string;
  readonly xp: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first_apple', label: 'Primera manzana', xp: 50 },
  { id: 'apples_100', label: '100 manzanas', xp: 75 },
  { id: 'apples_1000', label: '1.000 manzanas', xp: 100 },
  { id: 'score_10', label: '10 puntos', xp: 50 },
  { id: 'score_25', label: '25 puntos', xp: 75 },
  { id: 'score_50', label: '50 puntos', xp: 100 },
  { id: 'score_100', label: '100 puntos', xp: 100 },
  { id: 'games_5', label: '5 partidas', xp: 50 },
  { id: 'games_10', label: '10 partidas', xp: 50 },
  { id: 'games_25', label: '25 partidas', xp: 75 },
  { id: 'games_50', label: '50 partidas', xp: 100 },
  { id: 'streak_3', label: 'Racha de 3 días', xp: 50 },
  { id: 'streak_7', label: 'Racha de 7 días', xp: 100 },
  { id: 'streak_14', label: 'Racha de 14 días', xp: 100 },
  { id: 'streak_30', label: 'Racha de 30 días', xp: 100 },
  { id: 'bonus_1', label: 'Primera fruta dorada', xp: 50 },
  { id: 'bonus_10', label: '10 frutas doradas', xp: 75 },
  { id: 'bonus_25', label: '25 frutas doradas', xp: 100 },
  { id: 'mode_wrap', label: 'Explorador Sin paredes', xp: 50 },
  { id: 'diff_fast', label: 'Velocista (Rápido)', xp: 50 },
  { id: 'diff_calm', label: 'Zen (Tranquilo)', xp: 50 },
  { id: 'len_20', label: 'Serpiente de 20', xp: 75 },
  { id: 'len_40', label: 'Serpiente de 40', xp: 100 },
  { id: 'time_10m', label: '10 minutos jugados', xp: 75 },
];

export interface StoredProgress {
  v: 1;
  xp: number;
  gamesPlayed: number;
  totalApples: number;
  totalBonus: number;
  totalSeconds: number;
  longestSnake: number;
  bestEverScore: number;
  streak: number;
  maxStreak: number;
  freezes: number;
  lastPlayDate: string;
  missionsDate: string;
  missions: MissionProgress[];
  missionsBonusClaimed: boolean;
  unlockedAchievements: string[];
  dailyScores: Record<string, number>;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dailySeedFromDate(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function pickDailyMissions(dateKey: string): MissionProgress[] {
  const rng = mulberry32(dailySeedFromDate(dateKey));
  const pool = [...MISSION_POOL];
  const picked: MissionProgress[] = [];
  while (picked.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    const def = pool.splice(idx, 1)[0]!;
    picked.push({ id: def.id, progress: 0, completed: false });
  }
  return picked;
}

function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  if (!ay || !am || !ad || !by || !bm || !bd) {
    return 999;
  }
  const ta = Date.UTC(ay, am - 1, ad);
  const tb = Date.UTC(by, bm - 1, bd);
  return Math.round((tb - ta) / 86_400_000);
}

export function defaultProgress(todayKey = getLocalDateKey()): StoredProgress {
  return {
    v: 1,
    xp: 0,
    gamesPlayed: 0,
    totalApples: 0,
    totalBonus: 0,
    totalSeconds: 0,
    longestSnake: 3,
    bestEverScore: 0,
    streak: 0,
    maxStreak: 0,
    freezes: 0,
    lastPlayDate: '',
    missionsDate: todayKey,
    missions: pickDailyMissions(todayKey),
    missionsBonusClaimed: false,
    unlockedAchievements: [],
    dailyScores: {},
  };
}

export interface GameSummary {
  score: number;
  apples: number;
  bonusEaten: number;
  durationSec: number;
  snakeLength: number;
  mode: WallMode;
  difficulty: Difficulty;
}

export function createProgressStore(backend?: StorageLike | null) {
  let resolved: StorageLike | null = null;
  if (backend !== undefined) {
    resolved = backend;
  } else if (typeof window !== 'undefined') {
    try {
      resolved = window.localStorage;
    } catch {
      resolved = null;
    }
  }

  let mem: StoredProgress = defaultProgress();

  function load(todayKey = getLocalDateKey()): StoredProgress {
    let data = mem;
    if (resolved) {
      try {
        const raw = resolved.getItem(PROGRESS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StoredProgress>;
          if (parsed.v === 1) {
            data = { ...defaultProgress(todayKey), ...parsed };
          }
        }
      } catch {
        data = mem;
      }
    }
    if (data.missionsDate !== todayKey) {
      data = {
        ...data,
        missionsDate: todayKey,
        missions: pickDailyMissions(todayKey),
        missionsBonusClaimed: false,
      };
    }
    mem = data;
    return data;
  }

  function save(data: StoredProgress): void {
    mem = data;
    if (resolved) {
      try {
        resolved.setItem(PROGRESS_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage errors
      }
    }
  }

  return {
    getState(todayKey = getLocalDateKey()): StoredProgress {
      return load(todayKey);
    },

    recordGame(
      summary: GameSummary,
      todayKey = getLocalDateKey(),
    ): { state: StoredProgress; newAchievements: AchievementDef[] } {
      const state = load(todayKey);

      // Update streak (RET-01)
      if (state.lastPlayDate !== todayKey) {
        const gap = state.lastPlayDate ? daysBetween(state.lastPlayDate, todayKey) : 999;
        if (gap === 1) {
          state.streak += 1;
        } else if (gap === 2 && state.freezes > 0) {
          state.freezes -= 1;
          state.streak += 1;
        } else {
          state.streak = 1;
        }
        if (state.streak > 0 && state.streak % 7 === 0) {
          state.freezes += 1;
        }
        state.maxStreak = Math.max(state.maxStreak, state.streak);
        state.lastPlayDate = todayKey;
      }

      state.gamesPlayed += 1;
      state.totalApples += summary.apples;
      state.totalBonus += summary.bonusEaten;
      state.totalSeconds += Math.max(0, Math.round(summary.durationSec));
      state.longestSnake = Math.max(state.longestSnake, summary.snakeLength);
      state.bestEverScore = Math.max(state.bestEverScore, summary.score);
      state.xp += summary.apples + 10;

      const prevDayBest = state.dailyScores[todayKey] ?? 0;
      if (summary.score > prevDayBest) {
        state.dailyScores[todayKey] = summary.score;
      }

      // Update daily missions (RET-02)
      for (const m of state.missions) {
        if (m.completed) {
          continue;
        }
        const def = MISSION_POOL.find((d) => d.id === m.id);
        if (!def) {
          continue;
        }
        if (m.id === 'eat_25') m.progress += summary.apples;
        else if (m.id === 'score_20') m.progress = Math.max(m.progress, summary.score);
        else if (m.id === 'play_3') m.progress += 1;
        else if (m.id === 'bonus_3') m.progress += summary.bonusEaten;
        else if (m.id === 'survive_60')
          m.progress = Math.max(m.progress, Math.round(summary.durationSec));
        else if (m.id === 'wrap_1' && summary.mode === 'wrap') m.progress += 1;

        if (m.progress >= def.target) {
          m.progress = def.target;
          m.completed = true;
          state.xp += 40;
        }
      }
      if (!state.missionsBonusClaimed && state.missions.every((m) => m.completed)) {
        state.missionsBonusClaimed = true;
        state.xp += 60;
      }

      // Check 24 achievements (RET-03)
      const checks: Record<string, boolean> = {
        first_apple: state.totalApples >= 1,
        apples_100: state.totalApples >= 100,
        apples_1000: state.totalApples >= 1000,
        score_10: state.bestEverScore >= 10,
        score_25: state.bestEverScore >= 25,
        score_50: state.bestEverScore >= 50,
        score_100: state.bestEverScore >= 100,
        games_5: state.gamesPlayed >= 5,
        games_10: state.gamesPlayed >= 10,
        games_25: state.gamesPlayed >= 25,
        games_50: state.gamesPlayed >= 50,
        streak_3: state.maxStreak >= 3,
        streak_7: state.maxStreak >= 7,
        streak_14: state.maxStreak >= 14,
        streak_30: state.maxStreak >= 30,
        bonus_1: state.totalBonus >= 1,
        bonus_10: state.totalBonus >= 10,
        bonus_25: state.totalBonus >= 25,
        mode_wrap: summary.mode === 'wrap',
        diff_fast: summary.difficulty === 'fast',
        diff_calm: summary.difficulty === 'calm',
        len_20: state.longestSnake >= 20,
        len_40: state.longestSnake >= 40,
        time_10m: state.totalSeconds >= 600,
      };

      const newAchievements: AchievementDef[] = [];
      for (const ach of ACHIEVEMENTS) {
        if (!state.unlockedAchievements.includes(ach.id) && checks[ach.id]) {
          state.unlockedAchievements.push(ach.id);
          state.xp += ach.xp;
          newAchievements.push(ach);
        }
      }

      save(state);
      return { state, newAchievements };
    },

    exportCode(): string {
      const s = load();
      const compact = {
        v: 1,
        x: s.xp,
        g: s.gamesPlayed,
        a: s.totalApples,
        b: s.totalBonus,
        t: s.totalSeconds,
        l: s.longestSnake,
        s: s.bestEverScore,
        r: s.streak,
        mr: s.maxStreak,
        f: s.freezes,
        d: s.lastPlayDate,
        u: s.unlockedAchievements,
      };
      return btoa(JSON.stringify(compact));
    },

    importCode(code: string): boolean {
      try {
        const raw = JSON.parse(atob(code.trim())) as Record<string, unknown>;
        if (raw['v'] !== 1) {
          return false;
        }
        const next = defaultProgress();
        next.xp = Number(raw['x']) || 0;
        next.gamesPlayed = Number(raw['g']) || 0;
        next.totalApples = Number(raw['a']) || 0;
        next.totalBonus = Number(raw['b']) || 0;
        next.totalSeconds = Number(raw['t']) || 0;
        next.longestSnake = Math.max(3, Number(raw['l']) || 3);
        next.bestEverScore = Number(raw['s']) || 0;
        next.streak = Number(raw['r']) || 0;
        next.maxStreak = Number(raw['mr']) || 0;
        next.freezes = Number(raw['f']) || 0;
        next.lastPlayDate = typeof raw['d'] === 'string' ? raw['d'] : '';
        next.unlockedAchievements = Array.isArray(raw['u'])
          ? raw['u'].filter((i): i is string => typeof i === 'string')
          : [];
        save(next);
        return true;
      } catch {
        return false;
      }
    },
  };
}
