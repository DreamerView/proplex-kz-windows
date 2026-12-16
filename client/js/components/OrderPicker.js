import { computed, ref, watch } from 'vue';
import Ico, { lockTitle } from './Ico.js';

/** Статусы фильтров «Новые» и «Сданы» («В работе» — из props.work). */
const NEW = ['draft', 'new', 'measure', 'measured', 'offer'];
const DONE = ['ready', 'installing', 'done'];
const CHIPS = 6;
/** Номер без года: «2026-0012» → «0012», «Ц-2026-0003» → «Ц-0003», «ЗП-2026-0001» → «ЗП-0001». */
const short = (n) => String(n ?? '').replace(/^(\D*)\d{4}-/, '$1');
/** Год номера заказа — бледным: «2026-». */
const year = (n) => (/^\d{4}-/.exec(String(n ?? '')) || [''])[0];
/** «Ц-2026-0003, Ц-2026-0007» → массив. */
const items = (s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
/** «2026-12-12» → «12.12». */
const dm = (v) => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(v ?? '')); return m ? m[2] + '.' + m[1] : ''; };
const full = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
/** Клиент заказа: ключ группы ('' — без клиента) и имя. */
const cname = (o) => String(o.client_name ?? '').trim();
const ckey = (o) => (cname(o) ? 'c' + (o.client_id ?? cname(o)) : '');

/**
 * Выбор заказов для закупки, раскроя и задания в цех: заказы собраны по клиентам
 * (блоки колонками, свежие клиенты первыми), поиск по клиенту, телефону и номеру,
 * фильтр по статусу, щелчок по клиенту — все его заказы. Внизу — что отмечено и главная кнопка.
 * В слот по умолчанию страница кладёт свои параметры (раскрой — пила, кант, хлыст), в слот foot — кнопки у главной.
 * collapsible: после нажатия главной кнопки выбор сворачивается в одну строку («Изменить выбор» — развернуть).
 * flat: без колонок по клиентам — один список строками по дате заказа (новые сверху): дата, №, клиент, изделий, статус.
 */
