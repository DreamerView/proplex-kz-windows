// Рисунки опций фурнитуры и стекла для карточек конструктора — вместо эмодзи.
// Нарисованы как настоящие детали: белые накладки петель, стальные цапфы и планки, оконные ручки, цилиндры замков,
// стеклопакет в разрезе. Опция узнаётся по коду (code), а если его нет (базовые варианты) — по группе и названию.
// Градиенты — один раз на страницу (невидимый SVG, id «oi…»).

const DEFS = '<defs>'
  + '<linearGradient id="oiW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eff0ee"/><stop offset="1" stop-color="#d6d9d6"/></linearGradient>'
  + '<linearGradient id="oiCap" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e4e6e3"/><stop offset=".35" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd3cf"/></linearGradient>'
  + '<linearGradient id="oiM" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa4ae"/><stop offset=".45" stop-color="#f1f4f6"/><stop offset="1" stop-color="#8b959f"/></linearGradient>'
  + '<linearGradient id="oiMh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa4ae"/><stop offset=".45" stop-color="#f1f4f6"/><stop offset="1" stop-color="#8b959f"/></linearGradient>'
  + '<radialGradient id="oiK" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c9d0d6"/><stop offset="1" stop-color="#7d8892"/></radialGradient>'
  + '<linearGradient id="oiBr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8923e"/><stop offset=".45" stop-color="#f3dc98"/><stop offset="1" stop-color="#a47f30"/></linearGradient>'
  + '<linearGradient id="oiG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2f1fa"/><stop offset="1" stop-color="#a9cfe6"/></linearGradient>'
  + '<linearGradient id="oiT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fa3b1"/><stop offset="1" stop-color="#4c5d6a"/></linearGradient>'
  + '</defs>';
(function defsOnce() {
  if (typeof document === 'undefined' || document.getElementById('oi-defs')) return;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.id = 'oi-defs';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('width', '0');
  el.setAttribute('height', '0');
  el.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  el.innerHTML = DEFS;
  (document.body || document.documentElement).appendChild(el);
})();

const F = ' font-family="Segoe UI, system-ui, sans-serif"';
const svg = (body) => '<svg viewBox="0 0 40 40" class="oi" aria-hidden="true"><ellipse cx="20" cy="38.3" rx="14" ry="1.3" fill="#000" opacity=".07"/>' + body + '</svg>';
const ln = (c = '#8d949b', w = '.8') => ' stroke="' + c + '" stroke-width="' + w + '"';
/** Плашка с числом / буквами (вес петли, размер щели…). */
const badge = (t, x = 21, w = 18) => '<rect x="' + x + '" y="29" width="' + w + '" height="9" rx="4.5" fill="#b5521d"/><text x="' + (x + w / 2) + '" y="35.6" font-size="6.6" font-weight="700" fill="#fff" text-anchor="middle"' + F + '>' + t + '</text>';
/** Щит — противовзломная защита. */
const shield = (x, y, s = 1) => '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M6 0l6 2.2v4.6c0 3.6-2.6 6-6 7.2-3.4-1.2-6-3.6-6-7.2V2.2z" fill="#b5521d" stroke="#fff" stroke-width=".9"/>'
  + '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M3.4 6.8l2 2 3.4-3.8" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>';
const screw = (x, y, r = 1.3) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#oiK)"' + ln('#6f7a84', '.4') + '/><path d="M' + (x - r * 0.6) + ' ' + y + 'h' + r * 1.2 + '" stroke="#5b656e" stroke-width=".45"/>';

// ---------- Оконная фурнитура ----------
/** Профили створки и рамы (вид изнутри на угол с петлёй). */
const profiles = '<rect x="4" y="3" width="15" height="34" rx="1.4" fill="url(#oiW)"' + ln('#a2aab1', '.7') + '/><rect x="21" y="3" width="15" height="34" rx="1.4" fill="url(#oiW)"' + ln('#a2aab1', '.7') + '/>'
  + '<path d="M19 3v34M21 3v34" stroke="#cfd4d8" stroke-width=".6"/>';
