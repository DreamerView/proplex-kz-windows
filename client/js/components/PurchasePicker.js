import { computed, ref } from 'vue';
import ColsTool, { ColGrip } from './ColsTool.js';
import { useCols } from '../tableCols.js';

/** Этапы заказа, с которых закупаем (договор подписан и дальше); до договора — «ещё не подтверждены»; завершённые и отказы не показываем. */
const WORK = ['contract', 'prepaid', 'production', 'ready', 'installing'];
const SALE = ['draft', 'new', 'measure', 'measured', 'offer'];
const DAY = 86400000;
/** Номер без года: «2026-0012» → год бледным, «0012» жирным. */
const year = (n) => (/^\d{4}-/.exec(String(n ?? '')) || [''])[0];
const tail = (n) => String(n ?? '').replace(/^\d{4}-/, '');
const shortPo = (n) => String(n ?? '').replace(/^(\D*)\d{4}-/, '$1');
const dm = (v) => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(v ?? '')); return m ? m[2] + '.' + m[1] : ''; };
const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
const dayOf = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : null; };
const BUY = {
  none: { t: 'Не закуплено', tone: 'blue', ic: '●' },
  part: { t: 'Частично', tone: 'amber', ic: '◐' },
  full: { t: 'Закуплено', tone: 'green', ic: '✓' },
};
/** Снабжение. Список по дате договора или создания заказа. */
export default {
  name: 'PurchasePicker',
  components: { ColsTool, ColGrip },
  props: {
    modelValue: { type: Array, default: () => [] },
    orders: { type: Array, default: () => [] },
    statuses: { type: Object, default: () => ({}) },
    tone: { type: Object, default: () => ({}) },
    busy: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'run'],
  template: `
<section class="card pk no-print desk-list">
<div class="desk-bar">
<div class="desk-find">
  <input type="search" class="desk-q" v-model.trim="q" placeholder="Поиск" aria-label="Поиск по заказам">
  <button type="button" class="desk-filter" :class="{'is-on':!!(tab!=='need'||!!fClient||!!fStage||onlyNone||sort!=='fresh')}" :aria-pressed="!!(tab!=='need'||!!fClient||!!fStage||onlyNone||sort!=='fresh')" title="Фильтр" aria-label="Фильтр" aria-haspopup="dialog" @click="$refs.listFilter.showModal()">
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M2 3H18L12 10V16L8 18V10Z"/></svg>
  </button>
  <cols-tool :cols="cols" label="Колонки снабжения"/>
  <button type="button" class="desk-clear" v-show="tab!=='need'||!!fClient||!!fStage||onlyNone||sort!=='fresh'" aria-label="Сбросить фильтр" title="Сбросить фильтр" @click="tab='need';fClient='';fStage='';onlyNone=false;sort='fresh'">×</button>
</div>
<dialog ref="listFilter" class="desk-modal" aria-label="Фильтр потребности" @click.self="$refs.listFilter.close()">
 <div><header><b>Фильтр потребности</b><button type="button" aria-label="Закрыть" @click="$refs.listFilter.close()">×</button></header>
 <button v-for="t in tabs" :key="t.k" type="button" class="desk-choice" :aria-pressed="tab===t.k" :class="{'is-active':tab===t.k}" @click="tab=t.k;fClient='';fStage='';onlyNone=false">{{t.t}}<i>{{t.n}}</i></button>
        <select v-model="fClient" class="input input--sm pk__sel" title="Только заказы клиента">
          <option value="">Все клиенты</option>
          <option v-for="c in clients" :key="c.k" :value="c.k">{{ c.name }} ({{ c.n }})</option>
        </select>
        <select v-model="fStage" class="input input--sm pk__sel" title="Этап заказа">
          <option value="">Все этапы</option>
          <option v-for="s in stagesHere" :key="s" :value="s">{{ statuses[s] || s }}</option>
        </select>
        <label v-if="tab === 'need'" class="pk__chip" :class="{ 'is-on': onlyNone }"><input v-model="onlyNone" type="checkbox"> Только не закупленные</label>
        <label class="muted small">Сортировка
          <select v-model="sort" class="input input--sm pk__sel">
            <option value="wait">сначала ранние</option><option value="fresh">новые сверху</option><option value="client">по клиенту</option><option value="num">по номеру</option>
          </select></label>
<footer><button type="button" class="btn btn--ghost" @click="tab='need';fClient='';fStage='';onlyNone=false;sort='fresh'">Сбросить</button>
<button type="button" class="btn" @click="$refs.listFilter.close()">Готово</button></footer>
 </div>
</dialog>

</div>

      <div class="pk__scroll">
        <table class="pk__t" :style="cols.custom ? { minWidth: minW + 'px' } : null">
          <colgroup><col v-for="c in cols.list" :key="c.k" :style="colW(c)"></colgroup>
          <thead><tr><template v-for="c in cols.list" :key="c.k">
            <th v-if="c.k === 'chk'"><input type="checkbox" :checked="allOn(shown)" :indeterminate.prop="someOn(shown)" :disabled="!shown.length" @change="toggleAll(shown)" title="Отметить все показанные"></th>
            <th v-else-if="c.k === 'since'" class="c">{{ tab === 'sale' ? 'Создан' : 'Договор' }}<col-grip :cols="cols" :k="c.k"/></th>
            <th v-else-if="c.k === 'wait'" class="c" :title="tab === 'sale' ? 'Дней с создания заказа' : 'Дней с договора (если дата не записана — с создания)'">Дней<col-grip :cols="cols" :k="c.k"/></th>
            <th v-else :class="c.cls" :title="c.title">{{ c.t }}<col-grip :cols="cols" :k="c.k"/></th>
          </template></tr></thead>
<tbody>
              <tr v-for="o in shown" :key="o.id" class="pk__r" :class="{ 'is-on': sel.has(o.id) }" @click="toggle(o.id)">
                <template v-for="c in cols.list" :key="c.k">
                <template v-if="c.k === 'chk'"><td @click.stop><input type="checkbox" :checked="sel.has(o.id)" @change="toggle(o.id)"></td></template>
                <template v-else-if="c.k === 'num'"><td class="pk__num"><span class="muted">{{ year(o.number) }}</span><b>{{ tail(o.number) }}</b></td></template>
                <template v-else-if="c.k === 'cl'"><td class="pk__cl"><b v-if="o.client_name">{{ o.client_name }}</b><i v-else class="muted">Без клиента</i>
                  <span v-if="o.client_phone" class="muted pk__ph">{{ o.client_phone }}</span></td></template>
                <template v-else-if="c.k === 'qty'"><td class="c">{{ +o.items_qty || 0 }}</td></template>
                <template v-else-if="c.k === 'since'"><td class="c">{{ dm(o.since) || '—' }}</td></template>
                <template v-else-if="c.k === 'wait'"><td class="c pk__wait" :class="'pk__wait--' + o.waitTone">{{ o.wait === null ? '—' : o.wait === 0 ? 'сегодня' : o.wait + ' дн.' }}</td></template>
                <template v-else-if="c.k === 'st'"><td><span class="pill" :class="'pill--' + (tone[o.status] || 'gray')">{{ statuses[o.status] || o.status }}</span></td></template>
                <template v-else><td><span class="pill" :class="'pill--' + BUY[o.buyK].tone" :title="o.po ? 'Заказы поставщикам: ' + o.po : ''">{{ BUY[o.buyK].ic }} {{ BUY[o.buyK].t }}<template v-if="o.poShort"> · {{ o.poShort }}</template></span></td></template>
                </template>
              </tr>

          </tbody>
          <tbody v-if="!shown.length"><tr><td colspan="8" class="pk__empty muted">{{ emptyText }}</td></tr></tbody>
        </table>
      </div>

      <div class="pk__bar">
        <b v-if="picked.length">Выбрано: {{ picked.length }} {{ plural(picked.length, 'заказ', 'заказа', 'заказов') }} · {{ pickedQty }} изд. (шт)</b>
<span v-else class="muted">Выберите заказы</span>
        <span v-if="pickedSale" class="pk__warn">⚠ {{ pickedSale }} без договора</span>
        <span v-if="pickedFull" class="pk__warn">⚠ {{ pickedFull }} уже закуплено — проверьте, чтобы не заказать дважды</span>
        <span class="pk__sp"></span>
        <button v-if="picked.length" type="button" class="btn btn--ghost btn--sm" @click="set([])">Снять выбор</button>
        <button type="button" class="btn btn--primary" :disabled="!picked.length || busy" @click="$emit('run')">{{ busy ? 'Считаем…' : 'Рассчитать потребность →' }}</button>
      </div>
    </section>
  `,
  setup(props, { emit }) {
    /** Колонки списка: порядок и ширину пользователь настраивает сам — кнопка рядом с фильтром. */
    const cols = useCols('purchase', [
      { k: 'chk', t: '', fixed: 'start', w: 40 }, { k: 'num', t: '№ заказа', w: 150, min: 70 }, { k: 'cl', t: 'Клиент', min: 100 },
      { k: 'qty', t: 'Изд., шт', cls: 'c', title: 'Суммарное количество изделий в заказе', w: 60, min: 44 }, { k: 'since', t: 'Договор / создан', w: 80, min: 50 },
      { k: 'wait', t: 'Дней', w: 80, min: 50 }, { k: 'st', t: 'Этап заказа', w: 170, min: 80 }, { k: 'buy', t: 'Закупка', w: 190, min: 90 },
    ]);
    const colW = (c) => { const w = cols.width(c.k) || c.w; return w ? { width: w + 'px' } : null; };
    /** Таблица не уже суммы заданных ширин — иначе колонка без ширины сожмётся в ноль. */
    const minW = computed(() => Math.max(860, cols.list.reduce((a, c) => a + (cols.width(c.k) || c.w || 180), 0)));
    const q = ref('');
    const tab = ref('need');
    const fClient = ref('');
    const fStage = ref('');
    const onlyNone = ref(false);
    const sort = ref('fresh');
    const today = new Date(); today.setHours(0, 0, 0, 0);

    const set = (ids) => emit('update:modelValue', ids);
    const sel = computed(() => new Set(props.modelValue));
    const toggle = (id) => set(sel.value.has(id) ? props.modelValue.filter((x) => x !== id) : [...props.modelValue, id]);
    const allOn = (rows) => rows.length > 0 && rows.every((o) => sel.value.has(o.id));
    const someOn = (rows) => !allOn(rows) && rows.some((o) => sel.value.has(o.id));
    function toggleAll(rows) {
      const ids = rows.map((o) => o.id);
      if (allOn(rows)) set(props.modelValue.filter((id) => !ids.includes(id)));
      else set([...props.modelValue, ...ids.filter((id) => !sel.value.has(id))]);
    }

    /** Заказы с рассчитанными полями: с какой даты ждёт, сколько дней, новое ли, состояние закупки, вкладка. */
    const rows = computed(() => props.orders.filter((o) => o.status !== 'done' && o.status !== 'lost').map((o) => {
      const sale = SALE.includes(o.status);
      const since = sale ? o.created_at : (o.frozen_at || o.created_at);
      const t = dayOf(since);
      const wait = t === null ? null : Math.max(0, Math.round((today - t) / DAY));
      const buyK = o.buy || (o.po ? 'part' : 'none');

      const pos = String(o.po || '').split(',').map((x) => x.trim()).filter(Boolean);
      return { ...o, since, wait, buyK,  sale,
        tab: sale ? 'sale' : buyK === 'full' ? 'full' : 'need',
        waitTone: sale || wait === null ? 'muted' : wait > 21 ? 'red' : wait > 7 ? 'amber' : 'green',
        poShort: pos.length ? shortPo(pos[pos.length - 1]) + (pos.length > 1 ? ' +' + (pos.length - 1) : '') : '' };
    }));

    const tabs = computed(() => [
      { k: 'need', t: 'Нужно закупить', n: rows.value.filter((o) => o.tab === 'need').length },
      { k: 'sale', t: 'Ещё не подтверждены', n: rows.value.filter((o) => o.tab === 'sale').length },
      { k: 'full', t: 'Закуплено', n: rows.value.filter((o) => o.tab === 'full').length },
    ]);
    const ckey = (o) => (String(o.client_name ?? '').trim() ? 'c' + (o.client_id ?? o.client_name) : '-');
    const inTab = computed(() => rows.value.filter((o) => o.tab === tab.value));
    const clients = computed(() => {
      const m = new Map();
      for (const o of inTab.value) {
        const k = ckey(o);
        if (!m.has(k)) m.set(k, { k, name: o.client_name || 'Без клиента', n: 0 });
        m.get(k).n++;
      }
      return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    });
    const stagesHere = computed(() => [...new Set(inTab.value.map((o) => o.status))].sort((a, b) => [...SALE, ...WORK].indexOf(a) - [...SALE, ...WORK].indexOf(b)));

    const shown = computed(() => {
      const s = q.value.toLowerCase();
      const digits = s.replace(/\D/g, '');
      const list = inTab.value.filter((o) => (!fClient.value || ckey(o) === fClient.value) && (!fStage.value || o.status === fStage.value)
        && (tab.value !== 'need' || !onlyNone.value || o.buyK === 'none')
        && (!s || String(o.number).toLowerCase().includes(s) || String(o.client_name ?? '').toLowerCase().includes(s)
          || (digits.length >= 3 && String(o.client_phone ?? '').replace(/\D/g, '').includes(digits))));
      const by = {
        wait: (a,b) => String(a.since||'9999').localeCompare(String(b.since||'9999')) || a.id-b.id,
        fresh: (a,b) => String(b.since||'').localeCompare(String(a.since||'')) || b.id-a.id,
        client: (a, b) => String(a.client_name || '￿').localeCompare(String(b.client_name || '￿'), 'ru') || (b.wait ?? -1) - (a.wait ?? -1),
        num: (a, b) => String(b.number).localeCompare(String(a.number)),
      }[sort.value];
      return [...list].sort(by);
    });

    const emptyText = computed(() => (q.value || fClient.value || fStage.value || onlyNone.value ? 'Ничего не найдено — измените поиск или фильтры'
      : tab.value === 'need' ? 'Закупать нечего: по всем заказам с договором уже всё заказано' : tab.value === 'sale' ? 'Неподтверждённых заказов нет' : 'Пока ничего не закуплено'));

    const byId = computed(() => new Map(rows.value.map((o) => [o.id, o])));
    const picked = computed(() => props.modelValue.map((id) => byId.value.get(id)).filter(Boolean));
    const pickedQty = computed(() => picked.value.reduce((n, o) => n + (+o.items_qty || 0), 0));
    const pickedSale = computed(() => { const n = picked.value.filter((o) => o.sale).length; return n ? n + ' ' + plural(n, 'заказ', 'заказа', 'заказов') : ''; });
    const pickedFull = computed(() => { const n = picked.value.filter((o) => o.buyK === 'full').length; return n ? n + ' ' + plural(n, 'заказ', 'заказа', 'заказов') : ''; });

    return { cols, colW, minW, q, tab, tabs, fClient, fStage, onlyNone, sort, clients, stagesHere, shown, emptyText,
      sel, toggle, allOn, someOn, toggleAll, set, picked, pickedQty, pickedSale, pickedFull, BUY, year, tail, dm, plural };
  },
};
