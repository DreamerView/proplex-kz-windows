/**
 * Обстановка «Живого вида» из комнаты — в духе интерьерного фото. Всё рисуется в браузере (canvas), без картинок:
 *  windowBackdrop — вид за окном на выбор (BACKDROPS): солнечный двор и берёза у окна; чуть «вне фокуса»;
 *  outdoorSky — небо-панорама с улицы под тот же вид (горы, дома или зелень у горизонта);
 *  leafCookie — маска прожектора (SpotLight.map): солнечное пятно с тенями листьев и веток, к краю гаснет;
 *  oakMaps — светлый дуб подоконника: цвет и рельеф, волокна вдоль X, ламели, поры, сердцевинные лучи; бесшовно;
 *  vaseWithBranch — матовая керамическая ваза с веткой (оливка / эвкалипт).
 * three.js не импортируется: каждая функция получает модуль T. Единицы — мм, Y вверх, Z к комнате.
 * Результат повторяем (свой генератор случайных чисел); dispose() освобождает всё созданное.
 */
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Повторяемый случайный ряд (mulberry32): R() — 0…1, R.r(a, b) — число в диапазоне, R.i(n) — целое 0…n−1. */
function rng(seed) {
  let a = (seed >>> 0) || 0x2f6b1a3d;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.r = (lo, hi) => lo + (hi - lo) * next();
  next.i = (n) => Math.floor(next() * n);
  next.g = () => (next() + next() + next() - 1.5) / 1.5;   // примерно нормальное, −1…1
  return next;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const HAS_FILTER = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;

/** Кладёт src в прямоугольник (x, y, w, h) ctx с размытием r px. Без ctx.filter (старый Safari) — уменьшение и растяжка. */
function drawBlurred(ctx, src, r, x, y, w, h) {
  if (r > 0.3 && HAS_FILTER) {
    ctx.filter = `blur(${r}px)`;
    ctx.drawImage(src, x, y, w, h);
    ctx.filter = 'none';
    return;
  }
  if (r > 0.3) {
    // Уменьшаем вдвое ступенями до шага ≈ r, обратная растяжка со сглаживанием даёт мягкость
    const need = (r * src.width) / w / 1.4;
    for (let k = 1; k * 2 <= need * 1.5 && src.width > 8; k *= 2) {
      const n = canvas(Math.max(1, Math.round(src.width / 2)), Math.max(1, Math.round(src.height / 2)));
      n.getContext('2d').drawImage(src, 0, 0, n.width, n.height);
      src = n;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  ctx.drawImage(src, x, y, w, h);
}

/** Мягкое пятно (эллипс с радиальным спадом к прозрачному краю). */
function blob(ctx, x, y, rx, ry, rgb, a, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(rx, ry);
  const c = `${rgb[0]},${rgb[1]},${rgb[2]}`;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${c},${a})`);
  g.addColorStop(0.35, `rgba(${c},${a * 0.82})`);
  g.addColorStop(0.7, `rgba(${c},${a * 0.3})`);
  g.addColorStop(1, `rgba(${c},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

/** Лист: от черенка (x, y) по углу ang, длина len, ширина wid; mid — где лист шире всего (доля длины). */
function leafPath(p, x, y, ang, len, wid, mid = 0.42) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const ux = c * len, uy = s * len, vx = -s * wid, vy = c * wid;
  p.moveTo(x, y);
  p.quadraticCurveTo(x + ux * mid + vx, y + uy * mid + vy, x + ux, y + uy);
  p.quadraticCurveTo(x + ux * mid - vx, y + uy * mid - vy, x, y);
}

/** Россыпь листьев вокруг (cx, cy) по корзинам цвета: тёмные (в тени) — к низу справа, светлые (на солнце) — к верху слева. */
function leafCluster(paths, R, cx, cy, rad, n, lmin, lmax) {
  const nb = paths.length;
  for (let i = 0; i < n; i++) {
    const dx = R.g() * rad * 1.2, dy = R.g() * rad;
    const len = R.r(lmin, lmax), wid = len * R.r(0.5, 0.72);   // лист берёзы — широкий, ромбически-яйцевидный
    const ang = Math.PI / 2 + R.r(-1.5, 1.5);                  // больше книзу — листья берёзы свисают
    const lit = 0.5 + (0.42 * (-dx - dy)) / (rad * 1.6) + R.r(-0.33, 0.33);
    leafPath(paths[clamp(Math.floor(lit * nb), 0, nb - 1)], cx + dx, cy + dy, ang, len, wid);
  }
}

function fillBuckets(ctx, pal, paths, alpha = 1) {
  ctx.globalAlpha = alpha;
  pal.forEach((col, i) => { ctx.fillStyle = col; ctx.fill(paths[i]); });
  ctx.globalAlpha = 1;
}

// ---------- Вид за окном: четыре фона ----------
/** Фоны за окном (порядок — как в переключателе «Живого вида»). */
export const BACKDROPS = [
  { id: 'garden', name: 'Солнечный двор' },
  { id: 'birchPhoto', name: 'Берёза у окна' },
];
// Картинка 2048×1280 с полем BP под размытие. Масштаб — «как глаз видит из комнаты»: картинка ≈ 55° по ширине,
// окно из исходной точки — средние ≈ 40 % ширины и строки ≈ 0,23…0,9 высоты. Горизонт — на уровне глаз (HZ)
const BW = 2048, BH = 1280, BP = 40, HZ = Math.round(0.55 * BH);
const mixc = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// Середина картинки — за импостом двустворчатого окна, края — шов зеркального повтора: там прямых вертикалей нет
const freeX = (x) => Math.abs(x / BW - 0.5) > 0.035 && x > 0.05 * BW && x < 0.95 * BW;

/** Холст с полем, слои (в долю разрешения — для размытых планов) и наложение слоя с размытием. */
function stage(seed) {
  const FW = BW + 2 * BP, FH = BH + 2 * BP;
  const main = canvas(FW, FH), m = main.getContext('2d');
  m.setTransform(1, 0, 0, 1, BP, BP);
  const layer = (s = 0.5) => {
    const cv = canvas(Math.round(FW * s), Math.round(FH * s)), c = cv.getContext('2d');
    c.setTransform(s, 0, 0, s, BP * s, BP * s);
    return { cv, c };
  };
  const put = (L, r = 0, alpha = 1, op = 'source-over') => {
    m.save();
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalAlpha = alpha;
    m.globalCompositeOperation = op;
    drawBlurred(m, L.cv, r, 0, 0, FW, FH);
    m.restore();
  };
  return { main, m, layer, put, R: rng(seed), FW, FH };
}

/** Небо: зенит → дымка у горизонта; кучевые облака (у горизонта — мельче и бледнее). */
function paintSky(S, { top, mid, low, clouds = 7, cloudY = 0.36 }) {
  const { m, R } = S;
  const g = m.createLinearGradient(0, -BP, 0, HZ);
  g.addColorStop(0, top); g.addColorStop(0.6, mid); g.addColorStop(1, low);
  m.fillStyle = g;
  m.fillRect(-BP, -BP, BW + 2 * BP, HZ + BP + 4);
  const L = S.layer(0.5), c = L.c;
  for (let i = 0; i < clouds; i++) {
    const cy = R.r(0.03, cloudY) * BH, k = 1 - (0.75 * cy) / HZ, w = R.r(140, 330) * k, cx = R.r(-0.05, 1.05) * BW;
    for (let j = 0; j < 9; j++) {
      blob(c, cx + R.g() * w * 0.7, cy - Math.abs(R.g()) * w * 0.22, w * R.r(0.2, 0.42), w * R.r(0.14, 0.26), [255, 255, 255], R.r(0.5, 0.85) * (0.55 + 0.45 * k));
    }
    blob(c, cx, cy + w * 0.05, w * 0.75, w * 0.08, [214, 224, 236], 0.4 * k);   // плоское затенённое дно
  }
  for (let i = 0; i < 4; i++) blob(c, R.r(0, 1) * BW, R.r(0.02, 0.2) * BH, R.r(300, 600), R.r(14, 30), [255, 255, 255], R.r(0.25, 0.45), R.r(-0.08, 0.08));
  S.put(L, 4);
}

/** Земля от y0 вниз: градиент и трава штрихами (к низу — длиннее, по корзинам цвета — одной заливкой на цвет). */
function paintGround(S, y0, near, far, pal, { n = 26000, maxLen = 26, stripes = 0, flowers = 0 } = {}) {
  const { m, R } = S;
  const g = m.createLinearGradient(0, y0, 0, BH + BP);
  g.addColorStop(0, far); g.addColorStop(1, near);
  m.fillStyle = g;
  m.fillRect(-BP, y0, BW + 2 * BP, BH + BP - y0);
  // Пятна травы светлее и темнее — сплюснутые перспективой (у горизонта — мельче)
  const sp = S.layer(0.5);
  for (let i = 0; i < 90; i++) {
    const t = Math.pow(R(), 0.9), y = y0 + 6 + t * (BH - y0), r = 30 + 260 * t;
    blob(sp.c, R.r(-80, BW + 80), y, r * R.r(1.2, 2.4), r * R.r(0.12, 0.22), R() < 0.55 ? [70, 104, 40] : [196, 214, 140], R.r(0.18, 0.32));
  }
  S.put(sp, 3);
  if (flowers) {                                          // полевые цветы — белые и жёлтые точки, к низу крупнее
    const fp = [new Path2D(), new Path2D()];
    for (let i = 0; i < flowers; i++) {
      const t = Math.pow(R(), 0.7), y = y0 + 8 + t * (BH - y0), r = 0.5 + 2.6 * t, x = R.r(0, BW);
      const p = fp[R() < 0.6 ? 0 : 1];
      p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU);
    }
    m.fillStyle = 'rgba(250,250,244,0.85)'; m.fill(fp[0]);
    m.fillStyle = 'rgba(244,214,92,0.85)'; m.fill(fp[1]);
  }
  if (stripes) {                                          // полосы стрижки газона — в перспективе, у горизонта уже
    for (let i = 0; i < stripes; i++) {
      const a = y0 + (BH + BP - y0) * Math.pow(i / stripes, 1.8), b = y0 + (BH + BP - y0) * Math.pow((i + 0.5) / stripes, 1.8);
      m.fillStyle = 'rgba(255,255,220,0.07)';
      m.fillRect(-BP, a, BW + 2 * BP, b - a);
    }
  }
  const L = S.layer(1), c = L.c, ps = pal.map(() => new Path2D());
  for (let i = 0; i < n; i++) {
    const t = Math.pow(R(), 0.8), y = y0 + 4 + t * (BH + BP - y0), len = 1.5 + maxLen * t * t, x = R.r(-BP, BW + BP);
    const p = ps[R.i(ps.length)];
    p.moveTo(x, y);
    p.quadraticCurveTo(x + R.g() * len * 0.2, y - len * 0.6, x + R.g() * len * 0.45, y - len);
  }
  c.lineCap = 'round';
  pal.forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 1 + 0.4 * (i % 2); c.stroke(ps[i]); });
  S.put(L, 0.9, 0.85);
}

