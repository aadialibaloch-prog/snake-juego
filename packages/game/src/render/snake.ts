import { type SelectedCosmetics, DEFAULT_COSMETICS } from '../cosmetics/catalog';
import { type Cell, type Direction, type GameState, type WallMode } from '../game/types';
import {
  computeConcussionAlpha,
  computeConcussionStars,
  computeHeadFlashAlpha,
  computeHeadRecoil,
  computeHeadWobble,
  computeImpactSquash,
  drawCartoonStar,
  drawConcussionSparkles,
  isCrashReason,
} from './concussion';
import { type ThemePalette } from './themes';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type ChispaExpression =
  'neutral' | 'looking' | 'happy' | 'surprised' | 'determined' | 'sleepy' | 'dizzy';

export interface SnakeAnimState {
  prevHead: Cell | null;
  prevTail: Cell | null;
  eatUntilMs: number;
  bulgeStartMs: number;
  lastMoveMs: number;
  headAngle: number;
  targetAngle: number;
  angleFrom: number;
  angleStartMs: number;
  deathStartMs: number;
  deathReason?: 'wall' | 'self' | 'obstacle' | 'time';
  concussionActive?: boolean;
  impactX?: number;
  impactY?: number;
  impactDirAngle?: number;
  boardWidthPx?: number;
  boardHeightPx?: number;
  reducedMotion?: boolean;
  bestScore: number;
}

const DIR_ANGLE: Record<Direction, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

export function directionToAngle(dir: Direction): number {
  return DIR_ANGLE[dir];
}

export function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) {
    diff += Math.PI * 2;
  }
  return diff;
}

export function resolveChispaExpression(params: {
  isDead: boolean;
  isEating: boolean;
  foodDist: number;
  score: number;
  bestScore: number;
  idleMs: number;
  hasFood: boolean;
}): ChispaExpression {
  if (params.isDead) {
    return 'dizzy';
  }
  if (params.isEating) {
    return 'happy';
  }
  if (params.foodDist <= 2) {
    return 'surprised';
  }
  if (params.idleMs >= 5000) {
    return 'sleepy';
  }
  if (params.bestScore > 0 && params.score > params.bestScore) {
    return 'determined';
  }
  return params.hasFood ? 'looking' : 'neutral';
}

function interpolateCoord(
  from: number,
  to: number,
  alpha: number,
  span: number,
  mode: WallMode,
): number {
  let delta = to - from;
  if (mode === 'wrap') {
    if (delta > 1) {
      delta -= span;
    } else if (delta < -1) {
      delta += span;
    }
  }
  const raw = from + delta * alpha;
  if (mode === 'wrap') {
    return ((raw % span) + span) % span;
  }
  return raw;
}

export function buildSnakePoints(
  snake: readonly Cell[],
  prevHead: Cell | null,
  prevTail: Cell | null,
  alpha: number,
  cols: number,
  rows: number,
  mode: WallMode,
  cellSize: number,
): Point[] {
  if (snake.length === 0) {
    return [];
  }

  const points: Point[] = [];
  const head = snake[0]!;
  const headX =
    prevHead !== null ? interpolateCoord(prevHead.x, head.x, alpha, cols, mode) : head.x;
  const headY =
    prevHead !== null ? interpolateCoord(prevHead.y, head.y, alpha, rows, mode) : head.y;
  points.push({ x: (headX + 0.5) * cellSize, y: (headY + 0.5) * cellSize });

  for (let i = 1; i < snake.length - 1; i++) {
    const seg = snake[i]!;
    points.push({ x: (seg.x + 0.5) * cellSize, y: (seg.y + 0.5) * cellSize });
  }

  if (snake.length > 1) {
    const tail = snake[snake.length - 1]!;
    const tailX =
      prevTail !== null ? interpolateCoord(prevTail.x, tail.x, alpha, cols, mode) : tail.x;
    const tailY =
      prevTail !== null ? interpolateCoord(prevTail.y, tail.y, alpha, rows, mode) : tail.y;
    points.push({ x: (tailX + 0.5) * cellSize, y: (tailY + 0.5) * cellSize });
  }

  return points;
}

export function splitWrapSegments(points: readonly Point[], cellSize: number): Point[][] {
  if (points.length === 0) {
    return [];
  }
  const jumpThreshold = cellSize * 2.2;
  const segments: Point[][] = [[points[0]!]];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    if (Math.abs(curr.x - prev.x) > jumpThreshold || Math.abs(curr.y - prev.y) > jumpThreshold) {
      segments.push([curr]);
    } else {
      segments[segments.length - 1]!.push(curr);
    }
  }
  return segments;
}

