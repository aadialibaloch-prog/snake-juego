import { describe, expect, it, vi } from 'vitest';
import { createGameState } from '../../src/game/state';
import {
  computeCollisionPoint,
  computeConcussionAlpha,
  computeConcussionStars,
  computeHeadFlashAlpha,
  computeHeadRecoil,
  computeHeadWobble,
  computeImpactSquash,
  computeScreenShake,
  CONCUSSION_FADE_MS,
  CONCUSSION_IMPACT_MS,
  CONCUSSION_SHAKE_SELF_MS,
  CONCUSSION_SHAKE_WALL_MS,
  CONCUSSION_STAR_COUNT,
  CONCUSSION_STARS_ACTIVE_MS,
  CONCUSSION_TOTAL_MS,
  CONCUSSION_WOBBLE_END_MS,
  CONCUSSION_WOBBLE_START_MS,
  drawCartoonStar,
  drawCollisionBurst,
  drawConcussionSparkles,
  isCrashReason,
} from '../../src/render/concussion';
import { createRenderer } from '../../src/render/renderer';
import { THEMES } from '../../src/render/themes';

function createMockCanvas() {
  const ops: string[] = [];
  const ctx = {
    save: vi.fn(() => ops.push('save')),
    restore: vi.fn(() => ops.push('restore')),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    roundRect: vi.fn(),
    rect: vi.fn(),
    fill: vi.fn(() => ops.push('fill')),
    stroke: vi.fn(() => ops.push('stroke')),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    drawImage: vi.fn(),
    setLineDash: vi.fn(),
    setTransform: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    font: '',
    textAlign: 'left',
  } as unknown as CanvasRenderingContext2D;

  const canvas = {
    width: 0,
    height: 0,
    style: { width: '', height: '' },
    getContext: vi.fn(() => ctx),
  } as unknown as HTMLCanvasElement;

  return { canvas, ctx, ops };
}

