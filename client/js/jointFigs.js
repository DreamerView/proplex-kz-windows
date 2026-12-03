// Стыки профилей — рисунки как в техкарте: вид спереди, сечение у торца, сварной шов, соединитель (пунктир — внутри профиля), саморезы.
// Номера совпадают со схемой окна: 1 угол рамы, 2 угол створки, 3 Т-стык импоста, 4 крестовой стык, 5 порог, 6 импост в створке.

const T = 'font-family="Segoe UI, system-ui, sans-serif"';
const DEFS = '<defs>'
  + '<linearGradient id="jfW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f2f3f1"/><stop offset="1" stop-color="#dcdfdc"/></linearGradient>'
  + '<linearGradient id="jfWv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f2f3f1"/><stop offset="1" stop-color="#dcdfdc"/></linearGradient>'
  + '<linearGradient id="jfAl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9edf0"/><stop offset=".5" stop-color="#c5ccd3"/><stop offset="1" stop-color="#9ea7b0"/></linearGradient>'
  + '<linearGradient id="jfG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dceef8"/><stop offset="1" stop-color="#b2d4e8"/></linearGradient>'
  + '<pattern id="jfWeld" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#e9e3d6"/><circle cx="2" cy="2" r="1.1" fill="#cfc5b1"/></pattern>'
  + '</defs>';
const L = ' stroke="#8d949b" stroke-width=".9"';
const tag = (x, y, t, a = 'start') => '<text x="' + x + '" y="' + y + '" font-size="7.5" fill="#6f6257" text-anchor="' + a + '" ' + T + '>' + t + '</text>';
const lead = (x1, y1, x2, y2) => '<path d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" stroke="#a08870" stroke-width=".6"/>';
/** Саморез, вид сверху на шляпку (крест). */
const head = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="2.6" fill="#c9cfd5" stroke="#6f7a84" stroke-width=".6"/><path d="M' + (x - 1.4) + ' ' + y + 'h2.8M' + x + ' ' + (y - 1.4) + 'v2.8" stroke="#56606a" stroke-width=".6"/>';
/** Саморез сбоку: шляпка и стержень с резьбой (уходит внутрь — пунктир). */
const screwV = (x, y1, y2) => '<path d="M' + (x - 2.6) + ' ' + y1 + 'h5.2l-1.6 2h-2z" fill="#aeb6be" stroke="#6f7a84" stroke-width=".5"/><path d="M' + x + ' ' + (y1 + 2) + 'V' + y2 + '" stroke="#6f7a84" stroke-width="1.1" stroke-dasharray="1.4 1"/>';
const screwH = (y, x1, x2) => '<path d="M' + x1 + ' ' + (y - 2.6) + 'v5.2l2-1.6v-2z" fill="#aeb6be" stroke="#6f7a84" stroke-width=".5"/><path d="M' + (x1 + 2) + ' ' + y + 'H' + x2 + '" stroke="#6f7a84" stroke-width="1.1" stroke-dasharray="1.4 1"/>';
/** Брус спереди: лицевая сторона с фальцем (линия), горизонтальный / вертикальный. */
const barH = (x, y, w, h, o = {}) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#jfW)"' + L + '/>'
  + '<path d="M' + x + ' ' + (y + h * (o.r || 0.7)) + 'h' + w + '" stroke="#c9ced3" stroke-width=".7"/>';
const barV = (x, y, w, h, o = {}) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#jfWv)"' + L + '/>'
  + '<path d="M' + (x + w * (o.r || 0.7)) + ' ' + y + 'v' + h + '" stroke="#c9ced3" stroke-width=".7"/>';
/** Соединитель внутри профиля — пунктир. */
const hidden = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="#f6efe3" fill-opacity=".6" stroke="#a87a52" stroke-width=".9" stroke-dasharray="2.2 1.4"/>';
const svg = (body, vb = '0 0 120 90') => '<svg viewBox="' + vb + '" class="jf" aria-hidden="true">' + DEFS + body + '</svg>';

/** Угол на ус 45°: брусья, шов по диагонали с наплывом, припуск на сварку. */
function corner(sash) {
  const w = sash ? 20 : 24;
  let s = '<path d="M12 10H112V' + (10 + w) + 'H' + (12 + w) + 'V84H12Z" fill="url(#jfW)"' + L + '/>';
  s += '<path d="M' + (12 + w) + ' ' + (10 + w) + 'L12 10" stroke="#8d949b" stroke-width=".9"/>';
  s += '<path d="M' + (12 + w * 0.7) + ' ' + (10 + w * 0.7) + 'H112M' + (12 + w * 0.7) + ' ' + (10 + w * 0.7) + 'V84" stroke="#c9ced3" stroke-width=".7"/>';
  // Наплыв сварки: зачищенный шов по диагонали
  s += '<path d="M10.5 8.5L' + (13.5 + w) + ' ' + (11.5 + w) + '" stroke="url(#jfWeld)" stroke-width="3.4" stroke-linecap="round"/>';
  s += '<path d="M10.5 8.5L' + (13.5 + w) + ' ' + (11.5 + w) + '" stroke="#b3a68f" stroke-width=".5"/>';
  if (sash) s += '<path d="M' + (12 + w) + ' 84V' + (10 + w) + 'H112" fill="none" stroke="#3d4349" stroke-width="1.6"/>' + tag(70, 46, 'уплотнитель') + lead(70, 43, 60, 31.5);
  s += tag(58, 62, 'сварной шов 45°') + lead(58, 59, 26, 24);
  s += '<path d="M96 6h14" stroke="#7a6d60" stroke-width=".6"/><path d="M110 4v4M96 4v4" stroke="#7a6d60" stroke-width=".6"/>' + tag(103, 4, '+ припуск', 'middle');
  return svg(s);
}

