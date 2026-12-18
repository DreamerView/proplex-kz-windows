/**
 * Детали фурнитуры поворотно-откидного окна — объёмные рисунки (SVG-строки для v-html).
 *
 * Как рисуется. Каждая деталь собрана из простых тел в миллиметрах: планки, цилиндры цапф, корпуса,
 * рычаги. Ракурс у всех один: длина детали — вдоль X, «наружу» (к раме) — вверх, глубина окна (Y)
 * сжата вдвое — видно лицо планки, её торец и корпус под ней. Цвет каждой грани считается по её
 * нормали (рассеянный свет + блик), поэтому сталь, цинк и пластик освещены одинаково на всех деталях.
 *
 * Деталь для створки рисуется «как на верхней стороне створки» (цапфы смотрят вверх, к раме),
 * деталь для рамы — «как на нижней стороне рамы» (рабочая часть смотрит вверх, к створке).
 * Угловые детали — как в правом верхнем углу: плечо A влево, плечо B вниз.
 */

/** Глубина на схеме: детали — сбоку, как на листах техкаталога (лицо планки сжато до 0,12 — видны торец, цапфы и заклёпки за планкой). */
const K = 0.12;
const TAU = Math.PI * 2;
const R = (n) => Math.round(n * 100) / 100;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const mean = (p) => { const s = [0, 0, 0]; for (const q of p) { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; } return [s[0] / p.length, s[1] / p.length, s[2] / p.length]; };
/** К зрителю: спереди (−Y) и сверху (+Z). */
const VIEW = unit([0, -1, K]);
/** Свет: слева, спереди, сверху. */
const LIGHT = unit([-0.5, -0.62, 1]);
const HALF = unit([LIGHT[0] + VIEW[0], LIGHT[1] + VIEW[1], LIGHT[2] + VIEW[2]]);
const proj = (p) => [p[0], -p[2] - K * p[1]];
/** Деталь рисуется для зеркальной схемы (левая створка): надписи зеркалим обратно, чтобы читались. */
let FLIP = false;
const flipT = () => (FLIP ? ' scale(-1 1)' : '');

/**
 * Детали, снятые в Blender (bin/blender/hw_parts.py): настоящая модель — металл, свет и отражения как на фото.
 * Скрипт снимает деталь в том же ракурсе, что и рисунки здесь (YAW, глубина сжата вдвое, свет слева), и печатает
 * рамку картинки в координатах схемы (BOX) — она здесь; картинка встаёт на место рисунка детали, с теми же размерами.
 * Для зеркальной схемы (левая створка) — своя картинка «_m» с зеркальным клеймом: после зеркала оно читается.
 * Пятое число — поворот, в котором снята деталь (без него — YAW): ответная планка AGB снята вдоль стороны рамы, без поворота, и лицом
 * как на листе каталога. Другой ракурс (o.yaw) — рисуется как раньше, сечениями.
 */
const PHOTO = {
  keeper_agb: [-2.11, -26.32, 50.21, 27.36, 0],
  // остальные детали AGB — в ракурсе своего рисунка (поворот — пятое число)
  keeper_cap_agb: [-13.41, -21.77, 14.43, 22.79, 1.5708],
  support_agb: [-9.77, -87.48, 20.14, 90.29, 0.25],
  pin_agb: [-3.5, -66.14, 7.0, 67.98, 0.0],
  covers_agb_top: [-8.69, -83.95, 46.86, 88.99, 0.25],
  covers_agb_bottom: [-7.63, -62.95, 44.21, 82.08, 0.25],
  dss_agb: [-1.0, -10.03, 62.0, 10.94, 0.0],
  screw_agb: [-5.0, -26.51, 10.0, 30.57, 0.2],
  dss_keeper_agb: [-1.0, -16.61, 48.0, 26.62, 0.0],
  joint_plate_agb: [-1.0, -6.65, 36.0, 11.44, 0.0],
  micro_agb: [-6.34, -12.2, 40.0, 13.17, 0.4],
  // узлы длинных деталей AGB (цапфа, заклёпка цапфы под планкой, редуктор): картинка от точки узла — photoAt
  cam_agb: [-7.21, -12.63, 14.43, 13.09, 0.0],
  cam_agb9: [-7.21, -11.62, 14.43, 12.09, 0.0],
  cam_agb_rivet: [-6.43, -2.54, 12.86, 5.61, 0.0],
  gearbox_agb: [-39.0, -2.69, 96.0, 30.93, 0.0],
  // нижние петли AGB (листы 6.4, 6.3) — в ракурсе петель (HY)
  hinge_sash_bottom_agb: [-17.71, -63.27, 32.93, 64.6, 0.25],
  hinge_frame_bottom_agb: [-7.31, -81.13, 15.29, 82.59, 0.25],
};
const photoUrl = (name) => new URL('../../img/hw/' + name + '.webp', import.meta.url).href;
/** Клеймо есть только у ответной планки: у неё для зеркальной схемы своя картинка «_m». */
const MIRRORED = new Set(['keeper_agb']);
/**
 * Тон пластика по цвету накладок (#RRGGBB): снимок белой накладки умножается на цвет (тени — темнее цвета, свет — чуть светлее,
 * как у plastic()); почти белый — без тона. В разметку попадает только посчитанный по цвету фильтр.
 */
function tint(h) {
  if (!/^#[0-9a-f]{6}$/i.test(h || '')) return null;
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  if (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] > 0.88) return null;
  const k = c.map((v) => R(1.04 * (v + (1 - v) * 0.14)));
  const id = 'hpT' + h.slice(1).toLowerCase();
  return { id, def: '<filter id="' + id + '" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="' + k[0] + ' 0 0 0 0 0 ' + k[1] + ' 0 0 0 0 0 ' + k[2] + ' 0 0 0 0 0 1 0"/></filter>' };
}
function photo(name, o = {}, hex) {
  const box = PHOTO[name];
  const yaw = box?.[4] ?? YAW;
  if (!box || (o.yaw ?? yaw) !== yaw) return null;
  const sc = scene({ yaw });
  const [x, y, w, h] = box;
  const t = tint(hex);
  if (t) sc.raw(t.def);
  sc.raw('<image href="' + photoUrl(FLIP && MIRRORED.has(name) ? name + '_m' : name) + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"' + (t ? ' filter="url(#' + t.id + ')"' : '') + '/>');
  // размер детали — без поля картинки (MARGIN скрипта: 1 мм; по высоте схемы ×√(1 + K²))
  const mh = Math.sqrt(1 + K * K);
  sc.grow(x + 1, y + mh);
  sc.grow(x + w - 1, y + h - mh);
  return sc;
}
/**
 * Узел длинной детали, снятый в Blender (грибовидная цапфа, головка заклёпки под планкой, редуктор привода), — картинкой
 * в точку (x, z) сцены без поворота: рамка снимка — от точки узла, как он стоит на своём рисунке. Планку рисует схема: там,
 * где планка закрывает узел, снимок прозрачен. Сцена с поворотом — false (рисуется как раньше).
 */
function photoAt(sc, name, x, z) {
  const box = PHOTO[name];
  if (!box || sc.yaw) return false;
  const [bx, by, bw, bh] = box, X = R(x + bx), Y = R(by - z);
  sc.raw('<image href="' + photoUrl(name) + '" x="' + X + '" y="' + Y + '" width="' + bw + '" height="' + bh + '" preserveAspectRatio="none"/>');
  sc.grow(X + 1, Y + 1);
  sc.grow(X + bw - 1, Y + bh - 1);
  return true;
}

// ---------- материалы ----------
const M = {
  // сталь и цинк «серебро» — серый металл, матовый: не белёсый и без сильных бликов (как снимки из Blender)
  steel: { d: [54, 60, 68], l: [196, 201, 207], a: 0.3, s: 0.38, p: 20 },
  zinc: { d: [70, 75, 82], l: [182, 186, 191], a: 0.32, s: 0.28, p: 12 },
  dark: { d: [46, 52, 59], l: [150, 158, 167], a: 0.3, s: 0.45, p: 14 },
  black: { d: [12, 14, 17], l: [84, 90, 97], a: 0.28, s: 0.55, p: 24 },
  ink: { d: [4, 5, 6], l: [40, 43, 47], a: 0.22, s: 0.4, p: 24 },
  white: { d: [196, 194, 186], l: [255, 255, 253], a: 0.55, s: 0.25, p: 9 },
};
/**
 * Пластик по цвету #RRGGBB (ручка, накладки петель): почти белый — M.white, иначе тень темнее цвета, свет — светлее.
 * Цвет приходит из расчёта (цвет ручки, код накладок) — в разметку попадает только посчитанный по нему #RRGGBB.
 */
function plastic(h) {
  if (!/^#[0-9a-f]{6}$/i.test(h || '')) return M.white;
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
  if (lum > 0.88) return M.white;
  return { d: c.map((v) => v * 0.5), l: c.map((v) => v + (255 - v) * 0.18), a: 0.42, s: lum < 0.25 ? 0.55 : 0.4, p: 14 };
}
const hex = (c) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
function shade(m, n, hv = HALF) {
  const d = Math.max(0, dot(n, LIGHT));
  const i = m.a + (1 - m.a) * d;
  const s = m.s * Math.pow(Math.max(0, dot(n, hv)), m.p);
  return hex(m.d.map((v, k) => { const c = v + (m.l[k] - v) * i; return c + (255 - c) * s; }));
}
const darker = (h, k = 0.74) => (h[0] === '#' ? hex([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) * k)) : '#6b747d');
/** Блик на боковых гранях — вдоль тела (как на точёной или катаной стали): полувектор без составляющей по оси тела. */
const halfAcross = (e) => unit(sub(HALF, e.map((v) => v * dot(HALF, e))));

// ---------- сцена ----------
/** Сцена; yaw — поворот детали вокруг вертикали (рад): у мелких литых деталей виден торец и профиль. */
function scene(o = {}) {
  const out = [];
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x, y) => { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; };
  const ca = Math.cos(o.yaw || 0), sa = Math.sin(o.yaw || 0);
  const rot = o.yaw ? (p) => [p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca, p[2]] : (p) => p;
  const d = (pts) => 'M' + pts.map((p) => { const q = proj(rot(p)); grow(q[0], q[1]); return R(q[0]) + ' ' + R(q[1]); }).join('L') + 'Z';
  return {
    b, out, grow, rot, yaw: o.yaw || 0,
    /** Цапфы детали (x вдоль детали) — по ним на схеме сборки ставятся ответные планки. */
    cams: [],
    face(pts, fill, edge, w) {
      out.push('<path d="' + d(pts) + '" fill="' + fill + '"' + (edge ? ' stroke="' + edge + '" stroke-width="' + (w || (edge === fill ? 0.3 : 0.26)) + '" stroke-linejoin="round"' : '') + '/>');
    },
    raw(s) { out.push(s); },
    /** Вложенная сцена с преобразованием (поворот плеча угловой детали и т.п.). */
    put(child, transform, map) {
      out.push('<g transform="' + transform + '">' + child.out.join('') + '</g>');
      const [x0, y0, x1, y1] = child.b;
      for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { const q = map(x, y); grow(q[0], q[1]); }
    },
    svg() { return out.join(''); },
  };
}

/** Тело: нижний и верхний контуры (точки 3D, поровну) — боковые грани и видимые торцы. */
function solid(sc, bot0, top0, m, o = {}) {
  const n = bot0.length;
  // свет и видимость — в повёрнутом виде, рисуются исходные точки (сцена поворачивает их сама)
  const bot = bot0.map(sc.rot), top = top0.map(sc.rot);
  const e = unit(sub(mean(top), mean(bot)));
  let N = [0, 0, 0];
  for (let i = 0; i < n; i++) { const c = cross(bot[i], bot[(i + 1) % n]); N = [N[0] + c[0], N[1] + c[1], N[2] + c[2]]; }
  const sg = dot(N, e) >= 0 ? 1 : -1;
  // o.axis — ось тела для блика, если срезы сдвинуты вверх-вниз (спуски литья), а не идут ровно вдоль оси
  const hp = halfAcross(o.axis ? unit(sc.rot(o.axis)) : e);
  const faces = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = bot[i], b = bot[j], c = top[j], d = top[i];
    const ed = sub(b, a);
    if (Math.hypot(ed[0], ed[1], ed[2]) < 1e-6) continue;
    const nn = unit(cross(ed, sub(d, a))).map((v) => v * sg);
    if (dot(nn, VIEW) <= 0.002) continue;
    faces.push({ p: [bot0[i], bot0[j], top0[j], top0[i]], n: nn, z: dot(mean([a, b, c, d]), VIEW) });
  }
  faces.sort((p, q) => p.z - q.z);
  for (const f of faces) {
    // гнутые поверхности (цапфы, скругления) — блик вдоль тела; плоские грани — обычный
    const col = shade(m, f.n, o.smooth ? hp : HALF);
    sc.face(f.p, col, o.smooth ? col : darker(col, 0.8));
  }
  if (o.caps === false) return;
  for (const [nv, pts] of [[e.map((v) => -v), bot0], [e, top0]]) {
    if (dot(nv, VIEW) <= 0.002) continue;
    const col = o.cap || shade(m, nv);
    sc.face(pts, col, o.capEdge === false ? null : darker(col, 0.76));
    if (o.sheen) { sc.face(pts, 'url(#hpCapY)'); sc.face(pts, 'url(#hpSheen)'); }
  }
}

