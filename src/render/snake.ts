import { type SelectedCosmetics, DEFAULT_COSMETICS } from '../cosmetics/catalog';
import { type Cell, type Direction, type GameState, type WallMode } from '../game/types';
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
  const slitherAmp = tier >= 2 && state.status === 'PLAYING' ? cellSize * 0.04 : 0;

  // White flash during the first 80ms of death (ANI-08)
  const deathElapsed = isDead ? nowMs - anim.deathStartMs : 999;
  const isDeathFlash = isDead && deathElapsed < 80;
  const baseColor = isDeathFlash ? '#FFFFFF' : isDead ? palette.snakeDead : palette.snakeBody;
  const isGhost = state.gameMode === 'fantasma';

  ctx.save();
  if (isGhost) {
    ctx.globalAlpha = 0.55;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Stroke 1: soft shadow (offset +0.10 cell down and right, width 0.80)
  traceRoundedSegments(
    ctx,
    segments,
    cornerRadius,
    cellSize * 0.1,
    cellSize * 0.1,
    slitherAmp,
    nowMs,
  );
  ctx.strokeStyle = 'rgba(12, 36, 35, 0.18)';
  ctx.lineWidth = cellSize * 0.8;
  ctx.stroke();

  // Stroke 2: base color (width 0.78)
  traceRoundedSegments(ctx, segments, cornerRadius, 0, 0, slitherAmp, nowMs);
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = cellSize * 0.78;
  ctx.stroke();

  // Pattern overlays (rayas, lunares, escamas, degradado, camuflaje)
  if (!isDead && cosmetics.pattern !== 'liso') {
    ctx.save();
    if (cosmetics.pattern === 'rayas') {
      ctx.setLineDash([cellSize * 0.28, cellSize * 0.34]);
      ctx.strokeStyle = palette.snakeShade;
      ctx.lineWidth = cellSize * 0.68;
      traceRoundedSegments(ctx, segments, cornerRadius, 0, 0, slitherAmp, nowMs);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (cosmetics.pattern === 'degradado') {
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = palette.snakeHighlight;
      ctx.lineWidth = cellSize * 0.62;
      traceRoundedSegments(ctx, segments, cornerRadius, 0, 0, slitherAmp, nowMs);
      ctx.stroke();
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

  // Stroke 3: highlight stripe (highlight at 60%, width 0.28, offset -0.10 cell up and left)
  if (!isDead) {
    ctx.save();
    ctx.globalAlpha = isGhost ? 0.35 : 0.6;
    traceRoundedSegments(
      ctx,
      segments,
      cornerRadius,
      -cellSize * 0.1,
      -cellSize * 0.1,
      slitherAmp,
      nowMs,
    );
    ctx.strokeStyle = palette.snakeHighlight;
    ctx.lineWidth = cellSize * 0.28;
    ctx.stroke();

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
  }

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
  if (state.gameMode === 'dos_bocas' && !isDead) {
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
    if (!isDead) {
      ctx.fillStyle = tailPlumpScale > 1 ? '#FFD23F' : palette.snakeHighlight;
      ctx.beginPath();
      ctx.arc(tailPt.x, tailPt.y, cellSize * 0.08 * tailPlumpScale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Smooth 120ms head rotation
  const rotElapsed = Math.min(1, Math.max(0, (nowMs - anim.angleStartMs) / 120));
  const easeRot = 1 - Math.pow(1 - rotElapsed, 3);
  const headAngle = anim.angleFrom + shortestAngleDelta(anim.angleFrom, anim.targetAngle) * easeRot;
  anim.headAngle = headAngle;

  const headPt = points[0]!;
  const foodDist =
    state.food !== null
      ? Math.abs(state.food.x - state.snake[0]!.x) + Math.abs(state.food.y - state.snake[0]!.y)
      : 99;
  const isEating = tier >= 1 && nowMs < anim.eatUntilMs;
  const idleMs = state.status === 'READY' ? nowMs - anim.lastMoveMs : 0;

  const expr = resolveChispaExpression({
    isDead,
    isEating,
    foodDist,
    score: state.score,
    bestScore: anim.bestScore,
    idleMs,
    hasFood: state.food !== null,
  });

  ctx.save();
  ctx.translate(headPt.x, headPt.y);
  ctx.rotate(headAngle);

  const headRadius = cellSize * 0.56 * (isEating ? 1.08 : 1);

  // Forked tongue (0.35 cell)
  if (!isDead && (expr === 'surprised' || (tier >= 1 && nowMs % 4800 < 240))) {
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

  // Head shape + optional ears/horns (gatito, conejo, rana, dragon, alien)
  ctx.fillStyle = isDeathFlash ? '#FFFFFF' : isDead ? palette.snakeDead : palette.snakeHead;
  if (!isDead && cosmetics.head === 'gatito') {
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
  } else if (!isDead && cosmetics.head === 'dragon') {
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
  } else if (!isDead && cosmetics.head === 'rana') {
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
  } else if (!isDead && cosmetics.head === 'conejo') {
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
  } else if (!isDead && cosmetics.head === 'alien') {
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

  ctx.beginPath();
  ctx.ellipse(0, 0, headRadius * 0.94, headRadius * 1.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm top-left rim glow + tapered forehead highlight stripe (master sheet)
  if (!isDead) {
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
  if (!isDead && cosmetics.accessory === 'ninguno') {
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
  if (!isDead && cosmetics.accessory === 'corona') {
    ctx.fillStyle = '#FFC93C';
    ctx.beginPath();
    ctx.moveTo(-headRadius * 0.45, -headRadius * 0.55);
    ctx.lineTo(-headRadius * 0.85, -headRadius * 0.3);
    ctx.lineTo(-headRadius * 0.65, 0);
    ctx.lineTo(-headRadius * 0.85, headRadius * 0.3);
    ctx.lineTo(-headRadius * 0.45, headRadius * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (!isDead && cosmetics.accessory === 'gorro') {
    ctx.fillStyle = '#FF6B57';
    ctx.beginPath();
    ctx.moveTo(-headRadius * 0.4, -headRadius * 0.45);
    ctx.lineTo(-headRadius * 1.25, 0);
    ctx.lineTo(-headRadius * 0.4, headRadius * 0.45);
    ctx.closePath();
    ctx.fill();
  } else if (!isDead && cosmetics.accessory === 'lazo') {
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(-headRadius * 0.55, -headRadius * 0.45, cellSize * 0.14, 0, Math.PI * 2);
    ctx.arc(-headRadius * 0.55, -headRadius * 0.72, cellSize * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (!isDead && cosmetics.accessory === 'gafas') {
    ctx.fillStyle = '#0C2423';
    ctx.fillRect(cellSize * 0.08, -cellSize * 0.34, cellSize * 0.24, cellSize * 0.26);
    ctx.fillRect(cellSize * 0.08, cellSize * 0.08, cellSize * 0.24, cellSize * 0.26);
    ctx.fillRect(cellSize * 0.16, -cellSize * 0.08, cellSize * 0.08, cellSize * 0.16);
  } else if (!isDead && cosmetics.accessory === 'bigote') {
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

  // Cheeks (0.10 x 0.06 cell, #FF9FB8 at 80%, just behind eyes)
  if (!isDead) {
    ctx.fillStyle = palette.cheek;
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
  }

  // Eyes (0.17 cell radius, 0.20 forward, 0.20 each side)
  const eyeX = cellSize * 0.2;
  const eyeY = cellSize * 0.2;
  const eyeScale = cosmetics.eyes === 'grandes' ? 1.2 : 1;
  const eyeR = cellSize * 0.17 * eyeScale * (expr === 'surprised' ? 1.15 : 1);
  const isBlinking =
    tier >= 1 && !isDead && expr !== 'happy' && expr !== 'sleepy' && nowMs % 3800 < 120;

  // Pupil look offset in rotated head space
  let lookLocalX = 0.02 * cellSize;
  let lookLocalY = 0;
  if (state.food !== null && !isDead) {
    const dx = (state.food.x + 0.5) * cellSize - headPt.x;
    const dy = (state.food.y + 0.5) * cellSize - headPt.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.01) {
      const cos = Math.cos(-headAngle);
      const sin = Math.sin(-headAngle);
      const rx = (dx * cos - dy * sin) / len;
      const ry = (dx * sin + dy * cos) / len;
      lookLocalX = rx * cellSize * 0.06;
      lookLocalY = ry * cellSize * 0.06;
    }
  }

  for (const side of [-1, 1] as const) {
    const ey = side * eyeY;
    if (expr === 'dizzy') {
      ctx.strokeStyle = palette.eyePupil;
      ctx.lineWidth = Math.max(1.4, cellSize * 0.055);
      ctx.beginPath();
      ctx.arc(eyeX, ey, eyeR * 0.62, 0, Math.PI * 1.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(eyeX, ey, eyeR * 0.28, Math.PI * 0.3, Math.PI * 1.9);
      ctx.stroke();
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
  if (!isDead) {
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
    } else if (foodDist === 1 && !isEating) {
      // Wide open mouth right before biting (Section 14.1 #3 + snake.es behavior)
      ctx.fillStyle = '#1B1340';
      ctx.beginPath();
      ctx.arc(headRadius * 0.58, 0, cellSize * 0.18, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.closePath();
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

  // Sleepy floating "z" (5s idle) or Dizzy circling stars (game over)
  if (expr === 'sleepy' && tier >= 1) {
    const floatY = (nowMs % 1600) / 1600;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.round(cellSize * 0.42)}px sans-serif`;
    ctx.fillText('z', headPt.x + headRadius * 0.6, headPt.y - headRadius * (0.7 + floatY * 0.6));
  } else if (isDead && tier >= 1) {
    const orbitR = headRadius * 1.15;
    const baseAngle = nowMs * 0.006;
    ctx.fillStyle = palette.dizzyStar;
    for (let i = 0; i < 3; i++) {
      const a = baseAngle + (i * Math.PI * 2) / 3;
      const sx = headPt.x + Math.cos(a) * orbitR;
      const sy = headPt.y - headRadius * 0.75 + Math.sin(a) * (orbitR * 0.35);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2.2, cellSize * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
