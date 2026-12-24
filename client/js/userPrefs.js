import { reactive } from 'vue';
import { api } from './api.js';
import { auth } from './auth.js';

/**
 * Личные настройки интерфейса (ширина и порядок колонок в списках).
 * Хранятся на сервере у пользователя — не сбрасываются и одинаковы на всех его устройствах;
 * копия в браузере нужна, чтобы список сразу открывался в привычном виде и чтобы правка не пропала, если сервер её не принял.
 */
const state = reactive({ uid: null, loaded: false, data: {} });
let loading = null;
const timers = {};

const uid = () => String(auth.user?.id ?? 0);
const lsKey = (key) => 'pref.' + uid() + '.' + key;
function lsRead(key) {
  try { const v = JSON.parse(localStorage.getItem(lsKey(key)) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; }
}
function lsWrite(key, rec) { try { localStorage.setItem(lsKey(key), JSON.stringify(rec)); } catch (e) { /* без памяти браузера — только сервер */ } }
function lsDrop(key) { try { localStorage.removeItem(lsKey(key)); } catch (e) { /* нечего удалять */ } }
function lsKeys() {
  const pre = 'pref.' + uid() + '.', out = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(pre)) out.push(k.slice(pre.length)); } } catch (e) { /* пусто */ }
  return out;
}
/** Вошёл другой пользователь — у него свои настройки. */
function sync() {
  if (state.uid === uid()) return;
  Object.assign(state, { uid: uid(), loaded: false, data: {} });
  loading = null;
}
async function push(key, value) {
  try {
    await api.savePref(key, value || null);
    if (value) lsWrite(key, { s: 1, v: value }); else lsDrop(key);
  } catch (e) { /* сервер не принял (например, «только просмотр») — настройка остаётся в этом браузере */ }
}

/** Забрать настройки с сервера (один раз на пользователя). Правка, которую сервер ещё не получил, главнее и отправляется снова. */
export function loadPrefs() {
  sync();
  const who = state.uid;
  return (loading ??= api.prefs().then((r) => {
    if (state.uid !== who) return;
    const srv = r?.data && !Array.isArray(r.data) ? r.data : {};
    const out = {};
    for (const k of new Set([...Object.keys(srv), ...lsKeys()])) {
      const l = lsRead(k);
      if (l && !l.s) { if (l.v) out[k] = l.v; push(k, l.v); }
      else if (k in srv) { out[k] = srv[k]; lsWrite(k, { s: 1, v: srv[k] }); }
      else lsDrop(k);
    }
    Object.assign(state, { data: out, loaded: true });
  }).catch(() => { /* сервер недоступен — работаем с копией браузера */ }));
}

/** Значение настройки или null. */
export function pref(key) {
  sync();
  const v = state.data[key];
  if (v !== undefined || state.loaded) return v ?? null;
  return lsRead(key)?.v ?? null;
}

/** Запомнить настройку (null — вернуть вид по умолчанию). На сервер уходит через полсекунды после последней правки. */
export function savePref(key, value) {
  sync();
  const v = value && Object.keys(value).length ? value : null;
  state.data = { ...state.data, [key]: v };
  lsWrite(key, { s: 0, v });
  clearTimeout(timers[key]);
  timers[key] = setTimeout(() => push(key, v), 500);
}