/** Крона лиственного дерева: мягкие массы (в тени — темнее) и мелкие пятна листвы, свет — сверху слева. */
function crown(c, R, cx, cy, rx, ry, pal, hazeRgb, haze, { dots = 500, dot = 3, airy = 0 } = {}) {
  const cols = pal.map((h) => mixc(rgbOf(h), hazeRgb, haze));
  const lobes = [];
  for (let i = 0, n = 6 + R.i(5); i < n; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * 0.55;
    lobes.push([cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, rx * R.r(0.35, 0.55), ry * R.r(0.35, 0.6) * (1 + airy * 0.4)]);
  }
  for (const [x, y, a, b] of lobes) blob(c, x, y + b * 0.15, a * 1.15, b * 1.1, cols[0], 0.8 - 0.35 * airy);
  for (const [x, y, a, b] of lobes) blob(c, x - a * 0.15, y - b * 0.2, a * 0.8, b * 0.75, cols[2], 0.55 - 0.2 * airy);
  const ps = cols.map(() => new Path2D());
  for (let i = 0; i < dots; i++) {
    const [lx, ly, a, b] = lobes[R.i(lobes.length)];
    const x = lx + R.g() * a, y = ly + R.g() * b * (1 + airy * 0.5);
    const lit = 0.5 + 0.38 * (-(x - cx) / rx - 1.2 * (y - cy) / ry) + R.r(-0.3, 0.3);
    const r = dot * R.r(0.6, 1.3);
    const p = ps[clamp(Math.floor(lit * cols.length), 0, cols.length - 1)];
    p.moveTo(x + r, y);
    if (airy) p.ellipse(x, y, r * 0.8, r * 1.25, 0, 0, TAU); else p.arc(x, y, r, 0, TAU);
  }
  cols.forEach((col, i) => { c.fillStyle = css(col, 0.92); c.fill(ps[i]); });
}

/** Берёза вдали: тонкий белый ствол с чёрными чёрточками, ветви, ажурная поникшая крона. */
function birchTree(c, R, x, base, h, hazeRgb, haze) {
  const w = Math.max(2.5, h * 0.026), lean = R.r(-0.04, 0.04), ph = R() * TAU;
  const at = (t) => x + lean * h * t + Math.sin(t * 4 + ph) * w * 0.35;
  const hw = (t) => (w / 2) * (1 - 0.7 * t);
  const N = 14, p = new Path2D();
  for (let i = 0; i <= N; i++) { const t = (0.9 * i) / N; p[i ? 'lineTo' : 'moveTo'](at(t) - hw(t), base - h * t); }
  for (let i = N; i >= 0; i--) { const t = (0.9 * i) / N; p.lineTo(at(t) + hw(t), base - h * t); }
  p.closePath();
  const bark = mixc([238, 236, 228], hazeRgb, haze * 0.7), dark = mixc([40, 38, 34], hazeRgb, haze);
  // Ветви — тонкие, вверх и в стороны (под крону)
  c.strokeStyle = css(mixc([92, 84, 74], hazeRgb, haze), 0.8);
  c.lineCap = 'round';
  for (let i = 0, n = 5 + R.i(4); i < n; i++) {
    const t = R.r(0.42, 0.85), s = R() < 0.5 ? -1 : 1, L = h * R.r(0.1, 0.2);
    c.lineWidth = Math.max(0.7, w * 0.22);
    c.beginPath();
    c.moveTo(at(t), base - h * t);
    c.quadraticCurveTo(at(t) + s * L * 0.6, base - h * t - L * 0.5, at(t) + s * L * 0.8, base - h * t - L * R.r(0.5, 1.1));
    c.stroke();
  }
  c.fillStyle = css(bark);
  c.fill(p);
  // Тень справа и чёрные отметины (к комлю — гуще)
  c.save();
  c.clip(p);
  c.fillStyle = css(mixc([150, 150, 146], hazeRgb, haze), 0.55);
  for (let i = 0; i <= 8; i++) { const t = (0.9 * i) / 8; c.fillRect(at(t) + hw(t) * 0.2, base - h * t - h * 0.06, hw(t) * 1.2, h * 0.07); }
  c.fillStyle = css(dark, 0.85);
  for (let i = 0, n = Math.round(h / 9); i < n; i++) {
    const t = Math.pow(R(), 1.4) * 0.85, y = base - h * t, ww = hw(t) * 2 * R.r(0.35, 0.9);
    c.fillRect(at(t) - hw(t) + R.r(0, hw(t) * 2 - ww), y, ww, Math.max(1, w * R.r(0.12, 0.35)));
  }
  c.globalAlpha = 0.5;
  c.fillRect(at(0) - hw(0), base - h * 0.04, hw(0) * 2, h * 0.04);   // темнее у комля
  c.globalAlpha = 1;
  c.restore();
}

/** Тополь (пирамидальный) — узкая высокая крона: классика алматинских улиц. */
function poplar(c, R, x, base, h, hazeRgb, haze) {
  const pal = ['#3f5f2c', '#527a35', '#6a9142', '#86aa55'];
  c.fillStyle = css(mixc([84, 74, 60], hazeRgb, haze));
  c.fillRect(x - h * 0.012, base - h * 0.2, h * 0.024, h * 0.2);
  for (let i = 0; i < 4; i++) crown(c, R, x + R.g() * h * 0.015, base - h * (0.3 + 0.17 * i), h * 0.075, h * 0.16, pal, hazeRgb, haze, { dots: 120, dot: Math.max(1.6, h * 0.008), airy: 0.6 });
}

/** Круглое лиственное дерево вдали (карагач, клён): ствол, крона, тень на траве. */
function roundTree(c, R, x, base, h, hazeRgb, haze, pal = ['#3d5d2a', '#507a34', '#679340', '#83ad52', '#a3c66c']) {
  blob(c, x + h * 0.08, base, h * 0.32, h * 0.04, mixc([40, 60, 30], hazeRgb, haze), 0.45);
  c.fillStyle = css(mixc([78, 66, 52], hazeRgb, haze));
  c.beginPath();
  c.moveTo(x - h * 0.03, base); c.lineTo(x - h * 0.015, base - h * 0.45); c.lineTo(x + h * 0.015, base - h * 0.45); c.lineTo(x + h * 0.03, base);
  c.fill();
  crown(c, R, x, base - h * 0.62, h * R.r(0.3, 0.4), h * R.r(0.3, 0.36), pal, hazeRgb, haze, { dots: Math.round(h * 4), dot: Math.max(1.5, h * 0.012) });
}

/** Ряд зелени у горизонта (лес, сады): мягкие купы, к краю дымки — бледнее. */
function treeLine(S, y, hMin, hMax, pal, hazeRgb, haze, n = 70, blur = 2.5) {
  const L = S.layer(0.5), c = L.c, R = S.R;
  const cols = pal.map((h) => mixc(rgbOf(h), hazeRgb, haze));
  c.fillStyle = css(cols[0]);
  c.fillRect(-BP, y - hMin * 0.4, BW + 2 * BP, hMin * 0.4 + 30);
  for (let i = 0; i < n; i++) {
    const x = R.r(-60, BW + 60), h = R.r(hMin, hMax);
    blob(c, x, y - h * 0.5, h * R.r(0.5, 0.9), h * 0.55, cols[R.i(cols.length - 1)], 0.95);
    blob(c, x - h * 0.15, y - h * 0.65, h * 0.4, h * 0.3, cols[cols.length - 1], 0.45);
  }
  S.put(L, blur);
}

/** Края: верх и низ — плавно в средний цвет (за краями картинка тянется крайней строкой — без вертикальных полос);
 *  лёгкое свечение светлых мест; текстура с зеркальным повтором по горизонтали. */
