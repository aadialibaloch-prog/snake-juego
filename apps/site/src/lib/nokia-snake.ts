export type NokiaModel = '3310' | '1110' | 'color';
export type NokiaWallMode = 'wrap' | 'box' | 'sides';
export type NokiaDir = 'up' | 'down' | 'left' | 'right';
export type NokiaStatus = 'READY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface NokiaCell {
  x: number;
  y: number;
}

export interface NokiaTheme {
  bg: string;
  lcdDot: string;
  ink: string;
  snakeFill: string;
  snakeBorder: string;
  snakeDot: string;
  food: string;
  bonus: string;
  wall: string;
  spark: string;
  hudTop: boolean;
  dottedBorder: boolean;
}

const THEMES: Record<NokiaModel, NokiaTheme> = {
  '3310': {
    bg: '#9FE000',
    lcdDot: 'rgba(15, 26, 8, 0.06)',
    ink: '#0F1A08',
    snakeFill: '#0F1A08',
    snakeBorder: '#0F1A08',
    snakeDot: '#9FE000',
    food: '#0F1A08',
    bonus: '#0F1A08',
    wall: '#0F1A08',
    spark: '#0F1A08',
    hudTop: true,
    dottedBorder: false,
  },
  '1110': {
    bg: '#A6A82E',
    lcdDot: 'rgba(35, 36, 8, 0.08)',
    ink: '#232408',
    snakeFill: '#232408',
    snakeBorder: '#232408',
    snakeDot: '#A6A82E',
    food: '#232408',
    bonus: '#232408',
    wall: '#232408',
    spark: '#232408',
    hudTop: false,
    dottedBorder: true,
  },
  color: {
    bg: '#000000',
    lcdDot: 'rgba(255, 255, 255, 0.03)',
    ink: '#F8FAFC',
    snakeFill: '#EF4444',
    snakeBorder: '#7F1D1D',
    snakeDot: '#FFFFFF',
    food: '#3B82F6',
    bonus: '#FACC15',
    wall: '#FFFFFF',
    spark: '#FDE047',
    hudTop: true,
    dottedBorder: true,
  },
};

// Classic 4x5 LCD bitmap digits (0-9) for razor-sharp authentic counters
const DIGITS: readonly string[] = [
  '11111001100110011111', // 0
  '00100110001000100111', // 1
  '11110001111110001111', // 2
  '11110001011100011111', // 3
  '10011001111100010001', // 4
  '11111000111100011111', // 5
  '11111000111110011111', // 6
  '11110001001000100010', // 7
  '11111001111110011111', // 8
  '11111001111100011111', // 9
];

const COLS = 22;
const ROWS = 12;
const CELL = 16; // 352 x 192 playfield
const HUD_H = 36;
const FIELD_W = COLS * CELL; // 352
const FIELD_H = ROWS * CELL; // 192
const BONUS_EVERY = 5;
const BONUS_TICKS = 40;
const BEST_KEY = 'sj_nokia_best_v1';

const OPP: Record<NokiaDir, NokiaDir> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const DELTA: Record<NokiaDir, NokiaCell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export interface NokiaGameCallbacks {
  onHudUpdate: (info: {
    score: number;
    best: number;
    status: NokiaStatus;
    sound: boolean;
    message: string;
  }) => void;
}

