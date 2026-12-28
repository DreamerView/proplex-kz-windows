/**
 * Раскрой стекла: прямоугольные стёкла раскладываются по листам так, чтобы каждый рез шёл от края до края
 * заготовки (гильотинный раскрой — так режут на столе: надрез, отлом). Перебираются правила раскладки
 * (куда класть стекло, как делить остаток, в каком порядке брать стёкла), форматы листов и два способа
 * (весь раскрой одним правилом / каждый лист — лучшим правилом); побеждает меньшая площадь листов, затем —
 * больший деловой остаток. Последний лист дополнительно подбирается так, чтобы остаток был одним крупным куском.
 *
 * Чистые функции без Vue и DOM — проверяются в node.
 *
 * pieces:  [{ w, h, ...любые поля (mark, label) }] — по одному на каждое стекло, мм
 * formats: [{ w, h, name?, id? }] — форматы листов, мм
 * opt:     { trim — обрезка кромки с каждой стороны, gap — зазор на рез, remnantMin — деловой остаток от
 *            (меньшая сторона), rotate — можно поворачивать стёкла, effort — 0…3 (сколько вариантов перебирать) }
 */

const PLACE = ['baf', 'bssf', 'blsf', 'tl'];
const SPLIT = ['slas', 'llas', 'minas', 'maxas', 'sas', 'las'];
const tie = (a, b) => a.L - b.L || a.S - b.S || a.w - b.w || a.i - b.i;
const SORTS = {
  area: (a, b) => b.A - a.A || b.L - a.L || tie(a, b),
  long: (a, b) => b.L - a.L || b.S - a.S || tie(a, b),
  short: (a, b) => b.S - a.S || b.L - a.L || tie(a, b),
  perim: (a, b) => b.L + b.S - (a.L + a.S) || b.L - a.L || tie(a, b),
  width: (a, b) => b.w - a.w || b.h - a.h || tie(a, b),
};

/** Лексикографическое «меньше» для кортежей оценок. */
function less(a, b) {
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] < b[k];
  return false;
}

function placeScore(rule, F, pw, ph) {
  const dw = F.w - pw, dh = F.h - ph;
  const s = Math.min(dw, dh), l = Math.max(dw, dh);
  switch (rule) {
    case 'baf': return [F.w * F.h - pw * ph, s, F.y, F.x];
    case 'bssf': return [s, l, F.y, F.x];
    case 'blsf': return [l, s, F.y, F.x];
    default: return [F.y, F.x, s, l]; // tl — сверху слева: стёкла собираются в угол, остаток — одним куском
  }
}

/** Делить остаток заготовки горизонтальным резом (вдоль всей ширины) — иначе вертикальным. */
function splitHoriz(rule, F, pw, ph, rw, bh) {
  switch (rule) {
    case 'sas': return F.w <= F.h;
    case 'las': return F.w > F.h;
    case 'slas': return rw <= bh;
    case 'llas': return rw > bh;
    case 'minas': return pw * bh > rw * ph;
    default: return pw * bh <= rw * ph; // maxas
  }
}

/**
 * Один лист: стёкла по порядку — в лучшую свободную заготовку; заготовка делится двумя резами
 * (первый — через всю заготовку, второй — отделяет стекло). Не влезшие — в rest (в том же порядке).
 */