function finishBackdrop(T, S, { glow = 0.16 } = {}) {
  const { m, main, FW, FH } = S;
  if (glow) {
    const gl = canvas(FW / 2, FH / 2);
    gl.getContext('2d').drawImage(main, 0, 0, FW / 2, FH / 2);
    S.put({ cv: gl }, 14, glow, 'screen');
  }
  const avg = (y, h) => {
    const d = m.getImageData(BP, BP + y, BW, h).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 28) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return `${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)}`;
  };
  const edge = (y0, y1, rgb) => {
    const gr = m.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.6, `rgba(${rgb},0.75)`); gr.addColorStop(1, `rgba(${rgb},1)`);
    m.fillStyle = gr;
    m.fillRect(-BP, Math.min(y0, y1), FW, Math.abs(y1 - y0));
  };
  const topRgb = avg(0, Math.round(0.04 * BH)), botRgb = avg(Math.round(0.94 * BH), Math.round(0.06 * BH));
  edge(0.07 * BH, 0, topRgb);
  m.fillStyle = `rgb(${topRgb})`; m.fillRect(-BP, -BP, FW, BP);
  edge(0.9 * BH, BH, botRgb);
  m.fillStyle = `rgb(${botRgb})`; m.fillRect(-BP, BH, FW, BP);
  const out = canvas(BW, BH);
  out.getContext('2d').drawImage(main, -BP, -BP);
  const texture = new T.CanvasTexture(out);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = T.MirroredRepeatWrapping;   // за краями — зеркально (у шва прямых вертикалей нет)
  texture.wrapT = T.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  return { texture, aspect: BW / BH, dispose: () => texture.dispose() };
}

const SKY = { top: '#9fc4e6', mid: '#c9dcea', low: '#e6ecea' };

/** «Берёзы»: луг и берёзовые колки в 40–90 м, за ними лес у горизонта; небо с облаками. */
function birchScene(S) {
  const { R } = S, haze = rgbOf('#dfe7e4');
  paintSky(S, SKY);
  treeLine(S, HZ + 6, 40, 100, ['#5f8160', '#6d8d68', '#7c9a74', '#98b08a'], haze, 0.3, 110, 2.6);
  paintGround(S, HZ, '#6a9640', '#a9c27c', ['#5f8a38', '#7aa447', '#93b957', '#a9c86a', '#c7d98a'], { maxLen: 30, flowers: 2600 });
  // Колки: две группы и одиночки; дальние — меньше и в дымке. Близость n: 1 — ≈ 70 м, 2 — ≈ 35 м
  // (окно из исходной точки — средние ≈ 30 % ширины картинки и строки ≈ 0,3…0,8 высоты)
  const trees = [];
  const group = (x0, x1, k, n0, n1) => {
    for (let i = 0; i < k; i++) {
      let x = R.r(x0, x1) * BW;
      for (let j = 0; j < 6 && !freeX(x); j++) x = R.r(x0, x1) * BW;
      if (freeX(x)) trees.push({ x, n: R.r(n0, n1) });
    }
  };
  group(0.05, 0.95, 14, 0.45, 0.8);
  group(0.22, 0.47, 13, 0.8, 1.55);
  group(0.53, 0.8, 14, 0.8, 1.7);
  trees.push({ x: R.r(0.36, 0.42) * BW, n: 1.9 }, { x: R.r(0.12, 0.18) * BW, n: 2.3 }, { x: R.r(0.83, 0.88) * BW, n: 2.1 });   // ближе
  trees.sort((a, b) => a.n - b.n);
  const L = S.layer(1), c = L.c;
  for (const t of trees) {
    const h = 0.25 * BH * t.n, base = HZ + 0.03 * BH * t.n, hz = clamp(0.55 - 0.32 * t.n, 0, 0.45);
    blob(c, t.x + h * 0.06, base, h * 0.12, h * 0.016, mixc([50, 72, 34], haze, hz), 0.5);
    birchTree(c, R, t.x, base, h, haze, hz);
    // Ажурная крона: вверху ствола, поникшие пряди
    const cx = t.x + R.r(-0.03, 0.03) * h;
    crown(c, R, cx, base - h * 0.7, h * R.r(0.16, 0.22), h * 0.26, ['#4f7a33', '#6a9540', '#86ae4f', '#a2c463', '#c2da82'], haze, hz,
      { dots: Math.round(h * 3.2), dot: Math.max(1.4, h * 0.009), airy: 1 });
  }
  S.put(L, 1.1);
}

/** «Город»: жилые дома в 5–9 этажей в 150–300 м, тополя и карагачи перед ними, газон на переднем плане. */
function cityScene(S) {
  const { R } = S, haze = rgbOf('#dfe5ea');
  paintSky(S, { top: '#97bde2', mid: '#c4d7e7', low: '#e3e8ea', clouds: 6 });
  // Дальние кварталы — силуэты в дымке
  const far = S.layer(0.5), fc = far.c;
  for (let x = -60; x < BW + 60;) {
    const w = R.r(50, 160), h = R.r(0.03, 0.1) * BH;
    fc.fillStyle = css(mixc(rgbOf(R() < 0.5 ? '#9aa6b2' : '#a9b2b8'), haze, 0.55));
    fc.fillRect(x, HZ - h, w, h + 20);
    x += w + R.r(-10, 30);
  }
  S.put(far, 2.2);
  paintGround(S, HZ, '#6f9445', '#a6b58e', ['#5d8737', '#76a046', '#8fb555', '#a8c76a'], { maxLen: 22, n: 22000 });
  const L = S.layer(1), c = L.c;
  // Дома: фасад — сетка окон с балконами, торец — темнее, крыша — тёмная кромка
  const nearMid = (x) => Math.abs(x / BW - 0.5) < 0.035;
  const faces = ['#e9dcc4', '#ddc7a6', '#efe7d7', '#d5bfa2', '#e6d6bb', '#d9d3c8', '#cfa88c', '#e2cfa8'];
  const blds = [];
  for (let x = R.r(-0.04, 0.02) * BW; x < BW;) {
    const n = R.r(0.7, 1.25), floors = 5 + R.i(5), fh = 30 * n;
    let w = R.r(240, 520) * n;
    if (nearMid(x)) x += 0.08 * BW;                         // угол дома — не за импостом
    if (nearMid(x + w)) w += 0.08 * BW;
    blds.push({ x, n, floors, fh, w });
    x += w + R.r(40, 170) * n;
  }
  blds.sort((a, b) => a.n - b.n);
  for (const b of blds) {
    const hz = clamp(0.5 - 0.35 * b.n, 0.05, 0.3), base = HZ + 0.035 * BH * b.n, top = base - b.floors * b.fh - b.fh * 0.4;
    const face = mixc(rgbOf(faces[R.i(faces.length)]), haze, hz), side = mixc(face, [70, 76, 90], 0.28);
    const sw = b.w * R.r(0.12, 0.22), left = R() < 0.5;
    const sx = left ? b.x - sw : b.x + b.w;
    c.fillStyle = css(side);                               // торец (к горизонту — уже)
    c.beginPath();
    c.moveTo(left ? b.x : sx, top); c.lineTo(left ? sx : sx + sw, top + (HZ - top) * 0.04);
    c.lineTo(left ? sx : sx + sw, base - (base - HZ) * 0.15); c.lineTo(left ? b.x : sx, base);
    c.fill();
    c.fillStyle = css(face);
    c.fillRect(b.x, top, b.w, base - top);
    const lg = c.createLinearGradient(b.x, 0, b.x + b.w, 0);  // свет слева — правый край чуть темнее
    lg.addColorStop(0, 'rgba(255,250,235,0.12)'); lg.addColorStop(1, 'rgba(60,60,70,0.08)');
    c.fillStyle = lg; c.fillRect(b.x, top, b.w, base - top);
    c.fillStyle = css(mixc([96, 88, 82], haze, hz));       // парапет
    c.fillRect(b.x - 2, top - 3, b.w + 4, b.fh * 0.22);
    const ww = b.fh * 0.42, step = ww * 2.1, cols = Math.max(2, Math.floor((b.w - ww) / step)), x0 = b.x + (b.w - (cols - 1) * step - ww) / 2;
    const glass = mixc([76, 92, 112], haze, hz), sky = mixc([170, 196, 218], haze, hz), frame = mixc([245, 245, 240], haze, hz);
    const balc = R() < 0.6, bcol = mixc(rgbOf(R() < 0.5 ? '#f2eee6' : '#c9bfae'), haze, hz);
    for (let f = 0; f < b.floors; f++) {
      const y = base - (f + 1) * b.fh + b.fh * 0.25;
      if (f === 0 && R() < 0.5) continue;
      for (let k = 0; k < cols; k++) {
        const x = x0 + k * step;
        c.fillStyle = css(frame); c.fillRect(x - 1.5, y - 1.5, ww + 3, b.fh * 0.55 + 3);
        c.fillStyle = css(R() < 0.15 ? sky : glass); c.fillRect(x, y, ww, b.fh * 0.55);
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, y, ww, b.fh * 0.12);   // отблеск неба вверху стекла
        if (balc && f > 0 && k % 3 === 1) {
          c.fillStyle = css(bcol); c.fillRect(x - ww * 0.5, y + b.fh * 0.38, ww * 2, b.fh * 0.36);
          c.fillStyle = 'rgba(40,40,50,0.16)'; c.fillRect(x - ww * 0.5, y + b.fh * 0.72, ww * 2, b.fh * 0.06);
        }
      }
    }
  }
  // Зелень перед домами: сплошь кусты и молодые деревья у цоколей, карагачи и тополя, ниже — кусты
  for (let i = 0; i < 46; i++) {
    const x = R.r(-0.02, 1.02) * BW, r = R.r(36, 80);
    crown(c, R, x, HZ + 0.045 * BH - r * 0.3, r, r * 0.55, ['#4a6b36', '#5d8040', '#73964c', '#8eae62'], haze, 0.25, { dots: 140, dot: 2.6 });
  }
  const trees = [];
  for (let i = 0; i < 26; i++) trees.push({ x: R.r(-0.02, 1.02) * BW, n: R.r(0.9, 1.5), pop: R() < 0.35 });
  trees.sort((a, b) => a.n - b.n);
  for (const t of trees) {
    const base = HZ + 0.06 * BH * t.n, hz = clamp(0.4 - 0.25 * t.n, 0, 0.3);
    if (t.pop) { if (freeX(t.x)) poplar(c, R, t.x, base, 0.2 * BH * t.n, haze, hz); }
    else roundTree(c, R, t.x, base, 0.11 * BH * t.n, haze, hz);
  }
  for (let i = 0; i < 30; i++) crown(c, R, R.r(0, BW), HZ + 0.1 * BH + R.r(-6, 10), R.r(30, 70), R.r(16, 26), ['#3e6129', '#557f35', '#6f9a43', '#8db45a'], haze, 0.1, { dots: 120, dot: 2.4 });
  // Тротуар на переднем плане
  c.fillStyle = css(mixc([196, 190, 178], haze, 0.1));
  c.beginPath();
  c.moveTo(-BP, HZ + 0.27 * BH); c.lineTo(BW + BP, HZ + 0.25 * BH); c.lineTo(BW + BP, HZ + 0.3 * BH); c.lineTo(-BP, HZ + 0.33 * BH);
  c.fill();
  S.put(L, 1.1);
}

