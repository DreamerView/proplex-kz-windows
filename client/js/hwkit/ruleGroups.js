import { fitsOpening, condWords, OPENING_NAMES } from './cond.js';
import { limits } from './parameterRules.js';

export function groupRules(kit, order, slots, cfg, filter) {
  const q = filter.search.trim().toLowerCase();
  const groups = new Map(order.map(key => [key, []]));
  for (const it of kit.items) {
    const key = Object.hasOwn(slots, it.slot) ? it.slot : 'extra';
    if (filter.group && filter.group !== key) continue;
    if (!filter.all && !fitsOpening(it, cfg.opening)) continue;
    if (q && ![it.name, it.sku, it.opt, slots[key]?.name].some(v => String(v || '').toLowerCase().includes(q))) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ it, range: limits(it) || 'Без ограничений' });
  }
  return Array.from(groups, ([key, rows]) => ({ key, rows, title: slots[key]?.name || key }))
    .filter(g => g.rows.length);
}

export const fixing = it => it.mount_on === 'frame' ? 'На раму' : it.mount_on === 'sash' ? 'На створку' : it.mount_on || '—';
export const screws = it => +it.screws || +it.a_screws || 0;
export const finish = it => ({handle:'По ручке', hinge_cover:'По накладкам'})[it.color_by] || it.color_by || '—';
export const openingText = it => it.opening && it.opening !== 'any'
  ? it.opening.split(',').map(k => OPENING_NAMES[k.trim()] || k).join(', ') : 'По типу узла';
export const conditions = (it, kit) => condWords(it.opt, kit.params, kit.options).map(x => x.text).join(' · ');
export function outcome(item, result) {
  if (!result) return 'Нет результата';
  const found = result.items.find(x => +x.id === +item.id);
  if (found) return 'В составе · ' + Number(found.qty) + ' ' + (found.unit || 'шт');
  const reason = { off:'выключена', opening:'тип открывания', w:'ширина', h:'высота', kg:'масса', cond:'условие', removed:'исключена' };
  return 'Не входит' + (reason[result.why?.[item.id]] ? ' · ' + reason[result.why[item.id]] : '');
}
