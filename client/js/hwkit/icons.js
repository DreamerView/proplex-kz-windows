// Картинки фурнитуры (SVG-строки для v-html): варианты комплектации, узлы створки, открывания.
// Цвет — currentColor, заливка — полупрозрачная, поэтому иконки работают на любом фоне и в выбранной плитке.

import { vhsPhoto } from './vhs.js';
import { partIcon, keeperLook, agbLook } from './parts.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const svg = (body) => '<svg viewBox="0 0 48 48" class="hwi" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
const F = ' fill="currentColor" fill-opacity=".18"';
const txt = (x, y, t, size = 11) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + size + '" font-weight="700" fill="currentColor" stroke="none">' + esc(t) + '</text>';

// ---------- узлы створки: «живые» детали ----------
// Рисунки как у настоящей фурнитуры: оцинкованная сталь с бликом, грибковые цапфы, винты, белый пластик ручек и накладок.
// Градиенты — один раз на страницу (невидимый SVG в body), иконки ссылаются на них по id.
const DEFS = '<defs>'
  + '<linearGradient id="hwSV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfcfd"/><stop offset=".38" stop-color="#dfe4e9"/><stop offset=".72" stop-color="#a6afb9"/><stop offset="1" stop-color="#c9cfd6"/></linearGradient>'
  + '<linearGradient id="hwSH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c3c9d0"/><stop offset=".3" stop-color="#fbfcfd"/><stop offset=".62" stop-color="#d3d9df"/><stop offset="1" stop-color="#9ba5b0"/></linearGradient>'
  + '<radialGradient id="hwCam" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#dce1e6"/><stop offset="1" stop-color="#7b8590"/></radialGradient>'
  + '<linearGradient id="hwW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f1f0ec"/><stop offset="1" stop-color="#d9d7d0"/></linearGradient>'
  + '<linearGradient id="hwD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6c7580"/><stop offset="1" stop-color="#363c44"/></linearGradient>'
  + '<linearGradient id="hwSD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".45" stop-color="#cfd5dc"/><stop offset=".8" stop-color="#9aa4ae"/><stop offset="1" stop-color="#bcc3ca"/></linearGradient>'
  + '<linearGradient id="hwKn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f99a4"/><stop offset=".35" stop-color="#f6f8fa"/><stop offset=".7" stop-color="#c2c9d1"/><stop offset="1" stop-color="#7d8792"/></linearGradient>'
  + '</defs>';
(function defsOnce() {
  if (typeof document === 'undefined' || document.getElementById('hw-defs')) return;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.id = 'hw-defs';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('width', '0');
  el.setAttribute('height', '0');
  el.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  el.innerHTML = DEFS;
  (document.body || document.documentElement).appendChild(el);
})();

const real = (body) => '<svg viewBox="0 0 48 48" class="hwi hwi--real" aria-hidden="true">'
  + '<ellipse cx="24" cy="45.5" rx="17" ry="1.8" fill="#000" opacity=".08"/>' + body + '</svg>';
const ST = ' stroke="#717b86" stroke-width=".8"';
/** Стальная планка: v — вертикальная (блик вдоль), h — горизонтальная. */
const vbar = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (w / 2) + '" fill="url(#hwSH)"' + ST + '/>'
  + '<path d="M' + (x + w * 0.32) + ' ' + (y + w / 2) + 'v' + (h - w) + '" stroke="#fff" stroke-opacity=".8" stroke-width=".9" stroke-linecap="round"/>';
const hbar = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (h / 2) + '" fill="url(#hwSV)"' + ST + '/>'
  + '<path d="M' + (x + h / 2) + ' ' + (y + h * 0.3) + 'h' + (w - h) + '" stroke="#fff" stroke-opacity=".85" stroke-width=".9" stroke-linecap="round"/>';
/** Грибковая цапфа (вид сверху): шляпка с бликом и тенью. */
const cam = (x, y, r = 3.4) => '<circle cx="' + (x + 0.6) + '" cy="' + (y + 0.9) + '" r="' + r + '" fill="#000" opacity=".18"/>'
  + '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#hwCam)" stroke="#66707b" stroke-width=".7"/>'
  + '<circle cx="' + (x + r * 0.16) + '" cy="' + (y + r * 0.1) + '" r="' + (r * 0.5) + '" fill="#aab3bc" stroke="#66707b" stroke-width=".4"/>'
  + '<path d="M' + (x + r * 0.16 - r * 0.28) + ' ' + (y + r * 0.1) + 'h' + (r * 0.56) + '" stroke="#3d444c" stroke-width="' + Math.max(0.5, r * 0.17).toFixed(2) + '" stroke-linecap="round"/>';
/** Винт под крестовую отвёртку. */
const screw = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="1.55" fill="#4f5761"/>'
  + '<path d="M' + (x - 0.9) + ' ' + y + 'h1.8M' + x + ' ' + (y - 0.9) + 'v1.8" stroke="#c9d0d7" stroke-width=".45"/>';
/** Тяга с прорезью (видна внутри планки). */
const slotV = (x, y, h) => '<rect x="' + (x - 1) + '" y="' + y + '" width="2" height="' + h + '" rx="1" fill="#5d6670" opacity=".55"/>';
const slotH = (x, y, w) => '<rect x="' + x + '" y="' + (y - 1) + '" width="' + w + '" height="2" rx="1" fill="#5d6670" opacity=".55"/>';

