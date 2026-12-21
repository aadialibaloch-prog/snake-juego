import { BRAND_NAME, SITE_URL } from '../platform/config';
import { resolvePalette } from '../render/themes';
import { getLocalDateKey, type StoredProgress } from './store';

export async function generateShareImageBlob(
  score: number,
  bestScore: number,
  streak: number,
  envId: string,
  colorId: string,
): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 315;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  const palette = resolvePalette(envId, colorId);

  // Background
  ctx.fillStyle = '#0E5F57';
  ctx.fillRect(0, 0, 600, 315);

  ctx.fillStyle = palette.boardLight;
  ctx.beginPath();
  ctx.roundRect(24, 24, 552, 267, 20);
  ctx.fill();

  // Snake preview
  ctx.strokeStyle = palette.snakeBody;
  ctx.lineWidth = 32;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(90, 220);
  ctx.lineTo(220, 220);
  ctx.lineTo(220, 150);
  ctx.lineTo(310, 150);
  ctx.stroke();

  // Head
  ctx.fillStyle = palette.snakeHead;
  ctx.beginPath();
  ctx.arc(316, 150, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(324, 141, 6, 0, Math.PI * 2);
  ctx.arc(324, 159, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.eyePupil;
  ctx.beginPath();
  ctx.arc(326, 141, 3, 0, Math.PI * 2);
  ctx.arc(326, 159, 3, 0, Math.PI * 2);
  ctx.fill();

  // Score text
  ctx.fillStyle = '#0C2423';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(BRAND_NAME, 56, 76);

  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(`${score} pts`, 370, 145);

  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#173F3C';
  ctx.fillText(`Récord: ${bestScore}`, 370, 185);
  if (streak > 0) {
    ctx.fillText(`Racha: ${streak} días`, 370, 218);
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareScoreCard(
  score: number,
  bestScore: number,
  streak: number,
  envId: string,
  colorId: string,
): Promise<'shared' | 'downloaded' | 'copied'> {
  const text = `${BRAND_NAME} · 🍎 ${score}${streak > 0 ? ` · 🔥 ${streak} días` : ''}`;
  const blob = await generateShareImageBlob(score, bestScore, streak, envId, colorId);

  if (blob && typeof navigator.share === 'function') {
    const file = new File([blob], 'snake-juego.png', { type: 'image/png' });
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ title: BRAND_NAME, text, files: [file] });
        return 'shared';
      } catch {
        // Fallback below
      }
    }
  }

  if (blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'snake-juego.png';
    a.click();
    URL.revokeObjectURL(url);
    return 'downloaded';
  }

  if (navigator.clipboard?.writeText) {
    const shareTarget = SITE_URL || window.location.origin;
    await navigator.clipboard.writeText(`${text} ${shareTarget}/`);
  }
  return 'copied';
}

export function renderSevenDayChartSvg(progress: StoredProgress, now = new Date()): string {
  const days: number[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = getLocalDateKey(d);
    days.push(progress.dailyScores[key] ?? 0);
  }
  const max = Math.max(10, ...days);
  const bars = days
    .map((val, idx) => {
      const h = Math.max(4, Math.round((val / max) * 44));
      const x = idx * 24 + 4;
      const y = 50 - h;
      return `<rect x="${x}" y="${y}" width="16" height="${h}" rx="4" fill="#17967F" />`;
    })
    .join('');

  return `<svg viewBox="0 0 172 54" width="172" height="54" aria-label="Últimos 7 días">${bars}</svg>`;
}
