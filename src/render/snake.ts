import { type Cell, type Direction, type GameState, type WallMode } from '../game/types';
import { type ThemePalette } from './themes';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface SnakeAnimState {
  prevHead: Cell | null;
  prevTail: Cell | null;
  eatUntilMs: number;
}

const DIR_VECTOR: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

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

/**
 * Computes cell-space points for the snake with only head and tail interpolated.
 */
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

/**
 * Splits a polyline into continuous sub-paths wherever a wrap-around jump occurs.
 */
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

function strokeSegments(
  ctx: CanvasRenderingContext2D,
  segments: readonly (readonly Point[])[],
  width: number,
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const seg of segments) {
    if (seg.length === 0) {
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(seg[0]!.x, seg[0]!.y);
    if (seg.length === 1) {
      ctx.lineTo(seg[0]!.x + 0.01, seg[0]!.y);
    } else {
      for (let i = 1; i < seg.length; i++) {
        ctx.lineTo(seg[i]!.x, seg[i]!.y);
      }
    }
    ctx.stroke();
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
  staticMotion: boolean,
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
  const bodyColor = isDead ? palette.snakeDead : palette.snakeBody;
  const bodyWidth = cellSize * 0.78;

  // Body & belly stripe
  strokeSegments(ctx, segments, bodyWidth, bodyColor);
  if (!isDead) {
    strokeSegments(ctx, segments, cellSize * 0.34, palette.snakeBelly);
  }

  // Tapered tail tip
  const tailPt = points[points.length - 1]!;
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(tailPt.x, tailPt.y, bodyWidth * 0.38, 0, Math.PI * 2);
  ctx.fill();

  // Head
  const headPt = points[0]!;
  const dirVec = DIR_VECTOR[state.dir];
  const perpX = -dirVec.y;
  const perpY = dirVec.x;

  const isEating = !staticMotion && nowMs < anim.eatUntilMs;
  const headScale = isEating ? 1.15 : 1;
  const headRadius = cellSize * 0.44 * headScale;

  // Tongue flick (idle every ~5s for 250ms, or when food is 1 cell away)
  const foodDist =
    state.food !== null
      ? Math.abs(state.food.x - state.snake[0]!.x) + Math.abs(state.food.y - state.snake[0]!.y)
      : 99;
  const idleFlick = !staticMotion && !isDead && nowMs % 5000 < 250;
  const nearFoodFlick = !staticMotion && !isDead && foodDist <= 1;
  if (idleFlick || nearFoodFlick) {
    const tongueStart = headRadius * 0.78;
    const tongueLen = cellSize * 0.34;
    const tx = headPt.x + dirVec.x * tongueStart;
    const ty = headPt.y + dirVec.y * tongueStart;
    const tipX = headPt.x + dirVec.x * (tongueStart + tongueLen);
    const tipY = headPt.y + dirVec.y * (tongueStart + tongueLen);
    const fork = cellSize * 0.11;

    ctx.strokeStyle = palette.tongue;
    ctx.lineWidth = Math.max(1.5, cellSize * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tipX, tipY);
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + dirVec.x * fork + perpX * fork, tipY + dirVec.y * fork + perpY * fork);
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + dirVec.x * fork - perpX * fork, tipY + dirVec.y * fork - perpY * fork);
    ctx.stroke();
  }

  // Head circle
  ctx.fillStyle = isDead ? palette.snakeDead : palette.snakeHead;
  ctx.beginPath();
  ctx.arc(headPt.x, headPt.y, headRadius, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  const eyeForward = headRadius * 0.28;
  const eyeSpread = headRadius * 0.48;
  const eyeR = Math.max(2.2, cellSize * 0.13);
  const isBlinking = !staticMotion && !isDead && nowMs % 3800 < 120;

  let lookX = dirVec.x * eyeR * 0.35;
  let lookY = dirVec.y * eyeR * 0.35;
  if (state.food !== null && !isDead) {
    const fx = (state.food.x + 0.5) * cellSize - headPt.x;
    const fy = (state.food.y + 0.5) * cellSize - headPt.y;
    const len = Math.hypot(fx, fy);
    if (len > 0.001) {
      lookX = (fx / len) * eyeR * 0.38;
      lookY = (fy / len) * eyeR * 0.38;
    }
  }

  for (const side of [-1, 1] as const) {
    const ex = headPt.x + dirVec.x * eyeForward + perpX * eyeSpread * side;
    const ey = headPt.y + dirVec.y * eyeForward + perpY * eyeSpread * side;

    if (isDead) {
      ctx.strokeStyle = palette.eyePupil;
      ctx.lineWidth = Math.max(1.5, cellSize * 0.07);
      const xr = eyeR * 0.55;
      ctx.beginPath();
      ctx.moveTo(ex - xr, ey - xr);
      ctx.lineTo(ex + xr, ey + xr);
      ctx.moveTo(ex + xr, ey - xr);
      ctx.lineTo(ex - xr, ey + xr);
      ctx.stroke();
    } else if (isEating) {
      ctx.strokeStyle = palette.eyePupil;
      ctx.lineWidth = Math.max(1.6, cellSize * 0.08);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + eyeR * 0.15, eyeR * 0.72, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (isBlinking) {
      ctx.strokeStyle = palette.eyePupil;
      ctx.lineWidth = Math.max(1.5, cellSize * 0.07);
      ctx.beginPath();
      ctx.moveTo(ex - eyeR * 0.7, ey);
      ctx.lineTo(ex + eyeR * 0.7, ey);
      ctx.stroke();
    } else {
      ctx.fillStyle = palette.eyeWhite;
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.eyePupil;
      ctx.beginPath();
      ctx.arc(ex + lookX, ey + lookY, eyeR * 0.54, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dizzy stars on game over
  if (isDead && !staticMotion) {
    const orbitR = headRadius * 1.15;
    const baseAngle = nowMs * 0.006;
    ctx.fillStyle = palette.dizzyStar;
    for (let i = 0; i < 3; i++) {
      const angle = baseAngle + (i * Math.PI * 2) / 3;
      const sx = headPt.x + Math.cos(angle) * orbitR;
      const sy = headPt.y - headRadius * 0.65 + Math.sin(angle) * (orbitR * 0.35);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2, cellSize * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
