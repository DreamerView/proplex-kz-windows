// Картинки фурнитуры (SVG-строки для v-html): варианты комплектации, узлы створки, открывания.
// Цвет — currentColor, заливка — полупрозрачная, поэтому иконки работают на любом фоне и в выбранной плитке.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const svg = (body) => '<svg viewBox="0 0 48 48" class="hwi" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
const F = ' fill="currentColor" fill-opacity=".18"';
const txt = (x, y, t, size = 11) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + size + '" font-weight="700" fill="currentColor" stroke="none">' + esc(t) + '</text>';
const cross = '<path d="M8 8l32 32" stroke-width="2.6" opacity=".8"/>';

// ---------- варианты комплектации (параметры набора) ----------
const HINGE = (o = {}) => '<rect x="6" y="14" width="11" height="20" rx="1.5"' + (o.dash ? ' stroke-dasharray="3 3"' : '') + '/>'
  + '<rect x="' + (o.wide ? 18.5 : 20) + '" y="9" width="' + (o.wide ? 11 : 8) + '" height="30" rx="4"' + F + (o.dash ? ' stroke-dasharray="3 3"' : '') + (o.wide ? ' stroke-width="3"' : '') + '/>'
  + '<rect x="31" y="14" width="11" height="20" rx="1.5"' + (o.dash ? ' stroke-dasharray="3 3"' : '') + '/>';
const WIN = '<rect x="6" y="5" width="36" height="38" rx="2"/><rect x="11" y="10" width="26" height="28" rx="1"' + F + '/>';
const COLORS = { B: '#ffffff', K: '#7a4a2b', A: '#3b4149', BLACK: '#121212', W: '#ffffff', S: '#c0c4ca', G: '#c9a44c' };

const PARAM = {
  cam: {
    11: '<rect x="5" y="33" width="38" height="7" rx="2"/><rect x="18" y="8" width="12" height="25" rx="6"' + F + '/><path d="M18 14h12" opacity=".5"/>',
    8: '<rect x="5" y="33" width="38" height="7" rx="2"/><rect x="19" y="17" width="10" height="16" rx="5"' + F + '/>',
    v: '<rect x="5" y="33" width="38" height="7" rx="2"/><rect x="21" y="20" width="6" height="13"/><path d="M13 21c1-9 21-9 22 0z"' + F + '/><path d="M36 9l4 2v4c0 3-2 5-4 6-2-1-4-3-4-6v-4z" stroke-width="1.6"/>',
  },
  hinges: {
    std: HINGE(),
    strong: HINGE({ wide: true }) + txt(24, 47, '130', 9),
    falz: '<path d="M6 8h18v32h18"/><rect x="17" y="24" width="7" height="16" rx="3.5"' + F + '/><path d="M24 34h10"/>',
    hidden: HINGE({ dash: true }) + '<path d="M38 6l-4 4M10 42l4-4" opacity=".6"/>',
  },
  bottom: {
    latch: '<path d="M41 5v31H7"/><rect x="25" y="32" width="11" height="11" rx="2"' + F + '/><path d="M30.5 38v6"/>',
    corner: '<path d="M41 5v31H7"/><path d="M35 12v18H17" stroke-width="6" opacity=".75"/><circle cx="35" cy="17" r="2.6" fill="currentColor"/><circle cx="22" cy="30" r="2.6" fill="currentColor"/>',
  },
  turn: {
    simple: WIN + '<path d="M37 10L11 24l26 14" stroke-dasharray="3 2"/><rect x="31" y="21" width="4" height="7" rx="1" fill="currentColor"/>',
    improved: WIN + '<path d="M37 10L11 24l26 14" stroke-dasharray="3 2"/><circle cx="35" cy="12" r="2.6" fill="currentColor"/><circle cx="35" cy="36" r="2.6" fill="currentColor"/><circle cx="28" cy="36" r="2.6" fill="currentColor"/>',
  },
  lift: {
    auto: '<path d="M6 28h36"/><path d="M26 40l14-10H26z"' + F + '/>' + txt(14, 20, '60+', 10),
    yes: '<path d="M6 28h36"/><path d="M26 40l14-10H26z"' + F + '/><path d="M33 22v-12m-4 4l4-4 4 4"/>',
    no: '<path d="M6 28h36"/><path d="M26 40l14-10H26z"' + F + '/>' + cross,
  },
  mid: {
    auto: '<path d="M12 5v38"/><rect x="14" y="18" width="12" height="12" rx="2"' + F + '/><path d="M30 24h10m-4-4l4 4-4 4"/>',
    ps: '<path d="M12 5v38"/><rect x="14" y="18" width="12" height="12" rx="2" stroke-dasharray="3 2"/><path d="M30 24h10m-4-4l4 4-4 4"/>',
    no: '<path d="M12 5v38"/><rect x="14" y="18" width="12" height="12" rx="2"/>' + cross,
  },
  press: {
    n: '<path d="M8 12h32M8 36h32"/><path d="M24 14l-5 4 10 4-10 4 10 4-5 4"/>',
    s: '<path d="M8 12h32M8 30h32"/><path d="M24 14l-5 3 10 3-10 3 5 3"/><path d="M40 38H28m4-4l-4 4 4 4" />',
  },
};
// ось паза: сечение профиля с размером
const axis = (v) => '<path d="M5 12h13v14h12V12h13"/><path d="M18 34h12m-12-3v6m12-3v-3m0 6v-3"/>' + txt(24, 47, v, 10);
const swatch = (k) => '<circle cx="24" cy="24" r="15" fill="' + (COLORS[String(k).toUpperCase()] || '#999') + '" stroke="#8a94a3"/><path d="M14 18c4-4 10-5 14-3" stroke="#fff" opacity=".5"/>';