export const JOINT_DETAIL = {
  corner_frame: corner(false),
  corner_sash: corner(true),
  // Т-стык механический: импост 90°, соединитель внутри, прокладка на торце, 2 самореза через раму
  t_mech: svg(barH(6, 10, 108, 24) + barV(48, 34, 24, 50)
    + '<rect x="48" y="34" width="24" height="2.2" fill="#3d4349"/>'
    + hidden(51, 30, 18, 22)
    + screwV(55, 6, 44) + screwV(65, 6, 44)
    + tag(80, 58, 'соединитель') + lead(80, 55, 69, 46)
    + tag(80, 70, 'прокладка') + lead(80, 67, 72, 35.5)
    + tag(20, 50, 'рез 90°') + lead(30, 47, 47, 36)),
  // Т-стык сварной: V-рез торца импоста, шов
  t_weld: svg(barH(6, 10, 108, 24) + '<path d="M48 84V40L60 34L72 40V84Z" fill="url(#jfWv)"' + L + '/>'
    + '<path d="M64.8 34v50" stroke="#c9ced3" stroke-width=".7"/>'
    + '<path d="M47 40.5L60 34L73 40.5" fill="none" stroke="url(#jfWeld)" stroke-width="3.2" stroke-linejoin="round"/><path d="M47 40.5L60 34L73 40.5" fill="none" stroke="#b3a68f" stroke-width=".5"/>'
    + tag(80, 60, 'V-рез, сварка') + lead(80, 57, 69, 39)),
  // Крестовой: сквозной импост, два импоста с двух сторон, крестовой соединитель, 4 самореза
  cross: svg(barH(6, 33, 108, 22) + barV(49, 6, 22, 27) + barV(49, 55, 22, 30)
    + '<rect x="49" y="31" width="22" height="2" fill="#3d4349"/><rect x="49" y="55" width="22" height="2" fill="#3d4349"/>'
    + hidden(52, 24, 16, 40)
    + head(55, 44) + head(65, 44) + head(55, 38) + head(65, 50)
    + tag(80, 18, 'крестовой соединитель') + lead(80, 21, 66, 26)),
  // Порог: стойка рамы 90° снизу стоит на алюминиевом пороге, соединитель порога, 2 самореза снизу
  threshold: svg(barV(16, 6, 24, 62) + '<rect x="16" y="68" width="98" height="13" rx="1.5" fill="url(#jfAl)" stroke="#7b858f" stroke-width=".8"/>'
    + '<path d="M40 72h74M40 76h74" stroke="#eef1f4" stroke-width=".7"/>'
    + hidden(19, 50, 18, 24)
    + '<path d="M25.4 86v-6h5.2v6z" fill="#aeb6be" stroke="#6f7a84" stroke-width=".5"/><path d="M28 80V56" stroke="#6f7a84" stroke-width="1.1" stroke-dasharray="1.4 1"/>'
    + tag(46, 40, 'соединитель порога') + lead(46, 43, 36, 54)
    + tag(70, 62, 'алюминиевый порог') + lead(80, 64, 80, 70)
    + tag(46, 22, 'стойка: 90° снизу')),
  // Импост в створке: створка вокруг, импост, соединители с обеих сторон, саморезы с торцов створки
  sash_mullion: svg('<path d="M8 8h104v76H8z M24 24v44h72V24z" fill="url(#jfW)" fill-rule="evenodd"' + L + '/>'
    + '<rect x="24" y="24" width="72" height="17" fill="url(#jfG)" stroke="#7fa8c4" stroke-width=".6"/><rect x="24" y="51" width="72" height="17" fill="url(#jfG)" stroke="#7fa8c4" stroke-width=".6"/>'
    + barH(24, 41, 72, 10) + hidden(24, 42, 9, 8) + hidden(87, 42, 9, 8)
    + screwH(46, 3, 29) + '<path d="M117 43.4v5.2l-2-1.6v-2z" fill="#aeb6be" stroke="#6f7a84" stroke-width=".5"/><path d="M115 46H91" stroke="#6f7a84" stroke-width="1.1" stroke-dasharray="1.4 1"/>'
    + tag(60, 80.5, 'створка', 'middle') + tag(60, 38, 'импост в створке', 'middle')),
};

