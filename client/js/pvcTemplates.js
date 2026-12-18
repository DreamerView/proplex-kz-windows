/**
 * Каталог шаблонов ПВХ (окно «ПВХ — каталог» в конструкторе): те же шаблоны, что в строке над конструктором
 * (construction.js, TEMPLATES), и к каждому — типовые размеры проёмов. Размер можно поменять после выбора.
 */
export const PVC_GROUPS = [{ id: 'Окна', name: 'Окна' }, { id: 'Балкон', name: 'Балкон' }, { id: 'Двери', name: 'Двери' }, { id: 'Раздвижные', name: 'Раздвижные' }];
/** Типовые размеры (ширина × высота, мм) по шаблону; первый в списке шаблона (TEMPLATES) — его размер по умолчанию. */
export const PVC_SIZES = {
  fixed: [[600, 600], [1000, 1200], [1200, 1400], [1500, 1500]],
  single: [[600, 1200], [700, 1400], [800, 1300], [900, 1400]],
  double: [[1200, 1400], [1300, 1400], [1450, 1400], [1500, 1500]],
  double2: [[1300, 1400], [1400, 1400], [1500, 1500]],
  shtulp: [[1200, 1400], [1400, 1400], [1500, 1500]],
  triple: [[1800, 1400], [2050, 1400], [2100, 1400], [2400, 1500]],
  transom: [[1300, 1800], [1300, 2000], [1500, 2100]],
  slide2: [[1500, 1400], [2000, 1400], [2000, 1500]],
  slide3: [[2700, 1400], [3000, 1500]],
  slide4: [[3600, 1500], [4000, 1500]],
  balcony: [[700, 2100], [750, 2150], [800, 2200]],
  balcony_block: [[1900, 2150], [2100, 2150], [2200, 2200]],
  door: [[900, 2100], [1000, 2150], [1000, 2200]],
  door_glass: [[900, 2100], [1000, 2150], [1000, 2200]],
  door_double: [[1400, 2150], [1600, 2150], [1800, 2200]],
  door_transom: [[1000, 2550], [1000, 2700]],
};
/** Доли деления — под новый размер: заданные размеры частей масштабируются (кратно 10 мм, остаток — последней части). */
/** Часть, которая при смене размера остаётся как в шаблоне (балконная дверь в блоке — 750 мм), остальное — соседям. */
const PVC_KEEP = { balcony_block: 0 };
function fit(node, w, h, keep = null) {
  if (!node?.split || !Array.isArray(node.children)) return node;
  const v = node.split === 'v', dim = v ? w : h, n = node.children.length;
  let sizes = Array.isArray(node.sizes) && node.sizes.length === n ? node.sizes.map(Number) : null;
  if (sizes) {
    const fix = keep != null && sizes[keep] < dim ? sizes[keep] : 0;
    const sum = (sizes.reduce((a, b) => a + b, 0) - fix) || 1;
    sizes = sizes.map((s, i) => (fix && i === keep ? fix : Math.round((s * (dim - fix)) / sum / 10) * 10));
    const last = fix && keep === n - 1 ? n - 2 : n - 1;
    sizes[last] += dim - sizes.reduce((a, b) => a + b, 0);
  }
  return { ...node, sizes: sizes || node.sizes, children: node.children.map((ch, i) => { const part = sizes ? sizes[i] : dim / n; return fit(ch, v ? part : w, v ? h : part); }) };
}
/** Шаблон в заданном размере. */
export const sizedTpl = (t, w, h) => (w === t.w && h === t.h ? t : { ...t, w, h, root: (cat) => fit(t.root(cat), w, h, PVC_KEEP[t.id] ?? null) });
