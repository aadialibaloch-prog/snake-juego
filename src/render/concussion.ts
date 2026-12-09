import { type Cell, type Direction } from '../game/types';
import { type ThemePalette } from './themes';

export type CrashCollisionReason = 'wall' | 'self' | 'obstacle';

export const CONCUSSION_IMPACT_MS = 150;
export const CONCUSSION_FLASH_MS = 125;
export const CONCUSSION_SHAKE_WALL_MS = 220;
export const CONCUSSION_SHAKE_SELF_MS = 180;
export const CONCUSSION_WOBBLE_START_MS = 100;
export const CONCUSSION_WOBBLE_END_MS = 780;
export const CONCUSSION_STARS_ACTIVE_MS = 1650;
export const CONCUSSION_FADE_MS = 300;
export const CONCUSSION_TOTAL_MS = CONCUSSION_STARS_ACTIVE_MS + CONCUSSION_FADE_MS;
export const CONCUSSION_STAR_COUNT = 4;

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface SquashScale {
  readonly sx: number;
  readonly sy: number;
}

export interface HeadWobble {
  readonly angle: number;
  readonly perp: number;
}

export interface OrbitStarPose {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly alpha: number;
  readonly spin: number;
  readonly inFront: boolean;
}

export function isCrashReason(reason?: string): reason is CrashCollisionReason {
  return reason === 'wall' || reason === 'self' || reason === 'obstacle';
}

export function computeCollisionPoint(
  head: Cell,
  dir: Direction,
  cols: number,
  rows: number,
  cellSize: number,
): Vec2 {
  const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
  const dy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
  const rawX = (head.x + 0.5 + dx * 0.48) * cellSize;
  const rawY = (head.y + 0.5 + dy * 0.48) * cellSize;
  const pad = cellSize * 0.14;
  const maxW = Math.max(pad * 2, cols * cellSize);
  const maxH = Math.max(pad * 2, rows * cellSize);
  return {
    x: Math.max(pad, Math.min(maxW - pad, rawX)),
    y: Math.max(pad, Math.min(maxH - pad, rawY)),
  };
}

export function computeScreenShake(
  elapsedMs: number,
  reason: CrashCollisionReason,
  reducedMotion: boolean,
): Vec2 {
  if (reducedMotion || elapsedMs < 0) {
    return { x: 0, y: 0 };
  }
  const dur = reason === 'self' ? CONCUSSION_SHAKE_SELF_MS : CONCUSSION_SHAKE_WALL_MS;
  if (elapsedMs >= dur) {
    return { x: 0, y: 0 };
  }
  const t = elapsedMs / dur;
  const decay = (1 - t) * (1 - t);
  const amp = reason === 'self' ? 3.2 : 4.6;
  return {
    x: Math.sin(elapsedMs * 0.19) * amp * decay,
    y: Math.cos(elapsedMs * 0.25 + 0.7) * (amp * 0.72) * decay,
  };
}

export function computeHeadFlashAlpha(elapsedMs: number, reducedMotion: boolean): number {
  if (reducedMotion || elapsedMs < 0 || elapsedMs >= CONCUSSION_FLASH_MS) {
    return 0;
  }
  if (elapsedMs < 26) {
    return (elapsedMs / 26) * 0.68;
  }
  const rem = (elapsedMs - 26) / (CONCUSSION_FLASH_MS - 26);
  return 0.68 * (1 - rem) * (1 - rem);
}

export function computeImpactSquash(elapsedMs: number, reducedMotion: boolean): SquashScale {
  if (reducedMotion || elapsedMs < 0 || elapsedMs >= CONCUSSION_IMPACT_MS) {
    return { sx: 1, sy: 1 };
  }
  const t = elapsedMs / CONCUSSION_IMPACT_MS;
  if (t < 0.42) {
    const p = Math.sin((t / 0.42) * Math.PI * 0.5);
    return { sx: 1 - 0.24 * p, sy: 1 + 0.26 * p };
  }
  if (t < 0.78) {
    const u = (t - 0.42) / 0.36;
    const blend = (1 - Math.cos(u * Math.PI)) * 0.5;
    return {
      sx: 0.76 + (1.09 - 0.76) * blend,
      sy: 1.26 + (0.92 - 1.26) * blend,
    };
  }
  const u = (t - 0.78) / 0.22;
  const settle = 1 - (1 - u) * (1 - u);
  return {
    sx: 1.09 + (1 - 1.09) * settle,
    sy: 0.92 + (1 - 0.92) * settle,
  };
}