// ---------- варианты комплектации (параметры набора) ----------
// Как настоящие детали: сталь с бликом, цапфы в разрезе и сверху, белые накладки петель, профиль ПВХ в разрезе.
const WIN = '<rect x="6" y="5" width="36" height="38" rx="2"/><rect x="11" y="10" width="26" height="28" rx="1"' + F + '/>';
const COLORS = { B: '#ffffff', K: '#7a4a2b', A: '#3b4149', BLACK: '#121212', W: '#ffffff', S: '#c0c4ca', G: '#c9a44c' };
const dimV = (x, y1, y2, t) => '<path d="M' + x + ' ' + y1 + 'V' + y2 + 'M' + (x - 2) + ' ' + y1 + 'h4M' + (x - 2) + ' ' + y2 + 'h4" stroke="#8a6a52" stroke-width=".8"/>'
  + '<text x="' + (x + 2.5) + '" y="' + ((y1 + y2) / 2 + 3) + '" font-size="8.5" font-weight="700" fill="#8a4b26">' + t + '</text>';
/** Цилиндр в лёгкой перспективе: тело (нижняя дуга видна) и верхний торец. */
const cyl = (cx, yb, yt, rx, ry, fill = 'url(#hwKn)', topFill = 'url(#hwCam)') =>
  '<path d="M' + (cx - rx) + ' ' + yb + 'V' + yt + 'h' + (2 * rx) + 'V' + yb + 'A' + rx + ' ' + ry + ' 0 0 1 ' + (cx - rx) + ' ' + yb + 'z" fill="' + fill + '" stroke="#5f6974" stroke-width=".7"/>'
  + '<ellipse cx="' + cx + '" cy="' + yt + '" rx="' + rx + '" ry="' + ry + '" fill="' + topFill + '" stroke="#5f6974" stroke-width=".6"/>';
/** Кольцевая канавка на цилиндре (передняя половина). */
const ring = (cx, y, rx, ry) => '<path d="M' + (cx - rx) + ' ' + y + 'A' + rx + ' ' + ry + ' 0 0 0 ' + (cx + rx) + ' ' + y + '" fill="none" stroke="#56606b" stroke-width=".8" opacity=".75"/>'
  + '<path d="M' + (cx - rx) + ' ' + (y + 0.9) + 'A' + rx + ' ' + ry + ' 0 0 0 ' + (cx + rx) + ' ' + (y + 0.9) + '" fill="none" stroke="#fff" stroke-width=".5" opacity=".7"/>';
/** Эксцентрик на торце цапфы: смещённая шайба со шлицем под шестигранник — им регулируют прижим. */
const ecc = (cx, y, rx) => '<ellipse cx="' + (cx + rx * 0.22) + '" cy="' + y + '" rx="' + (rx * 0.5) + '" ry="' + (rx * 0.19) + '" fill="#8e98a3" stroke="#5f6974" stroke-width=".45"/>'
  + '<path d="M' + (cx + rx * 0.22 - rx * 0.24) + ' ' + y + 'h' + (rx * 0.48) + '" stroke="#3d444c" stroke-width=".9" stroke-linecap="round"/>'
  + '<circle cx="' + (cx - rx * 0.55) + '" cy="' + (y - 0.15) + '" r=".55" fill="#b5521d"/>';
/**
 * Цапфа на планке привода (вид сбоку в перспективе), как на фото в каталоге:
 * ролик — цилиндр с вращающейся втулкой (11 или 8 мм над планкой), грибок — ножка с конусом и шляпкой (антивзлом).
 */
const camSide = (h, mush) => {
  const cx = 24, yb = 32.6, yt = yb - h;
  const bar = '<path d="M4 34.2l3.4-3.3h37.4L44 34.2z" fill="#eef1f4" stroke="#8d97a2" stroke-width=".6"/>'
    + '<rect x="4" y="34.2" width="40" height="7" rx="1.2" fill="url(#hwSV)" stroke="#717b86" stroke-width=".7"/>'
    + '<path d="M7 36.6h34" stroke="#fff" stroke-width=".8" opacity=".85"/>'
    + '<path d="M9.5 32.6h7M31.5 32.6h7" stroke="#5d6670" stroke-width="1.3" stroke-linecap="round" opacity=".5"/>'
    + '<ellipse cx="12" cy="32.6" rx="1.7" ry=".75" fill="#4f5761"/><ellipse cx="36" cy="32.6" rx="1.7" ry=".75" fill="#4f5761"/>'
    + '<ellipse cx="' + cx + '" cy="' + (yb + 0.5) + '" rx="7.5" ry="2" fill="#000" opacity=".16"/>';
  if (mush) {
    const yh = yt + 4.6;
    return bar + cyl(cx, yb, yh + 3.6, 3, 1.1, 'url(#hwKn)', '#9aa3ad')
      + '<path d="M' + (cx - 3) + ' ' + (yh + 3.8) + 'L' + (cx - 7) + ' ' + yh + 'h14L' + (cx + 3) + ' ' + (yh + 3.8) + 'A3 1.1 0 0 1 ' + (cx - 3) + ' ' + (yh + 3.8) + 'z" fill="url(#hwKn)" stroke="#5f6974" stroke-width=".7"/>'
      + cyl(cx, yh, yt, 7, 2.3) + ecc(cx, yt, 7)
      + '<path d="M' + (cx - 5.4) + ' ' + (yt + 1.2) + 'v' + (yh - yt - 0.6) + '" stroke="#fff" stroke-width=".9" opacity=".85"/>';
  }
  const rx = 5.6;
  return bar + cyl(cx, yb, yt, rx, 1.9)
    + ring(cx, yt + h * 0.3, rx, 1.9) + ring(cx, yb - h * 0.22, rx, 1.9)
    + '<path d="M' + (cx - rx + 1.5) + ' ' + (yt + 1.6) + 'v' + (h - 2.6) + '" stroke="#fff" stroke-width="1.1" opacity=".85" stroke-linecap="round"/>'
    + ecc(cx, yt, rx);
};
/** Накладка петли (белый пластик или цвет). */
const capV = (x, y, w, h, fill = 'url(#hwW)') => '<rect x="' + (x + 0.6) + '" y="' + (y + 0.9) + '" width="' + w + '" height="' + h + '" rx="' + (w / 2) + '" fill="#000" opacity=".12"/>'
  + '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (w / 2) + '" fill="' + fill + '" stroke="#b6b2a9" stroke-width=".8"/>'
  + '<path d="M' + (x + w * 0.3) + ' ' + (y + w / 2) + 'v' + (h - w) + '" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".85"/>';
