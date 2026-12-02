import { BONUS_DURATION_MS, type BonusFruit, type Cell } from '../game/types';
import { type ThemePalette } from './themes';

export const POP_IN_MS = 180;

export function computePopScale(ageMs: number): number {
  if (ageMs <= 0) {
    return 0.01;
  }
  if (ageMs >= POP_IN_MS) {
    return 1;
  }
  const t = ageMs / POP_IN_MS;
  if (t < 0.65) {
    return (t / 0.65) * 1.1;
  }
  return 1.1 - ((t - 0.65) / 0.35) * 0.1;
}

let cachedAppleGrad: CanvasGradient | null = null;
let cachedAppleGradKey = '';

export function drawApple(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  cellSize: number,
  nowMs: number,
  spawnMs: number,
  palette: ThemePalette,
  tier: 0 | 1 | 2,
): void {
  const cx = (cell.x + 0.5) * cellSize;
  const cy = (cell.y + 0.5) * cellSize;
  const pop = tier >= 1 ? computePopScale(nowMs - spawnMs) : 1;
  const bob = tier >= 1 ? 1 + 0.04 * Math.sin(nowMs * 0.005) : 1;
  const r = cellSize * 0.36 * pop * bob;

  const gradKey = `${palette.id}:${Math.round(r)}`;
  if (cachedAppleGrad === null || cachedAppleGradKey !== gradKey) {
    cachedAppleGradKey = gradKey;
    cachedAppleGrad = ctx.createLinearGradient(0, -r, 0, r);
    cachedAppleGrad.addColorStop(0, palette.appleTop);
    cachedAppleGrad.addColorStop(1, palette.appleBottom);
  }

  ctx.save();
  ctx.translate(cx, cy);

  // Soft shadow under apple
  ctx.fillStyle = 'rgba(12, 36, 35, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.92, r * 0.72, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.strokeStyle = palette.appleStem;
  ctx.lineWidth = Math.max(1.5, cellSize * 0.075);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.65);
  ctx.quadraticCurveTo(r * 0.15, -r * 1.05, r * 0.28, -r * 1.1);
  ctx.stroke();

  // Swaying leaf
  const sway = tier >= 1 ? Math.sin(nowMs * 0.004) * 0.15 : 0;
  ctx.fillStyle = palette.appleLeaf;
  ctx.beginPath();
  ctx.ellipse(r * 0.32, -r * 0.9, r * 0.3, r * 0.15, -0.45 + sway, 0, Math.PI * 2);
  ctx.fill();

  // Apple body + outline
  ctx.fillStyle = cachedAppleGrad;
  ctx.strokeStyle = palette.appleOutline;
  ctx.lineWidth = Math.max(1, cellSize * 0.04);
  ctx.beginPath();
  ctx.arc(0, r * 0.06, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Upper-left white highlight ellipse (~45% opacity)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.26, r * 0.26, r * 0.15, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawBonusFruit(
  ctx: CanvasRenderingContext2D,
  bonus: BonusFruit,
  cellSize: number,
  nowMs: number,
  palette: ThemePalette,
  tier: 0 | 1 | 2,
): void {
  const cx = (bonus.cell.x + 0.5) * cellSize;
  const cy = (bonus.cell.y + 0.5) * cellSize;
  const ratio = Math.max(0, Math.min(1, bonus.remainingMs / BONUS_DURATION_MS));
  const pulse = tier >= 1 ? 1 + 0.07 * Math.sin(nowMs * 0.01) : 1;
  const outerR = cellSize * 0.36 * pulse;
  const innerR = outerR * 0.5;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft glow ring
  if (tier >= 1) {
    ctx.strokeStyle = palette.bonusGlow;
    ctx.lineWidth = Math.max(2, cellSize * 0.1);
    ctx.beginPath();
    ctx.arc(0, 0, cellSize * 0.42 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shrinking circular timer
  ctx.strokeStyle = palette.bonusRing;
  ctx.lineWidth = Math.max(2, cellSize * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, cellSize * 0.46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
  ctx.stroke();

  // Rounded 5-point star
  ctx.fillStyle = palette.bonusFill;
  ctx.strokeStyle = palette.bonusShade;
  ctx.lineWidth = Math.max(1, cellSize * 0.04);
  ctx.lineJoin = 'round';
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
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(-outerR * 0.16, -outerR * 0.16, outerR * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
