// Сумма прописью (тенге) — для КП и счетов.
import { i18n } from './i18n.js';

const ONES = [['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'],
  ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять']];
const TEENS = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
const TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
const HUNDREDS = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];
// [формы: 1, 2–4, 5+], род: 0 — мужской, 1 — женский
const SCALES = [[['', '', ''], 0], [['тысяча', 'тысячи', 'тысяч'], 1], [['миллион', 'миллиона', 'миллионов'], 0], [['миллиард', 'миллиарда', 'миллиардов'], 0]];

const plural = (n, forms) => {
  const a = n % 100, b = n % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b === 1) return forms[0];
  if (b >= 2 && b <= 4) return forms[1];
  return forms[2];
};

function triad(n, gender) {
  const out = [HUNDREDS[Math.floor(n / 100)]];
  const t = n % 100;
  if (t >= 10 && t < 20) out.push(TEENS[t - 10]);
  else out.push(TENS[Math.floor(t / 10)], ONES[gender][t % 10]);
  return out.filter(Boolean).join(' ');
}

// Казахский: числительные не склоняются и не имеют рода — «бір мың екі жүз отыз төрт теңге»
const KK_ONES = ['', 'бір', 'екі', 'үш', 'төрт', 'бес', 'алты', 'жеті', 'сегіз', 'тоғыз'];
const KK_TENS = ['', 'он', 'жиырма', 'отыз', 'қырық', 'елу', 'алпыс', 'жетпіс', 'сексен', 'тоқсан'];
const KK_SCALES = ['', 'мың', 'миллион', 'миллиард'];
function amountKk(n) {
  if (n === 0) return 'Нөл теңге';
  const parts = [];
  for (let i = 0; n > 0 && i < KK_SCALES.length; i++, n = Math.floor(n / 1000)) {
    const t = n % 1000;
    if (!t) continue;
    const h = Math.floor(t / 100);
    parts.unshift([h ? KK_ONES[h] + ' жүз' : '', KK_TENS[Math.floor((t % 100) / 10)], KK_ONES[t % 10], KK_SCALES[i]].filter(Boolean).join(' '));
  }
  const s = parts.join(' ') + ' теңге';
  return s[0].toUpperCase() + s.slice(1);
}

export function amountInWords(value) {
  let n = Math.round(Number(value) || 0);
  if (i18n.lang === 'kk') return amountKk(n);
  if (n === 0) return 'Ноль тенге';
  const parts = [];
  for (let i = 0; n > 0 && i < SCALES.length; i++, n = Math.floor(n / 1000)) {
    const t = n % 1000;
    if (!t) continue;
    const [forms, gender] = SCALES[i];
    parts.unshift([triad(t, gender), i ? plural(t, forms) : ''].filter(Boolean).join(' '));
  }
  const s = parts.join(' ') + ' тенге';
  return s[0].toUpperCase() + s.slice(1);
}
