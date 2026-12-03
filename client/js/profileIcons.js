// Рисунки профилей в разрезе — как настоящий ПВХ: белый пластик с камерами и бликом, сталь армирования, уплотнители.
// Доборы (подставочный, расширитель, пилястра) и соединители блоков (планка, H-профиль, труба, эркер, угол).
// Градиенты — один раз на страницу (невидимый SVG в body), рисунки ссылаются на них по id.

const DEFS = '<defs>'
  + '<linearGradient id="pfW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f1f2f0"/><stop offset="1" stop-color="#d9dbd8"/></linearGradient>'
  + '<linearGradient id="pfA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdf3e6"/><stop offset="1" stop-color="#e9c9a4"/></linearGradient>'
  + '<linearGradient id="pfS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9c1ca"/><stop offset=".4" stop-color="#f4f6f8"/><stop offset="1" stop-color="#9aa4ae"/></linearGradient>'
  + '<linearGradient id="pfG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8ecf8"/><stop offset="1" stop-color="#a9cfe6"/></linearGradient>'
  + '</defs>';
(function defsOnce() {
  if (typeof document === 'undefined' || document.getElementById('pf-defs')) return;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.id = 'pf-defs';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('width', '0');
  el.setAttribute('height', '0');
  el.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  el.innerHTML = DEFS;
  (document.body || document.documentElement).appendChild(el);
})();

