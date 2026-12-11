import { describe, expect, it } from 'vitest';
import {
  createGameState,
  pauseGame,
  queueInput,
  restartGame,
  resumeGame,
  startGame,
  stepTick,
} from '../../src/game/state';
import { BONUS_DURATION_MS, BONUS_POINTS } from '../../src/game/types';

describe('state', () => {
  it('initializes in READY state with length 3 heading right near left-center', () => {
    const state = createGameState({ seed: 7 });
    expect(state.cols).toBe(15);
    expect(state.rows).toBe(15);
    expect(state.status).toBe('READY');
    expect(state.dir).toBe('right');
    expect(state.snake).toHaveLength(3);
    expect(state.snake[0]!.y).toBe(7);
    expect(state.food).not.toBeNull();
  });

  it('starts in valid direction on READY and ignores opposite direction', () => {
    const state = createGameState({ seed: 7 });
    const events = startGame(state, 'up');
    expect(events).toEqual([{ type: 'start' }]);
    expect(state.status).toBe('PLAYING');
    expect(state.dir).toBe('up');

    const s2 = createGameState({ seed: 7 });
    startGame(s2, 'left'); // opposite to initial 'right'
    expect(s2.dir).toBe('right');
  });

  it('pauses, resumes, and restarts straight to PLAYING', () => {
    const state = createGameState({ seed: 7 });
    startGame(state);
    expect(pauseGame(state)).toEqual([{ type: 'pause' }]);
    expect(state.status).toBe('PAUSED');
    expect(stepTick(state)).toEqual([]);

    expect(resumeGame(state)).toEqual([{ type: 'resume' }]);
    expect(state.status).toBe('PLAYING');

    state.score = 10;
    const restartEvents = restartGame(state, { difficulty: 'fast', mode: 'wrap' });
    expect(restartEvents).toEqual([{ type: 'start' }]);
    expect(state.status).toBe('PLAYING');
    expect(state.score).toBe(0);
    expect(state.difficulty).toBe('fast');
    expect(state.mode).toBe('wrap');
  });

  it('ends game on wall collision in walls mode and wraps in wrap mode', () => {
    const wallState = createGameState({ cols: 6, rows: 6, mode: 'walls', seed: 1 });
    wallState.food = { x: 0, y: 0 };
    startGame(wallState);
    // Head starts at x=2, moving right -> 3, 4, 5, then wall at 6
    stepTick(wallState);
    stepTick(wallState);
    stepTick(wallState);
    const events = stepTick(wallState);
    expect(wallState.status).toBe('GAME_OVER');
    expect(events).toEqual([{ type: 'game_over', score: 0, reason: 'wall' }]);

    const wrapState = createGameState({ cols: 6, rows: 6, mode: 'wrap', seed: 1 });
    wrapState.food = { x: 0, y: 0 };
    startGame(wrapState);
    for (let i = 0; i < 4; i++) {
      stepTick(wrapState);
    }
    expect(wrapState.status).toBe('PLAYING');
    expect(wrapState.snake[0]!.x).toBe(0);
  });

  it('allows moving into vacating tail cell when not growing, and detects self-collision', () => {
    const state = createGameState({ cols: 5, rows: 5, mode: 'walls', seed: 1 });
    startGame(state);
    // Arrange a 4-cell loop where head can step into tail
    state.snake = [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 1, y: 2 },
    ];
    state.occupancy.fill(0);
    for (const c of state.snake) {
      state.occupancy[c.y * 5 + c.x] = 1;
    }
    state.dir = 'down';
    state.food = { x: 4, y: 4 };
    const events = stepTick(state);
    expect(state.status).toBe('PLAYING');
    expect(events).toEqual([]);

    // Now collide with own body
    state.snake = [
      { x: 2, y: 2 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 3, y: 2 },
      { x: 3, y: 3 },
      { x: 2, y: 3 },
    ];
    state.occupancy.fill(0);
    for (const c of state.snake) {
      state.occupancy[c.y * 5 + c.x] = 1;
    }
    state.dir = 'right';
    const crashEvents = stepTick(state);
    expect(state.status).toBe('GAME_OVER');
    expect(crashEvents).toEqual([{ type: 'game_over', score: 0, reason: 'self' }]);
  });

  it('spawns bonus after 7th food, counts down in tick time, and awards 5 points', () => {
    const state = createGameState({ cols: 15, rows: 15, seed: 3 });
    startGame(state);

    for (let i = 0; i < 7; i++) {
      const head = state.snake[0]!;
      state.food = { x: head.x + 1, y: head.y };
      const events = stepTick(state);
      if (i === 6) {
        expect(events.some((e) => e.type === 'bonus_spawn')).toBe(true);
        expect(state.bonus).not.toBeNull();
        expect(state.bonus!.remainingMs).toBe(BONUS_DURATION_MS);
      }
    }

    // Pause does not burn bonus timer
    pauseGame(state);
    stepTick(state);
    expect(state.bonus!.remainingMs).toBe(BONUS_DURATION_MS);
    resumeGame(state);

    // Eating bonus awards BONUS_POINTS
    state.dir = 'up';
    state.food = { x: 0, y: 0 };
    state.bonus = {
      cell: { x: state.snake[0]!.x, y: state.snake[0]!.y - 1 },
      remainingMs: 1000,
    };
    const scoreBefore = state.score;
    const eatBonusEvents = stepTick(state);
    expect(eatBonusEvents).toContainEqual({ type: 'bonus_eat', score: scoreBefore + BONUS_POINTS });
    expect(state.bonus).toBeNull();

    // Bonus expires when timer reaches 0
    state.bonus = { cell: { x: 9, y: 9 }, remainingMs: state.tickMs };
    const expireEvents = stepTick(state);
    expect(expireEvents).toContainEqual({ type: 'bonus_expire' });
    expect(state.bonus).toBeNull();
  });

  it('triggers WON when filling the entire board', () => {
    const state = createGameState({ cols: 2, rows: 2, mode: 'walls', seed: 1 });
    startGame(state);
    state.snake = [
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ];
    state.occupancy.fill(0);
    for (const c of state.snake) {
      state.occupancy[c.y * 2 + c.x] = 1;
    }
    state.dir = 'right';
    state.food = { x: 1, y: 0 };

    const events = stepTick(state);
    expect(state.status).toBe('WON');
    expect(state.food).toBeNull();
    expect(events).toContainEqual({ type: 'won', score: 1 });
  });

  it('queues input only while PLAYING', () => {
    const state = createGameState({ seed: 1 });
    expect(queueInput(state, 'up')).toBe(false);
    startGame(state);
    expect(queueInput(state, 'up')).toBe(true);
    expect(queueInput(state, 'left')).toBe(true);
    expect(queueInput(state, 'down')).toBe(false);
  });
});
