/**
 * Строки бланка «Задание в цех» по отрезкам изделия (sheets.products[].bars): профиль с армированием в той же строке
 * и штапик. Без Vue — этим же модулем пользуется проверка tests/job-blank.mjs.
 */
const SIDE = { верх: 'Верх', низ: 'Низ', лево: 'Лево', право: 'Право' };
const ROLE_T = { frame: 'Рама', sash: 'Створка', door_sash: 'Створка', mullion: 'Импост', shtulp: 'Штульп', threshold: 'Порог' };
/** Углы реза торцов: 45, 90, V (импост с вырезом), «45/90» — стойка рамы на пороге. */
const angles = (a) => { const s = String(a ?? 90); return s.includes('/') ? s.split('/') : [s, s]; };
export const deg = (a) => (a === 'V' ? 'V' : a + '°');

/** Ориентация отрезка: сторона рамы или створки по подписи, импост — вертикальный или горизонтальный. */
function orient(b) {
  const side = (b.label.match(/ (верх|низ|лево|право)(?: |$)/) || [])[1];
  if (side) return SIDE[side];
  if (/вертик/.test(b.label) || b.dir === 'v') return 'Верт';
  if (/гориз/.test(b.label) || b.dir === 'h') return 'Гориз';
  return '';
}
/** Элемент без стороны: «Створка 2 верх» → «Створка 2», «Импост вертик.» → «Импост». */
const part = (b) => b.label.replace(/ (верх|низ|лево|право)(?= |$)/, '').replace(/ (вертик|гориз)\.?/, '').replace(/\s*\(.*\)$/, '').trim() || ROLE_T[b.role] || '';

/** Строки таблиц бланка по отрезкам изделия: одинаковые отрезки — одной строкой с количеством на одно изделие. */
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
    const o = orient(b), t = part(b), rf = b.rf || null;
    const k = [b.sku, t, b.len, a1, a2, o, rf ? rf.sku + '/' + rf.len : ''].join('|');
    const r = prof.get(k) || { sku: b.sku, name: b.name, part: t, len: b.len, a1, a2, o, rf, n: 0, r: /арка/.test(b.label) && arc ? arc.r : null };
    r.n++;
    prof.set(k, r);
    if (rf) { const rk = rf.sku + '|' + rf.len; rfUsed.set(rk, (rfUsed.get(rk) || 0) + 1); }
  }
  // Армирование без своей строки профиля (штульп, добор, расчёты, зафиксированные до версии 258) — отдельными строками
  const rest = new Map();
  for (const b of p.bars || []) {
    if (!b.reinf) continue;
    const rk = b.sku + '|' + b.len;
    if (rfUsed.get(rk) > 0) { rfUsed.set(rk, rfUsed.get(rk) - 1); continue; }
    const r = rest.get(rk) || { sku: '', name: '', part: b.label, len: null, a1: '', a2: '', o: '', rf: { sku: b.sku, len: b.len }, n: 0, r: null, only: true };
    r.n++;
    rest.set(rk, r);
  }
  // Отрезки вне карты раскроя профиля (порожный уплотнитель двери): без углов, сторона — как на бланке цеха
  const extra = new Map();
  for (const x of p.extra || []) {
    const k = x.sku + '|' + x.len + '|' + (x.side || '');
    const r = extra.get(k) || { sku: x.sku, name: x.name, part: '', len: x.len, a1: '', a2: '', o: SIDE[x.side] || '', rf: null, n: 0, r: null };
    r.n++;
    extra.set(k, r);
  }
  return { prof: [...prof.values(), ...extra.values(), ...rest.values()], bead: [...bead.values()].sort((a, b) => a.len - b.len) };
}
