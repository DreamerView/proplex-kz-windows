// Объектовый режим: график оплаты и тексты условий (как на сервере — ObjectController::schedule / amounts).

/** Текст по строкам: пустые строки отброшены. */
export const lines = (text) => String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

/**
 * График оплаты из текста: строка — платёж «Аванс — 50%» (процент в конце строки).
 * → { rows: [{ t, pct }], error: '' | текст ошибки }. Пустой текст — пустой график без ошибки.
 */
export function parseSchedule(text) {
  const rows = [];
  for (const ln of lines(text)) {
    const m = /^(.*?)[\s:—–-]*(\d+(?:[.,]\d+)?)\s*%?$/.exec(ln);
    if (!m) return { rows, error: `«${ln}»: в конце строки нужен процент, например «Аванс — 50%»` };
    const pct = +m[2].replace(',', '.');
    if (!(pct > 0 && pct <= 100)) return { rows, error: `«${ln}»: процент платежа — от 0 до 100` };
    rows.push({ t: m[1].trim().slice(0, 120) || 'Платёж ' + (rows.length + 1), pct });
  }
  if (rows.length > 12) return { rows, error: 'Не больше 12 платежей' };
  const sum = rows.reduce((a, r) => a + r.pct, 0);
  if (rows.length && Math.abs(sum - 100) > 0.001) return { rows, error: `Сумма платежей — ${Math.round(sum * 100) / 100}%, а нужно 100%` };
  return { rows, error: '' };
}

/** Суммы платежей от total: все, кроме последнего, — до тенге; последний — остаток (строки в сумме = total). */
export function scheduleAmounts(rows, total) {
  let acc = 0;
  return rows.map((r, i) => {
    const sum = i === rows.length - 1 ? Math.round((total - acc) * 100) / 100 : Math.round(total * r.pct / 100);
    acc += sum;
    return { ...r, sum };
  });
}

/** Процент как в тексте: 50 → «50», 12.5 → «12,5». */
export const pctText = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
