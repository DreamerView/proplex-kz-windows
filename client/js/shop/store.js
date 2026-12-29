// Общее состояние планшета цеха: кто вошёл, участок, планшет, настройки; подсказки внизу экрана; часы и форматы.
import { reactive } from 'vue';
import { get, post, act, onAct, onActFail, net, terminal, setTerminal, flush, sent } from './net.js';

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
    let r = await get('/shop/public/boot', { timeout: 15000 });
    // Прошлый выход не дошёл до сервера, а он всё ещё считает сотрудника вошедшим — сначала выйти по-настоящему
    if (outPending()) {
      if (r.user) { await post('/auth/logout', {}, { timeout: 8000 }); r = await get('/shop/public/boot', { timeout: 15000 }); }
      outDone();
    }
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

// Выход без связи: на сервере сессия ещё жива. Помним об этом, чтобы следующий у планшета не оказался под чужим именем
const OUT_KEY = 'shop.out';
const outPending = () => { try { return localStorage.getItem(OUT_KEY) === '1'; } catch (e) { return false; } };
/** Вошли заново (PIN или пароль) либо сервер подтвердил выход — незавершённого выхода больше нет. */
export function outDone() { try { localStorage.removeItem(OUT_KEY); } catch (e) { /* хранилище закрыто */ } }

export async function logout() {
  try { localStorage.setItem(OUT_KEY, '1'); } catch (e) { /* хранилище закрыто */ }
  try { await post('/auth/logout', {}, { timeout: 8000 }); outDone(); } catch (e) { /* без связи — всё равно выходим с экрана */ }
  S.user = null;
  forgetPw();
  net.user = null;
  S.station = null;
  await boot();
}

// ---------- Смена: приход и уход ----------
// Ответ на любое действие несёт отметку прихода сотрудника ({open, in_at, out_at}) — табель на экране сразу как на сервере.
// Следом в очереди ещё его действия (отметка, потом уход) — ответ на раннее уже устарел: смена «открылась» бы на миг
onAct((r, it) => {
  if (!r || !r.attendance || !S.user || it.user !== S.user.id || !S.user.attendance) return;
  if (net.queue.some((x) => x.user === it.user)) return;
  S.user = { ...S.user, attendance: { ...S.user.attendance, ...r.attendance } };
});
// Конец смены не принят (задание удалили, участок сняли) — смену всё равно закрыть: «ушёл» без задания, на то же время.
// Не принят и уход — сказать, на экране смена — как на сервере, а сотрудник остаётся (может закончить смену в «Моя работа»)
let endFailed = 0;
onActFail((e, it) => {
  const b = it.body;
  if (b.type === 'pause' && b.reason === 'shift_end' && it.user === net.user) { act({ type: 'leave' }, b.at); return; }
  if (b.type !== 'leave') return;
  toast(`Смена не закрыта: ${e.message}`, 'bad', 6000);
  if (it.user === net.user) { endFailed++; boot(); }
});

/** Отметить приход — сразу на сервер (без связи не получится, и это видно сразу). */
export async function arrive() {
  const r = await post('/me/attendance', { action: 'in' });
  const a = S.user?.attendance || {};
  const inAt = r?.attendance?.open?.in_at || stamp(serverNow());
  if (S.user) S.user = { ...S.user, attendance: { ...a, open: true, in_at: inAt } };
  toast(`Приход отмечен в ${hm(inAt)}`);
}

/**
 * Конец смены — одно действие в очереди (уходит и без связи, по своему времени): идёт работа — пауза «Конец смены»,
 * нет — «ушёл». Сервер заодно отмечает уход в табеле. cur — {job_id, station} идущей работы или null.
 * На планшете участка — выход к плиткам сотрудников, как только уход дошёл до сервера; без связи сотрудник остаётся
 * на экране (выйдет по простою), а уход уйдёт сам, когда появится сеть.
 */
export async function endShift(cur) {
  const at = serverNow();
  const f0 = endFailed;
  act(cur ? { type: 'pause', reason: 'shift_end', job_id: cur.job_id, station: cur.station } : { type: 'leave' });
  const a = S.user?.attendance;
  if (a && a.open) S.user = { ...S.user, attendance: { ...a, open: false, out_at: stamp(at) } };
  toast(`Смена закрыта в ${clock(at)} — хорошего вечера`);
  if (!S.terminal) return;
  const who = S.user?.id;
  const ok = await sent(4000);
  if (!S.user || S.user.id !== who) return; // уже вышел сам или по простою
  if (endFailed !== f0) return; // сервер не принял уход — подсказка уже на экране, сотрудник остаётся
  if (ok) logout();
  else toast('Уход сохранится, когда появится сеть', 'warn', 6000);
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
/** Метка времени как у сервера: «2026-12-08 18:05:00» (по часам планшета с поправкой). */
export const stamp = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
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
// Форматтеры чисел — один раз, а не на каждое число (toLocaleString с настройками создаёт их заново)
const NF0 = new Intl.NumberFormat('ru-RU');
const NF = {};
export const money = (v) => (v == null ? '' : `${NF0.format(Math.round(+v))} ₸`);
export const num = (v, d = 0) => (NF[d] || (NF[d] = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: 0 }))).format(+v || 0);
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
