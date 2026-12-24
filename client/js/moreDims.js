/**
 * Дополнительные размеры чертежа, как на бланках цеха «Задание в цех»: ширина и высота створки, части створки до оси
 * импоста в ней, расстояния от краёв рамы до осей импостов. Только просмотр — эти размеры не правятся.
 * Без Vue: этим же модулем пользуется проверка tests/more-dims.mjs.
 *
 * Возвращает ряды отрезков { a, b, title } в координатах изделия (вид изнутри):
 *  edgeX / edgeY — на каждый импост рамы свой ряд: от края до оси и от оси до другого края (когда импостов от 2 до 4;
 *                  при одном импосте то же самое уже показывает обычная цепочка);
 *  partX / partY — части створки от её кромки до оси импоста в створке;
 *  sashW / sashH — ширина и высота створок.
 */
const key = (d) => Math.round(d.a) + '|' + Math.round(d.b);

/** Убрать повторы и разложить отрезки по рядам так, чтобы в ряду они не накладывались (не больше max рядов). */
function pack(list, max = 2) {
  const seen = new Set(), rows = [];
  for (const d of [...list].sort((p, q) => p.a - q.a || p.b - q.b)) {
    if (!(d.b - d.a > 1) || seen.has(key(d))) continue;
    seen.add(key(d));
    const row = rows.find((r) => r[r.length - 1].b <= d.a + 0.5);
    if (row) row.push(d);
    else if (rows.length < max) rows.push([d]);
  }
  return rows;
}

/** Отрезки между соседними отметками: [начало, …оси, конец]. */
const chain = (pts, title) => pts.slice(1).map((b, i) => ({ a: pts[i], b, title }));

export function moreDims(g) {
  const W = +g.width || 0, H = +g.height || 0;
  const out = { edgeX: [], edgeY: [], partX: [], partY: [], sashW: [], sashH: [] };
  if (!W || !H || g.item) return out;
  const cells = (g.cells || []).filter((c) => c.sash && !c.void);
  const sw = [], sh = [], px = [], py = [];
  for (const c of cells) {
    const s = c.sash, n = s.n ? ' ' + s.n : '';
    sw.push({ a: s.x, b: s.x + s.w, title: 'Ширина створки' + n });
    sh.push({ a: s.y, b: s.y + s.h, title: 'Высота створки' + n });
    const inner = c.inner_mullions || [];
    const ys = [...new Set(inner.filter((m) => m.dir === 'h').map((m) => Math.round(m.y1)))].filter((y) => y > s.y + 1 && y < s.y + s.h - 1).sort((p, q) => p - q);
    const xs = [...new Set(inner.filter((m) => m.dir === 'v').map((m) => Math.round(m.x1)))].filter((x) => x > s.x + 1 && x < s.x + s.w - 1).sort((p, q) => p - q);
    if (ys.length) py.push(...chain([s.y, ...ys, s.y + s.h], 'Створка' + n + ' · от кромки до оси импоста'));
    if (xs.length) px.push(...chain([s.x, ...xs, s.x + s.w], 'Створка' + n + ' · от кромки до оси импоста'));
  }
  out.sashW = pack(sw);
  out.sashH = pack(sh);
  out.partX = pack(px, 1);
  out.partY = pack(py, 1);
  // От краёв рамы до осей импостов — одна рама, не фасад (у фасада стоек много, у составного изделия свои цепочки блоков)
  if ((g.frames || []).length <= 1 && g.kind !== 'facade') {
    const axes = (dir, p, total) => [...new Set((g.mullions || []).filter((m) => m.dir === dir).map((m) => Math.round(m[p])))].filter((v) => v > 1 && v < total - 1).sort((a, b) => a - b);
    const rows = (list, total, word) => (list.length >= 2 && list.length <= 4 ? list.map((v) => [{ a: 0, b: v, title: word[0] }, { a: v, b: total, title: word[1] }]) : []);
    out.edgeX = rows(axes('v', 'x1', W), W, ['От левого края до оси импоста', 'От оси импоста до правого края']);
    out.edgeY = rows(axes('h', 'y1', H), H, ['От верха до оси импоста', 'От оси импоста до низа']);
  }
  return out;
}
