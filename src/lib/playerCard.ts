// Cartita del jugador: se dibuja en un <canvas> para usarla igual en la pantalla, en el PNG descargable y en el PDF.
import { getSettings } from './settingsStore';
import { LOGO_BASE64 } from './logoData';

export type CardStats = { key: string; label: string; value: number }[];

const POS_ABBR: Record<string, string> = {
  'portero': 'POR', 'arquero': 'ARQ', 'lateral derecho': 'LD', 'lateral izquierdo': 'LI', 'defensa central': 'DFC',
  'mediocentro defensivo': 'MCD', 'volante de contención': 'VC', 'mediocentro': 'MC', 'mediocampista': 'MC',
  'mediapunta': 'MP', 'enganche': 'ENG', 'extremo derecho': 'ED', 'extremo izquierdo': 'EI', 'delantero centro': 'DC',
  'delantero': 'DC', 'polivalente': 'POL',
};

export function positionAbbr(position?: string): string {
  const p = (position || '').trim().toLowerCase();
  return POS_ABBR[p] || (p ? p.slice(0, 3).toUpperCase() : 'JUG');
}

export function cardStats(athlete: any): CardStats {
  const r = athlete?.ratings || {};
  const v = (n: any) => Math.max(1, Math.min(99, Math.round(Number(n) || 70)));
  return [
    { key: 'speed', label: 'VEL', value: v(r.speed) },
    { key: 'passing', label: 'PAS', value: v(r.passing) },
    { key: 'shooting', label: 'TIR', value: v(r.shooting) },
    { key: 'agility', label: 'AGI', value: v(r.agility) },
    { key: 'tactics', label: 'TÁC', value: v(r.tactics) },
    { key: 'tackling', label: 'DEF', value: v(r.tackling) },
  ];
}

export function overallRating(athlete: any): number {
  const s = cardStats(athlete);
  return Math.round(s.reduce((a, b) => a + b.value, 0) / s.length);
}

