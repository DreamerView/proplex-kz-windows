import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { api } from '../api.js';
import { auth, can } from '../auth.js';
import { num, money } from '../format.js';

const POLL_MS = 30000;
const GAP = 6; // зазор между карточками людей, px (как в staff.css)
const MORE_W = 46; // место под «+N»

/** Состояние человека в цеху — подписью. */
export const SHOP_STATE = { work: 'работает', pause: 'пауза', here: 'на смене', left: 'ушёл' };
/** «Иванов Иван Петрович» → «Иванов И.» */
export const shortName = (n) => { const w = String(n || '').trim().split(/\s+/); return w.length > 1 ? `${w[0]} ${w[1][0]}.` : w[0] || ''; };
/** «Ц-2026-0012» → «Ц-0012»: год и так понятен. */
export const jobNo = (x) => (x.number ? String(x.number).replace(/^(\D+)-\d{4}-/, '$1-') : x.job_id ? '№ ' + x.job_id : '');
/** Миллисекунды сервера → «10:15». */
export const hhmmMs = (ms) => { if (!ms) return ''; const t = new Date(ms); return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; };
/** Склонение по числу: 1 работает, 2 работают, 5 работают. */
export const plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many; };

/** Подсказка к человеку: где и что делает, сколько сделал сегодня. */
function personTitle(x) {
  let s = x.name + ' — ' + (SHOP_STATE[x.state] || '');
  if (x.state === 'pause' && x.reason) s += ` (${x.reason})`;
  if (x.station_name) s += ` · «${x.station_name}»`;
  if (x.job_id) s += `, задание ${x.number || x.job_id}`;
  if (x.since_ms && (x.state === 'work' || x.state === 'pause')) s += ` с ${hhmmMs(x.since_ms)}`;
  if (x.state === 'here') s += x.att_in ? ` с ${x.att_in}, сейчас без задания` : ', сейчас без задания';
  if (x.today) s += `\nСегодня: ${x.today.count} изд., ${num(x.today.hours, 1)} ч работы`;
  if (x.att_in && x.state !== 'here') s += ` · пришёл в ${x.att_in}`;
  return s;
}

/**
 * «Цех сейчас» — одна строка вверху заказов и заданий: сколько работают, на паузе, на смене, сделано за сегодня,
 * и кто где (карточки людей, лишние сворачиваются в «+N»). Данные — GET /shop/now раз в 30 секунд, пока вкладка на экране.
 * Место под строку занято сразу (без данных — «…»), чтобы страница под ней не прыгала.
 */
