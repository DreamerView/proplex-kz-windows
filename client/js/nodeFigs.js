// Узлы примыкания окна к стене — инженерные разрезы для справочника и конструктора.
// Номера в кружках совпадают с номерами позиций (1 подоконник, 2 отлив, 3 панель откоса, 4 стартовый профиль, 5 F-профиль, 6 утеплитель).

const T = 'font-family="Segoe UI, system-ui, sans-serif"';
const num = (x, y, n, tx, ty) => '<path d="M' + tx + ' ' + ty + 'L' + x + ' ' + y + '" stroke="#8a6a52" stroke-width=".8"/><circle cx="' + tx + '" cy="' + ty + '" r="1.6" fill="#8a6a52"/>'
  + '<circle cx="' + x + '" cy="' + y + '" r="8" fill="#fff" stroke="#b5521d" stroke-width="1.2"/><text x="' + x + '" y="' + (y + 3.6) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#b5521d" ' + T + '>' + n + '</text>';
const label = (x, y, t, anchor = 'start') => '<text x="' + x + '" y="' + y + '" font-size="9" fill="#6f6257" text-anchor="' + anchor + '" ' + T + '>' + t + '</text>';
const defs = (p) => '<defs>'
  + '<pattern id="' + p + 'Brick" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#f1e6da"/><path d="M0 0v7" stroke="#d8c4ae" stroke-width="1.6"/></pattern>'
  + '<pattern id="' + p + 'Foam" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f6e7b2"/><circle cx="2" cy="2" r=".9" fill="#e4cd7c"/><circle cx="5" cy="4.5" r=".7" fill="#e4cd7c"/></pattern>'
  + '<pattern id="' + p + 'Wool" width="8" height="5" patternUnits="userSpaceOnUse"><rect width="8" height="5" fill="#eef0d8"/><path d="M0 2.5q2-2 4 0t4 0" fill="none" stroke="#c9cc95" stroke-width=".8"/></pattern>'
  + '<linearGradient id="' + p + 'Pvc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3e5e2"/></linearGradient>'
  + '<linearGradient id="' + p + 'Steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#aab3bc"/><stop offset=".45" stop-color="#eef1f4"/><stop offset="1" stop-color="#8f99a3"/></linearGradient>'
  + '<linearGradient id="' + p + 'Glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d6ebf7"/><stop offset="1" stop-color="#a9cde4"/></linearGradient>'
  + '</defs>';
const pvc = (p) => 'fill="url(#' + p + 'Pvc)" stroke="#8d949b" stroke-width=".9"';

/** Откос: горизонтальный разрез по боковой стороне проёма (вид сверху). Улица — сверху, помещение — снизу. */
export const SLOPE_PLAN = (() => {
  const p = 'nfa';
  let s = '<svg viewBox="0 0 340 226" class="node-fig" role="img" aria-label="Разрез откоса">' + defs(p);
  s += label(250, 16, 'улица', 'middle') + label(250, 222, 'помещение', 'middle');
  // Стена с четвертью: снаружи проём уже (четверть закрывает край рамы)
  s += '<path d="M0 22H130V64H104V202H0Z" fill="url(#' + p + 'Brick)" stroke="#bfa58b" stroke-width="1"/>';
  s += '<path d="M0 202H104" stroke="#d9cbbb" stroke-width="3"/>';
  // Монтажная пена между стеной и рамой
  s += '<rect x="104" y="64" width="12" height="46" fill="url(#' + p + 'Foam)"/>';
  // Рама: камеры и армирование
  s += '<rect x="116" y="64" width="46" height="46" rx="2" ' + pvc(p) + '/>';
  s += '<path d="M131 66v42M147 66v42M118 80h42M118 96h42" stroke="#c4c9ce" stroke-width=".8"/>';
  s += '<path d="M133 82v12h12V82" fill="none" stroke="#7b858f" stroke-width="2.2"/>';
  // Стеклопакет и штапик
  s += '<rect x="154" y="78" width="186" height="18" fill="url(#' + p + 'Glass)" stroke="#7fa8c4" stroke-width=".8"/><path d="M154 81h186M154 93h186" stroke="#fff" stroke-width=".6" opacity=".7"/>';
  s += '<rect x="148" y="96" width="14" height="12" rx="1.5" ' + pvc(p) + '/>';
  s += '<rect x="157" y="74" width="5" height="3" fill="#3d4349"/><rect x="157" y="97" width="5" height="3" fill="#3d4349"/>';
  // 6 — утеплитель за панелью, 3 — панель откоса, 4 — стартовый профиль у рамы, 5 — F-профиль на углу
  s += '<rect x="104" y="110" width="14" height="88" fill="url(#' + p + 'Wool)" stroke="#c9cc95" stroke-width=".6"/>';
  s += '<rect x="118" y="114" width="6" height="84" ' + pvc(p) + '/><path d="M121 118v76" stroke="#d3d7da" stroke-width=".6" stroke-dasharray="3 2"/>';
  s += '<path d="M115 110h12v9h-1.6v-6.6h-8.8v6.6H115z" fill="#fff" stroke="#6f7a84" stroke-width=".8"/>';
  s += '<path d="M78 202h50v3H78zM115.5 192h2v10h-2zM124.5 190h2.5v12h-2.5z" fill="#fff" stroke="#6f7a84" stroke-width=".8"/>';
  // Выноски
  s += num(214, 150, 3, 124, 150) + num(214, 118, 4, 126, 114) + num(70, 150, 6, 110, 150) + num(56, 214, 5, 92, 203);
  s += label(176, 58, 'рама') + '<path d="M174 56l-14 10" stroke="#8a6a52" stroke-width=".7"/>';
  s += label(56, 50, 'пена', 'end') + '<path d="M58 48L108 84" stroke="#8a6a52" stroke-width=".7"/>';
  s += label(250, 70, 'стеклопакет', 'middle');
  return s + '</svg>';
})();

