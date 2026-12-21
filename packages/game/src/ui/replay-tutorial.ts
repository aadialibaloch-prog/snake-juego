import { getModeMeta } from '../game/modes';
import { type GameReplayRecord, loadLastReplay } from '../game/replay';
import { queueInput, startGame, stepTick, createGameState } from '../game/state';
import { MAP_DIMENSIONS } from '../game/types';
import { createRenderer } from '../render/renderer';

function buildReplayPanel(): {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  statusEl: HTMLElement;
  playPauseBtn: HTMLButtonElement;
  restartBtn: HTMLButtonElement;
  speedBtn: HTMLButtonElement;
  exitBtn: HTMLButtonElement;
} {
  const root = document.createElement('section');
  root.className = 'replay-tutorial-modal';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Repetición de la última partida');
  root.innerHTML = `
    <div class="rt-header">
      <h2>Ver última partida</h2>
      <button type="button" class="secondary-cta" data-rt="exit">Salir</button>
    </div>
    <p class="rt-status" data-rt="status" role="status" aria-live="polite"></p>
    <canvas class="rt-canvas" data-rt="canvas" width="420" height="420" role="img" aria-label="Tablero de repetición"></canvas>
    <div class="rt-controls">
      <button type="button" class="primary-cta" data-rt="toggle">Pausar</button>
      <button type="button" class="secondary-cta" data-rt="restart">Reiniciar</button>
      <button type="button" class="secondary-cta" data-rt="speed">Velocidad: 1×</button>
    </div>
  `;
  return {
    root,
    canvas: root.querySelector<HTMLCanvasElement>('[data-rt="canvas"]')!,
    statusEl: root.querySelector<HTMLElement>('[data-rt="status"]')!,
    playPauseBtn: root.querySelector<HTMLButtonElement>('[data-rt="toggle"]')!,
    restartBtn: root.querySelector<HTMLButtonElement>('[data-rt="restart"]')!,
    speedBtn: root.querySelector<HTMLButtonElement>('[data-rt="speed"]')!,
    exitBtn: root.querySelector<HTMLButtonElement>('[data-rt="exit"]')!,
  };
}