function traceRoundedSegments(
  ctx: CanvasRenderingContext2D,
  segments: readonly (readonly Point[])[],
  cornerRadius: number,
  offsetX: number,
  offsetY: number,
  slitherAmp: number,
  nowMs: number,
): void {
  ctx.beginPath();
  for (const seg of segments) {
    if (seg.length === 0) {
      continue;
    }
    const p0 = seg[0]!;
    ctx.moveTo(p0.x + offsetX, p0.y + offsetY);
    if (seg.length === 1) {
      ctx.lineTo(p0.x + offsetX + 0.01, p0.y + offsetY);
      continue;
    }
    for (let i = 1; i < seg.length - 1; i++) {
      const prev = seg[i - 1]!;
      const curr = seg[i]!;
      const next = seg[i + 1]!;
      const slither = slitherAmp > 0 ? Math.sin(nowMs * 0.0125 + i * 0.9) * slitherAmp : 0;
      const cx = curr.x + offsetX + slither;
      const cy = curr.y + offsetY + slither * 0.5;
      const dx1 = cx - (prev.x + offsetX);
      const dy1 = cy - (prev.y + offsetY);
      const dx2 = next.x + offsetX - cx;
      const dy2 = next.y + offsetY - cy;
      const len1 = Math.hypot(dx1, dy1);
      const len2 = Math.hypot(dx2, dy2);
      if (len1 > 0.01 && len2 > 0.01) {
        const r = Math.min(cornerRadius, len1 * 0.45, len2 * 0.45);
        ctx.lineTo(cx - (dx1 / len1) * r, cy - (dy1 / len1) * r);
        ctx.quadraticCurveTo(cx, cy, cx + (dx2 / len2) * r, cy + (dy2 / len2) * r);
      } else {
        ctx.lineTo(cx, cy);
      }
    }
    const last = seg[seg.length - 1]!;
    ctx.lineTo(last.x + offsetX, last.y + offsetY);
  }
}

function buildBodyPath(
  segments: readonly (readonly Point[])[],
  cornerRadius: number,
  slitherAmp: number,
  nowMs: number,
): Path2D | null {
  if (typeof Path2D === 'undefined') {
    return null;
  }
  const path = new Path2D();
  for (const seg of segments) {
    if (seg.length === 0) {
      continue;
    }
    const p0 = seg[0]!;
    path.moveTo(p0.x, p0.y);
    if (seg.length === 1) {
      path.lineTo(p0.x + 0.01, p0.y);
      continue;
    }
    for (let i = 1; i < seg.length - 1; i++) {
      const prev = seg[i - 1]!;
      const curr = seg[i]!;
      const next = seg[i + 1]!;
      const slither = slitherAmp > 0 ? Math.sin(nowMs * 0.0125 + i * 0.9) * slitherAmp : 0;
      const cx = curr.x + slither;
      const cy = curr.y + slither * 0.5;
      const dx1 = cx - prev.x;
      const dy1 = cy - prev.y;
      const dx2 = next.x - cx;
      const dy2 = next.y - cy;
      const len1 = Math.hypot(dx1, dy1);
      const len2 = Math.hypot(dx2, dy2);
      if (len1 > 0.01 && len2 > 0.01) {
        const r = Math.min(cornerRadius, len1 * 0.45, len2 * 0.45);
        path.lineTo(cx - (dx1 / len1) * r, cy - (dy1 / len1) * r);
        path.quadraticCurveTo(cx, cy, cx + (dx2 / len2) * r, cy + (dy2 / len2) * r);
      } else {
        path.lineTo(cx, cy);
      }
    }
    const last = seg[seg.length - 1]!;
    path.lineTo(last.x, last.y);
  }
  return path;
}

function strokeBody(
  ctx: CanvasRenderingContext2D,
  bodyPath: Path2D | null,
  segments: readonly (readonly Point[])[],
  cornerRadius: number,
  offsetX: number,
  offsetY: number,
  slitherAmp: number,
  nowMs: number,
): void {
  if (bodyPath) {
    if (offsetX !== 0 || offsetY !== 0) {
      ctx.translate(offsetX, offsetY);
      ctx.stroke(bodyPath);
      ctx.translate(-offsetX, -offsetY);
    } else {
      ctx.stroke(bodyPath);
    }
    return;
  }
  traceRoundedSegments(ctx, segments, cornerRadius, offsetX, offsetY, slitherAmp, nowMs);
  ctx.stroke();
}

