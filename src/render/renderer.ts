import { type Cell, type GameEvent, type GameState } from '../game/types';
import { createBoardSurface } from './canvas';
import { createParticlePool, createPerfMonitor } from './effects';
import { drawApple, drawBonusFruit } from './food';
import { drawSnake, type SnakeAnimState } from './snake';
import { THEMES, type ThemeId } from './themes';

export interface RenderOptions {
  themeId: ThemeId;
  reducedMotion: boolean;
}

export interface BoardRenderer {
  resize(viewportWidth: number, state: GameState, viewportHeight?: number): void;
  capturePrevPositions(state: GameState): void;
  handleEvents(events: readonly GameEvent[], state: GameState, nowMs: number): void;
  render(state: GameState, alpha: number, nowMs: number): void;
  setOptions(options: Partial<RenderOptions>): void;
  isLowPower(): boolean;
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  initialOptions: RenderOptions = { themeId: 'pradera', reducedMotion: false },
): BoardRenderer {
  const surface = createBoardSurface(canvas);
  const particles = createParticlePool();
  const perf = createPerfMonitor();

  const options: RenderOptions = { ...initialOptions };
  let autoLowPower = false;
  let lastViewportWidth = 444;
  let lastRenderMs = 0;

  const anim: SnakeAnimState = {
    prevHead: null,
    prevTail: null,
    eatUntilMs: 0,
  };

  function cloneCell(cell: Cell | undefined): Cell | null {
    return cell ? { x: cell.x, y: cell.y } : null;
  }

  return {
    resize(viewportWidth: number, state: GameState, viewportHeight = window.innerHeight): void {
      lastViewportWidth = viewportWidth;
      surface.resize(
        viewportWidth,
        state.cols,
        state.rows,
        THEMES[options.themeId],
        autoLowPower,
        viewportHeight,
      );
    },

    capturePrevPositions(state: GameState): void {
      anim.prevHead = cloneCell(state.snake[0]);
      anim.prevTail = cloneCell(state.snake[state.snake.length - 1]);
    },

    handleEvents(events: readonly GameEvent[], state: GameState, nowMs: number): void {
      for (const ev of events) {
        if (ev.type === 'eat' || ev.type === 'bonus_eat') {
          anim.eatUntilMs = nowMs + 120;
          if (!options.reducedMotion && !autoLowPower && state.snake[0]) {
            const cx = (state.snake[0].x + 0.5) * surface.cellSize;
            const cy = (state.snake[0].y + 0.5) * surface.cellSize;
            particles.spawnBurst(cx, cy, surface.cellSize);
          }
        } else if (ev.type === 'start') {
          anim.prevHead = cloneCell(state.snake[0]);
          anim.prevTail = cloneCell(state.snake[state.snake.length - 1]);
          particles.clear();
        }
      }
    },

    render(state: GameState, alpha: number, nowMs: number): void {
      const dtMs = lastRenderMs === 0 ? 16.67 : Math.max(0, nowMs - lastRenderMs);
      lastRenderMs = nowMs;

      if (!autoLowPower && state.status === 'PLAYING' && perf.recordFrame(dtMs)) {
        autoLowPower = true;
        surface.resize(lastViewportWidth, state.cols, state.rows, THEMES[options.themeId], true);
      }

      const palette = THEMES[options.themeId];
      const staticMotion = options.reducedMotion || autoLowPower;

      surface.drawBackground();
      if (state.food !== null) {
        drawApple(surface.ctx, state.food, surface.cellSize, nowMs, palette, staticMotion);
      }
      if (state.bonus !== null) {
        drawBonusFruit(surface.ctx, state.bonus, surface.cellSize, nowMs, palette, staticMotion);
      }
      drawSnake(surface.ctx, state, anim, alpha, surface.cellSize, nowMs, palette, staticMotion);
      particles.updateAndDraw(surface.ctx, dtMs, palette.particleColors, staticMotion);
    },

    setOptions(next: Partial<RenderOptions>): void {
      if (next.themeId !== undefined) {
        options.themeId = next.themeId;
      }
      if (next.reducedMotion !== undefined) {
        options.reducedMotion = next.reducedMotion;
      }
    },

    isLowPower(): boolean {
      return autoLowPower;
    },
  };
}
