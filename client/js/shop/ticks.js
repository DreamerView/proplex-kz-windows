// Отметки «нарезано» (хлысты, листы стекла) и «проверено» (контроль) на этом планшете — помогают не сбиться; на сервер не уходят.
// Одна общая запись на ключ: список хлыстов и полноэкранная карта видят одни и те же отметки.
// Ключи прежние: shop.ticks.<задание>.<участок> (хлыст «артикул|номера», лист «код стекла|первый номер»), shop.qc.<изделие>.
import { ref } from 'vue';

/** Открыта карта раскроя на весь экран: экран задания в это время не листает изделия стрелками. */
export const cutFull = ref(false);

const DAY = 86400000;
const KEEP = 60 * DAY; // отметки старше двух месяцев — уже не нужны, место в памяти планшета не копится

const store = new Map(); // ключ → ref с отметками

function read(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch (e) { return {}; }
}
function write(key, v) {
  try { localStorage.setItem(key, JSON.stringify({ ...v, _t: Date.now() })); } catch (e) { /* память переполнена — отметка останется до перезагрузки */ }
}

/**
 * Отметки по ключу: ticks — объект «что → true» (у счётчика одинаковых хлыстов — «что → сколько нарезано»),
 * toggle — переключить, set — поставить или снять, put — записать значение (0 / пусто — снять).
 */
export function useTicks(key) {
  let t = store.get(key);
  if (!t) {
    t = ref(read(key));
    store.set(key, t);
  }
  const set = (k, on) => {
    const v = { ...t.value };
    if (on) v[k] = true; else delete v[k];
    t.value = v;
    write(key, v);
  };
  const toggle = (k) => set(k, !t.value[k]);
  const put = (k, val) => {
    const v = { ...t.value };
    if (val) v[k] = val; else delete v[k];
    t.value = v;
    write(key, v);
  };
  return { ticks: t, toggle, set, put };
}

// Отметки поменяли в другой вкладке этого же планшета — подхватить
try {
  window.addEventListener('storage', (e) => {
    if (e.key && store.has(e.key)) store.get(e.key).value = read(e.key);
  });
} catch (e) { /* без окна — не нужно */ }

// Уборка: старые отметки заданий удаляются; записи без даты (прежние) получают её сейчас и уйдут через два месяца
try {
  const now = Date.now();
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (!k || !(k.startsWith('shop.ticks.') || k.startsWith('shop.qc.'))) continue;
    const v = read(k);
    if (!v._t) write(k, v);
    else if (now - v._t > KEEP) localStorage.removeItem(k);
  }
} catch (e) { /* нет доступа к памяти — ничего страшного */ }