/** Ломаная хребта (средняя точка со смещением): h[i] — высота над основанием в px. */
function ridge(R, n, rough, peaks, amp0) {
  const h = new Float32Array(n + 1);
  const rec = (a, b, amp) => {
    if (b - a < 2) return;
    const mI = (a + b) >> 1;
    h[mI] = (h[a] + h[b]) / 2 + R.g() * amp;
    rec(a, mI, amp * rough); rec(mI, b, amp * rough);
  };
  rec(0, n, amp0);
  for (let i = 0; i <= n; i++) for (const [px, ph, pw] of peaks) h[i] += ph * Math.max(0, 1 - Math.abs(i - px) / pw);
  return h;
}

/** Хребет со снегом: силуэт, грани (свет слева — склоны вправо вниз в тени), снег выше линии, кулуары. */
function range(S, { y0, peaks, snow, rock, shade, haze, hazeT, snowLine, blur, rough = 0.55, step = 2, amp = 0.04 * BH }) {
  const L = S.layer(1), c = L.c, R = S.R, n = Math.ceil((BW + 2 * BP) / step);
  const h = ridge(R, n, rough, peaks, amp), X = (i) => -BP + i * step, Y = (i) => y0 - h[i];
  const sil = new Path2D();
  sil.moveTo(X(0), y0 + 60);
  for (let i = 0; i <= n; i++) sil.lineTo(X(i), Y(i));
  sil.lineTo(X(n), y0 + 60);
  sil.closePath();
  const rk = mixc(rgbOf(rock), haze, hazeT), sh = mixc(rgbOf(shade), haze, hazeT * 0.8), sn = mixc(rgbOf(snow), haze, hazeT * 0.4);
  const gr = c.createLinearGradient(0, y0 - Math.max(...h), 0, y0 + 30);
  gr.addColorStop(0, css(rk)); gr.addColorStop(1, css(mixc(rk, haze, 0.35)));
  c.fillStyle = gr;
  c.fill(sil);
  c.save();
  c.clip(sil);
  // Снег: выше неровной линии снега, у вершин — глубже
  const sp = new Path2D(), sl = [];
  for (let i = 0; i <= n; i++) sl.push(Math.max(Y(i) + 4, y0 - snowLine + Math.sin(i * 0.21) * 8 + R.g() * 10 - (h[i] - snowLine) * 0.25));
  sp.moveTo(X(0), Y(0));
  for (let i = 0; i <= n; i++) sp.lineTo(X(i), Y(i));
  for (let i = n; i >= 0; i--) sp.lineTo(X(i), sl[i]);
  sp.closePath();
  c.fillStyle = css(sn);
  c.fill(sp);
  // Грани: по уклону хребта — светлые и теневые полосы вниз по склону, к основанию гаснут
  for (let i = 0; i < n; i++) {
    const s = (h[Math.max(0, i - 5)] - h[Math.min(n, i + 6)]) / 11;   // уклон, сглаженный: > 0 — вниз вправо, склон в тени
    const len = (h[i] + 20) * (0.75 + 0.25 * Math.sin(i * 0.07)), a = clamp((Math.abs(s) / step) * 0.9, 0, 0.7);
    if (a < 0.04) continue;
    const g2 = c.createLinearGradient(0, Y(i), 0, Y(i) + len);
    const col = s > 0 ? sh : [255, 255, 255], k = 0.4 * Math.sign(-s);
    g2.addColorStop(0, css(col, s > 0 ? a : a * 0.4)); g2.addColorStop(1, css(col, 0));
    c.fillStyle = g2;
    c.beginPath();
    c.moveTo(X(i), Y(i)); c.lineTo(X(i + 1) + 0.6, Y(i + 1)); c.lineTo(X(i + 1) + 0.6 + len * k, Y(i + 1) + len);
    c.lineTo(X(i) + len * k, Y(i) + len);
    c.fill();
  }
  // Кулуары и скальные рёбра — тонкие извилистые линии вниз
  c.lineCap = 'round';
  for (let k = 0; k < n / 6; k++) {
    const i = R.i(n), dark = R() < 0.6;
    let x = X(i), y = Y(i) + 3;
    c.strokeStyle = dark ? css(sh, 0.5) : 'rgba(255,255,255,0.55)';
    c.lineWidth = R.r(0.8, 2.2);
    c.beginPath(); c.moveTo(x, y);
    for (let j = 0, m = 4 + R.i(6); j < m; j++) { x += R.g() * 5 + (dark ? 2 : -2); y += R.r(6, 16); c.lineTo(x, y); }
    c.stroke();
  }
  c.restore();
  S.put(L, blur);
  return h;
}

/** «Горы»: снежный хребет, как Заилийский Алатау, — ниже еловые склоны и адыры, у горизонта — зелень города. */
function mountainScene(S) {
  const { R } = S, haze = rgbOf('#cfdcea');
  paintSky(S, { top: '#7fb0de', mid: '#b5d0e8', low: '#dfe8ee', clouds: 5, cloudY: 0.22 });
  const n = Math.ceil((BW + 2 * BP) / 2);
  // Дальний хребет: главные вершины видны в окне (середина картинки), у шва — ниже
  range(S, {
    y0: HZ + 0.01 * BH, rock: '#7e8ea6', shade: '#4f6283', snow: '#f4f7fb', haze, hazeT: 0.3, snowLine: 0.15 * BH, blur: 1.2,
    peaks: [[n * 0.3, 0.17 * BH, n * 0.1], [n * 0.4, 0.21 * BH, n * 0.09], [n * 0.48, 0.16 * BH, n * 0.07], [n * 0.58, 0.22 * BH, n * 0.1],
      [n * 0.7, 0.17 * BH, n * 0.09], [n * 0.85, 0.13 * BH, n * 0.11], [n * 0.14, 0.14 * BH, n * 0.11]],
  });
  // Передний хребет — ниже, без снега, с ельником
  const L = S.layer(1), c = L.c;
  const fr = range(S, {
    y0: HZ - 0.012 * BH, rock: '#5f7a6c', shade: '#3e5654', snow: '#c9d6dc', haze, hazeT: 0.3, snowLine: 0.2 * BH, blur: 1.2, rough: 0.6, amp: 0.02 * BH,
    peaks: [[n * 0.15, 0.05 * BH, n * 0.25], [n * 0.55, 0.035 * BH, n * 0.3], [n * 0.9, 0.055 * BH, n * 0.2]],
  });
  const spruce = mixc([46, 72, 58], haze, 0.3), ps = new Path2D();
  for (let k = 0; k < 2600; k++) {
    const i = R.i(n), x = -BP + i * 2, top = HZ - 0.012 * BH - fr[i], y = top + R.r(4, Math.max(6, fr[i] * 0.9) + 10), s = R.r(2, 4.5);
    ps.moveTo(x, y - s * 2.2); ps.lineTo(x + s * 0.7, y); ps.lineTo(x - s * 0.7, y); ps.closePath();
  }
  c.fillStyle = css(spruce, 0.75);
  c.fill(ps);
  S.put(L, 0.9);
  // Адыры — мягкие холмы в выгоревшей траве
  const ad = S.layer(0.5), ac = ad.c;
  for (let i = 0; i < 9; i++) {
    const x = R.r(-0.1, 1.1) * BW, w = R.r(220, 480), hh = R.r(0.03, 0.06) * BH;
    blob(ac, x, HZ + 10, w, hh * 1.6, mixc(rgbOf(R() < 0.5 ? '#a8ac78' : '#98a36c'), haze, 0.3), 0.95);
  }
  S.put(ad, 2);
  // Город в зелени у подножия и луг ближе
  treeLine(S, HZ + 0.03 * BH, 18, 46, ['#5d7f48', '#6d8f52', '#7e9e5c', '#9ab675'], haze, 0.2, 110, 1.8);
  paintGround(S, HZ + 0.03 * BH, '#6b9342', '#9fb47e', ['#5a8536', '#739e45', '#8cb354', '#a6c468'], { maxLen: 24, n: 20000 });
  const T2 = S.layer(1), tc = T2.c;
  // Частный сектор у подножия: дома с крышами среди деревьев, ближе — тополя
  const roofs = ['#9a5a44', '#7f6a5a', '#8d4f3f', '#6f7a84', '#a36d4d'];
  for (let i = 0; i < 16; i++) {
    const x = R.r(-0.02, 1.02) * BW, w = R.r(70, 130), y = HZ + 0.045 * BH + R.r(0, 0.03) * BH, hh = w * 0.32;
    tc.fillStyle = css(mixc(rgbOf(R() < 0.5 ? '#e7dcc8' : '#d8cdb8'), haze, 0.15)); tc.fillRect(x, y - hh, w, hh);
    tc.fillStyle = css(mixc(rgbOf(roofs[R.i(roofs.length)]), haze, 0.15));
    tc.beginPath(); tc.moveTo(x - 8, y - hh + 2); tc.lineTo(x + w * 0.5, y - hh - w * 0.22); tc.lineTo(x + w + 8, y - hh + 2); tc.fill();
    tc.fillStyle = css(mixc([84, 96, 110], haze, 0.15)); tc.fillRect(x + w * 0.2, y - hh * 0.65, w * 0.14, hh * 0.4); tc.fillRect(x + w * 0.62, y - hh * 0.65, w * 0.14, hh * 0.4);
  }
  for (let i = 0; i < 22; i++) roundTree(tc, R, R.r(0, 1) * BW, HZ + R.r(0.06, 0.09) * BH, R.r(0.08, 0.13) * BH, haze, 0.1);
  for (let i = 0; i < 9; i++) { const x = R.r(0, 1) * BW; if (freeX(x)) poplar(tc, R, x, HZ + 0.1 * BH, R.r(0.16, 0.24) * BH, haze, 0.05); }
  S.put(T2, 1);
}

