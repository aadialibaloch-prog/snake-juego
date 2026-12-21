import { describe, expect, it } from 'vitest';
import {
  createDailyChallengeStore,
  getDailyChallengeConfig,
  getMadridDateKey,
  getTimeUntilNextMadridMidnight,
  toDailyRunConfig,
} from '../../src/game/daily-challenge';
import {
  buildFriendChallengeUrl,
  decodeFriendChallenge,
  describeFriendChallenge,
} from '../../src/game/friend-challenge';
import { GAME_MODES } from '../../src/game/modes';
import { loadLastReplay, saveLastReplay, validateReplayRecord } from '../../src/game/replay';
import { generateRandomSeed } from '../../src/game/rng';
import {
  computeConfigSignature,
  effectiveFoodCount,
  normalizeRunConfig,
} from '../../src/game/run-config';
import { selectGameSeed } from '../../src/game/seed';
import { createGameState, queueInput, startGame, stepTick } from '../../src/game/state';
import {
  createTwoPlayerState,
  resetTwoPlayerRound,
  stepTwoPlayerTick,
} from '../../src/game/two-player';
import { chooseCpuDirection } from '../../src/game/two-player-ai';
import {
  createStorageManager,
  defaultSettings,
  type StorageLike,
} from '../../src/platform/storage';
import { exportFullBackup, importFullBackup, inspectBackupCode } from '../../src/progress/backup';
import { createProgressStore } from '../../src/progress/store';

function memStorage(initial: Record<string, string> = {}): StorageLike {
  const m = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      m.set(k, v);
    },
  };
}

