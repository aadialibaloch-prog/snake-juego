import { GRID_SIZE } from '../game/types';
import { type ThemePalette } from './themes';

export const MAX_CELL_SIZE = 36;
export const MAX_BOARD_PX = GRID_SIZE * MAX_CELL_SIZE; // 540 px inside 600 px frame
export const MIN_DESKTOP_CELL = 24;
export const MIN_MOBILE_CELL = 16;

export interface BoardReserve {
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly availableHeightPx?: number;
  readonly fillWidthPx?: number;
  readonly fillHeightPx?: number;
}

export function computeCellSize(
  viewportWidth: number,
  cols = GRID_SIZE,
  viewportHeight = 900,
  rows = GRID_SIZE,
  reserve?: BoardReserve,
): number {
  const isMobile = viewportWidth < 640;
  const isShort = viewportHeight < 520;
  const reserveW = Math.max(0, reserve?.widthPx ?? 0);
  const reserveH = Math.max(0, reserve?.heightPx ?? 0);
  const maxFrame = reserveW > 0 ? 760 : 600;
  const frameWidth = isMobile ? Math.min(viewportWidth - 16, maxFrame) : maxFrame;
  const framePaddingX = isMobile ? 28 : 60; // 30px each side on desktop (LAY-01)
  const byWidth = Math.floor((frameWidth - framePaddingX - reserveW) / cols);

  const headerH = isShort ? 42 : isMobile ? 48 : 56;
  const hudH = isShort ? 44 : 56;
  const verticalChrome = isShort ? 28 : isMobile ? 64 : 84;
  const availH =
    reserve?.availableHeightPx !== undefined &&
    Number.isFinite(reserve.availableHeightPx) &&
    reserve.availableHeightPx > 0
      ? reserve.availableHeightPx - reserveH
      : viewportHeight - headerH - hudH - verticalChrome - reserveH;
  const byHeight = Math.floor(availH / rows);

  const minCell = isShort ? 12 : isMobile ? MIN_MOBILE_CELL : MIN_DESKTOP_CELL;
  const hasReserve = reserveW > 0 || reserveH > 0 || (reserve?.availableHeightPx ?? 0) > 0;
  const minFloor = hasReserve
    ? Math.min(minCell, byWidth, Math.max(10, byHeight))
    : Math.min(minCell, byWidth);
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
    reserve?: BoardReserve,
  ): void;
  drawBackground(): void;
}

export function createBoardSurface(canvas: HTMLCanvasElement): BoardSurface {
  const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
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
      reserve?: BoardReserve,
    ): void {
      const cellSize = computeCellSize(viewportWidth, cols, viewportHeight, rows, reserve);
      const dpr = computeDpr(window.devicePixelRatio || 1, lowPower);
      const widthPx = cols * cellSize;
      const heightPx = rows * cellSize;

      let dispW = widthPx;
      let dispH = heightPx;
      const fillW = reserve?.fillWidthPx;
      const fillH = reserve?.fillHeightPx;
      if (
        fillW !== undefined &&
        fillH !== undefined &&
        Number.isFinite(fillW) &&
        Number.isFinite(fillH) &&
        fillW > 0 &&
        fillH > 0
      ) {
        const aspect = cols / rows;
        dispW = Math.min(fillW, MAX_CELL_SIZE * cols);
        dispH = dispW / aspect;
        if (dispH > fillH) {
          dispH = fillH;
          dispW = dispH * aspect;
        }
        dispW = Math.max(widthPx, Math.floor(dispW));
        dispH = Math.max(heightPx, Math.round(dispW / aspect));
      }

      surface.cellSize = cellSize;
      surface.widthPx = widthPx;
      surface.heightPx = heightPx;

      const scaleX = dpr * (dispW / widthPx);
      const scaleY = dpr * (dispH / heightPx);
      const targetW = Math.round(dispW * dpr);
      const targetH = Math.round(dispH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        canvas.style.width = `${dispW}px`;
        canvas.style.height = `${dispH}px`;
      }

      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

      const key = `${cols}x${rows}:${cellSize}:${dispW}x${dispH}:${dpr}:${theme.id}`;
      if (key !== cachedKey || bgCanvas === null) {
        cachedKey = key;
        bgCanvas = document.createElement('canvas');
        bgCanvas.width = targetW;
        bgCanvas.height = targetH;
        const bgCtx = bgCanvas.getContext('2d', { alpha: false }) ?? bgCanvas.getContext('2d');
        if (bgCtx) {
          bgCtx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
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