/** «Двор»: газон, низкий штакетник с кустами, за ним — несколько деревьев и крыша соседей. */
function yardScene(S) {
  const { R } = S, haze = rgbOf('#e0e8e6');
  paintSky(S, SKY);
  treeLine(S, HZ + 4, 30, 90, ['#6f8e62', '#7f9c70', '#8ea97c', '#a8bd94'], haze, 0.3, 70, 3);
  paintGround(S, HZ, '#5f9038', '#9fbd70', ['#558432', '#6c9a3f', '#86b24d', '#9cc15e', '#b8d47a'], { maxLen: 34, n: 32000, stripes: 7 });
  const L = S.layer(1), c = L.c;
  // Крыша соседнего дома за деревьями
  const rx = R.r(0.55, 0.7) * BW, rw = 300, ry = HZ - 0.02 * BH;
  c.fillStyle = css(mixc([226, 214, 194], haze, 0.3)); c.fillRect(rx, ry, rw, 70);
  c.fillStyle = css(mixc([150, 74, 56], haze, 0.3));
  c.beginPath(); c.moveTo(rx - 20, ry + 2); c.lineTo(rx + rw * 0.5, ry - 75); c.lineTo(rx + rw + 20, ry + 2); c.fill();
  c.fillStyle = css(mixc([90, 100, 116], haze, 0.3)); c.fillRect(rx + 50, ry + 22, 34, 30); c.fillRect(rx + 210, ry + 22, 34, 30);
  // Несколько деревьев за забором
  const trees = [{ x: R.r(0.08, 0.2), n: 1.5 }, { x: R.r(0.3, 0.42), n: 1.15 }, { x: R.r(0.6, 0.72), n: 1 }, { x: R.r(0.8, 0.93), n: 1.6 }, { x: R.r(0.44, 0.465), n: 0.8 }];
  for (const t of trees.sort((a, b) => a.n - b.n)) roundTree(c, R, t.x * BW, HZ + 0.03 * BH * t.n, 0.28 * BH * t.n, haze, clamp(0.4 - 0.2 * t.n, 0, 0.3));
  // Штакетник: две прожилины, штакетины с острым верхом, тень на траве
  const fTop = HZ + 0.06 * BH, fBot = HZ + 0.15 * BH, pw = 13, gap = 27;
  c.fillStyle = 'rgba(40,60,25,0.22)';
  c.fillRect(-BP, fBot - 4, BW + 2 * BP, 16);
  const wood = [222, 208, 182], woodSh = [176, 160, 132];
  c.fillStyle = css(woodSh);
  c.fillRect(-BP, fTop + 18, BW + 2 * BP, 9); c.fillRect(-BP, fBot - 30, BW + 2 * BP, 9);
  for (let x = -BP + 4; x < BW + BP; x += gap) {
    c.fillStyle = css(mixc(wood, [255, 255, 255], R.r(0, 0.12)));
    c.beginPath(); c.moveTo(x, fBot); c.lineTo(x, fTop + 6); c.lineTo(x + pw / 2, fTop); c.lineTo(x + pw, fTop + 6); c.lineTo(x + pw, fBot); c.fill();
    c.fillStyle = 'rgba(90,70,40,0.25)';
    c.fillRect(x + pw * 0.66, fTop + 6, pw * 0.34, fBot - fTop - 6);
  }
  // Кусты у забора (часть — в цвету), ниже — клумба
  for (let i = 0; i < 16; i++) {
    const x = R.r(-0.02, 1.02) * BW, r = R.r(40, 90), y = fBot - r * 0.35;
    crown(c, R, x, y, r, r * 0.62, ['#3a5f27', '#4d7a31', '#66963f', '#82b04f'], haze, 0.05, { dots: Math.round(r * 5), dot: 3 });
    if (R() < 0.4) {
      const fl = R() < 0.5 ? 'rgba(240,170,196,0.9)' : 'rgba(250,246,236,0.9)', p = new Path2D();
      for (let j = 0; j < 60; j++) { const a = R() * TAU, d = Math.sqrt(R()); const px = x + Math.cos(a) * d * r * 0.9, py = y + Math.sin(a) * d * r * 0.55; p.moveTo(px + 3, py); p.arc(px, py, R.r(1.6, 3.2), 0, TAU); }
      c.fillStyle = fl; c.fill(p);
    }
  }
  // Дорожка из плит к калитке — в перспективе
  c.fillStyle = 'rgba(205,198,184,0.95)';
  for (let k = 0; k < 7; k++) {
    const t = k / 7, y = fBot + 30 + Math.pow(t, 1.6) * (BH - fBot), s = 0.35 + 1.6 * t, x = BW * (0.2 - 0.12 * t);
    c.beginPath(); c.ellipse(x, y, 36 * s, 10 * s, 0, 0, TAU); c.fill();
  }
  S.put(L, 1.1);
}

/** Вид за окном — CanvasTexture 2048×1280 (sRGB), чуть «вне фокуса»; kind — id из BACKDROPS. */
export function windowBackdrop(T, kind = 'garden', { seed = 11, redraw = () => {} } = {}) {
  if ((kind === 'garden' || kind === 'birchPhoto') && typeof Image !== 'undefined') {
    // До загрузки текстуры оставляем светлое небо. Полноразмерная картинка нужна только живому виду.
    const cv = canvas(1536, 960), ctx = cv.getContext('2d');
    const sky = ctx.createLinearGradient(0,0,0,960);
    sky.addColorStop(0,'#8ac5fb'); sky.addColorStop(.57,'#ecf6ff'); sky.addColorStop(1,'#7f9b65');
    ctx.fillStyle = sky; ctx.fillRect(0,0,1536,960);
    const texture = new T.CanvasTexture(cv);
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = T.MirroredRepeatWrapping;
    texture.wrapT = T.MirroredRepeatWrapping;
    texture.anisotropy = 4;
    // Кадр захватывает ветви слева даже у узкой створки. Одинаковый масштаб по осям сохраняет пропорции.
    const scale = kind === 'garden' ? 1.36 : 1.28;
    texture.repeat.set(scale,scale);
    if (kind === 'garden') texture.offset.set(-0.265,-0.178);
    else texture.offset.set(-0.25,-0.135);
    const image = new Image();
    let alive = true;
    image.onload = () => {
      if (!alive) return;
      ctx.drawImage(image,0,64,1536,960,0,0,1536,960);
      texture.needsUpdate = true;
      redraw(2);
    };
    image.onerror = () => {
      if (!alive) return;
      const fallback = windowBackdrop(T, 'birch', {seed});
      ctx.drawImage(fallback.texture.image,0,0,1536,960);
      fallback.dispose(); texture.needsUpdate = true; redraw(2);
    };
    image.src = new URL(kind === 'garden' ? '../img/summer-court.webp' : '../img/sunny-court.webp',import.meta.url).href;
    return {texture,aspect:BW/BH,dispose(){alive=false;image.onload=image.onerror=null;texture.dispose()}};
  }
  const S = stage(seed * 9973 + 17);
  ({ city: cityScene, mountains: mountainScene, yard: yardScene }[kind] || birchScene)(S);
  return finishBackdrop(T, S);
}

/** Небо с улицы (фон-панорама, equirect 1024×512, горизонт посередине): под выбранный вид — горы, дома или зелень у горизонта.
 *  Силуэты — суммы синусов с целым числом периодов: шва по кругу нет. */
