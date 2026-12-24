import { DEFAULT_COSMETICS, type SelectedCosmetics } from '../cosmetics/catalog';
import { type Cell, type Direction, type GameEvent, type GameState } from '../game/types';
import { type BoardReserve, createBoardSurface } from './canvas';
import {
  computeCollisionPoint,
  computeScreenShake,
  drawCollisionBurst,
  isCrashReason,
} from './concussion';
import { createParticlePool, createPerfMonitor, type EffectTier } from './effects';
import { drawApple, drawBonusFruit, drawModeEntities } from './food';
import { directionToAngle, drawSnake, type SnakeAnimState } from './snake';
import { resolvePalette } from './themes';

export interface RenderOptions {
  themeId: string;
  reducedMotion: boolean;
  cosmetics?: SelectedCosmetics;
}

export interface BoardRenderer {
  resize(
    viewportWidth: number,
    state: GameState,
    viewportHeight?: number,
    reserve?: BoardReserve,
  ): void;
  capturePrevPositions(state: GameState): void;
  setBestScore(best: number): void;
  handleEvents(events: readonly GameEvent[], state: GameState, nowMs: number): void;
  render(state: GameState, alpha: number, nowMs: number): void;
  setOptions(options: Partial<RenderOptions>): void;
  clearEffects(): void;
  isLowPower(): boolean;
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  initialOptions: RenderOptions = { themeId: 'laguna', reducedMotion: false },
): BoardRenderer {
  const surface = createBoardSurface(canvas);
  const particles = createParticlePool();
  const perf = createPerfMonitor(initialOptions.reducedMotion ? 0 : 2);

  const options: {
    themeId: string;
    reducedMotion: boolean;
    cosmetics: SelectedCosmetics;
  } = {
    themeId: initialOptions.themeId,
    reducedMotion: initialOptions.reducedMotion,
    cosmetics: initialOptions.cosmetics ?? { ...DEFAULT_COSMETICS },
  };
  let lastViewportWidth = 600;
  let lastViewportHeight = 900;
  let lastReserve: BoardReserve | undefined;
  let lastRenderMs = 0;
  let foodSpawnMs = 0;
  let lastDir: Direction = 'right';

  const anim: SnakeAnimState = {
    prevHead: null,
    prevTail: null,
    eatUntilMs: 0,
    bulgeStartMs: 0,
    lastMoveMs: 0,
    headAngle: 0,
    targetAngle: 0,
    angleFrom: 0,
    angleStartMs: 0,
    deathStartMs: 0,
    concussionActive: false,
    impactX: 0,
    impactY: 0,
    impactDirAngle: 0,
    boardWidthPx: 540,
    boardHeightPx: 540,
    reducedMotion: initialOptions.reducedMotion,
    bestScore: 0,
  };

  function resetConcussionState(): void {
    anim.deathStartMs = 0;
    anim.concussionActive = false;
    anim.impactX = 0;
    anim.impactY = 0;
    anim.impactDirAngle = 0;
    delete anim.deathReason;
    particles.clear();
  }

  function cloneCell(cell: Cell | undefined): Cell | null {
    return cell ? { x: cell.x, y: cell.y } : null;
  }

  let cachedPalette = resolvePalette(
    options.cosmetics.environment || options.themeId,
    options.cosmetics.color,
  );
  function refreshPalette(): void {
    cachedPalette = resolvePalette(
      options.cosmetics.environment || options.themeId,
      options.cosmetics.color,
    );
  }
  function currentPalette() {
    return cachedPalette;
  }

  return {
    resize(
      viewportWidth: number,
      state: GameState,
      viewportHeight = window.innerHeight,
      reserve?: BoardReserve,
    ): void {
      lastViewportWidth = viewportWidth;
      lastViewportHeight = viewportHeight;
      lastReserve = reserve;
      surface.resize(
        viewportWidth,
        state.cols,
        state.rows,
        currentPalette(),
        perf.getTier() === 0,
        viewportHeight,
        reserve,
      );
    },

    capturePrevPositions(state: GameState): void {
      anim.prevHead = cloneCell(state.snake[0]);
      anim.prevTail = cloneCell(state.snake[state.snake.length - 1]);
    },

    setBestScore(best: number): void {
      anim.bestScore = best;
    },

    handleEvents(events: readonly GameEvent[], state: GameState, nowMs: number): void {
      for (const ev of events) {
        if (ev.type === 'eat' || ev.type === 'bonus_eat') {
          anim.eatUntilMs = nowMs + 250;
          anim.bulgeStartMs = nowMs;
          foodSpawnMs = nowMs;
          if (
            !options.reducedMotion &&
            perf.getTier() >= 1 &&
            options.cosmetics.effect !== 'ninguno' &&
            state.snake[0]
          ) {
            const cx = (state.snake[0].x + 0.5) * surface.cellSize;
            const cy = (state.snake[0].y + 0.5) * surface.cellSize;
            particles.spawnBurst(cx, cy, surface.cellSize);
            particles.spawnFloater(cx, cy, ev.type === 'bonus_eat' ? '+5' : '+1');
          }
        } else if (ev.type === 'start') {
          anim.prevHead = cloneCell(state.snake[0]);
          anim.prevTail = cloneCell(state.snake[state.snake.length - 1]);
          anim.lastMoveMs = nowMs;
          anim.bulgeStartMs = 0;
          lastDir = state.dir;
          anim.headAngle = directionToAngle(state.dir);
          anim.targetAngle = anim.headAngle;
          anim.angleFrom = anim.headAngle;
          foodSpawnMs = nowMs;
          resetConcussionState();
        } else if (ev.type === 'game_over') {
          if (anim.concussionActive) {
            continue;
          }
          anim.deathStartMs = nowMs;
          anim.deathReason = ev.reason;
          if (isCrashReason(ev.reason)) {
            anim.concussionActive = true;
            anim.impactDirAngle = directionToAngle(state.dir);
            if (state.snake[0]) {
              const contact = computeCollisionPoint(
                state.snake[0],
                state.dir,
                state.cols,
                state.rows,
                surface.cellSize,
              );
              anim.impactX = contact.x;
              anim.impactY = contact.y;
              if (!options.reducedMotion && perf.getTier() >= 1) {
                particles.spawnBurst(contact.x, contact.y, surface.cellSize * 0.72);
              }
            }
          } else {
            anim.concussionActive = false;
          }
        } else if (ev.type === 'portal' || ev.type === 'chest_open' || ev.type === 'crate_goal') {
          if (!options.reducedMotion && perf.getTier() >= 1 && state.snake[0]) {
            const cx = (state.snake[0].x + 0.5) * surface.cellSize;
            const cy = (state.snake[0].y + 0.5) * surface.cellSize;
            particles.spawnBurst(cx, cy, surface.cellSize);
          }
        }
      }
    },

    render(state: GameState, alpha: number, nowMs: number): void {
      const dtMs = lastRenderMs === 0 ? 16.67 : Math.max(0, nowMs - lastRenderMs);
      lastRenderMs = nowMs;

      const visualDir =
        state.status === 'PLAYING' && state.queue.length > 0 ? state.queue[0]! : state.dir;
      if (visualDir !== lastDir) {
        lastDir = visualDir;
        anim.angleFrom = anim.headAngle;
        anim.targetAngle = directionToAngle(visualDir);
        anim.angleStartMs = nowMs;
      }

      if (state.status === 'PLAYING' && dtMs <= 120) {
        const prevTier = perf.getTier();
        const nextTier = perf.recordFrame(dtMs);
        if (prevTier !== nextTier && nextTier === 0) {
          surface.resize(
            lastViewportWidth,
            state.cols,
            state.rows,
            cachedPalette,
            true,
            lastViewportHeight,
            lastReserve,
          );
        }
      }

      const tier: EffectTier = options.reducedMotion ? 0 : perf.getTier();
      const palette = cachedPalette;
      const ctx = surface.ctx;

      anim.boardWidthPx = surface.widthPx;
      anim.boardHeightPx = surface.heightPx;
      anim.reducedMotion = options.reducedMotion;

      const isCrash =
        state.status === 'GAME_OVER' &&
        Boolean(anim.concussionActive) &&
        isCrashReason(anim.deathReason);
      const concussionElapsed = isCrash ? Math.max(0, nowMs - anim.deathStartMs) : -1;
      let shakeX = 0;
      let shakeY = 0;
      if (isCrash && isCrashReason(anim.deathReason)) {
        const shake = computeScreenShake(
          concussionElapsed,
          anim.deathReason,
          options.reducedMotion,
        );
        shakeX = shake.x;
        shakeY = shake.y;
      }

      ctx.save();
      if (shakeX !== 0 || shakeY !== 0) {
        ctx.translate(shakeX, shakeY);
      }

      surface.drawBackground();
      drawModeEntities(ctx, state, surface.cellSize, nowMs);
      if (state.food !== null) {
        drawApple(
          ctx,
          state.food,
          surface.cellSize,
          nowMs,
          foodSpawnMs,
          palette,
          tier,
          options.cosmetics.fruit,
        );
      }
      for (const ef of state.extraFoods) {
        drawApple(
          ctx,
          ef,
          surface.cellSize,
          nowMs,
          foodSpawnMs,
          palette,
          tier,
          options.cosmetics.fruit,
        );
      }
      if (state.bonus !== null) {
        drawBonusFruit(
          ctx,
          state.bonus,
          surface.cellSize,
          nowMs,
          palette,
          tier,
          options.cosmetics.bonusFruit,
        );
      }
      drawSnake(ctx, state, anim, alpha, surface.cellSize, nowMs, palette, tier, options.cosmetics);
      if (isCrash) {
        drawCollisionBurst(
          ctx,
          anim.impactX ?? 0,
          anim.impactY ?? 0,
          anim.impactDirAngle ?? 0,
          concussionElapsed,
          surface.cellSize,
          options.reducedMotion,
          palette,
        );
      }
      particles.updateAndDraw(
        ctx,
        dtMs,
        palette.particleColors,
        options.reducedMotion || tier === 0,
      );

      if (state.gameMode === 'cueva' && state.status === 'PLAYING' && state.snake[0]) {
        const hx = (state.snake[0].x + 0.5) * surface.cellSize;
        const hy = (state.snake[0].y + 0.5) * surface.cellSize;
        const radius = surface.cellSize * 3.4;
        const mask = ctx.createRadialGradient(hx, hy, radius * 0.35, hx, hy, radius);
        mask.addColorStop(0, 'rgba(12, 16, 28, 0)');
        mask.addColorStop(1, 'rgba(12, 16, 28, 0.94)');
        ctx.fillStyle = mask;
        ctx.fillRect(0, 0, surface.widthPx, surface.heightPx);
      }

      ctx.restore();
    },

    setOptions(next: Partial<RenderOptions>): void {
      if (next.themeId !== undefined) {
        options.themeId = next.themeId;
      }
      if (next.reducedMotion !== undefined) {
        options.reducedMotion = next.reducedMotion;
        anim.reducedMotion = next.reducedMotion;
      }
      if (next.cosmetics !== undefined) {
        options.cosmetics = { ...next.cosmetics };
      }
      refreshPalette();
    },

    clearEffects(): void {
      resetConcussionState();
    },

    isLowPower(): boolean {
      return perf.getTier() === 0;
    },
  };
}