export function packSheet(items, W, H, o, place, split) {
  const t = o.trim, g = o.gap;
  const free = W - 2 * t > 0 && H - 2 * t > 0 ? [{ x: t, y: t, w: W - 2 * t, h: H - 2 * t }] : [];
  const placed = [], rest = [], cuts = [];
  let used = 0;
  for (const it of items) {
    let best = null;
    const turns = o.rotate && it.w !== it.h ? 2 : 1;
    for (let f = 0; f < free.length; f++) {
      const F = free[f];
      for (let r = 0; r < turns; r++) {
        const pw = r ? it.h : it.w, ph = r ? it.w : it.h;
        if (pw > F.w || ph > F.h) continue;
        const s = placeScore(place, F, pw, ph);
        if (!best || less(s, best.s)) best = { f, r, pw, ph, s };
      }
    }
    if (!best) { rest.push(it); continue; }
    const F = free[best.f], { pw, ph } = best;
    placed.push({ x: F.x, y: F.y, w: pw, h: ph, rot: best.r === 1, it });
    used += it.w * it.h;
    const rw = F.w - pw - g, bh = F.h - ph - g;
    free.splice(best.f, 1);
    if (splitHoriz(split, F, pw, ph, rw, bh)) {
      if (ph < F.h) cuts.push({ x1: F.x, y1: F.y + ph + g / 2, x2: F.x + F.w, y2: F.y + ph + g / 2 });
      if (pw < F.w) cuts.push({ x1: F.x + pw + g / 2, y1: F.y, x2: F.x + pw + g / 2, y2: F.y + ph });
      if (bh > 0) free.push({ x: F.x, y: F.y + ph + g, w: F.w, h: bh });
      if (rw > 0) free.push({ x: F.x + pw + g, y: F.y, w: rw, h: ph });
    } else {
      if (pw < F.w) cuts.push({ x1: F.x + pw + g / 2, y1: F.y, x2: F.x + pw + g / 2, y2: F.y + F.h });
      if (ph < F.h) cuts.push({ x1: F.x, y1: F.y + ph + g / 2, x2: F.x + pw, y2: F.y + ph + g / 2 });
      if (rw > 0) free.push({ x: F.x + pw + g, y: F.y, w: rw, h: F.h });
      if (bh > 0) free.push({ x: F.x, y: F.y + ph + g, w: pw, h: bh });
    }
  }
  return { placed, rest, free, cuts, used };
}

const usefulOf = (free, min) => free.filter((r) => Math.min(r.w, r.h) >= min);
const sumArea = (list) => list.reduce((a, r) => a + r.w * r.h, 0);
const bigArea = (list) => list.reduce((a, r) => Math.max(a, r.w * r.h), 0);

/**
 * Оценка листа при выборе формата / правила: всё оставшееся влезло — меньший лист, крупнее остаток;
 * иначе — плотнее заполненный лист.
 */
function sheetScore(r, fm, o) {
  const area = fm.w * fm.h, useful = usefulOf(r.free, o.remnantMin);
  if (!r.rest.length) return [0, area, -bigArea(useful), -sumArea(useful)];
  return [1, -r.used / area, -bigArea(useful), 0];
}

/** Оценка всего раскроя: меньше площадь листов → больше деловых остатков → крупнее самый большой → меньше листов. */
function planScore(sheets, o) {
  let area = 0, useful = 0, big = 0;
  for (const s of sheets) {
    area += s.fm.w * s.fm.h;
    const u = usefulOf(s.r.free, o.remnantMin);
    useful += sumArea(u);
    big = Math.max(big, bigArea(u));
  }
  return [area, -useful, -big, sheets.length];
}

/** Способ 1: всё одним правилом, формат каждого листа — лучший для него. */
function runWhole(sorted, formats, o, place, split) {
  let rem = sorted;
  const sheets = [];
  while (rem.length) {
    let best = null;
    for (const fm of formats) {
      const r = packSheet(rem, fm.w, fm.h, o, place, split);
      if (!r.placed.length) continue;
      const sc = sheetScore(r, fm, o);
      if (!best || less(sc, best.sc)) best = { r, fm, sc };
    }
    if (!best) break;
    sheets.push(best);
    rem = best.r.rest;
  }
  return sheets;
}

/** Способ 2: каждый лист — лучшим из всех правил и форматов (жадно: самый плотный лист, потом следующий). */
function runGreedy(items, formats, o, combos, sorts) {
  let rem = items;
  const sheets = [];
  while (rem.length) {
    const lists = {};
    for (const k of sorts) lists[k] = rem.slice().sort(SORTS[k]);
    let best = null;
    for (const fm of formats) {
      for (const c of combos) {
        const r = packSheet(lists[c.sort], fm.w, fm.h, o, c.place, c.split);
        if (!r.placed.length) continue;
        const sc = sheetScore(r, fm, o);
        if (!best || less(sc, best.sc)) best = { r, fm, sc };
      }
    }
    if (!best) break;
    sheets.push(best);
    rem = best.r.rest;
  }
  return sheets;
}

