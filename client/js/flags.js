/**
 * Маленький флаг страны производителя рядом с набором фурнитуры (верхняя панель расчёта, окно створки, схема сборки).
 * Страна — у бренда набора («Бренды» → «Страна»). Флаг рисуется полосами CSS: эмодзи-флаги Windows не показывает.
 */
const FLAGS = {
  'италия': { title: 'Италия', bg: 'linear-gradient(90deg, #009246 0 33.4%, #ffffff 33.4% 66.6%, #ce2b37 66.6%)' },
  'германия': { title: 'Германия', bg: 'linear-gradient(180deg, #000000 0 33.4%, #dd0000 33.4% 66.6%, #ffce00 66.6%)' },
  'австрия': { title: 'Австрия', bg: 'linear-gradient(180deg, #ed2939 0 33.4%, #ffffff 33.4% 66.6%, #ed2939 66.6%)' },
  'россия': { title: 'Россия', bg: 'linear-gradient(180deg, #ffffff 0 33.4%, #0039a6 33.4% 66.6%, #d52b1e 66.6%)' },
  // Турция: красное поле, белый полумесяц (белый круг, поверх — красный со сдвигом) и точка-звезда
  'турция': { title: 'Турция', bg: 'radial-gradient(circle at 62% 50%, #ffffff 0 1.1px, transparent 1.4px), radial-gradient(circle at 43% 50%, #e30a17 0 3px, transparent 3.3px), radial-gradient(circle at 36% 50%, #ffffff 0 3.7px, transparent 4px), #e30a17' },
  'китай': { title: 'Китай', bg: 'radial-gradient(circle at 24% 32%, #ffde00 0 2.2px, transparent 2.5px), #de2910' },
  'казахстан': { title: 'Казахстан', bg: 'radial-gradient(circle at 52% 46%, #ffd500 0 2.6px, transparent 2.9px), #00afca' },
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
