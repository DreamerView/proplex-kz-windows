import {inserts} from './steelInsert.js';
import {jointProfile,adapterProfile} from './connectorSections.js';
import {catalog as pvcSections,proplex} from './proplex.js';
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

/** Значки деления: рама с тёмным контуром, светло-голубое стекло, импосты — светлые с тёмным контуром (видно и в мелком размере). */
const SPLIT_LINE = ' stroke="#5f6b77" stroke-width="1"';
const splitBase = '<rect x="3" y="3" width="34" height="26" rx="2" fill="#f4f5f6"' + SPLIT_LINE + '/><rect x="7" y="7" width="26" height="18" fill="#d4e6f4" stroke="#7aa3c4" stroke-width=".8"/>';
const splitBar = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx=".5" fill="#f4f5f6"' + SPLIT_LINE + '/>';
/** Деление импостом (для меню чертежа): рама с импостом по вертикали / горизонтали. */
export function splitIcon(dir, n = 2) {
  let s = splitBase;
  for (let i = 1; i < n; i++) {
    s += dir === 'v'
      ? splitBar((7 + (26 / n) * i - 1.8).toFixed(1), 5, 3.6, 22)
      : splitBar(5, (7 + (18 / n) * i - 1.8).toFixed(1), 30, 3.6);
  }
  return '<svg viewBox="0 0 40 32" class="pfi" aria-hidden="true">' + s + '</svg>';
}
/** Готовые схемы: фрамуга сверху / снизу, Т, ⊥. */
export function presetIcon(kind) {
  const bar = splitBar;
  let s = splitBase;
  // Вертикальный импост упирается в горизонтальный (Т-соединение), а не перекрывает его
  if (kind === 'top' || kind === 'T') s += bar(5, 11.2, 30, 3.6);
  if (kind === 'bottom' || kind === 'iT') s += bar(5, 17.7, 30, 3.6);
  if (kind === 'T') s += bar(18.2, 14.8, 3.6, 12.2);
  if (kind === 'iT') s += bar(18.2, 5, 3.6, 12.7);
  return '<svg viewBox="0 0 40 32" class="pfi" aria-hidden="true">' + s + '</svg>';
}

/**
 * Узел соединения блоков в разрезе (вид сверху, в мм, в масштабе) — по чертежам каталога PROPLEX.
 * Рама: многокамерный корпус с армированием, наплав с уплотнителем, стеклопакет (два стекла, рамка, герметик)
 * на подкладке, штапик. Соединитель: скрытая «косточка» в пазах рам, H-профиль с полками, планка с губками,
 * труба (камеры + стальная труба), эркерная труба с переходниками, угловой квадрат со сталью.
 * Улица — сверху, помещение — снизу. Эркер/угол стоят «на оси»: a — от оси до торца рамы, q — до улицы, p — до комнаты.
 * o: { kind, gap, fin, fout, depth, frame, angle, width, engage, axis: [a, q, p], size, adapter, chambers, measure, icon, turn,
 *      brief — только зазор (у эркера и угла — наружный контур и угол), fs — во сколько раз крупнее подписи, ext — сколько рамы видно, мм,
 *      turn — кратко, блоки друг над другом: узел повёрнут на 90° (рамы сверху и снизу, улица слева) }
 */
