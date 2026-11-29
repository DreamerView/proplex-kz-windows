/**
 * Один рисунок оконной ручки для плоского чертежа и объёмного вида (мм, ось вращения — в точке 0,0, рычаг вниз).
 * Розетка — скруглённая планка 34×118, ступица Ø34, рычаг сужается к «шейке» и мягко расширяется к концу.
 */
export const ROSE = { w: 34, h: 118 };
export const BOSS_R = 17;
export const LEVER = { w: 26, len: 142 };

/** Контур рычага: от ступицы сужается, затем — рукоять со скруглённым концом. */
export const LEVER_PATH = 'M-13 0 C-13 18 -9.5 27 -9.5 42 L-11 122 C-11.4 142 11.4 142 11 122 L9.5 42 C9.5 27 13 18 13 0 Z';
/** Розетка (скруглённый прямоугольник) — центр в оси вращения. */
export const ROSE_PATH = `M${-ROSE.w / 2} ${-ROSE.h / 2 + 17} a17 17 0 0 1 34 0 v${ROSE.h - 34} a17 17 0 0 1 -34 0 Z`;

/**
 * SVG ручки (для чертежа): тень, розетка, рычаг, ступица. col — цвет, uid — префикс градиентов чертежа.
 * codes: handle_key — личинка ключа на розетке, handle_button — кнопка на ступице.
 */
export function handleSvg2d(x, y, angle, col, uid, codes = []) {
  const st = 'stroke="#55606c" stroke-width="1" vector-effect="non-scaling-stroke"';
  const metal = `url(#${uid}metal)`, sh = `url(#${uid}hsh)`;
  const key = codes.includes('handle_key')
    ? `<circle cx="0" cy="-36" r="7" fill="#c9a646" ${st}/><rect x="-1.6" y="-41" width="3.2" height="10" rx="1" fill="#5b4a1c"/>` : '';
  const btn = codes.includes('handle_button') ? `<circle cx="0" cy="0" r="6" fill="#d23b3b" ${st}/>` : '';
  return `<g transform="translate(${x} ${y}) rotate(${angle})">`
    // тень розетки и рычага на створке — рычаг «висит» над ней
    + `<path d="${ROSE_PATH}" fill="#000" fill-opacity=".18" filter="${sh}" transform="translate(3 5)"/>`
    + `<path d="${LEVER_PATH}" fill="#000" fill-opacity=".32" filter="${sh}" transform="translate(10 13)"/>`
    + `<path d="${ROSE_PATH}" fill="${col}" ${st}/><path d="${ROSE_PATH}" fill="${metal}"/>`
    + `<path d="M-11 ${-ROSE.h / 2 + 18} a11 11 0 0 1 22 0 v${ROSE.h - 36} a11 11 0 0 1 -22 0 Z" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.1" vector-effect="non-scaling-stroke"/>`
    + key
    + `<path d="${LEVER_PATH}" fill="${col}" ${st}/><path d="${LEVER_PATH}" fill="${metal}"/>`
    + `<path d="M-5 30 C-5.5 60 -6.5 100 -6.5 126" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + `<circle cx="0" cy="0" r="${BOSS_R}" fill="${col}" ${st}/><circle cx="0" cy="0" r="${BOSS_R}" fill="url(#${uid}hboss)"/>`
    + `<circle cx="0" cy="0" r="10" fill="none" stroke="#000" stroke-opacity=".12" vector-effect="non-scaling-stroke"/>`
    + btn + '</g>';
}

/** Картинка детали для слоя объёмной ручки (data-URL SVG), заливка — цвет со светотенью или ровный тёмный слой. */
export function layerImage(kind, col, top, codes = []) {
  const shade = top
    ? `<defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".42" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>`
      + `<radialGradient id="b" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient></defs>`
    : '';
  const edge = 'stroke="#55606c" stroke-width="0.8"';
  let vb, body;
  if (kind === 'lever') {
    vb = '-14 -1 28 144';
    body = `<path d="${LEVER_PATH}" fill="${col}" ${edge}/>` + (top ? `<path d="${LEVER_PATH}" fill="url(#m)"/><path d="M-5 30 C-5.5 60 -6.5 100 -6.5 126" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.4"/>` : '');
  } else if (kind === 'boss') {
    vb = '-18 -18 36 36';
    body = `<circle r="17" fill="${col}" ${edge}/>` + (top ? `<circle r="17" fill="url(#b)"/>` : '') + (top && codes.includes('handle_button') ? '<circle r="6" fill="#d23b3b"/>' : '');
  } else {
    vb = `${-ROSE.w / 2 - 1} ${-ROSE.h / 2 - 1} ${ROSE.w + 2} ${ROSE.h + 2}`;
    body = `<path d="${ROSE_PATH}" fill="${col}" ${edge}/>` + (top ? `<path d="${ROSE_PATH}" fill="url(#m)"/>` : '')
      + (top && codes.includes('handle_key') ? '<circle cx="0" cy="-36" r="7" fill="#c9a646"/><rect x="-1.6" y="-41" width="3.2" height="10" fill="#5b4a1c"/>' : '');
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
  const edge = Math.min(...rects.map((r) => r.y)) - bead;
  return edge - s.y > 20 ? { ...h, y: (s.y + edge) / 2 } : h;
}
