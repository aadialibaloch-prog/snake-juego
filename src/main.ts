import { createFixedLoop } from './game/loop';
import { createGameState, startGame, stepTick } from './game/state';
import { createRenderer } from './render/renderer';

const canvas = document.getElementById('board');
if (canvas instanceof HTMLCanvasElement) {
  const state = createGameState();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = createRenderer(canvas, { themeId: 'pradera', reducedMotion });
  renderer.resize(window.innerWidth, state);

  window.addEventListener('resize', () => {
    renderer.resize(window.innerWidth, state);
  });

  const loop = createFixedLoop(
    () => {
      renderer.capturePrevPositions(state);
      const events = stepTick(state);
      renderer.handleEvents(events, state, performance.now());
    },
    (alpha) => {
      renderer.render(state, alpha, performance.now());
    },
    () => state.tickMs,
    () => state.status === 'PLAYING',
  );

  let rafId = 0;
  const frame = (now: number): void => {
    if (state.status === 'READY') {
      renderer.render(state, 0, now);
    } else if (state.status === 'PLAYING') {
      loop.onFrame(now);
    } else {
      renderer.render(state, 0, now);
    }

    if (!document.hidden && (state.status === 'READY' || state.status === 'PLAYING')) {
      rafId = window.requestAnimationFrame(frame);
    } else {
      rafId = 0;
    }
  };

  const ensureRaf = (): void => {
    if (rafId === 0 && !document.hidden) {
      rafId = window.requestAnimationFrame(frame);
    }
  };

  canvas.addEventListener('click', () => {
    if (state.status === 'READY') {
      const events = startGame(state);
      renderer.handleEvents(events, state, performance.now());
      loop.reset();
      ensureRaf();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      loop.reset();
      ensureRaf();
    }
  });

  ensureRaf();
}