/** Последний лист: те же стёкла — на меньший формат или так, чтобы остаток был крупнее. */
function improveLast(sheets, formats, o, combos, sorts) {
  if (!sheets.length) return sheets;
  const last = sheets[sheets.length - 1];
  const its = last.r.placed.map((p) => p.it);
  let best = { ...last, sc: [last.fm.w * last.fm.h, -bigArea(usefulOf(last.r.free, o.remnantMin)), -sumArea(usefulOf(last.r.free, o.remnantMin))] };
  for (const k of sorts) {
    const list = its.slice().sort(SORTS[k]);
    for (const fm of formats) {
      for (const c of combos) {
        if (c.sort !== k) continue;
        const r = packSheet(list, fm.w, fm.h, o, c.place, c.split);
        if (r.rest.length) continue;
        const u = usefulOf(r.free, o.remnantMin);
        const sc = [fm.w * fm.h, -bigArea(u), -sumArea(u)];
        if (less(sc, best.sc)) best = { r, fm, sc };
      }
    }
  }
  // Или те же стёкла — на несколько листов поменьше, если вместе они меньше одного большого
  const one = best.fm.w * best.fm.h;
  const smaller = formats.filter((f) => f.w * f.h < one);
  let alt = null, altArea = one;
  if (smaller.length) {
    for (const k of sorts) {
      const list = its.slice().sort(SORTS[k]);
      for (const c of combos) {
        if (c.sort !== k) continue;
        const sub = runWhole(list, smaller, o, c.place, c.split);
        if (sub.reduce((a, s) => a + s.r.placed.length, 0) !== its.length) continue;
        const area = sub.reduce((a, s) => a + s.fm.w * s.fm.h, 0);
        if (area < altArea) { alt = sub; altArea = area; }
      }
    }
  }
  return [...sheets.slice(0, -1), ...(alt || [best])];
}

/** Детерминированный генератор случайных чисел (одинаковый результат при одинаковых данных). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fits(it, fm, o) {
  const W = fm.w - 2 * o.trim, H = fm.h - 2 * o.trim;
  return (it.w <= W && it.h <= H) || (o.rotate && it.h <= W && it.w <= H);
}

/**
 * Раскрой одного вида стекла.
 * @returns {{ sheets: Array, oversize: Array, totals: object, tried: number }}
 *   sheets[k] = { fmt, w, h, placed: [{ x, y, w, h, rot, piece }], free: [{ x, y, w, h, useful }], cuts: [{ x1, y1, x2, y2 }],
 *                 area, used, useful, waste, usedPct, usefulPct, wastePct } (площади — мм²)
 */
export function checkedStock(rows){
 const ids=new Set();
 return rows.map(({code,w,h,id})=>{
   const stockId=String(id||'').trim().toUpperCase();
   if(!code||!stockId||ids.has(stockId)||![w,h].every(n=>Number.isInteger(n)&&n>0&&n<=9000))
     throw Error('Проверьте уникальные номера, код стекла и размеры остатков в мм');
   ids.add(stockId);
   return {code,w,h,stockId};
 });
}

function fromStock(pieces,formats,o,stock){
 const base=cutGlass(pieces,formats,o);
 let best=base, purchased=base.totals.area;
 const items=pieces.map((p,i)=>({p,i,w:Math.round(p.w),h:Math.round(p.h)})).filter(t=>t.w>0&&t.h>0);
 for(const sign of [1,-1]){
   let left=items.slice().sort((a,b)=>b.h*b.w-a.h*a.w);
   const used=[];
   for(const fm of [...stock].sort((a,b)=>sign*(a.w*a.h-b.w*b.h))){
     if(!left.length)break;
     const choices=['slas','maxas'].map(split=>packSheet(left,fm.w,fm.h,o,'baf',split));
     const r=choices.sort((a,b)=>b.used-a.used)[0];
     if(!r.used)continue;
     used.push({fm,r});left=r.rest;
   }
   if(!used.length)continue;
   const rest=cutGlass(left.map(t=>t.p),formats,o);
   const picked=finish(used,[],o,0);
   const plan=summarize([...picked.sheets,...rest.sheets],rest.oversize,rest.tried);
   if(plan.oversize.length<best.oversize.length||plan.oversize.length===best.oversize.length&&
      (rest.totals.area<purchased||rest.totals.area===purchased&&plan.totals.waste<best.totals.waste)){
     best=plan;purchased=rest.totals.area;
   }
 }
 best.savedArea=Math.max(0,base.totals.area-purchased);
 return best;
}