export function expanderPreview(art,enabled){
  if(!art?.metal || art.fit_brand!=='ПРОПЛЕКС')return '';
  const part=proplex(art.sku);
  if(part?.name!=='Расширитель')return '';
  const steel=enabled && inserts(pvcSections.indexOf(part))[0]?.part;
  const paths=p=>p.polys.map(poly=>'<path fill-rule="evenodd" d="'+poly.map(r=>'M'+r.join(' ')+'Z').join('')+'"/>').join('');
  return '<svg viewBox="0 0 '+part.w+' '+part.h+'" fill="#8796a8">'+paths(part)+(steel?'<g fill="#c36323">'+paths(steel)+'</g>':'')+'</svg>';
}
export function connSection(o) {
  const kind = o.kind || 'strip';
  const icon = !!o.icon;
  const G = Math.max(0, +o.gap || 0), D = Math.max(50, +o.depth || 70), Fw = Math.max(44, Math.min(+o.frame || 64, 90));
  const W = +o.width || 0, E = +o.engage || 0;
  const round = kind === 'pipe' || kind === 'bay', square = kind === 'corner';
  const axial = round || square;
  const ax = Array.isArray(o.axis) && +o.axis[0] > 0 ? o.axis.map(Number) : null;
  const Z = axial ? Math.max(60, Math.min(180, +o.angle || (square ? 90 : kind === 'bay' ? 135 : 180))) : 180;
  const th = (180 - Z) / 2, ct = Z >= 180 ? 0 : 1 / Math.tan((Z / 2) * Math.PI / 180);
  // Ось соединителя: a — до торца рамы, q — до улицы (y = 0), p — до комнаты (y = D)
  const a = ax ? ax[0] : G / 2, q = ax ? ax[1] || ax[0] : D / 2, p = ax ? ax[2] || ax[0] : D - q;
  const fin = Math.max(0, +(o.fin ?? G) || 0), fout = Math.max(0, +(o.fout ?? G) || 0);
  const ext = +o.ext > 0 ? +o.ext : icon ? 8 : 26;
  const brief = !!o.brief, fs = +o.fs > 0 ? +o.fs : 1;
  const n = (v) => +(+v).toFixed(2);
  const T = ' font-family="Segoe UI, system-ui, sans-serif"';
  const st = (c = '#8d949b', w = 0.5) => ' stroke="' + c + '" stroke-width="' + w + '"';
  const rect = (x, y, w, h, extra) => '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '"' + extra + '/>';
  const A = '#f0dec6', sa = st('#a87a52', 0.55), inner = '#fbf3e8';

  // ---------- Рама в своих координатах: торец у соединителя — x = 0, стекло — в сторону минуса ----------
  const L = Math.max(5, D * 0.11);                 // толщина наплава (со стороны улицы)
  const gt = D <= 60 ? 24 : 32;                     // стеклопакет
  const gy = L + 3, Fm = Math.max(28, Fw - 20);     // корпус рамы до фальца; стекло заходит под наплав на 15 мм
  const xe = -Fw + 15;                              // кромка стеклопакета
  const slot = kind === 'strip' && W > 0 ? { y: D / 2, h: 8, d: E + 1 } : kind === 'plate' && W > 0 ? { y: D / 2, h: 6, d: E + 1 } : null;
  const profile=jointProfile(o);
  function trace({part,across,depth,flip},cx,cy,fill){
    return part.polys.map(poly=>{
      const lines=poly.map(r=>{
        const pts=[];
        for(let i=0;i<r.length;i+=2)pts.push(n(cx+(r[i+1]/part.h-.5)*across),n(cy+(r[i]/part.w-.5)*depth*(flip?-1:1)));
        return 'M'+pts.join(' ')+'Z';
      }).join('');
      return '<path fill-rule="evenodd" fill="'+fill+'" stroke="#526779" stroke-width=".24" d="'+lines+'"/>';
    }).join('');
  }
  const frameSec = (() => {
    if(profile && (D===58||D===70)&&o.frameIndex!=null){
      const part=pvcSections[o.frameIndex];
      return trace({part,across:Fw,depth:D},-Fw/2,D/2,'#d0deea');
    }
    const wl = 2.2;
    let s = '';
    // стеклопакет: два стекла по 4 мм, дистанционная рамка, герметик; обрыв слева
    const gx = -Fw - ext, brk = (y0, y1) => 'l2 -' + n((y1 - y0) / 4) + ' -4 -' + n((y1 - y0) / 4) + ' 4 -' + n((y1 - y0) / 4) + 'z';
    s += '<path d="M' + n(gx) + ' ' + n(gy) + 'H' + n(xe) + 'V' + n(gy + gt) + 'H' + n(gx) + brk(gy, gy + gt) + '" fill="#e7f2f9" stroke="none" opacity=".75"/>';
    s += '<path d="M' + n(gx) + ' ' + n(gy) + 'H' + n(xe) + 'V' + n(gy + 4) + 'H' + n(gx) + 'z" fill="url(#pfG)"' + st('#7fa8c4', 0.35) + '/>';
    s += '<path d="M' + n(gx) + ' ' + n(gy + gt - 4) + 'H' + n(xe) + 'V' + n(gy + gt) + 'H' + n(gx) + 'z" fill="url(#pfG)"' + st('#7fa8c4', 0.35) + '/>';
    if (!icon) {
      s += rect(xe - 13, gy + 4, 8.5, gt - 8, ' rx=".6" fill="url(#pfS)"' + st('#7b858f', 0.35));
      s += rect(xe - 4.5, gy + 4, 4.5, gt - 8, ' fill="#3b4046"');
      // подкладка под стеклопакетом (на дне фальца)
      s += rect(xe + 0.3, gy - 1, -Fm - xe - 0.6 + 0, gt + 2, ' fill="#6e7b88" opacity=".85"');
    }
    // корпус рамы
    s += rect(-Fm, 0, Fm, D, ' rx="1.6" fill="url(#pfW)"' + st());
    // наплав с уплотнителем к стеклу
    s += '<path d="M' + n(-Fm + 0.5) + ' 0H' + n(-Fw + 1.6) + 'A1.6 1.6 0 0 0 ' + n(-Fw) + ' 1.6V' + n(L - 1.4) + 'A1.4 1.4 0 0 0 ' + n(-Fw + 1.4) + ' ' + n(L) + 'H' + n(-Fm + 0.5) + '" fill="url(#pfW)"' + st() + '/>';
    s += rect(-Fw + 1.5, L, 3.2, gy - L, ' rx=".8" fill="#2f3439"');
    // штапик (с камерой) и уплотнитель
    const by = gy + gt + 2.6;
    s += '<path d="M' + n(-Fm + 0.3) + ' ' + n(by) + 'H' + n(-Fw + 2) + 'Q' + n(-Fw) + ' ' + n(by) + ' ' + n(-Fw) + ' ' + n(by + 2) + 'V' + n(D - 4) + 'Q' + n(-Fw) + ' ' + n(D) + ' ' + n(-Fw + 4) + ' ' + n(D) + 'H' + n(-Fm + 0.3) + 'z" fill="url(#pfW)"' + st() + '/>';
    if (!icon && D - by > 9) s += rect(-Fw + 3, by + 2.5, Fw - Fm - 6, D - by - 5, ' rx="1" fill="#f3f4f3"' + st('#c4c9ce', 0.35));
    s += rect(-Fw + 1.5, gy + gt, 3.2, 2.6, ' rx=".8" fill="#2f3439"');
    // камеры корпуса: средняя — с армированием
    const ch = Math.max(3, Math.min(7, +o.chambers || 3));
    const wts = ch === 3 ? [0.27, 0.46, 0.27] : (() => { const k = ch - 1, side = 0.6 / k; return [...Array(k / 2 | 0).fill(side), 0.4, ...Array(Math.ceil(k / 2)).fill(side)]; })();
    const sum = wts.reduce((x, y) => x + y, 0);
    let y = 0;
    const mid = wts.indexOf(Math.max(...wts));
    wts.forEach((w0, i) => {
      const h = (D * w0) / sum;
      const cy0 = y + (i === 0 ? wl : wl / 2), cy1 = y + h - (i === wts.length - 1 ? wl : wl / 2);
      if (cy1 - cy0 > 1.2) s += rect(-Fm + wl, cy0, Fm - 2 * wl, cy1 - cy0, ' rx=".9" fill="#f4f5f4"' + st('#c2c7cc', 0.4));
      if (i === mid && !icon) {
        // сталь П-образная, открыта к фальцу
        const x0 = -Fm + wl + 1.6, x1 = -wl - 1.6, y0 = cy0 + 1.4, y1 = cy1 - 1.4;
        s += '<path d="M' + n(x0 + 3) + ' ' + n(y0) + 'H' + n(x1) + 'V' + n(y1) + 'H' + n(x0 + 3) + 'M' + n(x0 + 3) + ' ' + n(y0) + 'h-3M' + n(x0 + 3) + ' ' + n(y1) + 'h-3" fill="none" stroke="#7d8892" stroke-width="1.6" stroke-linejoin="round"/>';
        s += '<path d="M' + n(x0 + 3) + ' ' + n(y0) + 'H' + n(x1) + 'V' + n(y1) + 'H' + n(x0 + 3) + '" fill="none" stroke="#c9d0d6" stroke-width=".45"/>';
      } else if (i === mid) {
        s += rect(-Fm + wl + 2, cy0 + 1.5, Fm - 2 * wl - 4, cy1 - cy0 - 3, ' fill="none" stroke="#7d8892" stroke-width="1.4"');
      }
      y += h;
    });
    // паз под соединитель на торце рамы
    if (slot) s += rect(-slot.d, slot.y - slot.h / 2, slot.d + 0.4, slot.h, ' rx=".6" fill="#eef0f1"' + st('#8d949b', 0.45));
    s += '<path d="M' + n(-Fm + 1.6) + ' 0.9H-1.6" stroke="#fff" stroke-width=".8" opacity=".9"/>';
    return s;
  })();

  // Переходник эркерной трубы (седло): плоский к раме, вогнутый по трубе
  const R = round ? (+o.size > 0 && +o.size / 2 <= a + 0.1 ? +o.size / 2 : Math.max(8, a - (o.adapter ? 6 : 0.5))) : 0;
  const saddle = (() => {
    const section=adapterProfile(o,false);
    if(section)return trace(section,section.across/2,D/2,A);
    if (!(round && o.adapter) || a - R < 1) return '';
    const r = R + 0.3, yT = Math.max(1.2, q - r * 0.86), yB = Math.min(D - 1.2, q + r * 0.86);
    const xT = a - Math.sqrt(Math.max(0, r * r - (q - yT) ** 2)), xB = a - Math.sqrt(Math.max(0, r * r - (q - yB) ** 2));
    return '<path d="M0.2 ' + n(yT) + 'H' + n(xT) + 'A' + n(r) + ' ' + n(r) + ' 0 0 0 ' + n(xB) + ' ' + n(yB) + 'H0.2z" fill="' + A + '"' + sa + '/>'
      + '<path d="M0.2 ' + n(yT) + 'h-2.4v2.4M0.2 ' + n(yB) + 'h-2.4v-2.4" fill="none" stroke="#a87a52" stroke-width=".9"/>';
  })();
  // Контуры замера (эркер/угол): продолжение наружной и внутренней плоскостей рам до пересечения
  const contour = axial && !icon && Z < 180
    ? '<path d="M0 0H' + n(a + q * ct) + '" stroke="#b5521d" stroke-width=".45" stroke-dasharray="2.2 1.4"/>'
      + '<path d="M0 ' + n(D) + 'H' + n(a - p * ct) + '" stroke="#2f6fb0" stroke-width=".45" stroke-dasharray="2.2 1.4"/>'
    : '';
  const tf = (side) => (axial
    ? 'rotate(' + n(side < 0 ? -th : th) + ' 0 ' + n(q) + ') translate(' + n(side < 0 ? -a : a) + ' 0)' + (side > 0 ? ' scale(-1 1)' : '')
    : 'translate(' + n(side < 0 ? -G / 2 : G / 2) + ' 0)' + (side > 0 ? ' scale(-1 1)' : ''));
  const place = (side) => '<g transform="' + tf(side) + '">' + frameSec + saddle + contour + '</g>';
  // Перевод точки рамы (своих координат) в общие — для границ рисунка
  const toG = (side, x, y) => {
    let X = side < 0 ? x - (axial ? a : G / 2) : -x + (axial ? a : G / 2), Y = y;
    if (!axial || !th) return [X, Y];
    const r = ((side < 0 ? -th : th) * Math.PI) / 180, dy = Y - q;
    return [X * Math.cos(r) - dy * Math.sin(r), X * Math.sin(r) + dy * Math.cos(r) + q];
  };

  // ---------- Соединитель ----------
  let c = '';
  if (profile) {
    c=trace(profile,0,round?q:D/2+profile.offset,['plate','strip'].includes(kind)?'#e5a25d':A);
  } else if (kind === 'h') {
    const t = 3, wo = Math.max(W || fout, G + 8), wi = Math.max(W || fin, G + 8), w = Math.max(G, 3);
    c += '<path d="M' + n(-wo / 2) + ' ' + (-t) + 'H' + n(wo / 2) + 'V1.6H' + n(wo / 2 - 1.4) + 'V0H' + n(w / 2) + 'V' + D + 'H' + n(wi / 2 - 1.4) + 'V' + n(D - 1.6) + 'H' + n(wi / 2) + 'V' + (D + t)
      + 'H' + n(-wi / 2) + 'V' + n(D - 1.6) + 'H' + n(-wi / 2 + 1.4) + 'V' + D + 'H' + n(-w / 2) + 'V0H' + n(-wo / 2 + 1.4) + 'V1.6H' + n(-wo / 2) + 'z" fill="' + A + '"' + sa + '/>';
    if (w > 6) c += rect(-w / 2 + 1.8, 1.8, w - 3.6, D - 3.6, ' rx="1" fill="' + inner + '"' + st('#d1b08c', 0.4)) + '<path d="M' + n(-w / 2 + 1.8) + ' ' + n(D / 2) + 'H' + n(w / 2 - 1.8) + '"' + st('#d1b08c', 0.5) + '/>';
  } else if (kind === 'plate' && W > 0) {
    // Соединительная планка: губки по лицу с двух сторон, перемычка в пазах рам
    const t = 2.2;
    c += rect(-W / 2, -t, W, t, ' rx=".8" fill="' + A + '"' + sa) + rect(-W / 2, D, W, t, ' rx=".8" fill="' + A + '"' + sa);
    if (G > 0.5) c += rect(-G / 2, 0, G, D, ' fill="' + inner + '"' + sa);
    c += rect(-W / 2, slot.y - 1.6, W, 3.2, ' rx=".6" fill="' + A + '"' + sa);
  } else if (kind === 'plate') {
    const t = 2.5;
    if (G > 0.5) c += rect(-G / 2, 0, G, D, ' fill="' + A + '"' + sa + ' opacity=".8"');
    if (fout > 0) c += rect(-fout / 2, -t, fout, t, ' rx=".8" fill="' + A + '"' + sa);
    if (fin > 0) c += rect(-fin / 2, D, fin, t, ' rx=".8" fill="' + A + '"' + sa);
    for (const x of [-Math.max(fin, 16) / 2 + 5, Math.max(fin, 16) / 2 - 5]) c += '<path d="M' + n(x) + ' ' + n(D + t) + 'v-9" stroke="#5f6a74" stroke-width="1.4"/>' + rect(x - 2, D + t, 4, 1.2, ' rx=".4" fill="#5f6a74"');
  } else if (kind === 'strip' && W > 0) {
    // Скрытый соединитель: «косточка» с зацепами в пазах обеих рам, рамы почти встык
    const h = 5.2, x = W / 2, y0 = D / 2 - h / 2;
    c += '<path d="M' + n(-x) + ' ' + n(y0) + 'H' + n(x) + 'l-1.6 ' + n(h / 2) + ' 1.6 ' + n(h / 2) + 'H' + n(-x) + 'l1.6 -' + n(h / 2) + 'z" fill="' + A + '"' + sa + '/>';
    if (G > 0.3) c += rect(-G / 2, 0, G, 2.2, ' fill="#2f3439"') + rect(-G / 2, D - 2.2, G, 2.2, ' fill="#2f3439"');
  } else if (round) {
    const cy = q;
    c += '<circle cx="0" cy="' + n(cy) + '" r="' + n(R) + '" fill="' + A + '"' + sa + '/>';
    c += '<circle cx="0" cy="' + n(cy) + '" r="' + n(R - 2.4) + '" fill="' + inner + '"' + st('#d1b08c', 0.4) + '/>';
    if (!icon || R > 12) for (let k = 0; k < 8; k++) {
      const an = (k * Math.PI) / 4 + Math.PI / 8, r1 = R - 2.4, r2 = R * 0.56;
      c += '<path d="M' + n(r1 * Math.cos(an)) + ' ' + n(cy + r1 * Math.sin(an)) + 'L' + n(r2 * Math.cos(an)) + ' ' + n(cy + r2 * Math.sin(an)) + '"' + st('#c99f72', 1.1) + '/>';
    }
    c += '<circle cx="0" cy="' + n(cy) + '" r="' + n(R * 0.56) + '" fill="' + inner + '"' + st('#c99f72', 0.9) + '/>';
    if(o.steel)c += '<circle cx="0" cy="' + n(cy) + '" r="' + n(R * 0.4) + '" fill="#fff" stroke="#7d8892" stroke-width="' + n(Math.max(1.4, R * 0.07)) + '"/>';
  } else if (square) {
    const h = Math.min(a, (+o.size || 2 * a) / 2);
    let sq = rect(-h, q - h, 2 * h, 2 * h, ' rx="1.6" fill="' + A + '"' + sa);
    sq += rect(-h + 2.4, q - h + 2.4, 2 * h - 4.8, 2 * h - 4.8, ' rx="1" fill="' + inner + '"' + st('#d1b08c', 0.4));
    if(o.steel && !['PR 5.058','355'].includes(o.sku))sq += rect(-h * 0.5, q - h * 0.5, h, h, ' fill="none" stroke="#7d8892" stroke-width="' + n(Math.max(1.4, h * 0.07)) + '"');
    sq += '<path d="M' + n(-h + 2.4) + ' ' + n(q - h + 2.4) + 'L' + n(-h * 0.5) + ' ' + n(q - h * 0.5) + 'M' + n(h - 2.4) + ' ' + n(q - h + 2.4) + 'L' + n(h * 0.5) + ' ' + n(q - h * 0.5)
      + 'M' + n(-h + 2.4) + ' ' + n(q + h - 2.4) + 'L' + n(-h * 0.5) + ' ' + n(q + h * 0.5) + 'M' + n(h - 2.4) + ' ' + n(q + h - 2.4) + 'L' + n(h * 0.5) + ' ' + n(q + h * 0.5) + '"' + st('#c99f72', 0.9) + '/>';
    c += '<g transform="rotate(' + n(-th) + ' 0 ' + n(q) + ')">' + sq + '</g>';
  } else {
    // «Лапша» / соединительный профиль без размеров: вставка на всю глубину
    const w = Math.max(G, 2);
    c += rect(-w / 2, 0, w, D, ' fill="' + A + '"' + sa);
    if (w > 6) c += '<path d="M' + n(-w / 2 + 1) + ' ' + n(D * 0.33) + 'H' + n(w / 2 - 1) + 'M' + n(-w / 2 + 1) + ' ' + n(D * 0.66) + 'H' + n(w / 2 - 1) + '"' + st('#d1b08c', 0.5) + '/>';
    if (fout > w + 0.5) c += rect(-fout / 2, -2, fout, 2, ' fill="' + A + '"' + sa);
    if (fin > w + 0.5) c += rect(-fin / 2, D, fin, 2, ' fill="' + A + '"' + sa);
  }

  if(o.steel){
    const code=profile?.part?.steel || (['PR 5.058','355'].includes(o.sku)?'655':'');
    const sizes={'208':[80,13],'643':[32,32],'655':[40,40]};
    if(sizes[code]){
      const [depth,across]=sizes[code],part=proplex(code);
      const y=axial?q:D/2+profile.offset;
      const outline=trace({part,depth,across,flip:profile?.flip},0,y,'#405a77');
      c+='<g class="joint-metal" transform="rotate('+n(square?-th:0)+' 0 '+n(y)+')">'+outline+'</g>';
    }else if(kind==='h'){
      c+=rect(-G*.33,D*.1,G*.66,D*.8,' fill="none" stroke="#405a77" stroke-width="1.5"');
    }
  }
  // ---------- Границы рисунка ----------
  const xs = [], ys = [];
  for (const side of [-1, 1]) for (const [x, y] of [[-Fw - ext, -1], [-Fw - ext, D + 1], [0, -1], [0, D + 1]]) { const [X, Y] = toG(side, x, y); xs.push(X); ys.push(Y); }
  if (round) { xs.push(-R, R); ys.push(q - R, q + R); }
  if (square) { const h = Math.min(a, (+o.size || 2 * a) / 2) * Math.SQRT2; ys.push(q - h, q + h); }
  if(profile)ys.push(D/2+profile.offset-profile.depth/2,D/2+profile.offset+profile.depth/2);
  if (kind === 'h' || kind === 'plate') ys.push(-3.5, D + 3.5);
  let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);

  if (icon) {
    const pad = 2;
    const vb = [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad];
    return '<svg viewBox="' + vb.map(n).join(' ') + '" class="pfi" aria-hidden="true">' + place(-1) + place(1) + c + '</svg>';
  }

  // ---------- Кратко, блоки друг над другом (o.turn): тот же узел, повёрнутый на 90° — рамы сверху и снизу,
  //            улица слева, помещение справа; надписи и размер зазора прямо ----------
  if (brief && o.turn && Z >= 180) {
    const Fs = 5.4 * fs, Ls = 7 * fs, rr = (v) => Math.round(v * 10) / 10;
    const tx = (x, y, t, size, color, anchor, extra = '') => '<text x="' + n(x) + '" y="' + n(y) + '" font-size="' + n(size) + '" fill="' + color + '" text-anchor="' + anchor + '"' + T + extra + '>' + t + '</text>';
    // поворот (x, y) → (y, −x): улица (y < 0) — слева, рамы — сверху и снизу
    const bx0 = minY, bx1 = maxY, by0 = -maxX, by1 = -minX;
    const dx = Math.min(bx0, 0) - 5;                       // размерная линия зазора — со стороны улицы
    const gl = G > 0.4 ? 'зазор ' + rr(G) : 'встык';
    let t = '<g transform="rotate(-90)">' + place(-1) + place(1) + c + (axial ? '<circle cx="0" cy="' + n(q) + '" r="1.1" fill="#b5521d"/>' : '') + '</g>';
    if (G > 0.4) t += '<path d="M' + n(dx - 2.5) + ' ' + n(-G / 2) + 'h5M' + n(dx - 2.5) + ' ' + n(G / 2) + 'h5M' + n(dx) + ' ' + n(-G / 2) + 'V' + n(G / 2) + '" stroke="#b5521d" stroke-width=".7"/>';
    t += tx(dx - 4, Fs * 0.36, gl, Fs, '#b5521d', 'end', ' font-weight="600"');
    const ly = (by0 - G / 2) / 2 + Ls * 0.36;               // посередине верхней рамы
    t += tx(dx - 4, ly, 'улица', Ls, '#8a7d70', 'end') + tx(bx1 + 4, ly, 'помещение', Ls, '#8a7d70', 'start');
    const left = Math.min(dx - 4 - 0.6 * Fs * gl.length, dx - 4 - 0.6 * Ls * 5) - 2, right = bx1 + 4 + 0.6 * Ls * 9 + 2;
    const vb = [left, by0 - 2, right - left, by1 - by0 + 4];
    return '<svg viewBox="' + vb.map(n).join(' ') + '" class="conn-sec" role="img" aria-label="Разрез соединения блоков друг над другом">' + t + '</svg>';
  }

  // ---------- Размеры и подписи ----------
  const F = n(5.4 * fs);
  const dim = (x1, x2, y, label, up, color = '#b5521d') => {
    if (!(x2 - x1 > 0.4)) return '';
    const ty = up ? y - (brief ? 3.8 : 2.4) : y + 1 + F;
    return '<path d="M' + n(x1) + ' ' + n(y - 2.5) + 'v5M' + n(x2) + ' ' + n(y - 2.5) + 'v5M' + n(x1) + ' ' + n(y) + 'H' + n(x2) + '" stroke="' + color + '" stroke-width="' + (brief ? '.7' : '.45') + '"/>'
      + '<text x="' + n((x1 + x2) / 2) + '" y="' + n(ty) + '" font-size="' + F + '" fill="' + color + '" text-anchor="middle"' + T + (brief ? ' font-weight="600"' : '') + '>' + label + '</text>';
  };
  let dims = '';
  const r1 = (v) => Math.round(v * 10) / 10;
  if (!axial) {
    let yt = Math.min(-8,minY-6);
    const hasW = W > 0 && (kind === 'h' || kind === 'plate' || kind === 'strip');
    if (hasW && !brief) dims += dim(-W / 2, W / 2, yt - 11, 'ширина ' + r1(W) + ' (заход по ' + r1(E) + ')', true, '#6b5a48');
    if (G > 0.4) dims += dim(-G / 2, G / 2, yt, 'зазор ' + r1(G), true);
    else dims += '<text x="0" y="' + (yt - 2) + '" font-size="' + F + '" fill="#b5521d" text-anchor="middle"' + T + '>встык</text>';
    if (!brief && !hasW && fout > 0 && Math.abs(fout - G) > 0.5) dims += dim(-fout / 2, fout / 2, yt - 11, 'лицо снаружи ' + fout, true, '#6b5a48');
    if (!brief && fin > 0 && !hasW) dims += dim(-fin / 2, fin / 2, maxY + 9, 'изнутри ' + fin, false);
    if (brief) { minY = Math.min(minY, yt - 5.8 - F); maxY = Math.max(maxY, D + 4); } else { minY = Math.min(minY, yt - 21); maxY = Math.max(maxY+17, D + 18); }
  } else {
    // ось, расстояние a, контуры замера и угол
    dims += '<circle cx="0" cy="' + n(q) + '" r="1.1" fill="#b5521d"/>';
    const [ex, ey] = toG(-1, 0, q);
    if (!brief) {
      dims += '<path d="M' + n(ex) + ' ' + n(ey) + 'L0 ' + n(q) + '" stroke="#b5521d" stroke-width=".4" stroke-dasharray="1.2 1"/>';
      dims += '<text x="' + n(ex / 2) + '" y="' + n((ey + q) / 2 - 2) + '" font-size="5" fill="#b5521d" text-anchor="middle"' + T + '>a ' + r1(a) + '</text>';
    }
    if (Z < 180) {
      const ao = toG(-1, a + q * ct, 0), ai = toG(-1, a - p * ct, D);
      // Кратко «зазор» у наружного контура — только если это и есть зазор (оси из справочника, замер по наружному контуру);
      // без осей контур на рисунке условный — число не пишем, зазор в подписи под рисунком
      const outGap = brief && ax && (o.measure || 'out') === 'out', outLbl = !brief || outGap;
      if (outLbl) dims += '<circle cx="' + n(ao[0]) + '" cy="' + n(ao[1]) + '" r="1" fill="#b5521d"/><text x="' + n(ao[0]) + '" y="' + n(ao[1] - 3) + '" font-size="' + n(5.2 * fs) + '" fill="#b5521d" text-anchor="middle"' + T + (brief ? ' font-weight="600"' : '') + '>' + (brief ? 'зазор ' + r1(G) : 'наружный контур: ' + r1(2 * (a + q * ct))) + '</text>';
      // Угол — дугой от вершины внутреннего контура (в помещении), под ним — размер по внутреннему контуру
      const Ra = 15, rad = (th * Math.PI) / 180, cx = ai[0], cy = ai[1];
      const x1 = -Ra * Math.cos(rad), y1 = cy + Ra * Math.sin(rad);
      dims += '<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="1" fill="#2f6fb0"/>';
      dims += '<path d="M' + n(cx + x1) + ' ' + n(y1) + 'A' + Ra + ' ' + Ra + ' 0 0 0 ' + n(cx - x1) + ' ' + n(y1) + '" fill="none" stroke="#b5521d" stroke-width=".6" stroke-dasharray="2 1.4"/>'
        + '<text x="' + n(cx) + '" y="' + n(cy + Ra + 8 * fs) + '" font-size="' + n(8 * fs) + '" font-weight="700" fill="#b5521d" text-anchor="middle"' + T + '>' + Z + '°</text>'
        + (brief ? '' : '<text x="' + n(cx) + '" y="' + n(cy + Ra + 16) + '" font-size="5.2" fill="#2f6fb0" text-anchor="middle"' + T + '>внутренний контур: ' + r1(Math.max(0, 2 * (a - p * ct))) + '</text>');
      minY = Math.min(minY, !outLbl ? ao[1] - 2 : brief ? ao[1] - 4 - 5.2 * fs : ao[1] - 10); maxY = Math.max(maxY, brief ? cy + Ra + 8 * fs + 2 : cy + Ra + 19);
    } else {
      dims += dim(-G / 2, G / 2, -8, 'зазор ' + r1(G), true);
      minY = Math.min(minY, brief ? -13.8 - F : -18);
    }
  }
  const L7 = 7 * fs;
  // Кратко (прямой узел): «улица» и «помещение» — слева над и под рамой, рисунок ниже и крупнее; иначе — по центру сверху и снизу
  const side = brief && !axial;
  const ulY = side ? -2.5 : minY - 4, poY = side ? D + 2 + L7 : maxY + 3 + L7;
  if (side) { minY = Math.min(minY, -L7 - 4); maxY = Math.max(maxY, poY); }
  const top = side ? minY - 2 : ulY - L7 - 1, bot = side ? maxY + 3 : poY + 4;
  const vb = [minX - 4, top, maxX - minX + 8, bot - top];
  const lx = side ? ' x="' + n(minX + 1) + '" text-anchor="start"' : ' x="0" text-anchor="middle"';
  let s = '<svg viewBox="' + vb.map(n).join(' ') + '" class="conn-sec" role="img" aria-label="Разрез соединения блоков">';
  s += '<text' + lx + ' y="' + n(ulY) + '" font-size="' + n(L7) + '" fill="#8a7d70"' + T + '>улица</text>';
  s += '<text' + lx + ' y="' + n(poY) + '" font-size="' + n(L7) + '" fill="#8a7d70"' + T + '>помещение</text>';
  s += place(-1) + place(1) + c + dims;
  return s + '</svg>';
}

