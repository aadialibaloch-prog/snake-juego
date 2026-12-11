import { GRID_SIZE } from '../game/types';
import { type ThemePalette } from './themes';

export const MAX_CELL_SIZE = 36;
export const MAX_BOARD_PX = GRID_SIZE * MAX_CELL_SIZE; // 540 px inside 600 px frame
export const MIN_DESKTOP_CELL = 24;
export const MIN_MOBILE_CELL = 16;

export function computeCellSize(
  viewportWidth: number,
  cols = GRID_SIZE,
  viewportHeight = 900,
  rows = GRID_SIZE,
): number {
  const isMobile = viewportWidth < 640;
  const isShort = viewportHeight < 520;
  const frameWidth = isMobile ? Math.min(viewportWidth - 16, 600) : 600;
  const framePaddingX = isMobile ? 28 : 60; // 30px each side on desktop (LAY-01)
  const byWidth = Math.floor((frameWidth - framePaddingX) / cols);

  const headerH = isShort ? 42 : isMobile ? 48 : 56;
  const hudH = isShort ? 44 : 56;
  const verticalChrome = isShort ? 28 : isMobile ? 64 : 84;
  const byHeight = Math.floor((viewportHeight - headerH - hudH - verticalChrome) / rows);

  const minCell = isShort ? 12 : isMobile ? MIN_MOBILE_CELL : MIN_DESKTOP_CELL;
  const minFloor = Math.min(minCell, byWidth);
  return Math.max(10, minFloor, Math.min(MAX_CELL_SIZE, byWidth, byHeight));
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
    viewportHeight?: number,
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
      viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900,
    ): void {
      const cellSize = computeCellSize(viewportWidth, cols, viewportHeight, rows);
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
          // Soft vignette (transparent center to rgba(12,36,35,0.12) at edges, section 4.2)
          const cx = widthPx / 2;
          const cy = heightPx / 2;
          const grad = bgCtx.createRadialGradient(cx, cy, widthPx * 0.28, cx, cy, widthPx * 0.72);
          grad.addColorStop(0, 'rgba(12, 36, 35, 0)');
          grad.addColorStop(1, 'rgba(12, 36, 35, 0.12)');
          bgCtx.fillStyle = grad;
          bgCtx.fillRect(0, 0, widthPx, heightPx);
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
