/**
 * Вид стекла по формуле и группе — один для чертежа, объёма и подбора.
 * Узорчатые (рифлёные) узнаются по названию рисунка в формуле: 4кризет-16-4, 4шиншилла-…
 */
export const PATTERN_RE = /узор|рифл|кризет|шинш|флора|дельт|маруш|листь|мороз/;

export function glassLook(gl) {
  if (!gl || gl.kind === 'panel') return 'panel';
  const f = String(gl.formula || '').toLowerCase(), cat = String(gl.category || '').toLowerCase();
  const shade = [f,gl.subgroup,gl.name,cat].join(' ').toLowerCase();
  if (/бронз|bronze/.test(shade)) return 'bronze';
  if (/графит|graphite|grey|gray|сер(ое|ый|ая)/.test(shade)) return 'graphite';
  if (/голуб|син(ее|ий|яя)|blue/.test(shade)) return 'blue';
  if (/зел[её]н|green/.test(shade)) return 'green';
  if (PATTERN_RE.test(f)) return 'pattern';
  if (/сат|мат/.test(f) || (cat.startsWith('мат') && !PATTERN_RE.test(f))) return 'frost';
  if (/зерк|stopsol/.test(f)) return 'mirror';
  if (/бронз/.test(f)) return 'bronze';
  if (/граф|сер/.test(f)) return 'graphite';
  if (/голуб|син/.test(f)) return 'blue';
  if (/зел/.test(f)) return 'green';
  if (/mf/.test(f)) return 'mf';
  if (/\d\.\d\.\d|зак/.test(f) || cat.startsWith('безоп')) return 'triplex';
  if (cat.startsWith('одинар') || !f.includes('-')) return 'single';
  if (/i$|ar/.test(f)) return 'lowe';
  return 'clear';
}

/** Три тона (свет → тень) для заливки стекла этого вида. */
export const LOOK_TONES = {
  clear: ['#dcedf9', '#b6d6ef', '#8fbde3'], lowe: ['#e2f1f1', '#bcdcdf', '#94c2cc'], mf: ['#d7e3ec', '#a9bfd0', '#6f8ea8'],
  bronze: ['#d9c2a3', '#a98762', '#7a5c3d'], graphite: ['#a9b1b8', '#6f787f', '#454c52'], blue: ['#cfe3f3', '#7fb0d6', '#4f86b3'],
  green: ['#d6ebe0', '#86b8a0', '#5a8f76'], mirror: ['#f4f7fa', '#c3cfd9', '#8fa2b2'], triplex: ['#def2ec', '#b4dbd2', '#8cc0b5'],
  single: ['#e8f4fb', '#cfe6f6', '#b9d8ee'], frost: ['#f6f8f9', '#e6ebef', '#dbe2e7'], pattern: ['#eef2f4', '#dfe6ea', '#c9d2d8'],
  panel: ['#f7f7f5', '#efefec', '#e2e2de'],
};

/** Цвет образца в подборе: свой оттенок позиции или по виду. */
export const glassColor = gl => /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(gl?.tint || '') ? gl.tint : '';
export const swatch = (gl) => glassColor(gl) || LOOK_TONES[glassLook(gl)][1];

/**
 * Вид стекла по названию листа или формуле — для цеха: крупная цветная метка, чтобы не перепутать стекло при резке.
 * «4 мм бронза» → bronze, «4 мм энергосберегающее (i)» и «4-16-4i» → lowe, «4 мм прозрачное М1» → clear.
 */
export function glassType(text) {
  const f = String(text || '').toLowerCase();
  if (PATTERN_RE.test(f)) return 'pattern';
  if (/сатин|мат(ов|\b)/.test(f)) return 'frost';
  if (/зерк|stopsol/.test(f)) return 'mirror';
  if (/бронз/.test(f)) return 'bronze';
  if (/граф|сер(ое|ый|ая)/.test(f)) return 'graphite';
  if (/голуб|син/.test(f)) return 'blue';
  if (/зел[её]н/.test(f)) return 'green';
  if (/mf|мульти/.test(f)) return 'mf';
  if (/триплекс|\d\.\d\.\d/.test(f)) return 'triplex';
  if (/энерг|low-?e|[\d\s]i\b|\(i\)|ar\b|аргон/.test(f)) return 'lowe';
  if (/закал/.test(f)) return 'tempered';
  return 'clear';
}
export const GLASS_TYPES = {
  clear: 'Прозрачное', lowe: 'Энергосберегающее', mf: 'Мультифункциональное', bronze: 'Бронза', graphite: 'Графит', blue: 'Голубое',
  green: 'Зелёное', mirror: 'Зеркальное', triplex: 'Триплекс', frost: 'Матовое', pattern: 'Узорчатое', tempered: 'Закалённое',
};