export function outdoorSky(T, kind = 'birch') {
  const W = 1024, H = 512, cv = canvas(W, H), c = cv.getContext('2d'), R = rng(77);
  const PAL = {
    birch: ['#5d97d3', '#92bde6', '#d3e3ee', '#e2e6dc', '#9fb28a', '#7f9468', '#66745a'],
    city: ['#5f95cf', '#95bbe2', '#d6e2ea', '#e3e5e2', '#a9ada6', '#8b918a', '#6d736c'],
    mountains: ['#4f8bcf', '#86b6e4', '#cfe0ee', '#e0e7e8', '#9cab86', '#808f6a', '#66725a'],
    yard: ['#5d97d3', '#92bde6', '#d3e3ee', '#e2e6dc', '#93ad78', '#78935f', '#627354'],
  }, pal = PAL[kind] || PAL.birch;
  const gr = c.createLinearGradient(0, 0, 0, H);
  [[0, pal[0]], [0.3, pal[1]], [0.46, pal[2]], [0.5, pal[3]], [0.53, pal[4]], [0.62, pal[5]], [1, pal[6]]].forEach(([o, col]) => gr.addColorStop(o, col));
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  const wave = (amp, ks) => {
    const ph = ks.map(() => R() * TAU);
    return (x) => ks.reduce((s, k, i) => s + Math.sin((x / W) * TAU * k + ph[i]) / (1 + i * 0.6), 0) * amp;
  };
  const band = (f, base, col) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H / 2 + 6);
    for (let x = 0; x <= W; x += 2) c.lineTo(x, base - f(x));
    c.lineTo(W, H / 2 + 6); c.fill();
  };
  const y0 = H / 2;
  if (kind === 'mountains') {
    const f = wave(5, [3, 7, 13, 23, 37]), g = (x) => 16 + f(x) + 6 * Math.abs(Math.sin((x / W) * TAU * 5));
    band(g, y0, '#93a3bb');
    c.fillStyle = '#eef3f8';                                  // снег — выше 12° над горизонтом
    for (let x = 0; x <= W; x += 2) { const t = y0 - g(x), sl = y0 - 13 + Math.sin(x * 0.3) * 1.5; if (t < sl) c.fillRect(x, t, 2, sl - t); }
    band(wave(3, [4, 9, 17]), y0 + 1, '#7f9479');
  } else if (kind === 'city') {
    for (let i = 0; i < 64; i++) {
      const x = (i / 64) * W, w = W / 64 - 2, h = 3 + R() * 12;
      c.fillStyle = R() < 0.5 ? '#b7b6b0' : '#a9aaa8'; c.fillRect(x, y0 - h, w, h + 2);
    }
    band(wave(2, [6, 15, 29]), y0 + 2, '#7d9467');
  } else {
    band(wave(kind === 'yard' ? 3 : 2.5, [5, 11, 23, 41]), y0 + (kind === 'yard' ? -4 : -3), kind === 'yard' ? '#6f8a5c' : '#7e9774');
  }
  const texture = new T.CanvasTexture(cv);
  texture.colorSpace = T.SRGBColorSpace;
  texture.mapping = T.EquirectangularReflectionMapping;
  return { texture, dispose: () => texture.dispose() };
}

/**
 * Маска прожектора (SpotLight.map): белое солнечное пятно с мягкими тенями листьев и тонких веток.
 * 1024×1024; к краю круга (радиус — половина стороны) гаснет до чёрного.
 */
export function leafCookie(T, { seed = 5 } = {}) {
  const S = 1024, R = rng(seed * 7717 + 3);
  const cv = canvas(S, S), c = cv.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, S, S);
  // Дальняя листва — мягкие пятна (полутень солнца)
  for (let i = 0; i < 40; i++) {
    const r = R.r(30, 90);
    blob(c, R.r(-40, S + 40), R.r(-40, S + 40), r * R.r(0.7, 1.5), r, [0, 0, 0], R.r(0.5, 0.8), R.r(0, 3.2));
  }
  // Листья подальше от окна — пучками, сильно размыты
  const soft = canvas(S, S), sp = [new Path2D()];
  for (let i = 0; i < 14; i++) leafCluster(sp, R, R.r(0, S), R.r(0, S), R.r(40, 90), 40 + R.i(20), 26, 44);
  soft.getContext('2d').fill(sp[0]);
  c.globalAlpha = 0.6;
  drawBlurred(c, soft, 9, 0, 0, S, S);
  c.globalAlpha = 1;
  // Ветки с листьями — чётче, на своём слое
  const lay = canvas(S, S), l = lay.getContext('2d');
  l.strokeStyle = l.fillStyle = '#000';
  l.lineCap = l.lineJoin = 'round';
  const leaves = new Path2D();
  const bez = (a, b, d, t) => lerp(lerp(a, b, t), lerp(b, d, t), t);
  const starts = [[R.r(-40, 80), R.r(80, 380)], [S + R.r(-80, 40), R.r(-40, 260)], [R.r(260, 620), S + 40]];
  for (const [sx, sy] of starts) {
    const ex = S / 2 + R.r(-180, 180), ey = S / 2 + R.r(-180, 180);
    const cx = (sx + ex) / 2 + R.r(-160, 160), cy = (sy + ey) / 2 + R.r(-160, 160);
    let px = sx, py = sy;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10, qx = bez(sx, cx, ex, t), qy = bez(sy, cy, ey, t);
      l.lineWidth = lerp(11, 3, t);
      l.beginPath(); l.moveTo(px, py); l.lineTo(qx, qy); l.stroke();
      px = qx; py = qy;
    }
    // Веточки в стороны, по ним — листья, на кончике — пучок
    for (let j = 0, nj = 7 + R.i(4); j < nj; j++) {
      const t = R.r(0.15, 1), bx = bez(sx, cx, ex, t), by = bez(sy, cy, ey, t);
      const dir = Math.atan2(bez(sy, cy, ey, Math.min(1, t + 0.02)) - by, bez(sx, cx, ex, Math.min(1, t + 0.02)) - bx);
      const a = dir + (j % 2 ? -1 : 1) * R.r(0.5, 1.2), L = R.r(60, 160);
      const tx = bx + Math.cos(a) * L, ty = by + Math.sin(a) * L;
      l.lineWidth = 2.4;
      l.beginPath(); l.moveTo(bx, by); l.lineTo(tx, ty); l.stroke();
      for (let d = 14, sd = 1; d < L; d += R.r(12, 18), sd = -sd) {
        const lx = bx + Math.cos(a) * d, ly = by + Math.sin(a) * d, len = R.r(26, 46);
        leafPath(leaves, lx, ly, a + sd * R.r(0.5, 1), len, len * R.r(0.45, 0.6));
      }
      for (let q = 0; q < 5; q++) { const len = R.r(26, 44); leafPath(leaves, tx, ty, a + R.r(-1, 1), len, len * R.r(0.45, 0.6)); }
    }
  }
  l.fill(leaves);
  c.globalAlpha = 0.82;
  drawBlurred(c, lay, 3.5, 0, 0, S, S);
  c.globalAlpha = 1;
  // К краю круга — до чёрного
  c.globalCompositeOperation = 'multiply';
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#fff'); g.addColorStop(0.82, '#8a8a8a'); g.addColorStop(1, '#000');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  c.globalCompositeOperation = 'source-over';
  const texture = new T.CanvasTexture(cv);
  texture.colorSpace = T.SRGBColorSpace;
  return { texture, dispose: () => texture.dispose() };
}

/**
 * Светлый натуральный дуб под маслом (мебельный щит из ламелей) — цвет и рельеф.
 * Плитка 2048 × 512 мм (1 px = 1 мм), волокна вдоль X (U); бесшовна по обеим осям — repeat = размер / tileW, tileH.
 */
