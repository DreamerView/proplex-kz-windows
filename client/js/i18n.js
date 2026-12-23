// Язык интерфейса: русский (основной) и казахский.
// Шаблоны программы написаны по-русски. При выбранном казахском подписи на странице заменяются по словарю lang/kk.js:
// текст, подсказки (title), подписи полей (placeholder). Чего в словаре нет — остаётся по-русски, поэтому перевод
// можно расширять по экранам, просто добавляя строки в словарь. Введённые пользователем данные (поля ввода, чертежи) не трогаем.
import { reactive } from 'vue';

export const LANGS = [{ key: 'ru', label: 'Русский', short: 'Рус' }, { key: 'kk', label: 'Қазақша', short: 'Қаз' }];
const read = () => { try { return localStorage.getItem('ui.lang') === 'kk' ? 'kk' : 'ru'; } catch (e) { return 'ru'; } };
export const i18n = reactive({ lang: read() });

let DICT = null; // Map: русская фраза → казахская; «#» в ключе — любое число
const cache = new Map();
const CYR = /[А-Яа-яЁё]/;
const ATTRS = ['placeholder', 'title', 'aria-label'];
const SKIP = 'svg, textarea, script, style, code, pre, [contenteditable], [data-no-tr]';
const SEP = /( · | — | – | \/ |: |; |, )/;

/** Одна фраза целиком: как есть, с числами («14 дн.» → ключ «# дн.»), с другой первой буквой. */
function one(s) {
  let v = DICT.get(s);
  if (v !== undefined) return v;
  if (/\d/.test(s)) {
    const nums = [];
    // число — с разрядами через неразрывный пробел («12 500») и дробной частью
    v = DICT.get(s.replace(/\d+(?:[\u00a0\u202f]\d{3})*(?:[.,]\d+)?/g, (m) => { nums.push(m); return '#'; }));
    if (v !== undefined) { let i = 0; return v.replace(/#/g, () => nums[i++] ?? ''); }
  }
  const c = s[0], up = c.toUpperCase(), lo = c.toLowerCase();
  if (c !== up && (v = DICT.get(up + s.slice(1))) !== undefined) return v[0].toLowerCase() + v.slice(1);
  if (c !== lo && (v = DICT.get(lo + s.slice(1))) !== undefined) return v[0].toUpperCase() + v.slice(1);
  return null;
}

/** Фраза со знаками по краям («＋ Заказ», «Итого:», «← Назад») — переводится середина. */
function chunk(s) {
  const v = one(s);
  if (v !== null) return v;
  const m = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/su.exec(s);
  if (!m || !m[2] || (!m[1] && !m[3])) return null;
  const core = one(m[2]);
  return core === null ? null : m[1] + core + m[3];
}

/** Перевод строки или null, если перевести целиком нельзя (тогда она остаётся русской — без смеси языков в одной фразе). */
function translate(text) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  const body = m[2].replace(/[ \t\r\n]+/g, ' ');
  if (!body) return null;
  let out = chunk(body);
  if (out === null) {
    const parts = body.split(SEP);
    if (parts.length < 2) return null;
    for (let i = 0; i < parts.length; i += 2) {
      if (!CYR.test(parts[i])) continue;
      const v = chunk(parts[i]);
      if (v === null) return null;
      parts[i] = v;
    }
    out = parts.join('');
  }
  return m[1] + out + m[3];
}

function lookup(s) {
  let v = cache.get(s);
  if (v === undefined) {
    if (cache.size > 30000) cache.clear();
    v = translate(s);
    cache.set(s, v);
  }
  return v;
}

/** Перевод строки в коде (заголовок вкладки браузера, сообщения): нет перевода — та же строка. */
export function tr(s) {
  if (i18n.lang !== 'kk' || !DICT || typeof s !== 'string' || !CYR.test(s)) return s;
  return lookup(s) ?? s;
}

// ---------- Страница ----------
const texts = new WeakMap(); // текстовый узел → { ru, kk }
const attrs = new WeakMap(); // элемент → { атрибут: { ru, kk } }

function textNode(n) {
  const cur = n.data, rec = texts.get(n);
  if (rec && rec.kk === cur) return; // это наша же запись
  if (rec) texts.delete(n);
  if (!CYR.test(cur)) return;
  const v = lookup(cur);
  if (v === null || v === cur) return;
  const p = n.parentElement;
  if (!p || p.closest(SKIP)) return;
  texts.set(n, { ru: cur, kk: v });
  n.data = v;
}

function element(el) {
  if (!el.hasAttributes()) return;
  for (const a of ATTRS) {
    const cur = el.getAttribute(a);
    if (!cur || !CYR.test(cur)) continue;
    let rec = attrs.get(el);
    if (rec && rec[a] && rec[a].kk === cur) continue;
    const v = lookup(cur);
    if (v === null || v === cur || el.closest('[data-no-tr]')) continue;
    if (!rec) attrs.set(el, rec = {});
    rec[a] = { ru: cur, kk: v };
    el.setAttribute(a, v);
  }
}

function walk(root) {
  if (root.nodeType === 3) return textNode(root);
  if (root.nodeType !== 1) return;
  element(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? textNode(n) : element(n);
}

/** Вернуть русские подписи (переключение обратно без перезагрузки страницы). */
function restore(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) { const r = texts.get(n); if (r) { if (n.data === r.kk) n.data = r.ru; texts.delete(n); } continue; }
    const r = attrs.get(n);
    if (!r) continue;
    for (const a in r) if (n.getAttribute(a) === r[a].kk) n.setAttribute(a, r[a].ru);
    attrs.delete(n);
  }
}

let observer = null;
function start() {
  if (observer || !document.body) return;
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') textNode(m.target);
      else if (m.type === 'attributes') element(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  walk(document.body);
}
function stop() {
  if (!observer) return;
  observer.disconnect();
  observer = null;
  restore(document.body);
}

// Заголовок вкладки браузера: «Раздел — Компания»; переводится только раздел
let title = null;
export function setTitle(page, brand) {
  title = [page, brand];
  document.title = `${tr(page)} — ${brand}`;
}

async function apply() {
  document.documentElement.lang = i18n.lang;
  if (i18n.lang === 'kk') {
    if (!DICT) {
      try { DICT = new Map(Object.entries((await import('./lang/kk.js')).default)); } catch (e) { DICT = null; }
      if (!DICT || i18n.lang !== 'kk') return;
    }
    start();
  } else stop();
  if (title) setTitle(...title);
}

export function setLang(l) {
  const lang = l === 'kk' ? 'kk' : 'ru';
  try { localStorage.setItem('ui.lang', lang); } catch (e) { /* без памяти браузера — до перезагрузки */ }
  i18n.lang = lang;
  return apply();
}

/** Вызвать один раз при запуске приложения. */
export function initLang() { return apply(); }

/** Переключатель «Рус | Қаз» — для страницы входа, КП клиента, планшета цеха. */
export const LangSwitch = {
  name: 'LangSwitch',
  template: `<span class="lang-sw no-print" data-no-tr role="group" aria-label="Язык / Тіл">
    <button v-for="l in LANGS" :key="l.key" type="button" :class="{ 'is-active': i18n.lang === l.key }" :title="l.label" @click="setLang(l.key)">{{ l.short }}</button></span>`,
  data: () => ({ LANGS, i18n }),
  methods: { setLang },
};