const no = '<circle cx="38" cy="10" r="6.5" fill="#fff" stroke="#b0533f" stroke-width="1.2"/><path d="M35 7l6 6M41 7l-6 6" stroke="#b0533f" stroke-width="1.5" stroke-linecap="round"/>';
const yes = '<circle cx="38" cy="10" r="6.5" fill="#fff" stroke="#4b8a64" stroke-width="1.2"/><path d="M35 10l2.2 2.2L41.5 8" fill="none" stroke="#4b8a64" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
const shield = '<path d="M38 3.5l5 2v4.2c0 3.2-2.2 5.4-5 6.6-2.8-1.2-5-3.4-5-6.6V5.5z" fill="#fbede3" stroke="#b5521d" stroke-width="1"/><path d="M36 9.6l1.6 1.6 2.8-3" fill="none" stroke="#b5521d" stroke-width="1.2" stroke-linecap="round"/>';
/** Бейдж с текстом в правом верхнем углу — ширина по тексту. */
const kg = (t) => {
  const w = Math.max(18, Math.round(String(t).length * 4.3 + 5)), x = 46.5 - w;
  return '<rect x="' + x + '" y="2" width="' + w + '" height="11" rx="5.5" fill="#fbede3" stroke="#e2c0a4" stroke-width=".7"/><text x="' + (x + w / 2) + '" y="10.3" text-anchor="middle" font-size="7.5" font-weight="700" fill="#8a4b26">' + esc(t) + '</text>';
};
/** Накладка петли крупно: белый пластик, скруглённый прямоугольник с тенью и бликом. */
const cap = (x, y, w, h, r = 3.5) => '<rect x="' + (x + 0.7) + '" y="' + (y + 1) + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="#000" opacity=".13"/>'
  + '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="url(#hwW)" stroke="#aba69c" stroke-width=".8"/>'
  + '<path d="M' + (x + 2.3) + ' ' + (y + r) + 'v' + (h - 2 * r) + '" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>';
/** Петля, как её видно из комнаты: накладка на створке, стальная ось, накладка на раме. */
const hinge = (x, w, y = 4, h1 = 15, h2 = 21) => {
  const cx = x + w / 2, py = y + h1 - 1.5;
  return cap(x, py + 5.5, w, h2)
    + '<rect x="' + (cx - 3.4) + '" y="' + py + '" width="6.8" height="7" rx="1.2" fill="url(#hwSH)" stroke="#6f7983" stroke-width=".7"/>'
    + '<path d="M' + (cx - 3.4) + ' ' + (py + 3.5) + 'h6.8" stroke="#5d6670" stroke-width=".6"/>'
    + cap(x, y, w, h1, 4);
};
/** Микролифт: колодка с роликом на планке створки и пластиковая горка на раме — ролик заезжает на неё и поддерживает створку. */
const lift = hbar(4, 16.5, 40, 6.5)
  + '<rect x="23" y="22" width="12" height="6" rx="1.4" fill="url(#hwD)"/>'
  + '<circle cx="29" cy="30.5" r="3.6" fill="url(#hwCam)" stroke="#66707b" stroke-width=".7"/><circle cx="29" cy="30.5" r="1.2" fill="#5d6670"/>'
  + '<path d="M13 43.5l8.5-9H42v9z" fill="url(#hwW)" stroke="#aba69c" stroke-width=".8" stroke-linejoin="round"/>'
  + screw(31, 39.5) + screw(38, 39.5);
/** Средний прижим: планка с цапфой на створке, ответная планка с зацепом на раме; скрытый — всё в фальце (пунктиром). */
const midLock = (dash) => {
  const d = dash ? ' stroke-dasharray="2.2 1.6" opacity=".7"' : '';
  return '<rect x="3" y="39" width="42" height="5" rx="1" fill="url(#hwW)" stroke="#b9bdc2" stroke-width=".7"/>'
    + '<path d="M12 28h24v8a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2z" fill="url(#hwSV)" stroke="#6f7983" stroke-width=".8"' + d + '/>'
    + '<rect x="19" y="28" width="10" height="3.6" rx="1" fill="url(#hwD)"' + (dash ? ' opacity=".7"' : '') + '/>'
    + (dash ? '' : screw(15.5, 34) + screw(32.5, 34))
    + '<rect x="4" y="15" width="40" height="6.5" rx="3.25" fill="url(#hwSV)" stroke="#717b86" stroke-width=".8"' + d + '/>'
    + '<path d="M7 17h34" stroke="#fff" stroke-width=".9" stroke-opacity=".85" stroke-linecap="round"/>'
    + cam(24, 24, 3.2);
};
/** Поворотная створка: белый ПВХ со стеклом, ручка; запирающие цапфы — по периметру. */
const sashT = (cams) => '<rect x="8" y="4" width="32" height="40" rx="2" fill="url(#hwW)" stroke="#b9bdc2" stroke-width=".8"/>'
  + '<rect x="13" y="9" width="22" height="30" fill="#e3f0f9" stroke="#c9ccd0" stroke-width=".8"/><path d="M17 34L30 13" stroke="#fff" stroke-width="2" opacity=".7"/>'
  + '<rect x="36.6" y="7" width="2.4" height="34" rx="1.2" fill="url(#hwSH)" stroke="#8d97a2" stroke-width=".4"/>'
  + cams.map(([x, y]) => cam(x, y, 2.3)).join('')
  + '<rect x="34.3" y="19" width="6.4" height="9" rx="2.2" fill="url(#hwW)" stroke="#aba69c" stroke-width=".7"/><rect x="36" y="24.5" width="3" height="13" rx="1.5" fill="url(#hwW)" stroke="#aba69c" stroke-width=".7"/>';

