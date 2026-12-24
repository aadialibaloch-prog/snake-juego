import { BONUS_DURATION_MS, type BonusFruit, type Cell, type GameState } from '../game/types';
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

export function drawApple(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  cellSize: number,
  nowMs: number,
  spawnMs: number,
  palette: ThemePalette,
  tier: 0 | 1 | 2,
  fruitId = 'manzana',
): void {
  const cx = (cell.x + 0.5) * cellSize;
  const cy = (cell.y + 0.5) * cellSize;
  const pop = tier >= 1 ? computePopScale(nowMs - spawnMs) : 1;
  const bob = tier >= 1 ? 1 + 0.04 * Math.sin(nowMs * 0.005) : 1;
  const r = cellSize * 0.37 * pop * bob;
  const sway = tier >= 1 ? Math.sin(nowMs * 0.004) * 0.14 : 0;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft shadow under collectible
  ctx.fillStyle = 'rgba(12, 36, 35, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.94, r * 0.72, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  const outlineW = Math.max(1.2, cellSize * 0.045);

  switch (fruitId) {
    case 'cereza': {
      // Twin cherries joined by green stems + leaf
      ctx.strokeStyle = '#3FBF72';
      ctx.lineWidth = Math.max(1.5, cellSize * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.25);
      ctx.quadraticCurveTo(-r * 0.1, -r * 0.75, r * 0.12, -r * 0.95);
      ctx.moveTo(r * 0.42, r * 0.2);
      ctx.quadraticCurveTo(r * 0.28, -r * 0.6, r * 0.12, -r * 0.95);
      ctx.stroke();

      ctx.fillStyle = '#3FBF72';
      ctx.beginPath();
      ctx.ellipse(r * 0.36, -r * 0.76, r * 0.28, r * 0.14, 0.35 + sway, 0, Math.PI * 2);
      ctx.fill();

      for (const [bx, by] of [
        [-r * 0.42, r * 0.35],
        [r * 0.42, r * 0.28],
      ] as const) {
        ctx.fillStyle = '#E11D48';
        ctx.strokeStyle = 'rgba(136, 19, 55, 0.6)';
        ctx.lineWidth = outlineW;
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(bx - r * 0.15, by - r * 0.16, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'sandia': {
      // Triangular watermelon slice with green rind and black seeds
      ctx.fillStyle = '#FB7185';
      ctx.strokeStyle = 'rgba(159, 18, 57, 0.55)';
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(r * 0.9, r * 0.58);
      ctx.quadraticCurveTo(0, r * 0.88, -r * 0.9, r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Green rind arc
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = Math.max(2.5, r * 0.24);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.56);
      ctx.quadraticCurveTo(0, r * 0.86, r * 0.85, r * 0.56);
      ctx.stroke();

      // Seeds
      ctx.fillStyle = '#1B1340';
      for (const [sx, sy] of [
        [-r * 0.25, r * 0.12],
        [r * 0.25, r * 0.12],
        [0, -r * 0.2],
        [0, r * 0.3],
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(sx, sy, r * 0.06, r * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'fresa': {
      // Strawberry cone-heart with 3-leaf calyx and yellow seeds
      ctx.fillStyle = '#F43F5E';
      ctx.strokeStyle = 'rgba(159, 18, 57, 0.6)';
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.9);
      ctx.bezierCurveTo(r * 0.95, r * 0.3, r * 0.85, -r * 0.65, 0, -r * 0.58);
      ctx.bezierCurveTo(-r * 0.85, -r * 0.65, -r * 0.95, r * 0.3, 0, r * 0.9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#3FBF72';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.62, r * 0.26, r * 0.12, -0.3, 0, Math.PI * 2);
      ctx.ellipse(r * 0.28, -r * 0.62, r * 0.26, r * 0.12, 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FDE047';
      for (const [sx, sy] of [
        [-r * 0.28, -r * 0.15],
        [r * 0.28, -r * 0.15],
        [0, r * 0.08],
        [-r * 0.18, r * 0.35],
        [r * 0.18, r * 0.35],
      ] as const) {
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'uvas': {
      // Cluster of purple grapes
      ctx.fillStyle = '#3FBF72';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, -r * 0.78, r * 0.32, r * 0.15, -0.35 + sway, 0, Math.PI * 2);
      ctx.fill();

      const coords = [
        [-r * 0.36, -r * 0.25],
        [0, -r * 0.3],
        [r * 0.36, -r * 0.25],
        [-r * 0.22, r * 0.15],
        [r * 0.22, r * 0.15],
        [0, r * 0.55],
      ] as const;
      for (const [gx, gy] of coords) {
        ctx.fillStyle = '#8B5CF6';
        ctx.strokeStyle = 'rgba(91, 33, 182, 0.6)';
        ctx.lineWidth = outlineW;
        ctx.beginPath();
        ctx.arc(gx, gy, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'naranja': {
      ctx.fillStyle = '#FB923C';
      ctx.strokeStyle = 'rgba(194, 65, 12, 0.6)';
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.arc(0, r * 0.06, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#3FBF72';
      ctx.beginPath();
      ctx.ellipse(r * 0.24, -r * 0.88, r * 0.28, r * 0.14, -0.4 + sway, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.26, r * 0.22, r * 0.13, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pina': {
      // Spiky green crown
      ctx.fillStyle = '#22C55E';
      for (const angle of [-0.45, 0, 0.45]) {
        ctx.beginPath();
        ctx.ellipse(
          Math.sin(angle) * r * 0.28,
          -r * 0.72,
          r * 0.16,
          r * 0.38,
          angle,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      // Oval golden body
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = 'rgba(161, 98, 7, 0.65)';
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.15, r * 0.68, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'donut': {
      ctx.fillStyle = '#EAB308';
      ctx.strokeStyle = 'rgba(157, 23, 77, 0.55)';
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // Donut hole
      ctx.fillStyle = palette.boardLight;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Sprinkles
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.5, -r * 0.35, r * 0.16, r * 0.08);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(r * 0.35, -r * 0.3, r * 0.16, r * 0.08);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-r * 0.1, r * 0.48, r * 0.18, r * 0.08);
      break;
    }

    default: {
      // Manzana (classic indented apple from fruit sheet)
      ctx.strokeStyle = palette.appleStem;
      ctx.lineWidth = Math.max(1.5, cellSize * 0.075);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.98, r * 0.24, -r * 1.05);
      ctx.stroke();

      ctx.fillStyle = palette.appleLeaf;
      ctx.beginPath();
      ctx.ellipse(r * 0.3, -r * 0.86, r * 0.3, r * 0.14, -0.45 + sway, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.appleTop;
      ctx.strokeStyle = palette.appleOutline;
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.bezierCurveTo(r * 0.85, -r * 0.9, r * 1.05, r * 0.25, r * 0.42, r * 0.82);
      ctx.quadraticCurveTo(r * 0.16, r * 0.92, 0, r * 0.78);
      ctx.quadraticCurveTo(-r * 0.16, r * 0.92, -r * 0.42, r * 0.82);
      ctx.bezierCurveTo(-r * 1.05, r * 0.25, -r * 0.85, -r * 0.9, 0, -r * 0.55);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.36, -r * 0.24, r * 0.22, r * 0.12, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function drawBonusFruit(
  ctx: CanvasRenderingContext2D,
  bonus: BonusFruit,
  cellSize: number,
  nowMs: number,
  palette: ThemePalette,
  tier: 0 | 1 | 2,
  bonusFruitId = 'estrella',
): void {
  const cx = (bonus.cell.x + 0.5) * cellSize;
  const cy = (bonus.cell.y + 0.5) * cellSize;
  const ratio = Math.max(0, Math.min(1, bonus.remainingMs / BONUS_DURATION_MS));
  const pulse = tier >= 1 ? 1 + 0.07 * Math.sin(nowMs * 0.01) : 1;
  const outerR = cellSize * 0.36 * pulse;
  const innerR = outerR * 0.52;

  ctx.save();
  ctx.translate(cx, cy);

  if (tier >= 1) {
    ctx.strokeStyle = palette.bonusGlow;
    ctx.lineWidth = Math.max(2, cellSize * 0.12);
    ctx.beginPath();
    ctx.arc(0, 0, cellSize * 0.42 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = palette.bonusRing;
  ctx.lineWidth = Math.max(2, cellSize * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, cellSize * 0.46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
  ctx.stroke();

  ctx.fillStyle = palette.bonusFill;
  ctx.strokeStyle = palette.bonusShade;
  ctx.lineWidth = Math.max(1.2, cellSize * 0.045);
  ctx.lineJoin = 'round';

  const shapes: Record<string, readonly number[]> = {
    corona: [-0.88, 0.58, -0.95, -0.45, -0.42, 0.05, 0, -0.72, 0.42, 0.05, 0.95, -0.45, 0.88, 0.58],
    trofeo: [
      -0.68, -0.75, 0.68, -0.75, 0.45, 0.18, 0.14, 0.28, 0.48, 0.75, -0.48, 0.75, -0.14, 0.28,
      -0.45, 0.18,
    ],
    gema: [0, -1, 0.85, -0.2, 0, 1, -0.85, -0.2],
  };
  const pts = shapes[bonusFruitId];
  if (pts) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) {
      const px = pts[i]! * outerR;
      const py = pts[i + 1]! * outerR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const spikes = bonusFruitId === 'sol' ? 16 : 10;
    const step = Math.PI / (spikes / 2);
    const start = bonusFruitId === 'sol' ? 0 : -Math.PI / 2;
    const inner = bonusFruitId === 'sol' ? outerR * 0.68 : innerR;
    ctx.beginPath();
    for (let i = 0; i < spikes; i++) {
      const a = start + i * step;
      const r = i % 2 === 0 ? outerR : inner;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(-outerR * 0.16, -outerR * 0.16, outerR * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawModeEntities(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cellSize: number,
  nowMs: number,
): void {
  // Bricks / Sculpted Temple Statues
  for (const obs of state.obstacles) {
    const x = obs.x * cellSize;
    const y = obs.y * cellSize;
    const pad = cellSize * 0.08;
    const w = cellSize - pad * 2;
    const isStatue = state.gameMode === 'estatuas';
    ctx.fillStyle = isStatue ? '#CBD5E1' : '#C2410C';
    ctx.strokeStyle = isStatue ? 'rgba(51, 65, 85, 0.65)' : 'rgba(67, 20, 7, 0.6)';
    ctx.lineWidth = Math.max(1.2, cellSize * 0.055);
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, w, w, cellSize * 0.16);
    ctx.fill();
    ctx.stroke();

    if (isStatue) {
      // Sculpted plinth + carving glint
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(x + pad + w * 0.15, y + pad + w * 0.68, w * 0.7, w * 0.18);
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(x + cellSize * 0.5, y + cellSize * 0.42, cellSize * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Brick mortar lines + top-left bevel
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.65)';
      ctx.lineWidth = Math.max(1, cellSize * 0.04);
      ctx.beginPath();
      ctx.moveTo(x + pad + 2, y + cellSize * 0.5);
      ctx.lineTo(x + pad + w - 2, y + cellSize * 0.5);
      ctx.moveTo(x + cellSize * 0.5, y + pad + 2);
      ctx.lineTo(x + cellSize * 0.5, y + cellSize * 0.5);
      ctx.stroke();
    }
  }

  // Sokoban pads & studded crates
  for (const padCell of state.pads) {
    const cx = (padCell.x + 0.5) * cellSize;
    const cy = (padCell.y + 0.5) * cellSize;
    const r = cellSize * 0.34 + Math.sin(nowMs * 0.006) * cellSize * 0.03;
    ctx.strokeStyle = '#FFC93C';
    ctx.lineWidth = Math.max(2, cellSize * 0.08);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 201, 60, 0.25)';
    ctx.fill();
  }
  for (const crate of state.crates) {
    const x = crate.x * cellSize + cellSize * 0.1;
    const y = crate.y * cellSize + cellSize * 0.1;
    const s = cellSize * 0.8;
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.65)';
    ctx.lineWidth = Math.max(1.4, cellSize * 0.055);
    ctx.beginPath();
    ctx.roundRect(x, y, s, s, cellSize * 0.14);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + s * 0.2, y + s * 0.2);
    ctx.lineTo(x + s * 0.8, y + s * 0.8);
    ctx.moveTo(x + s * 0.8, y + s * 0.2);
    ctx.lineTo(x + s * 0.2, y + s * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#FCD34D';
    ctx.beginPath();
    ctx.arc(x + s * 0.18, y + s * 0.18, cellSize * 0.04, 0, Math.PI * 2);
    ctx.arc(x + s * 0.82, y + s * 0.82, cellSize * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spinning cosmic vortex portals
  if (state.portals) {
    const pairs = [
      { cell: state.portals.a, outer: '#38BDF8', core: '#E0F2FE' },
      { cell: state.portals.b, outer: '#FB923C', core: '#FFEDD5' },
    ];
    const spin = nowMs * 0.005;
    for (const p of pairs) {
      const cx = (p.cell.x + 0.5) * cellSize;
      const cy = (p.cell.y + 0.5) * cellSize;
      const r = cellSize * 0.36;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = p.core;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.rotate(spin);
      ctx.strokeStyle = p.outer;
      ctx.lineWidth = Math.max(2.4, cellSize * 0.1);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, Math.PI * 0.8, Math.PI * 2.1);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Poison fruit (bubbling cursed berry with green cap)
  if (state.poisonFood) {
    const cx = (state.poisonFood.x + 0.5) * cellSize;
    const cy = (state.poisonFood.y + 0.5) * cellSize;
    const r = cellSize * 0.34;
    ctx.fillStyle = '#5B2A86';
    ctx.strokeStyle = 'rgba(12, 36, 35, 0.6)';
    ctx.lineWidth = Math.max(1.2, cellSize * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7ED957';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.12, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    const bob = Math.sin(nowMs * 0.008) * cellSize * 0.06;
    ctx.beginPath();
    ctx.arc(cx + r * 0.45, cy - r * 0.65 + bob, cellSize * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // Armed & Ticking Bombs (bombas)
  for (const bomb of state.bombs) {
    const cx = (bomb.cell.x + 0.5) * cellSize;
    const cy = (bomb.cell.y + 0.52) * cellSize;
    const r = cellSize * 0.32;
    const arming = bomb.armTicks > 0;
    const pulse = 1 + 0.1 * Math.sin(nowMs * (arming ? 0.025 : 0.012));

    ctx.save();
    ctx.fillStyle = arming ? 'rgba(255, 201, 60, 0.25)' : 'rgba(239, 68, 68, 0.24)';
    ctx.beginPath();
    ctx.arc(cx, cy, cellSize * 0.46 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = arming ? 0.65 : 1;
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.lineWidth = Math.max(1.2, cellSize * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular highlight & sparkling fuse
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.32, cy - r * 0.32, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = Math.max(1.5, cellSize * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.45, cy - r * 0.65);
    ctx.lineTo(cx + r * 0.88, cy - r * 1.05);
    ctx.stroke();
    ctx.fillStyle = Math.floor(nowMs / 100) % 2 === 0 || arming ? '#FFC93C' : '#FF5148';
    ctx.beginPath();
    ctx.arc(cx + r * 0.9, cy - r * 1.08, cellSize * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Magnetic field pull waves around magnetized fruits (imanes)
  if (state.gameMode === 'imanes' && state.snake[0]) {
    const h = state.snake[0];
    const checkMagnet = (f: Cell | null) => {
      if (!f) return;
      const dist = Math.abs(f.x - h.x) + Math.abs(f.y - h.y);
      if (dist > 0 && dist <= 4) {
        const cx = (f.x + 0.5) * cellSize;
        const cy = (f.y + 0.5) * cellSize;
        const wave = ((nowMs * 0.004) % 1) * cellSize * 0.25;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = Math.max(1.5, cellSize * 0.06);
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * 0.36 + wave, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    checkMagnet(state.food);
    for (const ef of state.extraFoods) checkMagnet(ef);
  }

  // Fruta Mágica spell orbs
  for (const orb of state.spellOrbs) {
    const cx = (orb.x + 0.5) * cellSize;
    const cy = (orb.y + 0.5) * cellSize;
    const r = cellSize * 0.32;
    ctx.fillStyle = 'rgba(167, 139, 250, 0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, cellSize * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8B5CF6';
    ctx.strokeStyle = 'rgba(76, 29, 149, 0.65)';
    ctx.lineWidth = Math.max(1.2, cellSize * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const orbit = nowMs * 0.005;
    ctx.fillStyle = '#FFC93C';
    for (let i = 0; i < 3; i++) {
      const a = orbit + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(a) * cellSize * 0.38,
        cy + Math.sin(a) * cellSize * 0.38,
        cellSize * 0.065,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  // Faceted Ice Crystals (hielo)
  for (const gem of state.iceGems) {
    const cx = (gem.x + 0.5) * cellSize;
    const cy = (gem.y + 0.5) * cellSize;
    const r = cellSize * 0.34;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(nowMs * 0.0015);
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = Math.max(1.8, cellSize * 0.08);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(-Math.cos(a) * r, -Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = Math.max(1.1, cellSize * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Ornate Golden Key & Treasure Chest
  if (state.keyCell) {
    const cx = (state.keyCell.x + 0.5) * cellSize;
    const cy = (state.keyCell.y + 0.5) * cellSize;
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = Math.max(2.6, cellSize * 0.11);
    ctx.beginPath();
    ctx.arc(cx - cellSize * 0.14, cy, cellSize * 0.14, 0, Math.PI * 2);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + cellSize * 0.26, cy);
    ctx.moveTo(cx + cellSize * 0.18, cy);
    ctx.lineTo(cx + cellSize * 0.18, cy + cellSize * 0.12);
    ctx.stroke();
    ctx.strokeStyle = '#FFC93C';
    ctx.lineWidth = Math.max(1.6, cellSize * 0.065);
    ctx.stroke();
  }
  if (state.chestCell) {
    const x = state.chestCell.x * cellSize + cellSize * 0.12;
    const y = state.chestCell.y * cellSize + cellSize * 0.18;
    const w = cellSize * 0.76;
    const h = cellSize * 0.64;
    ctx.fillStyle = state.hasKey ? '#FFC93C' : '#92400E';
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.7)';
    ctx.lineWidth = Math.max(1.3, cellSize * 0.05);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, cellSize * 0.12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = state.hasKey ? '#FFF3B0' : '#F59E0B';
    ctx.fillRect(x + w * 0.4, y + h * 0.38, w * 0.2, h * 0.24);
  }

  // Dos mundos day & night rocks
  if (state.gameMode === 'dos_mundos') {
    const drawPhaseRocks = (
      cells: readonly Cell[],
      solid: boolean,
      fill: string,
      stroke: string,
    ) => {
      for (const rock of cells) {
        const x = rock.x * cellSize + cellSize * 0.12;
        const y = rock.y * cellSize + cellSize * 0.12;
        const s = cellSize * 0.76;
        ctx.save();
        ctx.globalAlpha = solid ? 1 : 0.34;
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max(1.4, cellSize * 0.055);
        if (!solid) ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.roundRect(x, y, s, s, cellSize * 0.2);
        if (solid) ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };
    drawPhaseRocks(state.dayObstacles, state.worldPhase === 'day', '#F59E0B', '#B45309');
    drawPhaseRocks(state.nightObstacles, state.worldPhase === 'night', '#6366F1', '#1E3A8A');
  }

  // Sol y luna mirror snake companion
  if (state.gameMode === 'sol_y_luna' && state.lunaSnake.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = cellSize * 0.66;
    ctx.beginPath();
    state.lunaSnake.forEach((seg, idx) => {
      const px = (seg.x + 0.5) * cellSize;
      const py = (seg.y + 0.5) * cellSize;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    const lh = state.lunaSnake[0]!;
    const hx = (lh.x + 0.5) * cellSize;
    const hy = (lh.y + 0.5) * cellSize;
    ctx.fillStyle = '#818CF8';
    ctx.beginPath();
    ctx.arc(hx, hy, cellSize * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EEF2FF';
    ctx.beginPath();
    ctx.arc(hx - cellSize * 0.12, hy - cellSize * 0.1, cellSize * 0.1, 0, Math.PI * 2);
    ctx.arc(hx + cellSize * 0.12, hy - cellSize * 0.1, cellSize * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