export function cutGlass(pieces, formats, opt = {}) {
  const o = {
    trim: Math.max(0, +opt.trim || 0), gap: Math.max(0, +opt.gap || 0), remnantMin: Math.max(0, +opt.remnantMin || 0),
    rotate: opt.rotate !== false, effort: opt.effort ?? 2,
  };
  if(opt.stock?.length)return fromStock(pieces,formats,o,opt.stock);
  const fms = (formats || []).filter((f) => +f.w > 0 && +f.h > 0).map((f) => ({ ...f, w: Math.round(+f.w), h: Math.round(+f.h) }));
  const items = [], oversize = [];
  (pieces || []).forEach((p, i) => {
    const w = Math.round(+p.w), h = Math.round(+p.h);
    if (!(w > 0 && h > 0)) return;
    const it = { i, w, h, L: Math.max(w, h), S: Math.min(w, h), A: w * h, p };
    (fms.some((fm) => fits(it, fm, o)) ? items : oversize).push(it);
  });
  if (!items.length || !fms.length) return finish([], oversize.map((x) => x.p), o, 0);

  // Перебор: всеми форматами сразу и каждым форматом отдельно («всё на одном формате» — часто так и закупают,
  // и так бывает выгоднее, чем жадный выбор листа). Объём перебора — по числу стёкол и форматов: страница не должна «зависать»
  const n = items.length;
  const solo = fms.length > 1 ? fms.filter((fm) => items.every((it) => fits(it, fm, o))) : [];
  const work = n * (fms.length + solo.length) / 4;
  const level = work > 900 ? 0 : work > 450 ? Math.min(o.effort, 1) : o.effort;
  const sorts = level >= 2 ? Object.keys(SORTS) : level === 1 ? ['area', 'long', 'short'] : ['area', 'long'];
  const places = level >= 1 ? PLACE : ['baf', 'tl'];
  const splits = level >= 2 ? SPLIT : level === 1 ? ['slas', 'maxas', 'minas'] : ['slas', 'maxas'];
  const combos = [];
  for (const sort of sorts) for (const place of places) for (const split of splits) combos.push({ sort, place, split });
  const P = { sorts, places, splits, combos, greedy: level >= 1 && work <= 300, iters: level >= 3 ? 160 : level === 2 ? 50 : 0 };

  let best = null, bestSc = null, tried = 0;
  for (const set of [fms, ...solo.map((fm) => [fm])]) {
    // Каждым форматом отдельно — вполовину меньше случайных перестановок
    const r = search(items, set, o, set === fms ? P : { ...P, iters: P.iters >> 1 });
    tried += r.tried;
    if (!r.best) continue;
    // Последний лист — и на другой формат из всех выбранных (меньше или с остатком крупнее)
    const plan = set === fms ? r.best : improveLast(r.best, fms, o, combos, sorts);
    const sc = planScore(plan, o);
    if (!best || less(sc, bestSc)) { best = plan; bestSc = sc; }
  }
  return finish(best || [], oversize.map((x) => x.p), o, tried);
}

