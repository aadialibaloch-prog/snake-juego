import { describe, expect, it } from 'vitest';
import { type StorageLike } from '../../src/platform/storage';
import {
  ACHIEVEMENTS,
  createProgressStore,
  dailySeedFromDate,
  getLocalDateKey,
} from '../../src/progress/store';

function memStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('progress store', () => {
  it('defines 24 achievements and deterministic daily seeds', () => {
    expect(ACHIEVEMENTS).toHaveLength(24);
    expect(dailySeedFromDate('2026-12-02')).toBe(dailySeedFromDate('2026-12-02'));
    expect(dailySeedFromDate('2026-12-02')).not.toBe(dailySeedFromDate('2026-12-03'));
    expect(getLocalDateKey(new Date(2026, 11, 2))).toBe('2026-12-02');
  });

  it('tracks daily streak, earns freeze every 7 days, and protects 1 missed day', () => {
    const store = createProgressStore(memStorage());
    const baseSummary = {
      score: 5,
      apples: 5,
      bonusEaten: 0,
      durationSec: 20,
      snakeLength: 8,
      mode: 'walls' as const,
      difficulty: 'normal' as const,
    };

    for (let day = 1; day <= 7; day++) {
      store.recordGame(baseSummary, `2026-12-0${day}`);
    }
    const day7 = store.getState('2026-12-07');
    expect(day7.streak).toBe(7);
    expect(day7.freezes).toBe(1);

    // Skip 2026-12-08, play on 2026-12-09 -> freeze is consumed and streak continues to 8
    store.recordGame(baseSummary, '2026-12-09');
    const day9 = store.getState('2026-12-09');
    expect(day9.streak).toBe(8);
    expect(day9.freezes).toBe(0);
  });

  it('resets daily missions at local midnight and completes achievements', () => {
    const store = createProgressStore(memStorage());
    const res = store.recordGame(
      {
        score: 25,
        apples: 20,
        bonusEaten: 1,
        durationSec: 45,
        snakeLength: 23,
        mode: 'wrap',
        difficulty: 'fast',
      },
      '2026-12-02',
    );

    expect(res.newAchievements.some((a) => a.id === 'first_apple')).toBe(true);
    expect(res.newAchievements.some((a) => a.id === 'score_25')).toBe(true);
    expect(res.newAchievements.some((a) => a.id === 'mode_wrap')).toBe(true);

    // Next day resets missions
    const nextDay = store.getState('2026-12-03');
    expect(nextDay.missionsDate).toBe('2026-12-03');
    expect(nextDay.missions.every((m) => m.progress === 0 && !m.completed)).toBe(true);
  });

  it('round-trips compact progress code under 500 characters', () => {
    const s1 = createProgressStore(memStorage());
    s1.recordGame(
      {
        score: 12,
        apples: 12,
        bonusEaten: 0,
        durationSec: 30,
        snakeLength: 15,
        mode: 'walls',
        difficulty: 'normal',
      },
      '2026-12-02',
    );
    const code = s1.exportCode();
    expect(code.length).toBeLessThan(500);

    const s2 = createProgressStore(memStorage());
    expect(s2.importCode(code)).toBe(true);
    expect(s2.getState().totalApples).toBe(12);
    expect(s2.importCode('invalid-code!')).toBe(false);
  });
});
