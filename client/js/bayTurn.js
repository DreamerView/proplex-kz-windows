/**
 * Эркер и угол 90° в объёме («3D» и «Живой»): оси поворота блоков и полосы по высоте.
 *
 * Ось — вертикальный соединитель «эркер» / «угол» в любом месте изделия: между блоками «рядом» на верхнем уровне
 * и внутри рядов «друг над другом». Соединители соседних рядов на одном месте (тот же артикул, угол и зазор) — одна
 * ось: труба идёт через ряды без разрыва, H-профиль между рядами режется по трубе. По высоте изделие делится на
 * полосы с одинаковым набором осей; блок в полосе повёрнут на все оси этой полосы левее него. Узкая полоса
 * (уже 200 мм — соединитель между рядами или разница высот блоков) — вместе с соседней, где осей больше.
 */
const NEAR = 3;     // мм: соединители рядов на одной оси
const SLIT = 200;   // мм: полоса уже — щель между рядами, а не ряд

/** Угол внутри помещения у соединителя: 90…180, по умолчанию угол — 90, эркер — 135. */
export const bayAngle = (j) => Math.max(j.sku==='PR 5.056'?85:90, Math.min(180, +j.angle || (j.kind === 'corner' ? 90 : 135)));

export function bayLayout(g) {
  const W = +g.width || 0, H = +g.height || 0;
  // Оси: x — середина зазора, w — зазор между рамами (по развёртке), ranges — где по высоте есть соединитель
  const lines = [];
  const js = (g.connectors || [])
    .filter((j) => j.dir === 'v' && (j.kind === 'bay' || j.kind === 'corner') && j.h > 0)
    .sort((p, q) => p.y - q.y);
  for (const j of js) {
    const x = j.x + j.w / 2, a = bayAngle(j), id = j.sku || j.name || '';
    let L = lines.find((l) => Math.abs(l.x - x) <= NEAR && Math.abs(l.w - j.w) <= NEAR && l.a === a && l.kind === j.kind && l.id === id);
    if (!L) lines.push((L = { x, w: j.w, a, kind: j.kind, id, j, js: [], ranges: [] }));
    L.js.push(j);
    const last = L.ranges[L.ranges.length - 1];
    if (last && j.y - last[1] <= SLIT) last[1] = Math.max(last[1], j.y + j.h);
    else L.ranges.push([j.y, j.y + j.h]);
  }
  lines.sort((p, q) => p.x - q.x);
  // t — поворот блока справа от оси, градусы: эркер выпуклый на улицу (дальние края — к комнате)
  lines.forEach((l, i) => { l.i = i; l.t = -(180 - l.a); });

  // Полосы по высоте: границы — края соединителей
  const covers = (l, y) => l.ranges.some(([a, b]) => y > a && y < b);
  let ys = [0, H, ...lines.flatMap((l) => l.ranges.flat())].map((y) => Math.max(0, Math.min(H, y))).sort((p, q) => p - q);
  ys = ys.filter((y, i) => i === 0 || y - ys[i - 1] > 0.5);
  let bands = ys.slice(0, -1).map((y0, i) => {
    const y1 = ys[i + 1], m = (y0 + y1) / 2;
    return { y0, y1, act: lines.filter((l) => covers(l, m)).map((l) => l.i) };
  });
  if (!bands.length) bands = [{ y0: 0, y1: H, act: [] }];
  const same = (p, q) => p.act.join() === q.act.join();
  const merge = (list) => list.reduce((acc, b) => {
    const p = acc[acc.length - 1];
    if (p && same(p, b)) p.y1 = b.y1; else acc.push({ ...b });
    return acc;
  }, []);
  bands = merge(bands);
  // Узкая полоса — к соседней, где осей больше (при равенстве — к верхней)
  for (let i = 0; i < bands.length && bands.length > 1; i++) {
    const b = bands[i];
    if (b.y1 - b.y0 >= SLIT) continue;
    const p = bands[i - 1], n = bands[i + 1];
    const to = !p ? n : !n ? p : n.act.length > p.act.length ? n : p;
    to.y0 = Math.min(to.y0, b.y0);
    to.y1 = Math.max(to.y1, b.y1);
    bands.splice(i, 1);
    i--;
  }
  bands = merge(bands);

  // Разворот всего изделия — по полосе, где осей больше всего: крайние блоки смотрят симметрично
  const main = bands.reduce((m, b) => (b.act.length > m.act.length || (b.act.length === m.act.length && b.y1 - b.y0 > m.y1 - m.y0) ? b : m), bands[0]);
  const abs = [0];
  main.act.forEach((i, k) => abs.push(abs[k] + lines[i].t));
  const center = -(Math.min(...abs) + Math.max(...abs)) / 2 || 0;

  /** Полоса на высоте y (вне изделия — крайняя). */
  const bandAt = (y) => bands.find((b) => y < b.y1) || bands[bands.length - 1];
  /** Оси, на которые повёрнута точка (x, y): оси её полосы левее x, слева направо. */
  const chainAt = (x, y) => bandAt(y).act.filter((i) => lines[i].x < x);
  const keyOf = (chain) => chain.join('.');
  /** Блоки полосы (по развёртке): от края зазора одной оси до края следующей. */
  const segments = (b) => b.act.concat([null]).map((i, n) => {
    const p = n ? lines[b.act[n - 1]] : null;
    return { x0: p ? p.x + p.w / 2 : 0, x1: i === null ? W : lines[i].x - lines[i].w / 2, chain: b.act.slice(0, n) };
  });
  /** Отрезок [a, b] на высоте y — по кускам между осями, с разрезом по оси (подоконник, отлив, доборы). */
  const spans = (a, bx, y) => {
    const pts = [a, ...bandAt(y).act.map((i) => lines[i].x).filter((x) => x > a && x < bx), bx];
    return pts.slice(0, -1).map((p, k) => ({ a: p, b: pts[k + 1], chain: chainAt((p + pts[k + 1]) / 2, y) }));
  };
  /** То же, но без зазоров осей — для горизонтального соединителя между рядами (труба идёт сквозь него). */
  const pieces = (a, bx, y) => {
    const out = [];
    let p = a;
    for (const i of bandAt(y).act) {
      const l = lines[i], l0 = l.x - l.w / 2, l1 = l.x + l.w / 2;
      if (l1 <= a || l0 >= bx) continue;
      if (l0 > p) out.push({ a: p, b: l0 });
      p = Math.max(p, l1);
    }
    if (bx > p) out.push({ a: p, b: bx });
    return out.map((s) => ({ ...s, chain: chainAt((s.a + s.b) / 2, y) }));
  };
  /** Соединитель j — ось поворота в своей полосе? Тогда его рисует ось (труба / угол), а не вставка. */
  const isHinge = (j) => {
    const l = lines.find((q) => q.js.includes(j));
    return !!l && bandAt(j.y + j.h / 2).act.includes(l.i);
  };
  /** Куски осей по полосам: труба / угол на всю высоту ряда (или нескольких рядов), chain — оси левее. */
  const hinges = [];
  for (const l of lines) {
    for (const [r0, r1] of l.ranges) {
      for (const b of bands) {
        if (!b.act.includes(l.i)) continue;
        const y0 = Math.max(r0, b.y0), y1 = Math.min(r1, b.y1);
        if (y1 - y0 > 1) hinges.push({ line: l, y0, y1, chain: b.act.filter((i) => lines[i].x < l.x) });
      }
    }
  }
  return { lines, bands, center, any: hinges.length > 0, hinges, bandAt, chainAt, keyOf, segments, spans, pieces, isHinge };
}