export function oakMaps(T) {
  const W = 2048, H = 512, R = rng(0x0a7c41);
  const per = (ks) => (x) => ks.reduce((t, k) => t + k.a * Math.sin((TAU * k.n * x) / W + k.p), 0);
  const dper = (ks) => (x) => ks.reduce((t, k) => t + ((k.a * TAU * k.n) / W) * Math.cos((TAU * k.n * x) / W + k.p), 0);
  const along = (y, f, fs, own) => {                    // линия вдоль волокна: точки через 16 px
    const pts = [];
    for (let x = 0; x <= W; x += 16) pts.push([x, y + f(x) * fs + (own ? own(x) : 0)]);
    return pts;
  };
  const poly = (p, pts, i0 = 0, i1 = pts.length - 1) => { p.moveTo(pts[i0][0], pts[i0][1]); for (let i = i0 + 1; i <= i1; i++) p.lineTo(pts[i][0], pts[i][1]); };
  // Ламели: 4 полосы, в сумме ровно H (стык у краёв плитки — тоже стык ламелей)
  const ws = [0, 1, 2, 3].map(() => R.r(0.85, 1.15)), sum = ws.reduce((a, b) => a + b, 0);
  let yy = 0;
  const lams = ws.map((v, i) => {
    const h = i === ws.length - 1 ? H - yy : Math.round((v / sum) * H);
    const L = { y0: yy, y1: yy + h };
    yy += h;
    return L;
  });
  for (const L of lams) {
    const { y0, y1 } = L, h = y1 - y0;
    L.hue = 33 + R.r(-2, 2); L.sat = 47 + R.r(-4, 4); L.lig = 62 + R.r(-2.5, 2.5);
    const fk = [1, 2, 3, 5].map((n, i) => ({ n, a: [R.r(2, 9), R.r(1, 4), R.r(0.4, 1.8), R.r(0.2, 0.8)][i], p: R.r(0, TAU) }));
    const flow = per(fk), slope = dper(fk);
    L.tone = per([1, 2, 3].map((n) => ({ n, a: R.r(0.015, 0.04), p: R.r(0, TAU) })));
    // Годовые слои: широкие мягкие полосы (тёмные — поздняя древесина, светлые — ранняя)
    L.bands = [];
    for (let i = 0, nb = Math.round(h / 7); i < nb; i++) {
      const y = R.r(y0 - 4, y1 + 4), fs = R.r(0.7, 1.3), path = new Path2D();
      poly(path, along(y, flow, fs));
      L.bands.push({ path, y, fs, w: R.r(2, 9), a: R.r(0.07, 0.18), dark: R() < 0.75 });
    }
    // Тонкие волокна — кусками по 64 px, каждый со своей силой (волокно то видно, то уходит)
    L.lines = Array.from({ length: 27 }, () => new Path2D());
    for (let i = 0, nl = Math.round(h / 3); i < nl; i++) {
      const own = per([{ n: 3 + R.i(6), a: R.r(0.2, 1.1), p: R.r(0, TAU) }]);
      const pts = along(R.r(y0 - 3, y1 + 3), flow, R.r(0.7, 1.3), own);
      const wl = R.i(3), a0 = R.r(0.1, 0.34), fn = 1 + R.i(5), fp = R.r(0, TAU);
      for (let s = 0; s < 32; s++) {
        const fade = Math.pow(0.5 + 0.5 * Math.sin((TAU * fn * (s + 0.5)) / 32 + fp), 1.5);
        const lvl = Math.round((a0 * (0.25 + 0.75 * fade)) / 0.04);
        if (lvl < 1) continue;
        poly(L.lines[wl * 9 + Math.min(9, lvl) - 1], pts, s * 4, s * 4 + 4);
      }
    }
    // Поры — короткие тёмные чёрточки по волокну, больше в ранней древесине у годовых слоёв
    L.pores = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < 900; i++) {
      const x = R.r(0, W), len = R.r(3, 10);
      let y;
      if (R() < 0.75 && L.bands.length) { const b = L.bands[R.i(L.bands.length)]; y = b.y + flow(x) * b.fs + R.r(-b.w, b.w) * 0.6; }
      else y = R.r(y0, y1) + flow(x);
      const dy = slope(x) * len, p = L.pores[R.i(3)];
      p.moveTo(x, y); p.lineTo(x + len, y + dy);
      if (x + len > W) { p.moveTo(x - W, y); p.lineTo(x - W + len, y + dy); }   // через шов плитки
    }
    // Сердцевинные лучи — светлые чешуйки вдоль волокна
    L.rays = new Path2D();
    for (let i = 0; i < 190; i++) {
      const x = R.r(0, W), y = R.r(y0, y1) + flow(x), len = R.r(5, 34), t = R.r(1, 3.2);
      leafPath(L.rays, x, y, 0, len, t, 0.5);
      if (x + len > W) leafPath(L.rays, x - W, y, 0, len, t, 0.5);
    }
  }

  /** Рисует общую «геометрию» дерева: цвет (bump = false) или рельеф (серый, светлее — выше). */
  const paint = (c, bump) => {
    for (const L of lams) {
      const { y0, y1 } = L, h = y1 - y0;
      const hsl = (dl, ds = 0, dh = 0) => `hsl(${(L.hue + dh).toFixed(1)},${(L.sat + ds).toFixed(1)}%,${(L.lig + dl).toFixed(1)}%)`;
      c.save();
      c.beginPath(); c.rect(0, y0, W, h); c.clip();
      c.fillStyle = bump ? '#808080' : hsl(0);
      c.fillRect(0, y0, W, h);
      if (!bump) {
        // Переливы тона вдоль доски (периодично по X — бесшовно)
        const g = c.createLinearGradient(0, 0, W, 0);
        for (let i = 0; i <= 16; i++) {
          const v = L.tone((i / 16) * W);
          g.addColorStop(i / 16, v > 0 ? `rgba(255,236,200,${v.toFixed(3)})` : `rgba(120,80,40,${(-v).toFixed(3)})`);
        }
        c.fillStyle = g;
        c.fillRect(0, y0, W, h);
      }
      c.lineCap = 'round';
      for (const b of L.bands) {
        c.strokeStyle = bump ? (b.dark ? '#000' : '#fff') : b.dark ? hsl(-21, 8, -3) : hsl(10, -6, 2);
        c.globalAlpha = bump ? b.a * (b.dark ? 1.1 : 0.6) : b.a;
        c.lineWidth = b.w; c.stroke(b.path);
        c.lineWidth = b.w * 0.45; c.stroke(b.path);
      }
      c.strokeStyle = bump ? '#000' : hsl(-30, 8, -3);
      L.lines.forEach((p, i) => {
        c.lineWidth = [0.55, 0.9, 1.35][Math.floor(i / 9)];
        c.globalAlpha = ((i % 9) + 1) * 0.04 * (bump ? 0.8 : 1);
        c.stroke(p);
      });
      c.lineCap = 'butt';
      c.lineWidth = 0.9;
      c.strokeStyle = bump ? '#000' : hsl(-38, 4, -4);
      L.pores.forEach((p, i) => { c.globalAlpha = bump ? 0.45 + i * 0.12 : 0.16 + i * 0.1; c.stroke(p); });
      c.fillStyle = bump ? '#fff' : hsl(12, -10, 3);
      c.globalAlpha = bump ? 0.22 : 0.38;
      c.fill(L.rays);
      c.globalAlpha = 1;
      c.restore();
      // Стык ламелей — едва заметная линия
      c.fillStyle = bump ? 'rgba(0,0,0,0.35)' : 'rgba(100,66,34,0.18)';
      c.fillRect(0, y0, W, 1);
    }
  };
  const mk = (srgb) => {
    const cv = canvas(W, H);
    paint(cv.getContext('2d'), !srgb);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const map = mk(true), bumpMap = mk(false);
  return { map, bumpMap, tileW: W, tileH: H, dispose() { map.dispose(); bumpMap.dispose(); } };
}

/** Крапинки матовой глазури: цвет (почти белый — умножается на цвет материала) и рельеф. Бесшовно. */
function glazeMaps(T, R) {
  const S = 256;
  const cv = canvas(S, S), c = cv.getContext('2d');
  const bv = canvas(S, S), b = bv.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, S, S);
  b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);
  /** Рисует и у противоположного края, если задевает край (бесшовно). */
  const wrap = (x, y, r, fn) => {
    const oxs = x < r ? [0, S] : x > S - r ? [0, -S] : [0], oys = y < r ? [0, S] : y > S - r ? [0, -S] : [0];
    for (const ox of oxs) for (const oy of oys) fn(x + ox, y + oy);
  };
  // Лёгкая неравномерность глазури
  for (let i = 0; i < 40; i++) {
    const x = R.r(0, S), y = R.r(0, S), r = R.r(10, 30), warm = R() < 0.5;
    wrap(x, y, r, (px, py) => blob(c, px, py, r, r, warm ? [232, 220, 200] : [255, 255, 255], 0.35));
  }
  // Мелкая шероховатость
  for (let i = 0; i < 1800; i++) {
    const x = R.r(0, S), y = R.r(0, S);
    b.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)';
    b.fillRect(x, y, 1, 1);
  }
  // Крапины — тёмные точки, на рельефе — ямки
  for (let i = 0; i < 140; i++) {
    const x = R.r(0, S), y = R.r(0, S), r = R.r(0.35, 1.05), a = R.r(0.3, 0.75);
    wrap(x, y, 2, (px, py) => {
      c.fillStyle = `rgba(112,88,64,${a.toFixed(2)})`;
      c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill();
      b.fillStyle = 'rgba(0,0,0,0.5)';
      b.beginPath(); b.arc(px, py, r, 0, TAU); b.fill();
    });
  }
  const mk = (cnv, srgb) => {
    const t = new T.CanvasTexture(cnv);
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(3, 2);
    t.anisotropy = 4;
    return t;
  };
  return { map: mk(cv, true), bump: mk(bv, false) };
}

/**
 * Лист (общая геометрия): контур — Shape (ланцетный, шире у основания, острый кончик); длина 1 вдоль +Y от черенка,
 * лицо к +Z. Сетка по контуру — чтобы лист был сложен по средней жилке и кончик загнут назад (плоский ShapeGeometry так не гнётся).
 */