/** Схема окна: рама, импост, фрамуга, открывающаяся створка; номера — где стык. Счётчик — в подписи. */
export const JOINT_MAP = (() => {
  const mark = (x, y, n) => '<circle cx="' + x + '" cy="' + y + '" r="7" fill="#fff" stroke="#b5521d" stroke-width="1.3"/><text x="' + x + '" y="' + (y + 3.3) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#b5521d" ' + T + '>' + n + '</text>';
  const dot = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="2.6" fill="#b5521d"/>';
  let s = '<svg viewBox="0 0 260 214" class="jf-map" role="img" aria-label="Где стыки на окне">' + DEFS;
  // Рама (12) — на ус
  s += '<path d="M20 12H240V202H20Z M32 24V190H228V24Z" fill="url(#jfW)" fill-rule="evenodd"' + L + '/>';
  s += '<path d="M20 12L32 24M240 12L228 24M20 202L32 190M240 202L228 190" stroke="#b3a68f" stroke-width="1.4"/>';
  // Импост вертикальный и фрамуга слева
  s += '<rect x="122" y="24" width="10" height="166" fill="url(#jfWv)"' + L + '/>';
  s += '<rect x="32" y="82" width="90" height="9" fill="url(#jfW)"' + L + '/>';
  // Стекло
  s += '<rect x="35" y="27" width="84" height="52" fill="url(#jfG)"/><rect x="35" y="94" width="84" height="93" fill="url(#jfG)"/>';
  // Створка (на ус) с остеклением
  s += '<path d="M136 28H224V186H136Z M147 39V175H213V39Z" fill="url(#jfW)" fill-rule="evenodd" stroke="#8d949b" stroke-width=".9"/>';
  s += '<path d="M136 28L147 39M224 28L213 39M136 186L147 175M224 186L213 175" stroke="#b3a68f" stroke-width="1.2"/>';
  s += '<rect x="147" y="39" width="66" height="136" fill="url(#jfG)"/>';
  s += '<path d="M213 107h-4" stroke="#6f7a84" stroke-width="3" stroke-linecap="round"/><path d="M147 39L213 107L147 175" fill="none" stroke="#9aa7b2" stroke-width=".7" stroke-dasharray="3 2"/>';
  // Отметки: 1 — углы рамы, 2 — углы створки, 3 — Т-стыки импоста и фрамуги
  s += mark(14, 8, 1) + dot(240, 12) + dot(20, 202) + dot(240, 202);
  s += mark(232, 22, 2) + dot(136, 28) + dot(136, 186) + dot(224, 186);
  s += mark(127, 12, 3) + mark(127, 202, 3) + mark(26, 86.5, 3) + mark(122, 86.5, 3);
  return s + '</svg>';
})();

/**
 * Штапик в фальце (разрез): упор рамы снаружи, уплотнитель, стеклопакет толщиной t, уплотнитель, штапик.
 * Чем толще стеклопакет — тем тоньше штапик при той же глубине профиля.
 */
export function beadSvg(t, depth = 70) {
  const k = 104 / Math.max(depth, 40);
  const x0 = 12, gx = x0 + 3, gw = Math.max(4, t * k), bx = gx + gw + 3, bw = Math.max(4, 116 - bx);
  let s = '<svg viewBox="0 0 120 64" class="bead-fig" aria-hidden="true">' + DEFS;
  s += '<path d="M2 42H118V62H2Z" fill="url(#jfW)"' + L + '/><path d="M2 52h116" stroke="#c9ced3" stroke-width=".7"/>';
  s += '<path d="M2 10H' + x0 + 'V42H2Z" fill="url(#jfW)"' + L + '/>';
  s += '<rect x="' + x0 + '" y="16" width="3" height="7" rx="1" fill="#3d4349"/>';
  s += '<rect x="' + gx + '" y="4" width="' + gw.toFixed(1) + '" height="38" fill="url(#jfG)" stroke="#7fa8c4" stroke-width=".7"/>';
  if (gw > 14) s += '<rect x="' + (gx + 3.5) + '" y="34" width="' + (gw - 7).toFixed(1) + '" height="8" fill="#b8bfc6" stroke="#8d949b" stroke-width=".5"/>';
  s += '<rect x="' + (bx - 3) + '" y="16" width="3" height="7" rx="1" fill="#3d4349"/>';
  s += '<path d="M' + bx + ' 14H' + (bx + bw - 4).toFixed(1) + 'Q' + (bx + bw).toFixed(1) + ' 14 ' + (bx + bw).toFixed(1) + ' 20V42H' + (bx + 4) + 'V38H' + bx + 'Z" fill="#fff8ef" stroke="#a87a52" stroke-width=".9"/>';
  s += '<text x="' + (gx + gw / 2).toFixed(1) + '" y="30" text-anchor="middle" font-size="8" font-weight="700" fill="#3f6f96" ' + T + '>' + t + '</text>';
  return s + '</svg>';
}