const LINE = ' stroke="#8d949b" stroke-width=".8"';
/** Профиль рамы в разрезе: корпус, камеры, полоска армирования. x, y — левый верхний угол; w × h. */
function frame(x, y, w, h, o = {}) {
  const k = (w - 6) / 3;
  let s = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.6" fill="url(#' + (o.accent ? 'pfA' : 'pfW') + ')"' + LINE + '/>';
  for (let i = 1; i < 3; i++) s += '<path d="M' + (x + 3 + k * i).toFixed(1) + ' ' + (y + 2.5) + 'v' + (h - 5) + '" stroke="#c3c8cd" stroke-width=".7"/>';
  if (o.steel !== false && h > 10) s += '<rect x="' + (x + 3 + k) .toFixed(1) + '" y="' + (y + h * 0.3).toFixed(1) + '" width="' + k.toFixed(1) + '" height="' + (h * 0.4).toFixed(1) + '" rx=".6" fill="url(#pfS)" stroke="#7b858f" stroke-width=".5"/>';
  s += '<path d="M' + (x + 1.6) + ' ' + (y + 1.2) + 'h' + (w - 3.2) + '" stroke="#fff" stroke-width=".9" opacity=".9"/>';
  return s;
}
/** Стекло в профиле (тонкая голубая полоса). */
const glass = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#pfG)" stroke="#7fa8c4" stroke-width=".6"/>';
/** Уплотнитель — тёмная точка. */
const seal = (x, y) => '<rect x="' + (x - 1) + '" y="' + (y - 1) + '" width="2" height="2" rx=".6" fill="#3d4349"/>';
/** Окно сверху (вид в разрезе): рама + стекло — фон для доборов. */
const win = (x, y, w, h) => frame(x, y, w, h) + glass(x + w * 0.42, y - 10, w * 0.16, 10);

const wrap = (body, vb = '0 0 64 40') => '<svg viewBox="' + vb + '" class="pfi" aria-hidden="true"><ellipse cx="32" cy="38.2" rx="26" ry="1.6" fill="#000" opacity=".07"/>' + body + '</svg>';

/** Доборы: вид в разрезе снизу / сверху окна. */
export const ADDON_ICONS = {
  // Подставочный: низкий широкий профиль под рамой, на нём стоит окно
  stand: wrap(frame(16, 6, 32, 16) + glass(29, 0, 6, 6) + frame(14, 24, 36, 9, { accent: true, steel: false })
    + '<path d="M14 33.5h36" stroke="#b07a4a" stroke-width=".6"/>' + seal(20, 23) + seal(44, 23)),
  // Расширитель: прямоугольный профиль с камерами — «надставка» к раме
  exp: wrap(frame(16, 12, 32, 16) + glass(29, 6, 6, 6) + frame(16, 28, 32, 8, { accent: true, steel: false }).replace('rx="1.6"', 'rx="1"')
    + '<path d="M22 30v4M32 30v4M42 30v4" stroke="#d1b08c" stroke-width=".7"/>'),
  // Пилястра: накладка снаружи на импост — шире импоста, закрывает его с улицы
  pilaster: wrap(frame(4, 10, 22, 14) + frame(38, 10, 22, 14) + frame(26, 8, 12, 18)
    + '<path d="M20 26h24v6a2 2 0 0 1-2 2H22a2 2 0 0 1-2-2z" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/>'
    + '<rect x="29" y="27.5" width="6" height="4" rx=".5" fill="url(#pfS)" stroke="#7b858f" stroke-width=".5"/>'),
  // Другой добор (нащельник, планка)
  other: wrap(frame(16, 8, 32, 16) + glass(29, 2, 6, 6) + '<rect x="12" y="26" width="40" height="4" rx="1" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/>'),
};

/** Соединители блоков: две рамы в разрезе (вид сверху) и соединитель между ними. */
export const CONN_ICONS = {
  // «Лапша»: узкая полоса, рамы почти вплотную
  strip: wrap(frame(4, 12, 25, 16) + frame(35, 12, 25, 16)
    + '<rect x="29" y="10" width="6" height="20" rx="1" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/>'),
  // H-профиль: рамы заходят в пазы с двух сторон
  h: wrap(frame(4, 12, 22, 16) + frame(38, 12, 22, 16)
    + '<path d="M24 8h16v4h-5v16h5v4H24v-4h5V12h-5z" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/>'),
  // Накладная планка: рамы стык в стык, планка поверх стыка
  plate: wrap(frame(5, 14, 27, 16) + frame(32, 14, 27, 16)
    + '<rect x="24" y="9" width="16" height="4" rx="1.2" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/><rect x="24" y="31" width="16" height="4" rx="1.2" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/>'),
  // Труба: круглое сечение со сталью внутри
  pipe: wrap(frame(2, 12, 20, 16) + frame(42, 12, 20, 16)
    + '<circle cx="32" cy="20" r="10" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/><circle cx="32" cy="20" r="5.5" fill="url(#pfS)" stroke="#7b858f" stroke-width=".6"/>'),
  // Эркер: рамы под углом, поворотный соединитель
  bay: wrap('<g transform="rotate(-22 18 22)">' + frame(2, 14, 22, 15) + '</g><g transform="rotate(22 46 22)">' + frame(40, 14, 22, 15) + '</g>'
    + '<circle cx="32" cy="22" r="7.5" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/><circle cx="32" cy="22" r="3" fill="url(#pfS)" stroke="#7b858f" stroke-width=".5"/>'),
  // Угол 90°: одна рама вдоль, другая — поперёк, угловой профиль между ними
  corner: wrap(frame(4, 22, 26, 14) + '<g transform="rotate(90 47 15)">' + frame(36, 8, 22, 14) + '</g>'
    + '<path d="M30 20h10v16H30z" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/>'),
  adapter: wrap(frame(6, 12, 24, 16) + '<rect x="30" y="12" width="10" height="16" rx="1" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/>' + frame(40, 12, 20, 16)),
};

/** Деление импостом (для меню чертежа): рама с импостом по вертикали / горизонтали. */
export function splitIcon(dir, n = 2) {
  let s = '<rect x="3" y="3" width="34" height="26" rx="2" fill="url(#pfW)"' + LINE + '/><rect x="7" y="7" width="26" height="18" fill="url(#pfG)" stroke="#7fa8c4" stroke-width=".6"/>';
  for (let i = 1; i < n; i++) {
    s += dir === 'v'
      ? '<rect x="' + (7 + (26 / n) * i - 1.6).toFixed(1) + '" y="5" width="3.2" height="22" rx=".6" fill="url(#pfW)"' + LINE + '/>'
      : '<rect x="5" y="' + (7 + (18 / n) * i - 1.6).toFixed(1) + '" width="30" height="3.2" rx=".6" fill="url(#pfW)"' + LINE + '/>';
  }
  return '<svg viewBox="0 0 40 32" class="pfi" aria-hidden="true">' + s + '</svg>';
}
/** Готовые схемы: фрамуга сверху / снизу, Т, ⊥. */
export function presetIcon(kind) {
  const bar = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx=".6" fill="url(#pfW)"' + LINE + '/>';
  let s = '<rect x="3" y="3" width="34" height="26" rx="2" fill="url(#pfW)"' + LINE + '/><rect x="7" y="7" width="26" height="18" fill="url(#pfG)" stroke="#7fa8c4" stroke-width=".6"/>';
  if (kind === 'top' || kind === 'T') s += bar(5, 11.5, 30, 3);
  if (kind === 'bottom' || kind === 'iT') s += bar(5, 18, 30, 3);
  if (kind === 'T') s += bar(18.5, 14, 3, 13);
  if (kind === 'iT') s += bar(18.5, 5, 3, 13);
  return '<svg viewBox="0 0 40 32" class="pfi" aria-hidden="true">' + s + '</svg>';
}

/**
 * Узел соединения блоков в разрезе (вид сверху, в мм, в масштабе): две рамы со стеклом и соединитель между ними.
 * Улица — сверху, помещение — снизу. Размеры: зазор между рамами, видимая ширина лица снаружи и изнутри.
 * Эркер и угол — рамы повёрнуты на свой угол (угол внутри помещения = angle).
 * o: { kind, gap, fin, fout, depth, frame, angle }
 */
export function connSection(o) {
  const kind = o.kind || 'strip';
  const G = Math.max(0, +o.gap || 0), D = Math.max(50, +o.depth || 70), Fw = Math.max(40, Math.min(+o.frame || 64, 90));
  const angled = kind === 'bay' || kind === 'corner';
  const ang = angled ? Math.max(90, Math.min(180, +o.angle || (kind === 'corner' ? 90 : 135))) : 180;
  const th = (180 - ang) / 2;
  const fin = Math.max(0, +(o.fin ?? G) || 0), fout = Math.max(0, +(o.fout ?? G) || 0);
  const ext = 24, lip = D * 0.2, gy = lip + 3, gt = Math.min(32, D * 0.42), Fm = Fw * 0.7;
  const T = ' font-family="Segoe UI, system-ui, sans-serif"';
  const st = (c = '#8d949b', w = 0.5) => ' stroke="' + c + '" stroke-width="' + w + '"';
  // Рама в своих координатах: край у соединителя — x = 0, стекло — в сторону минуса
  const fr = (() => {
    const xb = 0, xm = -Fm, xa = -Fw;
    let s = '<rect x="' + xm + '" y="0" width="' + Fm + '" height="' + D + '" rx="1.5" fill="url(#pfW)"' + st() + '/>';
    s += '<path d="M' + xa + ' 0H' + (xm + 1) + 'V' + lip + 'H' + (xa + 1.5) + 'a1.5 1.5 0 0 1-1.5-1.5z" fill="url(#pfW)"' + st() + '/>';
    // камеры и армирование
    s += '<path d="M' + (xm + 1.5) + ' ' + (D * 0.26) + 'H' + (xb - 1.5) + 'M' + (xm + 1.5) + ' ' + (D * 0.74) + 'H' + (xb - 1.5) + 'M' + (xm + Fm * 0.5) + ' 1.5V' + (D * 0.26) + 'M' + (xm + Fm * 0.5) + ' ' + (D * 0.74) + 'V' + (D - 1.5) + '"' + st('#c4c9ce', 0.4) + '/>';
    s += '<path d="M' + (xm + Fm * 0.2) + ' ' + (D * 0.32) + 'V' + (D * 0.68) + 'H' + (xm + Fm * 0.8) + 'V' + (D * 0.32) + '" fill="none" stroke="url(#pfS)" stroke-width="2.2"/>';
    s += '<path d="M' + (xm + Fm * 0.2) + ' ' + (D * 0.32) + 'V' + (D * 0.68) + 'H' + (xm + Fm * 0.8) + 'V' + (D * 0.32) + '" fill="none"' + st('#6f7a84', 0.3) + '/>';
    // стекло (с обрывом), уплотнители, штапик
    const gx = xa - ext;
    s += '<path d="M' + gx + ' ' + gy + 'H' + (xm - 1) + 'V' + (gy + gt) + 'H' + gx + 'l2 -' + (gt * 0.25) + '-4 -' + (gt * 0.25) + '4 -' + (gt * 0.25) + 'z" fill="url(#pfG)"' + st('#7fa8c4', 0.4) + '/>';
    s += '<rect x="' + (xa + 2) + '" y="' + (lip) + '" width="3" height="2.6" rx=".6" fill="#3d4349"/><rect x="' + (xa + 2) + '" y="' + (gy + gt + 0.4) + '" width="3" height="2.6" rx=".6" fill="#3d4349"/>';
    s += '<path d="M' + (xa + 1) + ' ' + (gy + gt + 3) + 'H' + (xm - 0.5) + 'V' + (D - 0.5) + 'H' + (xa + 4) + 'q-3 0-3-3z" fill="url(#pfW)"' + st() + '/>';
    return s;
  })();
  const place = (side) => {
    const sx = side < 0 ? -G / 2 : G / 2, rot = side < 0 ? -th : th;
    return '<g transform="rotate(' + rot + ' 0 ' + (D / 2) + ') translate(' + sx + ' 0)' + (side > 0 ? ' scale(-1 1)' : '') + '">' + fr + '</g>';
  };
  // Соединитель
  const A = 'url(#pfA)', sa = st('#a87a52', 0.6);
  let c = '';
  if (kind === 'h') {
    const t = 4, wo = Math.max(fout, G + 8), wi = Math.max(fin, G + 8), w = Math.max(G, 2.5);
    c = '<path d="M' + (-wo / 2) + ' ' + (-t) + 'H' + (wo / 2) + 'V0H' + (w / 2) + 'V' + D + 'H' + (wi / 2) + 'V' + (D + t) + 'H' + (-wi / 2) + 'V' + D + 'H' + (-w / 2) + 'V0H' + (-wo / 2) + 'z" fill="' + A + '"' + sa + '/>';
  } else if (kind === 'plate') {
    const t = 2.5;
    if (G > 0.5) c += '<rect x="' + (-G / 2) + '" y="0" width="' + G + '" height="' + D + '" fill="' + A + '"' + sa + ' opacity=".8"/>';
    if (fout > 0) c += '<rect x="' + (-fout / 2) + '" y="' + (-t) + '" width="' + fout + '" height="' + t + '" rx=".8" fill="' + A + '"' + sa + '/>';
    if (fin > 0) c += '<rect x="' + (-fin / 2) + '" y="' + D + '" width="' + fin + '" height="' + t + '" rx=".8" fill="' + A + '"' + sa + '/>';
    for (const x of [-Math.max(fin, 16) / 2 + 5, Math.max(fin, 16) / 2 - 5]) c += '<path d="M' + x + ' ' + (D + t) + 'v-9" stroke="#5f6a74" stroke-width="1.4"/><rect x="' + (x - 2) + '" y="' + (D + t) + '" width="4" height="1.2" rx=".4" fill="#5f6a74"/>';
  } else if (kind === 'pipe') {
    const r = Math.max(G, fin, fout, 20) / 2;
    c = '<circle cx="0" cy="' + (D / 2) + '" r="' + r + '" fill="' + A + '"' + sa + '/><circle cx="0" cy="' + (D / 2) + '" r="' + (r * 0.62) + '" fill="url(#pfS)"' + st('#6f7a84', 0.5) + '/><circle cx="0" cy="' + (D / 2) + '" r="' + (r * 0.42) + '" fill="#fff"' + st('#9aa4ae', 0.4) + '/>';
  } else if (angled) {
    const r = Math.max(G / 2, 7);
    if (kind === 'corner') c = '<rect x="' + (-r) + '" y="' + (D / 2 - r) + '" width="' + (2 * r) + '" height="' + (2 * r) + '" rx="1.2" transform="rotate(45 0 ' + (D / 2) + ')" fill="' + A + '"' + sa + '/><rect x="' + (-r * 0.45) + '" y="' + (D / 2 - r * 0.45) + '" width="' + (r * 0.9) + '" height="' + (r * 0.9) + '" transform="rotate(45 0 ' + (D / 2) + ')" fill="url(#pfS)"' + st('#6f7a84', 0.4) + '/>';
    else c = '<circle cx="0" cy="' + (D / 2) + '" r="' + r + '" fill="' + A + '"' + sa + '/><circle cx="0" cy="' + (D / 2) + '" r="' + (r * 0.45) + '" fill="url(#pfS)"' + st('#6f7a84', 0.4) + '/>';
  } else {
    // «Лапша» / соединительный профиль: вставка на всю глубину, лицо — полоса по ширине лица
    const w = Math.max(G, 2);
    c = '<rect x="' + (-w / 2) + '" y="0" width="' + w + '" height="' + D + '" fill="' + A + '"' + sa + '/>';
    if (w > 6) c += '<path d="M' + (-w / 2 + 1) + ' ' + (D * 0.33) + 'H' + (w / 2 - 1) + 'M' + (-w / 2 + 1) + ' ' + (D * 0.66) + 'H' + (w / 2 - 1) + '"' + st('#d1b08c', 0.5) + '/>';
    if (fout > w + 0.5) c += '<rect x="' + (-fout / 2) + '" y="-2" width="' + fout + '" height="2" fill="' + A + '"' + sa + '/>';
    if (fin > w + 0.5) c += '<rect x="' + (-fin / 2) + '" y="' + D + '" width="' + fin + '" height="2" fill="' + A + '"' + sa + '/>';
  }
  // Размеры
  const dim = (x1, x2, y, label, up) => {
    if (!(x2 - x1 > 0.4)) return '';
    const ty = up ? y - 2.4 : y + 6.4;
    return '<path d="M' + x1 + ' ' + (y - 2.5) + 'v5M' + x2 + ' ' + (y - 2.5) + 'v5M' + x1 + ' ' + y + 'H' + x2 + '" stroke="#b5521d" stroke-width=".45"/>'
      + '<text x="' + ((x1 + x2) / 2) + '" y="' + ty + '" font-size="5.6" fill="#b5521d" text-anchor="middle"' + T + '>' + label + '</text>';
  };
  let dims = '';
  if (!angled) {
    if (fout > 0) dims += dim(-fout / 2, fout / 2, -10, 'снаружи ' + fout, true);
    if (fin > 0) dims += dim(-fin / 2, fin / 2, D + 10, 'изнутри ' + fin, false);
  }
  const half = G / 2 + Fw + ext + 4;
  // Границы рисунка: у эркера и угла рамы уходят вниз (к помещению), угол стойки — вверх (на улицу)
  const rad = th * Math.PI / 180, rc = Math.max(G / 2, 7), reach = kind === 'corner' ? rc * Math.SQRT2 : rc;
  const top = angled ? Math.min(-4, D / 2 - reach) : -12;
  const bottom = angled ? Math.max(D / 2 + (D / 2) * Math.cos(rad) + half * Math.sin(rad), D / 2 + reach + 22) : D + 13;
  const ulY = top - 9, poY = bottom + 13;
  const vb = [-half - 4, ulY - 8, 2 * half + 8, poY + 4 - (ulY - 8)];
  let s = '<svg viewBox="' + vb.map((v) => +v.toFixed(1)).join(' ') + '" class="conn-sec" role="img" aria-label="Разрез соединения блоков">';
  s += '<text x="0" y="' + ulY.toFixed(1) + '" font-size="7" fill="#8a7d70" text-anchor="middle"' + T + '>улица</text>';
  s += '<text x="0" y="' + poY.toFixed(1) + '" font-size="7" fill="#8a7d70" text-anchor="middle"' + T + '>помещение</text>';
  s += place(-1) + place(1) + c + dims;
  if (angled) {
    // Дуга угла со стороны помещения — от направления левой рамы к правой, ниже соединителя
    const R = reach + 10, cy = D / 2;
    const x1 = -R * Math.cos(rad), y1 = cy + R * Math.sin(rad), x2 = -x1;
    s += '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'A' + R + ' ' + R + ' 0 0 0 ' + x2.toFixed(1) + ' ' + y1.toFixed(1) + '" fill="none" stroke="#b5521d" stroke-width=".6" stroke-dasharray="2 1.4"/>'
      + '<text x="0" y="' + (cy + R + 9) + '" font-size="8" font-weight="700" fill="#b5521d" text-anchor="middle"' + T + '>' + ang + '°</text>';
  }
  return s + '</svg>';
}