/** Картинка значения параметра; незнакомое — плитка с подписью. */
export function paramIcon(code, val, label = '') {
  const p = PARAM[code];
  if (p && p[val]) return svg(p[val]);
  if (code === 'axis') return svg(axis(val));
  if (code === 'cover' || code === 'color') return svg(swatch(val));
  const t = String(label || val).replace(/\s*\(.*$/, '');
  return svg('<rect x="5" y="11" width="38" height="26" rx="6"' + F + '/>' + txt(24, 28.5, t.length > 6 ? t.slice(0, 5) + '…' : t, t.length > 3 ? 9 : 12));
}

// ---------- открывания ----------
/** Схема открывания (вид изнутри): треугольник — вершиной к петлям. */
export function openingIcon(kind, hand = 'L') {
  const r = hand === 'R';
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

// ---------- узлы створки ----------
const SLOT = {
  drive: '<rect x="20" y="4" width="8" height="40" rx="3"' + F + '/><circle cx="24" cy="11" r="2.5" fill="currentColor"/><circle cx="24" cy="37" r="2.5" fill="currentColor"/><path d="M28 22h9v8"/>',
  corner: '<path d="M12 8v28h28" stroke-width="7" opacity=".7"/><circle cx="12" cy="14" r="2.5" fill="currentColor"/>',
  bolt: '<path d="M6 12h36"/><rect x="19" y="14" width="10" height="18" rx="2"' + F + '/><path d="M24 34v8m-4-4l4 4 4-4"/>',
  scissors: '<path d="M5 9h38"/><path d="M9 10l22 22h10" stroke-width="3.2"/><path d="M27 10l-9 14" stroke-width="3.2"/><circle cx="41" cy="32" r="2.5" fill="currentColor"/>',
  scissors_drive: '<rect x="20" y="6" width="8" height="36" rx="3"' + F + '/><circle cx="24" cy="15" r="2.5" fill="currentColor"/><path d="M10 6v36" opacity=".5"/>',
  ext: '<rect x="20" y="10" width="8" height="32" rx="3"' + F + '/><path d="M24 2v8M20 6h8" stroke-width="2.6"/><circle cx="24" cy="30" r="2.5" fill="currentColor"/>',
  aux_drive: '<rect x="4" y="20" width="40" height="8" rx="3"' + F + '/><circle cx="14" cy="24" r="2.5" fill="currentColor"/><circle cx="34" cy="24" r="2.5" fill="currentColor"/>',
  mid_lock: '<rect x="4" y="20" width="40" height="8" rx="3"' + F + '/><circle cx="24" cy="24" r="3" fill="currentColor"/>',
  mid_press: '<path d="M12 4v40"/><rect x="14" y="17" width="12" height="14" rx="2"' + F + '/><path d="M30 24h10m-4-4l4 4-4 4"/>',
  v_lock: '<rect x="13" y="4" width="8" height="40" rx="3"' + F + '/><rect x="27" y="4" width="8" height="40" rx="3"/>',
  microlift: '<path d="M6 24h36"/><path d="M26 38l14-11H26z"' + F + '/><path d="M14 18V8m-4 4l4-4 4 4"/>',
  hinge_top: HINGE() + '<path d="M24 1v5" opacity=".6"/>',
  hinge_bottom: HINGE() + '<path d="M18 44h12" stroke-width="3"/>',
  hinge_mid: HINGE({ dash: true }),
  cover: '<rect x="15" y="6" width="18" height="36" rx="9"' + F + '/><path d="M19 14h10" opacity=".6"/>',
  striker: '<path d="M12 6v36"/><path d="M12 16h15a7 7 0 0 1 0 14H12"' + F + '/>',
  handle: '<rect x="17" y="5" width="14" height="16" rx="5"' + F + '/><path d="M24 21v21" stroke-width="5"/>',
  extra: '<circle cx="24" cy="24" r="17"' + F + '/><path d="M24 15v18M15 24h18" stroke-width="2.8"/>',
};
export const slotIcon = (slot) => svg(SLOT[slot] || SLOT.extra);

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
  mid_press: { name: 'Средний прижим', side: 'hinge', dim: 'h', about: 'Прижим в середине стороны петель — чтобы высокая створка не отходила.' },
  v_lock: { name: 'Штульп', side: 'handle', dim: 'h', about: 'Запирание второй (пассивной) створки штульпового окна.' },
  microlift: { name: 'Микролифт', side: 'handle', dim: '', about: 'Приподнимает тяжёлую створку при закрывании, чтобы она не провисала и не цеплялась.' },
  hinge_top: { name: 'Верхняя петля', side: 'hinge', dim: '', about: 'Петля вверху стороны петель: на раме и на створке, к ней крепятся ножницы.' },
  hinge_bottom: { name: 'Нижняя петля', side: 'hinge', dim: '', about: 'Несёт вес створки — подбирается по массе.' },
  hinge_mid: { name: 'Средняя петля', side: 'hinge', dim: '', about: 'Дополнительная петля для высоких и тяжёлых створок.' },
  cover: { name: 'Накладки петель', side: 'hinge', dim: '', about: 'Декоративные крышки на петли — по цвету.' },
  striker: { name: 'Зацепы на раме', side: 'handle', dim: '', about: 'Ответные планки на раме — по одной на каждую цапфу. Зависят от профиля.', mount: 'frame' },
  handle: { name: 'Ручка', side: 'handle', dim: '', about: 'Оконная ручка.' },
  extra: { name: 'Дополнительно', side: 'handle', dim: '', about: 'Микропроветривание, ограничитель, детский замок, балконная защёлка — по опциям клиента.' },
};
