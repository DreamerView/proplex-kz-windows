/**
 * Обстановка «Живого вида» из комнаты — в духе интерьерного фото. Всё рисуется в браузере (canvas), без картинок:
 *  birchBackdrop — берёзовая роща за окном: светлое небо, стволы с чечевичками и чёрными пятнами, листва, «вне фокуса»;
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

/**
 * Ствол берёзы. Рисуется в своей системе: u — поперёк (вправо), v — вверх от низа холста; наклон lean, рад.
 * Свет — слева. Возвращает точки для листвы на концах веток (в координатах холста без поля).
 */
function birchTrunk(ctx, sc, o, R, P, H) {
  const { x, w, lean, far } = o;
  const top = -P - 90, bot = H + P + 90;
  const cs = Math.cos(lean), sn = Math.sin(lean);
  const len = (bot - top) / cs;
  const bx = x - Math.tan(lean) * (bot - H / 2);
  const toCanvas = (u, v) => [bx + u * cs + v * sn, bot + u * sn - v * cs];
  ctx.setTransform(sc * cs, sc * sn, sc * sn, -sc * cs, sc * (bx + P), sc * (bot + P));
  const hw = (v) => (w / 2) * (1 - 0.17 * v / len);
  const k = w / 60;                                      // масштаб деталей коры

  // Контур с лёгкими неровностями коры
  const shape = new Path2D();
  const N = Math.ceil(len / 26), jl = [], jr = [];
  for (let i = 0; i <= N; i++) { jl.push(R.r(-0.7, 0.7) * k); jr.push(R.r(-0.7, 0.7) * k); }
  shape.moveTo(-hw(0) + jl[0], 0);
  for (let i = 1; i <= N; i++) { const v = (len * i) / N; shape.lineTo(-hw(v) + jl[i], v); }
  for (let i = N; i >= 0; i--) { const v = (len * i) / N; shape.lineTo(hw(v) + jr[i], v); }
  shape.closePath();

  // Ветки — заранее: у их основания на коре тёмные «брови»
  const br = [];
  if (!far) {
    const nb = 4 + R.i(4);
    for (let i = 0; i < nb; i++) {
      br.push({ v: len * R.r(0.4, 0.95), side: i % 2 ? -1 : 1, th: R.r(0.35, 0.85), L: R.r(150, 320) * Math.sqrt(k), w0: R.r(1.8, 3.4) * k });
    }
  }

  ctx.fillStyle = far ? '#e2e4d8' : '#f2efe6';
  ctx.fill(shape);
  ctx.save();
  ctx.clip(shape);
  // Серые разводы и тонкие поперечные полоски бересты
  for (let i = 0; i < 9; i++) blob(ctx, R.r(-0.5, 0.5) * w, R.r(0, len), R.r(0.3, 0.8) * w, R.r(20, 90) * k, [146, 142, 132], far ? 0.08 : 0.15);
  const stri = new Path2D();
  for (let v = 0; v < len; v += R.r(3, 9)) { const L = R.r(0.3, 1) * w, u = R.r(-0.7, 0.3) * w; stri.moveTo(u, v); stri.lineTo(u + L, v + R.r(-1, 1)); }
  ctx.strokeStyle = far ? 'rgba(130,126,118,0.08)' : 'rgba(120,114,104,0.13)';
  ctx.lineWidth = 0.7;
  ctx.stroke(stri);
  // Чечевички — короткие тёмные чёрточки поперёк ствола, гуще к комлю
  const lent = [new Path2D(), new Path2D(), new Path2D()];
  for (let v = R.r(0, 10); v < len; v += R.r(7, 24) * (0.55 + (0.75 * v) / len) * Math.max(0.75, k)) {
    const L = R.r(0.1, 0.5) * w, u = R.r(-0.6, 0.6) * w, t = R.r(0.9, 2.8) * Math.max(0.6, k);
    leafPath(lent[R.i(3)], u - L / 2, v, 0, L, t, 0.5);
  }
  const dark = far ? '92,90,84' : '36,32,29';
  [0.3, 0.55, 0.85].forEach((a, i) => { ctx.fillStyle = `rgba(${dark},${a * (far ? 0.55 : 1)})`; ctx.fill(lent[i]); });
  // Чёрные пятна — с края внутрь, клином; у комля крупнее
  const patches = new Path2D();
  const np = far ? 4 + R.i(3) : 6 + R.i(5);
  for (let i = 0; i < np; i++) {
    const v0 = len * R.r(0.03, 0.97), h = R.r(5, 22) * k * (v0 < len * 0.2 ? 1.7 : 1);
    const side = R() < 0.5 ? -1 : 1, span = R.r(0.25, 0.95) * w;
    const uE = side * (w / 2 + 4), uI = side * (w / 2 - span), st = 6;
    patches.moveTo(uE, v0 + h / 2);
    for (let s = 1; s <= st; s++) patches.lineTo(lerp(uE, uI, s / st), v0 + (h / 2) * (1 - (0.6 * s) / st) + R.r(-0.22, 0.22) * h);
    for (let s = st; s >= 0; s--) patches.lineTo(lerp(uE, uI, s / st), v0 - (h / 2) * (1 - (0.6 * s) / st) + R.r(-0.22, 0.22) * h);
    patches.closePath();
  }
  // Трещины у комля
  for (let i = 0; i < (far ? 6 : 14); i++) {
    const v = len * R.r(0, 0.17), L = R.r(20, 70) * k, u = R.r(-0.5, 0.5) * w, t = R.r(1.5, 5) * k;
    patches.moveTo(u, v);
    patches.quadraticCurveTo(u + t, v + L / 2, u, v + L);
    patches.quadraticCurveTo(u - t, v + L / 2, u, v);
  }
  ctx.fillStyle = far ? 'rgba(96,94,88,0.5)' : 'rgba(30,27,24,0.88)';
  ctx.fill(patches);
  // «Брови» над ветками
  if (br.length) {
    ctx.strokeStyle = 'rgba(30,27,24,0.8)';
    ctx.lineJoin = 'round';
    for (const b of br) {
      const ub = b.side * hw(b.v) * 0.6;
      ctx.lineWidth = R.r(1.8, 3.2) * k;
      ctx.beginPath();
      ctx.moveTo(ub - 0.3 * w, b.v - 0.02 * w);
      ctx.lineTo(ub - b.side * 0.04 * w, b.v + 0.11 * w);
      ctx.lineTo(ub + 0.3 * w, b.v - 0.02 * w);
      ctx.stroke();
    }
  }
  // Объём: тень на правой стороне (умножением — темнеют и пятна), блик слева, зелёный рефлекс от листвы справа
  ctx.globalCompositeOperation = 'multiply';
  const sh = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  (far ? [[0, '#ffffff'], [0.5, '#f2f0ea'], [1, '#c8c5bb']]
    : [[0, '#ffffff'], [0.3, '#fbfaf6'], [0.58, '#e5e2da'], [0.8, '#bcb7ac'], [0.93, '#9c978c'], [1, '#8e897f']])
    .forEach(([o2, c]) => sh.addColorStop(o2, c));
  ctx.fillStyle = sh;
  ctx.fillRect(-w, 0, 2 * w, len);
  ctx.globalCompositeOperation = 'source-over';
  if (!far) {
    const hl = ctx.createLinearGradient(-w / 2, 0, -0.05 * w, 0);
    hl.addColorStop(0, 'rgba(255,255,250,0)'); hl.addColorStop(0.4, 'rgba(255,255,250,0.35)'); hl.addColorStop(1, 'rgba(255,255,250,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(-w / 2, 0, w * 0.45, len);
    const rf = ctx.createLinearGradient(0.32 * w, 0, w / 2, 0);
    rf.addColorStop(0, 'rgba(160,186,110,0)'); rf.addColorStop(1, 'rgba(160,186,110,0.22)');
    ctx.fillStyle = rf;
    ctx.fillRect(0.32 * w, 0, w * 0.2, len);
  }
  ctx.restore();

  // Ветки: тонкие, вверх-в сторону, к концу тоньше; развилки вверх, с них свисают тонкие веточки (берёза «плачет»).
  // Листва — пучками вдоль веток и на концах (возвращается наружу)
  const out = [];
  const leaf = (u, v, r, n) => { const [cx, cy] = toCanvas(u, v); out.push({ x: cx, y: cy, r, n }); };
  const bezAt = (a, c, e) => (t) => [lerp(lerp(a[0], c[0], t), lerp(c[0], e[0], t), t), lerp(lerp(a[1], c[1], t), lerp(c[1], e[1], t), t)];
  const tapered = (at, w0, w1, n) => {
    let [px, pv] = at(0);
    for (let i = 1; i <= n; i++) {
      const [qx, qv] = at(i / n);
      ctx.lineWidth = lerp(w0, w1, i / n);
      ctx.beginPath(); ctx.moveTo(px, pv); ctx.lineTo(qx, qv); ctx.stroke();
      px = qx; pv = qv;
    }
  };
  const hang = new Path2D();
  ctx.lineCap = 'round';
  for (const b of br) {
    const u0 = b.side * hw(b.v) * 0.7;
    const dx = b.side * Math.sin(b.th), dv = Math.cos(b.th);
    const E = [u0 + dx * b.L, b.v + dv * b.L - R.r(0, 0.15) * b.L];
    const at = bezAt([u0, b.v], [u0 + dx * b.L * 0.45, b.v + dv * b.L * 0.75], E);
    ctx.strokeStyle = 'rgba(78,70,62,0.82)';
    tapered(at, b.w0, 0.7, 8);
    // Развилки
    ctx.strokeStyle = 'rgba(82,74,66,0.7)';
    for (let j = 0, nj = 2 + R.i(2); j < nj; j++) {
      const t = R.r(0.3, 0.85), [qx, qv] = at(t), a = b.th + R.r(-0.5, 0.35), L2 = b.L * R.r(0.3, 0.5);
      const ddx = b.side * Math.sin(a), ddv = Math.cos(a);
      const e2 = [qx + ddx * L2, qv + ddv * L2 - R.r(0, 0.12) * L2];
      const at2 = bezAt([qx, qv], [qx + ddx * L2 * 0.5, qv + ddv * L2 * 0.7], e2);
      tapered(at2, lerp(b.w0, 0.7, t) * 0.8, 0.6, 4);
      leaf(e2[0], e2[1], R.r(30, 50), 26 + R.i(16));
      leaf(...at2(0.5), R.r(22, 36), 14 + R.i(10));
    }
    // Свисающие веточки с листиками
    for (let j = 0, nj = 3 + R.i(4); j < nj; j++) {
      const [qx, qv] = at(R.r(0.4, 1)), L2 = R.r(40, 130) * Math.sqrt(k);
      const tx = qx + b.side * R.r(4, 24), tv = qv - L2;
      hang.moveTo(qx, qv);
      hang.quadraticCurveTo(qx + b.side * R.r(8, 26), qv - L2 * 0.15 + 4, tx, tv);
      leaf(lerp(qx, tx, 0.6), lerp(qv, tv, 0.6), R.r(14, 26), 9 + R.i(8));
    }
    leaf(...at(R.r(0.45, 0.7)), R.r(26, 44), 20 + R.i(14));
    leaf(E[0], E[1], R.r(40, 66), 34 + R.i(22));
  }
  ctx.strokeStyle = 'rgba(86,78,66,0.5)';
  ctx.lineWidth = 0.9;
  ctx.stroke(hang);
  ctx.setTransform(sc, 0, 0, sc, sc * P, sc * P);
  return out;
}

/**
 * Берёзовая роща за окном — фон для плоскости за стеклом. CanvasTexture 2048×1280 (sRGB), уже размыта «вне фокуса».
 * Небо — верхняя треть, стволы — на всю высоту (2–3 в средней половине), листва ближнего плана частично их закрывает.
 */
export function birchBackdrop(T, { seed = 1 } = {}) {
  const R = rng(seed * 9973 + 17);
  const W = 2048, H = 1280, P = 48, FW = W + 2 * P, FH = H + 2 * P;   // поле P — чтобы размытие не темнило края
  const main = canvas(FW, FH), m = main.getContext('2d');
  const layer = (s) => {
    const cv = canvas(Math.round(FW * s), Math.round(FH * s)), c = cv.getContext('2d');
    c.setTransform(s, 0, 0, s, P * s, P * s);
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
  m.setTransform(1, 0, 0, 1, P, P);

  // 1. Небо и светлая дымка к низу
  const sky = m.createLinearGradient(0, -P, 0, H + P);
  [[0, '#c4dbeb'], [0.16, '#d6e5ee'], [0.3, '#e7eeea'], [0.42, '#e8eed6'], [0.65, '#d6e3b6'], [1, '#c3d69e']].forEach(([o, c]) => sky.addColorStop(o, c));
  m.fillStyle = sky;
  m.fillRect(-P, -P, FW, FH);

  // 2. Дальний план (полразмера): облака, мягкие массы листвы, просветы солнца
  const far = layer(0.5), f = far.c;
  for (let i = 0; i < 7; i++) blob(f, R.r(-100, W + 100), R.r(-60, 0.28 * H), R.r(160, 360), R.r(50, 110), [255, 255, 255], R.r(0.45, 0.8), R.r(-0.15, 0.15));
  const farCols = ['#9bbd62', '#acca72', '#8ab052', '#bdd682', '#7ca44a', '#a4c66a'].map(rgbOf);
  for (let i = 0; i < 230; i++) {
    const y = H * (0.12 + 0.95 * Math.pow(R(), 0.6)), r = R.r(60, 170) * (y < 0.35 * H ? 0.65 : 1);
    blob(f, R.r(-80, W + 80), y, r * R.r(0.8, 1.5), r, farCols[R.i(farCols.length)], R.r(0.6, 0.95), R.r(-0.6, 0.6));
  }
  // Освещённые солнцем массы
  for (let i = 0; i < 50; i++) {
    const r = R.r(40, 110);
    blob(f, R.r(-40, W + 40), H * R.r(0.15, 0.85), r * R.r(0.9, 1.6), r, [206, 226, 128], R.r(0.35, 0.6), R.r(-1, 1));
  }
  put(far, 2);

  // 3. Листва вне фокуса: множество листьев, сильно размытых, — пятнистая «боке»-фактура кроны
  const bk = layer(0.5);
  const bkPal = ['#5e8c38', '#77a144', '#90b852', '#abcd62', '#cae282'], bkP = bkPal.map(() => new Path2D());
  for (let i = 0; i < 110; i++) {
    const y = H * (0.1 + 0.98 * Math.pow(R(), 0.75));
    leafCluster(bkP, R, R.r(-60, W + 60), y, R.r(55, 140) * (y < 0.35 * H ? 0.7 : 1), 50 + R.i(40), 16, 30);
  }
  fillBuckets(bk.c, bkPal, bkP, 0.9);
  for (let i = 0; i < 40; i++) { const r = R.r(8, 24); blob(bk.c, R.r(0, W), H * R.r(0.06, 0.75), r, r, [252, 252, 232], R.r(0.4, 0.75)); }
  put(bk, 6);

  // 4. Дальние стволы — бледные, мягкие, с наклоном и не у середины: прямая светлая полоса рядом с импостом
  //    читалась как «просвечивающий импост»; у краёв (шов зеркального повтора) — тоже нет
  const ft = layer(0.5);
  const farX = [0.2, 0.34, 0.69, 0.84];
  farX.splice(R.i(farX.length), 1);
  for (const fx of farX) {
    const lean = (R() < 0.5 ? -1 : 1) * R.r(2.5, 5) * DEG;
    birchTrunk(ft.c, 0.5, { x: (fx + R.r(-0.02, 0.02)) * W, w: R.r(14, 22), lean, far: true }, R, P, H);
  }
  put(ft, 3.2, 0.55);
  // Воздушная дымка — дальнее бледнее
  m.fillStyle = 'rgba(236,242,224,0.08)';
  m.fillRect(-P, -P, FW, FH);

  // 5. Средний план листвы — плотные пучки
  const mid = layer(0.5);
  const midPal = ['#557f33', '#6a963e', '#82ab4a', '#9cc257', '#bdd96e'], midP = midPal.map(() => new Path2D());
  for (let i = 0; i < 52; i++) {
    const canopy = R() < 0.62;
    leafCluster(midP, R, R.r(-40, W + 40), canopy ? H * R.r(0.12, 0.6) : H * R.r(0.55, 1.03), R.r(40, 100), 80 + R.i(60), 11, 18);
  }
  fillBuckets(mid.c, midPal, midP, 0.95);
  put(mid, 2.6);

  // 6. Главные стволы: два ближних широких — по сторонам от середины (середину закроет импост), один заметно наклонён;
  //    у левого и правого краёв (шов зеркального повтора) стволов нет
  const tr = layer(1);
  const slots = [0.1, 0.29, 0.445, 0.64, 0.86], nearIdx = [1, 3], leanBig = R.i(slots.length);
  const clusters = [], xs = [];
  slots.forEach((sx, i) => {
    const near = nearIdx.includes(i);
    const lean = (i === leanBig ? (R() < 0.5 ? -1 : 1) * R.r(4, 7) : R.r(-2.2, 2.2)) * DEG;
    xs.push((sx + R.r(-0.022, 0.022)) * W);
    clusters.push(...birchTrunk(tr.c, 1, { x: xs[i], w: near ? R.r(66, 84) : R.r(40, 54), lean, far: false }, R, P, H));
  });
  put(tr, 1.3);

  // 7. Листва у веток (перед стволами), отдельные пучки со свисающими веточками
  const nr = layer(0.5), nc = nr.c;
  const nearPal = ['#557d33', '#6a943d', '#80a946', '#9cc355', '#bedb70'], nearP = nearPal.map(() => new Path2D());
  const twigs = new Path2D();
  const twig = (x, y, r) => {
    for (let j = 0, nj = 1 + R.i(3); j < nj; j++) {
      const x0 = x + R.r(-0.6, 0.6) * r, y0 = y - r * R.r(0.6, 1.1), L = r * R.r(1.2, 2.2);
      twigs.moveTo(x0, y0);
      twigs.quadraticCurveTo(x0 + R.r(-20, 20), y0 + L * 0.4, x0 + R.r(-25, 25), y0 + L);
    }
  };
  for (const cl of clusters) leafCluster(nearP, R, cl.x, cl.y, cl.r, cl.n, 11, 18);
  for (let i = 0; i < 8; i++) {
    const x = R.r(0, W), y = H * R.r(0.15, 0.6), r = R.r(40, 80);
    twig(x, y, r);
    leafCluster(nearP, R, x, y, r, 40 + R.i(30), 11, 18);
  }
  nc.strokeStyle = 'rgba(70,64,52,0.55)';
  nc.lineWidth = 1.3;
  nc.stroke(twigs);
  fillBuckets(nc, nearPal, nearP);
  put(nr, 1.8);

  // 8. Передний план — крупные размытые ветки с листьями: углы сверху, одна — поперёк ближнего ствола
  const fg = layer(0.5), gc = fg.c;
  const fgPal = ['#4c772d', '#659138', '#7ea843', '#a0c656', '#c8e27c'], fgP = fgPal.map(() => new Path2D());
  const fgTw = new Path2D();
  const spots = [[R.r(0, 0.08) * W, R.r(0, 0.12) * H, 150], [R.r(0.92, 1) * W, R.r(0.04, 0.18) * H, 140],
    [xs[3] + 0.035 * W, R.r(0.3, 0.42) * H, 90], [R.r(0.16, 0.24) * W, R.r(0.84, 0.95) * H, 115]];
  for (const [x, y, r] of spots) {
    for (let j = 0; j < 3; j++) {
      const x0 = x + R.r(-0.8, 0.8) * r, y0 = y - r * 1.2;
      fgTw.moveTo(x0, y0);
      fgTw.quadraticCurveTo(x0 + R.r(-40, 40), y0 + r, x0 + R.r(-50, 50), y0 + r * R.r(1.8, 2.4));
    }
    leafCluster(fgP, R, x, y, r, 110 + R.i(50), 18, 30);
  }
  gc.strokeStyle = 'rgba(66,60,48,0.6)';
  gc.lineWidth = 2.4;
  gc.stroke(fgTw);
  fillBuckets(gc, fgPal, fgP);
  put(fg, 5);

  // 9. Солнечное свечение (мягкий «ореол» светлых мест) и общий светлый тон
  const glow = canvas(FW / 2, FH / 2);
  glow.getContext('2d').drawImage(main, 0, 0, FW / 2, FH / 2);
  put({ cv: glow }, 18, 0.2, 'screen');
  m.fillStyle = 'rgba(255,253,240,0.05)';
  m.fillRect(-P, -P, FW, FH);

  // 10. Верх и низ — плавно в ровный цвет (средний цвет края): за краями картинка тянется крайней строкой —
  //     ровное небо сверху и зелень снизу, без вертикальных полос
  const avg = (y, h) => {
    const d = m.getImageData(P, P + y, W, h).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 28) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return `${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)}`;
  };
  const edge = (y0, y1, rgb) => {
    const gr = m.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.6, `rgba(${rgb},0.75)`); gr.addColorStop(1, `rgba(${rgb},1)`);
    m.fillStyle = gr;
    m.fillRect(-P, Math.min(y0, y1), FW, Math.abs(y1 - y0));
  };
  const topRgb = avg(0, Math.round(0.04 * H)), botRgb = avg(Math.round(0.94 * H), Math.round(0.06 * H));
  edge(0.07 * H, 0, topRgb);
  m.fillStyle = `rgb(${topRgb})`; m.fillRect(-P, -P, FW, P);
  edge(0.9 * H, H, botRgb);
  m.fillStyle = `rgb(${botRgb})`; m.fillRect(-P, H, FW, P);

  const out = canvas(W, H);
  out.getContext('2d').drawImage(main, -P, -P);
  const texture = new T.CanvasTexture(out);
  texture.colorSpace = T.SRGBColorSpace;
  return { texture, aspect: W / H, dispose: () => texture.dispose() };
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
    color: '#efe6d8', map: glaze.map, bumpMap: glaze.bump, bumpScale: 0.6, roughness: 0.72,
    sheen: 0.35, sheenRoughness: 0.8, sheenColor: new T.Color('#fff4e4'),
  }));
  const vase = new T.Mesh(keep(new T.LatheGeometry(pts, 64)), vaseMat);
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