type Tier = { name: string; from: string; to: string; edge: string; ink: string; soft: string };
export function cardTier(overall: number): Tier {
  if (overall >= 85) return { name: 'Élite', from: '#10b981', to: '#022c22', edge: '#6ee7b7', ink: '#ffffff', soft: 'rgba(255,255,255,0.75)' };
  if (overall >= 75) return { name: 'Oro', from: '#fbe7a1', to: '#b8862b', edge: '#fff4c9', ink: '#2a1b02', soft: 'rgba(42,27,2,0.7)' };
  if (overall >= 65) return { name: 'Plata', from: '#f1f4f7', to: '#8e99a6', edge: '#ffffff', ink: '#1c232b', soft: 'rgba(28,35,43,0.7)' };
  return { name: 'Bronce', from: '#f0c39c', to: '#8f5530', edge: '#ffe1c7', ink: '#2b1407', soft: 'rgba(43,20,7,0.7)' };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function cardPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = w * 0.07, notch = w * 0.12, dip = h * 0.018;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w / 2 - notch, y);
  ctx.quadraticCurveTo(x + w / 2, y + dip * 2.2, x + w / 2 + notch, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h * 0.82);
  ctx.quadraticCurveTo(x + w, y + h * 0.9, x + w * 0.5, y + h);
  ctx.quadraticCurveTo(x, y + h * 0.9, x, y + h * 0.82);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight = 700, family = 'Space Grotesk') {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px "${family}", system-ui, sans-serif`;
    if (ctx.measureText(text).width <= maxW) break;
    s -= 2;
  } while (s > 14);
  return s;
}

/** Dibuja la cartita y devuelve un PNG (data URL). Tamaño base 720x1008. */
export async function renderPlayerCard(athlete: any, scale = 1): Promise<string> {
  const W = 720, H = 1008;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  try { await (document as any).fonts?.ready; } catch { /* sin fuentes web: usa la del sistema */ }

  const settings = getSettings();
  const overall = overallRating(athlete);
  const tier = cardTier(overall);
  const stats = cardStats(athlete);
  const [photo, logo] = await Promise.all([loadImage(athlete?.photo || ''), loadImage(settings.schoolLogo || LOGO_BASE64)]);

  const x = 20, y = 20, w = W - 40, h = H - 40;

  // Sombra y fondo con degradado
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  cardPath(ctx, x, y, w, h);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, tier.from);
  g.addColorStop(0.55, tier.to);
  g.addColorStop(1, tier.from);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  // Brillos diagonales
  ctx.save();
  cardPath(ctx, x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  for (let i = -3; i < 8; i++) {
    ctx.beginPath();
    const sx = x + i * 130;
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + 50, y);
    ctx.lineTo(sx + 50 - 420, y + h);
    ctx.lineTo(sx - 420, y + h);
    ctx.closePath();
    if (i % 2 === 0) ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Luz radial detrás de la foto
  const rg = ctx.createRadialGradient(x + w * 0.62, y + h * 0.3, 10, x + w * 0.62, y + h * 0.3, w * 0.5);
  rg.addColorStop(0, 'rgba(255,255,255,0.35)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(x, y, w, h);

  // Foto con desvanecido inferior
  const px = x + w * 0.3, py = y + 70, ps = w * 0.62;
  const off = document.createElement('canvas');
  off.width = ps; off.height = ps;
  const o = off.getContext('2d')!;
  if (photo) {
    const m = Math.min(photo.width, photo.height);
    o.drawImage(photo, (photo.width - m) / 2, (photo.height - m) / 2, m, m, 0, 0, ps, ps);
  } else {
    o.fillStyle = 'rgba(0,0,0,0.18)';
    o.fillRect(0, 0, ps, ps);
    o.fillStyle = tier.ink;
    o.font = `700 ${ps * 0.45}px "Space Grotesk", system-ui, sans-serif`;
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    o.fillText((athlete?.name || '?').charAt(0).toUpperCase(), ps / 2, ps / 2);
  }
  o.globalCompositeOperation = 'destination-in';
  const fade = o.createLinearGradient(0, 0, 0, ps);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.1, 'rgba(0,0,0,1)');
  fade.addColorStop(0.72, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  o.fillStyle = fade;
  o.fillRect(0, 0, ps, ps);
  const side = o.createLinearGradient(0, 0, ps, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.12, 'rgba(0,0,0,1)');
  side.addColorStop(0.88, 'rgba(0,0,0,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  o.fillStyle = side;
  o.fillRect(0, 0, ps, ps);
  ctx.drawImage(off, px, py);
  ctx.restore();

  // Borde interno
  ctx.save();
  cardPath(ctx, x + 14, y + 14, w - 28, h - 28);
  ctx.strokeStyle = tier.edge;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = tier.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Media, posición, escudo y categoría (columna izquierda)
  const cx = x + 118;
  ctx.font = `700 150px "Space Grotesk", system-ui, sans-serif`;
  ctx.fillText(String(overall), cx, y + 215);
  ctx.font = `700 52px "Space Grotesk", system-ui, sans-serif`;
  ctx.fillText(positionAbbr(athlete?.position), cx, y + 278);
  ctx.fillStyle = tier.soft;
  ctx.fillRect(cx - 46, y + 302, 92, 3);
  if (logo) {
    const ls = 92, r = logo.width / logo.height;
    const lw = r >= 1 ? ls : ls * r, lh = r >= 1 ? ls / r : ls;
    ctx.drawImage(logo, cx - lw / 2, y + 322 + (ls - lh) / 2, lw, lh);
  }
  ctx.fillStyle = tier.ink;
  ctx.font = `700 30px "Space Grotesk", system-ui, sans-serif`;
  ctx.fillText((athlete?.category || '').toUpperCase(), cx, y + 462);

  // Nombre
  const name = (athlete?.name || 'Jugador').trim();
  const parts = name.split(/\s+/);
  const shown = (parts.length > 1 ? parts[0] + ' ' + parts[parts.length - 1] : name).toUpperCase();
  const ny = y + 590;
  fitText(ctx, shown, w - 90, 62);
  ctx.fillText(shown, x + w / 2, ny);
  ctx.fillStyle = tier.soft;
  ctx.fillRect(x + 70, ny + 24, w - 140, 3);

  // Atributos: 2 columnas x 3 filas
  ctx.fillStyle = tier.ink;
  const colX = [x + w * 0.3, x + w * 0.7];
  const rowY = [ny + 100, ny + 170, ny + 240];
  stats.forEach((s, i) => {
    const cxi = colX[i < 3 ? 0 : 1], cy = rowY[i % 3];
    ctx.textAlign = 'right';
    ctx.font = `700 56px "Space Grotesk", system-ui, sans-serif`;
    ctx.fillText(String(s.value), cxi - 8, cy);
    ctx.textAlign = 'left';
    ctx.font = `600 44px "Space Grotesk", system-ui, sans-serif`;
    ctx.fillText(s.label, cxi + 8, cy);
  });
  ctx.fillStyle = tier.soft;
  ctx.fillRect(x + w / 2 - 1.5, rowY[0] - 50, 3, rowY[2] - rowY[0] + 60);

  // Pie: nombre de la escuelita
  ctx.textAlign = 'center';
  ctx.fillStyle = tier.soft;
  const brand = ((settings.schoolName || '').trim() || 'FútbolPro').toUpperCase();
  fitText(ctx, brand, w * 0.5, 24, 600);
  ctx.fillText(brand, x + w / 2, y + h - 70);

  return canvas.toDataURL('image/png');
}

export async function downloadPlayerCard(athlete: any) {
  const url = await renderPlayerCard(athlete, 1.5);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Cartita_${(athlete?.name || 'jugador').replace(/\s+/g, '_')}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