function loadBest(): number {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const n = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveBest(val: number): void {
  try {
    window.localStorage.setItem(BEST_KEY, String(val));
  } catch {
    // ignore storage errors
  }
}

function speedToMs(level: number): number {
  const clamped = Math.max(1, Math.min(9, level));
  return Math.round(230 - (clamped - 1) * 20);
}

export function createNokiaSnake(canvas: HTMLCanvasElement, callbacks: NokiaGameCallbacks) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  let model: NokiaModel = '3310';
  let wallMode: NokiaWallMode = 'wrap';
  let speedLevel = 5;
  let soundOn = true;

  let status: NokiaStatus = 'READY';
  let score = 0;
  let best = loadBest();
  let foodsEaten = 0;
  let snake: NokiaCell[] = [];
  let digest = new Set<string>();
  let dir: NokiaDir = 'right';
  let queue: NokiaDir[] = [];
  let food: NokiaCell | null = null;
  let bonus: { cell: NokiaCell; left: number } | null = null;
  let sparks: { x: number; y: number; dx: number; dy: number }[] = [];
  let timerId: number | null = null;
  let audioCtx: AudioContext | null = null;
  let animTick = 0;

  function beep(freq: number, durMs: number, vol = 0.06): void {
    if (!soundOn) return;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') void audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.value = vol;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const t = audioCtx.currentTime;
      osc.start(t);
      osc.stop(t + durMs / 1000);
    } catch {
      // audio optional
    }
  }

  function key(c: NokiaCell): string {
    return `${c.x},${c.y}`;
  }

  function spawnFree(): NokiaCell | null {
    const occ = new Set(snake.map(key));
    if (food) occ.add(key(food));
    if (bonus) occ.add(key(bonus.cell));
    const free: NokiaCell[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!occ.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)]!;
  }

  function resetState(nextStatus: NokiaStatus): void {
    snake = [
      { x: 10, y: 6 },
      { x: 9, y: 6 },
      { x: 8, y: 6 },
      { x: 7, y: 6 },
      { x: 6, y: 6 },
    ];
    digest = new Set();
    dir = 'right';
    queue = [];
    score = 0;
    foodsEaten = 0;
    bonus = null;
    sparks = [];
    food = spawnFree();
    status = nextStatus;
    emitHud();
    draw();
  }

  function statusMessage(): string {
    if (status === 'READY') return 'Pulsa Iniciar o usa flechas, WASD o las teclas 2/4/6/8.';
    if (status === 'PAUSED') return 'Pausa. Pulsa 5, P o OK para continuar.';
    if (status === 'GAME_OVER') return `Fin de partida · ${score} puntos. Pulsa # o Iniciar.`;
    return bonus ? '¡Bonus activo! Atrápalo antes de que se agote la barra.' : 'En juego.';
  }

  function emitHud(): void {
    callbacks.onHudUpdate({
      score,
      best,
      status,
      sound: soundOn,
      message: statusMessage(),
    });
  }

  function stopLoop(): void {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function startLoop(): void {
    stopLoop();
    timerId = window.setInterval(() => {
      if (status === 'PLAYING') tick();
    }, speedToMs(speedLevel));
  }

  function drawDigits(num: number, x: number, y: number, color: string): void {
    if (!ctx) return;
    const str = String(Math.max(0, Math.min(9999, num))).padStart(4, '0');
    const px = 3;
    ctx.fillStyle = color;
    for (let d = 0; d < str.length; d++) {
      const glyph = DIGITS[Number(str[d])]!;
      const gx = x + d * (4 * px + 4);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 4; c++) {
          if (glyph[r * 4 + c] === '1') {
            ctx.fillRect(gx + c * px, y + r * px, px - 0.3, px - 0.3);
          }
        }
      }
    }
  }

  function drawBonusIcon(cx: number, cy: number, color: string, isColor: boolean): void {
    if (!ctx) return;
    ctx.fillStyle = color;
    if (isColor) {
      ctx.fillRect(cx - 5, cy - 3, 10, 6);
      ctx.fillRect(cx - 3, cy - 5, 6, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - 2, cy - 2, 2, 2);
    } else if (model === '1110') {
      // Classic rounded dotted bonus orb (matching Nokia 1110 screenshot)
      ctx.fillRect(cx - 4, cy - 6, 8, 12);
      ctx.fillRect(cx - 6, cy - 4, 12, 8);
      ctx.fillStyle = THEMES[model].bg;
      ctx.fillRect(cx - 2, cy - 2, 2, 2);
      ctx.fillRect(cx + 1, cy + 1, 2, 2);
    } else {
      // Iconic Nokia 3310 tiny critter / bug
      ctx.fillRect(cx - 5, cy - 2, 10, 4);
      ctx.fillRect(cx - 3, cy - 4, 6, 2);
      ctx.fillRect(cx - 4, cy + 2, 2, 2);
      ctx.fillRect(cx + 2, cy + 2, 2, 2);
      ctx.fillRect(cx - 6, cy - 3, 2, 2);
      ctx.fillRect(cx + 4, cy - 3, 2, 2);
    }
  }

  function drawFood(cell: NokiaCell, oy: number, t: NokiaTheme): void {
    if (!ctx) return;
    const x = cell.x * CELL;
    const y = oy + cell.y * CELL;
    ctx.fillStyle = t.food;
    // Iconic 4-pixel Nokia "+" diamond cross
    ctx.fillRect(x + 6, y + 2, 4, 4);
    ctx.fillRect(x + 6, y + 10, 4, 4);
    ctx.fillRect(x + 2, y + 6, 4, 4);
    ctx.fillRect(x + 10, y + 6, 4, 4);
  }

  function drawSnakeSegment(
    cell: NokiaCell,
    idx: number,
    oy: number,
    t: NokiaTheme,
    mouthOpen: boolean,
  ): void {
    if (!ctx) return;
    const x = cell.x * CELL;
    const y = oy + cell.y * CELL;
    const isHead = idx === 0;
    const isTail = idx === snake.length - 1;
    const isDigesting = digest.has(key(cell));

    if (model === 'color') {
      ctx.fillStyle = t.snakeFill;
      const pad = isTail ? 2 : 1;
      ctx.fillRect(x + pad, y + pad, CELL - pad * 2, CELL - pad * 2);
      ctx.strokeStyle = t.snakeBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + pad + 0.5, y + pad + 0.5, CELL - pad * 2 - 1, CELL - pad * 2 - 1);
      if (isHead) {
        ctx.fillStyle = '#FFFFFF';
        const ex = dir === 'left' ? x + 4 : x + 9;
        const ey = dir === 'up' ? y + 4 : y + 9;
        ctx.fillRect(ex, ey, 3, 3);
      } else if (idx % 2 === 1) {
        // Signature white dot every other block matching user screenshot #3
        ctx.fillStyle = t.snakeDot;
        ctx.fillRect(x + 6, y + 6, 4, 4);
      }
      return;
    }

    // Authentic 4x4 sub-pixel dot-matrix rendering for Nokia 3310 & 1110
    ctx.fillStyle = t.snakeFill;
    if (isHead) {
      if (mouthOpen) {
        // Open jaws facing food direction
        if (dir === 'right') {
          ctx.fillRect(x + 1, y + 2, 10, 12);
          ctx.fillRect(x + 11, y + 1, 4, 4);
          ctx.fillRect(x + 11, y + 11, 4, 4);
        } else if (dir === 'left') {
          ctx.fillRect(x + 5, y + 2, 10, 12);
          ctx.fillRect(x + 1, y + 1, 4, 4);
          ctx.fillRect(x + 1, y + 11, 4, 4);
        } else if (dir === 'up') {
          ctx.fillRect(x + 2, y + 5, 12, 10);
          ctx.fillRect(x + 1, y + 1, 4, 4);
          ctx.fillRect(x + 11, y + 1, 4, 4);
        } else {
          ctx.fillRect(x + 2, y + 1, 12, 10);
          ctx.fillRect(x + 1, y + 11, 4, 4);
          ctx.fillRect(x + 11, y + 11, 4, 4);
        }
      } else {
        ctx.fillRect(x + 2, y + 2, 12, 12);
      }
      // Eye cutout pixel
      ctx.fillStyle = t.bg;
      const ex = dir === 'right' ? x + 8 : dir === 'left' ? x + 5 : x + 5;
      const ey = dir === 'down' ? y + 8 : dir === 'up' ? y + 5 : y + 4;
      ctx.fillRect(ex, ey, 3, 3);
      return;
    }

    if (isDigesting) {
      // Classic swallowed-apple bulge
      ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = t.bg;
      ctx.fillRect(x + 6, y + 6, 4, 4);
      return;
    }

    if (isTail) {
      ctx.fillRect(x + 4, y + 4, 8, 8);
      return;
    }

    // Notched checkerboard pixel body like Nokia 3310 & 1110 screenshots
    const offset = model === '1110' ? (idx % 2 === 0 ? 1 : -1) : 0;
    ctx.fillRect(x + 2, y + 2 + offset, 12, 12);
    ctx.fillStyle = t.bg;
    if (idx % 2 === 0) {
      ctx.fillRect(x + 2, y + 2 + offset, 3, 3);
      ctx.fillRect(x + 11, y + 11 + offset, 3, 3);
    } else {
      ctx.fillRect(x + 11, y + 2 + offset, 3, 3);
      ctx.fillRect(x + 2, y + 11 + offset, 3, 3);
    }
    ctx.fillRect(x + 6, y + 6 + offset, 4, 4);
  }

  function draw(): void {
    if (!ctx) return;
    const t = THEMES[model];
    const hudY = t.hudTop ? 0 : FIELD_H + 4;
    const fieldY = t.hudTop ? HUD_H + 2 : 2;

    // Fill LCD background
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle LCD dot-matrix grid
    ctx.fillStyle = t.lcdDot;
    for (let y = fieldY; y < fieldY + FIELD_H; y += 4) {
      for (let x = 0; x < FIELD_W; x += 4) {
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // HUD divider line + 4-digit bitmap score + bonus bar
    ctx.fillStyle = t.ink;
    if (t.hudTop) {
      ctx.fillRect(6, HUD_H - 4, FIELD_W - 12, 2);
      drawDigits(score, 10, 10, t.ink);
    } else {
      ctx.fillRect(6, FIELD_H + 5, FIELD_W - 12, 2);
      drawDigits(score, 10, hudY + 12, t.ink);
    }

    if (bonus) {
      const barY = t.hudTop ? 14 : hudY + 16;
      const maxW = 128;
      const fillW = Math.max(0, Math.round((bonus.left / BONUS_TICKS) * maxW));
      drawBonusIcon(FIELD_W - maxW - 30, barY + 4, t.bonus, model === 'color');
      ctx.strokeStyle = t.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(FIELD_W - maxW - 12, barY, maxW, 9);
      ctx.fillStyle = t.bonus;
      ctx.fillRect(FIELD_W - maxW - 10, barY + 2, Math.max(0, fillW - 4), 5);
    }

    // Playfield walls
    ctx.fillStyle = t.wall;
    if (wallMode === 'box') {
      ctx.fillRect(0, fieldY, FIELD_W, 2);
      ctx.fillRect(0, fieldY + FIELD_H - 2, FIELD_W, 2);
      ctx.fillRect(0, fieldY, 2, FIELD_H);
      ctx.fillRect(FIELD_W - 2, fieldY, 2, FIELD_H);
    } else if (wallMode === 'sides') {
      for (let y = fieldY; y < fieldY + FIELD_H; y += 8) {
        ctx.fillRect(0, y, 3, 6);
        ctx.fillRect(FIELD_W - 3, y, 3, 6);
      }
    } else if (t.dottedBorder) {
      for (let x = 0; x < FIELD_W; x += 12) {
        ctx.globalAlpha = 0.25;
        ctx.fillRect(x, fieldY, 4, 2);
        ctx.fillRect(x, fieldY + FIELD_H - 2, 4, 2);
        ctx.globalAlpha = 1;
      }
    }

    // Draw food & bonus critter
    if (food) drawFood(food, fieldY, t);
    if (bonus && animTick % 2 === 0) {
      drawBonusIcon(
        bonus.cell.x * CELL + 8,
        fieldY + bonus.cell.y * CELL + 8,
        t.bonus,
        model === 'color',
      );
    } else if (bonus) {
      drawBonusIcon(
        bonus.cell.x * CELL + 8,
        fieldY + bonus.cell.y * CELL + 9,
        t.bonus,
        model === 'color',
      );
    }

    // Determine open jaws when 1-2 tiles from food or bonus
    const head = snake[0];
    const d = DELTA[dir];
    let mouthOpen = false;
    if (head && status === 'PLAYING') {
      const checkTargets = [food, bonus?.cell ?? null].filter(Boolean) as NokiaCell[];
      for (const target of checkTargets) {
        const dx = target.x - head.x;
        const dy = target.y - head.y;
        const ahead =
          (d.x !== 0 && dy === 0 && Math.sign(dx) === d.x && Math.abs(dx) <= 2) ||
          (d.y !== 0 && dx === 0 && Math.sign(dy) === d.y && Math.abs(dy) <= 2);
        if (ahead) mouthOpen = true;
      }
    }

    for (let i = snake.length - 1; i >= 0; i--) {
      drawSnakeSegment(snake[i]!, i, fieldY, t, mouthOpen);
    }

    // Collision sparks (iconic screenshot #3 burst)
    if (sparks.length > 0) {
      ctx.fillStyle = t.spark;
      for (const sp of sparks) {
        ctx.fillRect(Math.round(sp.x), Math.round(fieldY + sp.y), 4, 4);
      }
    }
  }

  function crashAt(cell: NokiaCell): void {
    status = 'GAME_OVER';
    stopLoop();
    const cx = cell.x * CELL + 8;
    const cy = cell.y * CELL + 8;
    sparks = [
      { x: cx - 10, y: cy - 8, dx: -1, dy: -1 },
      { x: cx + 8, y: cy - 10, dx: 1, dy: -1 },
      { x: cx - 12, y: cy + 6, dx: -1, dy: 1 },
      { x: cx + 10, y: cy + 8, dx: 1, dy: 1 },
      { x: cx, y: cy - 13, dx: 0, dy: -1 },
      { x: cx, y: cy + 12, dx: 0, dy: 1 },
    ];
    beep(170, 120, 0.08);
    window.setTimeout(() => beep(115, 220, 0.08), 110);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    emitHud();
    draw();
  }

  function tick(): void {
    animTick += 1;
    if (queue.length > 0) {
      const next = queue.shift()!;
      if (next !== OPP[dir]) dir = next;
    }

    const head = snake[0]!;
    let nx = head.x + DELTA[dir].x;
    let ny = head.y + DELTA[dir].y;

    if (wallMode === 'box') {
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        crashAt(head);
        return;
      }
    } else if (wallMode === 'sides') {
      if (nx < 0 || nx >= COLS) {
        crashAt(head);
        return;
      }
      ny = (ny + ROWS) % ROWS;
    } else {
      nx = (nx + COLS) % COLS;
      ny = (ny + ROWS) % ROWS;
    }

    const nextHead: NokiaCell = { x: nx, y: ny };
    const willEatFood = food !== null && nx === food.x && ny === food.y;
    const willEatBonus = bonus !== null && nx === bonus.cell.x && ny === bonus.cell.y;

    // Self collision (ignoring tail unless growing)
    const bodyEnd = willEatFood ? snake.length : snake.length - 1;
    for (let i = 0; i < bodyEnd; i++) {
      if (snake[i]!.x === nx && snake[i]!.y === ny) {
        crashAt(nextHead);
        return;
      }
    }

    snake.unshift(nextHead);
    if (willEatFood) {
      digest.add(key(nextHead));
      foodsEaten += 1;
      score += 1 + Math.floor((speedLevel - 1) / 3);
      beep(660, 45, 0.05);
      food = spawnFree();
      if (foodsEaten % BONUS_EVERY === 0 && !bonus) {
        const bc = spawnFree();
        if (bc) bonus = { cell: bc, left: BONUS_TICKS };
      }
    } else {
      const removed = snake.pop()!;
      digest.delete(key(removed));
    }

    if (willEatBonus && bonus) {
      const pts = Math.max(5, Math.round((bonus.left / BONUS_TICKS) * 30));
      score += pts;
      digest.add(key(nextHead));
      bonus = null;
      beep(880, 70, 0.06);
      window.setTimeout(() => beep(1175, 90, 0.06), 65);
    } else if (bonus) {
      bonus.left -= 1;
      if (bonus.left <= 0) bonus = null;
    }

    if (score > best) {
      best = score;
      saveBest(best);
    }
    emitHud();
    draw();
  }

  function queueDir(next: NokiaDir): void {
    const ref = queue.length > 0 ? queue[queue.length - 1]! : dir;
    if (next === ref || next === OPP[ref] || queue.length >= 2) return;
    queue.push(next);
  }

  function start(): void {
    if (status === 'PAUSED') {
      status = 'PLAYING';
      emitHud();
      startLoop();
      return;
    }
    resetState('PLAYING');
    beep(520, 60, 0.05);
    startLoop();
  }

  function togglePause(): void {
    if (status === 'PLAYING') {
      status = 'PAUSED';
      stopLoop();
      emitHud();
    } else if (status === 'PAUSED') {
      status = 'PLAYING';
      emitHud();
      startLoop();
    } else {
      start();
    }
  }

  function steer(next: NokiaDir): void {
    if (status === 'READY' || status === 'GAME_OVER') {
      resetState('PLAYING');
      startLoop();
    }
    if (status === 'PLAYING') queueDir(next);
  }

  // Touch swipe recognizer directly on the LCD canvas
  let sx = 0;
  let sy = 0;
  let swiped = false;
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') {
        sx = e.clientX;
        sy = e.clientY;
        swiped = false;
      }
    },
    { passive: true },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'touch' || swiped) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.hypot(dx, dy) >= 20) {
        swiped = true;
        if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? 'right' : 'left');
        else steer(dy > 0 ? 'down' : 'up');
      }
    },
    { passive: true },
  );

  resetState('READY');

  return {
    start,
    togglePause,
    steer,
    setModel(next: NokiaModel) {
      model = next;
      draw();
    },
    setWallMode(next: NokiaWallMode) {
      wallMode = next;
      draw();
    },
    setSpeedLevel(next: number) {
      speedLevel = next;
      if (status === 'PLAYING') startLoop();
    },
    toggleSound() {
      soundOn = !soundOn;
      emitHud();
      return soundOn;
    },
    destroy: stopLoop,
  };
}