const capPair = (w = 9, h = 12) => {
  const x = 20 - w / 2;
  return '<rect x="' + x + '" y="' + (19 - h) + '" width="' + w + '" height="' + h + '" rx="' + w / 2 + '" fill="url(#oiCap)"' + ln('#8d949b') + '/>'
    + '<rect x="' + x + '" y="21" width="' + w + '" height="' + h + '" rx="' + w / 2 + '" fill="url(#oiCap)"' + ln('#8d949b') + '/>'
    + '<path d="M' + (x + 2.2) + ' ' + (22 - h) + 'v' + (h - 5) + 'M' + (x + 2.2) + ' 24v' + (h - 5) + '" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>'
    + '<path d="M' + (x + 1) + ' 20h' + (w - 2) + '" stroke="#9aa2a9" stroke-width=".7"/>';
};
/** Привод (стальная полоса) с цапфой и ответной планкой на раме. */
const rod = '<rect x="9" y="2" width="7" height="36" rx="1.2" fill="url(#oiM)"' + ln('#7b858f', '.5') + '/><path d="M12.5 4v32" stroke="#fff" stroke-width=".6" opacity=".7"/>';
const keeper = '<rect x="22" y="9" width="13" height="22" rx="2" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/><rect x="22" y="15.5" width="6.5" height="9" rx="1" fill="#59636c"/>' + screw(31, 12.5) + screw(31, 27.5);
/** Оконная ручка: розетка и рычаг вниз (закрыто). */
const handle = (o = {}) => {
  const x = o.x ?? 20, k = o.k ?? 1, fill = o.fill || 'url(#oiW)';
  const t = 'transform="translate(' + x + ' 0) scale(' + k + ' 1)"';
  return '<g ' + t + '>'
    + '<rect x="-6.5" y="2" width="13" height="' + (o.tall ? 27 : 22) + '" rx="5.5" fill="' + fill + '"' + ln('#8d949b') + '/>'
    + '<circle cx="0" cy="11" r="4.6" fill="' + fill + '"' + ln('#8d949b', '.7') + '/>'
    + '<path d="M-3.4 11.6c0 9 .9 16 1.6 24.4h3.6c.7-8.4 1.6-15.4 1.6-24.4z" fill="' + fill + '"' + ln('#7d858c', '.8') + '/>'
    + '<path d="M-1.6 14v20" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".9"/>'
    + '</g>';
};
/** Окно спереди: рама, стекло, створка. */
const frontWin = (body = '') => '<rect x="5" y="3" width="30" height="34" rx="1.5" fill="url(#oiW)"' + ln('#97a0a8') + '/>'
  + '<rect x="8.5" y="6.5" width="23" height="27" rx="1" fill="url(#oiW)"' + ln('#a7afb6', '.7') + '/><rect x="11.5" y="9.5" width="17" height="21" fill="url(#oiG)" stroke="#86b0cb" stroke-width=".6"/>'
  + '<path d="M13 11.5l5-1.6M13 15l9-3" stroke="#fff" stroke-width=".9" opacity=".8"/>' + body;