/** Подоконник и отлив: вертикальный разрез по низу окна. Улица — слева, помещение — справа. */
export const SILL_SECTION = (() => {
  const p = 'nfb';
  let s = '<svg viewBox="0 0 340 226" class="node-fig" role="img" aria-label="Разрез подоконника и отлива">' + defs(p);
  s += label(30, 16, 'улица', 'middle') + label(306, 16, 'помещение', 'middle');
  // Стена под окном
  s += '<path d="M58 132H266V226H58Z" fill="url(#' + p + 'Brick)" stroke="#bfa58b" stroke-width="1"/>';
  s += '<path d="M266 132v94" stroke="#d9cbbb" stroke-width="3"/>';
  // Стеклопакет, рама, штапик
  s += '<rect x="146" y="0" width="16" height="82" fill="url(#' + p + 'Glass)" stroke="#7fa8c4" stroke-width=".8"/>';
  s += '<rect x="130" y="62" width="46" height="44" rx="2" ' + pvc(p) + '/>';
  s += '<path d="M145 64v40M161 64v40M132 84h42" stroke="#c4c9ce" stroke-width=".8"/>';
  s += '<path d="M147 88v12h12V88" fill="none" stroke="#7b858f" stroke-width="2.2"/>';
  s += '<rect x="162" y="66" width="13" height="16" rx="1.5" ' + pvc(p) + '/>';
  // Подставочный профиль под рамой
  s += '<rect x="130" y="106" width="46" height="12" rx="1" fill="#fbf0e3" stroke="#a87a52" stroke-width=".9"/><path d="M145 108v8M161 108v8" stroke="#dcc2a6" stroke-width=".7"/>';
  // Пена под подставочным и под подоконником
  s += '<rect x="132" y="118" width="44" height="14" fill="url(#' + p + 'Foam)"/>';
  s += '<rect x="176" y="120" width="90" height="12" fill="url(#' + p + 'Foam)"/>';
  // 1 — подоконник: многокамерная доска, заходит под раму, свес в комнату
  s += '<path d="M172 106h120a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H172z" ' + pvc(p) + '/>';
  s += '<path d="M190 108v10M210 108v10M230 108v10M250 108v10M270 108v10" stroke="#d3d7da" stroke-width=".7"/>';
  // 2 — отлив: лист под наклоном от подставочного профиля, капельник на конце
  s += '<path d="M134 114L40 128L40 138" fill="none" stroke="url(#' + p + 'Steel)" stroke-width="3" stroke-linejoin="round"/>';
  s += '<path d="M134 114L40 128L40 138" fill="none" stroke="#6f7a84" stroke-width=".6"/>';
  // Выноски
  s += num(304, 78, 1, 262, 108) + num(32, 98, 2, 70, 124);
  s += label(196, 52, 'рама') + '<path d="M194 50l-20 14" stroke="#8a6a52" stroke-width=".7"/>';
  s += label(8, 58, 'подставочный') + label(8, 69, 'профиль');
  s += '<path d="M46 66L131 111" stroke="#8a6a52" stroke-width=".7"/><circle cx="131" cy="111" r="1.6" fill="#8a6a52"/>';
  s += label(212, 150, 'пена') + '<path d="M210 147l-8-16" stroke="#8a6a52" stroke-width=".7"/>';
  return s + '</svg>';
})();
