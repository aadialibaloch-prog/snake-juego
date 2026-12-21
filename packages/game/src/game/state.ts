import {
  commitLunaStep,
  evaluateLunaStep,
  getActiveDimensionRocks,
  initDualModeState,
  peekLunaNextCell,
  toggleDimensionWorld,
} from './dual-modes';
import { cellIndex, cellsEqual, spawnFreeCell } from './food';
import { consumeDirection, enqueueDirection, isOpposite } from './input-queue';
import { getModeMeta } from './modes';
import { mulberry32 } from './rng';
import { computeTickMs, resolveCell, stepCell } from './rules';
import {
  BONUS_DURATION_MS,
  BONUS_EVERY_FOODS,
  BONUS_POINTS,
  type Cell,
  type Direction,
  FOOD_POINTS,
  type FoodCount,
  type GameEvent,
  type GameModeId,
  type GameOptions,
  type GameState,
  GRID_SIZE,
} from './types';

const DEFAULT_SEED = 0x534e414b;

function buildInitialSnake(cols: number, rows: number): Cell[] {
  const y = Math.floor(rows / 2);
  const headX = Math.max(2, Math.floor(cols / 4) + 1);
  return [
    { x: headX, y },
    { x: headX - 1, y },
    { x: headX - 2, y },
  ];
}

function buildOccupancy(cols: number, rows: number, snake: readonly Cell[]): Uint8Array {
  const occupancy = new Uint8Array(cols * rows);
  for (const segment of snake) {
    occupancy[cellIndex(segment, cols)] = 1;
  }
  return occupancy;
}