const W = {
  hinge: svg(profiles + capPair()),
  strong: svg(profiles + capPair(12, 14) + badge('150 кг', 17, 22)),
  hidden: svg(profiles + '<path d="M13 9h14v7H13zM13 24h14v7H13z" fill="#fbeee3" stroke="#b5521d" stroke-width=".9" stroke-dasharray="2 1.4"/>'
    + '<path d="M15 12.5l10 0M15 27.5l10 0" stroke="#b5521d" stroke-width=".8"/>'),
  tilt: svg(frontWin('<path d="M8.5 33.5L20 6.5L31.5 33.5" fill="none" stroke="#b5521d" stroke-width="1" stroke-dasharray="2.2 1.4"/>'
    + '<rect x="9" y="31.5" width="5" height="3.5" rx="1.5" fill="url(#oiCap)"' + ln('#8d949b', '.6') + '/><rect x="26" y="31.5" width="5" height="3.5" rx="1.5" fill="url(#oiCap)"' + ln('#8d949b', '.6') + '/>')),
  cam: svg(rod + keeper + '<circle cx="12.5" cy="20" r="5.4" fill="#000" opacity=".12"/><circle cx="12.5" cy="19.4" r="5" fill="url(#oiK)"' + ln('#6f7a84', '.6') + '/><circle cx="12.5" cy="19.4" r="1.6" fill="#8a949d"/>'),
  camSafe: svg(rod.replace('x="9"', 'x="3"').replace('M12.5 4', 'M6.5 4')
    + '<path d="M10 17h5v6h-5z" fill="url(#oiMh)"' + ln('#6f7a84', '.5') + '/><path d="M15 13.5h3.5a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H15z" fill="url(#oiK)"' + ln('#5f6a74', '.6') + '/>'
    + '<path d="M28 6h6v28h-6v-7h-6.5a1 1 0 0 1-1-1v-1h4.5V15h-4.5v-1a1 1 0 0 1 1-1H28z" fill="#59636c" stroke="#3f474e" stroke-width=".6"/>'
    + shield(25.5, 24, .9)),
  camEcc: svg(rod + keeper + '<ellipse cx="12.5" cy="19.4" rx="4.8" ry="6.2" fill="url(#oiK)"' + ln('#6f7a84', '.6') + '/>'
    + '<path d="M12.5 15.4l1.6.9v1.9l-1.6.9-1.6-.9v-1.9z" fill="#59636c"/>'
    + '<path d="M3.5 12a9.5 9.5 0 0 1 4-5.5" fill="none" stroke="#b5521d" stroke-width="1.2" stroke-linecap="round"/><path d="M7.8 4.6l.2 2.8-2.7.4" fill="none" stroke="#b5521d" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  handle: svg(handle()),
  hKey: svg(handle({ tall: true }) + '<circle cx="20" cy="24" r="2.4" fill="url(#oiBr)" stroke="#8a6a2a" stroke-width=".5"/><path d="M20 22.8v2.6" stroke="#5a4416" stroke-width=".9" stroke-linecap="round"/>'
    + '<g transform="rotate(-30 32 27)"><circle cx="32" cy="22" r="3" fill="none" stroke="#a47f30" stroke-width="1.6"/><path d="M32 25v9l1.6-1v-1.6l-1.2-.8 1.2-.9" fill="none" stroke="#a47f30" stroke-width="1.6" stroke-linejoin="round"/></g>'),
  hBtn: svg(handle() + '<circle cx="20" cy="11" r="2.6" fill="#b5521d" stroke="#fff" stroke-width=".8"/>'),
  hDouble: svg('<rect x="18" y="2" width="4" height="36" fill="url(#oiW)"' + ln('#a2aab1', '.6') + '/>'
    + handle({ x: 10, k: 0.78 }) + handle({ x: 30, k: 0.78, fill: 'url(#oiM)' })),
  micro: svg(frontWin('<path d="M8.5 6.5h23" stroke="#fff" stroke-width="2.6"/><path d="M8.5 7.6h23" stroke="#b5521d" stroke-width=".9" stroke-dasharray="1.6 1.2"/>'
    + '<path d="M11 2.2c3 1.8 6 1.8 9 0s6-1.8 9 0" fill="none" stroke="#5aa0c8" stroke-width="1.1" stroke-linecap="round"/>') + badge('5 мм', 19, 19)),
  limiter: svg('<rect x="3" y="7" width="34" height="5" rx="1" fill="url(#oiW)"' + ln('#97a0a8', '.7') + '/>'
    + '<path d="M6 12.5L27 31" stroke="#d7dbde" stroke-width="5" stroke-linecap="round"/><path d="M6 12.5L27 31" stroke="#9aa2a9" stroke-width=".7"/>'
    + '<path d="M22 12.4l-6 9.6" stroke="url(#oiM)" stroke-width="2.6" stroke-linecap="round"/><path d="M22 12.4l-6 9.6" stroke="#6f7a84" stroke-width=".5"/><circle cx="22" cy="12.4" r="1.5" fill="url(#oiK)"' + ln('#5f6a74', '.4') + '/><circle cx="16" cy="22" r="1.5" fill="url(#oiK)"' + ln('#5f6a74', '.4') + '/>'
    + '<path d="M6 12.5a24 24 0 0 0 15 21" fill="none" stroke="#b5521d" stroke-width=".8" stroke-dasharray="1.6 1.4"/>' + badge('10 см', 19, 19)),
  childLock: svg(handle({ x: 15 }) + '<rect x="24" y="20" width="12" height="10" rx="2" fill="#b5521d"/><path d="M26.4 20v-3a3.6 3.6 0 0 1 7.2 0v3" fill="none" stroke="#8a3e14" stroke-width="1.6"/><circle cx="30" cy="24.6" r="1.3" fill="#fff"/><path d="M30 25v2.4" stroke="#fff" stroke-width="1"/>'),
  latch: svg('<rect x="4" y="5" width="13" height="30" rx="1.4" fill="url(#oiW)"' + ln('#a2aab1', '.7') + '/><rect x="23" y="5" width="13" height="30" rx="1.4" fill="url(#oiW)"' + ln('#a2aab1', '.7') + '/>'
    + '<rect x="7" y="12" width="7" height="16" rx="1.4" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/><circle cx="17" cy="20" r="3.4" fill="url(#oiK)"' + ln('#5f6a74', '.6') + '/>'
    + '<rect x="25" y="12" width="7" height="16" rx="1.4" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/><path d="M25 17h2.6a3 3 0 0 1 0 6H25z" fill="#59636c"/>' + screw(10.5, 14.5, 1) + screw(10.5, 25.5, 1) + screw(28.5, 14.5, 1) + screw(28.5, 25.5, 1)),
  shell: svg('<rect x="6" y="3" width="28" height="34" rx="1.5" fill="url(#oiW)"' + ln('#a2aab1', '.7') + '/>'
    + '<path d="M20 9c6 0 9 5 9 11s-3 11-9 11-9-5-9-11 3-11 9-11z" fill="url(#oiW)"' + ln('#8d949b', '.9') + '/>'
    + '<path d="M20 12.5c3.6 0 5.4 3.4 5.4 7.5s-1.8 7.5-5.4 7.5" fill="none" stroke="#a9b1b8" stroke-width="2.2" stroke-linecap="round"/>'
    + '<path d="M15 14c-1 1.6-1.5 3.6-1.5 6" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>'),
  lift: svg('<rect x="3" y="28" width="34" height="6" rx="1" fill="url(#oiW)"' + ln('#97a0a8', '.7') + '/>'
    + '<path d="M14 28l8-6h8v6z" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/>'
    + '<rect x="4" y="6" width="22" height="13" rx="1.2" fill="url(#oiW)"' + ln('#a2aab1', '.7') + '/><circle cx="22" cy="20.5" r="3" fill="url(#oiK)"' + ln('#5f6a74', '.6') + '/>'
    + '<path d="M33 22V9M30 12l3-3 3 3" fill="none" stroke="#b5521d" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>'),
  transom: svg('<rect x="5" y="3" width="30" height="13" rx="1.2" fill="url(#oiW)"' + ln('#97a0a8') + '/><path d="M8 13.5L11 6h18l3 7.5z" fill="url(#oiG)" stroke="#86b0cb" stroke-width=".6"/>'
    + '<path d="M30 9l3.5 4" stroke="url(#oiM)" stroke-width="2.4" stroke-linecap="round"/>'
    + '<rect x="32" y="12" width="3" height="21" rx="1" fill="url(#oiM)"' + ln('#6f7a84', '.5') + '/>'
    + '<rect x="29" y="25" width="9" height="10" rx="3" fill="url(#oiW)"' + ln('#8d949b', '.8') + '/><path d="M33.5 30v-9" stroke="#e9ecee" stroke-width="2.2" stroke-linecap="round"/><path d="M33.5 30v-9" stroke="#8d949b" stroke-width=".5"/>'),
};

// ---------- Дверная фурнитура ----------
/** Евроцилиндр в профиль: круг сверху и «хвост» вниз. */
const cylBody = (fill = 'url(#oiBr)', stroke = '#8a6a2a') => '<path d="M20 6a7 7 0 0 1 4.6 12.3L26 32a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2l1.4-13.7A7 7 0 0 1 20 6z" fill="' + fill + '" stroke="' + stroke + '" stroke-width=".8"/>'
  + '<circle cx="20" cy="13" r="4" fill="none" stroke="' + stroke + '" stroke-width=".6" opacity=".7"/><path d="M20 10.4v6.4" stroke="#4a3810" stroke-width="1.3" stroke-linecap="round"/><path d="M17.4 8.6a5 5 0 0 1 3-1.4" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>';
const faceplate = '<rect x="5" y="2" width="6" height="36" rx="1.2" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/>';
const D = {
  lock: svg(faceplate + '<rect x="11" y="10" width="20" height="20" rx="1.4" fill="url(#oiMh)"' + ln('#6f7a84', '.6') + '/>'
    + '<path d="M3 13.5h6l2 2-2 2H3z" fill="url(#oiK)"' + ln('#5f6a74', '.5') + '/><circle cx="23" cy="24" r="2.6" fill="#59636c"/><path d="M23 24v3.4" stroke="#59636c" stroke-width="2"/>' + screw(8, 5) + screw(8, 35)),
  lockMulti: svg(faceplate + '<rect x="11" y="14" width="16" height="12" rx="1.2" fill="url(#oiMh)"' + ln('#6f7a84', '.6') + '/>'
    + ['5', '18', '31'].map((y) => '<path d="M3 ' + y + 'h6v4H3z" fill="url(#oiK)"' + ln('#5f6a74', '.5') + '/>').join('')
    + '<circle cx="20" cy="20" r="2.2" fill="#59636c"/>' + '<path d="M31 6v28" stroke="#b5521d" stroke-width="1" stroke-dasharray="1.6 1.4"/><path d="M29 7l2-2 2 2M29 33l2 2 2-2" fill="none" stroke="#b5521d" stroke-width="1"/>'),
  cyl: svg(cylBody() + '<path d="M28 18h7M28 22h5" stroke="#a47f30" stroke-width="1.2" stroke-linecap="round"/><circle cx="36.4" cy="18" r="1.6" fill="none" stroke="#a47f30" stroke-width="1"/>'
    + '<path d="M12 18H5M12 22H7" stroke="#a47f30" stroke-width="1.2" stroke-linecap="round"/><circle cx="3.6" cy="18" r="1.6" fill="none" stroke="#a47f30" stroke-width="1"/>'),
  cylThumb: svg(cylBody() + '<path d="M3 13.5c0-1.4 1-2.4 2.4-2.4h1.2c1.4 0 2.4 1 2.4 2.4v9c0 1.4-1 2.4-2.4 2.4H5.4C4 24.9 3 23.9 3 22.5z" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/><path d="M9 18h5" stroke="#8b959f" stroke-width="2"/>'),
  cylSafe: svg(cylBody('url(#oiM)', '#5f6a74') + shield(24, 23, 1.05)),
  dHinge: svg('<rect x="4" y="6" width="13" height="28" rx="1" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/><rect x="23" y="6" width="13" height="28" rx="1" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/>'
    + '<rect x="16" y="4" width="8" height="15.5" rx="3.6" fill="url(#oiM)"' + ln('#5f6a74', '.7') + '/><rect x="16" y="20.5" width="8" height="15.5" rx="3.6" fill="url(#oiM)"' + ln('#5f6a74', '.7') + '/>'
    + screw(10.5, 11) + screw(10.5, 29) + screw(29.5, 11) + screw(29.5, 29)),
  dStrong: svg('<rect x="4" y="5" width="13" height="30" rx="1" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/><rect x="23" y="5" width="13" height="30" rx="1" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/>'
    + [3, 13.6, 24.2].map((y) => '<rect x="15.5" y="' + y + '" width="9" height="9.8" rx="3.6" fill="url(#oiM)"' + ln('#5f6a74', '.7') + '/>').join('')
    + screw(10.5, 9) + screw(10.5, 20) + screw(10.5, 31) + screw(29.5, 9) + screw(29.5, 20) + screw(29.5, 31) + badge('160 кг', 17, 22)),
  dHidden: svg('<rect x="3" y="4" width="16" height="32" rx="1.4" fill="url(#oiW)"' + ln('#a2aab1', '.7') + '/><rect x="21" y="4" width="16" height="32" rx="1.4" fill="url(#oiW)"' + ln('#a2aab1', '.7') + '/>'
    + '<rect x="12" y="12" width="16" height="16" rx="2" fill="#fbeee3" stroke="#b5521d" stroke-width=".9" stroke-dasharray="2 1.4"/>'
    + '<path d="M20 20h7M20 20v-7M20 20l-5 5" stroke="#b5521d" stroke-width="1.2" stroke-linecap="round"/><circle cx="20" cy="20" r="1.4" fill="#b5521d"/><text x="31" y="35" font-size="7" font-weight="700" fill="#b5521d"' + F + '>3D</text>'),
  roller: svg(faceplate.replace('x="5"', 'x="13"') + '<path d="M19 15h5a5 5 0 0 1 0 10h-5z" fill="url(#oiMh)"' + ln('#6f7a84', '.6') + '/><circle cx="24" cy="20" r="4" fill="url(#oiK)"' + ln('#5f6a74', '.6') + '/>'
    + '<path d="M30 14c3 1.6 4.4 3.6 4.4 6s-1.4 4.4-4.4 6" fill="none" stroke="#b5521d" stroke-width="1.1" stroke-linecap="round"/>' + screw(16, 6) + screw(16, 34)),
  lever: svg('<rect x="13" y="3" width="9" height="34" rx="2.4" fill="url(#oiM)"' + ln('#6f7a84', '.6') + '/>'
    + '<circle cx="17.5" cy="11" r="3.2" fill="url(#oiK)"' + ln('#5f6a74', '.6') + '/><path d="M17.5 9.4c6 0 13 .2 17.6 1.2a1.6 1.6 0 0 1 0 3.2c-4.6.6-11.6.8-17.6.8z" fill="url(#oiMh)"' + ln('#5f6a74', '.7') + '/>'
    + '<path d="M16.2 25.6a1.3 1.3 0 1 1 2.6 0l.6 4.4h-3.8z" fill="#3f474e"/>'),
};

// ---------- Стекло ----------
const pane = (x = 7, y = 3, w = 26, h = 34) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="url(#oiG)" stroke="#7fa8c4" stroke-width=".8"/>'
  + '<path d="M' + (x + 3) + ' ' + (y + 8) + 'l' + (w * 0.4) + ' -' + (w * 0.2) + 'M' + (x + 3) + ' ' + (y + 13) + 'l' + (w * 0.6) + ' -' + (w * 0.3) + '" stroke="#fff" stroke-width="1.1" opacity=".75"/>';
const mosaic = (x0, y0, nx, ny, s = 3.2) => {
  let s2 = '';
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (i + j < nx + 1) s2 += '<rect x="' + (x0 + i * s) + '" y="' + (y0 + j * s) + '" width="' + (s - 0.7) + '" height="' + (s - 0.7) + '" rx=".4" fill="#cfe6f3" stroke="#7fa8c4" stroke-width=".35"/>';
  return s2;
};
/** Стеклопакет в разрезе: два стекла, рамка, герметик. */
const igu = (spacer = 'url(#oiM)', mid = '') => '<rect x="7" y="3" width="5" height="34" fill="url(#oiG)" stroke="#7fa8c4" stroke-width=".7"/><rect x="28" y="3" width="5" height="34" fill="url(#oiG)" stroke="#7fa8c4" stroke-width=".7"/>'
  + mid + '<rect x="12" y="29" width="16" height="5" rx=".6" fill="' + spacer + '" stroke="#5f6a74" stroke-width=".5"/><rect x="12" y="34" width="16" height="3" fill="#3d4349"/>';
const G = {
  tempered: svg(pane() + mosaic(19, 22, 4, 4) + '<path d="M19 22l-6 6M19 22l3-9M19 22l9-3" stroke="#7fa8c4" stroke-width=".6"/>'),
  tempered2: svg('<rect x="4" y="5" width="24" height="31" rx="1" fill="url(#oiG)" stroke="#7fa8c4" stroke-width=".8" opacity=".75"/>' + pane(11, 3, 25, 32) + mosaic(23, 21, 4, 4)),
  film: svg(pane() + '<path d="M19 19l-8-6M19 19l9-9M19 19l-5 13M19 19l12 4M19 19l-10 3M19 19l3 14" stroke="#5f8aa8" stroke-width=".7"/><circle cx="19" cy="19" r="2.2" fill="none" stroke="#5f8aa8" stroke-width=".7"/>'
    + '<path d="M33 25v12H21z" fill="#f4f6f8" stroke="#9aa4ae" stroke-width=".7"/><path d="M33 25l-4 9-8 3" fill="#dde3e8" stroke="#9aa4ae" stroke-width=".6"/>'),
  tint: svg('<circle cx="9" cy="9" r="5" fill="#f4c04e"/><path d="M9 1v2M9 15v2M1 9h2M15 9h2M3.4 3.4l1.4 1.4M13.2 13.2l1.4 1.4M3.4 14.6l1.4-1.4M13.2 4.8l1.4-1.4" stroke="#f4c04e" stroke-width="1.2" stroke-linecap="round"/>'
    + '<rect x="12" y="10" width="23" height="27" rx="1" fill="url(#oiT)" stroke="#3f4e59" stroke-width=".8" opacity=".92"/><path d="M15 18l9-4M15 23l14-6" stroke="#fff" stroke-width="1" opacity=".35"/>'),
  argon: svg(igu('url(#oiM)', '<rect x="12" y="3" width="16" height="26" fill="#eef6fb"/>' + [[16, 9], [22, 12], [18, 17], [24, 21], [15, 23], [21, 6]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="1.5" fill="#a8c8e6" stroke="#6f9cc4" stroke-width=".4"/>').join('')
    + '<text x="20" y="27" font-size="7" font-weight="700" fill="#3d6f9c" text-anchor="middle"' + F + '>Ar</text>')),
  warm: svg(igu('#3c4248', '<rect x="12" y="3" width="16" height="26" fill="#eef6fb"/><path d="M20 6c-2.4 3-2.4 6 0 9s2.4 6 0 9" fill="none" stroke="#e08a3c" stroke-width="1.4" stroke-linecap="round"/>')
    + '<rect x="11.4" y="28.4" width="17.2" height="6.2" rx="1" fill="none" stroke="#b5521d" stroke-width=".9" stroke-dasharray="1.6 1.2"/>'),
  grid: svg(pane() + '<path d="M15.7 3v34M24.3 3v34M7 14.3h26M7 25.6h26" stroke="#fff" stroke-width="2.4"/><path d="M15.7 3v34M24.3 3v34M7 14.3h26M7 25.6h26" stroke="#c9ced3" stroke-width=".5"/>'),
};

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
/** Запасной вариант: эмодзи / знак из справочника — как текст. */
const fallback = (o) => '<span class="oi-txt">' + esc(o?.icon || '•') + '</span>';

/** Рисунок опции фурнитуры (из pw_hw_options): по коду, а если кода нет — по группе и названию. */
export function hwOptIcon(o) {
  const code = o?.code || '', n = String(o?.name || '').toLowerCase(), g = String(o?.grp || '').toLowerCase();
  const door = /двер|замок|сердцев/.test(g) || String(o?.applies || '').startsWith('door');
  if (/цилиндр/.test(n) || /сердцев/.test(g)) return /бараш/.test(n) ? D.cylThumb : (code === 'burglar' || /взлом/.test(n)) ? D.cylSafe : D.cyl;
  if (/замок/.test(g)) return /много/.test(n) ? D.lockMulti : D.lock;
  if (/петл/.test(g) || /петл/.test(n)) {
    if (code === 'hidden_hinge' || /скрыт/.test(n)) return door ? D.dHidden : W.hidden;
    if (code === 'strong_hinge' || /усил/.test(n)) return door ? D.dStrong : W.strong;
    if (/фрамуг|откид/.test(n)) return W.tilt;
    return door ? D.dHinge : W.hinge;
  }
  if (/прижим|цапф/.test(g) || /цапф|эксцентр/.test(n)) return code === 'burglar' || /взлом|гриб/.test(n) ? W.camSafe : code === 'hidden_lock' || /эксцентр|регулир/.test(n) ? W.camEcc : W.cam;
  if (code === 'micro' || /микро/.test(n)) return W.micro;
  if (code === 'limiter' || /огранич/.test(n)) return W.limiter;
  if (code === 'child_lock' || /детск/.test(n)) return W.childLock;
  if (code === 'shell' || /ракушк/.test(n)) return W.shell;
  if (code === 'transom_drive' || /фрамужн/.test(n)) return W.transom;
  if (/подъ[её]мник|микролифт/.test(n)) return W.lift;
  if (code === 'latch' || /защ[её]лк/.test(n)) return door ? D.roller : W.latch;
  if (code === 'handle_double' || /двусторон|гарнитур/.test(n)) return door ? D.lever : W.hDouble;
  if (code === 'handle_key' || /с ключ/.test(n)) return W.hKey;
  if (code === 'handle_button' || /кнопк/.test(n)) return W.hBtn;
  if (/ручк/.test(g) || /ручк/.test(n)) return door ? D.lever : W.handle;
  return fallback(o);
}

/** Рисунок опции стекла (из pw_glass_options). */
export function glassOptIcon(o) {
  const code = o?.code || '', n = String(o?.name || '').toLowerCase();
  if (code === 'tempered2' || (/закал/.test(n) && /всех|оба|двух/.test(n))) return G.tempered2;
  if (code === 'tempered' || /закал/.test(n)) return G.tempered;
  if (code === 'film' || /бронепл|ударопрочн|защитн/.test(n)) return G.film;
  if (code === 'tint' || /тониров|зеркал|солнцезащ/.test(n)) return G.tint;
  if (code === 'argon' || /аргон|криптон|газ/.test(n)) return G.argon;
  if (code === 'warm' || /т[её]пл.*рамк|дистанц/.test(n)) return G.warm;
  if (code === 'grid' || /расклад|шпрос/.test(n)) return G.grid;
  return fallback(o);
}
