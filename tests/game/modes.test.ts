import { describe, expect, it } from 'vitest';
import { GAME_MODES } from '../../src/game/modes';
import { createGameState, startGame, stepTick } from '../../src/game/state';
import { MAP_DIMENSIONS } from '../../src/game/types';

describe('multi-mode game engine', () => {
  it('defines 16 distinct playable game modes and 3 map sizes', () => {
    expect(GAME_MODES).toHaveLength(16);
    expect(new Set(GAME_MODES.map((m) => m.id)).size).toBe(16);
    expect(MAP_DIMENSIONS.small).toEqual({ cols: 10, rows: 9 });
    expect(MAP_DIMENSIONS.normal).toEqual({ cols: 15, rows: 15 });
    expect(MAP_DIMENSIONS.large).toEqual({ cols: 21, rows: 19 });
  });

  it('spawns brick obstacles on eat in ladrillos mode and ends on collision', () => {
    const state = createGameState({ gameMode: 'ladrillos', seed: 1 });
    startGame(state);
    const head = state.snake[0]!;
    state.food = { x: head.x + 1, y: head.y };
    stepTick(state);
    expect(state.obstacles).toHaveLength(1);

    // Put obstacle right in front of head
    const nextHead = state.snake[0]!;
    state.obstacles.push({ x: nextHead.x + 1, y: nextHead.y });
    const events = stepTick(state);
    expect(state.status).toBe('GAME_OVER');
    expect(events).toContainEqual({ type: 'game_over', score: 1, reason: 'obstacle' });
  });

  it('teleports between portals in portales mode', () => {
    const state = createGameState({ gameMode: 'portales', seed: 2 });
    startGame(state);
    const head = state.snake[0]!;
    state.portals = { a: { x: head.x + 1, y: head.y }, b: { x: 10, y: 10 } };
    state.food = { x: 0, y: 0 };

    const events = stepTick(state);
    expect(events).toContainEqual({ type: 'portal', to: { x: 11, y: 10 } });
    expect(state.snake[0]).toEqual({ x: 11, y: 10 });
  });

  it('swaps head and tail on eat in dos_bocas mode', () => {
    const state = createGameState({ gameMode: 'dos_bocas', seed: 3 });
    startGame(state);
    const head = state.snake[0]!;
    state.food = { x: head.x + 1, y: head.y };
    const oldTail = state.snake[state.snake.length - 1]!;

    const events = stepTick(state);
    expect(events).toContainEqual({ type: 'swap' });
    expect(state.snake[0]).toEqual(oldTail);
    expect(state.dir).toBe('left');
  });

  it('spawns multiple foods in banquete and poison in fruta_maldita', () => {
    const banquete = createGameState({ gameMode: 'banquete', seed: 4 });
    expect(banquete.extraFoods.length).toBeGreaterThanOrEqual(2);

    const maldita = createGameState({ gameMode: 'fruta_maldita', seed: 4 });
    expect(maldita.poisonFood).not.toBeNull();
    startGame(maldita);
    maldita.score = 5;
    maldita.poisonFood = { x: maldita.snake[0]!.x + 1, y: maldita.snake[0]!.y };
    const events = stepTick(maldita);
    expect(events).toContainEqual({ type: 'poison', score: 3 });
    expect(maldita.poisonedUntilTick).toBeGreaterThan(maldita.tickCount);
  });

  it('allows self-overlap in fantasma and zen modes', () => {
    const zen = createGameState({ gameMode: 'zen', seed: 5 });
    startGame(zen);
    zen.snake = [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 6 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
      { x: 4, y: 5 },
    ];
    zen.occupancy.fill(0);
    for (const c of zen.snake) zen.occupancy[c.y * zen.cols + c.x] = 1;
    zen.dir = 'down';
    zen.food = { x: 0, y: 0 };

    stepTick(zen);
    expect(zen.status).toBe('PLAYING');
  });

  it('handles keys & chests in llaves mode and countdown in contrarreloj', () => {
    const llaves = createGameState({ gameMode: 'llaves', seed: 6 });
    startGame(llaves);
    const h = llaves.snake[0]!;
    llaves.keyCell = { x: h.x + 1, y: h.y };
    llaves.chestCell = { x: h.x + 2, y: h.y };
    llaves.food = { x: 0, y: 0 };

    const e1 = stepTick(llaves);
    expect(e1).toContainEqual({ type: 'key_collect' });
    expect(llaves.hasKey).toBe(true);

    const e2 = stepTick(llaves);
    expect(e2).toContainEqual({ type: 'chest_open', score: 5 });

    const chrono = createGameState({ gameMode: 'contrarreloj', seed: 7 });
    startGame(chrono);
    chrono.timeRemainingMs = chrono.tickMs;
    const e3 = stepTick(chrono);
    expect(chrono.status).toBe('GAME_OVER');
    expect(e3).toContainEqual({ type: 'game_over', score: 0, reason: 'time' });
  });
});