// ---------- контуры (2D) ----------
const arc = (cx, cy, r, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = a0 + ((a1 - a0) * i) / n; o.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } return o; };
const circ = (cx, cy, r, n = 32) => arc(cx, cy, r, 0, TAU * (1 - 1 / n), n - 1);
/** Прямоугольник со скруглениями [x0y0, x1y0, x1y1, x0y1], обход против часовой. */
function rrect(x0, y0, x1, y1, r = 0, seg = 5) {
  const [a, b, c, d] = (Array.isArray(r) ? r : [r, r, r, r]).map((q) => Math.max(0, Math.min(q, (x1 - x0) / 2, (y1 - y0) / 2)));
  const H = Math.PI / 2, pts = [];
  const corner = (cx, cy, rad, t0, px, py) => { if (rad < 0.05) pts.push([px, py]); else pts.push(...arc(cx, cy, rad, t0, t0 + H, seg)); };
  corner(x1 - b, y0 + b, b, -H, x1, y0);
  corner(x1 - c, y1 - c, c, 0, x1, y1);
  corner(x0 + d, y1 - d, d, H, x0, y1);
  corner(x0 + a, y0 + a, a, Math.PI, x0, y0);
  return pts;
}
/** Полоса с концами: round — полукругом, flat — прямо (стык с углом), square — с малым скруглением. */
function band(x0, x1, y0, y1, el = 'round', er = 'round') {
  const h = (y1 - y0) / 2;
  const r = (s) => (s === 'round' ? h : s === 'flat' ? 0 : 1.4);
  return rrect(x0, y0, x1, y1, [r(el), r(er), r(er), r(el)], 9);
}
/** Рычаг от A до B с круглыми концами. */
function link(ax, ay, bx, by, w, seg = 9) {
  const t = Math.atan2(by - ay, bx - ax), r = w / 2;
  return [...arc(bx, by, r, t - Math.PI / 2, t + Math.PI / 2, seg), ...arc(ax, ay, r, t + Math.PI / 2, t + 1.5 * Math.PI, seg)];
}
const XY = (pts, z) => pts.map(([x, y]) => [x, y, z]);
const XZ = (pts, y) => pts.map(([x, z]) => [x, y, z]);
const YZ = (pts, x) => pts.map(([y, z]) => [x, y, z]);
const pz = (sc, pts, z0, z1, m, o) => solid(sc, XY(pts, z0), XY(pts, z1), m, o);
const py = (sc, pts, y0, y1, m, o) => solid(sc, XZ(pts, y0), XZ(pts, y1), m, o);
const px = (sc, pts, x0, x1, m, o) => solid(sc, YZ(pts, x0), YZ(pts, x1), m, o);
/** Наклейка на плоскость z (отверстия, тени, прорези). */
const onZ = (sc, pts, z, fill, edge) => sc.face(XY(pts, z), fill, edge);
/** Наклейка на плоскость y (лицо корпуса). */
const onY = (sc, pts, y, fill, edge) => sc.face(XZ(pts, y), fill, edge);

// ---------- общие элементы ----------
/** Поворот мелких литых деталей (ответные планки, защёлки) — чтобы был виден профиль. */
const YAW = 0.4;
const W = 16, T = 2; // лицевая планка 15,9 × 2 мм
const TOP = shade(M.steel, [0, 0, 1]);

