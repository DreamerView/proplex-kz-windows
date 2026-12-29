import { OPENING_NAMES, vals } from './cond.js';

// Only direct dependencies belong here. Inclusion and quantities come from /try.
export function referencesParam(item, code) {
  if (code === 'opening') return true;
  return String(item.opt || '').split(/[\s|]+/).some(atom =>
    atom.startsWith(code + '=') || atom.startsWith(code + '!='));
}

export function parameters(kit, cfg, openings) {
  const rows = kit.params.map(p => ({
    key: p.code, title: p.name, choices: vals(p.vals), def: p,
    scope: +p.per_sash ? 'Створка' : 'Набор'
  }));
  const add = (key, title, options) => rows.push({ key, title, scope: 'Изделие', choices: Object.entries(options) });
  add('opening', 'Открывание', Object.fromEntries(openings.map(k => [k, OPENING_NAMES[k]])));
  if (cfg.opening !== 'tilt') add('hand', 'Петли из комнаты', { L: 'Слева', R: 'Справа' });
  if (kit.hardware.kind === 'door') add('dir', 'Направление открывания', { in: 'Внутрь', out: 'Наружу' });
  return rows;
}

export function limits(item) {
  const out = [];
  for (const [key, label, unit] of [['w','FFB','мм'], ['h','FFH','мм'], ['kg','Масса','кг']]) {
    const a = item[key + '_from'], b = item[key + '_to'];
    const low = a != null && a !== '', high = b != null && b !== '';
    if (low || high) out.push(label + ' ' + (low && high ? a + '–' + b : low ? 'от ' + a : 'до ' + b) + ' ' + unit);
  }
  return out.join(' · ');
}

const reasons = {
  off: 'Выключено', opening: 'Нет · открывание', w: 'Нет · ширина', h: 'Нет · высота',
  kg: 'Нет · масса', cond: 'Нет · условие', removed: 'Исключено'
};

export function detailRows(kit, result, key, mode, search) {
  const included = new Map((result?.items || []).map(row => [+row.id, row]));
  const q = search.trim().toLowerCase();
  const rows = [];
  for (const item of kit.items) {
    const hit = included.get(+item.id);
    if (mode === 'related' && !referencesParam(item, key)) continue;
    if (mode === 'included' && !hit) continue;
    if (q && ![item.sku,item.name,item.opt].some(x => String(x ?? '').toLowerCase().includes(q))) continue;
    const reason = result ? reasons[result.why?.[item.id]] || 'Не вошла' : '—';
    rows.push({ item, hit, reason, limits: limits(item) });
  }
  return rows.sort((a,b) => Number(!!b.hit) - Number(!!a.hit));
}
