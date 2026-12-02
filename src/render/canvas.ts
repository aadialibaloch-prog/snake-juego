import { GRID_SIZE } from '../game/types';
import { type ThemePalette } from './themes';

export const MAX_CELL_SIZE = 28;
export const MAX_BOARD_PX = GRID_SIZE * MAX_CELL_SIZE; // 420 px
export const MIN_CELL_SIZE = 12;

export function computeCellSize(viewportWidth: number, cols = GRID_SIZE): number {
  const available = Math.min(viewportWidth - 24, MAX_BOARD_PX);
  const raw = Math.floor(available / cols);
  return Math.max(MIN_CELL_SIZE, Math.min(MAX_CELL_SIZE, raw));
}

export function computeDpr(devicePixelRatio: number, lowPower: boolean): number {
  if (lowPower) {
    return 1;
  }
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(safeDpr, 2);
}

export interface BoardSurface {
  readonly ctx: CanvasRenderingContext2D;
  cellSize: number;
  widthPx: number;
  heightPx: number;
  resize(
    viewportWidth: number,
    cols: number,
    rows: number,
    theme: ThemePalette,
    lowPower: boolean,
  ): void;
  drawBackground(): void;
}

export function createBoardSurface(canvas: HTMLCanvasElement): BoardSurface {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable');
  }

  let bgCanvas: HTMLCanvasElement | null = null;
  let cachedKey = '';

  const surface: BoardSurface = {
    ctx,
    cellSize: MAX_CELL_SIZE,
    widthPx: MAX_BOARD_PX,
    heightPx: MAX_BOARD_PX,

    resize(
      viewportWidth: number,
      cols: number,
      rows: number,
      theme: ThemePalette,
      lowPower: boolean,
    ): void {
      const cellSize = computeCellSize(viewportWidth, cols);
      const dpr = computeDpr(window.devicePixelRatio || 1, lowPower);
      const widthPx = cols * cellSize;
      const heightPx = rows * cellSize;

      surface.cellSize = cellSize;
      surface.widthPx = widthPx;
      surface.heightPx = heightPx;

      const targetW = Math.round(widthPx * dpr);
      const targetH = Math.round(heightPx * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        canvas.style.width = `${widthPx}px`;
        canvas.style.height = `${heightPx}px`;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const key = `${cols}x${rows}:${cellSize}:${dpr}:${theme.id}`;
      if (key !== cachedKey || bgCanvas === null) {
        cachedKey = key;
        bgCanvas = document.createElement('canvas');
        bgCanvas.width = targetW;
        bgCanvas.height = targetH;
        const bgCtx = bgCanvas.getContext('2d');
        if (bgCtx) {
          bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
              bgCtx.fillStyle = (x + y) % 2 === 0 ? theme.boardLight : theme.boardDark;
              bgCtx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
            }
          }
        }
      }
    },

    drawBackground(): void {
      if (bgCanvas) {
        ctx.drawImage(bgCanvas, 0, 0, surface.widthPx, surface.heightPx);
      }
    },
  };

  return surface;
}