export function computeHeadRecoil(
  elapsedMs: number,
  cellSize: number,
  reason: CrashCollisionReason,
  reducedMotion: boolean,
): number {
  if (reducedMotion || elapsedMs < 0 || elapsedMs >= CONCUSSION_WOBBLE_END_MS) {
    return 0;
  }
  const peak = cellSize * (reason === 'self' ? 0.16 : 0.22);
  const hold = cellSize * (reason === 'self' ? 0.04 : 0.065);
  if (elapsedMs < 55) {
    const t = elapsedMs / 55;
    return Math.sin(t * Math.PI * 0.5) * peak;
  }
  if (elapsedMs < 180) {
    const t = (elapsedMs - 55) / 125;
    const ease = (1 - Math.cos(t * Math.PI)) * 0.5;
    return peak + (hold - peak) * ease;
  }
  const t = (elapsedMs - 180) / (CONCUSSION_WOBBLE_END_MS - 180);
  return hold * (1 - t);
}

export function computeHeadWobble(
  elapsedMs: number,
  cellSize: number,
  reason: CrashCollisionReason,
  reducedMotion: boolean,
): HeadWobble {
  if (
    reducedMotion ||
    elapsedMs < CONCUSSION_WOBBLE_START_MS ||
    elapsedMs >= CONCUSSION_WOBBLE_END_MS
  ) {
    return { angle: 0, perp: 0 };
  }
  const span = CONCUSSION_WOBBLE_END_MS - CONCUSSION_WOBBLE_START_MS;
  const u = (elapsedMs - CONCUSSION_WOBBLE_START_MS) / span;
  const rampIn = Math.min(1, u / 0.14);
  const env = rampIn * Math.pow(1 - u, 1.55);
  const maxTilt = reason === 'self' ? 0.14 : 0.21;
  return {
    angle: Math.sin(u * Math.PI * 4.5) * maxTilt * env,
    perp: Math.sin(u * Math.PI * 3.5) * cellSize * (reason === 'self' ? 0.045 : 0.065) * env,
  };
}

export function computeConcussionAlpha(elapsedMs: number): number {
  if (elapsedMs < 0 || elapsedMs >= CONCUSSION_TOTAL_MS) {
    return 0;
  }
  if (elapsedMs < 130) {
    return elapsedMs / 130;
  }
  if (elapsedMs < CONCUSSION_STARS_ACTIVE_MS) {
    return 1;
  }
  const fadeU = (elapsedMs - CONCUSSION_STARS_ACTIVE_MS) / CONCUSSION_FADE_MS;
  return Math.max(0, 1 - Math.pow(fadeU, 1.5));
}

export function computeConcussionStars(params: {
  headCenterX: number;
  headCenterY: number;
  cellSize: number;
  boardWidthPx: number;
  boardHeightPx: number;
  elapsedMs: number;
  reducedMotion: boolean;
  starCount?: number;
}): OrbitStarPose[] {
  const alpha = computeConcussionAlpha(params.elapsedMs);
  if (alpha <= 0) {
    return [];
  }
  const count = Math.max(3, Math.min(5, params.starCount ?? CONCUSSION_STAR_COUNT));
  const rx = params.cellSize * 0.84;
  const ry = params.cellSize * 0.28;
  const baseR = Math.max(2.6, params.cellSize * 0.155);

  let cx = params.headCenterX;
  let cy = params.headCenterY - params.cellSize * 0.44;
  if (params.boardWidthPx > 0 && params.boardHeightPx > 0) {
    const reqPadX = (params.reducedMotion ? params.cellSize * 0.36 : rx) + baseR * 1.25;
    const minY = ry + baseR * 1.25;
    const maxY = Math.max(minY, params.boardHeightPx - ry - baseR * 0.6);
    if (params.boardWidthPx > reqPadX * 2) {
      cx = Math.max(reqPadX, Math.min(params.boardWidthPx - reqPadX, cx));
    }
    cy = Math.max(minY, Math.min(maxY, cy));
  }

  if (params.reducedMotion) {
    return [
      {
        x: cx - params.cellSize * 0.34,
        y: cy - params.cellSize * 0.04,
        radius: baseR * 0.92,
        alpha: alpha * 0.85,
        spin: -0.2,
        inFront: true,
      },
      {
        x: cx + params.cellSize * 0.34,
        y: cy + params.cellSize * 0.02,
        radius: baseR * 0.85,
        alpha: alpha * 0.85,
        spin: 0.2,
        inFront: true,
      },
    ];
  }

  const popScale =
    params.elapsedMs < 130
      ? 0.35 + (params.elapsedMs / 130) * 0.65
      : params.elapsedMs >= CONCUSSION_STARS_ACTIVE_MS
        ? 0.72 + 0.28 * alpha
        : 1;

  const tilt = -0.12;
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);
  const omega = 0.0056;
  const stars: OrbitStarPose[] = [];

  for (let i = 0; i < count; i++) {
    const theta = params.elapsedMs * omega + (i * Math.PI * 2) / count;
    const ex = Math.cos(theta) * rx;
    const ey = Math.sin(theta) * ry;
    const sinTheta = Math.sin(theta);
    const depth = (sinTheta + 1) * 0.5;
    stars.push({
      x: cx + ex * cosTilt - ey * sinTilt,
      y: cy + ex * sinTilt + ey * cosTilt,
      radius: baseR * (0.76 + depth * 0.32) * popScale,
      alpha: alpha * (0.72 + depth * 0.28),
      spin: params.elapsedMs * 0.004 + i * 1.15,
      inFront: sinTheta >= 0,
    });
  }

  return stars;
}