function directionFromSegment(from: Cell, to: Cell): Direction {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

function spawnExtraBlocked(state: GameState): Uint8Array {
  const blocked = new Uint8Array(state.occupancy);
  const mark = (c: Cell | null) => {
    if (c && c.x >= 0 && c.x < state.cols && c.y >= 0 && c.y < state.rows) {
      blocked[cellIndex(c, state.cols)] = 1;
    }
  };
  mark(state.food);
  for (const f of state.extraFoods) mark(f);
  mark(state.bonus?.cell ?? null);
  mark(state.poisonFood);
  mark(state.portals?.a ?? null);
  mark(state.portals?.b ?? null);
  for (const o of state.obstacles) mark(o);
  for (const c of state.crates) mark(c);
  for (const p of state.pads) mark(p);
  mark(state.keyCell);
  mark(state.chestCell);
  for (const b of state.bombs) mark(b.cell);
  for (const s of state.spellOrbs) mark(s);
  for (const g of state.iceGems) mark(g);
  for (const d of state.dayObstacles) mark(d);
  for (const n of state.nightObstacles) mark(n);
  for (const ls of state.lunaSnake) mark(ls);
  return blocked;
}

function spawnBombNearSafe(state: GameState): void {
  const head = state.snake[0];
  for (let i = 0; i < 4; i++) {
    const cell = spawnFreeCell(state.cols, state.rows, spawnExtraBlocked(state), null, state.rng);
    if (!cell) return;
    if (!head || Math.abs(cell.x - head.x) + Math.abs(cell.y - head.y) >= 3 || i === 3) {
      state.bombs.push({ cell, armTicks: 4, fuseTicks: 24 });
      return;
    }
  }
}

function slideTowardsHead(cell: Cell, head: Cell, state: GameState): Cell | null {
  const dx = head.x - cell.x;
  const dy = head.y - cell.y;
  const stepX = dx === 0 ? 0 : dx > 0 ? 1 : -1;
  const stepY = dy === 0 ? 0 : dy > 0 ? 1 : -1;
  const candidates: Cell[] =
    Math.abs(dx) >= Math.abs(dy)
      ? [
          { x: cell.x + stepX, y: cell.y },
          { x: cell.x, y: cell.y + stepY },
        ]
      : [
          { x: cell.x, y: cell.y + stepY },
          { x: cell.x + stepX, y: cell.y },
        ];
  for (const raw of candidates) {
    const resolved = resolveCell(raw, state.cols, state.rows, state.mode);
    if (
      resolved &&
      !cellsEqual(resolved, cell) &&
      state.occupancy[cellIndex(resolved, state.cols)] === 0 &&
      !state.obstacles.some((o) => cellsEqual(o, resolved))
    ) {
      return resolved;
    }
  }
  return null;
}

function spawnModeEntities(state: GameState): void {
  const gm = state.gameMode;
  const targetFoods: FoodCount = gm === 'banquete' && state.foodCount === 1 ? 3 : state.foodCount;

  // Extra foods for multi-food / banquete
  state.extraFoods = [];
  for (let i = 1; i < targetFoods; i++) {
    const blocked = spawnExtraBlocked(state);
    const f = spawnFreeCell(state.cols, state.rows, blocked, null, state.rng);
    if (f) state.extraFoods.push(f);
  }

  if (gm === 'portales' || gm === 'caos') {
    const a = spawnFreeCell(state.cols, state.rows, spawnExtraBlocked(state), null, state.rng);
    if (a) {
      const blocked = spawnExtraBlocked(state);
      blocked[cellIndex(a, state.cols)] = 1;
      const b = spawnFreeCell(state.cols, state.rows, blocked, null, state.rng);
      if (b) state.portals = { a, b };
    }
  }

  if (gm === 'fruta_maldita') {
    state.poisonFood = spawnFreeCell(
      state.cols,
      state.rows,
      spawnExtraBlocked(state),
      null,
      state.rng,
    );
  }

  if (gm === 'almacen') {
    const pad = spawnFreeCell(state.cols, state.rows, spawnExtraBlocked(state), null, state.rng);
    if (pad) state.pads.push(pad);
    const crate = spawnFreeCell(state.cols, state.rows, spawnExtraBlocked(state), null, state.rng);
    if (
      crate &&
      crate.x > 0 &&
      crate.x < state.cols - 1 &&
      crate.y > 0 &&
      crate.y < state.rows - 1
    ) {
      state.crates.push(crate);
    } else {
      state.crates.push({ x: Math.floor(state.cols / 2), y: Math.floor(state.rows / 2) });
    }
  }

  if (gm === 'bombas') {
    for (let i = 0; i < 2; i++) spawnBombNearSafe(state);
  }

  if (gm === 'fruta_magica') {
    const orb = spawnFreeCell(state.cols, state.rows, spawnExtraBlocked(state), null, state.rng);
    if (orb) state.spellOrbs.push(orb);
  }

  if (gm === 'hielo') {
    for (let i = 0; i < 2; i++) {
      const gem = spawnFreeCell(state.cols, state.rows, spawnExtraBlocked(state), null, state.rng);
      if (gem) state.iceGems.push(gem);
    }
  }

  if (gm === 'llaves') {
    state.keyCell = spawnFreeCell(
      state.cols,
      state.rows,
      spawnExtraBlocked(state),
      null,
      state.rng,
    );
    state.chestCell = spawnFreeCell(
      state.cols,
      state.rows,
      spawnExtraBlocked(state),
      null,
      state.rng,
    );
  }

  initDualModeState(state, () => spawnExtraBlocked(state));
}

export function createGameState(options: GameOptions = {}): GameState {
  const cols = options.cols ?? GRID_SIZE;
  const rows = options.rows ?? GRID_SIZE;
  const gameMode: GameModeId =
    options.gameMode ?? (options.mode === 'wrap' ? 'sin_paredes' : 'clasico');
  const mode = options.mode ?? getModeMeta(gameMode).wallMode;
  const foodCount: FoodCount = options.foodCount ?? 1;
  const difficulty = options.difficulty ?? 'normal';
  const seed = options.seed ?? DEFAULT_SEED;
  const rng = mulberry32(seed);

  const snake = buildInitialSnake(cols, rows);
  const occupancy = buildOccupancy(cols, rows, snake);
  const food = spawnFreeCell(cols, rows, occupancy, null, rng);

  const state: GameState = {
    cols,
    rows,
    mode,
    gameMode,
    foodCount,
    difficulty,
    snake,
    occupancy,
    dir: 'right',
    queue: [],
    food,
    extraFoods: [],
    bonus: null,
    obstacles: [],
    poisonFood: null,
    portals: null,
    crates: [],
    pads: [],
    keyCell: null,
    chestCell: null,
    hasKey: false,
    bombs: [],
    spellOrbs: [],
    iceGems: [],
    shieldTicks: 0,
    freezeTicks: 0,
    activeSpell: null,
    worldPhase: 'day',
    dayObstacles: [],
    nightObstacles: [],
    lunaSnake: [],
    lunaDir: 'left',
    timeRemainingMs: gameMode === 'contrarreloj' ? 60_000 : null,
    poisonedUntilTick: 0,
    tickCount: 0,
    score: 0,
    foodsEaten: 0,
    tickMs: computeTickMs(difficulty, 0),
    status: 'READY',
    activeSeed: seed,
    rng,
  };

  if (gameMode !== 'clasico' && gameMode !== 'sin_paredes') {
    spawnModeEntities(state);
  } else if (foodCount > 1) {
    spawnModeEntities(state);
  }

  return state;
}

export function startGame(state: GameState, initialDir?: Direction): GameEvent[] {
  if (state.status !== 'READY') {
    return [];
  }
  if (initialDir !== undefined && !isOpposite(initialDir, state.dir)) {
    state.dir = initialDir;
  }
  state.status = 'PLAYING';
  return [{ type: 'start' }];
}

export function pauseGame(state: GameState): GameEvent[] {
  if (state.status !== 'PLAYING') {
    return [];
  }
  state.status = 'PAUSED';
  return [{ type: 'pause' }];
}

export function resumeGame(state: GameState): GameEvent[] {
  if (state.status !== 'PAUSED') {
    return [];
  }
  state.status = 'PLAYING';
  return [{ type: 'resume' }];
}

export function restartGame(state: GameState, options: GameOptions = {}): GameEvent[] {
  const nextGameMode = options.gameMode ?? state.gameMode;
  const fresh = createGameState({
    cols: options.cols ?? state.cols,
    rows: options.rows ?? state.rows,
    mode: options.mode ?? state.mode,
    gameMode: nextGameMode,
    foodCount: options.foodCount ?? state.foodCount,
    difficulty: options.difficulty ?? state.difficulty,
    seed: options.seed ?? DEFAULT_SEED,
  });

  state.mode = fresh.mode;
  state.gameMode = fresh.gameMode;
  state.foodCount = fresh.foodCount;
  state.difficulty = fresh.difficulty;
  state.snake = fresh.snake;
  state.occupancy = fresh.occupancy;
  state.dir = fresh.dir;
  state.queue = [];
  state.food = fresh.food;
  state.extraFoods = fresh.extraFoods;
  state.bonus = null;
  state.obstacles = fresh.obstacles;
  state.poisonFood = fresh.poisonFood;
  state.portals = fresh.portals;
  state.crates = fresh.crates;
  state.pads = fresh.pads;
  state.keyCell = fresh.keyCell;
  state.chestCell = fresh.chestCell;
  state.hasKey = false;
  state.bombs = fresh.bombs;
  state.spellOrbs = fresh.spellOrbs;
  state.iceGems = fresh.iceGems;
  state.shieldTicks = 0;
  state.freezeTicks = 0;
  state.activeSpell = null;
  state.worldPhase = fresh.worldPhase;
  state.dayObstacles = fresh.dayObstacles;
  state.nightObstacles = fresh.nightObstacles;
  state.lunaSnake = fresh.lunaSnake;
  state.lunaDir = fresh.lunaDir;
  state.timeRemainingMs = fresh.timeRemainingMs;
  state.poisonedUntilTick = 0;
  state.tickCount = 0;
  state.score = 0;
  state.foodsEaten = 0;
  state.tickMs = fresh.tickMs;
  state.activeSeed = fresh.activeSeed;
  state.rng = fresh.rng;
  state.status = 'PLAYING';

  return [{ type: 'start' }];
}

export function queueInput(state: GameState, dir: Direction): boolean {
  if (state.status !== 'PLAYING') {
    return false;
  }
  return enqueueDirection(state.queue, state.dir, dir);
}

export function stepTick(state: GameState): GameEvent[] {
  if (state.status !== 'PLAYING') {
    return [];
  }

  const events: GameEvent[] = [];
  state.tickCount += 1;

  if (state.timeRemainingMs !== null) {
    state.timeRemainingMs -= state.tickMs;
    if (state.timeRemainingMs <= 0) {
      state.timeRemainingMs = 0;
      state.status = 'GAME_OVER';
      events.push({ type: 'game_over', score: state.score, reason: 'time' });
      return events;
    }
  }

  state.dir = consumeDirection(state.queue, state.dir);

  const rawHead = stepCell(state.snake[0]!, state.dir);
  let nextHead = resolveCell(rawHead, state.cols, state.rows, state.mode);
  if (nextHead === null) {
    state.status = 'GAME_OVER';
    events.push({ type: 'game_over', score: state.score, reason: 'wall' });
    return events;
  }

  // Obstacle collision (ladrillos / estatuas / caos / shield break in fruta_magica)
  const obsIdx = state.obstacles.findIndex((o) => cellsEqual(o, nextHead!));
  if (obsIdx !== -1) {
    if (state.gameMode === 'zen') {
      return events;
    }
    if (state.shieldTicks > 0) {
      state.obstacles.splice(obsIdx, 1);
      state.shieldTicks = 0;
    } else {
      state.status = 'GAME_OVER';
      events.push({ type: 'game_over', score: state.score, reason: 'obstacle' });
      return events;
    }
  }

  // Active dimension rock collision (dos_mundos)
  if (getActiveDimensionRocks(state).some((o) => cellsEqual(o, nextHead!))) {
    state.status = 'GAME_OVER';
    events.push({ type: 'game_over', score: state.score, reason: 'obstacle' });
    return events;
  }

  // Armed bombs collision (bombas)
  const hitBombIdx = state.bombs.findIndex(
    (b) => b.armTicks === 0 && cellsEqual(b.cell, nextHead!),
  );
  if (hitBombIdx !== -1) {
    if (state.shieldTicks > 0) {
      state.bombs.splice(hitBombIdx, 1);
      state.shieldTicks = 0;
      events.push({ type: 'bomb_defuse' });
    } else {
      state.status = 'GAME_OVER';
      events.push({ type: 'boom' });
      events.push({ type: 'game_over', score: state.score, reason: 'obstacle' });
      return events;
    }
  }

  // Sokoban crate push (almacen)
  const crateIdx = state.crates.findIndex((c) => cellsEqual(c, nextHead!));
  if (crateIdx !== -1) {
    const pushed = resolveCell(stepCell(nextHead, state.dir), state.cols, state.rows, state.mode);
    const blockedByWall = pushed === null;
    const blockedByBody = pushed !== null && state.occupancy[cellIndex(pushed, state.cols)] === 1;
    const blockedByCrate = pushed !== null && state.crates.some((c) => cellsEqual(c, pushed));
    if (blockedByWall || blockedByBody || blockedByCrate) {
      state.status = 'GAME_OVER';
      events.push({ type: 'game_over', score: state.score, reason: 'obstacle' });
      return events;
    }
    state.crates[crateIdx] = pushed!;
    const padIdx = state.pads.findIndex((p) => cellsEqual(p, pushed!));
    if (padIdx !== -1) {
      state.score += 3;
      events.push({ type: 'crate_goal', score: state.score });
      const nextPad = spawnFreeCell(
        state.cols,
        state.rows,
        spawnExtraBlocked(state),
        null,
        state.rng,
      );
      if (nextPad) state.pads[padIdx] = nextPad;
    }
  }

  // Portal teleportation (portales / caos)
  if (state.portals) {
    if (cellsEqual(nextHead, state.portals.a)) {
      const dest = resolveCell(
        stepCell(state.portals.b, state.dir),
        state.cols,
        state.rows,
        state.mode,
      );
      if (dest) {
        nextHead = dest;
        events.push({ type: 'portal', to: dest });
      }
    } else if (cellsEqual(nextHead, state.portals.b)) {
      const dest = resolveCell(
        stepCell(state.portals.a, state.dir),
        state.cols,
        state.rows,
        state.mode,
      );
      if (dest) {
        nextHead = dest;
        events.push({ type: 'portal', to: dest });
      }
    }
  }

  const lunaPeek = peekLunaNextCell(state);
  const solAtePrimary = state.food !== null && cellsEqual(nextHead, state.food);
  const lunaAtePrimary =
    lunaPeek !== null && state.food !== null && cellsEqual(lunaPeek, state.food);
  const atePrimary = solAtePrimary || lunaAtePrimary;
  const extraFoodIdx = state.extraFoods.findIndex((f) => cellsEqual(f, nextHead!));
  const ateFood = atePrimary || extraFoodIdx !== -1;

  const tail = state.snake[state.snake.length - 1]!;
  const nextHeadIdx = cellIndex(nextHead, state.cols);
  const hittingTailWhileMoving = !ateFood && cellsEqual(nextHead, tail);
  const ignoreSelf = state.gameMode === 'fantasma' || state.gameMode === 'zen';

  if (!ignoreSelf && state.occupancy[nextHeadIdx] === 1 && !hittingTailWhileMoving) {
    state.status = 'GAME_OVER';
    events.push({ type: 'game_over', score: state.score, reason: 'self' });
    return events;
  }

  const lunaStep = evaluateLunaStep(state, state.snake[0]!, nextHead, ateFood);
  if (lunaStep.outcome !== 'ok') {
    state.status = 'GAME_OVER';
    events.push({
      type: 'game_over',
      score: state.score,
      reason: lunaStep.outcome === 'wall' ? 'wall' : 'obstacle',
    });
    return events;
  }

  if (!ateFood) {
    const removedTail = state.snake.pop()!;
    state.occupancy[cellIndex(removedTail, state.cols)] = 0;
  }

  state.snake.unshift(nextHead);
  state.occupancy[nextHeadIdx] = 1;
  commitLunaStep(state, lunaStep, ateFood);

  // Keys & Chests (llaves)
  if (state.keyCell && cellsEqual(nextHead, state.keyCell)) {
    state.hasKey = true;
    state.keyCell = null;
    events.push({ type: 'key_collect' });
  }
  if (state.hasKey && state.chestCell && cellsEqual(nextHead, state.chestCell)) {
    state.hasKey = false;
    state.score += 5;
    events.push({ type: 'chest_open', score: state.score });
    state.keyCell = spawnFreeCell(
      state.cols,
      state.rows,
      spawnExtraBlocked(state),
      null,
      state.rng,
    );
    state.chestCell = spawnFreeCell(
      state.cols,
      state.rows,
      spawnExtraBlocked(state),
      null,
      state.rng,
    );
  }

  // Poison fruit (fruta_maldita)
  if (state.poisonFood && cellsEqual(nextHead, state.poisonFood)) {
    state.score = Math.max(0, state.score - 2);
    state.poisonedUntilTick = state.tickCount + 12;
    events.push({ type: 'poison', score: state.score });
    state.poisonFood = spawnFreeCell(
      state.cols,
      state.rows,
      spawnExtraBlocked(state),
      null,
      state.rng,
    );
  }

  // Bonus fruit
  if (state.bonus !== null) {
    if (cellsEqual(nextHead, state.bonus.cell)) {
      state.score += BONUS_POINTS;
      state.bonus = null;
      events.push({ type: 'bonus_eat', score: state.score });
      if (state.bombs.length > 0) {
        state.bombs = [];
        events.push({ type: 'bomb_defuse' });
      }
    } else {
      state.bonus.remainingMs -= state.tickMs;
      if (state.bonus.remainingMs <= 0) {
        state.bonus = null;
        events.push({ type: 'bonus_expire' });
      }
    }
  }

  // Spell Orbs (fruta_magica)
  const orbIdx = state.spellOrbs.findIndex((o) => cellsEqual(o, nextHead!));
  if (orbIdx !== -1) {
    state.spellOrbs.splice(orbIdx, 1);
    state.score += 2;
    const roll = state.rng();
    const spell = roll < 0.34 ? 'shield' : roll < 0.68 ? 'mini' : 'feast';
    state.activeSpell = spell;
    if (spell === 'shield') {
      state.shieldTicks = 25;
    } else if (spell === 'mini') {
      for (let i = 0; i < 2 && state.snake.length > 3; i++) {
        const trimmed = state.snake.pop()!;
        state.occupancy[cellIndex(trimmed, state.cols)] = 0;
      }
    } else {
      for (let i = 0; i < 2; i++) {
        const bonusApple = spawnFreeCell(
          state.cols,
          state.rows,
          spawnExtraBlocked(state),
          null,
          state.rng,
        );
        if (bonusApple) state.extraFoods.push(bonusApple);
      }
    }
    events.push({ type: 'spell_cast', score: state.score, spell });
  }

  // Ice Gems (hielo)
  const gemIdx = state.iceGems.findIndex((g) => cellsEqual(g, nextHead!));
  if (gemIdx !== -1) {
    state.iceGems.splice(gemIdx, 1);
    state.score += 2;
    state.freezeTicks = 24;
    const nextGem = spawnFreeCell(
      state.cols,
      state.rows,
      spawnExtraBlocked(state),
      null,
      state.rng,
    );
    if (nextGem) state.iceGems.push(nextGem);
    events.push({ type: 'ice_chill', score: state.score });
  }

  if (ateFood) {
    state.score += FOOD_POINTS;
    state.foodsEaten += 1;
    state.tickMs = computeTickMs(state.difficulty, state.foodsEaten);
    if (state.timeRemainingMs !== null) {
      state.timeRemainingMs += 3000;
    }
    events.push({ type: 'eat', score: state.score, foodsEaten: state.foodsEaten });

    if (state.snake.length === state.cols * state.rows) {
      state.food = null;
      state.extraFoods = [];
      state.bonus = null;
      state.status = 'WON';
      events.push({ type: 'won', score: state.score });
      return events;
    }

    if (atePrimary) {
      state.food = spawnFreeCell(
        state.cols,
        state.rows,
        spawnExtraBlocked(state),
        state.bonus?.cell ?? null,
        state.rng,
      );
    } else if (extraFoodIdx !== -1) {
      const nextExtra = spawnFreeCell(
        state.cols,
        state.rows,
        spawnExtraBlocked(state),
        state.bonus?.cell ?? null,
        state.rng,
      );
      if (nextExtra) {
        state.extraFoods[extraFoodIdx] = nextExtra;
      } else {
        state.extraFoods.splice(extraFoodIdx, 1);
      }
    }

    // Ladrillos / Estatuas / Caos obstacle spawn
    if (
      state.gameMode === 'ladrillos' ||
      state.gameMode === 'estatuas' ||
      (state.gameMode === 'caos' && state.foodsEaten % 2 === 0)
    ) {
      const obs = spawnFreeCell(state.cols, state.rows, spawnExtraBlocked(state), null, state.rng);
      if (obs) {
        state.obstacles.push(obs);
      }
    }

    // Dos mundos world phase flip
    toggleDimensionWorld(state, events);

    // Dos bocas head-tail swap
    if (state.gameMode === 'dos_bocas' && state.snake.length >= 2) {
      state.snake.reverse();
      state.dir = directionFromSegment(state.snake[1]!, state.snake[0]!);
      state.queue = [];
      events.push({ type: 'swap' });
    }

    // Bombs spawn on eat in bombas
    if (state.gameMode === 'bombas' && state.foodsEaten % 3 === 0 && state.bombs.length < 6) {
      spawnBombNearSafe(state);
    }

    // Spell orb replenish in fruta_magica
    if (
      state.gameMode === 'fruta_magica' &&
      state.foodsEaten % 2 === 0 &&
      state.spellOrbs.length < 2
    ) {
      const orb = spawnFreeCell(state.cols, state.rows, spawnExtraBlocked(state), null, state.rng);
      if (orb) state.spellOrbs.push(orb);
    }

    if (state.foodsEaten % BONUS_EVERY_FOODS === 0 && state.bonus === null) {
      const bonusCell = spawnFreeCell(
        state.cols,
        state.rows,
        spawnExtraBlocked(state),
        state.food,
        state.rng,
      );
      if (bonusCell !== null) {
        state.bonus = { cell: bonusCell, remainingMs: BONUS_DURATION_MS };
        events.push({ type: 'bonus_spawn', cell: bonusCell });
      }
    }
  }

  // Mariposas / Caos: food gently flutters every 4 ticks
  if (
    (state.gameMode === 'mariposas' || state.gameMode === 'caos') &&
    state.food !== null &&
    state.tickCount % 4 === 0
  ) {
    const dirs: Direction[] = ['up', 'down', 'left', 'right'];
    const d = dirs[Math.floor(state.rng() * dirs.length)]!;
    const candidate = resolveCell(stepCell(state.food, d), state.cols, state.rows, state.mode);
    if (
      candidate &&
      state.occupancy[cellIndex(candidate, state.cols)] === 0 &&
      !state.obstacles.some((o) => cellsEqual(o, candidate))
    ) {
      state.food = candidate;
    }
  }

  if (state.shieldTicks > 0) state.shieldTicks -= 1;
  if (state.freezeTicks > 0) {
    state.freezeTicks -= 1;
    state.tickMs = Math.min(210, computeTickMs(state.difficulty, state.foodsEaten) + 40);
  } else if (state.gameMode === 'hielo') {
    state.tickMs = computeTickMs(state.difficulty, state.foodsEaten);
  }

  // Bomb countdown tick cycle
  if (state.bombs.length > 0) {
    let replaceCount = 0;
    for (let i = state.bombs.length - 1; i >= 0; i--) {
      const b = state.bombs[i]!;
      if (b.armTicks > 0) {
        b.armTicks -= 1;
      } else {
        b.fuseTicks -= 1;
        if (b.fuseTicks <= 0) {
          state.bombs.splice(i, 1);
          replaceCount += 1;
        }
      }
    }
    for (let i = 0; i < replaceCount; i++) spawnBombNearSafe(state);
  }

  // Magnet pull (imanes): nearby fruits glide 1 step toward Chispa every 2 ticks
  if (state.gameMode === 'imanes' && state.tickCount % 2 === 0) {
    let pulled = false;
    const head = state.snake[0]!;
    const tryPull = (f: Cell | null): Cell | null => {
      if (!f) return null;
      const dist = Math.abs(f.x - head.x) + Math.abs(f.y - head.y);
      return dist > 1 && dist <= 4 ? slideTowardsHead(f, head, state) : null;
    };
    const nextMain = tryPull(state.food);
    if (nextMain) {
      state.food = nextMain;
      pulled = true;
    }
    for (let i = 0; i < state.extraFoods.length; i++) {
      const nextExtra = tryPull(state.extraFoods[i]!);
      if (nextExtra && (!state.food || !cellsEqual(nextExtra, state.food))) {
        state.extraFoods[i] = nextExtra;
        pulled = true;
      }
    }
    if (pulled) events.push({ type: 'magnet_pull' });
  }

  return events;
}