/** Соединители блоков: те же разрезы, что в окне соединителя (две рамы сверху и соединитель), без подписей. */
export const CONN_ICONS = {
  strip: connSection({ kind: 'strip', gap: 2, width: 16, engage: 7, depth: 58, frame: 64, icon: true }),
  h: connSection({ kind: 'h', gap: 18, width: 45, engage: 13.5, depth: 58, frame: 64, icon: true }),
  plate: connSection({ kind: 'plate', gap: 9, width: 21, engage: 6, depth: 58, frame: 64, icon: true }),
  pipe: connSection({ kind: 'pipe', gap: 40, size: 40, depth: 58, frame: 64, icon: true }),
  bay: connSection({ kind: 'bay', angle: 135, axis: [36, 30, 28], size: 56, adapter: true, depth: 58, frame: 64, icon: true }),
  corner: connSection({ kind: 'corner', angle: 90, axis: [29, 29, 29], size: 58, depth: 58, frame: 64, icon: true }),
  adapter: wrap(frame(6, 12, 24, 16) + '<path d="M30 12h6a8 8 0 0 0 0 16h-6z" fill="url(#pfA)" stroke="#a87a52" stroke-width=".8"/>'
    + '<circle cx="44" cy="20" r="8" fill="#fbf1e4" stroke="#a87a52" stroke-width=".7" stroke-dasharray="1.6 1.2"/>'),
};