export function drawCollisionBurst(
  ctx: CanvasRenderingContext2D,
  impactX: number,
  impactY: number,
  dirAngle: number,
  elapsedMs: number,
  cellSize: number,
  reducedMotion: boolean,
  palette: ThemePalette,
): void {
  if (reducedMotion || elapsedMs < 0 || elapsedMs >= CONCUSSION_IMPACT_MS) {
    return;
  }
  const t = elapsedMs / CONCUSSION_IMPACT_MS;
  const easeOut = 1 - (1 - t) * (1 - t);
  const alpha = 1 - t * t;

  ctx.save();
  ctx.globalAlpha = alpha * 0.88;

  // Expanding comic impact ring right at collision contact point
  ctx.strokeStyle = palette.bonusGlow;
  ctx.lineWidth = Math.max(1.5, cellSize * 0.065 * (1 - t * 0.6));
  ctx.beginPath();
  ctx.arc(impactX, impactY, cellSize * (0.1 + easeOut * 0.44), 0, Math.PI * 2);
  ctx.stroke();

  // 6 compact cartoon starburst streaks spraying cleanly into the board
  const baseAngle = dirAngle + Math.PI;
  ctx.strokeStyle = palette.dizzyStar;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.4, cellSize * 0.055 * (1 - t * 0.5));
  for (let i = 0; i < 6; i++) {
    const spread = ((i - 2.5) / 2.5) * 1.25;
    const a = baseAngle + spread;
    const r0 = cellSize * (0.08 + easeOut * 0.14);
    const r1 = cellSize * (0.2 + easeOut * 0.38) * (i % 2 === 0 ? 1 : 0.78);
    ctx.beginPath();
    ctx.moveTo(impactX + Math.cos(a) * r0, impactY + Math.sin(a) * r0);
    ctx.lineTo(impactX + Math.cos(a) * r1, impactY + Math.sin(a) * r1);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawCartoonStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  spinAngle: number,
  alpha: number,
  fillColor: string,
  strokeColor: string,
): void {
  if (alpha <= 0.01 || outerR <= 0.5) {
    return;
  }
  const innerR = outerR * 0.48;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spinAngle);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1, outerR * 0.24);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm center specular glint matching Chispa / bonus star polish
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(-outerR * 0.16, -outerR * 0.16, Math.max(0.8, outerR * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawConcussionSparkles(
  ctx: CanvasRenderingContext2D,
  headCenterX: number,
  headCenterY: number,
  cellSize: number,
  boardWidthPx: number,
  boardHeightPx: number,
  elapsedMs: number,
  alpha: number,
  reducedMotion: boolean,
): void {
  if (reducedMotion || alpha <= 0.01 || elapsedMs < 0) {
    return;
  }
  let cx = headCenterX;
  let cy = headCenterY - cellSize * 0.4;
  if (boardWidthPx > 0 && boardHeightPx > 0) {
    const padX = cellSize * 0.92;
    if (boardWidthPx > padX * 2) {
      cx = Math.max(padX, Math.min(boardWidthPx - padX, cx));
    }
    cy = Math.max(cellSize * 0.55, Math.min(boardHeightPx - cellSize * 0.4, cy));
  }

  ctx.save();
  for (let i = 0; i < 5; i++) {
    const angle = elapsedMs * 0.0028 + i * ((Math.PI * 2) / 5);
    const twinkle = 0.25 + 0.75 * Math.pow(Math.sin(elapsedMs * 0.0085 + i * 1.3), 2);
    const orbitR = cellSize * (0.72 + 0.14 * Math.sin(elapsedMs * 0.004 + i));
    const sx = cx + Math.cos(angle) * orbitR;
    const sy = cy + Math.sin(angle) * (orbitR * 0.42);
    const r = cellSize * 0.095 * twinkle;
    if (r < 0.8) {
      continue;
    }
    ctx.globalAlpha = alpha * twinkle * 0.88;
    ctx.fillStyle = i % 2 === 0 ? '#FFF3B0' : '#FFD23F';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + r * 0.34, sy - r * 0.34);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx + r * 0.34, sy + r * 0.34);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - r * 0.34, sy + r * 0.34);
    ctx.lineTo(sx - r, sy);
    ctx.lineTo(sx - r * 0.34, sy - r * 0.34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
