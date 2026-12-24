/**
 * Дополнительные размеры чертежа, как на бланках цеха «Задание в цех»: ширина и высота створки, части створки до оси
 * импоста в ней, расстояния от краёв рамы до осей импостов. Каждый размер правится щелчком: у отрезка есть «что двигать».
 * Без Vue: этим же модулем пользуется проверка tests/more-dims.mjs.
 *
 * Возвращает ряды отрезков { a, b, title, … } в координатах изделия (вид изнутри). Что двигать при правке:
 *  inner { path, i, end } — импост i в створке path, end — какой конец отрезка на его оси ('a' или 'b');
 *  act { k: 'mull', dir, at, end } — импосты рамы направления dir на оси at;
 *  act { k: 'sash', dir, path } — ширина ('x') или высота ('y') створки в ячейке path;
 *  same — такие же отрезки других створок (на чертеже размер один, двигаются все).
 *  edgeX / edgeY — на каждый импост рамы свой ряд: от края до оси и от оси до другого края (когда импостов от 2 до 4;
 *                  при одном импосте то же самое уже показывает обычная цепочка);
 *  partX / partY — части створки от её кромки до оси импоста в створке;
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
    sw.push({ a: s.x, b: s.x + s.w, title: 'Ширина створки' + n, act: { k: 'sash', dir: 'x', path: c.path } });
    sh.push({ a: s.y, b: s.y + s.h, title: 'Высота створки' + n, act: { k: 'sash', dir: 'y', path: c.path } });
    const inner = c.inner_mullions || [];
    const ys = [...new Set(inner.filter((m) => m.dir === 'h').map((m) => Math.round(m.y1)))].filter((y) => y > s.y + 1 && y < s.y + s.h - 1).sort((p, q) => p - q);
    const xs = [...new Set(inner.filter((m) => m.dir === 'v').map((m) => Math.round(m.x1)))].filter((x) => x > s.x + 1 && x < s.x + s.w - 1).sort((p, q) => p - q);
    // Отрезок до оси импоста двигает этот импост; последний (от оси до кромки) — импост в своём начале
    const parts = (pts, dir, p) => chain(pts, 'Створка' + n + ' · от кромки до оси импоста').map((d, k) => {
      const end = k < pts.length - 2 ? 'b' : 'a', at = end === 'b' ? d.b : d.a;
      const i = inner.findIndex((m) => m.dir === dir && Math.round(m[p]) === at);
      return i < 0 ? d : { ...d, inner: { path: c.path, i, end } };
    });
    if (ys.length) py.push(...parts([s.y, ...ys, s.y + s.h], 'h', 'y1'));
    if (xs.length) px.push(...parts([s.x, ...xs, s.x + s.w], 'v', 'x1'));
  }
  out.sashW = pack(sw);
  out.sashH = pack(sh);
  out.partX = pack(px, 2);
  out.partY = pack(py, 2);
  // От краёв рамы до осей импостов — одна рама, не фасад (у фасада стоек много, у составного изделия свои цепочки блоков)
  if ((g.frames || []).length <= 1 && g.kind !== 'facade') {
    const axes = (dir, p, total) => [...new Set((g.mullions || []).filter((m) => m.dir === dir).map((m) => Math.round(m[p])))].filter((v) => v > 1 && v < total - 1).sort((a, b) => a - b);
    const rows = (list, total, word) => (list.length >= 2 && list.length <= 4 ? list.map((v) => [{ a: 0, b: v, title: word[0], act: { k: 'mull', dir: word[2], at: v, end: 'b' } }, { a: v, b: total, title: word[1], act: { k: 'mull', dir: word[2], at: v, end: 'a' } }]) : []);
    out.edgeX = rows(axes('v', 'x1', W), W, ['От левого края до оси импоста', 'От оси импоста до правого края', 'v']);
    out.edgeY = rows(axes('h', 'y1', H), H, ['От верха до оси импоста', 'От оси импоста до низа', 'h']);
  }
  return out;
}
