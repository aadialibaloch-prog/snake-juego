import { BONUS_DURATION_MS, type BonusFruit, type Cell } from '../game/types';
import { type ThemePalette } from './themes';

export function drawApple(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  cellSize: number,
  nowMs: number,
  palette: ThemePalette,
  staticMotion: boolean,
): void {
  const cx = (cell.x + 0.5) * cellSize;
  const cy = (cell.y + 0.5) * cellSize;
  const bob = staticMotion ? 1 : 1 + 0.05 * Math.sin(nowMs * 0.005);
  const r = cellSize * 0.36 * bob;

  ctx.save();
  ctx.translate(cx, cy);

  // Apple body
  ctx.fillStyle = palette.appleFill;
  ctx.beginPath();
  ctx.arc(0, r * 0.08, r, 0, Math.PI * 2);
  ctx.fill();

  // Highlight
  ctx.fillStyle = palette.appleHighlight;
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.22, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Leaf
  ctx.fillStyle = palette.appleLeaf;
  ctx.beginPath();
  ctx.ellipse(r * 0.24, -r * 0.88, r * 0.32, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawBonusFruit(
  ctx: CanvasRenderingContext2D,
  bonus: BonusFruit,
  cellSize: number,
  nowMs: number,
  palette: ThemePalette,
  staticMotion: boolean,
): void {
  const cx = (bonus.cell.x + 0.5) * cellSize;
  const cy = (bonus.cell.y + 0.5) * cellSize;
  const ratio = Math.max(0, Math.min(1, bonus.remainingMs / BONUS_DURATION_MS));
  const shimmer = staticMotion ? 1 : 1 + 0.07 * Math.sin(nowMs * 0.01);
  const outerR = cellSize * 0.36 * shimmer;
  const innerR = outerR * 0.48;

  ctx.save();
  ctx.translate(cx, cy);

  // Shrinking timer ring
  ctx.strokeStyle = palette.bonusRing;
  ctx.lineWidth = Math.max(2, cellSize * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, cellSize * 0.45, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
  ctx.stroke();

  // 5-point star (distinct shape from round apple for FR-31)
  ctx.fillStyle = palette.bonusFill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();

  // Center shimmer dot
  ctx.fillStyle = palette.bonusHighlight;
  ctx.beginPath();
  ctx.arc(-outerR * 0.16, -outerR * 0.16, outerR * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