describe('concussion VFX', () => {
  it('enforces Section 3 timing ranges across impact, shake, wobble, stars, and fade', () => {
    expect(CONCUSSION_IMPACT_MS).toBe(150);
    expect(CONCUSSION_SHAKE_SELF_MS).toBeGreaterThanOrEqual(150);
    expect(CONCUSSION_SHAKE_SELF_MS).toBeLessThanOrEqual(250);
    expect(CONCUSSION_SHAKE_WALL_MS).toBeGreaterThanOrEqual(150);
    expect(CONCUSSION_SHAKE_WALL_MS).toBeLessThanOrEqual(250);
    const wobbleDuration = CONCUSSION_WOBBLE_END_MS - CONCUSSION_WOBBLE_START_MS;
    expect(wobbleDuration).toBeGreaterThanOrEqual(300);
    expect(wobbleDuration).toBeLessThanOrEqual(800);
    expect(CONCUSSION_TOTAL_MS).toBeGreaterThanOrEqual(1500);
    expect(CONCUSSION_TOTAL_MS).toBeLessThanOrEqual(2000);
    expect(CONCUSSION_FADE_MS).toBe(300);
    expect(CONCUSSION_STAR_COUNT).toBeGreaterThanOrEqual(3);
    expect(CONCUSSION_STAR_COUNT).toBeLessThanOrEqual(5);
  });

  it('distinguishes physical crash collisions from timer expiry', () => {
    expect(isCrashReason('wall')).toBe(true);
    expect(isCrashReason('self')).toBe(true);
    expect(isCrashReason('obstacle')).toBe(true);
    expect(isCrashReason('time')).toBe(false);
    expect(isCrashReason(undefined)).toBe(false);
  });

  it('computes collision contact points clamped inside board boundaries', () => {
    const wallRight = computeCollisionPoint({ x: 14, y: 7 }, 'right', 15, 15, 30);
    expect(wallRight.x).toBeGreaterThan(14 * 30);
    expect(wallRight.x).toBeLessThanOrEqual(15 * 30 - 30 * 0.14);
    expect(wallRight.y).toBeCloseTo(7.5 * 30);

    const wallUp = computeCollisionPoint({ x: 5, y: 0 }, 'up', 15, 15, 30);
    expect(wallUp.y).toBeGreaterThanOrEqual(30 * 0.14);
    expect(wallUp.x).toBeCloseTo(5.5 * 30);
  });

  it('animates squash-and-stretch, backward recoil, head flash, shake, and wobble smoothly', () => {
    const sqPeak = computeImpactSquash(55, false);
    expect(sqPeak.sx).toBeLessThan(1);
    expect(sqPeak.sy).toBeGreaterThan(1);
    const sqRebound = computeImpactSquash(115, false);
    expect(sqRebound.sx).toBeGreaterThan(1);
    expect(computeImpactSquash(160, false)).toEqual({ sx: 1, sy: 1 });

    expect(computeHeadRecoil(50, 30, 'wall', false)).toBeGreaterThan(3);
    expect(computeHeadRecoil(50, 30, 'wall', false)).toBeGreaterThan(
      computeHeadRecoil(50, 30, 'self', false),
    );
    expect(computeHeadRecoil(CONCUSSION_WOBBLE_END_MS, 30, 'wall', false)).toBe(0);

    expect(computeHeadFlashAlpha(25, false)).toBeGreaterThan(0.5);
    expect(computeHeadFlashAlpha(130, false)).toBe(0);

    const shakeActive = computeScreenShake(60, 'wall', false);
    expect(Math.hypot(shakeActive.x, shakeActive.y)).toBeGreaterThan(0.5);
    expect(computeScreenShake(CONCUSSION_SHAKE_WALL_MS, 'wall', false)).toEqual({ x: 0, y: 0 });
    expect(computeScreenShake(CONCUSSION_SHAKE_SELF_MS, 'self', false)).toEqual({ x: 0, y: 0 });

    const wobbleMid = computeHeadWobble(260, 30, 'obstacle', false);
    expect(Math.abs(wobbleMid.angle)).toBeGreaterThan(0.01);
    expect(computeHeadWobble(50, 30, 'obstacle', false)).toEqual({ angle: 0, perp: 0 });
    expect(computeHeadWobble(CONCUSSION_WOBBLE_END_MS, 30, 'obstacle', false)).toEqual({
      angle: 0,
      perp: 0,
    });
  });

  it('orbits 4 golden stars around the head in an ellipse with 300ms smooth fade-out', () => {
    const tEarly = computeConcussionStars({
      headCenterX: 200,
      headCenterY: 200,
      cellSize: 30,
      boardWidthPx: 450,
      boardHeightPx: 450,
      elapsedMs: 500,
      reducedMotion: false,
    });
    const tLater = computeConcussionStars({
      headCenterX: 260,
      headCenterY: 210,
      cellSize: 30,
      boardWidthPx: 450,
      boardHeightPx: 450,
      elapsedMs: 700,
      reducedMotion: false,
    });

    expect(tEarly).toHaveLength(4);
    expect(tEarly.some((s) => s.inFront)).toBe(true);
    expect(tEarly.some((s) => !s.inFront)).toBe(true);
    expect(tEarly[0]!.alpha).toBeGreaterThan(0.7);
    expect(tLater[0]!.x).not.toBeCloseTo(tEarly[0]!.x);

    // Stars stay completely inside board boundaries even on outer right/top wall impacts
    const rightEdgeStars = computeConcussionStars({
      headCenterX: 14.5 * 30,
      headCenterY: 0.5 * 30,
      cellSize: 30,
      boardWidthPx: 450,
      boardHeightPx: 450,
      elapsedMs: 420,
      reducedMotion: false,
    });
    for (const s of rightEdgeStars) {
      expect(s.x - s.radius).toBeGreaterThanOrEqual(-0.5);
      expect(s.x + s.radius).toBeLessThanOrEqual(450.5);
      expect(s.y - s.radius).toBeGreaterThanOrEqual(-0.5);
    }

    expect(computeConcussionAlpha(CONCUSSION_STARS_ACTIVE_MS)).toBe(1);
    const midFade = computeConcussionAlpha(CONCUSSION_STARS_ACTIVE_MS + 150);
    expect(midFade).toBeGreaterThan(0.3);
    expect(midFade).toBeLessThan(0.9);
    expect(computeConcussionAlpha(CONCUSSION_TOTAL_MS)).toBe(0);
    expect(
      computeConcussionStars({
        headCenterX: 200,
        headCenterY: 200,
        cellSize: 30,
        boardWidthPx: 450,
        boardHeightPx: 450,
        elapsedMs: CONCUSSION_TOTAL_MS + 10,
        reducedMotion: false,
      }),
    ).toEqual([]);
  });

  it('respects reduced-motion preference across all impact and star helpers', () => {
    expect(computeScreenShake(40, 'wall', true)).toEqual({ x: 0, y: 0 });
    expect(computeImpactSquash(40, true)).toEqual({ sx: 1, sy: 1 });
    expect(computeHeadRecoil(40, 30, 'wall', true)).toBe(0);
    expect(computeHeadFlashAlpha(25, true)).toBe(0);
    expect(computeHeadWobble(260, 30, 'wall', true)).toEqual({ angle: 0, perp: 0 });

    const reducedA = computeConcussionStars({
      headCenterX: 200,
      headCenterY: 200,
      cellSize: 30,
      boardWidthPx: 450,
      boardHeightPx: 450,
      elapsedMs: 400,
      reducedMotion: true,
    });
    const reducedB = computeConcussionStars({
      headCenterX: 200,
      headCenterY: 200,
      cellSize: 30,
      boardWidthPx: 450,
      boardHeightPx: 450,
      elapsedMs: 900,
      reducedMotion: true,
    });
    expect(reducedA).toHaveLength(2);
    expect(reducedA[0]!.x).toBeCloseTo(reducedB[0]!.x);
  });

  it('renders burst, stars, and sparkles safely onto Canvas 2D without throwing', () => {
    const { ctx, ops } = createMockCanvas();
    drawCollisionBurst(ctx, 100, 100, 0, 50, 28, false, THEMES.laguna);
    drawCartoonStar(ctx, 120, 80, 6, 0.2, 0.9, '#FFD23F', '#F2A900');
    drawConcussionSparkles(ctx, 120, 90, 28, 420, 420, 400, 0.9, false);
    expect(ops.length).toBeGreaterThan(0);
  });

  it('prevents duplicate concussion activation and resets cleanly on restart', () => {
    const mockSurface = createMockCanvas();
    const { canvas, ctx } = createMockCanvas();
    vi.stubGlobal('document', {
      createElement: () => mockSurface.canvas,
    });
    vi.stubGlobal('window', {
      devicePixelRatio: 1,
      innerHeight: 800,
    });

    try {
      const renderer = createRenderer(canvas, { themeId: 'laguna', reducedMotion: false });
      const state = createGameState({ cols: 15, rows: 15, seed: 1 });
      renderer.resize(500, state, 800);

      // Simulate physical wall collision at t = 1000ms
      state.status = 'GAME_OVER';
      renderer.handleEvents([{ type: 'game_over', score: 3, reason: 'wall' }], state, 1000);
      renderer.render(state, 0, 1050);

      const translateCalls = (ctx.translate as ReturnType<typeof vi.fn>).mock.calls;
      const hadShakeAt50ms = translateCalls.some(([x, y]) => {
        const nx = Number(x);
        const ny = Number(y);
        return Math.abs(nx) > 0 && Math.abs(nx) < 10 && Math.abs(ny) < 10;
      });
      expect(hadShakeAt50ms).toBe(true);

      // Duplicate game_over at 1400ms must be ignored so stars still finish fading at t = 1000 + CONCUSSION_TOTAL_MS
      renderer.handleEvents([{ type: 'game_over', score: 3, reason: 'obstacle' }], state, 1400);
      const fillMock = ctx.fill as ReturnType<typeof vi.fn>;
      fillMock.mockClear();
      renderer.render(state, 0, 1000 + CONCUSSION_TOTAL_MS);
      const drawsAfterExpiry = fillMock.mock.calls.length;

      fillMock.mockClear();
      renderer.render(state, 0, 1500);
      const drawsDuringOrbit = fillMock.mock.calls.length;
      expect(drawsDuringOrbit).toBeGreaterThan(drawsAfterExpiry);

      // Time-out does not activate golden concussion stars
      state.status = 'PLAYING';
      renderer.handleEvents([{ type: 'start' }], state, 4000);
      state.status = 'GAME_OVER';
      renderer.handleEvents([{ type: 'game_over', score: 5, reason: 'time' }], state, 4500);
      fillMock.mockClear();
      renderer.render(state, 0, 4800);
      const drawsOnTimeout = fillMock.mock.calls.length;
      expect(drawsOnTimeout).toBe(drawsAfterExpiry);

      // Restart and explicit cleanup reset concussion state cleanly
      state.status = 'PLAYING';
      renderer.handleEvents([{ type: 'start' }], state, 5000);
      renderer.clearEffects();
      expect(state.snake[0]).toEqual({ x: 4, y: 7 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