export function drawSnake(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  anim: SnakeAnimState,
  alpha: number,
  cellSize: number,
  nowMs: number,
  palette: ThemePalette,
  tier: 0 | 1 | 2,
  cosmetics: SelectedCosmetics = DEFAULT_COSMETICS,
): void {
  const isDead = state.status === 'GAME_OVER';
  const isCrash = isDead && Boolean(anim.concussionActive) && isCrashReason(anim.deathReason);
  const crashReason = isCrashReason(anim.deathReason) ? anim.deathReason : 'wall';
  const reducedMotion = Boolean(anim.reducedMotion);
  const points = buildSnakePoints(
    state.snake,
    state.status === 'PLAYING' ? anim.prevHead : null,
    state.status === 'PLAYING' ? anim.prevTail : null,
    alpha,
    state.cols,
    state.rows,
    state.mode,
    cellSize,
  );
  if (points.length === 0) {
    return;
  }

  const segments = splitWrapSegments(points, cellSize);
  const cornerRadius = cellSize * 0.45;
  const slitherAmp = tier >= 2 && state.status === 'PLAYING' ? cellSize * 0.025 : 0;
  const bodyPath = buildBodyPath(segments, cornerRadius, slitherAmp, nowMs);

  // Preserve original snake colors and markings during concussion (brief flash is overlaid on head only)
  const deathElapsed = isDead ? Math.max(0, nowMs - anim.deathStartMs) : -1;
  const concussionAlpha = isCrash ? computeConcussionAlpha(deathElapsed) : 0;
  const isConcussionActive = isCrash && concussionAlpha > 0;
  const baseColor = palette.snakeBody;
  const isGhost = state.gameMode === 'fantasma';

  ctx.save();
  if (isGhost) {
    ctx.globalAlpha = 0.55;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Stroke 1: soft shadow (offset +0.10 cell down and right, width 0.80)
  ctx.strokeStyle = 'rgba(12, 36, 35, 0.18)';
  ctx.lineWidth = cellSize * 0.8;
  strokeBody(
    ctx,
    bodyPath,
    segments,
    cornerRadius,
    cellSize * 0.1,
    cellSize * 0.1,
    slitherAmp,
    nowMs,
  );

  // Stroke 2: base color (width 0.78)
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = cellSize * 0.78;
  strokeBody(ctx, bodyPath, segments, cornerRadius, 0, 0, slitherAmp, nowMs);

  // Pattern overlays (rayas, lunares, escamas, degradado, camuflaje) — preserved across concussion
  if (cosmetics.pattern !== 'liso') {
    ctx.save();
    if (cosmetics.pattern === 'rayas') {
      ctx.setLineDash([cellSize * 0.28, cellSize * 0.34]);
      ctx.strokeStyle = palette.snakeShade;
      ctx.lineWidth = cellSize * 0.68;
      strokeBody(ctx, bodyPath, segments, cornerRadius, 0, 0, slitherAmp, nowMs);
      ctx.setLineDash([]);
    } else if (cosmetics.pattern === 'degradado') {
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = palette.snakeHighlight;
      ctx.lineWidth = cellSize * 0.62;
      strokeBody(ctx, bodyPath, segments, cornerRadius, 0, 0, slitherAmp, nowMs);
    } else {
      for (let i = 1; i < points.length - 1; i++) {
        const pt = points[i]!;
        if (cosmetics.pattern === 'lunares') {
          ctx.fillStyle = i % 2 === 0 ? '#FFC93C' : '#FF9FB8';
          ctx.beginPath();
          ctx.arc(
            pt.x,
            pt.y + (i % 2 === 0 ? -0.1 : 0.1) * cellSize,
            cellSize * 0.14,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        } else if (cosmetics.pattern === 'escamas') {
          ctx.strokeStyle = palette.snakeShade;
          ctx.lineWidth = Math.max(1.2, cellSize * 0.06);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, cellSize * 0.22, -Math.PI * 0.4, Math.PI * 0.4);
          ctx.stroke();
        } else if (cosmetics.pattern === 'camuflaje') {
          ctx.fillStyle = i % 2 === 0 ? '#3FBF72' : '#166534';
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y, cellSize * 0.22, cellSize * 0.14, i * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  // Stroke 3: highlight stripe — preserved across concussion
  ctx.save();
  ctx.globalAlpha = isGhost ? 0.35 : 0.6;
  ctx.strokeStyle = palette.snakeHighlight;
  ctx.lineWidth = cellSize * 0.28;
  strokeBody(
    ctx,
    bodyPath,
    segments,
    cornerRadius,
    -cellSize * 0.1,
    -cellSize * 0.1,
    slitherAmp,
    nowMs,
  );

  // Subtle iridescent highlight specks along body (from master sheet)
  if (tier >= 2) {
    ctx.globalAlpha = 0.75;
    for (let i = 1; i < points.length - 1; i += 2) {
      const pt = points[i]!;
      ctx.fillStyle = i % 4 === 1 ? '#98F5D4' : '#FFD23F';
      ctx.beginPath();
      ctx.arc(pt.x - cellSize * 0.12, pt.y - cellSize * 0.12, cellSize * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Red-tinted swallow bulge travelling down the body at 5 cells/s (Section 14.3)
  let tailPlumpScale = 1;
  if (tier >= 1 && !isDead && anim.bulgeStartMs > 0) {
    const bulgeIndex = ((nowMs - anim.bulgeStartMs) / 1000) * 5;
    if (bulgeIndex >= 0 && bulgeIndex < points.length - 1) {
      const idx = Math.floor(bulgeIndex);
      const frac = bulgeIndex - idx;
      const a = points[idx]!;
      const b = points[idx + 1]!;
      const bx = a.x + (b.x - a.x) * frac;
      const by = a.y + (b.y - a.y) * frac;
      const bulgeR = cellSize * 0.45;
      ctx.fillStyle = baseColor;
      ctx.beginPath();
      ctx.arc(bx, by, bulgeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 81, 72, 0.38)';
      ctx.beginPath();
      ctx.arc(bx, by, bulgeR * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(bx - bulgeR * 0.25, by - bulgeR * 0.25, bulgeR * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (bulgeIndex >= points.length - 1 && bulgeIndex < points.length + 0.6) {
      tailPlumpScale = 1.25; // Tail plump (Section 14.4)
    }
  }

  // Tapered tail tip (or second turquoise head "Gemi" in dos_bocas mode)
  const tailPt = points[points.length - 1]!;
  if (state.gameMode === 'dos_bocas') {
    ctx.fillStyle = '#2FC4B2';
    ctx.beginPath();
    ctx.arc(tailPt.x, tailPt.y, cellSize * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(tailPt.x - cellSize * 0.12, tailPt.y - cellSize * 0.1, cellSize * 0.1, 0, Math.PI * 2);
    ctx.arc(tailPt.x + cellSize * 0.12, tailPt.y - cellSize * 0.1, cellSize * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1B1340';
    ctx.beginPath();
    ctx.arc(tailPt.x - cellSize * 0.12, tailPt.y - cellSize * 0.1, cellSize * 0.05, 0, Math.PI * 2);
    ctx.arc(tailPt.x + cellSize * 0.12, tailPt.y - cellSize * 0.1, cellSize * 0.05, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.arc(tailPt.x, tailPt.y, cellSize * 0.21 * tailPlumpScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tailPlumpScale > 1 ? '#FFD23F' : palette.snakeHighlight;
    ctx.beginPath();
    ctx.arc(tailPt.x, tailPt.y, cellSize * 0.08 * tailPlumpScale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Crisp 55ms head rotation for snappy turns
  const rotElapsed = Math.min(1, Math.max(0, (nowMs - anim.angleStartMs) / 55));
  const easeRot = 1 - Math.pow(1 - rotElapsed, 3);
  const headAngle = anim.angleFrom + shortestAngleDelta(anim.angleFrom, anim.targetAngle) * easeRot;
  anim.headAngle = headAngle;

  const headPt = points[0]!;
  const headGridX = headPt.x / cellSize - 0.5;
  const headGridY = headPt.y / cellSize - 0.5;
  let nearestFood: Cell | null = state.food;
  let foodDist = 99;
  const checkEdible = (cand: Cell | null | undefined): void => {
    if (!cand) return;
    const d = Math.hypot(cand.x - headGridX, cand.y - headGridY);
    if (d < foodDist) {
      foodDist = d;
      nearestFood = cand;
    }
  };
  checkEdible(state.food);
  for (let i = 0; i < state.extraFoods.length; i++) checkEdible(state.extraFoods[i]);
  for (let i = 0; i < state.spellOrbs.length; i++) checkEdible(state.spellOrbs[i]);
  for (let i = 0; i < state.iceGems.length; i++) checkEdible(state.iceGems[i]);
  checkEdible(state.bonus?.cell);
  const isEating = tier >= 1 && nowMs < anim.eatUntilMs;
  const eatProgress = isEating ? Math.max(0, 1 - (nowMs - (anim.eatUntilMs - 250)) / 180) : 0;
  let approachingFood = false;
  if (nearestFood !== null && foodDist < 2.8) {
    const fdx = nearestFood.x - headGridX;
    const fdy = nearestFood.y - headGridY;
    const len = Math.hypot(fdx, fdy);
    const dot = len > 0.01 ? (fdx * Math.cos(headAngle) + fdy * Math.sin(headAngle)) / len : 1;
    approachingFood = dot >= -0.3 || foodDist <= 1.5;
  }
  const mouthOpen = !isDead
    ? isEating
      ? eatProgress * 0.85
      : approachingFood
        ? Math.max(0.28, Math.min(1, (2.8 - foodDist) / 1.45))
        : 0
    : 0;
  const idleMs = state.status === 'READY' ? nowMs - anim.lastMoveMs : 0;

  const expr = resolveChispaExpression({
    isDead,
    isEating,
    foodDist: Math.round(foodDist),
    score: state.score,
    bestScore: anim.bestScore,
    idleMs,
    hasFood: nearestFood !== null,
  });

  const recoilPx = isCrash
    ? computeHeadRecoil(deathElapsed, cellSize, crashReason, reducedMotion)
    : 0;
  const wobble = isCrash
    ? computeHeadWobble(deathElapsed, cellSize, crashReason, reducedMotion)
    : { angle: 0, perp: 0 };
  const squash = isCrash ? computeImpactSquash(deathElapsed, reducedMotion) : { sx: 1, sy: 1 };
  const headFlashAlpha = isCrash ? computeHeadFlashAlpha(deathElapsed, reducedMotion) : 0;
  const visualHeadX = headPt.x - Math.cos(headAngle) * recoilPx - Math.sin(headAngle) * wobble.perp;
  const visualHeadY = headPt.y - Math.sin(headAngle) * recoilPx + Math.cos(headAngle) * wobble.perp;

  const orbitStars = isConcussionActive
    ? computeConcussionStars({
        headCenterX: visualHeadX,
        headCenterY: visualHeadY,
        cellSize,
        boardWidthPx: anim.boardWidthPx ?? state.cols * cellSize,
        boardHeightPx: anim.boardHeightPx ?? state.rows * cellSize,
        elapsedMs: deathElapsed,
        reducedMotion,
      })
    : [];

  // Back pass for golden concussion stars behind head
  for (const star of orbitStars) {
    if (!star.inFront) {
      drawCartoonStar(
        ctx,
        star.x,
        star.y,
        star.radius,
        star.spin,
        star.alpha,
        palette.dizzyStar,
        palette.bonusShade,
      );
    }
  }

  ctx.save();
  ctx.translate(visualHeadX, visualHeadY);
  ctx.rotate(headAngle + wobble.angle);
  ctx.scale(squash.sx, squash.sy);

  const headRadius = cellSize * 0.56 * (isEating ? 1.08 : 1);

  // Forked tongue (0.35 cell, hidden while wide open biting fruit; soft sideways droop during daze)
  if (isConcussionActive && deathElapsed >= 150) {
    const droopWave = !reducedMotion && tier >= 1 ? Math.sin(nowMs * 0.013) * 0.22 : 0;
    ctx.save();
    ctx.globalAlpha = concussionAlpha;
    ctx.translate(headRadius * 0.42, cellSize * 0.28);
    ctx.rotate(1.05 + droopWave);
    ctx.strokeStyle = palette.tongue;
    ctx.lineWidth = Math.max(1.4, cellSize * 0.068);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cellSize * 0.2, 0);
    ctx.moveTo(cellSize * 0.2, 0);
    ctx.lineTo(cellSize * 0.26, -cellSize * 0.065);
    ctx.moveTo(cellSize * 0.2, 0);
    ctx.lineTo(cellSize * 0.26, cellSize * 0.065);
    ctx.stroke();
    ctx.restore();
  } else if (
    !isDead &&
    mouthOpen < 0.45 &&
    (expr === 'surprised' || (tier >= 1 && nowMs % 4800 < 240))
  ) {
    const tStart = headRadius * 0.78;
    const tEnd = tStart + cellSize * 0.35;
    const fork = cellSize * 0.1;
    ctx.strokeStyle = palette.tongue;
    ctx.lineWidth = Math.max(1.5, cellSize * 0.075);
    ctx.beginPath();
    ctx.moveTo(tStart, 0);
    ctx.lineTo(tEnd, 0);
    ctx.moveTo(tEnd, 0);
    ctx.lineTo(tEnd + fork, -fork);
    ctx.moveTo(tEnd, 0);
    ctx.lineTo(tEnd + fork, fork);
    ctx.stroke();
  }

  // Head shape + optional ears/horns (gatito, conejo, rana, dragon, alien) — preserve original appearance
  ctx.fillStyle = palette.snakeHead;
  if (cosmetics.head === 'gatito') {
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = palette.snakeHead;
      ctx.beginPath();
      ctx.moveTo(-headRadius * 0.1, side * headRadius * 0.55);
      ctx.lineTo(-headRadius * 0.55, side * headRadius * 1.15);
      ctx.lineTo(headRadius * 0.3, side * headRadius * 0.85);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FF9FB8';
      ctx.beginPath();
      ctx.moveTo(-headRadius * 0.12, side * headRadius * 0.65);
      ctx.lineTo(-headRadius * 0.42, side * headRadius * 1.02);
      ctx.lineTo(headRadius * 0.18, side * headRadius * 0.82);
      ctx.closePath();
      ctx.fill();
    }
  } else if (cosmetics.head === 'dragon') {
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(-headRadius * 0.15, side * headRadius * 0.5);
      ctx.quadraticCurveTo(
        -headRadius * 0.65,
        side * headRadius * 1.0,
        -headRadius * 0.45,
        side * headRadius * 1.18,
      );
      ctx.lineTo(headRadius * 0.15, side * headRadius * 0.78);
      ctx.closePath();
      ctx.fill();
    }
  } else if (cosmetics.head === 'rana') {
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = palette.snakeHead;
      ctx.beginPath();
      ctx.arc(-headRadius * 0.35, side * headRadius * 0.65, cellSize * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-headRadius * 0.35, side * headRadius * 0.65, cellSize * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.eyePupil;
      ctx.beginPath();
      ctx.arc(-headRadius * 0.35, side * headRadius * 0.65, cellSize * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cosmetics.head === 'conejo') {
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = palette.snakeHead;
      ctx.beginPath();
      ctx.ellipse(
        -headRadius * 0.35,
        side * headRadius * 0.98,
        headRadius * 0.55,
        headRadius * 0.22,
        side * 0.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.fillStyle = palette.snakeHighlight;
      ctx.beginPath();
      ctx.ellipse(
        -headRadius * 0.35,
        side * headRadius * 0.98,
        headRadius * 0.35,
        headRadius * 0.1,
        side * 0.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else if (cosmetics.head === 'alien') {
    ctx.strokeStyle = palette.snakeHead;
    ctx.lineWidth = Math.max(2, cellSize * 0.08);
    ctx.beginPath();
    ctx.moveTo(-headRadius * 0.2, 0);
    ctx.lineTo(-headRadius * 1.15, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-headRadius * 1.2, 0, cellSize * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = palette.snakeHead;
  ctx.beginPath();
  ctx.ellipse(0, 0, headRadius * 0.94, headRadius * 1.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm top-left rim glow + tapered forehead highlight stripe (master sheet)
  ctx.strokeStyle = 'rgba(255, 228, 184, 0.5)';
  ctx.lineWidth = Math.max(1.5, cellSize * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, headRadius * 0.92, Math.PI * 0.9, Math.PI * 1.55);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(-headRadius * 0.85, -cellSize * 0.11);
  ctx.lineTo(-headRadius * 0.85, cellSize * 0.11);
  ctx.lineTo(-headRadius * 0.15, cellSize * 0.03);
  ctx.lineTo(-headRadius * 0.15, -cellSize * 0.03);
  ctx.closePath();
  ctx.fill();

  // Brief soft impact flash over the head surface without replacing original colors or face features
  if (headFlashAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = headFlashAlpha;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 0, headRadius * 0.94, headRadius * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (expr === 'determined') {
    ctx.strokeStyle = '#FFD23F';
    ctx.lineWidth = Math.max(2, cellSize * 0.07);
    ctx.stroke();
  }

  // Active spell shield or chill aura around head
  if (!isDead && state.shieldTicks > 0) {
    ctx.strokeStyle = 'rgba(255, 201, 60, 0.85)';
    ctx.lineWidth = Math.max(2, cellSize * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, headRadius * 1.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (!isDead && state.freezeTicks > 0) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
    ctx.lineWidth = Math.max(2, cellSize * 0.075);
    ctx.beginPath();
    ctx.arc(0, 0, headRadius * 1.22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Mode costume headgear when user leaves accessory slot at 'ninguno'
  if (cosmetics.accessory === 'ninguno') {
    if (state.gameMode === 'portales') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = Math.max(1.5, cellSize * 0.06);
      ctx.beginPath();
      ctx.arc(0, 0, headRadius * 1.15, 0, Math.PI * 2);
      ctx.stroke();
    } else if (state.gameMode === 'bombas') {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(0, 0, headRadius * 0.92, Math.PI * 0.65, Math.PI * 1.35);
      ctx.fill();
    } else if (state.gameMode === 'fruta_magica') {
      ctx.fillStyle = '#312E81';
      ctx.beginPath();
      ctx.moveTo(-headRadius * 0.35, -headRadius * 0.5);
      ctx.lineTo(-headRadius * 1.25, 0);
      ctx.lineTo(-headRadius * 0.35, headRadius * 0.5);
      ctx.closePath();
      ctx.fill();
    } else if (state.gameMode === 'imanes') {
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = Math.max(2, cellSize * 0.08);
      ctx.beginPath();
      ctx.arc(-headRadius * 0.45, 0, headRadius * 0.42, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
    } else if (state.gameMode === 'hielo') {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -headRadius * 0.98, cellSize * 0.14, 0, Math.PI * 2);
      ctx.arc(0, headRadius * 0.98, cellSize * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Accessories (gafas, corona, gorro, lazo, bigote)
  if (cosmetics.accessory === 'corona') {
    ctx.fillStyle = '#FFC93C';
    ctx.beginPath();
    ctx.moveTo(-headRadius * 0.45, -headRadius * 0.55);
    ctx.lineTo(-headRadius * 0.85, -headRadius * 0.3);
    ctx.lineTo(-headRadius * 0.65, 0);
    ctx.lineTo(-headRadius * 0.85, headRadius * 0.3);
    ctx.lineTo(-headRadius * 0.45, headRadius * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (cosmetics.accessory === 'gorro') {
    ctx.fillStyle = '#FF6B57';
    ctx.beginPath();
    ctx.moveTo(-headRadius * 0.4, -headRadius * 0.45);
    ctx.lineTo(-headRadius * 1.25, 0);
    ctx.lineTo(-headRadius * 0.4, headRadius * 0.45);
    ctx.closePath();
    ctx.fill();
  } else if (cosmetics.accessory === 'lazo') {
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(-headRadius * 0.55, -headRadius * 0.45, cellSize * 0.14, 0, Math.PI * 2);
    ctx.arc(-headRadius * 0.55, -headRadius * 0.72, cellSize * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (cosmetics.accessory === 'gafas') {
    ctx.fillStyle = '#0C2423';
    ctx.fillRect(cellSize * 0.08, -cellSize * 0.34, cellSize * 0.24, cellSize * 0.26);
    ctx.fillRect(cellSize * 0.08, cellSize * 0.08, cellSize * 0.24, cellSize * 0.26);
    ctx.fillRect(cellSize * 0.16, -cellSize * 0.08, cellSize * 0.08, cellSize * 0.16);
  } else if (cosmetics.accessory === 'bigote') {
    ctx.fillStyle = '#4B2E1E';
    ctx.beginPath();
    ctx.ellipse(
      headRadius * 0.52,
      -cellSize * 0.1,
      cellSize * 0.07,
      cellSize * 0.15,
      0.3,
      0,
      Math.PI * 2,
    );
    ctx.ellipse(
      headRadius * 0.52,
      cellSize * 0.1,
      cellSize * 0.07,
      cellSize * 0.15,
      -0.3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Cheeks (0.10 x 0.06 cell, slightly rosier on concussion bump)
  ctx.fillStyle = isConcussionActive ? '#FF6B8A' : palette.cheek;
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.ellipse(
      cellSize * 0.04,
      side * cellSize * 0.32,
      cellSize * 0.06,
      cellSize * 0.1,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Eyes (0.17 cell radius, 0.20 forward, 0.20 each side)
  const eyeX = cellSize * 0.2;
  const eyeY = cellSize * 0.2;
  const eyeScale = cosmetics.eyes === 'grandes' ? 1.2 : 1;
  const eyeR = cellSize * 0.17 * eyeScale * (expr === 'surprised' ? 1.15 : 1);
  const isBlinking =
    tier >= 1 && !isDead && expr !== 'happy' && expr !== 'sleepy' && nowMs % 3800 < 120;

  // Pupil look offset in rotated head space (tracks nearest edible)
  let lookLocalX = 0.02 * cellSize;
  let lookLocalY = 0;
  if (nearestFood !== null && !isDead) {
    const dx = (nearestFood.x + 0.5) * cellSize - headPt.x;
    const dy = (nearestFood.y + 0.5) * cellSize - headPt.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.01) {
      const cos = Math.cos(-headAngle);
      const sin = Math.sin(-headAngle);
      const rx = (dx * cos - dy * sin) / len;
      const ry = (dx * sin + dy * cos) / len;
      lookLocalX = rx * cellSize * 0.065;
      lookLocalY = ry * cellSize * 0.065;
    }
  }

  for (const side of [-1, 1] as const) {
    const ey = side * eyeY;
    if (expr === 'dizzy') {
      if (isConcussionActive && !reducedMotion && deathElapsed < 130) {
        // Phase 1: squeezed ">-<" impact wince (0-130ms)
        ctx.strokeStyle = palette.eyePupil;
        ctx.lineWidth = Math.max(1.8, cellSize * 0.075);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(eyeX - eyeR * 0.55, ey - eyeR * 0.5 * side);
        ctx.lineTo(eyeX + eyeR * 0.45, ey);
        ctx.lineTo(eyeX - eyeR * 0.55, ey + eyeR * 0.5 * side);
        ctx.stroke();
      } else if (isConcussionActive) {
        // Phase 2: Wide white sockets with counter-revolving dizzy pupils that settle on fade-out
        const socketR = eyeR * 1.24;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#1B1340';
        ctx.lineWidth = Math.max(1.2, cellSize * 0.045);
        ctx.beginPath();
        ctx.arc(eyeX, ey, socketR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const orbitA =
          (reducedMotion ? side * 0.45 : side * deathElapsed * 0.0095) + (side > 0 ? Math.PI : 0);
        const orbitDist = socketR * (reducedMotion ? 0.22 : 0.42 * (0.35 + 0.65 * concussionAlpha));
        const px = eyeX + Math.cos(orbitA) * orbitDist;
        const py = ey + Math.sin(orbitA) * orbitDist;

        ctx.fillStyle = palette.eyePupil;
        ctx.beginPath();
        ctx.arc(px, py, socketR * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px + cellSize * 0.024, py - cellSize * 0.024, cellSize * 0.036, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Concussion faded out: calm, cute confused/recovered expression
        ctx.fillStyle = palette.eyeWhite;
        ctx.beginPath();
        ctx.arc(eyeX, ey, eyeR, 0, Math.PI * 2);
        ctx.fill();

        const pupilR = cellSize * (side < 0 ? 0.088 : 0.1);
        const lookInY = -side * cellSize * 0.035;
        ctx.fillStyle = palette.eyePupil;
        ctx.beginPath();
        ctx.arc(eyeX + cellSize * 0.02, ey + lookInY, pupilR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(
          eyeX + cellSize * 0.045,
          ey + lookInY - cellSize * 0.025,
          cellSize * 0.032,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    } else if (expr === 'happy' || cosmetics.eyes === 'carinosos') {
      ctx.strokeStyle = palette.eyePupil;
      ctx.lineWidth = Math.max(1.8, cellSize * 0.075);
      ctx.beginPath();
      ctx.arc(eyeX, ey, eyeR * 0.65, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    } else if (isBlinking || expr === 'sleepy' || cosmetics.eyes === 'dormilones') {
      ctx.strokeStyle = palette.eyePupil;
      ctx.lineWidth = Math.max(1.6, cellSize * 0.07);
      ctx.beginPath();
      ctx.moveTo(eyeX, ey - eyeR * 0.65);
      ctx.lineTo(eyeX, ey + eyeR * 0.65);
      ctx.stroke();
    } else if (cosmetics.eyes === 'estrellas') {
      ctx.fillStyle = '#FFC93C';
      ctx.beginPath();
      ctx.arc(eyeX, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.eyePupil;
      ctx.beginPath();
      ctx.arc(eyeX + lookLocalX * 0.5, ey + lookLocalY * 0.5, cellSize * 0.06, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = palette.eyeWhite;
      ctx.beginPath();
      ctx.arc(eyeX, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();

      const pupilR = cellSize * 0.095 * (expr === 'surprised' ? 0.72 : 1);
      ctx.fillStyle = palette.eyePupil;
      ctx.beginPath();
      ctx.arc(eyeX + lookLocalX, ey + lookLocalY, pupilR, 0, Math.PI * 2);
      ctx.fill();

      // White highlight dot (0.035 cell) at upper-right of pupil
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(
        eyeX + lookLocalX + cellSize * 0.03,
        ey + lookLocalY - cellSize * 0.03,
        cellSize * 0.035,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Determined or angry angled brow lid
      if (expr === 'determined' || cosmetics.eyes === 'enfadados') {
        ctx.fillStyle = palette.snakeHead;
        ctx.beginPath();
        ctx.moveTo(eyeX - eyeR, ey - eyeR * side);
        ctx.lineTo(eyeX - eyeR * 0.1, ey + eyeR * 0.2 * side);
        ctx.lineTo(eyeX - eyeR, ey + eyeR * side);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Two small nostril dots between eyes and mouth (master sheet)
  ctx.fillStyle = palette.snakeShade;
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.arc(
      headRadius * 0.4,
      side * cellSize * 0.055,
      Math.max(1.1, cellSize * 0.032),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Mouth (ω smile, wide open when 1 cell from food, pink-filled 'o' 2 cells away, lip-lick after eat)
  const isSeasick = state.poisonedUntilTick > state.tickCount;
  if (isSeasick && !isDead) {
    ctx.fillStyle = 'rgba(126, 217, 87, 0.42)';
    ctx.beginPath();
    ctx.arc(headRadius * 0.25, 0, headRadius * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isDead) {
    // Comic wavy dizzy mouth while dazed, calming to soft 'o' once stars fade out
    ctx.strokeStyle = palette.eyePupil;
    ctx.lineWidth = Math.max(1.5, cellSize * 0.055);
    ctx.lineCap = 'round';
    if (isConcussionActive) {
      ctx.beginPath();
      ctx.moveTo(headRadius * 0.56, -cellSize * 0.11);
      ctx.quadraticCurveTo(headRadius * 0.66, -cellSize * 0.04, headRadius * 0.56, 0);
      ctx.quadraticCurveTo(headRadius * 0.46, cellSize * 0.04, headRadius * 0.56, cellSize * 0.11);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FF6B8A';
      ctx.beginPath();
      ctx.ellipse(headRadius * 0.64, 0, cellSize * 0.075, cellSize * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (isConcussionActive && deathElapsed >= 130 && anim.deathReason !== 'self') {
      // Elastic rising cartoon concussion bump that fades cleanly with the stars
      const tBump = Math.min(1, (deathElapsed - 130) / 160);
      const lumpPop = tBump < 0.65 ? (tBump / 0.65) * 1.15 : 1.15 - ((tBump - 0.65) / 0.35) * 0.15;
      const throb =
        !reducedMotion && tier >= 1
          ? 1 + 0.1 * Math.max(0, Math.sin((deathElapsed - 130) * 0.015))
          : 1;
      const bumpX = -headRadius * 0.32;
      const bumpY = -headRadius * 0.84 * lumpPop;
      const bumpR = cellSize * 0.16 * lumpPop * throb;
      ctx.save();
      ctx.globalAlpha = concussionAlpha;
      ctx.fillStyle = '#F472B6';
      ctx.strokeStyle = '#1B1340';
      ctx.lineWidth = Math.max(1.1, cellSize * 0.036);
      ctx.beginPath();
      ctx.arc(bumpX, bumpY, bumpR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(bumpX - bumpR * 0.28, bumpY - bumpR * 0.28, bumpR * 0.27, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
    ctx.strokeStyle = palette.eyePupil;
    ctx.lineWidth = Math.max(1.5, cellSize * 0.058);
    ctx.lineCap = 'round';
    if (isSeasick) {
      ctx.beginPath();
      ctx.moveTo(headRadius * 0.56, -cellSize * 0.12);
      ctx.lineTo(headRadius * 0.64, -cellSize * 0.04);
      ctx.lineTo(headRadius * 0.56, cellSize * 0.04);
      ctx.lineTo(headRadius * 0.64, cellSize * 0.12);
      ctx.stroke();
    } else if (mouthOpen > 0.18) {
      // Smooth early mouth opening BEFORE eating (widening seamlessly on approach)
      const rMouth = cellSize * (0.09 + mouthOpen * 0.14);
      ctx.fillStyle = '#2A0E37';
      ctx.beginPath();
      ctx.arc(headRadius * 0.52, 0, rMouth, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FF6B8A';
      ctx.beginPath();
      ctx.arc(headRadius * 0.52, 0, rMouth * 0.52, -Math.PI * 0.38, Math.PI * 0.38);
      ctx.fill();
    } else if (expr === 'surprised') {
      ctx.fillStyle = '#FF6B8A';
      ctx.beginPath();
      ctx.ellipse(headRadius * 0.66, 0, cellSize * 0.08, cellSize * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expr === 'determined') {
      ctx.beginPath();
      ctx.moveTo(headRadius * 0.62, -cellSize * 0.08);
      ctx.lineTo(headRadius * 0.62, cellSize * 0.08);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(headRadius * 0.56, -cellSize * 0.045, cellSize * 0.055, -0.5, 0.9);
      ctx.arc(headRadius * 0.56, cellSize * 0.045, cellSize * 0.055, -0.9, 0.5);
      ctx.stroke();
    }
  }

  ctx.restore();

  // Front pass for orbiting golden cartoon stars + fading sparkles anchored to visual head
  if (isConcussionActive) {
    drawConcussionSparkles(
      ctx,
      visualHeadX,
      visualHeadY,
      cellSize,
      anim.boardWidthPx ?? state.cols * cellSize,
      anim.boardHeightPx ?? state.rows * cellSize,
      deathElapsed,
      concussionAlpha,
      reducedMotion,
    );
    for (const star of orbitStars) {
      if (star.inFront) {
        drawCartoonStar(
          ctx,
          star.x,
          star.y,
          star.radius,
          star.spin,
          star.alpha,
          palette.dizzyStar,
          palette.bonusShade,
        );
      }
    }
  }

  // Sleepy floating "z" (5s idle)
  if (expr === 'sleepy' && tier >= 1 && !reducedMotion) {
    const floatY = (nowMs % 1600) / 1600;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.round(cellSize * 0.42)}px sans-serif`;
    ctx.fillText('z', headPt.x + headRadius * 0.6, headPt.y - headRadius * (0.7 + floatY * 0.6));
  }
}
