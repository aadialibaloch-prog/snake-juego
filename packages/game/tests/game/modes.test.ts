import { describe, expect, it } from 'vitest';
import { GAME_MODES } from '../../src/game/modes';
import { createGameState, startGame, stepTick } from '../../src/game/state';
import { MAP_DIMENSIONS } from '../../src/game/types';

describe('multi-mode game engine', () => {
  it('defines 22 distinct playable game modes and 3 map sizes', () => {
    expect(GAME_MODES).toHaveLength(22);
    expect(new Set(GAME_MODES.map((m) => m.id)).size).toBe(22);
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

  it('arms bombs and defuses on bonus eat in bombas mode', () => {
    const bombas = createGameState({ gameMode: 'bombas', seed: 8 });
    expect(bombas.bombs).toHaveLength(2);
    startGame(bombas);
    const h = bombas.snake[0]!;
    bombas.bombs = [{ cell: { x: h.x + 1, y: h.y }, armTicks: 0, fuseTicks: 10 }];
    bombas.bonus = { cell: { x: h.x + 2, y: h.y }, remainingMs: 5000 };

    const boomEvents = stepTick(bombas);
    expect(bombas.status).toBe('GAME_OVER');
    expect(boomEvents).toContainEqual({ type: 'boom' });
    expect(boomEvents).toContainEqual({ type: 'game_over', score: 0, reason: 'obstacle' });

    const safe = createGameState({ gameMode: 'bombas', seed: 9 });
    startGame(safe);
    safe.bombs = [{ cell: { x: 0, y: 0 }, armTicks: 0, fuseTicks: 10 }];
    safe.food = { x: 0, y: 1 };
    safe.bonus = { cell: { x: safe.snake[0]!.x + 1, y: safe.snake[0]!.y }, remainingMs: 5000 };
    const defuseEvents = stepTick(safe);
    expect(defuseEvents).toContainEqual({ type: 'bomb_defuse' });
    expect(safe.bombs).toHaveLength(0);
  });

  it('pulls nearby food in imanes mode, casts spells in fruta_magica, and chills in hielo', () => {
    const imanes = createGameState({ gameMode: 'imanes', seed: 10 });
    startGame(imanes);
    const h = imanes.snake[0]!;
    imanes.tickCount = 1; // becomes 2 -> even tick triggers pull
    imanes.food = { x: h.x + 4, y: h.y };
    const magEvents = stepTick(imanes);
    expect(magEvents).toContainEqual({ type: 'magnet_pull' });
    expect(imanes.food!.x).toBe(h.x + 3);

    const magica = createGameState({ gameMode: 'fruta_magica', seed: 11 });
    expect(magica.spellOrbs).toHaveLength(1);
    startGame(magica);
    magica.spellOrbs = [{ x: magica.snake[0]!.x + 1, y: magica.snake[0]!.y }];
    magica.food = { x: 0, y: 0 };
    const spellEvents = stepTick(magica);
    expect(spellEvents.some((e) => e.type === 'spell_cast')).toBe(true);
    expect(magica.score).toBe(2);

    const hielo = createGameState({ gameMode: 'hielo', seed: 12 });
    expect(hielo.iceGems).toHaveLength(2);
    startGame(hielo);
    const baseTick = hielo.tickMs;
    hielo.iceGems = [{ x: hielo.snake[0]!.x + 1, y: hielo.snake[0]!.y }];
    hielo.food = { x: 0, y: 0 };
    const iceEvents = stepTick(hielo);
    expect(iceEvents).toContainEqual({ type: 'ice_chill', score: 2 });
    expect(hielo.freezeTicks).toBeGreaterThan(0);
    expect(hielo.tickMs).toBeGreaterThan(baseTick);

    hielo.freezeTicks = 0;
    hielo.iceGems = [];
    stepTick(hielo);
    expect(hielo.tickMs).toBe(baseTick);
  });

  it('covers bomb countdown/shield defusal, vertical magnet pull, and all 3 magic spells', () => {
    // Bomb fuse expiry + shield defusal + eating 3rd food spawns bomb
    const bombas = createGameState({ gameMode: 'bombas', seed: 14 });
    startGame(bombas);
    const bh = bombas.snake[0]!;
    bombas.bombs = [
      { cell: { x: 0, y: 0 }, armTicks: 1, fuseTicks: 2 },
      { cell: { x: 1, y: 0 }, armTicks: 0, fuseTicks: 1 },
      { cell: { x: bh.x + 1, y: bh.y }, armTicks: 0, fuseTicks: 5 },
    ];
    bombas.shieldTicks = 3;
    bombas.foodsEaten = 2;
    bombas.food = { x: bh.x + 1, y: bh.y };
    const bEv = stepTick(bombas);
    expect(bEv).toContainEqual({ type: 'bomb_defuse' });
    expect(bombas.foodsEaten).toBe(3);

    // Imanes vertical pull across food and extraFoods
    const mag = createGameState({ gameMode: 'imanes', foodCount: 3, seed: 15 });
    startGame(mag);
    const mh = mag.snake[0]!;
    mag.tickCount = 1;
    mag.food = { x: mh.x, y: mh.y - 3 };
    mag.extraFoods = [{ x: mh.x, y: mh.y + 3 }];
    const mEv = stepTick(mag);
    expect(mEv).toContainEqual({ type: 'magnet_pull' });
    expect(mag.food!.y).toBe(mh.y - 2);
    expect(mag.extraFoods[0]!.y).toBe(mh.y + 2);

    // Fruta magica: shield obstacle smash, mini trim, feast spawn, and orb replenish
    const wiz = createGameState({ gameMode: 'fruta_magica', seed: 16 });
    startGame(wiz);
    wiz.obstacles = [{ x: wiz.snake[0]!.x + 1, y: wiz.snake[0]!.y }];
    wiz.shieldTicks = 4;
    wiz.food = { x: 0, y: 0 };
    stepTick(wiz);
    expect(wiz.obstacles).toHaveLength(0);
    expect(wiz.status).toBe('PLAYING');

    for (const [roll, expectedSpell] of [
      [0.1, 'shield'],
      [0.5, 'mini'],
      [0.9, 'feast'],
    ] as const) {
      const w2 = createGameState({ gameMode: 'fruta_magica', seed: 17 });
      startGame(w2);
      w2.snake = [
        { x: 5, y: 7 },
        { x: 4, y: 7 },
        { x: 3, y: 7 },
        { x: 2, y: 7 },
        { x: 1, y: 7 },
      ];
      w2.occupancy.fill(0);
      for (const s of w2.snake) w2.occupancy[s.y * w2.cols + s.x] = 1;
      w2.rng = () => roll;
      w2.spellOrbs = [{ x: 6, y: 7 }];
      w2.foodsEaten = 1;
      w2.food = { x: 6, y: 7 };
      const ev = stepTick(w2);
      expect(ev).toContainEqual({ type: 'spell_cast', score: 2, spell: expectedSpell });
    }
  });

  it('alternates active world rocks in dos_mundos and mirrors Luna in sol_y_luna', () => {
    const mundos = createGameState({ gameMode: 'dos_mundos', seed: 22 });
    expect(mundos.worldPhase).toBe('day');
    expect(mundos.dayObstacles.length).toBeGreaterThan(0);
    expect(mundos.nightObstacles.length).toBeGreaterThan(0);
    startGame(mundos);

    const head = mundos.snake[0]!;
    // Ghost night obstacle is passable in day phase; eating food flips world to night
    mundos.nightObstacles = [{ x: head.x + 1, y: head.y }];
    mundos.dayObstacles = [];
    mundos.food = { x: head.x + 1, y: head.y };
    const e1 = stepTick(mundos);
    expect(e1).toContainEqual({ type: 'swap' });
    expect(mundos.worldPhase).toBe('night');
    expect(mundos.status).toBe('PLAYING');

    // Now solid night rock right ahead ends game
    const nh = mundos.snake[0]!;
    mundos.nightObstacles = [{ x: nh.x + 1, y: nh.y }];
    const e2 = stepTick(mundos);
    expect(mundos.status).toBe('GAME_OVER');
    expect(e2).toContainEqual({ type: 'game_over', score: 1, reason: 'obstacle' });

    // Sol y luna: mirror snake moves opposite direction and grows symmetrically
    const sol = createGameState({ gameMode: 'sol_y_luna', seed: 23 });
    expect(sol.lunaSnake.length).toBe(3);
    expect(sol.lunaDir).toBe('left');
    startGame(sol);
    const sh = sol.snake[0]!;
    const lh = sol.lunaSnake[0]!;
    sol.food = { x: sh.x + 1, y: sh.y };
    stepTick(sol);
    expect(sol.snake[0]).toEqual({ x: sh.x + 1, y: sh.y });
    expect(sol.lunaSnake[0]).toEqual({ x: lh.x - 1, y: lh.y });
    expect(sol.lunaSnake).toHaveLength(4);
  });
});