/** Лицевая планка. Концы — прямые (рубленые), как у планок привода и удлинителей. */
function plate(sc, x0, x1, o = {}) {
  const y0 = o.y0 ?? 0, w = o.w ?? W, z0 = o.z0 ?? 0;
  pz(sc, band(x0, x1, y0, y0 + w, o.el || 'square', o.er || 'square'), z0, z0 + (o.t ?? T), o.m || M.steel, { sheen: o.sheen !== false });
}
/** Отверстие под саморез с зенковкой (на лице планки). */
function sink(sc, x, y = 8, z = T, r = 2.5) {
  onZ(sc, circ(x, y, r, 26), z + 0.01, 'url(#hpSink)');
  onZ(sc, circ(x - 0.1, y + 0.3, r * 0.42, 18), z + 0.02, '#111518');
}
/** То же на лицевой стороне (плоскость y) — для петель и корпусов. */
function sinkY(sc, x, z, y, r = 3) {
  onY(sc, circ(x, z, r, 26), y - 0.01, 'url(#hpSinkF)');
  onY(sc, circ(x + 0.1, z - 0.2, r * 0.42, 18), y - 0.02, '#111518');
}
/** Прорезь в планке: видна задняя стенка и тяга под ней. */
function slot(sc, x0, x1, y = 8, z = T, w = 5.2) {
  onZ(sc, band(x0, x1, y - w / 2, y + w / 2, 'square', 'square'), z + 0.01, '#7f8892', '#2f353b');
  onZ(sc, band(x0 + 0.3, x1 - 0.3, y + w / 2 - 3.2, y + w / 2 - 0.2, 'square', 'square'), z + 0.02, '#4a525a');
  onZ(sc, band(x0 + 1.2, x1 - 1.2, y - w / 2 + 0.5, y - w / 2 + 1.1, 'square', 'square'), z + 0.03, '#b9c1c8');
}
/** Окно-вырубка в планке (технологическое). */
function cut(sc, x0, x1, y0 = 5.2, y1 = 10.8, z = T) {
  onZ(sc, rrect(x0, y0, x1, y1, 0.4), z + 0.01, '#3b424a');
  onZ(sc, rrect(x0 + 0.3, y1 - 2.4, x1 - 0.3, y1 - 0.2, 0.3), z + 0.02, '#5d666f');
}
/** Метка рубки поперёк планки. */
const mark = (sc, x, z = T) => onZ(sc, [[x - 0.25, 0.3], [x + 0.25, 0.3], [x + 0.25, 15.7], [x - 0.25, 15.7]], z + 0.01, '#6f7882');
/** Выбитая надпись на лице планки (артикул, UP/DOWN). */
function stamp(sc, x, text, o = {}) {
  const y = o.y ?? 8, z = o.z ?? T, s = o.size ?? 4.4;
  const [ca, sa] = sc.rot([1, 0, 0]), q = proj(sc.rot([x, y, z]));
  const t = String(text).replace(/[&<>"]/g, '');
  const tr = 'matrix(' + [ca, -K * sa, sa, K * ca, q[0], q[1]].map(R).join(' ') + ')' + flipT();
  sc.raw('<text transform="' + tr + '" y="' + R(s * 0.36) + '" font-size="' + s + '" font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="#fff" fill-opacity=".7" dx=".2" dy=".25">' + t + '</text>'
    + '<text transform="' + tr + '" y="' + R(s * 0.36) + '" font-size="' + s + '" font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="#59626c" fill-opacity=".85">' + t + '</text>');
}
/** Наклейка на вертикальную грань: o — начало [x, y], d — направление вдоль грани, точки (u, z); w — отступ к зрителю. */
function onV(sc, o, d, pts, fill, edge, w = 0.02) {
  const n = [d[1], -d[0]];
  sc.face(pts.map(([u, z]) => [o[0] + d[0] * u + n[0] * w, o[1] + d[1] * u + n[1] * w, z]), fill, edge);
}
/** Пластина по вертикальной плоскости (гнутые петли): контур (u, z) вдоль d, толщина t — от грани o к зрителю. */
function slab(sc, o, d, pts, t, m, opt) {
  const n = [d[1], -d[0]];
  const at = (w) => pts.map(([u, z]) => [o[0] + d[0] * u + n[0] * w, o[1] + d[1] * u + n[1] * w, z]);
  solid(sc, at(0), at(t), m, opt);
}
/** Отверстие с зенковкой на вертикальной грани (лицо пластины на отступе w). */
function sinkV(sc, o, d, u, z, w, r = 2.8) {
  onV(sc, o, d, circ(u, z, r, 26), 'url(#hpSinkF)', null, w + 0.01);
  onV(sc, o, d, circ(u + 0.1, z - 0.2, r * 0.42, 18), '#111518', null, w + 0.02);
}
/** Саморез с крестовым шлицем на вертикальной грани. */
function screwV(sc, o, d, u, z, w, r = 3) {
  onV(sc, o, d, circ(u, z, r, 26), 'url(#hpDome)', '#6d767f', w + 0.01);
  const a = r * 0.62, b = r * 0.13;
  onV(sc, o, d, [[u - a, z - b], [u + a, z - b], [u + a, z + b], [u - a, z + b]], '#2a3036', null, w + 0.02);
  onV(sc, o, d, [[u - b, z - a], [u + b, z - a], [u + b, z + a], [u - b, z + a]], '#2a3036', null, w + 0.02);
}
/** Выбитая надпись на вертикальной грани — снизу вверх (как «SV.09» на петле). */
function stampV(sc, o, d, u, z, w, text, size = 3.6) {
  const n = [d[1], -d[0]];
  const P = (uu, zz) => proj(sc.rot([o[0] + d[0] * uu + n[0] * w, o[1] + d[1] * uu + n[1] * w, zz]));
  const q = P(u, z), qz = P(u, z + 1), qu = P(u + 1, z);
  let m = [qz[0] - q[0], qz[1] - q[1], qu[0] - q[0], qu[1] - q[1]];
  if (m[0] * m[3] - m[1] * m[2] < 0) m = [m[0], m[1], -m[2], -m[3]];
  const tr = 'matrix(' + [...m, q[0], q[1]].map(R).join(' ') + ')' + flipT();
  const s = String(text).replace(/[&<>"]/g, '');
  sc.raw('<text transform="' + tr + '" y="' + R(size * 0.36) + '" font-size="' + size + '" font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="#59626c" fill-opacity=".85">' + s + '</text>');
}
/** Тело по сечениям снизу вверх (скругления накладок, головки): срезы — точки 3D, поровну. */
function loft(sc, slices, m) {
  for (let i = 0; i + 1 < slices.length; i++) solid(sc, slices[i], slices[i + 1], m, { smooth: true, caps: false });
}
/** Заклёпка корпуса. */
function rivet(sc, x, y = 8, z = T, r = 2.5) {
  pz(sc, circ(x, y, r, 22), z, z + 0.7, M.steel, { smooth: true, caps: false });
  onZ(sc, circ(x, y, r, 22), z + 0.71, 'url(#hpDome)', '#6d767f');
}
const shadow = (sc, x, y, z, r) => onZ(sc, circ(x, y, r, 28), z + 0.005, 'url(#hpShadow)');
/** Шестигранник под ключ на торце. */
function hexSock(sc, x, y, z, r = 1.35) {
  onZ(sc, circ(x, y, r, 6), z + 0.02, '#1d2227');
  onZ(sc, arc(x, y, r * 0.98, Math.PI * 0.05, Math.PI * 0.62, 4).concat([[x, y]]), z + 0.03, '#59626b');
}
/**
 * Зубчатая сцепка на конце тяги («гребёнка» рубки): тёмная колодка с поперечными зубьями.
 * Ею угловые передачи, удлинители и ножницы сцепляются с отрубленной тягой привода.
 */
function comb(sc, x, dir) {
  const a = dir > 0 ? x - 2 : x - 15, b = dir > 0 ? x + 15 : x + 2;
  pz(sc, rrect(a, 3.4, b, 12.6, 0.8), -1.2, 0.5, M.black);
  const n = 6;
  for (let k = 0; k < n; k++) {
    const tx = dir > 0 ? b - 1.6 - k * 2.2 : a + 1.6 + k * 2.2;
    pz(sc, rrect(tx - 0.65, 3.8, tx + 0.65, 12.2, 0.25), 0.5, 4.3, M.ink);
  }
}

/**
 * Цапфа. roller — ролик с эксцентриком (обычная), mushroom — грибковая (противовзломная),
 * tilt — опора откидывания (крупная, с буртиком), pin — гладкий палец.
 */
function cam(sc, x, o = {}) {
  const y = o.y ?? 8, z = o.z ?? T, h = o.h ?? 10, kind = o.kind || 'roller';
  sc.cams.push({ x, kind });
  shadow(sc, x + 3.2, y + 4, z, kind === 'tilt' ? 9.5 : 7.6);
  if (kind === 'mushroom' && y === 8 && (h === 10 || h === 9) && photoAt(sc, 'cam_agb_rivet', x, 0)) {
    // снимок из Blender: головка заклёпки под планкой и сама цапфа на лице планки (или ползуна)
    photoAt(sc, h === 9 ? 'cam_agb9' : 'cam_agb', x, z);
  } else if (kind === 'mushroom') {
    // грибовидная (лист AGB): ножка и плоская широкая шляпка; за планкой — широкая головка заклёпки на тяге
    pz(sc, circ(x, y, 5.4, 26), -2.4, 0, M.steel, { smooth: true });
    onZ(sc, circ(x, y, 5.4, 26), -2.39, 'url(#hpDome)');
    pz(sc, circ(x, y, 3.4, 24), z, z + h - 2.6, M.steel, { smooth: true });
    solid(sc, XY(circ(x, y, 6.2, 30), z + h - 2.6), XY(circ(x, y, 6.2, 30), z + h - 0.6), M.steel, { smooth: true, caps: false });
    solid(sc, XY(circ(x, y, 6.2, 30), z + h - 0.6), XY(circ(x, y, 5.4, 30), z + h), M.steel, { smooth: true });
    hexSock(sc, x, y, z + h);
  } else if (kind === 'tilt') {
    pz(sc, circ(x, y, 7.6), z, z + 1.4, M.steel, { smooth: true });
    pz(sc, circ(x, y, 5.6), z + 1.4, z + h, M.steel, { smooth: true });
    pz(sc, circ(x, y, 5.7), z + h * 0.55, z + h * 0.55 + 0.5, M.dark, { smooth: true, caps: false });
    onZ(sc, circ(x, y, 2.4, 22), z + h + 0.01, '#9aa3ac', '#6b747d');
    hexSock(sc, x, y, z + h, 1.2);
  } else if (kind === 'pin') {
    pz(sc, circ(x, y, 3.2), z, z + h, M.steel, { smooth: true });
  } else {
    pz(sc, circ(x, y, 5), z, z + h - 1.5, M.steel, { smooth: true });
    pz(sc, circ(x, y, 5.06), z + (h - 1.5) * 0.45, z + (h - 1.5) * 0.45 + 0.5, M.dark, { smooth: true, caps: false });
    pz(sc, circ(x + 0.8, y + 0.4, 3.8), z + h - 1.5, z + h, M.zinc, { smooth: true });
    hexSock(sc, x + 0.8, y + 0.4, z + h);
  }
}
/**
 * Редуктор привода: металлическая кассета на планке и литой корпус под ней — с тремя «лепестками»:
 * ступица с квадратом 7 мм (дорнмасс 15 мм от лица планки) и две бобышки под винты ручки (43 мм).
 */
function gearbox(sc, c) {
  const hz = -15, bz = -13.4, bd = 21.5;
  const out = [[c - 25, 0], ...arc(c - bd, bz, 5.4, Math.PI * 0.88, Math.PI * 1.83, 8), ...arc(c, hz - 1, 10.6, Math.PI * 1.12, Math.PI * 1.88, 12),
    ...arc(c + bd, bz, 5.4, Math.PI * 1.17, Math.PI * 2.12, 8), [c + 25, 0]];
  py(sc, out, 2.6, 12.5, M.zinc);
  // бобышки под винты ручки
  for (const s of [-1, 1]) {
    py(sc, circ(c + s * bd, bz, 4.4, 24), 1.4, 2.6, M.zinc, { smooth: true });
    onY(sc, circ(c + s * bd, bz, 2.1, 18), 1.39, '#15191d');
  }
  // ступица с кольцом и квадратом
  py(sc, circ(c, hz, 8.6, 32), 0.6, 2.6, M.steel, { smooth: true });
  onY(sc, circ(c, hz, 6.8, 28), 0.59, 'url(#hpHub)');
  onY(sc, rrect(c - 3.5, hz - 3.5, c + 3.5, hz + 3.5, 0.4), 0.58, '#15191d');
  onY(sc, [[c - 3.5, hz - 3.5], [c + 3.5, hz - 3.5], [c + 2.6, hz - 2], [c - 2.6, hz - 2]], 0.57, '#5b646d');
}

/**
 * Редуктор привода AGB (лист AGB, 2.1): узкий корпус вдоль планки, гнездо под ручку — круглая чашка с кольцом,
 * квадратом 7 мм и упором; выше и ниже — две круглые бобышки под винты ручки (43 мм) и заклёпки корпуса.
 */
function gearboxAgb(sc, c) {
  if (photoAt(sc, 'gearbox_agb', c, 0)) return;
  const hz = -14, bz = -11.4, bd = 21.5;
  py(sc, rrect(c - 38, -4.6, c + 56, 0, 0.8), 2, 14, M.zinc);
  for (const x of [c + 30, c + 42]) onY(sc, [[x - 0.3, -4.4], [x + 0.3, -4.4], [x + 0.3, -0.2], [x - 0.3, -0.2]], 1.99, '#5d666f');
  for (const s of [-1, 1]) {
    const bx = c + s * bd;
    py(sc, rrect(bx - 2.2, bz, bx + 2.2, -4.2, 0.4), 3, 13, M.zinc);
    py(sc, circ(bx, bz, 4.6, 26), 1.6, 3, M.zinc, { smooth: true });
    onY(sc, circ(bx, bz, 2.4, 20), 1.59, '#15191d');
    py(sc, circ(c + s * 14.5, -5.6, 2, 16), 1.4, 2, M.steel, { smooth: true });
  }
  py(sc, circ(c, hz, 12, 40), 1.8, 3, M.zinc, { smooth: true });
  py(sc, rrect(c - 1.4, hz - 13.4, c + 1.4, hz - 9, 0.4), 1.2, 1.8, M.steel);
  py(sc, circ(c, hz, 7.6, 32), 0.6, 1.8, M.steel, { smooth: true });
  onY(sc, circ(c, hz, 6.2, 28), 0.59, 'url(#hpHub)');
  onY(sc, rrect(c - 3.5, hz - 3.5, c + 3.5, hz + 3.5, 0.4), 0.58, '#15191d');
  onY(sc, [[c - 3.5, hz - 3.5], [c + 3.5, hz - 3.5], [c + 2.6, hz - 2], [c - 2.6, hz - 2]], 0.57, '#5b646d');
}

// ---------- угловые детали ----------
/**
 * Угловая деталь: плечо A (влево от угла) и плечо B (вниз от угла), между ними — изгиб.
 * a(sc, La) рисует плечо A в своих координатах (x 0…La, угол — у x = La), b(sc, Lb) — плечо B (угол — у x = 0).
 */
function corner(La, Lb, a, b, o = {}) {
  const sc = scene();
  const sa = scene(); a(sa, La);
  const sb = scene(); b(sb, Lb);
  const t = o.t ?? T, outer = t + K * W;
  const ring = (r0, r1) => { const p = arc(0, 0, r1, -Math.PI / 2, 0, 12); return r0 > 0 ? p.concat(arc(0, 0, r0, 0, -Math.PI / 2, 8)) : p.concat([[0, 0]]); };
  const pth = (p) => 'M' + p.map(([x, y]) => R(x) + ' ' + R(y)).join('L') + 'Z';
  // цапфы — расстоянием от угла по плечу
  sc.cams = [...sa.cams.map((c) => ({ leg: 'a', d: La - c.x, kind: c.kind })), ...sb.cams.map((c) => ({ leg: 'b', d: c.x, kind: c.kind }))];
  sc.put(sb, 'rotate(90)', (x, y) => [-y, x]);
  sc.put(sa, 'translate(' + -La + ' 0)', (x, y) => [x - La, y]);
  const front = shade(o.m || M.steel, [0, -1, 0]);
  sc.raw('<path d="' + pth(ring(0, t)) + '" fill="' + front + '" stroke="' + front + '" stroke-width=".3"/>');
  sc.raw('<path d="' + pth(ring(t, outer)) + '" fill="' + TOP + '" stroke="' + darker(TOP, 0.78) + '" stroke-width=".26"/>');
  sc.raw('<path d="' + pth(ring(t, outer)) + '" fill="url(#hpBend)"/>');
  sc.grow(0, -outer); sc.grow(outer, 0);
  return sc;
}

// ---------- детали на створке (вдоль стороны) ----------
/** Отверстия по планке: у концов и через ~110 мм, не попадая в цапфы и запретные места. */
function spread(L, cams = [], ban = [], given) {
  if (given) return given;
  const out = [7, L - 7];
  const n = Math.max(0, Math.floor((L - 30) / 110));
  for (let i = 1; i <= n; i++) out.push((L * i) / (n + 1));
  const busy = [...cams.flatMap((x) => [x - 18, x, x + 12]), ...ban];
  return out.filter((x) => busy.every((b) => Math.abs(b - x) > 9));
}
/** 1. Поворотно-откидной запор (привод): планка, кассета редуктора, литой корпус под ручку, цапфы. */
function drive(o = {}) {
  const L = o.L ?? 330, c = o.c ?? L / 2, sc = scene();
  const cams = o.cams ?? [44, L - 44];
  (o.look === 'agb' ? gearboxAgb : gearbox)(sc, c);
  plate(sc, 0, L);
  // кассета редуктора — две половины на лице планки
  pz(sc, rrect(c - 21, 0.5, c + 21, 15.5, 0.6), T, T + 0.5, M.steel, { sheen: true });
  onZ(sc, [[c - 0.3, 0.8], [c + 0.3, 0.8], [c + 0.3, 15.2], [c - 0.3, 15.2]], T + 0.51, '#78818b');
  const up = L * 0.17, dn = L * 0.83;
  mark(sc, up); mark(sc, dn);
  stamp(sc, up - 9, 'UP ▽', { size: 3.6 }); stamp(sc, dn + 10, '△ DOWN', { size: 3.6 });
  if (o.sku !== '') stamp(sc, c - 46, o.sku || 'XPO', { size: 4 });
  for (const x of cams) slot(sc, x - 15, x + 9);
  for (const x of spread(L, cams, [c - 30, c - 46, c, c + 30, up, dn, up - 9, dn + 10], o.holes)) sink(sc, x);
  sink(sc, c - 33); sink(sc, c + 33);
  for (const x of cams) cam(sc, x, { kind: o.kind });
  return sc;
}
/**
 * Удлинитель / средний запор (как UF.400-1U): планка, сцепка-гребёнка у угла, ползун с цапфой (регулировка прижима ±0,8 мм),
 * метки «смазка раз в год», артикул, стрелка и зона рубки точками.
 */
function extension(o = {}) {
  const L = o.L ?? 200, sc = scene();
  const cams = o.cams ?? [L * 0.62];
  const c0 = cams[0] ?? L / 2;
  // сцепки: o.combs — 'a' у начала, 'b' у конца, 'ab' — обе (удлинитель AGB в цепочке); по умолчанию — у начала (и у конца при o.both)
  const cm = o.combs || (o.both ? 'ab' : 'a');
  // вид удлинителя AGB (лист, 5.1–5.3): end — конечный, cut — с рубкой (длинная зубчатая тяга под планкой),
  // joint — с соединением (на конце — выгнутая вниз соединительная тяга с колодкой)
  const ty = o.type || '';
  const jEnd = ty === 'joint' ? (cm === 'b' ? 'a' : 'b') : '';
  if (cm.includes('a') && jEnd !== 'a') comb(sc, 0, -1);
  if (cm.includes('b') && jEnd !== 'b') comb(sc, L, 1);
  if (ty === 'cut' || ty === 'joint') {
    const r0 = cm.includes('a') ? 2 : L * 0.3, r1 = cm.includes('a') ? L * 0.7 : L - 2;
    pz(sc, rrect(r0, 3.2, r1, 12.8, 0.6), -2.4, 0, M.ink);
    if (ty === 'cut') for (let x = r0 + 2; x < r1 - 1; x += 2.4) onY(sc, [[x - 0.35, -2.3], [x + 0.35, -2.3], [x + 0.35, -0.1], [x - 0.35, -0.1]], 3.19, '#5a6168');
  }
  if (jEnd) {
    const e = jEnd === 'b' ? L : 0, d = jEnd === 'b' ? 1 : -1, P = (u) => e + d * u;
    const prof = [[P(-24), 0], [P(-14), 0], [P(-10), -4], [P(8), -4], [P(8), -6], [P(-11), -6], [P(-15), -2], [P(-24), -2]];
    py(sc, d > 0 ? prof : prof.slice().reverse(), 3.4, 12.6, M.steel);
    pz(sc, rrect(Math.min(P(-6), P(6)), 2.6, Math.max(P(-6), P(6)), 13.4, 0.8), -10.5, -6, M.ink);
    onY(sc, rrect(P(0) - 1.6, -9.4, P(0) + 1.6, -7, 0.3), 2.59, '#9aa3ac');
  }
  plate(sc, 0, L);
  // метка «М» у сцепки и технологическое окно
  onZ(sc, rrect(5, 4.6, 10.4, 11.4, 0.5), T + 0.01, '#4a525a', '#2f353b');
  cut(sc, 15, 21);
  const sx = Math.max(34, L * 0.26);
  stamp(sc, sx, o.sku || 'UF.400-1U', { size: 3.4 });
  if (c0 - 30 > sx + 24) stamp(sc, c0 - 30, '1x/YEAR OIL', { size: 2.3 });
  // ползун под цапфой: эксцентрик подвигает створку к раме
  for (const x of cams) {
    pz(sc, rrect(x - 15, 1.4, x + 13, 14.6, 1.2), T, T + 0.8, M.zinc);
    onZ(sc, band(x + 4, x + 11, 6.5, 9.5, 'round', 'round'), T + 0.81, '#2b3137', '#1f2429');
    onZ(sc, rrect(x - 13, 7.6, x - 7, 8.4, 0.2), T + 0.82, '#6f7882');
  }
  const ax = c0 + 22;
  if (ax < L - 14) stamp(sc, ax, '▷', { size: 3.4 });
  if (ax + 8 < L - 14) mark(sc, ax + 8);
  // зона рубки — точки по планке
  const dots = [];
  for (let x = ax + 20; x < L - (cm.includes('b') ? 20 : 10); x += 20) dots.push(x);
  for (const x of dots) onZ(sc, circ(x, 8, 0.6, 10), T + 0.02, '#59626b');
  for (const x of spread(L, cams, [15, 21, sx, c0 - 30, ax, ax + 8, ...dots], o.holes)) sink(sc, x);
  for (const x of cams) cam(sc, x, { kind: o.kind, z: T + 0.8 });
  return sc;
}
/** 2. Угловая передача: изогнутая планка, длинная прорезь, цапфа на плече, гребёнки на концах. */
function cornerDrive(o = {}) {
  const La = o.La ?? 108, Lb = o.Lb ?? 108;
  return corner(La, Lb, (sc, L) => {
    comb(sc, 0, -1);
    plate(sc, 0, L, { er: 'flat' });
    slot(sc, 22, L - 34, 8, T, 4);
    cut(sc, 12, 17); stamp(sc, L - 16, o.sku || 'XU', { size: 3.8 });
    sink(sc, L - 27);
    for (const d of o.ca || []) cam(sc, L - d, { kind: o.kind });
  }, (sc, L) => {
    const cb = o.cb ?? [55];
    comb(sc, L, 1);
    plate(sc, 0, L, { el: 'flat' });
    sink(sc, 14);
    if (cb.every((d) => Math.abs(d - 34) > 16)) sink(sc, 34);
    for (const d of cb) slot(sc, d - 13, d + 15);
    cut(sc, L - 22, L - 16);
    for (const d of cb) cam(sc, d, { kind: o.kind });
  });
}
/** 3. Угловая передача поворотно-откидная (низ со стороны ручки): у угла — опорная цапфа откидывания. */
function cornerTilt(o = {}) {
  const La = o.La ?? 108, Lb = o.Lb ?? 130;
  return corner(La, Lb, (sc, L) => {
    comb(sc, 0, -1);
    plate(sc, 0, L, { er: 'flat' });
    pz(sc, rrect(L - 44, 1.2, L - 8, 14.8, 1.2), T, T + 1.6, M.zinc);
    // окно — не под цапфой нижнего плеча (опорная цапфа шпингалета в 59 мм от угла)
    if (L > 60) { sink(sc, 10); if ((o.ca || []).every((d) => Math.abs(L - d - 21) > 12)) cut(sc, 18, 24); }
    if (L > 78) sink(sc, 34);
    // опорная цапфа откидывания — на рисунке детали; на схеме по расчёту цапфы только свои (o.ca / o.cb)
    if (!o.ca && !o.cb) cam(sc, L - 26, { kind: 'tilt', h: 10, z: T + 1.6 });
    // o.kinds — вид каждой цапфы плеча (угловая откидная AGB: откидывания и запорная грибовидная)
    (o.ca || []).forEach((d, i) => { if (d > 50) cam(sc, L - d, { kind: o.kinds?.[i] || o.kind }); });
  }, (sc, L) => {
    const cb = o.cb ?? [54];
    comb(sc, L, 1);
    plate(sc, 0, L, { el: 'flat' });
    sink(sc, 16);
    for (const d of cb) slot(sc, d - 14, d + 14);
    if (L > 90) sink(sc, L - 26);
    if (L > 110) stamp(sc, Math.min(84, L - 40), o.sku || 'XU', { size: 3.8 });
    for (const d of cb) cam(sc, d, { kind: o.kind });
  });
}
/** 4. Ножницы на створке: планка с направляющей, рычаги (створка приоткрыта), гребёнка к угловой передаче. */
function scissors(o = {}) {
  const L = o.L ?? 380, sc = scene();
  // петли — справа (x = L); проушина основного рычага ушла назад, к раме — рычаг идёт от ползуна вверх-вправо
  const bx = L * 0.4, by = 8, open = o.open ?? 0.14, ax = L + 4, ay = by + (ax - bx) * open;
  comb(sc, 0, -1);
  plate(sc, 0, L, { er: 'flat' });
  pz(sc, rrect(L * 0.12, 3.4, L * 0.78, 12.6, 0.8), T, T + 1.2, M.steel, { sheen: true });
  onZ(sc, rrect(L * 0.12 + 3, 6.8, L * 0.78 - 3, 9.2, 0.6), T + 1.21, '#3a4148');
  stamp(sc, L * 0.9, o.sku || 'NO', { size: 3.8 });
  sink(sc, 8); sink(sc, L - 8); sink(sc, L * 0.84);
  const t = T + 1.2, cx = L * 0.64, cy = 8;
  pz(sc, rrect(bx - 10, 2.4, bx + 10, 13.6, 1.6), t, t + 3, M.black);
  pz(sc, circ(cx, cy, 6.2, 28), T, t + 3, M.zinc, { smooth: true });
  // управляющий рычаг — от опоры к середине основного; основной — от ползуна к проушине
  const k = 0.55, dx = bx + (ax - bx) * k, dy = by + (ay - by) * k;
  pz(sc, link(cx, cy, dx, dy, 9.5), t + 3, t + 5.4, M.steel, { sheen: true });
  rivet(sc, cx, cy, t + 5.4, 2.8);
  const u = t + 5.4;
  pz(sc, link(bx, by, ax, ay, 12.5), u, u + 3, M.steel, { sheen: true });
  pz(sc, circ(ax, ay, 8.6, 32), u, u + 3, M.steel, { smooth: true });
  onZ(sc, circ(ax, ay, 4.6, 24), u + 3.01, 'url(#hpSink)');
  onZ(sc, circ(ax, ay + 0.4, 2.8, 20), u + 3.02, '#111518');
  rivet(sc, dx, dy, u + 3, 2.8); rivet(sc, bx, by, u + 3, 3);
  // цапфа ножниц — по каталогу (B от петли); под рычагами её не видно — рисуется последней, поверх них
  for (const x of o.cams ?? [26]) cam(sc, x, { kind: o.kind, h: 9, z: x > L * 0.12 - 8 ? u + 3 : T });
  return sc;
}
/**
 * 5. Привод ножниц (угол у петель): по верху — сцепка с ножницами, цапфы — на стороне петель.
 * Цапфы — только из расчёта (o.ca / o.cb): втулку верхней петли створки (SV) рисует своя деталь, на углу цапфы нет.
 */
function cornerStay(o = {}) {
  const La = o.La ?? 62, Lb = o.Lb ?? 190;
  return corner(La, Lb, (sc, L) => {
    comb(sc, 0, -1);
    plate(sc, 0, L, { er: 'flat' });
    sink(sc, Math.max(22, L - 22)); cut(sc, 13, 18);
    for (const d of o.ca || []) cam(sc, L - d, { kind: o.kind });
  }, (sc, L) => {
    const cb = o.cb ?? [62, L - 26];
    comb(sc, L, 1);
    plate(sc, 0, L, { el: 'flat' });
    sink(sc, 18); cut(sc, 34, 40);
    if (cb.every((d) => Math.abs(d - (L - 60)) > 20)) sink(sc, L - 60);
    const sx = cb.length > 1 ? (cb[0] + cb[1]) / 2 : L * 0.5;
    stamp(sc, sx, o.sku || 'XPNB', { size: 3.8 });
    for (const d of cb) slot(sc, d - 14, d + 14);
    for (const d of cb) cam(sc, d, { kind: o.kind });
  });
}
/** 11 — средний запор, 38 — средний прижим скрытый (створка + ответная на раме). */
function midPress(o = {}) {
  if (o.part === 'frame') return keeper();
  const sc = scene({ yaw: o.part ? 0 : YAW });
  plate(sc, 0, 96);
  sink(sc, 8); sink(sc, 88);
  pz(sc, rrect(26, 1.5, 70, 14.5, 1.4), T, T + 2.4, M.zinc);
  onZ(sc, circ(36, 8, 2.4, 20), T + 2.41, 'url(#hpSink)');
  cam(sc, 56, { kind: 'roller', h: 8, z: T + 2.4 });
  if (o.part) return sc;
  const k = keeper();
  sc.put(k, 'translate(118 0)', (x, y) => [x + 118, y]);
  return sc;
}
/** 14. Приподниматель-блокиратор с зацепом на раме. */
function misop(o = {}) {
  const sc = scene({ yaw: o.part ? 0 : YAW });
  plate(sc, 0, 96);
  sink(sc, 8); sink(sc, 88);
  pz(sc, rrect(20, 1, 76, 15, 1.4), T, T + 3.2, M.black);
  onZ(sc, rrect(26, 4, 44, 12, 1), T + 3.21, '#2a2f35');
  pz(sc, rrect(50, 3, 70, 13, 4.6), T + 3.2, T + 7.4, M.steel, { sheen: true });
  py(sc, [[48, T + 3.2], [55, T + 3.2], [55, T + 6], [51, T + 6]], 4, 12, M.dark);
  // зацеп приподнимателя на раме — литая колодка с горкой
  const f = scene({ yaw: YAW });
  pz(f, rrect(0, 0, 40, 15, 1.4), 0, 3, M.zinc);
  sink(f, 9, 7.5, 3, 2.8);
  py(f, [[16, 3], [38, 3], [38, 10], [32, 10]], 5, 15, M.zinc);
  if (o.part === 'frame') return f;
  if (o.part) return sc;
  sc.put(f, 'translate(114 0)', (x, y) => [x + 114, y]);
  return sc;
}
/** 16. Дополнительные ножницы: планка и рычаг с кронштейном рамы. */
function stayExtra(o = {}) {
  const L = o.L ?? 260, sc = scene();
  comb(sc, 0, -1);
  plate(sc, 0, L);
  pz(sc, rrect(30, 3.4, L - 24, 12.6, 0.8), T, T + 1.2, M.steel, { sheen: true });
  onZ(sc, rrect(34, 6.8, L - 28, 9.2, 0.6), T + 1.21, '#3a4148');
  sink(sc, 9); sink(sc, L - 9);
  const t = T + 1.2, ax = 44, ay = 8, bx = L - 30, by = 8 + (bx - ax) * 0.12;
  pz(sc, rrect(ax - 10, 2.4, ax + 10, 13.6, 1.6), t, t + 3, M.black);
  pz(sc, link(ax, ay, bx, by, 11), t + 3, t + 5.6, M.steel, { sheen: true });
  rivet(sc, ax, ay, t + 5.6, 3);
  pz(sc, circ(bx, by, 7, 30), t + 3, t + 5.6, M.steel, { smooth: true });
  onZ(sc, circ(bx, by, 2.6, 20), t + 5.62, '#14181c');
  return sc;
}
/**
 * Микролифт — приподниматель-блокиратор MBU (тёмный корпус на створке: шестигранник позиционирования, окно, отверстие под саморез,
 * хвостовик с роликом) и зацеп ZM на раме: ролик накатывается на горку и приподнимает створку.
 */
function microlift(o = {}) {
  const sc = scene({ yaw: o.part ? 0 : YAW });
  const out = [...arc(9, 9, 9, Math.PI / 2, Math.PI * 1.5, 12), [50, 0], [57, 4], [70, 4], ...arc(70, 10, 6, -Math.PI / 2, Math.PI / 2, 10), [57, 16], [50, 18]];
  const body = [...arc(9, 9, 9, Math.PI / 2, Math.PI * 1.5, 12), [52, 0], [55, 2], [55, 16], [52, 18]];
  shadow(sc, 40, 12, 0, 16);
  pz(sc, out, 0, 4.6, M.dark);
  pz(sc, body, 4.6, 9, M.dark);
  onZ(sc, circ(7.5, 9, 2.8, 6), 9.01, '#14181b', '#3b434b');
  onZ(sc, circ(7.5, 9, 1.2, 12), 9.02, '#5d666f');
  onZ(sc, rrect(14, 6, 22, 12, 1), 9.01, '#101316', '#3b434b');
  stamp(sc, 29, 'MBU', { z: 9, size: 3.4 });
  onZ(sc, circ(36.5, 9, 1.6, 16), 9.01, '#101316');
  onZ(sc, circ(45, 9, 3.6, 26), 9.01, 'url(#hpSink)');
  onZ(sc, circ(45, 9.3, 1.5, 16), 9.02, '#0c0f12');
  stamp(sc, 51.5, 'R', { z: 9, y: 4, size: 2.2 }); stamp(sc, 51.5, 'L', { z: 9, y: 14, size: 2.2 });
  // ролик на хвостовике
  pz(sc, circ(70, 10, 4.4, 28), 4.6, 10.4, M.steel, { smooth: true });
  hexSock(sc, 70, 10, 10.4, 1.5);
  if (o.part === 'sash') return sc;
  // ZM — литой зацеп на раме: площадка с отверстием и горка с заходом
  const f = scene({ yaw: YAW });
  pz(f, rrect(0, 0, 46, 16, 1.6), 0, 3, M.zinc);
  py(f, [[14, 3], [46, 3], [46, 8.5], [38, 12], [24, 12], [14, 6.5]], 9, 16, M.zinc);
  onZ(f, rrect(16, 7.2, 45, 9, 0.2), 3.01, 'rgba(0,0,0,.25)');
  py(f, [[30, 3], [46, 3], [46, 7], [36, 7]], 3, 9, M.zinc);
  sink(f, 8.5, 6.5, 3, 3);
  if (o.part === 'frame') return f;
  sc.put(f, 'translate(92 0)', (x, y) => [x + 92, y]);
  return sc;
}

// ---------- ответные части на раме (вдоль стороны рамы, рабочей стороной к створке — вверх) ----------
/**
 * 13. Периметральный зацеп Z.K: литой брусок на раме. Спереди — часть с отверстием под саморез, сзади — стенка,
 * между ними желоб, по которому идёт цапфа; посередине — перемычка-горка: цапфа набегает на неё и прижимает створку.
 * Концы скошены (заход цапфы).
 */
function keeper(o = {}) {
  const sc = scene({ yaw: o.yaw ?? YAW }), L = 50, h = 10, hf = 6.4;
  const prof = (z0, z1, c) => [[0, z0], [L, z0], [L, z1 - c], [L - c * 1.3, z1], [c * 1.3, z1], [0, z1 - c]];
  pz(sc, rrect(0, 0, L, 15, 0.6), 0, 2.4, M.zinc);
  // задняя стенка с губой над желобом
  py(sc, prof(2.4, h, 2.8), 11, 15, M.zinc);
  py(sc, prof(h - 2.6, h, 2.2), 8.6, 11, M.zinc);
  onZ(sc, rrect(0.3, 6.2, L - 0.3, 11, 0), 2.41, '#596169');
  onZ(sc, rrect(0.3, 8, L - 0.3, 11, 0), 2.42, 'rgba(0,0,0,.34)');
  // горка в желобе
  py(sc, [[L / 2 - 11, 2.4], [L / 2 + 11, 2.4], [L / 2 + 5, 5.6], [L / 2 - 5, 5.6]], 6.2, 8.6, M.zinc);
  // передняя часть на саморезе
  py(sc, prof(2.4, hf, 1.8), 0, 6.2, M.zinc);
  sink(sc, L / 2, 3.1, hf, 2.4);
  return sc;
}
/**
 * 12. Зацеп откидной XZSP: плоская планка со скруглёнными концами на двух саморезах и литой зуб посередине —
 * под его губу заходит опорная цапфа, когда створку откидывают; заход — скосом.
 */
function keeperTilt(o = {}) {
  const sc = scene({ yaw: o.yaw ?? YAW }), L = 82, cx = L / 2;
  pz(sc, band(0, L, 0, 15, 'round', 'round'), 0, 2.6, M.steel, { sheen: true });
  sink(sc, 7.5, 7.5, 2.6, 3); sink(sc, L - 7.5, 7.5, 2.6, 3);
  stamp(sc, cx + 22, '13', { z: 2.6, y: 7.5, size: 3 });
  // зуб: тело сзади, губа нависает вперёд, под губой — паз для цапфы
  py(sc, [[cx - 15, 2.6], [cx + 14, 2.6], [cx + 14, 7.5], [cx + 7, 13], [cx - 15, 13]], 6, 15, M.steel);
  onY(sc, rrect(cx - 15, 2.6, cx + 3, 8.6, 0), 5.99, '#262b31');
  py(sc, [[cx - 15, 8.6], [cx + 3, 8.6], [cx - 1, 13], [cx - 15, 13]], 0.6, 6, M.steel);
  return sc;
}
/** Серебристый пластик заглушек AGB. */
const SILVER = { d: [80, 85, 92], l: [200, 204, 209], a: 0.42, s: 0.32, p: 14 };
/**
 * Ответная планка противовзломная AGB ARTech (A52300.35.76 / A52300.BA.76) — у AGB все ответные такие.
 * Литая, как на фото каталога AGB: симметричная, все кромки скруглены, углы концов срезаны. На каждом конце — два
 * «пальца» с закруглёнными кончиками, между ними сквозной паз с расширенным заходом и скруглённым концом; под пальцами
 * паз шире — Т-образный подрез держит грибовидную цапфу, у входа снизу — язычок. Пальцы плавно спускаются в ложбину
 * (перехват планки); в ложбине два отверстия с зенковкой поперёк планки (саморезы закрывает заглушка A52102.03.44).
 * Строится сечениями поперёк планки (y–z) вдоль её длины — так спуски и скругления плавные.
 */
function keeperAgb(o = {}) {
  const ph = photo('keeper_agb', o);
  if (ph) return ph;
  const sc = scene({ yaw: o.yaw ?? YAW });
  const L = 46, D = 24, c = L / 2, P = Math.PI;
  const h = 10.2, fl = 4.0, base = 1.6, zs = 5.2; // верх пальцев, верх подреза, дно подреза, дно ложбины
  const rf = 2.4, rl = 1.1, ch = 3.8; // скругления верха и губ паза, срез угла
  const sw = 3.3, xs = 7.6, hy = 5.8, rm = 1.0; // паз: полуширина и центр скруглённого конца; подрез; заход
  const x1 = c - 7.4, x2 = c - 2.8; // спуск пальцев в ложбину
  const smax = (u, k) => (u > k ? u : u > -k ? ((u + k) * (u + k)) / (4 * k) : 0);
  const yfAt = (x) => smax(ch - x, 1.2);
  const ztAt = (x) => (x < 3 ? h - 1.6 * (1 - x / 3) ** 2 : x < x1 ? h : x < x2 ? zs + ((h - zs) * (1 + Math.cos((P * (x - x1)) / (x2 - x1)))) / 2 : zs);
  const gAt = (x) => (x < rm ? sw + rm - Math.sqrt(Math.max(0, rm * rm - (rm - x) ** 2)) : x <= xs ? sw : x < xs + sw ? Math.sqrt(sw * sw - (x - xs) ** 2) : 0);
  const guAt = (x) => (x <= xs ? hy : x < xs + sw ? hy * Math.sqrt(Math.max(0, 1 - ((x - xs) / sw) ** 2)) : 0);
  // сечение (y, z) левой половины; за концом паза точки паза стянуты на верх — число точек одно
  const sec = (x) => {
    const yf = yfAt(x), yb = D - yf, zt = ztAt(x), g = gAt(x), gu = guAt(x);
    const p = [[yf, 0], ...arc(yf + rf, zt - rf, rf, P, P / 2, 3)];
    if (g > 0.001) {
      p.push(...arc(D / 2 - g - rl, zt - rl, rl, P / 2, 0, 2));
      p.push([D / 2 - g, fl], [D / 2 - gu, fl], [D / 2 - gu, base], [D / 2 + gu, base], [D / 2 + gu, fl], [D / 2 + g, fl]);
      p.push(...arc(D / 2 + g + rl, zt - rl, rl, P, P / 2, 2));
    } else for (let i = 0; i < 12; i++) p.push([D / 2, zt]);
    p.push(...arc(yb - rf, zt - rf, rf, P / 2, 0, 3), [yb, 0]);
    return p;
  };
  const X = [0, 0.45, 1.1, 2, 3, 4, 5, xs];
  for (const t of [0.35, 0.65, 0.88]) X.push(xs + sw * Math.sin((t * P) / 2));
  X.push(xs + sw - 0.04, xs + sw + 0.02, x1);
  for (let i = 1; i <= 4; i++) X.push(x1 + ((x2 - x1) * i) / 4);
  const all = [...X, c, ...X.slice().reverse().map((x) => L - x)];
  const tongue = (m) => {
    const pts = rrect(-1.1, D / 2 - hy + 0.8, 0.4, D / 2 + hy - 0.8, 0.5);
    pz(sc, m ? pts.map(([x, y]) => [L - x, y]).reverse() : pts, 0, base, M.steel, { sheen: true });
  };
  tongue(true);
  // от дальнего конца к ближнему: ближние срезы рисуются поверх
  const endCol = shade(M.steel, unit(sc.rot([-1, 0, 0])));
  for (let i = all.length - 1; i > 0; i--) {
    const xa = all[i], xb = all[i - 1];
    solid(sc, YZ(sec(xa > c ? L - xa : xa), xa), YZ(sec(xb > c ? L - xb : xb), xb), M.steel, { smooth: true, caps: i === 1, cap: endCol, axis: [1, 0, 0] });
  }
  // в глубине входа паза — темнее
  const g0 = gAt(0), z0 = ztAt(0);
  sc.face([[-0.02, D / 2 - hy, base], [-0.02, D / 2 + hy, base], [-0.02, D / 2 + hy, fl], [-0.02, D / 2 + g0, fl], [-0.02, D / 2 + g0, z0 - rl], [-0.02, D / 2 - g0, z0 - rl], [-0.02, D / 2 - g0, fl], [-0.02, D / 2 - hy, fl]], 'rgba(16,20,24,.42)');
  // ложбина: два отверстия с зенковкой, клеймо
  for (const y of [D / 2 - 5.2, D / 2 + 5.2]) {
    onZ(sc, circ(c, y, 2.6, 28), zs + 0.01, 'url(#hpSink)');
    onZ(sc, circ(c, y, 1.25, 18), zs + 0.02, '#171b1f');
  }
  stamp(sc, c, 'AGB', { y: D / 2, z: zs, size: 1.9 });
  tongue(false);
  return sc;
}
/**
 * Заглушка винтов AGB (A52102.03.44, серебристая): гнутая скоба — пластина с вогнутыми боками и загнутыми вниз
 * концами; защёлкивается на перемычку ответной планки поперёк и закрывает саморезы.
 */
function keeperCapAgb(o = {}) {
  const ph = photo('keeper_cap_agb', o);
  if (ph) return ph;
  const sc = scene({ yaw: o.yaw ?? YAW });
  const Lc = 21, W = 12.4, H = 5.2, t = 0.7, rb = 1.6, dip = 1.7, n = 14, P = Math.PI;
  // загиб и ножка — профиль x–z, по всей ширине
  const leg = [[0, 0], ...arc(rb, H - rb, rb, P, P / 2, 6), ...arc(rb, H - rb, rb - t, P / 2, P, 6), [t, 0]];
  const far = leg.map(([x, z]) => [Lc - x, z]).reverse();
  py(sc, far, 0, W, SILVER, { smooth: true });
  const top = [];
  for (let i = 0; i <= n; i++) { const x = rb + ((Lc - 2 * rb) * i) / n; top.push([x, dip * Math.sin((P * x) / Lc)]); }
  pz(sc, [...top, ...top.map(([x, y]) => [x, W - y]).reverse()], H - t, H, SILVER, { sheen: true, smooth: true });
  py(sc, leg, 0, W, SILVER, { smooth: true });
  return sc;
}
/** Вид ответной планки по артикулу: AGB — своя противовзломная и заглушка винтов; '' — обычный зацеп. */
export const keeperLook = (sku) => (/^A52102/i.test(sku || '') ? 'agb_cap' : /^A52300(?!BF)/i.test(sku || '') ? 'agb' : '');
/** 15. Балконная защёлка: литой корпус на раме с подпружиненным захватом и цапфа на створке. */
function latch() {
  const sc = scene({ yaw: YAW }), L = 90;
  pz(sc, rrect(0, 0, L, 21, 1.6), 0, 3, M.zinc);
  for (const x of [11, L - 11]) onZ(sc, band(x - 5.5, x + 5.5, 6.5, 14.5, 'round', 'round'), 3.01, '#2b3137', '#1f2429');
  pz(sc, rrect(26, 1.5, L - 26, 19.5, 1.6), 3, 9.5, M.zinc);
  // захват: две пружинные щёчки и паз между ними
  onZ(sc, rrect(40, 1.5, 50, 19.5, 0.6), 9.51, '#2b3137');
  for (const x of [37.5, 52.5]) pz(sc, circ(x, 10.5, 2.4, 20), 9.5, 11.5, M.steel, { smooth: true });
  const s = scene({ yaw: YAW });
  plate(s, 0, 46);
  sink(s, 8); sink(s, 38);
  cam(s, 23, { kind: 'roller', h: 9 });
  sc.put(s, 'translate(110 0)', (x, y) => [x + 110, y]);
  return sc;
}

// ---------- петли (вид из комнаты: ось петли — вертикально, деталь чуть повёрнута — видны бок и толщина) ----------
const HY = 0.25;
/**
 * 6. Петля рамы верхняя RV: пластина-швеллер на раме, вверху и внизу — колодки с проушинами (в них штифт держит рычаг ножниц),
 * в колодках — винты-шестигранники, посередине — две бобышки под саморезы.
 */
function hingeFrameTop() {
  const sc = scene({ yaw: HY }), H = 72;
  py(sc, rrect(-8, 0, 8, H, 1.2), 3, 6, M.steel);
  for (const x0 of [-8, 6.6]) py(sc, rrect(x0, 14, x0 + 1.4, H - 14, 0.3), 0.8, 3, M.steel);
  for (const z of [29, 43]) {
    py(sc, circ(0, z, 4.8, 28), 0.6, 3, M.steel, { smooth: true });
    sinkY(sc, 0, z, 0.6, 3.4);
  }
  const ear = [[-8, 3], ...arc(0, -9.5, 8, Math.PI, TAU, 16), [8, 3]];
  const lug = (z0, z1) => {
    pz(sc, ear, z0, z1, M.steel);
    onZ(sc, circ(0, -10, 3.3, 24), z1 + 0.01, 'url(#hpSink)');
    onZ(sc, circ(0, -9.7, 2.1, 20), z1 + 0.02, '#111518');
  };
  lug(0, 5);
  py(sc, rrect(-8, 5, 8, 14, [0, 0, 1, 1]), -6, 3, M.steel);
  hexY(sc, 0, 9.5, -6);
  py(sc, rrect(-8, H - 14, 8, H - 5, [1, 1, 0, 0]), -6, 3, M.steel);
  hexY(sc, 0, H - 9.5, -6);
  lug(H - 5, H);
  return sc;
}
function hexY(sc, x, z, y) {
  onY(sc, circ(x, z, 2.6, 24), y - 0.01, '#8d969f');
  onY(sc, circ(x, z, 1.6, 6), y - 0.02, '#1d2227');
}
/** 7. Штифт верхней петли. */
function pin(o = {}) {
  // AGB (A50790) — снимок из Blender
  const ph = o.look === 'agb' && photo('pin_agb', o);
  if (ph) return ph;
  const sc = scene();
  shadow(sc, 4, 10, 0, 6);
  solid(sc, XY(circ(0, 8, 1.6, 28), -1.6), XY(circ(0, 8, 2.5, 28), 0), M.steel, { smooth: true, caps: false });
  pz(sc, circ(0, 8, 2.5, 28), 0, 62, M.steel, { smooth: true, caps: false });
  for (const z of [3, 5, 57]) pz(sc, circ(0, 8, 2.56, 28), z, z + 0.8, M.dark, { smooth: true, caps: false });
  solid(sc, XY(circ(0, 8, 2.5, 28), 62), XY(circ(0, 8, 1.4, 28), 64), M.steel, { smooth: true });
  return sc;
}
/**
 * 8. Петля створки верхняя SV: гнутая пластина — крыло на три самореза (среднее — с зенковкой), сгиб с рёбрами жёсткости,
 * полка с клеймом «SV.09» и втулка оси с шестигранником.
 */
function hingeSashTop(op = {}) {
  const sc = scene({ yaw: HY }), H = 36, t = 2.4;
  const B = [-17, 5.2], dw = [-0.8, -0.6], Lw = 19;
  // полка от втулки до сгиба
  slab(sc, [-17, 6.4], [1, 0], rrect(0, 0, 12.6, H, 0), t, M.steel);
  if ((op.stamp ?? 'SV.09') !== '') stampV(sc, [-17, 6.4], [1, 0], 6.4, H / 2, t + 0.02, op.stamp ?? 'SV.09', 3.6);
  // крыло: от дальнего конца к сгибу, лицом к зрителю
  const o = [B[0] + dw[0] * Lw, B[1] + dw[1] * Lw], d = [-dw[0], -dw[1]];
  slab(sc, o, d, rrect(0, 0, Lw, H, [3, 0, 0, 3]), t, M.steel);
  sinkV(sc, o, d, 8, 7, t, 2.4);
  sinkV(sc, o, d, 8, H / 2, t, 3.8);
  onV(sc, o, d, circ(8, H / 2, 4.6, 28), 'rgba(255,255,255,.18)', null, t + 0.005);
  sinkV(sc, o, d, 8, H - 7, t, 2.4);
  // сгиб с рёбрами
  pz(sc, circ(B[0], B[1], 1.5, 16), 0, H, M.steel, { smooth: true });
  for (const z of [9, H - 9]) onV(sc, o, d, band(Lw - 2.6, Lw + 0.4, z - 1.3, z + 1.3, 'round', 'round'), shade(M.steel, [0.3, -0.9, 0.3]), '#7b848d', t + 0.03);
  // втулка оси
  pz(sc, circ(0, 0, 6.5, 34), 0, H, M.steel, { smooth: true });
  pz(sc, circ(0, 0, 6.56, 34), 2.2, 2.8, M.dark, { smooth: true, caps: false });
  onZ(sc, circ(0, 0, 5, 28), H + 0.01, 'url(#hpSink)');
  onZ(sc, circ(0, 0, 2.2, 6), H + 0.02, '#111518');
  return sc;
}
function stampY(sc, x, z, text) {
  sc.raw('<text transform="translate(' + R(x) + ' ' + R(-z) + ') rotate(-90)' + flipT() + '" font-size="3.6" font-family="Arial, sans-serif" font-weight="700" fill="#59626c" fill-opacity=".85" text-anchor="middle">' + text + '</text>');
}
/**
 * 9. Петля створки нижняя SN: Г-образная пластина — крыло на саморезах с двумя пальцами (входят в нижнюю петлю рамы)
 * и второе крыло со скруглённым верхом; регулировка +3/−2 мм.
 */
function hingeSashBottom() {
  const sc = scene({ yaw: HY }), H = 56;
  slab(sc, [-1.2, 6.6], [1, 0], rrect(0, 0, 11, H - 4, [0, 0, 5.5, 5.5]), 2.2, M.steel);
  onV(sc, [-1.2, 6.6], [1, 0], band(4.4, 6.6, 9, H - 14, 'round', 'round'), '#3b424a', null, 2.22);
  const o = [-1.2, 6.6], d = [0, -1];
  slab(sc, o, d, rrect(0, 0, 12, H, [0, 0, 1.6, 1.6]), 2.4, M.steel);
  screwV(sc, o, d, 6, 21, 2.4, 2.9);
  screwV(sc, o, d, 6, 35, 2.4, 2.9);
  stampV(sc, o, d, 9.6, H / 2, 2.42, 'SN', 2.6);
  for (const z of [9, H - 9]) {
    solid(sc, YZ(circ(0.6, z, 1.7, 22), -19.5), YZ(circ(0.6, z, 2.5, 22), -18.4), M.steel, { smooth: true });
    px(sc, circ(0.6, z, 2.5, 22), -18.4, -3.6, M.steel, { smooth: true, caps: false });
  }
  return sc;
}
/**
 * 10. Петля рамы нижняя RN: узкая пластина на раме (саморез, клеймо «RN», два отверстия), палец оси перед ней
 * и литой корпус внизу с винтом регулировки ±2 мм.
 */
function hingeFrameBottom() {
  const sc = scene({ yaw: HY }), H = 64;
  py(sc, rrect(-6.5, 12, 6.5, H, [0, 0, 2.4, 2.4]), 0, 2.4, M.steel);
  const o = [-6.5, 0], d = [1, 0];
  screwV(sc, o, d, 6.5, H - 6.5, 0, 3.2);
  onY(sc, circ(0, H - 16, 1.4, 16), -0.02, '#15191d');
  stampV(sc, o, d, 6.5, H - 26, 0.02, 'RN', 3.4);
  sinkY(sc, 0, 33, 0, 2.6); sinkY(sc, 0, 22, 0, 2.6);
  // корпус регулировки — вынесен вперёд, винт ±2 мм на лице
  pz(sc, rrect(-8, -14, 10, 2.4, [2.6, 2.6, 0.8, 0.8], 5), 0, 12.5, M.zinc);
  onY(sc, circ(-1.5, 6.2, 3.4, 26), -14.01, '#3a4148');
  onY(sc, circ(-1.5, 6.2, 1.7, 6), -14.02, '#0f1215');
  // кронштейн к пальцу и палец оси
  py(sc, rrect(2.4, 12.5, 6.4, 20, [0, 0, 1, 1]), -6, 0, M.zinc);
  solid(sc, XY(circ(4.4, -8, 4.4, 30), 12.5), XY(circ(4.4, -8, 3.2, 30), 14.5), M.steel, { smooth: true, caps: false });
  pz(sc, circ(4.4, -8, 3.1, 30), 14.5, H - 12, M.steel, { smooth: true });
  pz(sc, circ(4.4, -8, 3.16, 30), H - 18, H - 17.3, M.dark, { smooth: true, caps: false });
  return sc;
}
/**
 * Нижняя петля створки AGB (A509220700, лист 6.4): плоская пластина, вверху у угла — полукруглая выборка, по кромке ниже — две выемки;
 * слева два пальца Ø6 (входят в профиль створки) — верхний на трети высоты сверху, нижний у низа, рядом — отверстие под саморез.
 */
function hingeSashBottomAgb(o = {}) {
  const ph = photo('hinge_sash_bottom_agb', o);
  if (ph) return ph;
  const sc = scene({ yaw: HY }), H = 62, w = 14, t = 2.6, PI = Math.PI;
  const edge = [[0, 0], [w, 0], [w, 10.5], [w - 1.3, 12.8], [w, 15], [w, 20.5], ...arc(w + 0.6, 23.6, 2, -PI * 0.6, -PI * 1.4, 8).slice(1, -1),
    [w, 26.8], [w, H - 3.4], ...arc(w - 2.9, H + 0.4, 2.9, 0, -PI, 12).slice(1, -1), [w - 5.8, H], [0, H]];
  for (const [z, L] of [[44, 17], [7, 13]]) {
    px(sc, circ(-t / 2, z, 2.6, 22), -L, 0, M.steel, { smooth: true });
    sc.face(YZ(circ(-t / 2, z, 2.6, 22), -L - 0.01), shade(M.steel, [-1, 0, 0]), '#6f7882');
  }
  py(sc, edge, -t, 0, M.steel);
  sinkY(sc, 5.6, 7, -t, 3);
  return sc;
}
/**
 * Нижняя петля рамы AGB (A508120700, лист 6.3): длинная узкая пластина, верх скруглён; малое отверстие, отверстие с зенковкой
 * под саморез, ниже — длинный паз регулировки, он уходит в чёрную пластиковую колодку внизу с U-образным вырезом.
 */
function hingeFrameBottomAgb(o = {}) {
  const ph = photo('hinge_frame_bottom_agb', o);
  if (ph) return ph;
  const sc = scene({ yaw: HY }), H = 80, w = 13, t = 2.6, hb = 16;
  py(sc, rrect(-w / 2, hb - 2, w / 2, H, [0, 0, 3, 3]), -t, 0, M.steel);
  py(sc, rrect(-w / 2, 0, w / 2, hb, [2.2, 2.2, 0, 0]), -t - 0.4, 0.2, M.black);
  onY(sc, circ(0, H - 9.6, 1.1, 16), -t - 0.02, '#15191d');
  sinkY(sc, 0, H - 21.5, -t, 3.2);
  // паз регулировки и U-вырез колодки
  onY(sc, rrect(-2.6, hb - 4, 2.6, H - 29.5, [0, 0, 2.6, 2.6]), -t - 0.01, '#1b1f24', '#262b30');
  onY(sc, rrect(-2, 3.2, 2, hb, [2, 2, 0, 0]), -t - 0.42, '#0b0d0f');
  return sc;
}
/**
 * Накладки петель — пластик (o.hex — цвет накладок, иначе белый), D-профиль: верхняя N.RV (узкая, со скошенным скруглённым верхом)
 * и нижняя N.RN — длинная со скруглённым верхом и малая колпачок-заглушка корпуса регулировки.
 */
function covers(o = {}) {
  const sc = scene({ yaw: HY }), P = plastic(o.hex);
  const D = (w, d) => [[-w / 2, 3], ...arc(0, 3 - (d - w / 2), w / 2, Math.PI, TAU, 16), [w / 2, 3]];
  const at = (pts, z, dx = 0) => pts.map(([x, y]) => [x + dx, y, z]);
  // нижняя N.RN (справа, дальше от зрителя)
  const rn = D(11, 9.5), rx = 22;
  pz(sc, rn.map(([x, y]) => [x + rx, y]), -20, -6, P, { smooth: true });
  onY(sc, rrect(rx - 2.4, -16, rx + 2.4, -8, 0.6), 3 - 9.5 - 0.02, 'rgba(0,0,0,.18)');
  pz(sc, rn.map(([x, y]) => [x + rx, y]), 0, 56, P, { smooth: true, caps: false });
  const top1 = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI / 2, s = Math.max(0.02, Math.cos(a));
    top1.push(rn.map(([x, y]) => [x * s + rx, y, 56 + 5.5 * Math.sin(a)]));
  }
  loft(sc, top1, P);
  // верхняя N.RV (слева, ближе): верх скошен к лицу и скруглён
  const rv = D(13, 11);
  pz(sc, rv, 0, 44, P, { smooth: true, caps: false });
  const top2 = [];
  for (let i = 0; i <= 7; i++) {
    const a = (i / 7) * Math.PI / 2, s = Math.max(0.02, Math.cos(a));
    top2.push(rv.map(([x, y]) => [x * (1 - 0.1 * (1 - s)), 3 + (y - 3) * s, 44 + 9 * Math.sin(a)]));
  }
  loft(sc, top2, P);
  return sc;
}
/**
 * Ручка оконная — объёмная: розетка с фаской и поворотной крышкой, шейка, рычаг с лёгким сужением и скруглённым концом;
 * пластик цвета ручки (o.hex, иначе белый) со своим светом и бликом.
 */
function handle(o = {}) {
  const sc = scene({ yaw: -0.5 }), P = plastic(o.hex); // под углом — виден объём ручки
  const ros = rrect(-15, -40, 15, 40, 15, 10), ros2 = rrect(-13, -38, 13, 38, 13, 10);
  py(sc, ros, 0, -7, P, { smooth: true });
  solid(sc, XZ(ros, -7), XZ(ros2, -9.2), P, { smooth: true });
  // тень рычага на розетке
  onY(sc, circ(0, 0, 1, 30).map(([x, z]) => [4 + x * 9, -14 + z * 22]), -9.21, 'url(#hpShadow)');
  const hz = 14;
  py(sc, circ(0, hz, 12.6, 40), -9.2, -10.6, P, { smooth: true });
  py(sc, circ(0, hz, 10.2, 40), -10.6, -16, P, { smooth: true });
  const lev = (k) => {
    const pts = [...arc(0, hz, 10.4 - k, 0, Math.PI, 16)];
    const n = 12;
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([-(10.4 - 2.6 * u - k), hz - u * 104]); }
    pts.push(...arc(0, hz - 104, 7.8 - k, Math.PI, TAU, 12).slice(1, -1));
    for (let i = n; i >= 0; i--) { const u = i / n; pts.push([10.4 - 2.6 * u - k, hz - u * 104]); }
    return pts;
  };
  py(sc, lev(0), -16, -24, P, { smooth: true });
  solid(sc, XZ(lev(0), -24), XZ(lev(1.8), -26.2), P, { smooth: true });
  sc.face(XZ(lev(1.8), -26.21), 'url(#hpGloss)');
  if (o.model === 'key') {
    // ручка с ключом: личинка замка в крышке шейки — хромированный цилиндр с прорезью под ключ
    py(sc, circ(0, hz, 6.2, 28), -26.2, -27.4, M.steel, { smooth: true });
    sc.face(XZ(circ(0, hz, 5.2, 28), -27.41), '#c9ced4', '#8e969e', 0.3);
    sc.face(XZ(rrect(-0.8, hz - 3.4, 0.8, hz + 1.2, 0.5), -27.42), '#23272b');
    sc.face(XZ(circ(0, hz + 1.6, 1.5, 14), -27.42), '#23272b');
  } else {
    sc.face(XZ(circ(0, hz, 6.5, 28), -26.22), 'rgba(255,255,255,.35)');
  }
  // ручка с кнопкой: кнопка на рычаге под шейкой — повернуть можно, только нажав её
  if (o.model === 'button') py(sc, rrect(-3.6, hz - 36, 3.6, hz - 22, 3.6, 6), -26.2, -28, M.steel, { smooth: true });
  return sc;
}

// ---------- каталог ----------
// ---------- AGB ARTech: свои детали по листу (ножницы на створке и на раме, опора, накладки, DSS, соединительная планка) ----------
/** Артикул AGB → свой рисунок: ножницы на створке и на раме, опора, штифт, накладки, DSS, его винт и планка, соединительная планка, микровентиляция. */
export const agbLook = (sku) => {
  const s = String(sku || '').toUpperCase();
  return /^A5051\d/.test(s) ? 'stay_sash' : /^A5192\d/.test(s) ? 'stay_frame' : /^A50711/.test(s) ? 'support' : /^A50790/.test(s) ? 'pin'
    : /^A51303/.test(s) ? 'covers' : /^A50190/.test(s) ? 'dss' : /^A52300BF/.test(s) ? 'dss_keeper' : /^G01809/.test(s) ? 'screw'
      : /^A50194/.test(s) ? 'plate' : /^A51400BF/.test(s) ? 'micro' : '';
};
/**
 * 3.1 AGB — ножницы на створке (A50510): планка с направляющей. У угловой (x = 0) — гребёнка сцепки, рубится с этого конца;
 * у петель (x = L) — крюк, охватывающий угол створки, и метка установки. Ползун (o.slide, мм от угловой) — на нём палец
 * ножниц на раме (рисуются парой, над планкой); цапфа GR4–5 — 66 мм от петли, прижимает по ножницам на раме (o.cams).
 */
function stayAgb(o = {}) {
  const L = o.L ?? 380, sc = scene();
  const sl = Math.max(20, Math.min(L - 30, o.slide ?? L * 0.45));
  const g0 = Math.max(10, Math.min(sl - 26, L * 0.16)), g1 = L - 24, t = T + 1.2;
  comb(sc, 0, -1);
  // крюк у петель: охватывает угол створки
  py(sc, [[L, T], [L + 3, T], [L + 3, -10], [L - 7, -10], [L - 7, -7], [L, -7]], 1, 15, M.steel);
  plate(sc, 0, L, { er: 'flat' });
  pz(sc, rrect(g0, 3.4, g1, 12.6, 0.8), T, t, M.steel, { sheen: true });
  onZ(sc, rrect(g0 + 3, 6.8, g1 - 3, 9.2, 0.6), t + 0.01, '#3a4148');
  // зона рубки у угловой — точки, метка установки у петли
  for (let x = 12; x < g0 - 4; x += 12) onZ(sc, circ(x, 8, 0.6, 10), T + 0.02, '#59626b');
  onZ(sc, [[L - 12.6, 0.4], [L - 12, 0.4], [L - 12, 15.6], [L - 12.6, 15.6]], T + 0.01, '#6f7882');
  sink(sc, 6); sink(sc, L - 6);
  if (g0 > 40) stamp(sc, g0 / 2 + 4, o.sku || 'A50510', { size: 3.2 });
  else if (sl - g0 > 50) stamp(sc, (g0 + sl) / 2, o.sku || 'A50510', { size: 3.2, z: t });
  // ползун под палец рычага на раме
  pz(sc, rrect(sl - 11, 2.4, sl + 11, 13.6, 1.6), t, t + 2.6, M.black);
  onZ(sc, circ(sl, 8, 3.2, 22), t + 2.61, 'url(#hpSink)');
  for (const x of o.cams || []) cam(sc, x, { kind: o.kind, h: 9, z: x > g0 && x < g1 ? t : T });
  return sc;
}
/**
 * 3.2 AGB — ножницы на раме (A5192x), как на листе AGB: плоский рычаг; палец (x = 0) — в ползуне ножниц створки, у центра рычаг
 * лежит прямо на них (o.lift — над ползуном). Схема приоткрывает рычаг на o.ang градусов вокруг пальца: к углу он выше ножниц
 * створки, и между ними — соединительная пластина, как у Futurus (o.link — её нижний шарнир на ножницах створки, x от пальца).
 * На конце у петель (x = A) рычаг загнут вниз — в петлю: литой блок с втулкой оси (в неё сверху входит штифт A50790 из опоры
 * на раме) и пластина на саморезах.
 */
function stayFrameAgb(o = {}) {
  const A = o.A ?? 220, Z = o.lift ?? 6, sc = scene();
  const t = 3, r = 4, top = Z + t, low = Z - 39; // толщина рычага, радиус загиба, низ петли
  pz(sc, circ(0, 8, 2.6, 22), T + 1.2, Z, M.steel, { smooth: true, caps: false });
  pz(sc, band(-18, A - r, 1.5, 14.5, 'round', 'flat'), Z, top, M.steel, { sheen: true });
  rivet(sc, 0, 8, top, 3.2);
  onZ(sc, rrect(14, 6.8, Math.max(16, A - 26), 9.2, 0.6), top + 0.01, '#5d666f');
  if (A > 120) stamp(sc, A * 0.5, o.sku || 'A5192', { size: 3.2, z: top });
  // соединительная пластина: от шарнира на ножницах створки (их верх — T + 1.2; рычаг повёрнут, поэтому под ним верх ножниц
  // створки к углу уходит вниз на тангенс угла) наискось вверх к рычагу, в сторону петли; лежит перед рычагом и ножницами
  const tg = Math.tan(((o.ang || 0) * Math.PI) / 180), xl = o.link, zl = T + 1.2 - (xl || 0) * tg + 2.2;
  if (xl > 20 && xl < A - 40 && Z + 1.5 - zl > 4) {
    const xu = xl + 26, zu = Z + 1.5;
    py(sc, link(xl, zl, xu, zu, 8), -0.4, 1.2, M.steel);
    for (const [x, z] of [[xl, zl], [xu, zu]]) onY(sc, circ(x, z, 2.1, 18), -0.42, 'url(#hpDome)', '#6d767f');
  }
  // загиб вниз: четверть кольца и полка петли (сечение в x–z, ширина — по y)
  py(sc, [...arc(A - r, top - r, r, Math.PI / 2, 0, 8), [A, low + 6], [A - t, low + 6], ...arc(A - r, top - r, r - t, 0, Math.PI / 2, 8)], 1.5, 14.5, M.steel);
  // литой блок петли с втулкой оси — за полкой, ниже рычага
  const bx0 = A, bx1 = A + 16, bz0 = low, bz1 = Z;
  pz(sc, rrect(bx0, 0.5, bx1, 15.5, 2), bz0, bz1, M.zinc);
  pz(sc, circ(bx1 - 1, 8, 6.6, 30), bz0 - 2, bz1 + 2, M.steel, { smooth: true });
  pz(sc, circ(bx1 - 1, 8, 6.66, 30), bz0 + 4, bz0 + 4.6, M.dark, { smooth: true, caps: false });
  onZ(sc, circ(bx1 - 1, 8, 5, 24), bz1 + 2.01, 'url(#hpSink)');
  onZ(sc, circ(bx1 - 1, 8, 1.9, 18), bz1 + 2.02, '#111518');
  for (const z of [low + 9, (low + Z) / 2 - 2]) onY(sc, circ(A + 4.5, z, 1.5, 16), 0.49, '#2a2f35');
  return sc;
}
/** 6.2 AGB — опора ножниц (A50711, верхняя петля на раме): пластина на раму с отверстиями и проушина под штифт сверху. */
function supportAgb(o = {}) {
  const ph = photo('support_agb', o);
  if (ph) return ph;
  const sc = scene({ yaw: HY }), H = 86;
  py(sc, rrect(-7.5, 0, 7.5, H - 8, 1.4), 2, 6, M.zinc);
  for (const z of [22.5, 36, 50, 63.5]) sinkY(sc, 0, z, 2, 2.5);
  const ear = [[-7.5, 2], ...arc(0, -7.5, 7.5, Math.PI, TAU, 16), [7.5, 2]];
  pz(sc, ear, 0, 6, M.zinc);
  pz(sc, ear, H - 8, H, M.zinc);
  onZ(sc, circ(0, -7.8, 3.2, 24), H + 0.01, 'url(#hpSink)');
  onZ(sc, circ(0, -7.6, 1.8, 18), H + 0.02, '#111518');
  return sc;
}
/**
 * 6.5 AGB — комплект накладок петель (A51303), пластик цвета накладок (o.hex), как на листе AGB: лицо плоское, кромки мягкие.
 * o.part = 'top' — накладка верхней петли створки (короткая, верх скруглён, по лицу окно) и длинная накладка опоры ножниц
 * на раме; 'bottom' — накладка петли створки (верх скруглён к кромке), накладка петли рамы (окно, внизу вилка) и колодка с U-пазом.
 */
function coversAgb(o = {}) {
  const ph = photo(o.part === 'top' ? 'covers_agb_top' : 'covers_agb_bottom', o, o.hex);
  if (ph) return ph;
  const sc = scene({ yaw: HY }), P = plastic(o.hex);
  // рамка картинки — та же, что у снимка: x — поперёк, z — вверх, лицо — к зрителю (y = -d)
  const piece = (pts, d, win) => {
    py(sc, pts, -d, 0, P, { smooth: true });
    if (win) py(sc, win, -d - 0.01, -d + 0.8, { ...P, a: P.a * 0.85 }, { smooth: true });
  };
  if (o.part === 'top') {
    piece(rrect(-8, 0, 8, 30, [1.2, 1.2, 6, 6]), 9, rrect(-5.6, 3, 5.6, 26, [1.2, 1.2, 4, 4]));
    piece(rrect(23.5, -4, 36.5, 82, 3.2), 7.5, rrect(25.7, 2, 34.3, 76, 2.2));
  } else {
    piece(rrect(-7, 0, 7, 62, [0.8, 0.8, 8, 1.6]), 8);
    piece(rrect(21.5, 0, 34.5, 55, [0.8, 0.8, 3.2, 3.2]), 7, rrect(23.7, 7, 32.3, 51, [0, 0, 2.2, 2.2]));
    piece(rrect(21, -18, 35, -4, [1.6, 1.6, 0.8, 0.8]), 7, rrect(23, -16.2, 33, -5.8, 0.6));
  }
  return sc;
}
/** 7.1 AGB — блокиратор ошибочного действия DSS (A50190): пластиковый корпус в паз створки, подпружиненный стальной язычок, место винта 7.2. */
function dssAgb(o = {}) {
  // как на листе AGB (7.1): вдоль планки, сбоку — вверху толстая колодка (в неё поперёк входит винт 7.2), ниже — тонкий хвост
  const ph = photo('dss_agb', o);
  if (ph) return ph;
  const sc = scene();
  pz(sc, rrect(0, 2, 36, 14, 1.6), 0, 4.6, M.dark);
  pz(sc, rrect(34, 1, 60, 15, 2.2), 0, 7.2, M.dark);
  onY(sc, circ(52, 5.4, 1.4, 14), 0.99, '#0c0f12');
  onY(sc, [[34.2, 0.4], [35, 0.4], [35, 4.4], [34.2, 4.4]], 0.98, '#20252a');
  return sc;
}
/** 7.2 AGB — винт блокиратора (G01809): потай с крестом, резьба. */
function screwAgb(o = {}) {
  const ph = photo('screw_agb', o);
  if (ph) return ph;
  const sc = scene({ yaw: 0.2 });
  solid(sc, XY(circ(0, 0, 0.3, 20), -3), XY(circ(0, 0, 1.8, 20), 0), M.steel, { smooth: true, caps: false });
  pz(sc, circ(0, 0, 1.8, 20), 0, 22, M.steel, { smooth: true, caps: false });
  for (let z = 1.5; z < 20; z += 2.6) pz(sc, circ(0, 0, 2.2, 20), z, z + 0.8, M.zinc, { smooth: true, caps: false });
  solid(sc, XY(circ(0, 0, 1.8, 24), 22), XY(circ(0, 0, 4, 24), 25), M.steel, { smooth: true });
  onZ(sc, [[-2.6, -0.4], [2.6, -0.4], [2.6, 0.4], [-2.6, 0.4]], 25.01, '#2a3036');
  onZ(sc, [[-0.4, -2.6], [0.4, -2.6], [0.4, 2.6], [-0.4, 2.6]], 25.02, '#2a3036');
  return sc;
}
/** 7.3 AGB — ответная планка DSS на раме (A52300.BF.03, 28×46×8): литая, с горкой, на которую набегает язычок блокиратора. */
function dssKeeperAgb(o = {}) {
  // лицом, как на листе AGB (7.3): длинное крыло на раме и поперёк него колодка с квадратным окном и двумя саморезами
  const ph = photo('dss_keeper_agb', o);
  if (ph) return ph;
  const sc = scene();
  py(sc, rrect(0, 0, 46, 15, 4), 2.6, 5, M.zinc, { smooth: true });
  py(sc, rrect(15, -9, 31, 10, 2), 0, 2.6, M.zinc);
  for (const x of [13, 33]) py(sc, circ(x, -6, 1.8, 14), 0.6, 2.6, M.zinc, { smooth: true });
  for (const z of [-5, 6]) { onY(sc, circ(23, z, 2.8, 22), -0.01, 'url(#hpSinkF)'); onY(sc, circ(23, z, 1.2, 14), -0.02, '#111518'); }
  onY(sc, rrect(20.6, -1.6, 25.4, 2.6, 0.4), -0.02, '#1b2025');
  return sc;
}
/** 7.4 AGB — соединительная планка (A50194, накладка на рубку): закрывает стык лицевых планок, конец с загибом. */
function jointPlateAgb(o = {}) {
  const ph = photo('joint_plate_agb', o);
  if (ph) return ph;
  const sc = scene();
  py(sc, [[31, T + 0.6], [34, T + 0.6], [34, -4], [31, -4]], 2, 14, M.steel);
  pz(sc, band(0, 34, 0.8, 15.2, 'square', 'square'), T + 0.6, T + 1.8, M.steel, { sheen: true });
  sink(sc, 8, 8, T + 1.8, 2.2); sink(sc, 22, 8, T + 1.8, 2.2);
  return sc;
}
/** 7.5 AGB — микровентиляция (A51400.BF.24, ответная на раме 17×36×8): литая колодка с горкой под цапфу угловой. */
function microAgb(o = {}) {
  const ph = photo('micro_agb', o);
  if (ph) return ph;
  const sc = scene({ yaw: o.yaw ?? YAW });
  pz(sc, rrect(0, 0, 36, 15, 1.6), 0, 2.4, M.zinc);
  sink(sc, 6, 6, 2.4, 2.2);
  py(sc, [[10, 2.4], [32, 2.4], [32, 6.8], [24, 8.4], [13, 6.2]], 8, 15, M.zinc);
  onZ(sc, rrect(12, 8.4, 31, 9.4, 0.2), 2.41, 'rgba(0,0,0,.22)');
  return sc;
}

/**
 * Детали по номерам схемы. mount — где крепится; slot — узел из «Состава фурнитуры»;
 * view: edge — рисуется вдоль стороны (на схеме поворачивается по стороне), up — вид из комнаты (петли, ручка).
 */
export const PARTS = [
  { key: 'drive', no: 1, sku: 'XPO', name: 'Поворотно-откидной привод', about: 'Привод с редуктором под ручку: ручка двигает тягу, цапфы прижимают створку.', mount: 'sash', slot: 'drive', view: 'edge', build: drive },
  { key: 'corner', no: 2, sku: 'XU', name: 'Угловая передача', about: 'Угловая передача: ведёт движение тяги за угол, цапфа на плече.', mount: 'sash', slot: 'corner', view: 'corner', build: cornerDrive },
  { key: 'corner_tilt', no: 3, sku: 'XUSP', name: 'Шпингалет откидной (нижний угол)', about: 'Нижний угол со стороны ручки: опорная цапфа держит створку при откидывании.', mount: 'sash', slot: 'bolt', view: 'corner', build: cornerTilt },
  { key: 'scissors', no: 4, sku: 'XNO', name: 'Ножницы поворотно-откидные', about: 'Верхний механизм: держит створку при откидывании, ограничивает угол.', mount: 'sash', slot: 'scissors', view: 'edge', build: scissors },
  { key: 'corner_stay', no: 5, sku: 'XPNB', name: 'Привод ножниц', about: 'Привод ножниц у петель: сцепка с ножницами по верху, цапфы на стороне петель.', mount: 'sash', slot: 'scissors_drive', view: 'corner', build: cornerStay },
  { key: 'hinge_frame_top', no: 6, sku: 'RV', name: 'Петля рамы верхняя (ножницы на раме)', about: 'Пластина-швеллер: две проушины под штифт держат рычаг ножниц, две бобышки под саморезы.', mount: 'frame', slot: 'hinge_top', view: 'up', build: hingeFrameTop },
  { key: 'pin', no: 7, sku: 'ST', name: 'Штифт петли рамы верхней', about: 'Ось верхней петли: соединяет ножницы с петлёй рамы.', mount: 'frame', slot: 'hinge_top', view: 'up', build: pin },
  { key: 'hinge_sash_top', no: 8, sku: 'SV', name: 'Петля створки верхняя', about: 'Гнутая пластина на три самореза и втулка оси — соединяется с ножницами.', mount: 'sash', slot: 'hinge_top', view: 'up', build: hingeSashTop },
  { key: 'hinge_sash_bottom', no: 9, sku: 'SN', name: 'Петля створки нижняя', about: 'Г-образная пластина с двумя пальцами — садится на нижнюю петлю рамы; регулировка +3/−2 мм.', mount: 'sash', slot: 'hinge_bottom', view: 'up', build: hingeSashBottom },
  { key: 'hinge_sash_bottom_agb', no: 0, sku: 'A50922', name: 'Петля створки нижняя AGB', about: 'Плоская пластина с выборкой у верхнего угла и двумя пальцами Ø6 — они входят в профиль створки.', mount: 'sash', slot: 'hinge_bottom', view: 'up', build: hingeSashBottomAgb },
  { key: 'hinge_frame_bottom_agb', no: 0, sku: 'A50812', name: 'Петля рамы нижняя AGB', about: 'Длинная узкая пластина на раме: отверстия под саморезы, паз регулировки и чёрная колодка внизу.', mount: 'frame', slot: 'hinge_bottom', view: 'up', build: hingeFrameBottomAgb },
  { key: 'hinge_frame_bottom', no: 10, sku: 'RN', name: 'Петля рамы нижняя', about: 'Несёт вес створки: палец оси и корпус с винтом регулировки ±2 мм.', mount: 'frame', slot: 'hinge_bottom', view: 'up', build: hingeFrameBottom },
  { key: 'mid_lock', no: 11, sku: 'XUF', name: 'Средний запор (удлинитель)', about: 'Удлинитель с цапфой на длинной стороне — дополнительная точка запирания.', mount: 'sash', slot: 'mid_lock', view: 'edge', build: (o) => extension({ L: 240, both: true, sku: 'XUF.400-1', ...o }) },
  { key: 'keeper_tilt', no: 12, sku: 'XZSP', name: 'Зацеп откидной', about: 'Ответная планка у нижнего угла со стороны ручки: держит цапфу, когда створку откидывают.', mount: 'frame', slot: 'striker', view: 'edge', build: keeperTilt },
  { key: 'keeper', no: 13, sku: 'Z.K', name: 'Зацеп периметральный', about: 'Ответная планка: цапфа идёт по желобу и набегает на горку — створка прижимается к раме.', mount: 'frame', slot: 'striker', view: 'edge', build: keeper },
  { key: 'keeper_agb', no: 0, sku: 'A52300.35.76', name: 'Ответная планка противовзломная AGB', about: 'AGB ARTech: литая, все кромки скруглены — на концах по два пальца с пазом, под ними Т-образный подрез держит грибовидную цапфу, заход с обеих сторон; посередине перемычка с перехватом на двух саморезах.', mount: 'frame', slot: 'striker', view: 'edge', build: keeperAgb },
  { key: 'keeper_cap_agb', no: 0, sku: 'A52102.03.44', name: 'Заглушка винтов ответной планки AGB', about: 'Серебристая гнутая скоба с вогнутыми боками — защёлкивается на перемычку ответной планки и закрывает саморезы.', mount: 'frame', slot: 'striker', view: 'edge', build: keeperCapAgb },
  { key: 'misop', no: 14, sku: 'MBU', name: 'Блокировщик откидывания с ответной частью', about: 'Приподниматель-блокиратор: не даёт повернуть ручку при открытой створке.', mount: 'sash', slot: 'extra', view: 'edge', build: misop },
  { key: 'latch', no: 15, sku: 'BZ', name: 'Балконная защёлка с цапфой', about: 'Держит закрытую балконную дверь без поворота ручки.', mount: 'frame', slot: 'extra', view: 'edge', build: latch },
  { key: 'stay_extra', no: 16, sku: 'ON', name: 'Дополнительные ножницы', about: 'Второй рычаг для широких створок — меньше прогиб при откидывании.', mount: 'sash', slot: 'aux_drive', view: 'edge', build: stayExtra },
  { key: 'mid_press', no: 38, sku: 'PS', name: 'Средний прижим скрытый', about: 'Прижимает высокую створку со стороны петель; ответная часть на раме.', mount: 'sash', slot: 'mid_press', view: 'edge', build: midPress },
  { key: 'ext', no: 0, sku: 'XU.400', name: 'Удлинитель', about: 'Наращивает тягу привода с цапфой, когда створка выше, чем покрывает привод.', mount: 'sash', slot: 'ext', view: 'edge', build: (o) => extension({ L: 200, sku: 'XU.400-1', ...o }) },
  { key: 'microlift', no: 0, sku: 'MBU + ZM', name: 'Микролифт (приподниматель-блокиратор)', about: 'Ролик на створке накатывается на зацеп рамы и приподнимает створку; блокирует ручку при открытой створке.', mount: 'sash', slot: 'microlift', view: 'edge', build: microlift },
  { key: 'covers', no: 0, sku: 'N.RV, N.RN', name: 'Накладки петель', about: 'Узкие длинные крышки верхней и нижней петли рамы — по цвету.', mount: 'frame', slot: 'cover', view: 'up', build: covers },
  { key: 'stay_sash_agb', no: 0, sku: 'A50510', name: 'Ножницы на створке AGB', about: 'AGB ARTech: планка с направляющей и ползуном, у петли — крюк вокруг угла створки; рубится со стороны угловой.', mount: 'sash', slot: 'scissors', view: 'edge', build: stayAgb },
  { key: 'stay_frame_agb', no: 0, sku: 'A5192x', name: 'Ножницы на раме AGB с верхней петлёй створки', about: 'Рычаг от ползуна ножниц створки до шарнира: уголок шарнира — верхняя петля створки, ось — штифт A50790 в опоре.', mount: 'frame', slot: 'scissors', view: 'edge', build: stayFrameAgb },
  { key: 'support_agb', no: 0, sku: 'A50711', name: 'Опора ножниц AGB (верхняя петля на раме)', about: 'Пластина на раму с проушиной: штифт A50790 соединяет её с уголком ножниц на раме.', mount: 'frame', slot: 'hinge_top', view: 'up', build: supportAgb },
  { key: 'covers_agb', no: 0, sku: 'A51303', name: 'Накладки петель AGB', about: 'Комплект на обе петли: уголок ножниц и опора вверху, петля и угловая опора внизу.', mount: 'frame', slot: 'cover', view: 'up', build: coversAgb },
  { key: 'dss_agb', no: 0, sku: 'A50190', name: 'Блокиратор DSS AGB', about: 'Не даёт повернуть ручку при открытой створке; ставится выше ручки, ответная планка — на раме.', mount: 'sash', slot: 'microlift', view: 'edge', build: dssAgb },
  { key: 'screw_agb', no: 0, sku: 'G01809', name: 'Винт блокиратора AGB', about: 'Отдельный артикул к блокиратору DSS.', mount: 'sash', slot: 'microlift', view: 'up', build: screwAgb },
  { key: 'dss_keeper_agb', no: 0, sku: 'A52300.BF.03', name: 'Ответная планка DSS AGB', about: 'Литая планка с горкой на раме у ручки — по ней работает язычок блокиратора.', mount: 'frame', slot: 'microlift', view: 'edge', build: dssKeeperAgb },
  { key: 'joint_plate_agb', no: 0, sku: 'A50194', name: 'Соединительная планка AGB', about: 'Накладка на стык лицевых планок (рубку) привода, угловых и ножниц.', mount: 'sash', slot: 'extra', view: 'edge', build: jointPlateAgb },
  { key: 'micro_agb', no: 0, sku: 'A51400.BF.24', name: 'Микровентиляция AGB', about: 'Ответная на раме под цапфу верхней угловой — створка приоткрывается на щель.', mount: 'frame', slot: 'extra', view: 'edge', build: microAgb },
  { key: 'handle', no: 0, name: 'Ручка', about: 'Оконная ручка с розеткой и квадратом 7 мм.', mount: 'sash', slot: 'handle', view: 'up', build: handle },
];
export const PART = Object.fromEntries(PARTS.map((p) => [p.key, p]));

/** Тело детали (SVG-разметка) и её границы — для схем сборки. */
export function partScene(key, o = {}) {
  const p = PART[key];
  if (!p) return null;
  FLIP = !!o.flipText;
  try { return p.build(o); } finally { FLIP = false; }
}

/**
 * Значок узла фурнитуры (настройки, списки): сама деталь — короткая, длинные планки — наискосок, чтобы заполняли квадрат.
 * slot — узел из «Состава фурнитуры»; null — для узла нет рисунка.
 */
const ICON = {
  drive: ['drive', { L: 150, c: 75, cams: [24, 126], sku: '' }, -38],
  corner: ['corner', { La: 72, Lb: 72, cb: [44], sku: ' ' }, 0],
  bolt: ['corner_tilt', { La: 72, Lb: 72, cb: [44], sku: ' ' }, 0],
  scissors: ['scissors', { L: 150 }, -30],
  scissors_drive: ['corner_stay', { La: 46, Lb: 104, cb: [70], sku: ' ' }, 0],
  ext: ['ext', { L: 118, cams: [74], sku: ' ' }, -38],
  mid_lock: ['mid_lock', { L: 118, cams: [60], sku: ' ' }, -38],
  mid_press: ['mid_press', {}, -24],
  microlift: ['microlift', { part: 'sash' }, -24],
  hinge_top: ['hinge_sash_top', {}, 0],
  hinge_bottom: ['hinge_frame_bottom', {}, 0],
  // строка комплекта — по месту крепления (рама / створка) и виду зацепа
  'hinge_top:frame': ['hinge_frame_top', {}, 0],
  'hinge_top:sash': ['hinge_sash_top', {}, 0],
  'hinge_bottom:frame': ['hinge_frame_bottom', {}, 0],
  'hinge_bottom:sash': ['hinge_sash_bottom', {}, 0],
  'hinge_mid:frame': ['hinge_frame_top', {}, 0],
  'hinge_mid:sash': ['hinge_sash_top', {}, 0],
  'mid_press:frame': ['mid_press', { part: 'frame' }, -18],
  'microlift:frame': ['microlift', { part: 'frame' }, -18],
  'striker:tilt': ['keeper_tilt', {}, -18],
  'striker:agb': ['keeper_agb', {}, -18],
  'striker:agb_cap': ['keeper_cap_agb', {}, 0],
  cover: ['covers', {}, 0],
  'agb:stay_sash': ['stay_sash_agb', { L: 150, slide: 70, sku: ' ' }, -30],
  'agb:stay_frame': ['stay_frame_agb', { A: 110, lift: 18, sku: ' ' }, 0],
  'agb:support': ['support_agb', {}, 0],
  'agb:pin': ['pin', { look: 'agb' }, 0],
  'agb:covers': ['covers_agb', { part: 'top' }, 0],
  'agb:dss': ['dss_agb', {}, -24],
  'agb:screw': ['screw_agb', {}, 0],
  'agb:dss_keeper': ['dss_keeper_agb', {}, -18],
  'agb:plate': ['joint_plate_agb', {}, -18],
  'agb:micro': ['micro_agb', {}, -18],
  striker: ['keeper', {}, -18],
  handle: ['handle', {}, 0],
};
const iconCache = new Map();
export function partIcon(slot) {
  if (iconCache.has(slot)) return iconCache.get(slot);
  const d = ICON[slot];
  let out = null;
  if (d) {
    const sc = partScene(d[0], d[1]);
    const a = (d[2] * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const [x0, y0, x1, y1] = sc.b;
    const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x * c - y * s, x * s + y * c]);
    const bx0 = Math.min(...q.map((p) => p[0])), by0 = Math.min(...q.map((p) => p[1]));
    const bw = Math.max(...q.map((p) => p[0])) - bx0, bh = Math.max(...q.map((p) => p[1])) - by0;
    // квадрат с полями — деталь по центру
    const side = Math.max(bw, bh) * 1.08, cx = bx0 + bw / 2, cy = by0 + bh / 2;
    const vb = [cx - side / 2, cy - side / 2, side, side].map(R).join(' ');
    out = '<svg viewBox="' + vb + '" class="hwi hwi--real hwi--part" aria-hidden="true"><g transform="rotate(' + d[2] + ')">' + sc.svg() + '</g></svg>';
  }
  iconCache.set(slot, out);
  return out;
}

/** Готовая картинка детали: <svg> по её размеру, с мягкой тенью. */
export function partArt(key, o = {}) {
  const sc = partScene(key, o);
  if (!sc) return '';
  const m = o.margin ?? 7;
  const [x0, y0, x1, y1] = sc.b;
  const vb = [R(x0 - m), R(y0 - m), R(x1 - x0 + 2 * m), R(y1 - y0 + 2 * m + 3)].join(' ');
  return '<svg viewBox="' + vb + '" class="hpart" aria-hidden="true"><g filter="url(#hpDrop)">' + sc.svg() + '</g></svg>';
}

// ---------- градиенты — один раз на страницу ----------
const DEFS = '<defs>'
  + '<linearGradient id="hpSheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".16" stop-color="#fff" stop-opacity=".38"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".58" stop-color="#fff" stop-opacity=".2"/><stop offset=".78" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient>'
  + '<linearGradient id="hpBend" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>'
  + '<radialGradient id="hpSink" cx=".5" cy=".5" r=".5" fx=".46" fy=".66"><stop offset="0" stop-color="#14181c"/><stop offset=".38" stop-color="#2a3036"/><stop offset=".5" stop-color="#5e6770"/><stop offset=".78" stop-color="#a9b1b9"/><stop offset=".93" stop-color="#e4e8ec"/><stop offset="1" stop-color="#c4cbd2"/></radialGradient>'
  + '<radialGradient id="hpShadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".55" stop-color="#000" stop-opacity=".13"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>'
  + '<radialGradient id="hpHub" cx=".5" cy=".5" r=".5" fx=".35" fy=".3"><stop offset="0" stop-color="#f6f8fa"/><stop offset=".7" stop-color="#b9c1c9"/><stop offset="1" stop-color="#8a939c"/></radialGradient>'
  + '<radialGradient id="hpRos" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f5f4f0"/><stop offset="1" stop-color="#dcd9d1"/></radialGradient>'
  + '<radialGradient id="hpHubW" cx=".38" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f1efea"/><stop offset="1" stop-color="#d6d3ca"/></radialGradient>'
  + '<linearGradient id="hpLever" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d8d5cd"/><stop offset=".22" stop-color="#fbfbf9"/><stop offset=".42" stop-color="#ffffff"/><stop offset=".75" stop-color="#ebe9e3"/><stop offset="1" stop-color="#c9c5bb"/></linearGradient>'
  + '<linearGradient id="hpCapY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".06"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient>'
  + '<radialGradient id="hpDome" cx=".5" cy=".5" r=".5" fx=".34" fy=".3"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c9d0d6"/><stop offset="1" stop-color="#78818a"/></radialGradient>'
  + '<radialGradient id="hpSinkF" cx=".5" cy=".5" r=".5" fx=".56" fy=".38"><stop offset="0" stop-color="#14181c"/><stop offset=".38" stop-color="#2a3036"/><stop offset=".5" stop-color="#5e6770"/><stop offset=".8" stop-color="#a9b1b9"/><stop offset=".94" stop-color="#e4e8ec"/><stop offset="1" stop-color="#9aa2aa"/></radialGradient>'
  + '<linearGradient id="hpGloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".26" stop-color="#fff" stop-opacity=".75"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient>'
  + '<filter id="hpDrop" x="-8%" y="-15%" width="116%" height="140%"><feDropShadow dx="1.2" dy="2.6" stdDeviation="1.8" flood-color="#1c2430" flood-opacity=".22"/></filter>'
  + '</defs>';
(function defsOnce() {
  if (typeof document === 'undefined' || document.getElementById('hp-defs')) return;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.id = 'hp-defs';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('width', '0');
  el.setAttribute('height', '0');
  el.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  el.innerHTML = DEFS;
  (document.body || document.documentElement).appendChild(el);
})();
