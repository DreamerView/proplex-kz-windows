/**
 * Маленький флаг страны производителя рядом с набором фурнитуры (верхняя панель расчёта, окно створки, схема сборки).
 * Страна — у бренда набора («Бренды» → «Страна»). Флаг рисуется полосами CSS: эмодзи-флаги Windows не показывает.
 */
const FLAGS = {
  'италия': { title: 'Италия', bg: 'linear-gradient(90deg, #009246 0 33.4%, #ffffff 33.4% 66.6%, #ce2b37 66.6%)' },
};

/** country → { title, style } или null (страны нет в списке). */
export function countryFlag(country) {
  const f = FLAGS[String(country || '').trim().toLowerCase().replace('ё', 'е')];
  if (!f) return null;
  return {
    title: f.title,
    style: { display: 'inline-block', flex: '0 0 auto', width: '18px', height: '12px', borderRadius: '2px', verticalAlign: '-1px',
      background: f.bg, boxShadow: '0 0 0 1px rgba(0, 0, 0, .18)' },
  };
}