/**
 * Сам соединитель в разрезе — без рам, крупно и чётко (строки меню, карточки, справочник).
 * Как в разрезе узла: улица сверху, помещение снизу, рамы встают слева и справа.
 * Цвета — классами .cei в app.css (контур currentColor, заливка — фон темы), без полупрозрачных градиентов.
 */
const CE = (() => {
  const ring = (cx, cy, r, cls) => '<circle class="' + cls + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>';
  // Труба в разрезе: корпус, камеры (перемычки), стальная труба внутри
  const tube = (cx, cy, r, spokes) => {
    let s = ring(cx, cy, r, 'ce-b') + ring(cx, cy, +(r * 0.78).toFixed(2), 'ce-w');
    if (spokes) {
      for (let k = 0; k < 4; k++) {
        const an = Math.PI / 4 + (k * Math.PI) / 2, r1 = r * 0.78, r2 = r * 0.5;
        s += '<path class="ce-w" d="M' + (cx + r1 * Math.cos(an)).toFixed(2) + ' ' + (cy + r1 * Math.sin(an)).toFixed(2) + 'L' + (cx + r2 * Math.cos(an)).toFixed(2) + ' ' + (cy + r2 * Math.sin(an)).toFixed(2) + '"/>';
      }
      s += ring(cx, cy, +(r * 0.5).toFixed(2), 'ce-w');
    }
    return s + ring(cx, cy, +(r * 0.33).toFixed(2), 'ce-st');
  };
  // Адаптер (седло): плоский к раме, вогнутый по трубе радиуса r; ось трубы — начало координат, адаптер — вправо
  const saddle = (r, len, half) => {
    const x0 = Math.sqrt(r * r - half * half).toFixed(2);
    return '<path class="ce-a" d="M' + x0 + ' ' + (-half) + 'H' + len + 'V' + half + 'H' + x0 + 'A' + r + ' ' + r + ' 0 0 0 ' + x0 + ' ' + (-half) + 'Z"/>';
  };
  return {
    // H-профиль: полки по лицу с двух сторон (с губками), стенка с камерой между рамами
    h: '<path class="ce-b" d="M5 4.5H43V11.5H40.2V8.6H29.2V23.4H40.2V20.5H43V27.5H5V20.5H7.8V23.4H18.8V8.6H7.8V11.5H5Z"/>'
      + '<rect class="ce-w" x="21.4" y="11.4" width="5.2" height="9.2" rx="1"/>',
    // Скрытый соединитель («косточка»): полоса с замками-«ласточкиными хвостами» в пазы обеих рам
    strip: '<path class="ce-b" d="M3.5 9.5L12 13.2H36L44.5 9.5V22.5L36 18.8H12L3.5 22.5Z"/>'
      + '<path class="ce-w" d="M24 13.2V18.8"/>',
    // Соединительная планка: тонкая накладка по лицу с губками и язычком в зазор
    plate: '<path class="ce-b" d="M4 9H44V15.6H41.2V12.4H26.4V22.5Q24 25 21.6 22.5V12.4H6.8V15.6H4Z"/>',
    // Соединительная труба: камеры и стальная труба внутри
    pipe: tube(24, 16, 13.5, true),
    // Эркерная труба с адаптерами с двух сторон — рамы расходятся под углом (135°)
    bay: '<g transform="translate(24 12) rotate(22.5)">' + saddle(9.1, 18.5, 5.2) + '</g>'
      + '<g transform="translate(24 12) rotate(157.5)">' + saddle(9.1, 18.5, 5.2) + '</g>' + tube(24, 12, 8.8, false),
    // Угловой квадрат 90°: квадрат на ребре, камеры и стальной квадрат внутри
    corner: '<path class="ce-b" d="M24 2L38 16L24 30L10 16Z"/><path class="ce-w" d="M24 5.4L34.6 16L24 26.6L13.4 16Z"/>'
      + '<path class="ce-w" d="M24 5.4V9.8M34.6 16H30.2M24 26.6V22.2M13.4 16H17.8"/>'
      + '<path class="ce-s" d="M24 9.8L30.2 16L24 22.2L17.8 16Z"/><path class="ce-h" d="M24 13L27 16L24 19L21 16Z"/>',
    // Адаптер трубы: седло к раме, вогнутое по трубе (труба — пунктиром)
    adapter: '<g transform="translate(31 16) rotate(180)">' + saddle(9.1, 24, 7.5) + '</g>'
      + '<path class="ce-l" d="M7 8.5H4.6V11.6M7 23.5H4.6V20.4"/>' + ring(31, 16, 9.1, 'ce-d'),
    // Соединительный профиль без размеров: вставка на всю глубину с камерами
    insert: '<rect class="ce-b" x="18.5" y="3.5" width="11" height="25" rx="1.6"/><path class="ce-w" d="M20.6 11.6H27.4M20.6 20.4H27.4"/>',
  };
})();
const CE_CACHE = {};
/** Значок соединителя по виду; «лапша» без ширины (art.conn_width) — вставка на всю глубину. */
export function connElementIcon(kind, art) {
  // Show the actual depth and hooks, including the two lips of the joining plate.
  const s=jointProfile({kind,sku:art?.sku});
  if(s && kind==='plate'){
    const depth=art.sku==='PR 5.021'?58:70;
    return CE_CACHE[art.sku] ??= connSection({kind,sku:art.sku,depth,frame:63,frameIndex:depth===58?0:4,
      width:21,engage:depth===58?6:8,gap:depth===58?9:5,icon:true});
  }
  if(s && ['strip','h'].includes(kind)){
    const key='section-'+art.sku;
    if(CE_CACHE[key])return CE_CACHE[key];
    const scale=Math.min(44/s.depth,28/s.across);
    const paths=s.part.polys.map(poly=>poly.map(r=>{
      let d='';
      for(let i=0;i<r.length;i+=2){
        const x=24+(r[i]/s.part.w-.5)*s.depth*scale*(s.flip?-1:1);
        const y=16+(r[i+1]/s.part.h-.5)*s.across*scale;
        d+=(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2);
      }
      return d+'Z';
    }).join('')).map(d=>'<path fill-rule="evenodd" d="'+d+'"/>').join('');
    return CE_CACHE[key]='<svg viewBox="0 0 48 32" class="pfi cei" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-width=".45">'+paths+'</svg>';
  }
  let k = CE[kind] ? kind : 'insert';
  if (k === 'strip' && art && !(+art.conn_width > 0)) k = 'insert';
  return (CE_CACHE[k] ??= '<svg viewBox="0 0 48 32" class="pfi cei cei--' + k + '" aria-hidden="true">' + CE[k] + '</svg>');
}
