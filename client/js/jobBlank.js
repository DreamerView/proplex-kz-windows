/**
 * Строки бланка «Задание в цех» по отрезкам изделия (sheets.products[].bars): профиль с армированием в той же строке
 * и штапик. Без Vue — этим же модулем пользуется проверка tests/job-blank.mjs.
 */
const SIDE = { верх: 'Верх', низ: 'Низ', лево: 'Лево', право: 'Право' };
/** Сторона → направление отрезка: верх и низ — горизонтальные, лево и право — вертикальные. */
const HV = { верх: 'Гориз', низ: 'Гориз', лево: 'Верт', право: 'Верт', сверху: 'Гориз', снизу: 'Гориз', слева: 'Верт', справа: 'Верт' };
/** Углы реза торцов: 45, 90, V (импост с вырезом), «45/90» — стойка рамы на пороге. */
const angles = (a) => { const s = String(a ?? 90); return s.includes('/') ? s.split('/') : [s, s]; };
export const deg = (a) => (a === 'V' ? 'V' : a + '°');
/**
 * Артикул армирования на бланке — коротко, как называют в цехе: «614 · 2,0» из наименования «614 · труба 50×40 · 2,0 мм».
 * Наименования нет (расчёт зафиксирован раньше) или оно без сечения — артикул как есть.
 */
export function rfCode(rf) {
  const m = String(rf?.name || '').match(/^(.+?) · .+ · ([\d,.]+) мм$/);
  return m ? m[1] + ' · ' + m[2] : rf?.sku || '';
}

/**
 * Ориентация отрезка: [сторона рамы или створки по подписи, направление]. Импост — вертикальный или горизонтальный,
 * добор — по стороне («Добор снизу»), порог — горизонтальный.
 */
function orient(b) {
  const side = (b.label.match(/ (верх|низ|лево|право)(?: |$)/) || [])[1];
  if (side) return [side, HV[side]];
  const add = (b.label.match(/ (сверху|снизу|слева|справа)(?: |$)/) || [])[1];
  if (add) return ['', HV[add]];
  if (/вертик/.test(b.label) || b.dir === 'v') return ['', 'Верт'];
  if (/гориз/.test(b.label) || b.dir === 'h' || /^threshold/.test(b.role || '')) return ['', 'Гориз'];
  return ['', ''];
}

/**
 * Строки таблиц бланка по отрезкам изделия. Одинаковые отрезки — одной строкой с количеством на одно изделие, как на
 * бланках цеха: «Рама 1326 × 2 Верт», «Рама 3306 × 2 Гориз». Одинаковые — артикул, размер, углы, направление и
 * армирование. Отрезок, который один такой, сохраняет свою сторону (Верх, Низ, Лево, Право).
 * rf — есть ли армирование хоть в одной строке, radius — есть ли радиус (у алюминия колонок армирования не будет).
 */
export function blankRows(p) {
  const prof = new Map(), bead = new Map(), rfUsed = new Map();
  const arc = (p.geometry?.shape?.frame_sides || []).find((s) => s.arc);
  for (const b of p.bars || []) {
    if (b.mosq || b.reinf) continue;
    const [a1, a2] = angles(b.angle);
    if (b.bead) {
      const k = [b.sku, b.len, a1, a2].join('|');
      const r = bead.get(k) || { sku: b.sku, name: b.name, len: b.len, a1, a2, n: 0 };
      r.n++;
      bead.set(k, r);
      continue;
    }
    const [side, hv] = orient(b), rf = b.rf || null;
    const rad = /арка/.test(b.label) && arc ? arc.r : null;
    const k = [b.sku, b.len, a1, a2, hv, rf ? rf.sku + '/' + rf.len : '', rad || ''].join('|');
    const r = prof.get(k) || { sku: b.sku, name: b.name, len: b.len, a1, a2, hv, side, rf, n: 0, r: rad };
    r.n++;
    prof.set(k, r);
    if (rf) { const rk = rf.sku + '|' + rf.len; rfUsed.set(rk, (rfUsed.get(rk) || 0) + 1); }
  }
  for (const r of prof.values()) r.o = r.n === 1 && r.side ? SIDE[r.side] : r.hv;
  // Армирование без своей строки профиля (штульп, добор, расчёты, зафиксированные до версии 258) — отдельными строками
  const rest = new Map();
  for (const b of p.bars || []) {
    if (!b.reinf) continue;
    const rk = b.sku + '|' + b.len;
    if (rfUsed.get(rk) > 0) { rfUsed.set(rk, rfUsed.get(rk) - 1); continue; }
    const r = rest.get(rk) || { sku: '', name: b.label, len: null, a1: '', a2: '', o: '', rf: { sku: b.sku, len: b.len }, n: 0, r: null, only: true };
    r.n++;
    rest.set(rk, r);
  }
  // Отрезки вне карты раскроя профиля (порожный уплотнитель двери): без углов, сторона — как на бланке цеха
  const extra = new Map();
  for (const x of p.extra || []) {
    const k = x.sku + '|' + x.len + '|' + (x.side || '');
    const r = extra.get(k) || { sku: x.sku, name: x.name, len: x.len, a1: '', a2: '', o: SIDE[x.side] || '', rf: null, n: 0, r: null };
    r.n++;
    extra.set(k, r);
  }
  const rows = [...prof.values(), ...extra.values(), ...rest.values()];
  return { prof: rows, bead: [...bead.values()].sort((a, b) => a.len - b.len), rf: rows.some((r) => r.rf), radius: rows.some((r) => r.r) };
}
