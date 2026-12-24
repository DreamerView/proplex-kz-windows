// Форматтер на каждое число создавался заново (в 50 раз медленнее) — один на каждое число знаков после запятой
const NF = {};
const nf = (d) => NF[d] || (NF[d] = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }));

export const num = (v, digits = 0) => nf(digits).format(Number(v) || 0);
export const money = (v) => `${nf(0).format(Math.round(Number(v) || 0))} ₸`;

/** '2026-11-29' или '2026-11-29 10:00:00' → '29.11.2026' */
export const date = (v) => {
  if (!v) return '—';
  const [y, m, d] = String(v).slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};

/**
 * Версия программы словами: «V 1.0.0.2 от 24.12.2026»; номера нет (старый пакет) — «сборка 247».
 * v — { label, date, version | build }.
 */
export const verName = (v) => {
  if (!v) return '—';
  if (v.label) return 'V ' + v.label + (v.date ? ' от ' + String(v.date).slice(0, 10).split('-').reverse().join('.') : '');
  const b = v.version ?? v.build;
  return b ? 'сборка ' + b : '—';
};

/** Сегодня по местному времени (toISOString дал бы дату по UTC — в Казахстане до 5 утра это «вчера»). */
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Цвет статуса заказа в воронке. */
export const STATUS_TONE = {
  draft: 'draft', new: 'blue', measure: 'violet', measured: 'violet', offer: 'amber', contract: 'teal',
  prepaid: 'teal', production: 'orange', ready: 'green', installing: 'green', done: 'gray', lost: 'red',
};

/** Номер заказа без года: «2026-0003» → «003» (полный номер — в документах). */
export const shortNo = (n) => {
  const m = /^\d{4}-(\d+)$/.exec(String(n || ''));
  return m ? String(+m[1]).padStart(3, '0') : String(n || '');
};

/** Материал изделия по снимку расчёта: 'ALU' — алюминий, 'ПВХ' — пластик, '' — не профильное изделие (сетка, стеклопакет). */
export const matTag = (snap) => {
  const g = snap?.geometry;
  if (!g || g.item) return '';
  return snap.system?.material === 'alu' || g.material === 'alu' || snap.system?.thermal || /AL HAUSE|алюмини/i.test(snap.description?.system || '') ? 'ALU' : 'ПВХ';
};
