import { computed, reactive, ref } from 'vue';
import { pref, savePref, loadPrefs } from './userPrefs.js';

/**
 * Колонки списка: порядок и ширина, которые пользователь настроил под себя.
 * Работает на широком экране (от 1100 px); на телефоне и планшете список остаётся в обычном виде.
 *
 * defs — колонки по умолчанию: { k, t, fixed?: 'start' | 'end', min?, w? (дорожка сетки или ширина col), cls?, title? }.
 * Колонки с fixed не переставляются; у fixed: 'end' нет и ручки ширины.
 */
const WIDE = '(min-width: 1100px)';
const mq = typeof matchMedia === 'function' ? matchMedia(WIDE) : null;
const wide = ref(mq ? mq.matches : true);
mq?.addEventListener?.('change', (e) => { wide.value = e.matches; });

/** Порядок переставляемых колонок: сохранённый, новые колонки программы — на своих обычных местах. */
export function orderCols(defs, saved) {
  const free = defs.filter((c) => !c.fixed);
  const known = new Set(free.map((c) => c.k));
  const out = (Array.isArray(saved) ? saved : []).filter((k, i, a) => known.has(k) && a.indexOf(k) === i);
  free.forEach((c, i) => {
    if (out.includes(c.k)) return;
    // после ближайшей слева колонки по умолчанию, которая уже стоит
    const prev = free.slice(0, i).reverse().find((p) => out.includes(p.k));
    out.splice(prev ? out.indexOf(prev.k) + 1 : 0, 0, c.k);
  });
  const by = Object.fromEntries(defs.map((c) => [c.k, c]));
  return [...defs.filter((c) => c.fixed === 'start'), ...out.map((k) => by[k]), ...defs.filter((c) => c.fixed === 'end')];
}

/** Сохранённые ширины: только известные колонки и разумные числа. */
export function cleanWidths(defs, saved) {
  const out = {};
  for (const c of defs) {
    const w = Math.round(+(saved?.[c.k]));
    if (c.fixed !== 'end' && w >= (c.min || 40) && w <= 900) out[c.k] = w;
  }
  return out;
}

export function useCols(name, defs) {
  const key = 'cols_' + name;
  loadPrefs();
  const saved = computed(() => pref(key) || {});
  const live = ref(null); // ширина колонки, пока её тянут: { k, w }
  const on = computed(() => wide.value);
  const widths = computed(() => {
    const w = on.value ? cleanWidths(defs, saved.value.w) : {};
    if (on.value && live.value) w[live.value.k] = live.value.w;
    return w;
  });
  const list = computed(() => (on.value ? orderCols(defs, saved.value.o) : defs));
  const movable = computed(() => list.value.filter((c) => !c.fixed));
  const moved = computed(() => movable.value.some((c, i) => c.k !== defs.filter((d) => !d.fixed)[i].k));
  const custom = computed(() => on.value && (moved.value || Object.keys(widths.value).length > 0));

  function store(o, w) {
    const base = defs.filter((c) => !c.fixed).map((c) => c.k);
    const rec = {};
    if (o && o.some((k, i) => k !== base[i])) rec.o = o;
    if (w && Object.keys(w).length) rec.w = w;
    savePref(key, rec);
  }
  const curOrder = () => movable.value.map((c) => c.k);
  const curWidths = () => cleanWidths(defs, saved.value.w);

  /** Передвинуть колонку на d мест (−1 — левее, +1 — правее). */
  function move(k, d) {
    const o = curOrder(), i = o.indexOf(k), j = i + d;
    if (i < 0 || j < 0 || j >= o.length) return;
    o.splice(j, 0, o.splice(i, 1)[0]);
    store(o, curWidths());
  }
  /** Поставить колонку k на место колонки before (перетаскивание в окне «Колонки»). */
  function place(k, before) {
    const o = curOrder(), i = o.indexOf(k);
    if (i < 0 || k === before) return;
    o.splice(i, 1);
    const j = o.indexOf(before);
    o.splice(j < 0 ? o.length : j, 0, k);
    store(o, curWidths());
  }
  function reset() { live.value = null; savePref(key, null); }
  /** Вернуть колонке обычную ширину. */
  function unsize(k) {
    const w = curWidths();
    delete w[k];
    store(curOrder(), w);
  }
  /** Начать менять ширину: мышь зажата на границе колонки в шапке. */
  function grab(k, e) {
    const cell = e.currentTarget?.parentElement;
    if (!cell || !on.value) return;
    e.preventDefault();
    e.stopPropagation();
    const def = defs.find((c) => c.k === k) || {};
    const x0 = e.clientX, w0 = cell.getBoundingClientRect().width;
    const at = (ev) => Math.max(def.min || 40, Math.min(900, Math.round(w0 + ev.clientX - x0)));
    const onMove = (ev) => { live.value = { k, w: at(ev) }; };
    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.documentElement.classList.remove('is-col-drag');
      const moved = Math.abs(ev.clientX - x0) > 2;
      const w = { ...curWidths(), ...(moved ? { [k]: at(ev) } : {}) };
      live.value = null;
      if (moved) store(curOrder(), w);
    };
    document.documentElement.classList.add('is-col-drag');
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  const width = (k) => widths.value[k] || 0;
  /** Стиль ячейки таблицы с обычной раскладкой: заданная ширина держится и в шапке, и в строках. */
  const css = (k) => { const w = width(k); return w ? { width: w + 'px', minWidth: w + 'px', maxWidth: w + 'px' } : null; };
  /** Для списков на сетке: дорожки и области в текущем порядке. */
  const tracks = computed(() => list.value.map((c) => (width(c.k) ? width(c.k) + 'px' : c.w || 'auto')).join(' '));
  const areas = computed(() => '"' + list.value.map((c) => c.k).join(' ') + '"');

  return reactive({ defs, on, list, movable, custom, width, css, tracks, areas, move, place, reset, unsize, grab });
}