function leafGeometry(T) {
  const shape = new T.Shape().moveTo(0, 0).lineTo(0.012, 0.06)
    .bezierCurveTo(0.25, 0.12, 0.3, 0.45, 0, 1)
    .bezierCurveTo(-0.3, 0.45, -0.25, 0.12, -0.012, 0.06).lineTo(0, 0);
  const edge = shape.curves[1].getPoints(48);           // правая кромка, y растёт к кончику
  const half = (t) => {
    if (t <= 0.06) return 0.012;                         // черенок
    let i = 1;
    while (i < edge.length - 1 && edge[i].y < t) i++;
    const a = edge[i - 1], b = edge[i];
    return Math.max(0, lerp(a.x, b.x, (t - a.y) / (b.y - a.y || 1)));
  };
  const ts = [0, 0.06, 0.1, 0.15, 0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.95, 1];
  const us = [-1, -0.5, 0, 0.5, 1];
  const pos = [], uv = [], idx = [];
  for (const t of ts) {
    const hw = half(t);
    for (const u of us) {
      const x = u * hw;
      pos.push(x, t, 0.32 * Math.abs(x) - 0.11 * t * t);
      uv.push(u * 0.5 + 0.5, t);
    }
  }
  const nu = us.length;
  for (let i = 0; i < ts.length - 1; i++) {
    for (let j = 0; j < nu - 1; j++) {
      const a = i * nu + j, b = a + 1, c = a + nu, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Ваза из матовой кремовой керамики (≈250 мм, круглое тулово, узкое горло) с веткой (≈60 листьев, 3 стебля + 3 веточки).
 * Начало координат — центр дна вазы; ветка раскинута в плоскости XY, к стене (−Z) выступает мало.
 */
export function vaseWithBranch(T, { seed = 9 } = {}) {
  const R = rng(seed * 6007 + 29), V = T.Vector3;
  const own = [], keep = (x) => (own.push(x), x);
  const group = new T.Group();
  group.name = 'vaseWithBranch';

  // Профиль (радиус, высота), мм: дно с фаской, круглое тулово, горло, отогнутый венчик и внутрь горла
  const prof = [[0, 0], [36, 0], [42, 0.8], [46, 3.6], [57, 13.5], [67, 29], [73.5, 52], [76, 79], [74.5, 106], [68.5, 130],
    [57, 152], [42, 168.5], [28, 181], [19.5, 192.5], [16, 206], [15.6, 220.5], [17, 232], [19.6, 240], [20.6, 244],
    [19.2, 246], [16.8, 245.5], [14, 240], [12.4, 229], [12, 212], [7, 204], [0, 202]];
  const spl = new T.SplineCurve(prof.map(([r, y]) => new T.Vector2(r, y)));
  const pts = spl.getPoints(180).map((p) => new T.Vector2(Math.max(0, p.x), Math.max(0, p.y)));
  const radius = Math.max(...prof.map((p) => p[0]));
  const glaze = glazeMaps(T, R);
  keep(glaze.map); keep(glaze.bump);
  const vaseMat = keep(new T.MeshPhysicalMaterial({
    color: '#e3d3be', map: glaze.map, bumpMap: glaze.bump, bumpScale: 0.52, roughness: 0.54, clearcoat: 0.22, clearcoatRoughness: 0.31,
    sheen: 0.35, sheenRoughness: 0.8, sheenColor: new T.Color('#fff4e4'),
  }));
  // Тонкие рёбра на тулове, гладкие горлышко и опорное кольцо.
  const clay = keep(new T.LatheGeometry(pts, 160)), pos = clay.attributes.position;
  for (let i=0; i<pos.count; i++) {
    const y = pos.getY(i), a = Math.atan2(pos.getX(i),pos.getZ(i));
    const k = 1 + .017*Math.cos(32*a)*T.MathUtils.smoothstep(y,5,24)*(1-T.MathUtils.smoothstep(y,142,198));
    pos.setXYZ(i,pos.getX(i)*k,y,pos.getZ(i)*k);
  }
  clay.computeVertexNormals();
  const vase = new T.Mesh(clay, vaseMat);
  vase.castShadow = vase.receiveShadow = true;
  group.add(vase);

  // Стебли: из горла вверх и в стороны; толщина — к концу меньше
  const stemMat = keep(new T.MeshStandardMaterial({ color: '#6c6142', roughness: 0.75 }));
  const tube = (curve, segs, r0, r1) => {
    const g = new T.TubeGeometry(curve, segs, r0, 6, false), p = g.attributes.position, c = new V(), v = new V();
    for (let i = 0; i <= segs; i++) {
      curve.getPointAt(i / segs, c);
      const f = lerp(1, r1 / r0, Math.pow(i / segs, 0.8));
      for (let j = 0; j <= 6; j++) {
        const k = i * 7 + j;
        v.fromBufferAttribute(p, k).sub(c).multiplyScalar(f).add(c);
        p.setXYZ(k, v.x, v.y, v.z);
      }
    }
    const m = new T.Mesh(keep(g), stemMat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return curve;
  };
  const j = () => R.r(-1, 1);
  const base = () => new V(R.r(-3, 3), 208, R.r(-3, 3));
  const stem = (tip, mids) => {
    const b = base();
    return new T.CatmullRomCurve3([b, new V(b.x * 0.6, 258, b.z), ...mids, tip], false, 'centripetal');
  };
  const A = tube(stem(new V(-36 + 14 * j(), 528 + 10 * j(), 10), [new V(-10 + 8 * j(), 360, 8), new V(-26 + 10 * j(), 450, 14)]), 56, 2.5, 0.8);
  const B = tube(stem(new V(140 + 14 * j(), 446 + 10 * j(), 22), [new V(34, 330, 16), new V(88 + 10 * j(), 398, 24)]), 48, 2.3, 0.8);
  const C = tube(stem(new V(-142 + 14 * j(), 418 + 10 * j(), -4), [new V(-38, 318, -6), new V(-94 + 10 * j(), 376, -8)]), 48, 2.2, 0.8);
  const twig = (curve, t, rel) => {
    const s = curve.getPointAt(t), e = s.clone().add(rel);
    const m = s.clone().lerp(e, 0.5).add(new V(-rel.y * 0.12, rel.x * 0.12, 0));
    return tube(new T.CatmullRomCurve3([s, m, e], false, 'centripetal'), 20, 1.3, 0.55);
  };
  const tA = twig(A, 0.62, new V(58 + 8 * j(), 68 + 8 * j(), 10));
  const tB = twig(B, 0.5, new V(12 + 8 * j(), 86 + 8 * j(), -2));
  const tC = twig(C, 0.55, new V(-14 + 8 * j(), 78 + 8 * j(), 8));

  // Листья: супротивно, пары повёрнуты на ~90° (крест-накрест), к верхушке мельче и прижаты к стеблю
  const mats = [];
  const leafAt = (P, Tn, phi, alpha, L) => {
    const ref = Math.abs(Tn.z) < 0.9 ? new V(0, 0, 1) : new V(1, 0, 0);
    const p1 = new V().crossVectors(Tn, ref).normalize(), p2 = new V().crossVectors(Tn, p1);
    const S = p1.multiplyScalar(Math.cos(phi)).addScaledVector(p2, Math.sin(phi));
    S.z *= 0.55;                                        // меньше к стене и на зрителя — ветка раскрыта в плоскости XY
    S.addScaledVector(Tn, -S.dot(Tn)).normalize();
    const Ax = Tn.clone().multiplyScalar(Math.cos(alpha)).addScaledVector(S, Math.sin(alpha)).normalize();
    const X = new V().crossVectors(S, Tn).normalize(), Z = new V().crossVectors(X, Ax);
    const mt = new T.Matrix4().makeBasis(X, Ax, Z)
      .multiply(new T.Matrix4().makeRotationY(R.r(-0.4, 0.4)))
      .scale(new V(L, L, L))
      .setPosition(P.clone().addScaledVector(S, 1.4));
    mats.push(mt);
  };
  const dress = (curve, t0, nodes, Lmax, Lmin) => {
    let phi = R.r(0, TAU);
    for (let i = 0; i < nodes; i++) {
      const f = nodes > 1 ? i / (nodes - 1) : 1, t = clamp(t0 + (0.95 - t0) * f + R.r(-0.015, 0.015), 0, 1);
      const P = curve.getPointAt(t), Tn = curve.getTangentAt(t).normalize();
      for (const s of [0, Math.PI]) leafAt(P, Tn, phi + s + R.r(-0.2, 0.2), lerp(62, 36, f) * DEG + R.r(-0.12, 0.12), lerp(Lmax, Lmin, f) * R.r(0.88, 1.1));
      phi += Math.PI / 2 + R.r(-0.25, 0.25);
    }
    const P = curve.getPointAt(1), Tn = curve.getTangentAt(1).normalize();
    for (const s of [0, Math.PI]) leafAt(P, Tn, phi + s, R.r(14, 22) * DEG, Lmin * 0.8);
  };
  dress(A, 0.3, 7, 46, 28);
  dress(B, 0.34, 6, 44, 28);
  dress(C, 0.34, 6, 44, 28);
  for (const t of [tA, tB, tC]) dress(t, 0.35, 2, 36, 24);

  const leafMat = keep(new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.58, side: T.DoubleSide }));
  // Изнанка листа — светлее и серебристей (как у оливы)
  leafMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n\tif ( ! gl_FrontFacing ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.40, 0.43, 0.32 ), 0.5 );');
  };
  leafMat.customProgramCacheKey = () => 'interiorDecor-leaf';
  const leaves = new T.InstancedMesh(keep(leafGeometry(T)), leafMat, mats.length);
  const pal = ['#6f8656', '#768b5a', '#7d915e', '#849763', '#8a9c6a'];
  const col = new T.Color();
  let height = 0;
  const tip = new V();
  mats.forEach((mt, i) => {
    leaves.setMatrixAt(i, mt);
    leaves.setColorAt(i, col.set(pal[R.i(pal.length)]).offsetHSL(R.r(-0.01, 0.01), R.r(-0.04, 0.04), R.r(-0.03, 0.03)));
    height = Math.max(height, tip.set(0, 1, -0.11).applyMatrix4(mt).y, tip.set(0, 0.5, 0).applyMatrix4(mt).y);
  });
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  leaves.castShadow = leaves.receiveShadow = true;
  leaves.frustumCulled = false;                         // габарит — по всем листьям, не по одному
  group.add(leaves);
  for (const c of [A, B, C]) height = Math.max(height, c.getPointAt(1).y);

  return {
    group, height: Math.round(height), radius,
    dispose() {
      leaves.dispose();
      for (const x of own) x.dispose();
      own.length = 0;
    },
  };
}

/**
 * Лён штор — тёплый песочный: нити основы и утка, утолщения нитей (узелки), лёгкие продольные полосы.
 * CanvasTexture 512 × 512 (sRGB), бесшовная плитка tile × tile мм; repeat задают UV (в долях плитки).
 */
export function curtainMaps(T, { seed = 21, hue = 33, sat = 22, lig = 72 } = {}) {
  const N = 512, R = rng(seed), cv = canvas(N, N), c = cv.getContext('2d');
  const hsl = (dl, a = 1, ds = 0) => `hsla(${hue},${sat + ds}%,${lig + dl}%,${a})`;
  c.fillStyle = hsl(0);
  c.fillRect(0, 0, N, N);
  // Продольные полосы (разная плотность нитей) — широкие и мягкие, по кругу через край
  for (let i = 0; i < 14; i++) {
    const x = R.r(0, N), w = R.r(6, 26);
    c.fillStyle = hsl(R.r(-1, 1) > 0 ? 3 : -4, 0.07);
    c.fillRect(x, 0, w, N);
    c.fillRect(x - N, 0, w, N);
  }
  // Основа: каждая нить — своя светлота
  for (let x = 0; x < N; x++) {
    c.fillStyle = hsl(R.g() * 6, 0.45);
    c.fillRect(x, 0, 1, N);
  }
  // Уток: через нить чуть темнее (переплетение)
  for (let y = 0; y < N; y += 2) {
    c.fillStyle = hsl(-6 + R.g() * 3, 0.16);
    c.fillRect(0, y, N, 1);
  }
  // Узелки — утолщения нитей вдоль основы, светлее или темнее
  for (let i = 0; i < 320; i++) {
    const x = R.i(N), y = R.r(0, N), w = R.r(1, 2.6), h = R.r(14, 70);
    c.fillStyle = hsl(R() < 0.6 ? R.r(4, 9) : R.r(-9, -4), R.r(0.18, 0.4), R.r(-4, 3));
    c.fillRect(x, y, w, h);
    c.fillRect(x, y - N, w, h);
  }
  const map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return { map, tile: 180, dispose: () => map.dispose() };
}