describe('V3 regressions: challenges, seeds, scores, backup, DST, replay, AI', () => {
  it('reproduces all 22 friend challenge modes including fruta_magica and large+5-food configs', () => {
    for (const mode of GAME_MODES) {
      const url = buildFriendChallengeUrl('https://jugarsnake.com/', {
        seed: 777,
        gameMode: mode.id,
        difficulty: 'normal',
        mapSize: 'large',
        foodCount: 5,
        mode: mode.wallMode,
        targetScore: 42,
      });
      const decoded = decodeFriendChallenge(url.split('#')[1]!);
      expect(decoded).not.toBeNull();
      expect(decoded!.gameMode).toBe(mode.id);
      expect(decoded!.mapSize).toBe('large');
      expect(decoded!.foodCount).toBe(5);
      expect(describeFriendChallenge(decoded!)).toContain(mode.name);
    }

    // Strictly reject partial base-36 tokens or legacy 'magica' alias
    expect(decodeFriendChallenge('reto=1.7z_bad.clasico.normal.large.5.walls.a')).toBeNull();
    expect(decodeFriendChallenge('reto=1.1.magica.normal.large.5.walls.a')).toBeNull();
    expect(decodeFriendChallenge('reto=1.1.clasico.normal.large.2.walls.a')).toBeNull();
    expect(decodeFriendChallenge('reto=%ZZbad')).toBeNull();

    const fullRun = normalizeRunConfig({
      kind: 'friend',
      seed: 1,
      gameMode: 'clasico',
      difficulty: 'normal',
      mapSize: 'large',
      foodCount: 5,
      mode: 'walls',
      targetScore: 10,
    });
    expect(fullRun.mapSize).toBe('large');
    expect(fullRun.foodCount).toBe(5);
    expect(computeConfigSignature(fullRun)).toContain(':large:5:walls:');
    expect(effectiveFoodCount('banquete', 1)).toBe(4);
  });

  it('calculates Madrid midnight rollover accurately across DST transitions and deduplicates attempts', () => {
    // Spring forward in Madrid: 2026-03-29 has 23 hours
    const springMidnightBefore = new Date('2026-03-28T23:30:00Z'); // 00:30 CET on 2026-03-29
    const remSpring = getTimeUntilNextMadridMidnight(springMidnightBefore);
    expect(remSpring.hours).toBe(22);

    // Fall back in Madrid: 2026-10-25 has 25 hours
    const fallMidnightBefore = new Date('2026-10-24T22:30:00Z'); // 00:30 CEST on 2026-10-25
    const remFall = getTimeUntilNextMadridMidnight(fallMidnightBefore);
    expect(remFall.hours).toBe(24);

    const dailyCfg = getDailyChallengeConfig(getMadridDateKey(new Date('2026-12-21T12:00:00Z')));
    const runCfg = toDailyRunConfig(dailyCfg);
    expect(runCfg.mapSize).toBe('normal');
    expect(runCfg.foodCount).toBe(1);

    const dStore = createDailyChallengeStore(memStorage());
    const r1 = dStore.recordAttempt(dailyCfg, 10, 'attempt-1');
    const rDup = dStore.recordAttempt(dailyCfg, 10, 'attempt-1');
    expect(r1.attempts).toBe(1);
    expect(rDup.attempts).toBe(1);

    const exported = dStore.exportState();
    const dStore2 = createDailyChallengeStore(memStorage());
    dStore2.importState(exported);
    expect(dStore2.getRecord(dailyCfg.dateKey)?.bestScore).toBe(10);
  });

  it('isolates best scores by foodCount, wallMode, and challenge category', () => {
    const backend = memStorage({
      'sj.best': JSON.stringify({ v: 1, scores: { 'walls:normal': 22 } }),
    });
    const st = createStorageManager(backend);
    st.updateBestScore('walls', 'normal', 48, 'clasico', 'normal', 5, 'normal');
    st.updateBestScore('walls', 'normal', 19, 'clasico', 'normal', 1, 'daily');
    expect(st.getBestScore('walls', 'normal', 'clasico', 'normal', 1, 'normal')).toBe(22);
    expect(st.getBestScore('walls', 'normal', 'clasico', 'normal', 5, 'normal')).toBe(48);
    expect(st.getBestScore('walls', 'normal', 'clasico', 'normal', 1, 'daily')).toBe(19);
    expect(Object.keys(st.getLegacyBestScores())).toContain('walls:normal');
  });

  it('round-trips complete V2 backup without losing recentGames, bestByMode, or longestSurvivalSec', () => {
    const backendA = memStorage();
    const pStoreA = createProgressStore(backendA);
    const sMgrA = createStorageManager(backendA);
    sMgrA.saveSettings({ ...defaultSettings(), mapSize: 'large', foodCount: 3 });
    sMgrA.updateBestScore('walls', 'normal', 33, 'dos_mundos', 'large', 3, 'normal');
    pStoreA.recordGame(
      {
        score: 33,
        apples: 28,
        bonusEaten: 1,
        durationSec: 47,
        snakeLength: 31,
        mode: 'walls',
        gameMode: 'dos_mundos',
        difficulty: 'normal',
      },
      '2026-12-21',
    );
    const dStoreA = createDailyChallengeStore(backendA);
    const dCfg = getDailyChallengeConfig('2026-12-21');
    dStoreA.recordAttempt(dCfg, 20, 'a1');

    const code = exportFullBackup(backendA);
    const preview = inspectBackupCode(code);
    expect(preview?.version).toBe(2);
    expect(preview?.recentGames).toBe(1);
    expect(preview?.dailyDays).toBe(1);

    const backendB = memStorage();
    expect(importFullBackup(code, backendB)).toBe(true);
    const pStoreB = createProgressStore(backendB);
    const loadedB = pStoreB.getState('2026-12-21');
    expect(loadedB.longestSurvivalSec).toBe(47);
    expect(loadedB.bestByMode['dos_mundos']).toBe(33);
    expect(loadedB.recentGames).toHaveLength(1);
    expect(createDailyChallengeStore(backendB).getRecord('2026-12-21')?.bestScore).toBe(20);
    expect(
      createStorageManager(backendB).getBestScore('walls', 'normal', 'dos_mundos', 'large', 3),
    ).toBe(33);

    // Corrupted backup leaves existing data untouched
    expect(importFullBackup('corrupted!!!', backendB)).toBe(false);
    expect(pStoreB.getState('2026-12-21').gamesPlayed).toBe(1);
  });

  it('saves/loads replay deterministically and handles random seeds & missing fixedSeed', () => {
    const seedA = generateRandomSeed();
    expect(seedA).toBeGreaterThan(0);
    expect(() => selectGameSeed({ kind: 'friend' })).toThrow();

    const backend = memStorage();
    const game = createGameState({ seed: 4242, gameMode: 'clasico', difficulty: 'normal' });
    startGame(game);
    queueInput(game, 'up');
    stepTick(game);
    stepTick(game);

    const rec = {
      v: 1 as const,
      seed: 4242,
      gameMode: 'clasico' as const,
      mode: 'walls' as const,
      difficulty: 'normal' as const,
      mapSize: 'normal' as const,
      foodCount: 1 as const,
      score: game.score,
      inputs: [{ tick: 0, dir: 'up' as const }],
      recordedAt: '2026-12-21T00:00:00Z',
    };
    saveLastReplay(rec, backend);
    const loaded = loadLastReplay(backend);
    expect(loaded).not.toBeNull();
    expect(validateReplayRecord({ v: 1, seed: -5 })).toBeNull();
  });

  it('runs two-player AI safely across easy, normal, and hard difficulty levels', () => {
    const tp = createTwoPlayerState({ cols: 15, rows: 13, bestOf: 1, seed: 99 });
    tp.status = 'PLAYING';
    for (const level of ['facil', 'normal', 'dificil'] as const) {
      const dir = chooseCpuDirection(tp, level);
      expect(['up', 'down', 'left', 'right']).toContain(dir);
    }
    // Simulate wall hit for P2 to verify MATCH_OVER on bestOf=1
    tp.p2.body = [
      { x: 14, y: 6 },
      { x: 13, y: 6 },
      { x: 12, y: 6 },
    ];
    tp.p2.dir = 'right';
    const out = stepTwoPlayerTick(tp);
    expect(out).toBe('p1');
    expect(tp.status).toBe('MATCH_OVER');
    resetTwoPlayerRound(tp, 100);
    expect(tp.round).toBe(1);
    expect(tp.p1.wins).toBe(0);
  });
});