export function openLastGameReplay(host: HTMLElement): () => void {
  const record: GameReplayRecord | null = loadLastReplay();
  const ui = buildReplayPanel();
  host.appendChild(ui.root);

  if (!record) {
    ui.statusEl.textContent =
      'No hay ninguna repetición compatible guardada o la versión anterior no es compatible.';
    ui.playPauseBtn.disabled = true;
    ui.restartBtn.disabled = true;
    ui.speedBtn.disabled = true;
    const close = () => ui.root.remove();
    ui.exitBtn.addEventListener('click', close);
    return close;
  }

  const meta = getModeMeta(record.gameMode);
  const dims = MAP_DIMENSIONS[record.mapSize];
  let paused = false;
  let speedMult = 1;
  let timerId = 0;

  let state = createGameState({
    cols: dims.cols,
    rows: dims.rows,
    mode: record.mode,
    gameMode: record.gameMode,
    foodCount: record.foodCount,
    difficulty: record.difficulty,
    seed: record.seed,
  });
  let inputCursor = 0;
  const renderer = createRenderer(ui.canvas, { themeId: meta.defaultEnv, reducedMotion: false });
  renderer.resize(420, state, 420);

  const initReplay = () => {
    window.clearInterval(timerId);
    state = createGameState({
      cols: dims.cols,
      rows: dims.rows,
      mode: record.mode,
      gameMode: record.gameMode,
      foodCount: record.foodCount,
      difficulty: record.difficulty,
      seed: record.seed,
    });
    inputCursor = 0;
    startGame(state);
    paused = false;
    ui.playPauseBtn.textContent = 'Pausar';
    ui.statusEl.textContent = `Modo: ${meta.name} · Semilla #${record.seed} · Puntos: 0`;
    renderer.render(state, 0, performance.now());
    scheduleLoop();
  };

  const stepReplay = () => {
    if (paused || state.status !== 'PLAYING') return;
    while (
      inputCursor < record.inputs.length &&
      record.inputs[inputCursor]!.tick <= state.tickCount
    ) {
      queueInput(state, record.inputs[inputCursor]!.dir);
      inputCursor += 1;
    }
    stepTick(state);
    renderer.render(state, 0, performance.now());
    const afterStatus = state.status as string;
    if (afterStatus === 'GAME_OVER' || afterStatus === 'WON') {
      window.clearInterval(timerId);
      const mismatchNote =
        state.score !== record.score
          ? ` (grabación parcial: ${state.score} vs ${record.score} pts)`
          : '';
      ui.statusEl.textContent = `Repetición finalizada · ${meta.name} · Puntos finales: ${state.score}${mismatchNote}. Sin cambios en récords ni XP.`;
    } else {
      ui.statusEl.textContent = `Modo: ${meta.name} · Semilla #${record.seed} · Puntos: ${state.score}`;
    }
  };

  const scheduleLoop = () => {
    window.clearInterval(timerId);
    const interval = Math.max(25, Math.round(state.tickMs / speedMult));
    timerId = window.setInterval(stepReplay, interval);
  };

  ui.playPauseBtn.addEventListener('click', () => {
    paused = !paused;
    ui.playPauseBtn.textContent = paused ? 'Reanudar' : 'Pausar';
  });
  ui.restartBtn.addEventListener('click', initReplay);
  ui.speedBtn.addEventListener('click', () => {
    speedMult = speedMult === 1 ? 2 : 1;
    ui.speedBtn.textContent = `Velocidad: ${speedMult}×`;
    scheduleLoop();
  });

  const close = () => {
    window.clearInterval(timerId);
    ui.root.remove();
  };
  ui.exitBtn.addEventListener('click', close);
  initReplay();
  return close;
}

interface TutorialStep {
  readonly title: string;
  readonly desc: string;
  readonly setup: () => ReturnType<typeof createGameState>;
  readonly checkDone: (st: ReturnType<typeof createGameState>, turned: boolean) => boolean;
}

const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    title: 'Ejercicio 1 de 5: Recoge tu primera manzana',
    desc: 'Usa las flechas o WASD para comer 1 manzana roja.',
    setup: () =>
      createGameState({ cols: 11, rows: 9, gameMode: 'clasico', difficulty: 'calm', seed: 101 }),
    checkDone: (st) => st.foodsEaten >= 1,
  },
  {
    title: 'Ejercicio 2 de 5: Completa un giro limpio',
    desc: 'Gira arriba o abajo y recoge una manzana cambiando de dirección.',
    setup: () =>
      createGameState({ cols: 11, rows: 9, gameMode: 'clasico', difficulty: 'calm', seed: 202 }),
    checkDone: (st, turned) => turned && st.foodsEaten >= 1,
  },
  {
    title: 'Ejercicio 3 de 5: Esquiva obstáculos',
    desc: 'Evita los ladrillos y bordes durante 10 pasos.',
    setup: () =>
      createGameState({ cols: 11, rows: 9, gameMode: 'ladrillos', difficulty: 'calm', seed: 303 }),
    checkDone: (st) => st.tickCount >= 10 && st.status === 'PLAYING',
  },
  {
    title: 'Ejercicio 4 de 5: Fruta dorada',
    desc: 'Recoge la fruta o estrella dorada activa en el tablero.',
    setup: () => {
      const st = createGameState({
        cols: 11,
        rows: 9,
        gameMode: 'clasico',
        difficulty: 'calm',
        seed: 404,
      });
      st.bonus = { cell: { x: 7, y: 4 }, remainingMs: 9000 };
      return st;
    },
    checkDone: (st) => st.score >= 5,
  },
  {
    title: 'Ejercicio 5 de 5: Supervivencia breve',
    desc: 'Mantente con vida durante 16 pasos seguidos.',
    setup: () =>
      createGameState({
        cols: 11,
        rows: 9,
        gameMode: 'sin_paredes',
        difficulty: 'calm',
        seed: 505,
      }),
    checkDone: (st) => st.tickCount >= 16 && st.status === 'PLAYING',
  },
];