const PARAM = {
  cam: {
    11: real(camSide(19, false) + dimV(37, 13.6, 32.6, '11')),
    8: real(camSide(12.5, false) + dimV(37, 20.1, 32.6, '8')),
    v: real(camSide(17, true) + shield),
  },
  hinges: {
    std: real(hinge(17, 14)),
    strong: real(hinge(7, 19, 5, 15, 22) + kg('130 кг')),
    // Фальцевая SF: стальной уголок в фальце с осью, без накладок
    falz: real('<path d="M15 4.5h9v29h17v9.5H15z" fill="url(#hwSH)" stroke="#6f7983" stroke-width=".8" stroke-linejoin="round"/>'
      + '<path d="M17.6 6.5v34.5h21.5" fill="none" stroke="#fff" stroke-width=".9" stroke-opacity=".75"/>'
      + screw(19.5, 10) + screw(19.5, 20) + screw(36, 38.3) + cyl(29.5, 33.5, 26.5, 2.8, 1)),
    // Скрытые: две стальные планки и ножничные рычаги между ними — снаружи их не видно
    hidden: real('<rect x="7" y="5" width="9" height="37" rx="2" fill="url(#hwSH)" stroke="#6f7983" stroke-width=".8"/>'
      + '<rect x="32" y="5" width="9" height="37" rx="2" fill="url(#hwSH)" stroke="#6f7983" stroke-width=".8"/>'
      + '<path d="M11.5 15L36.5 31M11.5 31L36.5 15" stroke="#5f6974" stroke-width="4.4" stroke-linecap="round"/>'
      + '<path d="M11.5 15L36.5 31M11.5 31L36.5 15" stroke="url(#hwSV)" stroke-width="3" stroke-linecap="round"/>'
      + [[11.5, 15], [36.5, 31], [11.5, 31], [36.5, 15], [24, 23]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="1.5" fill="#4f5761"/>').join('')
      + screw(11.5, 8.5) + screw(11.5, 38) + screw(36.5, 8.5) + screw(36.5, 38)),
  },
  bottom: {
    // Шпингалет откидной: стальной корпус, белый откидной рычаг, засов выходит в раму
    latch: real(hbar(4, 21, 33, 8)
      + '<rect x="36" y="22.5" width="9" height="5" rx="1.6" fill="url(#hwKn)" stroke="#5f6974" stroke-width=".7"/>'
      + '<rect x="11.7" y="15.7" width="19" height="13" rx="3.5" fill="#000" opacity=".12"/>'
      + '<rect x="11" y="15" width="19" height="13" rx="3.5" fill="url(#hwW)" stroke="#aba69c" stroke-width=".8"/>'
      + '<path d="M14.5 19.5h12M14.5 22.5h12" stroke="#d2cdc3" stroke-width=".8" stroke-linecap="round"/><circle cx="14" cy="25" r="1.1" fill="#9aa3ad"/>'
      + screw(7.5, 25) + screw(33.5, 25)),
    // Угловая передача: стальной уголок огибает угол створки, цапфы на обоих плечах
    corner: real('<path d="M31 4h7v29a7 7 0 0 1-7 7H4v-7h27z" fill="url(#hwSD)" stroke="#6f7983" stroke-width=".8" stroke-linejoin="round"/>'
      + '<path d="M33 6v26.5M6 35h24.5" stroke="#fff" stroke-width=".9" stroke-opacity=".75" stroke-linecap="round"/>'
      + '<path d="M34.5 30.5a4 4 0 0 1-4 4" fill="none" stroke="#4f5761" stroke-width="1.1"/>'
      + cam(34.5, 11, 3.2) + cam(11, 36.5, 3.2) + screw(34.5, 22) + screw(21, 36.5)),
  },
  turn: {
    simple: real(sashT([[37.8, 10], [37.8, 40.5]])),
    improved: real(sashT([[37.8, 10], [37.8, 40.5], [19, 6.5], [29, 6.5], [19, 41.5], [29, 41.5]])),
  },
  lift: {
    auto: real(lift + kg('от 60')),
    yes: real(lift + yes),
    no: real(lift + no),
  },
  mid: {
    auto: real(midLock(false) + kg('по шир.')),
    ps: real(midLock(true)),
    no: real(midLock(false) + no),
  },
  press: {
    // Прижим эксцентриком: метка по центру — обычный, сдвинута — усиленный (зима)
    n: real('<circle cx="24" cy="24" r="15" fill="url(#hwCam)" stroke="#66707b" stroke-width=".9"/><circle cx="24" cy="24" r="5" fill="url(#hwD)"/><path d="M21.5 24h5M24 21.5v5" stroke="#c9d0d7" stroke-width="1"/><circle cx="24" cy="12.5" r="1.8" fill="#b5521d"/>'),
    s: real('<circle cx="24" cy="24" r="15" fill="url(#hwCam)" stroke="#66707b" stroke-width=".9"/><circle cx="27" cy="22" r="5" fill="url(#hwD)"/><path d="M24.5 22h5M27 19.5v5" stroke="#c9d0d7" stroke-width="1"/><circle cx="35" cy="14" r="1.8" fill="#b5521d"/>'
      + '<path d="M10 33a16 16 0 0 0 8 6" fill="none" stroke="#8a6a52" stroke-width="1.2"/><path d="M18 39l-3.2.6 1.6-2.8" fill="#8a6a52"/>'),
  },
};
// Ось паза: ПВХ-профиль в разрезе, европаз, планка фурнитуры; размер — ось от фальца
const axis = (v) => '<path d="M3 14h16v-6h10v6h16v26H3z" fill="url(#hwW)" stroke="#b9bdc2" stroke-width=".8"/><path d="M8 20v16M40 20v16M3 28h42" stroke="#d6d9dc" stroke-width=".7"/>'
  + '<rect x="19" y="8" width="10" height="5" fill="url(#hwSV)" stroke="#717b86" stroke-width=".6"/>'
  + '<path d="M3 4h21M3 2v4M24 2v4" stroke="#8a6a52" stroke-width=".8"/><text x="13.5" y="11" text-anchor="middle" font-size="8.5" font-weight="700" fill="#8a4b26">' + esc(v) + '</text>';
// Цвет накладок: накладка петли этого цвета
const swatch = (k) => capV(17, 4, 14, 38, COLORS[String(k).toUpperCase()] || '#999') + '<circle cx="24" cy="40" r="1.6" fill="#000" opacity=".15"/>';

/** Картинка значения параметра; незнакомое — плитка с подписью. */
export function paramIcon(code, val, label = '') {
  const p = PARAM[code];
  if (p && p[val]) return p[val];
  if (code === 'axis') return real(axis(val));
  if (code === 'cover' || code === 'color') return real(swatch(val));
  const t = String(label || val).replace(/\s*\(.*$/, '');
  return svg('<rect x="5" y="11" width="38" height="26" rx="6"' + F + '/>' + txt(24, 28.5, t.length > 6 ? t.slice(0, 5) + '…' : t, t.length > 3 ? 9 : 12));
}

// ---------- открывания ----------
/** Схема открывания (вид изнутри): треугольник — вершиной к петлям. Дверь — высокая створка; пассивная — со штульпом, без ручки. */
export function openingIcon(kind, hand = 'L') {
  const r = hand === 'R';
  if (String(kind).startsWith('door')) {
    const pas = kind === 'door_passive';
    const tri = r ? '<path d="M15 7l18 17-18 17" stroke-dasharray="3 2"/>' : '<path d="M33 7L15 24l18 17" stroke-dasharray="3 2"/>';
    const knob = pas ? '<rect x="' + (r ? 10 : 34) + '" y="5" width="4" height="38" rx="1" fill="currentColor" fill-opacity=".45" stroke="none"/>'
      : '<rect x="' + (r ? 13 : 32) + '" y="22" width="3.5" height="8" rx="1" fill="currentColor"/>';
    return svg('<rect x="10" y="3" width="28" height="42" rx="2"/><rect x="14" y="7" width="20" height="34" rx="1"' + F + '/>' + tri + knob);
  }
  const turn = r ? '<path d="M11 10l26 14-26 14" stroke-dasharray="3 2"/>' : '<path d="M37 10L11 24l26 14" stroke-dasharray="3 2"/>';
  const tilt = '<path d="M11 10l13 28 13-28" stroke-dasharray="3 2"/>';
  const handle = kind === 'tilt' ? '<rect x="21" y="7" width="6" height="4" rx="1" fill="currentColor"/>'
    : '<rect x="' + (r ? 9 : 35) + '" y="21" width="4" height="7" rx="1" fill="currentColor"/>';
  return svg(WIN + (kind === 'turn' ? turn : kind === 'tilt' ? tilt : turn + tilt) + handle);
}
/** Сторона петель (вид изнутри). */
export function handIcon(hand) {
  const x = hand === 'R' ? 37 : 11;
  return svg(WIN + '<rect x="' + (x - 3) + '" y="11" width="6" height="7" rx="2" fill="currentColor"/><rect x="' + (x - 3) + '" y="30" width="6" height="7" rx="2" fill="currentColor"/>'
    + '<rect x="' + (hand === 'R' ? 13 : 31) + '" y="21" width="4" height="7" rx="1" fill="currentColor"/>');
}
export const mountIcon = (m) => svg(m === 'frame'
  ? '<rect x="5" y="5" width="38" height="38" rx="2" stroke-width="6" opacity=".75"/><rect x="14" y="14" width="20" height="20" rx="1" opacity=".35"/>'
  : '<rect x="5" y="5" width="38" height="38" rx="2" opacity=".35"/><rect x="12" y="12" width="24" height="24" rx="1" stroke-width="5" opacity=".75"/>');

const SLOT = {
  // Привод: длинная планка, редуктор под ручку с квадратом, цапфы сверху и снизу
  drive: vbar(20, 2, 8, 42) + slotV(24, 6, 10) + slotV(24, 32, 10)
    + '<rect x="16.5" y="17" width="15" height="14" rx="2.6" fill="url(#hwSH)"' + ST + '/>'
    + '<rect x="19.5" y="20" width="9" height="8" rx="1.6" fill="url(#hwD)"/>'
    + '<rect x="22.1" y="22.1" width="3.8" height="3.8" fill="#c8ced4" transform="rotate(45 24 24)"/>'
    + cam(24, 7) + cam(24, 39) + screw(24, 14) + screw(24, 34),
  // Угловая передача: изогнутая планка, цапфа у угла
  corner: '<path d="M13 5h8v23a7 7 0 0 0 7 7h15v8H28A15 15 0 0 1 13 28z" fill="url(#hwSH)"' + ST + '/>'
    + '<path d="M15.6 8v19.5a12.4 12.4 0 0 0 12.4 12.4H41" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".9" stroke-linecap="round"/>'
    + '<path d="M17 9v18a10.5 10.5 0 0 0 10.5 10.5H40" fill="none" stroke="#5d6670" stroke-opacity=".45" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="7 4"/>'
    // гибкая стальная лента на повороте — тёмная
    + '<path d="M17.2 26a10.5 10.5 0 0 0 10 11.4" fill="none" stroke="#363c44" stroke-width="2.6" stroke-linecap="round"/>'
    + cam(17, 11) + cam(36, 39, 3) + screw(17, 20) + screw(27, 39),
  // Низ створки: планка с ригелем вниз
  bolt: hbar(5, 12, 38, 8) + slotH(10, 16, 18) + '<rect x="30" y="19" width="5" height="18" rx="2" fill="url(#hwSH)"' + ST + '/>'
    + cam(32.5, 37, 3.1) + screw(11, 16) + screw(24, 16),
  // Ножницы: верхняя планка, рычаг, заклёпки
  scissors: hbar(3, 6, 42, 7) + '<path d="M9 11L33 31" stroke="#8a94a0" stroke-width="5.4" stroke-linecap="round"/>'
    + '<path d="M9 11L33 31" stroke="url(#hwSV)" stroke-width="4" stroke-linecap="round"/>'
    + '<path d="M30 11L22 24" stroke="#8a94a0" stroke-width="4.4" stroke-linecap="round"/><path d="M30 11L22 24" stroke="#e6eaee" stroke-width="3" stroke-linecap="round"/>'
    + '<circle cx="9" cy="10.5" r="2.4" fill="url(#hwCam)" stroke="#66707b" stroke-width=".6"/><circle cx="22.4" cy="22.8" r="2" fill="url(#hwCam)" stroke="#66707b" stroke-width=".6"/>'
    + '<rect x="30" y="28" width="12" height="7" rx="2.5" fill="url(#hwSV)"' + ST + '/>' + cam(40, 9.5, 2.8) + screw(18, 9.5),
  // Задний прижим: планка на стороне петель с цапфой и кронштейном
  scissors_drive: '<rect x="15" y="3" width="18" height="6" rx="2" fill="url(#hwSV)"' + ST + '/>' + vbar(20, 6, 8, 37) + slotV(24, 14, 22) + cam(24, 30) + screw(24, 12) + screw(24, 40),
  // Удлинитель: планка с замком-зацепом на конце
  ext: vbar(20, 9, 8, 35) + '<path d="M21 3h6v7h-1.6v-2.4h-2.8V10H21z" fill="url(#hwD)"/>' + slotV(24, 16, 18) + cam(24, 30) + screw(24, 39),
  // Доп. привод: горизонтальная тяга с двумя цапфами
  aux_drive: hbar(3, 19, 42, 9) + slotH(9, 23.5, 30) + cam(13, 23.5) + cam(35, 23.5) + screw(24, 23.5),
  // Средний запор: тяга с одной цапфой
  mid_lock: hbar(3, 19, 42, 9) + slotH(9, 23.5, 30) + cam(24, 23.5) + screw(9, 23.5) + screw(39, 23.5),
  // Средний прижим: уголок с цапфой
  mid_press: '<rect x="10" y="12" width="17" height="24" rx="3" fill="url(#hwSH)"' + ST + '/>' + '<path d="M13 15v18" stroke="#fff" stroke-opacity=".8" stroke-width=".9"/>'
    + '<rect x="26" y="19" width="12" height="10" rx="3" fill="url(#hwSV)"' + ST + '/>' + cam(34, 24) + screw(18.5, 17) + screw(18.5, 31),
  // Штульп: две планки с цапфами
  v_lock: vbar(11, 3, 8, 40) + vbar(29, 3, 8, 40) + cam(15, 9) + cam(15, 37) + cam(33, 23) + screw(15, 23) + screw(33, 11) + screw(33, 35),
  // Микролифт: колодка с наклонной площадкой и роликом
  microlift: '<rect x="6" y="28" width="30" height="8" rx="2.5" fill="url(#hwSV)"' + ST + '/>'
    + '<path d="M11 28l18-10v10z" fill="url(#hwSH)"' + ST + '/>'
    + '<circle cx="36" cy="22" r="5.2" fill="url(#hwD)"/><circle cx="35" cy="20.8" r="1.8" fill="#9aa3ad" opacity=".6"/>' + screw(12, 32) + screw(30, 32),
  // Верхняя петля: рамная часть и плечо створки с осью
  hinge_top: '<rect x="7" y="9" width="11" height="30" rx="2.5" fill="url(#hwSH)"' + ST + '/>'
    + hbar(13, 7, 30, 9) + '<circle cx="17.5" cy="11.5" r="4" fill="url(#hwKn)" stroke="#66707b" stroke-width=".7"/><circle cx="17.5" cy="11.5" r="1.3" fill="#5d6670"/>'
    + screw(12.5, 24) + screw(12.5, 33) + screw(37, 11.5),
  // Нижняя петля: угловой шарнир на створке (L-пластина) и опора на раме с осью и регулировкой по высоте
  hinge_bottom: '<path d="M22 5h7v27h15v7H24.5a2.5 2.5 0 0 1-2.5-2.5z" fill="url(#hwSH)"' + ST + '/>'
    + '<path d="M24.5 8v25.5H42" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".9" stroke-linecap="round"/>'
    + '<rect x="6" y="25" width="14" height="17" rx="2.6" fill="url(#hwSV)"' + ST + '/>'
    + '<rect x="17" y="29" width="8" height="7" rx="1.5" fill="url(#hwKn)" stroke="#66707b" stroke-width=".7"/>'
    + '<circle cx="13" cy="36.5" r="2.7" fill="url(#hwD)"/><path d="M11.7 35.2l2.6 2.6M14.3 35.2l-2.6 2.6" stroke="#aeb6be" stroke-width=".6"/>'
    + screw(25.5, 11) + screw(25.5, 22) + screw(36, 35.5) + screw(13, 29),
  // Средняя петля
  hinge_mid: '<rect x="6" y="15" width="15" height="18" rx="2.5" fill="url(#hwSH)"' + ST + '/>'
    + '<rect x="27" y="15" width="15" height="18" rx="2.5" fill="url(#hwSH)"' + ST + '/>'
    + '<rect x="19" y="10" width="10" height="28" rx="5" fill="url(#hwKn)" stroke="#66707b" stroke-width=".8"/>' + screw(13.5, 24) + screw(34.5, 24),
  // Накладка петли: белый пластик
  cover: '<rect x="15" y="4" width="18" height="38" rx="9" fill="url(#hwW)" stroke="#bdbab2" stroke-width=".9"/>'
    + '<path d="M19 11v22" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/><path d="M30 12v20" stroke="#cfccc4" stroke-width="1" stroke-linecap="round"/>',
  // Зацеп на раме (ответная планка): пластина с крюком под цапфу
  striker: '<rect x="9" y="13" width="28" height="22" rx="3" fill="url(#hwSV)"' + ST + '/>'
    + '<path d="M22 17h11a7 7 0 0 1 0 14H22v-4h10.5a3 3 0 0 0 0-6H22z" fill="url(#hwD)"/>'
    + screw(14, 18) + screw(14, 30) + cam(36.5, 24, 2.6),
  // Цилиндр (личинка): корпус-«ключик» с вращающимся сердечником и кулачком
  cylinder: '<path d="M10 17a7 7 0 0 1 14 0v4h14v6H24v4a7 7 0 0 1-14 0z" fill="url(#hwSV)"' + ST + '/>'
    + '<circle cx="17" cy="17" r="4.2" fill="url(#hwSH)" stroke="#66707b" stroke-width=".7"/><rect x="16.2" y="13.6" width="1.6" height="5.2" rx=".6" fill="#363c44"/>'
    + '<path d="M28 27v6h4v-6" fill="url(#hwD)"/>' + screw(34, 24),
  // Дверная петля: две карты на оси (бочонок)
  door_hinge: '<rect x="6" y="12" width="15" height="24" rx="2.5" fill="url(#hwSH)"' + ST + '/>'
    + '<rect x="27" y="12" width="15" height="24" rx="2.5" fill="url(#hwSH)"' + ST + '/>'
    + '<rect x="19" y="5" width="10" height="38" rx="5" fill="url(#hwKn)" stroke="#66707b" stroke-width=".8"/><path d="M19.5 24h9" stroke="#66707b" stroke-width=".7"/>'
    + screw(13.5, 18) + screw(13.5, 30) + screw(34.5, 18) + screw(34.5, 30),
  // Доводчик: корпус и рычаг с коленом
  closer: '<rect x="4" y="16" width="26" height="12" rx="4" fill="url(#hwSV)"' + ST + '/>'
    + '<path d="M24 22l9-9 10 6" fill="none" stroke="#8a94a0" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M24 22l9-9 10 6" fill="none" stroke="#e6eaee" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<circle cx="24" cy="22" r="2.6" fill="url(#hwCam)" stroke="#66707b" stroke-width=".6"/>' + screw(9, 22) + screw(17, 22),
  // Ручка: белая розетка и рычаг
  handle: '<rect x="16" y="3" width="16" height="22" rx="8" fill="url(#hwW)" stroke="#bdbab2" stroke-width=".9"/>'
    + '<rect x="20.6" y="11" width="7.8" height="34" rx="3.9" fill="#000" opacity=".1"/>'
    + '<rect x="20" y="10" width="8" height="34" rx="4" fill="url(#hwW)" stroke="#bdbab2" stroke-width=".9"/>'
    + '<circle cx="24" cy="14" r="4.6" fill="url(#hwW)" stroke="#c8c5bd" stroke-width=".8"/><circle cx="24" cy="14" r="1.6" fill="#e2e0da"/>'
    + '<path d="M22.2 20v20" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>',
  // Дополнительно: коробочка с деталями
  extra: '<path d="M8 17l16-8 16 8v18l-16 8-16-8z" fill="url(#hwSV)"' + ST + '/><path d="M8 17l16 8 16-8M24 25v18" fill="none" stroke="#717b86" stroke-width=".8"/>'
    + cam(24, 15, 2.6) + screw(16, 30) + screw(32, 30),
};
/** Значок узла: рисунок самой детали (parts.js); узлам без рисунка — схематичный значок. */
export const slotIcon = (slot) => partIcon(slot) || real(SLOT[String(slot).split(':')[0]] || SLOT.extra);
/** Откидной зацеп (XZSP, ZVO — «Зацеп откидной…»), а не периметральный. */
export const isTiltKeeper = (sku, name) => /^(XZSP|ZVO)/i.test(sku || '') || /зацеп\s+откидн/i.test(name || '');
/** Ключ рисунка строки комплекта: петли и прижим — рамная или створочная часть, зацеп — откидной или периметральный. */
export const kitIconKey = (r) => {
  if (/^(hinge_|mid_press|microlift)/.test(r.slot || '')) return r.slot + ':' + (r.mount === 'frame' ? 'frame' : 'sash');
  if (r.slot === 'striker' && isTiltKeeper(r.sku, r.name)) return 'striker:tilt';
  // AGB: своя противовзломная ответная планка и заглушка винтов к ней
  if (r.slot === 'striker' && keeperLook(r.sku)) return 'striker:' + keeperLook(r.sku);
  return r.slot || 'extra';
};
/** Значок строки комплекта — та же деталь, что на схеме сборки (у AGB ARTech — свои: ножницы на створке и на раме, опора, штифт, накладки, DSS…). */
export const kitIcon = (r) => {
  const pic = vhsPhoto(r.sku);
  return pic ? '<svg class="hwi" viewBox="0 0 48 48"><title>'+pic.kind+'</title><image width="48" height="48" href="'+pic.src+'"/></svg>'
    : slotIcon(agbLook(r.sku) ? 'agb:' + agbLook(r.sku) : kitIconKey(r));
};

/** Узлы створки: понятное название, что это, где на створке, по какому размеру подбирается. */
export const SLOT_INFO = {
  drive: { name: 'Привод', side: 'handle', dim: 'h', about: 'Механизм на стороне ручки: ручка двигает тягу, цапфы прижимают створку к раме. Длина подбирается по высоте створки (FFH).' },
  corner: { name: 'Угловые передачи', side: 'corner_th', dim: '', about: 'Передают движение тяги за угол — на верх и низ створки, добавляют цапфы в углах.' },
  bolt: { name: 'Низ створки', side: 'corner_bh', dim: 'w', about: 'Шпингалет или передача внизу со стороны ручки — держит нижний угол, когда створка откинута.' },
  scissors: { name: 'Ножницы', side: 'top', dim: 'w', about: 'Верхний механизм у петли: держит створку при откидывании. Подбираются по ширине створки (FFB).' },
  scissors_drive: { name: 'Задний прижим', side: 'hinge', dim: 'h', about: 'Привод ножниц на стороне петель с цапфой — прижимает высокую створку со стороны петель.' },
  ext: { name: 'Удлинители', side: 'handle', dim: 'h', about: 'Добавляют длину тяги и цапфы, когда створка больше, чем покрывает привод.' },
  aux_drive: { name: 'Доп. привод', side: 'top', dim: 'w', about: 'Дополнительная тяга с цапфами на верх или низ створки.' },
  mid_lock: { name: 'Средний запор', side: 'bottom', dim: 'w', about: 'Промежуточная тяга с цапфой на длинной стороне створки.' },
  mid_press: { name: 'Средний прижим', side: 'hinge', dim: 'h', about: 'Прижим на стороне петель ниже ручки — между ней и нижней петлёй, чтобы низ не продувало.' },
  v_lock: { name: 'Штульп', side: 'handle', dim: 'h', about: 'Запирание второй (пассивной) створки штульпового окна.' },
  microlift: { name: 'Микролифт', side: 'handle', dim: '', about: 'Приподнимает тяжёлую створку при закрывании, чтобы она не провисала и не цеплялась.' },
  hinge_top: { name: 'Верхняя петля', side: 'hinge', dim: '', about: 'Петля вверху стороны петель: на раме и на створке, к ней крепятся ножницы.' },
  hinge_bottom: { name: 'Нижняя петля', side: 'hinge', dim: '', about: 'Несёт вес створки — подбирается по массе.' },
  hinge_mid: { name: 'Средняя петля', side: 'hinge', dim: '', about: 'Дополнительная петля для высоких и тяжёлых створок.' },
  cover: { name: 'Накладки петель', side: 'hinge', dim: '', about: 'Декоративные крышки на петли — по цвету.' },
  striker: { name: 'Зацепы на раме', side: 'handle', dim: '', about: 'Ответные планки на раме — по одной на каждую цапфу. Зависят от профиля.', mount: 'frame' },
  handle: { name: 'Ручка', side: 'handle', dim: '', about: 'Оконная ручка.' },
  extra: { name: 'Дополнительно', side: 'handle', dim: '', about: 'Микропроветривание, ограничитель, детский замок, балконная защёлка — по опциям клиента.' },
  // Дверь
  cylinder: { name: 'Цилиндр', side: 'handle', dim: '', about: 'Баррель замка: ключ–ключ, ключ–барашек, противовзломный. Размер снаружи / внутри (30/35…) — по толщине двери.' },
  door_hinge: { name: 'Дверные петли', side: 'hinge', dim: 'h', about: 'Петли двери: накладные, усиленные, скрытые. Сколько — по высоте и массе створки (3 или 4).' },
  closer: { name: 'Доводчик', side: 'top', dim: '', about: 'Доводчик двери — ставится, если у изделия отмечен «Доводчик» (условие «closer»).' },
};
/** Те же узлы у двери: другие названия и пояснения. */
export const DOOR_SLOT_INFO = {
  drive: { name: 'Замок (привод)', side: 'handle', dim: 'h', about: 'Многозапорный привод с замком: по дорнмассу, межосевому, ригелю и высоте створки по фальцу (FFH). На пассивную створку — только если она отмечена.' },
  handle: { name: 'Гарнитур (ручки)', side: 'handle', dim: '', about: 'Нажимной гарнитур, ручка-скоба, ручка-кноб. На пассивную створку — только если она отмечена.' },
  striker: { name: 'Ответные планки', side: 'handle', dim: '', about: 'На раме (у штульповой двери — на пассивной створке): под защёлку, ригель и запорные точки замка.', mount: 'frame' },
  extra: { name: 'Дополнительно', side: 'handle', dim: '', about: 'Порог, доборы, защёлка, ограничитель, глазок — по опциям клиента или всегда.' },
};
