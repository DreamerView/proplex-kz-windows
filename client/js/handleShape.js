/**
 * Один рисунок оконной ручки для плоского чертежа и объёмного вида (мм, ось вращения — в точке 0,0, рычаг вниз).
 * Пропорции классической оконной ручки: розетка 30×78 (толщина ≈11), шейка Ø28→24 высотой ≈30,
 * рычаг 120 от оси, у ступицы 22, в «талии» 15, к концу 17, толщина ≈14 — общий вынос ≈ 55–60 мм.
 */
export const ROSE = { w: 30, h: 78, r: 12 };
export const BOSS_R = 14;
export const LEVER = { w: 22, len: 120 };

/** Контур рычага: от ступицы сужается к «талии», затем рукоять с мягко скруглённым концом. */
export const LEVER_PATH = 'M-11 0 C-11 14 -7.5 24 -7.5 44 L-8.5 104 C-8.8 121 8.8 121 8.5 104 L7.5 44 C7.5 24 11 14 11 0 Z';
const LEVER_GLINT = 'M-3.5 24 C-4 50 -4.5 85 -4.5 108';
/** Розетка (прямоугольник с крупным скруглением) — центр в оси вращения. */
const roundRect = (w, h, r) => `M${-w / 2 + r} ${-h / 2} h${w - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} v${h - 2 * r} a${r} ${r} 0 0 1 ${-r} ${r} h${-(w - 2 * r)} a${r} ${r} 0 0 1 ${-r} ${-r} v${-(h - 2 * r)} a${r} ${r} 0 0 1 ${r} ${-r} Z`;
export const ROSE_PATH = roundRect(ROSE.w, ROSE.h, ROSE.r);

/**
 * SVG ручки (для чертежа): тень, розетка, рычаг, ступица. col — цвет, uid — префикс градиентов чертежа.
 * codes: handle_key — личинка ключа на розетке, handle_button — кнопка на ступице.
 */
export function handleSvg2d(x, y, angle, col, uid, codes = []) {
  const st = 'stroke="#55606c" stroke-width="1" vector-effect="non-scaling-stroke"';
  const metal = `url(#${uid}metal)`, sh = `url(#${uid}hsh)`;
  const key = codes.includes('handle_key')
    ? `<circle cx="0" cy="-27" r="5" fill="#c9a646" ${st}/><rect x="-1.2" y="-30.5" width="2.4" height="7" rx="1" fill="#5b4a1c"/>` : '';
  const btn = codes.includes('handle_button') ? `<circle cx="0" cy="0" r="6" fill="#d23b3b" ${st}/>` : '';
  return `<g transform="translate(${x} ${y}) rotate(${angle})">`
    // тень розетки и рычага на створке — рычаг «висит» над ней
    + `<path d="${ROSE_PATH}" fill="#000" fill-opacity=".18" filter="${sh}" transform="translate(3 5)"/>`
    + `<path d="${LEVER_PATH}" fill="#000" fill-opacity=".32" filter="${sh}" transform="translate(10 13)"/>`
    + `<path d="${ROSE_PATH}" fill="${col}" ${st}/><path d="${ROSE_PATH}" fill="${metal}" class="sheen"/>`
    + `<path d="${roundRect(ROSE.w - 7, ROSE.h - 7, ROSE.r - 3)}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.1" vector-effect="non-scaling-stroke"/>`
    + key
    + `<path d="${LEVER_PATH}" fill="${col}" ${st}/><path d="${LEVER_PATH}" fill="${metal}" class="sheen"/>`
    + `<path d="${LEVER_GLINT}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + `<circle cx="0" cy="0" r="${BOSS_R}" fill="${col}" ${st}/><circle cx="0" cy="0" r="${BOSS_R}" fill="url(#${uid}hboss)" class="sheen"/>`
    + `<circle cx="0" cy="0" r="${BOSS_R - 5}" fill="none" stroke="#000" stroke-opacity=".12" vector-effect="non-scaling-stroke"/>`
    + btn + '</g>';
}

/** Картинка детали для слоя объёмной ручки (data-URL SVG), заливка — цвет со светотенью или ровный тёмный слой. */
export function layerImage(kind, col, top, codes = []) {
  const shade = top
    ? `<defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".42" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>`
      + `<radialGradient id="b" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient></defs>`
    : '';
  const edge = top ? 'stroke="#55606c" stroke-width="0.8"' : '';
  let vb, body;
  if (kind === 'lever') {
    vb = '-12 -1 24 123';
    body = `<path d="${LEVER_PATH}" fill="${col}" ${edge}/>` + (top ? `<path d="${LEVER_PATH}" fill="url(#m)"/><path d="${LEVER_GLINT}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/>` : '');
  } else if (kind === 'boss') {
    vb = `${-BOSS_R - 1} ${-BOSS_R - 1} ${BOSS_R * 2 + 2} ${BOSS_R * 2 + 2}`;
    body = `<circle r="${BOSS_R}" fill="${col}" ${edge}/>` + (top ? `<circle r="${BOSS_R}" fill="url(#b)"/>` : '') + (top && codes.includes('handle_button') ? '<circle r="6" fill="#d23b3b"/>' : '');
  } else {
    vb = `${-ROSE.w / 2 - 1} ${-ROSE.h / 2 - 1} ${ROSE.w + 2} ${ROSE.h + 2}`;
    body = `<path d="${ROSE_PATH}" fill="${col}" ${edge}/>` + (top ? `<path d="${ROSE_PATH}" fill="url(#m)"/>` : '')
      + (top && codes.includes('handle_key') ? '<circle cx="0" cy="-27" r="5" fill="#c9a646"/><rect x="-1.2" y="-30.5" width="2.4" height="7" fill="#5b4a1c"/>' : '');
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${shade}${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Затемнить цвет #rrggbb на долю k (0..1) — для нижних слоёв объёмной ручки. */
export function darken(hex, k) {
  const h = String(hex).replace('#', '');
  const c = [0, 2, 4].map((i) => Math.round((parseInt(h.slice(i, i + 2), 16) || 0) * (1 - k)));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/**
 * Ручка — по центру видимого профиля створки: между кромкой створки и штапиком стекла (bead — видимая ширина штапика, мм).
 * h — положение ручки от расчёта, s — створка {x, y, w, h}, rects — прямоугольники стекла/панелей створки.
 */
export function centerHandle(h, s, rects, bead = 22) {
  if (!h || h.door || !rects || !rects.length) return h;
  if (h.o === 'v') {
    const left = h.x < s.x + s.w / 2;
    const edge = left ? Math.min(...rects.map((r) => r.x)) - bead : Math.max(...rects.map((r) => r.x + r.w)) + bead;
    const outer = left ? s.x : s.x + s.w;
    return Math.abs(edge - outer) > 20 ? { ...h, x: (outer + edge) / 2 } : h;
  }
  if(h.y>s.y+s.h/2){
    const edge=Math.max(...rects.map(r=>r.y+r.h))+bead;
    return s.y+s.h-edge>20?{...h,y:(s.y+s.h+edge)/2}:h;
  }
  const edge = Math.min(...rects.map((r) => r.y)) - bead;
  return edge - s.y > 20 ? { ...h, y: (s.y + edge) / 2 } : h;
}