/** Поиск раскроя на заданных форматах: все правила, жадный выбор листа, случайные порядки, добор последнего листа. */
function search(items, fms, o, P) {
  const { sorts, places, splits, combos } = P;
  let best = null, bestSc = null, tried = 0;
  const consider = (sheets) => {
    tried++;
    if (!sheets.length || sheets.reduce((a, s) => a + s.r.placed.length, 0) !== items.length) return;
    const sc = planScore(sheets, o);
    if (!best || less(sc, bestSc)) { best = sheets; bestSc = sc; }
  };
  const sorted = {};
  for (const k of sorts) sorted[k] = items.slice().sort(SORTS[k]);
  for (const c of combos) consider(runWhole(sorted[c.sort], fms, o, c.place, c.split));
  if (P.greedy) consider(runGreedy(items, fms, o, combos, sorts));
  // Случайные перестановки порядка (детерминированно): ищем раскрой ещё плотнее
  const n = items.length;
  const rand = rng(n * 7919 + fms.length * 104729 + items.reduce((a, x) => (a * 31 + x.w * 3 + x.h) >>> 0, 17));
  for (let k = 0; k < P.iters; k++) {
    const noise = 0.08 + 0.3 * rand();
    const key = new Map(items.map((x) => [x, x.A * (1 + noise * (rand() - 0.5))]));
    const list = items.slice().sort((a, b) => key.get(b) - key.get(a) || tie(a, b));
    consider(runWhole(list, fms, o, places[Math.floor(rand() * places.length)], splits[Math.floor(rand() * splits.length)]));
  }
  if (best) best = improveLast(best, fms, o, combos, sorts);
  return { best, tried };
}

/** Итоги: по каждому листу и всего (площади в мм², проценты от площади листов). */
function finish(sheets, oversize, o, tried) {
  const out = sheets.map(({ r, fm }) => {
    const area = fm.w * fm.h;
    const free = r.free.map((f) => ({ ...f, useful: Math.min(f.w, f.h) >= o.remnantMin }));
    const useful = sumArea(free.filter((f) => f.useful));
    const waste = Math.max(0, area - r.used - useful);
    return {
      fmt: fm, w: fm.w, h: fm.h, placed: r.placed.map(({ it, ...p }) => ({ ...p, piece: it.p })), free, cuts: r.cuts,
      area, used: r.used, useful, waste, ...pcts(r.used, useful, area),
    };
  });
  return summarize(out,oversize,tried);
}
function summarize(out,oversize,tried){
  const area = out.reduce((a, s) => a + s.area, 0), used = out.reduce((a, s) => a + s.used, 0), useful = out.reduce((a, s) => a + s.useful, 0);
  const byFormat = {};
  for (const s of out) {
    const k = s.w + '×' + s.h;
    byFormat[k] ??= { w: s.w, h: s.h, name: s.fmt.name || '', count: 0 };
    byFormat[k].count++;
  }
  const waste = Math.max(0, area - used - useful);
  return {
    sheets: out, oversize, tried,
    totals: {
      sheets: out.length, pieces: out.reduce((a, s) => a + s.placed.length, 0), area, used, useful, waste,
      ...pcts(used, useful, area), byFormat: Object.values(byFormat),
      remnants: out.reduce((a, s) => a + s.free.filter((f) => f.useful).length, 0),
    },
  };
}

const pct = (a, b) => (b > 0 ? Math.round(a / b * 1000) / 10 : 0);
/** Проценты полезно / деловые / отход — в сумме ровно 100 (отход — остаток от округлённых). */
function pcts(used, useful, area) {
  if (!(area > 0)) return { usedPct: 0, usefulPct: 0, wastePct: 0 };
  const usedPct = pct(used, area), usefulPct = Math.min(pct(useful, area), Math.round((100 - usedPct) * 10) / 10);
  return { usedPct, usefulPct, wastePct: Math.max(0, Math.round((100 - usedPct - usefulPct) * 10) / 10) };
}

/**
 * Одинаковые листы (тот же формат и та же раскладка) — одной картой «×N»; у каждого стекла — метки всех листов.
 * @returns [{ sheet, count, nums: [номера листов], marks: [[метки по каждому стеклу]] }]
 */