export default {
  name: 'OrderPicker',
  components: { Ico },
  props: {
    orders: { type: Array, default: () => [] },
    statuses: { type: Object, default: () => ({}) },
    tone: { type: Object, default: () => ({}) },
    modelValue: { type: Array, default: () => [] },
    title: { type: String, default: 'Заказы' },
    hint: { type: String, default: '' },
    action: { type: String, default: 'Рассчитать' },
    busy: { type: Boolean, default: false },
    /** Статусы фильтра «В работе». */
    work: { type: Array, default: () => ['contract', 'prepaid', 'production'] },
    /** Сворачивать выбор в строку после нажатия главной кнопки. */
    collapsible: { type: Boolean, default: false },
    /** Один список строками по дате заказа (новые сверху) — вместо колонок по клиентам. */
    flat: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'run'],
  template: `
    <section class="card opick no-print" :class="{ 'is-folded': folded }">
      <!-- Свёрнуто: что выбрано — одной строкой -->
      <div v-if="folded" class="opick__fold">
        <b>{{ title }}</b>
        <span class="opick__fold-s" :title="summary">{{ summary }}</span>
        <button type="button" class="btn btn--ghost btn--xs" @click="collapsed = false">{{ $slots.default ? 'Изменить заказы и параметры' : 'Изменить выбор' }}</button>
      </div>

      <template v-else>
        <header class="opick__head">
          <div class="opick__title"><b>{{ title }}</b><small v-if="hint" :title="hint">{{ hint }}</small></div>
          <input v-model.trim="q" class="opick__q" type="search" placeholder="Клиент, телефон или № заказа" aria-label="Найти: клиент, телефон или номер заказа">
          <div v-if="orders.length" class="seg seg--xs opick__f" role="group" aria-label="Какие заказы показать">
            <button v-for="x in filters" :key="x.k" type="button" :class="{ 'is-active': fk === x.k }" :aria-pressed="fk === x.k" :title="x.title" @click="f = x.k">{{ x.t }} <i>{{ x.n }}</i></button>
          </div>
          <div class="opick__acts">
            <button type="button" class="opick__act" :disabled="!addable" title="Добавить к выбору все заказы, которые сейчас видны в списке" @click="pickShown">Отметить показанные</button>
            <button type="button" class="opick__act opick__act--quiet" :disabled="!modelValue.length" title="Снять все отметки" @click="set([])">Снять</button>
          </div>
        </header>

        <p v-if="!orders.length" class="muted small">Заказов пока нет — они появятся здесь, когда в «Заказах» будут изделия.</p>
        <p v-else-if="!groups.length" class="opick__none">Ничего не найдено <button type="button" class="opick__act" @click="q = ''; f = 'all'">показать все заказы</button></p>
        <!-- Строками по дате: одна строка — один заказ, клиенты не перемешиваются с колонками -->
        <div v-else-if="flat" class="opick__scroll">
          <div class="opick__flat">
            <div class="opick__fhead" aria-hidden="true"><span></span><span>Дата</span><span>№ заказа</span><span>Клиент</span><span>Изд.</span><span>Статус</span><span></span></div>
            <button v-for="o in flatList" :key="o.id" type="button" class="opick__frow" :class="{ 'is-on': sel.has(o.id) }" :aria-pressed="sel.has(o.id)" @click="toggle(o.id)">
              <span class="opick__box" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
              <span class="opick__fd" :title="'Заказ от ' + full(o.created_at)">{{ full(o.created_at) || '—' }}</span>
              <span class="opick__no">№ <small>{{ year(o.number) }}</small>{{ short(o.number) }}</span>
              <span class="opick__fc" :class="{ 'is-none': !cname(o) }" :title="cname(o) + (o.client_phone ? ' · ' + o.client_phone : '')">{{ cname(o) || 'Без клиента' }}<small v-if="o.client_phone"> · {{ o.client_phone }}</small></span>
              <span class="opick__fq">{{ +o.items_qty || 0 }}</span>
              <span class="opick__fst"><span class="pill pill--xs opick__st" :class="'pill--' + (tone[o.status] || 'gray')" :title="statuses[o.status] || o.status">{{ statuses[o.status] || o.status }}</span></span>
              <span class="opick__tags opick__ftags">
                <small v-if="o.locked_at" class="opick__tag opick__tag--lock" :title="lockTitle(o) + ' — состав и цены не меняются'"><ico n="lockf"/>замок</small>
                <small v-for="j in items(o.jobs)" :key="'j' + j" class="opick__tag opick__tag--job" :title="'Уже в задании в цех: ' + o.jobs">⚒ {{ short(j) }}</small>
                <small v-for="p in items(o.po)" :key="'p' + p" class="opick__tag opick__tag--po" :title="'Есть заказ поставщику: ' + o.po">{{ short(p) }}</small>
                <small v-if="dm(o.install_date)" class="opick__tag" :title="'Монтаж ' + full(o.install_date)">монтаж {{ dm(o.install_date) }}</small>
              </span>
            </button>
          </div>
        </div>
        <div v-else class="opick__scroll">
          <div class="opick__cols">
            <div v-for="g in groups" :key="g.key" class="opick__grp" :class="{ 'is-on': g.n > 0 }">
              <button type="button" class="opick__ch" role="checkbox" :aria-checked="g.n === g.list.length ? 'true' : g.n ? 'mixed' : 'false'" @click="toggleGroup(g)"
                      :title="(g.n === g.list.length ? 'Снять все заказы: ' : 'Отметить все заказы: ') + (g.name || 'без клиента') + (g.phone ? ' · ' + g.phone : '')">
                <span class="opick__box" :class="{ 'is-on': g.n === g.list.length, 'is-part': g.n > 0 && g.n < g.list.length }" aria-hidden="true">
                  <svg viewBox="0 0 16 16"><path :d="g.n > 0 && g.n < g.list.length ? 'M4.5 8h7' : 'M3.5 8.5l3 3 6-7'" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                <b class="opick__cn" :class="{ 'is-none': !g.name }">{{ g.name || 'Без клиента' }}</b>
                <small v-if="g.phone" class="opick__ph">{{ g.phone }}</small>
                <small v-if="g.list.length > 1" class="opick__cnt">{{ g.list.length }} зак.</small>
              </button>
              <button v-for="o in g.list" :key="o.id" type="button" class="opick__row" :class="{ 'is-on': sel.has(o.id) }" :aria-pressed="sel.has(o.id)" @click="toggle(o.id)">
                <span class="opick__box" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
                <span class="opick__no">№ <small>{{ year(o.number) }}</small>{{ short(o.number) }}</span>
                <span class="opick__qty">{{ +o.items_qty || 0 }} изд.</span>
                <span class="pill pill--xs opick__st" :class="'pill--' + (tone[o.status] || 'gray')" :title="statuses[o.status] || o.status">{{ statuses[o.status] || o.status }}</span>
                <span v-if="o.jobs || o.po || o.install_date || o.locked_at" class="opick__tags">
                  <small v-if="o.locked_at" class="opick__tag opick__tag--lock" :title="lockTitle(o) + ' — состав и цены не меняются'"><ico n="lockf"/>замок</small>
                  <small v-for="j in items(o.jobs)" :key="'j' + j" class="opick__tag opick__tag--job" :title="'Уже в задании в цех: ' + o.jobs">⚒ {{ short(j) }}</small>
                  <small v-for="p in items(o.po)" :key="'p' + p" class="opick__tag opick__tag--po" :title="'Есть заказ поставщику: ' + o.po">{{ short(p) }}</small>
                  <small v-if="dm(o.install_date)" class="opick__tag" :title="'Монтаж ' + full(o.install_date)">монтаж {{ dm(o.install_date) }}</small>
                </span>
              </button>
            </div>
          </div>
        </div>

        <slot></slot>

        <footer class="opick__foot">
          <div class="opick__picked">
            <span class="opick__sel" :class="{ 'is-empty': !modelValue.length }">{{ selText }}</span>
            <span v-if="chips.length" class="opick__chips">
              <button v-for="c in chips.slice(0, CHIPS)" :key="c.id" type="button" class="opick__chip" :title="'Убрать из выбора: ' + c.full" @click="toggle(c.id)">
                <span>{{ c.name }}</span><b>{{ c.no }}</b><i aria-hidden="true">×</i></button>
              <span v-if="chips.length > CHIPS" class="opick__more" :title="chips.slice(CHIPS).map((c) => c.full).join('\\n')">+{{ chips.length - CHIPS }}</span>
            </span>
          </div>
          <slot name="foot"></slot>
          <button type="button" class="btn" :disabled="!modelValue.length || busy" @click="run">{{ busy ? 'Считаем…' : action }} <span aria-hidden="true">→</span></button>
        </footer>
      </template>
    </section>
  `,
  setup(props, { emit }) {
    const q = ref('');
    const f = ref('all');
    // Свёрнут сразу, если выбор пришёл готовым (ссылка с заказами — страница сразу считает)
    const collapsed = ref(props.collapsible && props.modelValue.length > 0);
    const folded = computed(() => props.collapsible && collapsed.value);

    const sel = computed(() => new Set(props.modelValue));
    const byId = computed(() => new Map(props.orders.map((o) => [o.id, o])));
    const set = (ids) => emit('update:modelValue', ids);
    const toggle = (id) => set(sel.value.has(id) ? props.modelValue.filter((x) => x !== id) : [...props.modelValue, id]);
    const add = (ids) => set([...props.modelValue, ...ids.filter((id) => !sel.value.has(id))]);

    // ----- Фильтр по статусу и поиск -----
    const names = (list) => list.map((k) => props.statuses[k] || k).join(', ');
    const inF = (k, o) => (k === 'work' ? props.work.includes(o.status) : k === 'new' ? NEW.includes(o.status) : k === 'done' ? DONE.includes(o.status) : true);
    const filters = computed(() => [
      { k: 'all', t: 'Все', title: 'Все заказы' },
      { k: 'work', t: 'В работе', title: 'Статусы: ' + names(props.work) },
      { k: 'new', t: 'Новые', title: 'Статусы: ' + names(NEW) },
      { k: 'done', t: 'Сданы', title: 'Статусы: ' + names(DONE) },
    ].map((x) => ({ ...x, n: props.orders.filter((o) => inF(x.k, o)).length })).filter((x) => x.k === 'all' || x.n > 0));
    /** Активный фильтр; если его заказов больше нет — «Все». */
    const fk = computed(() => (filters.value.some((x) => x.k === f.value) ? f.value : 'all'));
    const shown = computed(() => {
      const s = q.value.toLowerCase().replace(/^№\s*/, '');
      const d = s.replace(/\D/g, '');
      return props.orders.filter((o) => inF(fk.value, o) && (!s
        || (String(o.number ?? '') + ' ' + cname(o) + ' ' + String(o.client_phone ?? '')).toLowerCase().includes(s)
        || (d.length >= 3 && String(o.client_phone ?? '').replace(/\D/g, '').includes(d))));
    });
    const addable = computed(() => shown.value.some((o) => !sel.value.has(o.id)));
    const pickShown = () => add(shown.value.map((o) => o.id));

    // ----- Клиенты: порядок — первое появление в списке (свежие сверху), «Без клиента» — в конце -----
    const rank = computed(() => {
      const m = new Map();
      props.orders.forEach((o, i) => { const k = ckey(o); if (!m.has(k)) m.set(k, i); });
      return m;
    });
    const last = (a, b) => (a === '' ? 1 : 0) - (b === '' ? 1 : 0);
    const groups = computed(() => {
      const m = new Map();
      for (const o of shown.value) {
        const k = ckey(o);
        if (!m.has(k)) m.set(k, { key: k || '-', name: k ? cname(o) : '', phone: '', list: [], n: 0 });
        const g = m.get(k);
        g.list.push(o);
        if (!g.phone && o.client_phone) g.phone = String(o.client_phone);
        if (sel.value.has(o.id)) g.n++;
      }
      return [...m.entries()].sort(([a], [b]) => last(a, b) || (rank.value.get(a) ?? 0) - (rank.value.get(b) ?? 0)).map(([, g]) => g);
    });
    /** Строками по дате заказа: новые сверху (при равной дате — больший номер выше). */
    const flatList = computed(() => [...shown.value].sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')) || (+b.id || 0) - (+a.id || 0)));
    function toggleGroup(g) {
      const ids = g.list.map((o) => o.id);
      if (g.n === ids.length) set(props.modelValue.filter((id) => !ids.includes(id)));
      else add(ids);
    }

    // ----- Что отмечено -----
    const picked = computed(() => props.modelValue.map((id) => byId.value.get(id)).filter(Boolean));
    const selText = computed(() => {
      const n = props.modelValue.length;
      if (!n) return props.flat ? 'Отметьте заказы: строка — один заказ' : 'Отметьте заказы: строка — один заказ, имя клиента — все его заказы';
      const cl = new Set(picked.value.map(ckey).filter(Boolean)).size;
      const it = picked.value.reduce((a, o) => a + (+o.items_qty || 0), 0);
      return 'Отмечено: ' + n + ' ' + plural(n, 'заказ', 'заказа', 'заказов')
        + (cl ? ' · ' + cl + ' ' + plural(cl, 'клиент', 'клиента', 'клиентов') : '')
        + ' · ' + it + ' изд.';
    });
    const chips = computed(() => props.modelValue.map((id) => {
      const o = byId.value.get(id);
      if (!o) return { id, name: 'Заказ', no: '#' + id, full: 'заказ #' + id };
      const name = cname(o) || 'Без клиента';
      return { id, name, no: '№' + short(o.number), full: name + ' · № ' + o.number };
    }));
    /** «ТОО Смарт: №0008, №0007 · ИП ТОР: №0006» — для свёрнутой строки. */
    const summary = computed(() => {
      const m = new Map();
      for (const o of props.orders) {
        if (!sel.value.has(o.id)) continue;
        const k = ckey(o);
        if (!m.has(k)) m.set(k, { name: k ? cname(o) : 'Без клиента', nos: [] });
        m.get(k).nos.push('№' + short(o.number));
      }
      const parts = [...m.entries()].sort(([a], [b]) => last(a, b)).map(([, g]) => g.name + ': ' + g.nos.join(', '));
      const rest = props.modelValue.length - picked.value.length;
      if (rest > 0) parts.push((parts.length ? 'ещё ' : '') + rest + ' ' + plural(rest, 'заказ', 'заказа', 'заказов'));
      return parts.join(' · ');
    });

    function run() {
      emit('run');
      if (props.collapsible) collapsed.value = true;
    }
    // Нечего показывать свёрнутым — разворачиваем
    watch(() => props.modelValue.length, (n) => { if (!n) collapsed.value = false; });
    watch(() => props.orders, () => { if (!props.modelValue.length) collapsed.value = false; });

    return { CHIPS, q, f, fk, filters, collapsed, folded, sel, groups, flatList, cname, addable, pickShown, toggle, toggleGroup, set, selText, chips, summary, run, short, year, items, dm, full, lockTitle };
  },
};
