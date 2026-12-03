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

export function drawModeEntities(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cellSize: number,
  nowMs: number,
): void {
  // Bricks / Statues
  for (const obs of state.obstacles) {
    const x = obs.x * cellSize;
    const y = obs.y * cellSize;
    const pad = cellSize * 0.08;
    const w = cellSize - pad * 2;
    ctx.fillStyle = state.gameMode === 'estatuas' ? '#9CA3AF' : '#B45309';
    ctx.strokeStyle = 'rgba(12, 36, 35, 0.45)';
    ctx.lineWidth = Math.max(1, cellSize * 0.05);
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, w, w, cellSize * 0.16);
    ctx.fill();
    ctx.stroke();
  }

  // Sokoban pads & crates
  for (const padCell of state.pads) {
    const cx = (padCell.x + 0.5) * cellSize;
    const cy = (padCell.y + 0.5) * cellSize;
    ctx.strokeStyle = '#FFC93C';
    ctx.lineWidth = Math.max(2, cellSize * 0.08);
    ctx.beginPath();
    ctx.arc(cx, cy, cellSize * 0.34, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const crate of state.crates) {
    const x = crate.x * cellSize + cellSize * 0.1;
    const y = crate.y * cellSize + cellSize * 0.1;
    const s = cellSize * 0.8;
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = Math.max(1.5, cellSize * 0.06);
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
  }

  // Portals
  if (state.portals) {
    const pairs = [
      { cell: state.portals.a, color: '#38BDF8' },
      { cell: state.portals.b, color: '#FB923C' },
    ];
    for (const p of pairs) {
      const cx = (p.cell.x + 0.5) * cellSize;
      const cy = (p.cell.y + 0.5) * cellSize;
      const pulse = 1 + 0.08 * Math.sin(nowMs * 0.008);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(2.5, cellSize * 0.11);
      ctx.beginPath();
      ctx.arc(cx, cy, cellSize * 0.36 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Poison fruit (plum purple with glowing green dot)
  if (state.poisonFood) {
    const cx = (state.poisonFood.x + 0.5) * cellSize;
    const cy = (state.poisonFood.y + 0.5) * cellSize;
    const r = cellSize * 0.34;
    ctx.fillStyle = '#5B2A86';
    ctx.strokeStyle = 'rgba(12, 36, 35, 0.55)';
    ctx.lineWidth = Math.max(1.2, cellSize * 0.045);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7ED957';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Key & Chest
  if (state.keyCell) {
    const cx = (state.keyCell.x + 0.5) * cellSize;
    const cy = (state.keyCell.y + 0.5) * cellSize;
    ctx.strokeStyle = '#FFC93C';
    ctx.lineWidth = Math.max(2, cellSize * 0.09);
    ctx.beginPath();
    ctx.arc(cx - cellSize * 0.12, cy, cellSize * 0.14, 0, Math.PI * 2);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + cellSize * 0.24, cy);
    ctx.stroke();
  }
  if (state.chestCell) {
    const x = state.chestCell.x * cellSize + cellSize * 0.12;
    const y = state.chestCell.y * cellSize + cellSize * 0.18;
    const w = cellSize * 0.76;
    const h = cellSize * 0.64;
    ctx.fillStyle = state.hasKey ? '#FFC93C' : '#92400E';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = Math.max(1.2, cellSize * 0.05);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, cellSize * 0.12);
    ctx.fill();
    ctx.stroke();
  }
}
