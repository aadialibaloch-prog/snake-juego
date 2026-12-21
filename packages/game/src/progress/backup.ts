import { createCosmeticsStore, type StoredCosmetics } from '../cosmetics/store';
import { createDailyChallengeStore, type StoredDailyState } from '../game/daily-challenge';
import { createStorageManager, type StorageLike, type StoredSettings } from '../platform/storage';
import { createProgressStore, type StoredProgress } from './store';

export const BACKUP_VERSION = 2;

export interface PlayerBackupV2 {
  readonly v: 2;
  readonly exportedAt: string;
  readonly progress: StoredProgress;
  readonly bestScores: Record<string, number>;
  readonly daily: StoredDailyState;
  readonly cosmetics: StoredCosmetics['selected'];
  readonly settings: StoredSettings;
}

export interface BackupPreview {
  readonly version: 1 | 2;
  readonly gamesPlayed: number;
  readonly bestEverScore: number;
  readonly totalApples: number;
  readonly dailyDays: number;
  readonly achievements: number;
  readonly recentGames: number;
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function base64ToUtf8(b64: string): string {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function exportFullBackup(backend?: StorageLike | null): string {
  const progressStore = createProgressStore(backend);
  const storageMgr = createStorageManager(backend);
  const dailyStore = createDailyChallengeStore(backend);
  const cosmeticsStore = createCosmeticsStore(backend);

  const payload: PlayerBackupV2 = {
    v: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    progress: progressStore.getState(),
    bestScores: storageMgr.loadBestScores().scores,
    daily: dailyStore.exportState(),
    cosmetics: cosmeticsStore.getSelected(),
    settings: storageMgr.loadSettings(),
  };
  return utf8ToBase64(JSON.stringify(payload));
}

export function inspectBackupCode(code: string): BackupPreview | null {
  try {
    const text = code.trim();
    if (!text || text.length > 256_000) return null;
    const raw = JSON.parse(base64ToUtf8(text)) as Record<string, unknown>;
    if (raw['v'] === 1) {
      return {
        version: 1,
        gamesPlayed: Number(raw['g']) || 0,
        bestEverScore: Number(raw['s']) || 0,
        totalApples: Number(raw['a']) || 0,
        dailyDays: 0,
        achievements: Array.isArray(raw['u']) ? raw['u'].length : 0,
        recentGames: Array.isArray(raw['rg']) ? raw['rg'].length : 0,
      };
    }
    if (raw['v'] === 2 && raw['progress'] && typeof raw['progress'] === 'object') {
      const p = raw['progress'] as Partial<StoredProgress>;
      const daily = raw['daily'] as Partial<StoredDailyState> | undefined;
      return {
        version: 2,
        gamesPlayed: typeof p.gamesPlayed === 'number' ? p.gamesPlayed : 0,
        bestEverScore: typeof p.bestEverScore === 'number' ? p.bestEverScore : 0,
        totalApples: typeof p.totalApples === 'number' ? p.totalApples : 0,
        dailyDays: daily?.history ? Object.keys(daily.history).length : 0,
        achievements: Array.isArray(p.unlockedAchievements) ? p.unlockedAchievements.length : 0,
        recentGames: Array.isArray(p.recentGames) ? p.recentGames.length : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function importFullBackup(code: string, backend?: StorageLike | null): boolean {
  const preview = inspectBackupCode(code);
  if (!preview) return false;

  const progressStore = createProgressStore(backend);
  const storageMgr = createStorageManager(backend);
  const dailyStore = createDailyChallengeStore(backend);
  const cosmeticsStore = createCosmeticsStore(backend);

  // Snapshot for rollback if any write fails
  const prevProgress = progressStore.getState();
  const prevBest = storageMgr.loadBestScores().scores;
  const prevDaily = dailyStore.exportState();
  const prevCosmetics = cosmeticsStore.getSelected();
  const prevSettings = storageMgr.loadSettings();

  try {
    if (preview.version === 1) {
      return progressStore.importCode(code);
    }
    const parsed = JSON.parse(base64ToUtf8(code.trim())) as Partial<PlayerBackupV2>;
    if (parsed.v !== 2 || !parsed.progress || typeof parsed.progress !== 'object') {
      return false;
    }

    progressStore.restoreState(parsed.progress);
    if (parsed.bestScores && typeof parsed.bestScores === 'object') {
      storageMgr.importBestScores(parsed.bestScores);
    }
    if (parsed.daily && parsed.daily.v === 1 && parsed.daily.history) {
      dailyStore.importState(parsed.daily);
    }
    if (parsed.cosmetics && typeof parsed.cosmetics === 'object') {
      cosmeticsStore.setSelected({ ...prevCosmetics, ...parsed.cosmetics });
    }
    if (parsed.settings && parsed.settings.v === 1) {
      storageMgr.saveSettings({ ...prevSettings, ...parsed.settings });
    }
    return true;
  } catch {
    try {
      progressStore.restoreState(prevProgress);
      storageMgr.importBestScores(prevBest);
      dailyStore.importState(prevDaily);
      cosmeticsStore.setSelected(prevCosmetics);
      storageMgr.saveSettings(prevSettings);
    } catch {
      // Ignore rollback errors
    }
    return false;
  }
}
