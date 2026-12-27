/**
 * Текстура ламинации «под дерево» — рисуется в браузере по цвету декора (без картинок).
 * Волокна: сумма волн со своим шагом и фазой, изгиб волокна вдоль доски, переливы тона (светлые и тёмные прожилки),
 * поры — короткие тёмные чёрточки вдоль волокна. Оттенки — того же тона, что декор (насыщенно, без серого).
 * Плитка 1200 × 160 мм (1 px = 1 мм), горизонтальная и вертикальная; результат кешируется по цвету.
 */
const cache = new Map();

function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  const n = m ? parseInt(m[1], 16) : 0x7a4a2a;
  let r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToRgb(h, s, l) {
  if (!s) return [l, l, l].map((v) => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255));
}
/** Повторяемый случайный ряд (одинаковая текстура при каждом показе). */
function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => ((x ^= x << 13, x ^= x >>> 17, x ^= x << 5) >>> 0) / 4294967296;
}

function render(hex) {
  const W = 1200, H = 160;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  const [h, s, l] = hexToHsl(hex);
  const rnd = rng(parseInt(String(hex).replace('#', ''), 16) || 7);
  // Волны волокон: шаг 2–40 мм, у каждой своя фаза и сила
  // Тонкие волокна 0,8–6 мм и редкие широкие полосы годовых колец 10–30 мм
  // Бесшовно по высоте плитки: целое число периодов на H
  const kY = (period) => (Math.PI * 2 * Math.max(1, Math.round(H / period))) / H;
  const waves = Array.from({ length: 11 }, (_, i) => ({ f: kY(i < 2 ? 10 + rnd() * 20 : 0.8 + rnd() * 5), p: rnd() * 6.3, a: (i < 2 ? 0.8 : 0.5) * (0.6 + rnd() * 0.6) }));
  const aSum = waves.reduce((t, w) => t + w.a, 0);
  // Изгиб волокна вдоль доски и «доски» разного тона
  // Волокно почти прямое: плавный изгиб на длине 0,6–2 м, амплитуда 0,5–2,5 мм
  // Бесшовно по длине плитки: целое число периодов на W
  const kX = (period) => (Math.PI * 2 * Math.max(1, Math.round(W / period))) / W;
  const bends = Array.from({ length: 3 }, () => ({ f: kX(600 + rnd() * 1400), p: rnd() * 6.3, a: 0.5 + rnd() * 2 }));
  const boards = Array.from({ length: 5 }, () => ({ f: kX(300 + rnd() * 700), p: rnd() * 6.3, a: 0.03 + rnd() * 0.04 }));
  const sat = Math.min(0.95, s * 1.12 + 0.04);
  for (let x = 0; x < W; x++) {
    const bend = bends.reduce((t, b) => t + b.a * Math.sin(x * b.f + b.p), 0);
    const tone = boards.reduce((t, b) => t + b.a * Math.sin(x * b.f + b.p), 0);
    for (let y = 0; y < H; y++) {
      // Мягкие годичные слои и мелкие поры без скачка на границах плитки.
      const layer = y + bend + 1.7*Math.sin(y*kY(80) + .45*Math.sin(x*kX(600)));
      const late = Math.pow(.5+.5*Math.cos(layer*kY(23)),9);
      const yy = y + .55*Math.sin(layer*kY(40));
      let v = 0;
      for (const w of waves) v += w.a * Math.sin(yy * w.f + w.p + bend * w.f + Math.sin(x * kX(3000) + w.p) * 0.35);
      v /= aSum;                                     // −1…1
      const grain = Math.pow(Math.abs(v), 0.7) * Math.sign(v);
      // Светлые места чуть теплее и насыщеннее, тёмные прожилки — глубже
      const L = Math.max(0.03, Math.min(0.92, l * (1 + 0.19 * grain + tone - .075*late + .015) + (grain > 0.6 ? 0.02 : 0)));
      const S = Math.min(1, sat * (grain < -0.4 ? 1.12 : 1));
      const H2 = h + (grain > 0 ? -0.006 : 0.004);
      const [r, g, b] = hslToRgb((H2 + 1) % 1, S, L);
      const i = (y * W + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // Поры: короткие тёмные чёрточки вдоль волокна
  ctx.strokeStyle = `rgba(${hslToRgb(h, sat, l * 0.45).join(',')},0.35)`;
  ctx.lineWidth = 0.5;
  for (let k = 0; k < 1400; k++) {
    const x = rnd() * W, y = rnd() * H, len = 2 + rnd() * 9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rnd() - 0.5) * 0.6); ctx.stroke();
  }
  const hUrl = cv.toDataURL('image/jpeg', 0.9);
  // Вертикальная плитка — поворот на 90°
  const cv2 = document.createElement('canvas');
  cv2.width = H; cv2.height = W;
  const c2 = cv2.getContext('2d');
  c2.translate(H, 0); c2.rotate(Math.PI / 2); c2.drawImage(cv, 0, 0);
  return { h: hUrl, v: cv2.toDataURL('image/jpeg', 0.9), w: W, hgt: H };
}

/** Плитки текстуры для цвета декора: {h, v (data-URL), w, hgt} — размеры в мм. */
export function woodTexture(hex) {
  const key = String(hex || '').toLowerCase();
  if (!cache.has(key)) cache.set(key, typeof document === 'undefined' ? null : render(key));
  return cache.get(key);
}

/** Цвет «не белый» — для светотени, сохраняющей насыщенность. */
export function isColored(hex) {
  const [, s, l] = hexToHsl(hex);
  return l < 0.85 || s > 0.25;
}
