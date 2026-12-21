import { describe, expect, it } from 'vitest';
import {
  createDailyChallengeStore,
  getDailyChallengeConfig,
  getMadridDateKey,
  getTimeUntilNextMadridMidnight,
} from '../../src/game/daily-challenge';
import {
  buildFriendChallengeUrl,
  decodeFriendChallenge,
  encodeFriendChallenge,
} from '../../src/game/friend-challenge';
import { GAME_MODES } from '../../src/game/modes';
import { validateReplayRecord } from '../../src/game/replay';
import { selectGameSeed } from '../../src/game/seed';
import { createGameState, restartGame, startGame, stepTick } from '../../src/game/state';
import {
  createTwoPlayerState,
  queueP1Input,
  queueP2Input,
  resetTwoPlayerRound,
  stepTwoPlayerTick,
} from '../../src/game/two-player';
import { MAP_DIMENSIONS } from '../../src/game/types';
import { createStorageManager, type StorageLike } from '../../src/platform/storage';
import { createProgressStore, PROGRESS_KEY } from '../../src/progress/store';

function memStorage(initial: Record<string, string> = {}): StorageLike {
  const m = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      m.set(k, v);
    },
  };
}

describe('seed selection, challenges, 2P, storage migration & 22-mode matrix', () => {
  it('generates fresh random seeds for normal games and deterministic seeds for challenges', () => {
    const s1 = selectGameSeed({ kind: 'normal', rngSource: () => 0.12345 });
    const s2 = selectGameSeed({ kind: 'normal', rngSource: () => 0.6789 });
    expect(s1).not.toBe(s2);

    const d1 = selectGameSeed({ kind: 'daily', madridDateKey: '2026-12-21', challengeVersion: 1 });
    const d2 = selectGameSeed({ kind: 'daily', madridDateKey: '2026-12-21', challengeVersion: 1 });
    const dNext = selectGameSeed({
      kind: 'daily',
      madridDateKey: '2026-12-22',
      challengeVersion: 1,
    });
    expect(d1).toBe(d2);
    expect(d1).not.toBe(dNext);

    const f1 = selectGameSeed({ kind: 'friend', fixedSeed: 987654 });
    expect(f1).toBe(987654);

    const st = createGameState({ seed: f1 });
    const stCopy = createGameState({ seed: f1 });
    expect(st.food).toEqual(stCopy.food);
    startGame(st);
    startGame(stCopy);
    for (let i = 0; i < 4; i++) {
      stepTick(st);
      stepTick(stCopy);
    }
    expect(st.snake).toEqual(stCopy.snake);

    restartGame(st, { seed: 424242 });
    expect(st.activeSeed).toBe(424242);
  });

  it('preserves legacy best score keys and isolates records by mode, difficulty & mapSize', () => {
    const backend = memStorage({
      'sj.best': JSON.stringify({
        v: 1,
        scores: {
          'walls:normal': 34,
          'clasico:fast:large': 52,
        },
      }),
    });
    const storage = createStorageManager(backend);
    expect(storage.getBestScore('walls', 'normal', 'clasico', 'normal')).toBe(34);
    expect(storage.getBestScore('walls', 'fast', 'clasico', 'large')).toBe(52);
    expect(storage.getBestScore('walls', 'normal', 'bombas', 'normal')).toBe(0);

    storage.updateBestScore('walls', 'normal', 40, 'bombas', 'normal');
    expect(storage.getBestScore('walls', 'normal', 'bombas', 'normal')).toBe(40);
    expect(storage.getBestScore('walls', 'normal', 'clasico', 'normal')).toBe(34);
  });

  it('preserves valid progress fields when another field is corrupted', () => {
    const backend = memStorage({
      [PROGRESS_KEY]: JSON.stringify({
        v: 1,
        xp: 450,
        gamesPlayed: 12,
        totalApples: 'CORRUPT',
        bestEverScore: 88,
        recentGames: [{ score: 10 }, 'invalid-entry'],
      }),
    });
    const store = createProgressStore(backend);
    const loaded = store.getState('2026-12-21');
    expect(loaded.xp).toBe(450);
    expect(loaded.gamesPlayed).toBe(12);
    expect(loaded.bestEverScore).toBe(88);
    expect(loaded.totalApples).toBe(0);
    expect(loaded.recentGames).toHaveLength(1);

    const reset = store.resetProgress('2026-12-21');
    expect(reset.gamesPlayed).toBe(0);
  });

  it('computes Madrid daily challenge consistently across DST and tracks attempts', () => {
    const winter = getMadridDateKey(new Date('2026-01-15T23:30:00Z'));
    expect(winter).toBe('2026-01-16');
    const summer = getMadridDateKey(new Date('2026-07-15T22:30:00Z'));
    expect(summer).toBe('2026-07-16');

    const cfgA = getDailyChallengeConfig('2026-12-21');
    const cfgB = getDailyChallengeConfig('2026-12-21');
    expect(cfgA).toEqual(cfgB);

    const rem = getTimeUntilNextMadridMidnight(new Date('2026-12-21T12:00:00Z'));
    expect(rem.ms).toBeGreaterThan(0);

    const dStore = createDailyChallengeStore(memStorage());
    const rec = dStore.recordAttempt(cfgA, cfgA.targetScore + 2);
    expect(rec.completed).toBe(true);
    expect(rec.attempts).toBe(1);
  });

  it('validates friend challenge fragments strictly and rejects malformed payloads', () => {
    const url = buildFriendChallengeUrl('https://jugarsnake.com/', {
      seed: 123456,
      gameMode: 'dos_mundos',
      difficulty: 'normal',
      mapSize: 'normal',
      foodCount: 1,
      mode: 'walls',
      targetScore: 27,
    });
    const decoded = decodeFriendChallenge(url.split('#')[1]!);
    expect(decoded).not.toBeNull();
    expect(decoded!.seed).toBe(123456);
    expect(decoded!.gameMode).toBe('dos_mundos');
    expect(decoded!.targetScore).toBe(27);

    expect(decodeFriendChallenge('reto=<script>alert(1)</script>')).toBeNull();
    expect(
      decodeFriendChallenge(
        `reto=${encodeFriendChallenge({
          seed: 1,
          gameMode: 'clasico',
          difficulty: 'normal',
          mapSize: 'normal',
          foodCount: 1,
          mode: 'walls',
          targetScore: 99999,
        })}`,
      ),
    ).not.toBeNull();
    expect(decodeFriendChallenge('reto=99.1.clasico.normal.normal.1.walls.5')).toBeNull();
  });

  it('validates replay records and rejects incompatible versions', () => {
    expect(
      validateReplayRecord({
        v: 1,
        seed: 42,
        gameMode: 'clasico',
        mode: 'walls',
        difficulty: 'normal',
        mapSize: 'normal',
        foodCount: 1,
        score: 12,
        inputs: [{ tick: 2, dir: 'up' }],
        recordedAt: '2026-12-21T00:00:00Z',
      }),
    ).not.toBeNull();
    expect(validateReplayRecord({ v: 99, seed: 42 })).toBeNull();
  });

  it('handles two-player simultaneous collisions, head-to-head draws & match wins', () => {
    const tp = createTwoPlayerState({ cols: 11, rows: 9, bestOf: 3, seed: 7 });
    tp.status = 'PLAYING';
    tp.p1.body = [
      { x: 4, y: 4 },
      { x: 3, y: 4 },
      { x: 2, y: 4 },
    ];
    tp.p1.dir = 'right';
    tp.p2.body = [
      { x: 6, y: 4 },
      { x: 7, y: 4 },
      { x: 8, y: 4 },
    ];
    tp.p2.dir = 'left';
    const outcome = stepTwoPlayerTick(tp);
    expect(outcome).toBe('draw');
    expect(tp.status).toBe('ROUND_OVER');

    resetTwoPlayerRound(tp, 8);
    expect(tp.round).toBe(2);
    queueP1Input(tp, 'up');
    queueP2Input(tp, 'down');
    stepTwoPlayerTick(tp);
    expect(tp.p1.dir).toBe('up');
    expect(tp.p2.dir).toBe('down');
  });

  it('runs all 22 game modes cleanly across board sizes, difficulties and food counts', () => {
    const sizes = ['small', 'normal', 'large'] as const;
    const diffs = ['calm', 'normal', 'fast'] as const;
    const foods = [1, 3, 5] as const;

    for (let i = 0; i < GAME_MODES.length; i++) {
      const m = GAME_MODES[i]!;
      const sz = sizes[i % sizes.length]!;
      const df = diffs[i % diffs.length]!;
      const fc = foods[i % foods.length]!;
      const dims = MAP_DIMENSIONS[sz];
      const st = createGameState({
        cols: dims.cols,
        rows: dims.rows,
        mode: m.wallMode,
        gameMode: m.id,
        difficulty: df,
        foodCount: fc,
        seed: 1000 + i,
      });
      startGame(st);
      expect(() => {
        for (let t = 0; t < 6; t++) stepTick(st);
      }).not.toThrow();
    }
  });
});
