// Общее состояние планшета цеха: кто вошёл, участок, планшет, настройки; подсказки внизу экрана; часы и форматы.
import { reactive } from 'vue';
import { get, post, net, terminal, setTerminal, flush } from './net.js';

export const S = reactive({
  ready: false, // первый ответ сервера получен
  bootError: '',
  module: false,
  company: '',
  terminal: terminal(),
  user: null,
  stations: [],
  workers: [],
  pauses: {},
  settings: { idle_min: 3, show_pay: true, undo_hours: 12, days: 45 },
  station: null, // код выбранного участка
  toasts: [],
  now: Date.now(),
});

/** Пароль, только что введённый при входе, — один раз подтвердить новый PIN (только в памяти, 5 минут). */
export const once = { pw: '' };

// Таймер «забыть пароль» — один на всех: таймер прошлого входа не должен стереть пароль следующего сотрудника
let pwTimer = null;
export function rememberPw(pw) {
  clearTimeout(pwTimer);
  once.pw = pw;
  pwTimer = setTimeout(() => { once.pw = ''; }, 5 * 60 * 1000);
}
export function forgetPw() {
  clearTimeout(pwTimer);
  pwTimer = null;
  once.pw = '';
}

const stKey = () => (S.user ? `shop.station.${S.user.id}` : 'shop.station');
function readStation() {
  try { return localStorage.getItem(stKey()) || ''; } catch (e) { return ''; }
}

/**
 * Участок: уже выбранный (пока он сотруднику разрешён), иначе — планшета, иначе последний выбранный, иначе — единственный его.
 * Выбранный держим: boot() идёт при каждом пробуждении экрана, и участок планшета не должен подменять выбор сотрудника.
 */
export function pickStation() {
  const mine = S.user?.stations || [];
  const ok = (c) => c && mine.includes(c) && S.stations.some((s) => s.code === c);
  const t = S.terminal?.station;
  S.station = ok(S.station) ? S.station : ok(t) ? t : ok(readStation()) ? readStation() : mine.length === 1 ? mine[0] : null;
}
export function setStation(code) {
  S.station = code;
  try { localStorage.setItem(stKey(), code); } catch (e) { /* ничего */ }
}
export const stationOf = (code) => S.stations.find((s) => s.code === code) || null;

/** Спросить сервер: модуль, планшет, кто вошёл. */
export async function boot() {
  try {
    const t0 = Date.now();
    const r = await get('/shop/public/boot', { timeout: 15000 });
    take(r, t0);
    S.bootError = '';
  } catch (e) {
    S.bootError = e.message;
  } finally {
    S.ready = true;
  }
}

/** Ответ boot (и входа по PIN). */
export function take(r, t0 = Date.now()) {
  net.offset = r.now ? Math.round(r.now - (t0 + Date.now()) / 2) : 0;
  S.module = !!r.module;
  S.company = r.company || '';
  // Планшет отключили в программе — ключ больше не действует; переименовали или сменили участок — запомнить
  if (r.terminal_bad) { setTerminal(null); toast('Планшет отключён от участка — подключите заново', 'warn', 6000); }
  else if (r.terminal && terminal()) setTerminal({ ...terminal(), id: r.terminal.id, name: r.terminal.name, station: r.terminal.station });
  S.terminal = r.terminal && terminal() ? terminal() : null;
  const was = S.user?.id || null;
  S.user = r.user;
  S.stations = r.stations || [];
  S.workers = r.workers || [];
  S.pauses = r.pauses || {};
  if (r.settings) S.settings = r.settings;
  net.user = r.user?.id || null;
  // Сменился сотрудник (сессия кончилась, вошёл другой) — участок и пароль прежнего ему не достаются
  if (was && was !== net.user) { S.station = null; forgetPw(); }
  pickStation();
  if (net.user) flush();
}

export async function logout() {
  try { await post('/auth/logout', {}, { timeout: 8000 }); } catch (e) { /* без связи — всё равно выходим с экрана */ }
  S.user = null;
  forgetPw();
  net.user = null;
  S.station = null;
  await boot();
}

// ---------- Подсказки ----------
let seq = 0;
export function toast(text, kind = 'ok', ms = 3500) {
  const id = ++seq;
  S.toasts.push({ id, text, kind });
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x.id !== id); }, ms);
}

// ---------- Часы ----------
setInterval(() => { S.now = Date.now(); }, 1000);
export const serverNow = () => S.now + net.offset;

// ---------- Форматы ----------
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_S = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const pad = (n) => String(n).padStart(2, '0');
export const clock = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const dayLong = (ms) => { const d = new Date(ms); return `${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`; };
/** «2026-12-08» → «8 дек». */
export const dateShort = (s) => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return `${d} ${MON_S[m - 1]}`; };
/** «2026-12-08 10:42:00» → «10:42». */
export const hm = (s) => (s ? String(s).slice(11, 16) : '');
/** Секунды → «1:05:09» / «12:09». */
export function timer(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
/** Часы → «3 ч 15 мин». */
export function hours(h) {
  const m = Math.max(0, Math.round((+h || 0) * 60));
  return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}`;
}
export const money = (v) => (v == null ? '' : `${Math.round(+v).toLocaleString('ru-RU')} ₸`);
export const num = (v, d = 0) => (+v || 0).toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: 0 });
/** 1 изделие, 2 изделия, 5 изделий. */
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 10, b = Math.abs(n) % 100;
  return `${n} ${a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many}`;
}
export const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
/** Срок задания: просрочен, сегодня, завтра, дата. */
export function due(s) {
  if (!s) return null;
  const today = new Date(serverNow()); today.setHours(0, 0, 0, 0);
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  const days = Math.round((new Date(y, m - 1, d) - today) / 86400000);
  if (days < 0) return { text: `просрочено ${dateShort(s)}`, tone: 'bad' };
  if (days === 0) return { text: 'срок сегодня', tone: 'warn' };
  if (days === 1) return { text: 'срок завтра', tone: 'warn' };
  return { text: `срок ${dateShort(s)}`, tone: '' };
}
export const PALETTE = ['#cfe0f7', '#d9f0d3', '#fde2c4', '#e6dcf7', '#fbd5d8', '#d3eef0', '#f3ecc2', '#e1e6ec'];
