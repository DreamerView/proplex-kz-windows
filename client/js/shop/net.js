// Связь планшета цеха с сервером: запросы с ограничением по времени (экран не «висит»), ключ планшета,
// очередь действий на случай обрыва Wi-Fi — отметки хранятся на планшете и уходят сами, по порядку, без задвоения
// (у каждого действия свой ключ uid, сервер повтор не применяет).
import { reactive } from 'vue';

export class NetError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    // Ошибки по полям — только если они есть (пустой {} прятал бы текст ошибки)
    this.errors = errors && typeof errors === 'object' && Object.keys(errors).length ? errors : null;
  }
}

const TERM_KEY = 'shop.terminal';
const Q_KEY = 'shop.queue';

/** Подключённый планшет участка: {id, name, station, token} — ключ выдаётся один раз при подключении. */
export function terminal() {
  try {
    const t = JSON.parse(localStorage.getItem(TERM_KEY) || 'null');
    return t && /^[a-f0-9]{48}$/.test(t.token) ? t : null;
  } catch (e) { return null; }
}
export function setTerminal(t) {
  try { t ? localStorage.setItem(TERM_KEY, JSON.stringify(t)) : localStorage.removeItem(TERM_KEY); } catch (e) { /* хранилище закрыто */ }
}

function loadQueue() {
  try {
    const q = JSON.parse(localStorage.getItem(Q_KEY) || '[]');
    return Array.isArray(q) ? q.filter((x) => x && x.uid && x.user && x.body) : [];
  } catch (e) { return []; }
}

/** online — последний запрос дошёл; offset — поправка часов планшета к часам сервера (мс); queue — неотправленные действия. */
export const net = reactive({ online: true, offset: 0, queue: loadQueue(), sending: false, user: null });

function saveQueue() {
  try { localStorage.setItem(Q_KEY, JSON.stringify(net.queue)); } catch (e) { /* переполнено — останется в памяти */ }
}

/** Ключ действия: crypto.randomUUID есть только на HTTPS — иначе из случайных байтов. */
export function uuid() {
  if (window.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Запрос к API. Не дольше timeout: нет ответа — ошибка «нет связи» (status 0), экран остаётся рабочим. */
export async function call(method, path, body, { timeout = 15000 } = {}) {
  const headers = { 'X-Requested-With': 'pw' };
  const t = terminal();
  if (t) headers['X-Shop-Terminal'] = t.token;
  if (body) headers['Content-Type'] = 'application/json';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store', signal: ctl.signal });
  } catch (e) {
    net.online = false;
    throw new NetError(e.name === 'AbortError' ? 'Сервер долго не отвечает — проверьте Wi-Fi' : 'Нет связи с сервером — проверьте Wi-Fi', 0);
  } finally {
    clearTimeout(timer);
  }
  net.online = true;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Сессия закончилась — вход заново (кроме самих запросов входа)
    if (res.status === 401 && !path.startsWith('/auth/') && !path.startsWith('/shop/public/')) window.dispatchEvent(new CustomEvent('shop:401'));
    throw new NetError(data.error || (res.status === 503 ? 'Сервер обновляется — повторите через минуту' : `Ошибка ${res.status}`), res.status, data.errors);
  }
  // Связь есть, а отметки сотрудника ждут повтора по таймеру (до 30 с) — отправить сейчас, не дожидаясь его.
  // Пока они не ушли, ответы списков показывают сервер без них (снятая пауза «возвращается» на экран).
  // Кроме входа и выхода: после выхода сессии уже нет — отправка получила бы 401
  if (!net.sending && net.user && !path.startsWith('/auth/') && net.queue.some((x) => x.user === net.user)) { clearTimeout(retryTimer); flush(); }
  return data;
}
export const get = (path, o) => call('GET', path, null, o);
export const post = (path, body, o) => call('POST', path, body || {}, o);

// ---------- Фото сотрудников (запрос с ключом планшета → адрес картинки в памяти) ----------
const photos = new Map();
export async function photoUrl(id) {
  if (photos.has(id)) return photos.get(id);
  const p = (async () => {
    const t = terminal();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch(`/api/shop/public/photo/${id}`, { headers: t ? { 'X-Shop-Terminal': t.token } : {}, credentials: 'same-origin', signal: ctl.signal });
      if (!res.ok) return null;
      return URL.createObjectURL(await res.blob());
    } catch (e) { return null; } finally { clearTimeout(timer); }
  })();
  photos.set(id, p);
  const url = await p;
  if (!url) photos.delete(id); // не получилось — попробуем в другой раз
  return url;
}

