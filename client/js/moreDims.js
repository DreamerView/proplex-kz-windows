/**
 * Дополнительные размеры чертежа — габариты створок и опциональные оси рамы.
 * Без Vue: этим же модулем пользуется проверка tests/more-dims.mjs.
 *
 * Возвращает ряды отрезков { a, b, title, … } в координатах изделия (вид изнутри). Что двигать при правке:
 *  act { k: 'mull', dir, at, end } — импосты рамы направления dir на оси at;
 *  act { k: 'sash', dir, path } — ширина ('x') или высота ('y') створки в ячейке path;
 *  same — такие же отрезки других створок (на чертеже размер один, двигаются все).
 *  edgeX / edgeY — на каждый импост рамы свой ряд: от края до оси и от оси до другого края (когда импостов от 2 до 4;
 *                  при одном импосте то же самое уже показывает обычная цепочка);
 *  partX / partY остаются пустыми для совместимости со старыми шаблонами.
 *  sashW / sashH — ширина и высота створок.
 */
const key = (d) => Math.round(d.a) + '|' + Math.round(d.b);

/** Убрать повторы и разложить отрезки по рядам так, чтобы в ряду они не накладывались (не больше max рядов). */
function pack(list, max = 2) {
  const seen = new Map(), rows = [];
  for (const src of [...list].sort((p, q) => p.a - q.a || p.b - q.b)) {
    if (!(src.b - src.a > 1)) continue;
    const first = seen.get(key(src));
    if (first) { (first.same ||= []).push(src); continue; }
    const d = { ...src };
    seen.set(key(d), d);
    const row = rows.find((r) => r[r.length - 1].b <= d.a + 0.5);
    if (row) row.push(d);
    else if (rows.length < max) rows.push([d]);
  }
  return rows;
}

export function moreDims(g) {
  const W = +g.width || 0, H = +g.height || 0;
  const out = { edgeX: [], edgeY: [], partX: [], partY: [], sashW: [], sashH: [] };
  if (!W || !H || g.item) return out;
  const cells = (g.cells || []).filter((c) => c.sash && !c.void);
  const sw = [], sh = [];
  for (const c of cells) {
    const s = c.sash, n = s.n ? ' ' + s.n : '';
    sw.push({ a: s.x, b: s.x + s.w, title: 'Ширина створки' + n, act: { k: 'sash', dir: 'x', path: c.path } });
    sh.push({ a: s.y, b: s.y + s.h, title: 'Высота створки' + n, act: { k: 'sash', dir: 'y', path: c.path } });
  }
  out.sashW = pack(sw);
  out.sashH = pack(sh);
  // От краёв рамы до осей импостов — одна рама, не фасад (у фасада стоек много, у составного изделия свои цепочки блоков)
  if ((g.frames || []).length <= 1 && g.kind !== 'facade') {
    const axes = (dir, p, total) => [...new Set((g.mullions || []).filter((m) => m.dir === dir).map((m) => Math.round(m[p])))].filter((v) => v > 1 && v < total - 1).sort((a, b) => a - b);
    const rows = (list, total, word) => (list.length >= 2 && list.length <= 4 ? list.map((v) => [{ a: 0, b: v, title: word[0], act: { k: 'mull', dir: word[2], at: v, end: 'b' } }, { a: v, b: total, title: word[1], act: { k: 'mull', dir: word[2], at: v, end: 'a' } }]) : []);
    out.edgeX = rows(axes('v', 'x1', W), W, ['От левого края до оси импоста', 'От оси импоста до правого края', 'v']);
    out.edgeY = rows(axes('h', 'y1', H), H, ['От верха до оси импоста', 'От оси импоста до низа', 'h']);
  }
  return out;
}