export default {
  name: 'ShopNow',
  template: `
    <section v-if="show" class="shopnow" :class="{ 'is-wait': !d }" aria-label="Цех сейчас">
      <router-link v-if="canFloor" to="/jobs/floor" class="shopnow__t" title="Цех на планшетах: кто работает, выработка, планшеты"><i aria-hidden="true">⚒</i><span class="shopnow__tl">Цех сейчас</span></router-link>
      <span v-else class="shopnow__t"><i aria-hidden="true">⚒</i><span class="shopnow__tl">Цех сейчас</span></span>
      <span v-if="!d" class="shopnow__sum">…</span>
      <span v-else class="shopnow__sum" :title="sumTitle">
        <span v-for="(p, i) in parts" :key="p.k" class="shopnow__n" :class="'shopnow__n--' + p.k"><i v-if="i" class="shopnow__sep" aria-hidden="true">·</i><b v-if="p.n !== ''">{{ p.n }}</b>{{ p.t ? ' ' + p.t : '' }}</span>
      </span>
      <div ref="box" class="shopnow__people">
        <component v-for="x in visible" :key="x.id" :is="x.link ? 'router-link' : 'span'" v-bind="x.link ? { to: x.link } : {}"
                   class="shopnow__p" :class="'is-' + x.state" :title="x.title">
          <i class="shopnow__dot" aria-hidden="true"></i><b>{{ x.short }}</b><span v-if="x.station_name" class="shopnow__st">{{ x.station_name }}</span><span v-if="x.job" class="shopnow__job">{{ x.job }}</span>
        </component>
        <component v-if="hidden.length" :is="canFloor ? 'router-link' : 'span'" v-bind="canFloor ? { to: '/jobs/floor' } : {}" class="shopnow__more"
                   :title="'Ещё: ' + hidden.map((x) => x.name).join(', ')">+{{ hidden.length }}</component>
      </div>
    </section>
  `,
  setup() {
    const d = ref(null);
    const dead = ref(false); // модуль выключен, нет права или сервер без /shop/now — строки нет
    const failed = ref(false); // первая загрузка не удалась (нет сети) — пробуем дальше, строку не показываем
    const box = ref(null);
    const fit = ref(Infinity);
    let widths = [];
    let timer = null;
    let ro = null;
    let loadedAt = 0;
    let busy = false;
    let alive = true;

    const allowed = computed(() => !!auth.modules?.shop && can('shop', 'hr', 'reports', 'jobs', 'jobs.view'));
    const canFloor = computed(() => can('shop', 'hr', 'reports'));
    const canJobs = computed(() => can('jobs', 'jobs.view'));
    const show = computed(() => allowed.value && !dead.value && !(failed.value && !d.value));

    /** Сводка одной строкой: 5 работают · 2 на паузе · 7 на смене · 34 изд. · 41 ч · ₸ */
    const parts = computed(() => {
      const t = d.value?.totals;
      if (!t) return [];
      const p = [];
      if (t.work) p.push({ k: 'work', n: t.work, t: plural(t.work, 'работает', 'работают', 'работают') });
      if (t.pause) p.push({ k: 'pause', n: t.pause, t: 'на паузе' });
      if (t.here) p.push({ k: 'here', n: t.here, t: 'на смене' });
      if (!p.length) p.push({ k: 'none', n: '', t: 'сейчас никого' });
      p.push({ k: 'count', n: num(t.count), t: 'изд.' });
      p.push({ k: 'hours', n: num(t.hours, 1), t: 'ч' });
      if (t.amount != null) p.push({ k: 'amount', n: money(t.amount), t: '' });
      return p;
    });
    const sumTitle = computed(() => {
      const t = d.value?.totals;
      if (!t) return '';
      return `Сейчас: работают ${t.work}, на паузе ${t.pause}, на смене ${t.here}.\nСегодня: отмечено ${t.count} изд., ${num(t.hours, 1)} ч работы на планшетах`
        + (t.amount != null ? `, начислено ${money(t.amount)}` : '');
    });
    /** Люди в цеху: работают, на паузе, на смене (ушедших в строке не показываем). Порядок — как с сервера. */
    const people = computed(() => (d.value?.people || []).filter((x) => x.state !== 'left').map((x) => ({
      ...x, short: shortName(x.name), job: x.job_id ? jobNo(x) : '', link: x.job_id && canJobs.value ? '/jobs/' + x.job_id : null, title: personTitle(x),
    })));
    const visible = computed(() => people.value.slice(0, fit.value));
    const hidden = computed(() => people.value.slice(fit.value));

    /** Сколько карточек влезает в строку (ширины измерены один раз на новые данные). */
    function layout() {
      const el = box.value;
      if (!el) return;
      const avail = el.clientWidth;
      const total = widths.reduce((a, w, i) => a + w + (i ? GAP : 0), 0);
      if (total <= avail) { fit.value = widths.length; return; }
      let used = 0;
      let n = 0;
      for (const w of widths) {
        const next = used + (n ? GAP : 0) + w;
        if (next + GAP + MORE_W > avail) break;
        used = next;
        n++;
      }
      fit.value = n;
    }
    /** Показать всех, измерить ширины и оставить те, что влезают — до отрисовки кадра, без мигания. */
    async function remeasure() {
      fit.value = Infinity;
      await nextTick();
      const el = box.value;
      widths = el ? [...el.querySelectorAll('.shopnow__p')].map((c) => c.getBoundingClientRect().width) : [];
      layout();
    }
    watch(() => people.value.map((x) => [x.id, x.state, x.short, x.station_name, x.job].join('|')).join(';'), remeasure);
    // Ширина строки поменялась (окно, меню) — заново измерить: на узкой строке карточки короче (без участка)
    let lastW = -1;
    watch(box, (el) => {
      if (ro) ro.disconnect();
      if (!el || typeof ResizeObserver === 'undefined') return;
      ro = new ResizeObserver(() => { if (el.clientWidth !== lastW) { lastW = el.clientWidth; remeasure(); } });
      ro.observe(el);
    }, { flush: 'post' });

    function stop() {
      clearInterval(timer);
      timer = null;
      document.removeEventListener('visibilitychange', onVis);
    }
    async function load() {
      if (busy || !alive || dead.value) return;
      if (typeof api.shopNow !== 'function') { dead.value = true; stop(); return; }
      busy = true;
      try {
        const r = await api.shopNow();
        if (!alive) return;
        if (!r || r.on === false) { dead.value = true; stop(); return; }
        d.value = r;
        failed.value = false;
        loadedAt = Date.now();
      } catch (e) {
        if (!alive) return;
        // Нет права или модуля — строки нет совсем; сбой сети — покажем прежние данные, попробуем через 30 секунд
        if ([401, 403, 404].includes(e.status)) { dead.value = true; stop(); } else failed.value = true;
      } finally { busy = false; }
    }
    function onVis() { if (document.visibilityState === 'visible' && Date.now() - loadedAt > 5000) load(); }

    onMounted(() => {
      if (!allowed.value) return;
      load();
      timer = setInterval(() => { if (document.visibilityState === 'visible') load(); }, POLL_MS);
      document.addEventListener('visibilitychange', onVis);
    });
    onUnmounted(() => { alive = false; stop(); if (ro) ro.disconnect(); });

    return { d, show, canFloor, parts, sumTitle, visible, hidden, box };
  },
};
