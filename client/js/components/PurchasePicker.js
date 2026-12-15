import { computed, ref } from 'vue';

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
/** Группы вкладки «Нужно закупить»: новые сверху, дальше — кто дольше ждёт. */
const GROUPS = [
  { k: 'new', t: 'Новые — договор за последние 2 дня, ещё ничего не заказано', tone: 'blue' },
  { k: 'old', t: 'Ждут больше 3 недель', tone: 'red' },
  { k: 'mid', t: 'Ждут 1–3 недели', tone: 'amber' },
  { k: 'week', t: 'Эта неделя', tone: 'green' },
];

/**
 * Снабжение: заказы одной таблицей — строка на заказ. Вкладки «Нужно закупить» · «Ещё не подтверждены» · «Закуплено»,
 * завершённые и отказы скрыты. «Нужно закупить» — группами по сроку ожидания (с договора), новые сверху.
 * Фильтры (клиент, этап, только не закупленные, только новые), поиск; внизу — что отмечено и «Сформировать закупку».
 */
export default {
  name: 'PurchasePicker',
  props: {
    modelValue: { type: Array, default: () => [] },
    orders: { type: Array, default: () => [] },
    statuses: { type: Object, default: () => ({}) },
    tone: { type: Object, default: () => ({}) },
    busy: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'run'],
  template: `
    <section class="card pk no-print">
      <div class="pk__head">
        <div class="pk__title"><b>Что нужно закупить</b>
          <span class="muted">Строка — один заказ. С договора и дальше; завершённые и отказы скрыты.</span></div>
        <input v-model.trim="q" type="search" class="input pk__search" placeholder="Клиент, телефон или № заказа">
      </div>
      <div class="pk__tabs" role="tablist">
        <button v-for="t in tabs" :key="t.k" type="button" role="tab" class="pk__tab" :class="{ 'is-on': tab === t.k }" @click="tab = t.k">
          {{ t.t }}<em>{{ t.n }}</em></button>
      </div>
      <div class="pk__filters">
        <select v-model="fClient" class="input input--sm pk__sel" title="Только заказы клиента">
          <option value="">Все клиенты</option>
          <option v-for="c in clients" :key="c.k" :value="c.k">{{ c.name }} ({{ c.n }})</option>
        </select>
        <select v-model="fStage" class="input input--sm pk__sel" title="Этап заказа">
          <option value="">Все этапы</option>
          <option v-for="s in stagesHere" :key="s" :value="s">{{ statuses[s] || s }}</option>
        </select>
        <label v-if="tab === 'need'" class="pk__chip" :class="{ 'is-on': onlyNone }"><input v-model="onlyNone" type="checkbox"> Только не закупленные</label>
        <label v-if="tab === 'need'" class="pk__chip" :class="{ 'is-on': onlyNew }"><input v-model="onlyNew" type="checkbox"> Только новые</label>
        <span class="pk__sp"></span>
        <label class="muted small">Сортировка
          <select v-model="sort" class="input input--sm pk__sel">
            <option value="wait">дольше ждут</option><option value="fresh">новые сверху</option><option value="client">по клиенту</option><option value="num">по номеру</option>
          </select></label>
      </div>

      <div class="pk__scroll">
        <table class="pk__t">
          <colgroup><col style="width: 40px"><col style="width: 150px"><col><col style="width: 60px"><col style="width: 80px"><col style="width: 80px"><col style="width: 170px"><col style="width: 190px"></colgroup>
          <thead><tr><th><input type="checkbox" :checked="allOn(shown)" :indeterminate.prop="someOn(shown)" :disabled="!shown.length" @change="toggleAll(shown)" title="Отметить все показанные"></th>
            <th>Заказ</th><th>Клиент</th><th class="c">Изд.</th><th class="c">{{ tab === 'sale' ? 'Создан' : 'Договор' }}</th><th class="c">{{ tab === 'sale' ? 'Дней' : 'Ждёт' }}</th><th>Этап</th><th>Закупка</th></tr></thead>
          <tbody v-for="g in groups" :key="g.k">
            <tr v-if="g.t" class="pk__g" :class="'pk__g--' + g.tone">
              <td colspan="8">
                <button type="button" class="pk__fold" @click="fold[g.k] = !fold[g.k]" :title="fold[g.k] ? 'Развернуть' : 'Свернуть'">{{ fold[g.k] ? '▸' : '▾' }}</button>
                <i class="pk__dot"></i><b>{{ g.t }}</b>
                <span class="muted"> · {{ g.rows.length }} {{ plural(g.rows.length, 'заказ', 'заказа', 'заказов') }} · {{ g.qty }} изд.</span>
                <button type="button" class="pk__all" @click="toggleAll(g.rows)">{{ allOn(g.rows) ? 'снять все' : 'выбрать все' }}</button>
              </td>
            </tr>
            <template v-if="!fold[g.k]">
              <tr v-for="o in g.rows" :key="o.id" class="pk__r" :class="{ 'is-on': sel.has(o.id), 'is-new': o.isNew }" @click="toggle(o.id)">
                <td @click.stop><input type="checkbox" :checked="sel.has(o.id)" @change="toggle(o.id)"></td>
                <td class="pk__num"><span class="muted">{{ year(o.number) }}</span><b>{{ tail(o.number) }}</b><span v-if="o.isNew" class="pk__new">НОВОЕ</span></td>
                <td class="pk__cl"><b v-if="o.client_name">{{ o.client_name }}</b><i v-else class="muted">Без клиента</i>
                  <span v-if="o.client_phone" class="muted pk__ph">{{ o.client_phone }}</span></td>
                <td class="c">{{ +o.items_qty || 0 }}</td>
                <td class="c">{{ dm(o.since) || '—' }}</td>
                <td class="c pk__wait" :class="'pk__wait--' + o.waitTone">{{ o.wait === null ? '—' : o.wait === 0 ? 'сегодня' : o.wait + ' дн.' }}</td>
                <td><span class="pill" :class="'pill--' + (tone[o.status] || 'gray')">{{ statuses[o.status] || o.status }}</span></td>
                <td><span class="pill" :class="'pill--' + BUY[o.buyK].tone" :title="o.po ? 'Заказы поставщикам: ' + o.po : ''">{{ BUY[o.buyK].ic }} {{ BUY[o.buyK].t }}<template v-if="o.poShort"> · {{ o.poShort }}</template></span></td>
              </tr>
            </template>
          </tbody>
          <tbody v-if="!shown.length"><tr><td colspan="8" class="pk__empty muted">{{ emptyText }}</td></tr></tbody>
        </table>
      </div>

      <div class="pk__bar">
        <b v-if="picked.length">Выбрано: {{ picked.length }} {{ plural(picked.length, 'заказ', 'заказа', 'заказов') }} · {{ pickedQty }} изд.</b>
        <span v-else class="muted">Отметьте заказы — можно целую группу кнопкой «выбрать все»</span>
        <span v-if="pickedSale" class="pk__warn">⚠ {{ pickedSale }} без договора</span>
        <span v-if="pickedFull" class="pk__warn">⚠ {{ pickedFull }} уже закуплено — проверьте, чтобы не заказать дважды</span>
        <span class="pk__sp"></span>
        <button v-if="picked.length" type="button" class="btn btn--ghost btn--sm" @click="set([])">Снять выбор</button>
        <button type="button" class="btn btn--primary" :disabled="!picked.length || busy" @click="$emit('run')">{{ busy ? 'Считаем…' : 'Сформировать закупку →' }}</button>
      </div>
    </section>
  `,
  setup(props, { emit }) {
    const q = ref('');
    const tab = ref('need');
    const fClient = ref('');
    const fStage = ref('');
    const onlyNone = ref(false);
    const onlyNew = ref(false);
    const sort = ref('wait');
    const fold = ref({});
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
      const isNew = !sale && buyK === 'none' && wait !== null && wait <= 2;
      const pos = String(o.po || '').split(',').map((x) => x.trim()).filter(Boolean);
      return { ...o, since, wait, buyK, isNew, sale,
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
        && (tab.value !== 'need' || ((!onlyNone.value || o.buyK === 'none') && (!onlyNew.value || o.isNew)))
        && (!s || String(o.number).toLowerCase().includes(s) || String(o.client_name ?? '').toLowerCase().includes(s)
          || (digits.length >= 3 && String(o.client_phone ?? '').replace(/\D/g, '').includes(digits))));
      const by = {
        wait: (a, b) => (b.wait ?? -1) - (a.wait ?? -1) || String(a.number).localeCompare(String(b.number)),
        fresh: (a, b) => (a.wait ?? 1e9) - (b.wait ?? 1e9) || String(b.number).localeCompare(String(a.number)),
        client: (a, b) => String(a.client_name || '￿').localeCompare(String(b.client_name || '￿'), 'ru') || (b.wait ?? -1) - (a.wait ?? -1),
        num: (a, b) => String(b.number).localeCompare(String(a.number)),
      }[sort.value];
      return [...list].sort(by);
    });
    const groupOf = (o) => (o.isNew ? 'new' : o.wait > 21 ? 'old' : o.wait > 7 ? 'mid' : 'week');
    const groups = computed(() => {
      const qty = (list) => list.reduce((n, o) => n + (+o.items_qty || 0), 0);
      if (tab.value !== 'need' || sort.value !== 'wait') return [{ k: 'all', t: '', rows: shown.value, qty: qty(shown.value) }];
      return GROUPS.map((g) => ({ ...g, rows: shown.value.filter((o) => groupOf(o) === g.k) })).filter((g) => g.rows.length).map((g) => ({ ...g, qty: qty(g.rows) }));
    });
    const emptyText = computed(() => (q.value || fClient.value || fStage.value || onlyNone.value || onlyNew.value ? 'Ничего не найдено — измените поиск или фильтры'
      : tab.value === 'need' ? 'Закупать нечего: по всем заказам с договором уже всё заказано' : tab.value === 'sale' ? 'Неподтверждённых заказов нет' : 'Пока ничего не закуплено'));

    const byId = computed(() => new Map(rows.value.map((o) => [o.id, o])));
    const picked = computed(() => props.modelValue.map((id) => byId.value.get(id)).filter(Boolean));
    const pickedQty = computed(() => picked.value.reduce((n, o) => n + (+o.items_qty || 0), 0));
    const pickedSale = computed(() => { const n = picked.value.filter((o) => o.sale).length; return n ? n + ' ' + plural(n, 'заказ', 'заказа', 'заказов') : ''; });
    const pickedFull = computed(() => { const n = picked.value.filter((o) => o.buyK === 'full').length; return n ? n + ' ' + plural(n, 'заказ', 'заказа', 'заказов') : ''; });

    return { q, tab, tabs, fClient, fStage, onlyNone, onlyNew, sort, fold, clients, stagesHere, shown, groups, emptyText,
      sel, toggle, allOn, someOn, toggleAll, set, picked, pickedQty, pickedSale, pickedFull, BUY, year, tail, dm, plural };
  },
};