// ---------- Очередь действий ----------
const done = new Set();
const failed = new Set();
/** Ответ сервера на действие (r.state — свежие отметки задания). */
export const onAct = (fn) => { done.add(fn); return () => done.delete(fn); };
/** Сервер отказал (задание удалено, чужая отметка…) — действие убрано из очереди. */
export const onActFail = (fn) => { failed.add(fn); return () => failed.delete(fn); };

let retryTimer = null;
function retryLater(tries) {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(flush, Math.min(30000, 2000 * 2 ** Math.min(tries, 4)));
}

/**
 * Действие сотрудника: {type, job_id, station, marks?, reason?} или уход со смены без работы {type: 'leave'} (без задания
 * и участка). Сразу в очередь (на планшете), потом на сервер — по порядку, каким бы ни было действие.
 * Время — по часам сервера (с поправкой), чтобы отметка без связи легла на своё время; at — своё время (повтор взамен
 * непринятого действия ложится на время того).
 */
export function act(body, at = Date.now() + net.offset) {
  if (!net.user) throw new NetError('Войдите заново', 401);
  const uid = uuid();
  const item = { uid, user: net.user, body: { ...body, uid, at }, tries: 0 };
  net.queue.push(item);
  saveQueue();
  flush();
  return item;
}

/** Убрать отправленное действие из очереди. Уже убрано — чужие отметки не трогаем (splice(-1) снял бы последнюю). */
function unqueue(it) {
  const i = net.queue.indexOf(it);
  if (i >= 0) net.queue.splice(i, 1);
  saveQueue();
}

/** Отправить очередь вошедшего сотрудника по порядку; при обрыве — повтор позже (2, 4, 8… до 30 с). */
export async function flush() {
  if (net.sending || !net.user) return;
  net.sending = true;
  try {
    for (;;) {
      const it = net.queue.find((x) => x.user === net.user);
      if (!it) break;
      try {
        const r = await post('/shop/act', it.body, { timeout: 12000 });
        unqueue(it);
        // Сбой на экране после отправки — не ошибка отправки
        done.forEach((fn) => { try { fn(r, it); } catch (e) { console.error(e); } });
      } catch (e) {
        if (e.status === 0 || e.status >= 500 || e.status === 429 || e.status === 408 || e.status === 423) { it.tries++; it.err = e.status; saveQueue(); retryLater(it.tries); break; }
        if (e.status === 401) break; // войдёт заново — отправим
        unqueue(it);
        failed.forEach((fn) => fn(e, it));
      }
    }
  } finally {
    net.sending = false;
  }
}

/** Сколько действий ждут отправки: мои и чужие (другой сотрудник вышел, не дождавшись связи). */
export const pendingMine = () => net.queue.filter((x) => x.user === net.user).length;
export const pendingOthers = () => net.queue.filter((x) => x.user !== net.user).length;

/** Дождаться, пока действия вошедшего сотрудника уйдут на сервер, — не дольше ms: true — ушли, false — ещё ждут (нет связи). */
export function sent(ms = 4000) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const tick = () => {
      if (!pendingMine()) resolve(true);
      else if (Date.now() - t0 >= ms) resolve(false);
      else setTimeout(tick, 150);
    };
    tick();
  });
}
/**
 * Очередь «движется»: отметки сотрудника ждут отправки или уходят прямо сейчас — списки с сервера пока без них, не показывать.
 * Застрявшая (сервер отвечает, но раз за разом отказывает: 5xx, 429) не в счёт — иначе экраны перестанут обновляться до конца смены.
 */
export function queueBusy() {
  const mine = net.queue.filter((x) => x.user === net.user);
  if (mine.some((x) => x.tries >= 2 && x.err)) return false;
  return mine.length > 0 || net.sending;
}

window.addEventListener('online', () => { net.online = true; flush(); });
window.addEventListener('offline', () => { net.online = false; });