export function groupSheets(sheets) {
  const out = [], index = new Map();
  sheets.forEach((s, k) => {
    const order = s.placed.map((p, j) => j).sort((a, b) => s.placed[a].y - s.placed[b].y || s.placed[a].x - s.placed[b].x);
    // Одинаковые листы — те же стёкла на тех же местах (с подписью, закалкой, фигурой), те же резы и остатки:
    // карта и печать показывают первый лист группы, поэтому любое отличие — уже другой лист
    const sig = JSON.stringify(s.fmt?.stockId||'')+'|'+s.w + 'x' + s.h + ':' + order.map((j) => {
      const p = s.placed[j], q = p.piece || {};
      return `${p.x},${p.y},${p.w},${p.h},${p.rot ? 1 : 0},${q.label ?? ''},${q.temper ?? ''},${q.shape ?? ''}`;
    }).join(';') + '|' + s.cuts.map((c) => `${c.x1},${c.y1},${c.x2},${c.y2}`).sort().join(';')
      + '|' + s.free.map((f) => `${f.x},${f.y},${f.w},${f.h}`).sort().join(';');
    let g = index.get(sig);
    if (!g) {
      g = { sheet: s, count: 0, nums: [], order, marks: s.placed.map(() => []) };
      index.set(sig, g);
      out.push(g);
    }
    g.count++;
    g.nums.push(k + 1);
    // Стёкла сопоставляются по положению на листе
    const mine = s.placed.map((p, j) => j).sort((a, b) => s.placed[a].y - s.placed[b].y || s.placed[a].x - s.placed[b].x);
    mine.forEach((j, q) => g.marks[g.order[q]].push(s.placed[j].piece));
  });
  return out;
}

/** «3, 4, 5, 7» → «3–5, 7». */
export function ranges(nums) {
  const out = [];
  for (let k = 0; k < nums.length; k++) {
    let e = k;
    while (e + 1 < nums.length && nums[e + 1] === nums[e] + 1) e++;
    out.push(e > k ? nums[k] + '–' + nums[e] : String(nums[k]));
    k = e;
  }
  return out.join(', ');
}

/**
 * Раскрой в фоновом потоке (Web Worker): на сотнях стёкол страница не «замирает» на секунды.
 *   const cutter = glassCutter();
 *   const r = await cutter.cut(pieces, formats, opt); // тот же результат, что cutGlass(pieces, formats, opt)
 *   cutter.stop();                                     // закрыть поток насовсем (ушли со страницы)
 * Отличие одно: стёкла в ответе (placed[].piece, oversize) — копии переданных, с теми же полями.
 * Поток не создался или не загрузился (старый браузер) — считаем здесь же, как раньше.
 * Поток создаётся отсюда: его файл лежит рядом, и адрес остаётся с той же версией /v/<версия>/.
 */
export function glassCutter() {
  let worker = null, off = typeof Worker === 'undefined', closed = false, n = 0;
  const wait = new Map(); // номер задания → { ok, fail, args }
  const here = (args) => cutGlass(...args);
  const cancelled = () => Object.assign(new Error('Раскрой отменён'), { cancelled: true });
  /** Поток не работает: его задания досчитываем здесь же, дальше — без потока. */
  function fallback() {
    off = true;
    worker?.terminate();
    worker = null;
    const left = [...wait.values()];
    wait.clear();
    for (const t of left) { try { t.ok(here(t.args)); } catch (e) { t.fail(e); } }
  }
  function cut(pieces, formats, opt = {}) {
    if (closed) return Promise.reject(cancelled());
    // В поток — простые копии: реактивные объекты Vue (Proxy) передать нельзя
    const args = JSON.parse(JSON.stringify([pieces || [], formats || [], opt || {}]));
    if (!off && !worker) {
      try {
        worker = new Worker(new URL('./glassCut.worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = (e) => {
          const t = wait.get(e.data?.id);
          if (!t) return;
          wait.delete(e.data.id);
          if (e.data.ok) t.ok(e.data.r); else t.fail(new Error(e.data.m));
        };
        worker.onerror = (e) => { e.preventDefault(); fallback(); };
        worker.onmessageerror = () => fallback();
      } catch (e) {
        off = true;
        worker = null;
      }
    }
    if (off) return new Promise((ok) => ok(here(args)));
    const id = ++n;
    return new Promise((ok, fail) => {
      wait.set(id, { ok, fail, args });
      worker.postMessage({ id, args });
    });
  }
  /** Закрыть поток; незаконченные задания получат ошибку с e.cancelled = true. */
  function stop() {
    closed = true;
    worker?.terminate();
    worker = null;
    const left = [...wait.values()];
    wait.clear();
    for (const t of left) t.fail(cancelled());
  }
  return { cut, stop };
}
