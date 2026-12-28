import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type ModeSpec } from '@snake-juego/shared/modes';
import { describe, expect, it } from 'vitest';
import { resolveCell, stepCell } from '../../src/game/rules';
import { createGameState, startGame, stepTick } from '../../src/game/state';

const dir = dirname(fileURLToPath(import.meta.url));
const MODES = JSON.parse(
  readFileSync(resolve(dir, '../../../shared/src/modes.json'), 'utf8'),
) as readonly ModeSpec[];
const bySlug = (slug: string): ModeSpec => MODES.find((m) => m.slug === slug)!;

describe('headless engine replay verification against modes.json claims', () => {
  it('verifies Clásico claims: 15×15 grid, initial length 3, walls kill, 7th apple spawns 5-pt bonus', () => {
    const spec = bySlug('clasico');
    const state = createGameState({ gameMode: 'clasico', seed: 101 });
    expect(state.cols).toBe(spec.params['cols']);
    expect(state.rows).toBe(spec.params['rows']);
    expect(state.snake).toHaveLength(Number(spec.params['initialLength']));

    startGame(state);
    for (let i = 0; i < Number(spec.params['bonusEveryFoods']) - 1; i++) {
      state.food = { x: state.snake[0]!.x + 1, y: state.snake[0]!.y };
      stepTick(state);
    }
    state.food = { x: state.snake[0]!.x + 1, y: state.snake[0]!.y };
    const ev7 = stepTick(state);
    expect(ev7.some((e) => e.type === 'bonus_spawn')).toBe(true);
    expect(state.bonus).not.toBeNull();

    state.food = { x: 0, y: 0 };
    for (let i = 0; i < 20 && state.status === 'PLAYING'; i++) {
      stepTick(state);
    }
    expect(state.status).toBe('GAME_OVER');
  });

  it('verifies Sin paredes claims: outer edges wrap and self-collision ends game', () => {
    const spec = bySlug('sin-paredes');
    expect(spec.params['wrapWalls']).toBe(true);
    const state = createGameState({ gameMode: 'sin_paredes', seed: 102 });
    startGame(state);
    state.food = { x: 0, y: 0 };
    for (let i = 0; i < 16; i++) {
      stepTick(state);
    }
    expect(state.status).toBe('PLAYING');

    state.snake = [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 6 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
      { x: 4, y: 5 },
    ];
    state.occupancy.fill(0);
    for (const c of state.snake) state.occupancy[c.y * state.cols + c.x] = 1;
    state.dir = 'down';
    const events = stepTick(state);
    expect(state.status).toBe('GAME_OVER');
    expect(events).toContainEqual({ type: 'game_over', score: 0, reason: 'self' });
  });

  it('verifies Fantasma claims: self-pass and edge-wrap both keep game active', () => {
    const spec = bySlug('fantasma');
    expect(spec.params['allowSelfPass']).toBe(true);
    expect(spec.params['wrapWalls']).toBe(true);
    const state = createGameState({ gameMode: 'fantasma', seed: 103 });
    startGame(state);
    state.snake = [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 6 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
      { x: 4, y: 5 },
    ];
    state.occupancy.fill(0);
    for (const c of state.snake) state.occupancy[c.y * state.cols + c.x] = 1;
    state.dir = 'down';
    state.food = { x: 0, y: 0 };
    stepTick(state);
    expect(state.status).toBe('PLAYING');
  });

  it('verifies Contrarreloj & Bombas numeric params match modes.json', () => {
    const chronoSpec = bySlug('contrarreloj');
    const chrono = createGameState({ gameMode: 'contrarreloj', seed: 104 });
    expect(chrono.timeRemainingMs).toBe(Number(chronoSpec.params['startSeconds']) * 1000);
    startGame(chrono);
    const before = chrono.timeRemainingMs!;
    chrono.food = { x: chrono.snake[0]!.x + 1, y: chrono.snake[0]!.y };
    stepTick(chrono);
    expect(chrono.timeRemainingMs).toBe(
      before - chrono.tickMs + Number(chronoSpec.params['bonusSecondsPerFood']) * 1000,
    );

    const bombSpec = bySlug('bombas');
    const bombas = createGameState({ gameMode: 'bombas', seed: 105 });
    expect(bombas.bombs).toHaveLength(Number(bombSpec.params['initialBombs']));
    expect(bombas.bombs[0]?.armTicks).toBe(Number(bombSpec.params['armTicks']));
    expect(bombas.bombs[0]?.fuseTicks).toBe(Number(bombSpec.params['fuseTicks']));
  });

  it('verifies Portales claims: 2 linked portals teleport preserving direction with wrap edges', () => {
    const spec = bySlug('portales');
    expect(spec.params['portalPairs']).toBe(1);
    expect(spec.params['preserveDirection']).toBe(true);
    expect(spec.params['wrapWalls']).toBe(true);

    const state = createGameState({ gameMode: 'portales', seed: 106 });
    expect(state.portals).not.toBeNull();
    const { a, b } = state.portals!;
    expect(a.x === b.x && a.y === b.y).toBe(false);

    startGame(state);
    state.dir = 'right';
    const entry = resolveCell({ x: a.x - 1, y: a.y }, state.cols, state.rows, state.mode)!;
    state.snake = [
      entry,
      resolveCell({ x: entry.x - 1, y: entry.y }, state.cols, state.rows, state.mode)!,
      resolveCell({ x: entry.x - 2, y: entry.y }, state.cols, state.rows, state.mode)!,
    ];
    state.occupancy.fill(0);
    for (const c of state.snake) state.occupancy[c.y * state.cols + c.x] = 1;
    state.food = { x: 0, y: 0 };

    const expectedExit = resolveCell(stepCell(b, 'right'), state.cols, state.rows, state.mode)!;
    const events = stepTick(state);
    expect(events.some((e) => e.type === 'portal')).toBe(true);
    expect(state.snake[0]).toEqual(expectedExit);
    expect(state.dir).toBe('right');
    expect(state.status).toBe('PLAYING');
  });
});
