import type { HeartVerdict } from '../types/heart';
import { computeHeartVisualState, getContrastSummary } from './heartMath';
import { formatFrenchDate } from './storage';

function drawHeartPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): void {
  const s = size / 220;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 86);
  ctx.bezierCurveTo(-18, 68, -104, 16, -104, -44);
  ctx.bezierCurveTo(-104, -84, -72, -108, -36, -108);
  ctx.bezierCurveTo(-14, -108, -3, -95, 0, -82);
  ctx.bezierCurveTo(3, -95, 14, -108, 36, -108);
  ctx.bezierCurveTo(72, -108, 104, -84, 104, -44);
  ctx.bezierCurveTo(104, 16, 18, 68, 0, 86);
  ctx.closePath();
  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function downloadVerdictPoster(verdict: HeartVerdict): void {
  const width = 1600;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const lovedVisual = computeHeartVisualState(verdict.loved.percent);
  const leastVisual = computeHeartVisualState(verdict.least.percent);
  const contrast = getContrastSummary(verdict.loved.percent, verdict.least.percent);

  // Obsidian background
  ctx.fillStyle = '#070709';
  ctx.fillRect(0, 0, width, height);

  // Restrained ambient glows behind each heart
  const leftGlow = ctx.createRadialGradient(430, 440, 20, 430, 440, 320);
  leftGlow.addColorStop(0, `rgba(${lovedVisual.rgb.r}, ${lovedVisual.rgb.g}, ${lovedVisual.rgb.b}, 0.22)`);
  leftGlow.addColorStop(1, 'rgba(7, 7, 9, 0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 120, width / 2, 720);

  const rightGlow = ctx.createRadialGradient(1170, 440, 20, 1170, 440, 320);
  rightGlow.addColorStop(0, `rgba(${leastVisual.rgb.r}, ${leastVisual.rgb.g}, ${leastVisual.rgb.b}, 0.22)`);
  rightGlow.addColorStop(1, 'rgba(7, 7, 9, 0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(width / 2, 120, width / 2, 720);

  // Outer editorial frame
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Header
  ctx.fillStyle = '#9DA3B0';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Pulsation', 96, 112);

  ctx.textAlign = 'right';
  ctx.fillText(formatFrenchDate(verdict.createdAt), width - 96, 112);

  // Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5F5F7';
  ctx.font = '500 58px "Fraunces", Georgia, serif';
  ctx.fillText(`Le cœur de ${verdict.userName}`, width / 2, 186);

  ctx.fillStyle = '#9DA3B0';
  ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Écart de ${contrast.gap} points · ${contrast.headline}`,
    width / 2,
    228
  );

  // Center vertical divider
  ctx.beginPath();
  ctx.moveTo(width / 2, 286);
  ctx.lineTo(width / 2, 845);
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.stroke();

  const drawPanel = (
    cx: number,
    kicker: string,
    name: string,
    reason: string,
    visual: ReturnType<typeof computeHeartVisualState>
  ) => {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9DA3B0';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(kicker, cx, 326);

    // Outer subtle ring
    ctx.beginPath();
    ctx.arc(cx, 466, 122, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${visual.rgb.r}, ${visual.rgb.g}, ${visual.rgb.b}, 0.25)`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Sculpted heart fill
    drawHeartPath(ctx, cx, 474, 176);
    const grad = ctx.createRadialGradient(cx - 32, 420, 12, cx, 474, 140);
    grad.addColorStop(0, visual.highlightHex);
    grad.addColorStop(0.55, visual.baseHex);
    grad.addColorStop(1, visual.deepHex);
    ctx.fillStyle = grad;
    ctx.fill();

    // Specular rim stroke
    ctx.strokeStyle = visual.rimHex;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Name
    ctx.fillStyle = '#F5F5F7';
    ctx.font = '500 42px "Fraunces", Georgia, serif';
    ctx.fillText(name, cx, 646, 560);

    // Percent + meta
    ctx.fillStyle = visual.highlightHex;
    ctx.font = '600 32px "JetBrains Mono", monospace';
    ctx.fillText(`${visual.percent} %`, cx, 694);

    ctx.fillStyle = '#9DA3B0';
    ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${visual.label} · ${visual.bpm} BPM`, cx, 728);

    // Reason quotation
    ctx.fillStyle = '#E4E6EC';
    ctx.font = 'italic 400 22px "Fraunces", Georgia, serif';
    const lines = wrapText(ctx, `« ${reason} »`, 520, 3);
    lines.forEach((line, idx) => {
      ctx.fillText(line, cx, 778 + idx * 32);
    });
  };

  drawPanel(
    430,
    'La personne aimée le plus',
    verdict.loved.name,
    verdict.loved.reason,
    lovedVisual
  );
  drawPanel(
    1170,
    'La personne aimée le moins',
    verdict.least.name,
    verdict.least.reason,
    leastVisual
  );

  // Bottom thermal spectrum bar
  const barX = 160;
  const barW = width - 320;
  const barY = 918;
  const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  barGrad.addColorStop(0, '#1464F6');
  barGrad.addColorStop(0.25, '#3B5CF0');
  barGrad.addColorStop(0.5, '#7E3AD6');
  barGrad.addColorStop(0.75, '#CC2272');
  barGrad.addColorStop(1, '#E51538');

  ctx.fillStyle = barGrad;
  ctx.fillRect(barX, barY, barW, 6);

  const drawMarker = (percent: number, label: string, above: boolean) => {
    const mx = barX + (percent / 100) * barW;
    ctx.beginPath();
    ctx.arc(mx, barY + 3, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#F5F5F7';
    ctx.fill();

    ctx.fillStyle = '#C9CDD8';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, mx, above ? barY - 14 : barY + 32);
  };

  drawMarker(verdict.least.percent, `${verdict.least.name} (${verdict.least.percent} %)`, false);
  drawMarker(verdict.loved.percent, `${verdict.loved.name} (${verdict.loved.percent} %)`, true);

  const link = document.createElement('a');
  const safeName = verdict.userName
    .toLowerCase()
    .replace(/[^a-z0-9à-ÿ]+/gi, '-')
    .replace(/^-|-$/g, '');
  link.download = `pulsation-${safeName || 'bilan'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