export function openInteractiveTutorial(host: HTMLElement): () => void {
  const root = document.createElement('section');
  root.className = 'replay-tutorial-modal';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Tutorial interactivo');
  root.innerHTML = `
    <div class="rt-header">
      <h2 data-tut="title">Tutorial interactivo</h2>
      <button type="button" class="secondary-cta" data-tut="exit">Salir</button>
    </div>
    <p class="rt-status" data-tut="desc" role="status" aria-live="polite"></p>
    <canvas class="rt-canvas" data-tut="canvas" width="380" height="310" role="img" aria-label="Tablero de práctica del tutorial"></canvas>
    <div class="rt-controls">
      <button type="button" class="secondary-cta" data-tut="restart">Reiniciar paso</button>
      <button type="button" class="secondary-cta" data-tut="skip">Saltar ejercicio</button>
    </div>
  `;
  host.appendChild(root);

  const titleEl = root.querySelector<HTMLElement>('[data-tut="title"]')!;
  const descEl = root.querySelector<HTMLElement>('[data-tut="desc"]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-tut="canvas"]')!;
  const restartBtn = root.querySelector<HTMLButtonElement>('[data-tut="restart"]')!;
  const skipBtn = root.querySelector<HTMLButtonElement>('[data-tut="skip"]')!;
  const exitBtn = root.querySelector<HTMLButtonElement>('[data-tut="exit"]')!;

  let stepIdx = 0;
  let turned = false;
  let timerId = 0;
  let state = TUTORIAL_STEPS[0]!.setup();
  const renderer = createRenderer(canvas, { themeId: 'laguna', reducedMotion: false });

  const loadStep = (idx: number) => {
    window.clearInterval(timerId);
    if (idx >= TUTORIAL_STEPS.length) {
      titleEl.textContent = '¡Tutorial completado!';
      descEl.textContent =
        'Ya dominas lo esencial. Este entrenamiento es independiente de tus récords y logros.';
      skipBtn.hidden = true;
      return;
    }
    stepIdx = idx;
    turned = false;
    const step = TUTORIAL_STEPS[stepIdx]!;
    state = step.setup();
    startGame(state);
    titleEl.textContent = step.title;
    descEl.textContent = step.desc;
    renderer.resize(380, state, 310);
    renderer.render(state, 0, performance.now());

    timerId = window.setInterval(() => {
      if (state.status !== 'PLAYING') return;
      stepTick(state);
      renderer.render(state, 0, performance.now());
      const afterStatus = state.status as string;
      if (step.checkDone(state, turned)) {
        loadStep(stepIdx + 1);
      } else if (afterStatus === 'GAME_OVER') {
        descEl.textContent = `${step.desc} (Chocaste: reiniciando ejercicio…)`;
        window.setTimeout(() => loadStep(stepIdx), 700);
      }
    }, state.tickMs);
  };

  const onKey = (e: KeyboardEvent) => {
    const map: Record<string, 'up' | 'down' | 'left' | 'right'> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right',
    };
    const dir = map[e.key] ?? map[e.key.toLowerCase()];
    if (dir) {
      e.preventDefault();
      if (dir !== state.dir) turned = true;
      queueInput(state, dir);
    }
  };
  window.addEventListener('keydown', onKey);

  restartBtn.addEventListener('click', () => loadStep(stepIdx));
  skipBtn.addEventListener('click', () => loadStep(stepIdx + 1));

  const close = () => {
    window.clearInterval(timerId);
    window.removeEventListener('keydown', onKey);
    root.remove();
  };
  exitBtn.addEventListener('click', close);
  loadStep(0);
  return close;
}
