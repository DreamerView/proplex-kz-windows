import { reactive, ref } from 'vue';
import { api } from '../api.js';
import { date, num, today } from '../format.js';
import Ico from './Ico.js';

/**
 * Ход объектового заказа: по каждому изделию — сколько изготовлено, отгружено, смонтировано, принято, брак, переделано.
 * Каждая отметка — запись с датой (частичные отгрузки и монтаж), её можно удалить.
 * Свёрнут в строку итогов; раскрытие запоминается в браузере.
 */
const FLOW = ['ready', 'shipped', 'installed', 'accepted'];

export default {
  name: 'ObjectProgress',
  components: { Ico },
  props: { order: { type: Object, required: true }, stages: { type: Object, default: () => ({}) }, readonly: Boolean },
  emits: ['update'],
  template: `
    <section class="ov-sec ov-obj" :class="{ 'is-open': open }">
      <!-- Свёрнуто — одна строка итогов; нажатие раскрывает таблицу по изделиям и журнал -->
      <button type="button" class="ov-obj__head" :aria-expanded="open" @click="toggle">
        <ico n="chev"/><span class="ov-h">Ход объекта</span>
        <span class="ov-obj__sum">
          <span v-for="k in FLOW" :key="k" class="ov-meter" :title="stages[k] + ': ' + num(t[k], 0) + ' из ' + num(t.qty, 0)">
            <em>{{ short[k] }}</em><b>{{ num(t[k], 0) }}</b><small>/{{ num(t.qty, 0) }}</small>
            <i class="ov-meter__bar"><i :class="'is-' + k" :style="{ width: pct(t[k], t.qty) + '%' }"></i></i></span>
          <span v-if="t.defect || t.redo" class="ov-meter ov-meter--bad" title="Брак / переделано"><em>брак</em><b>{{ num(t.defect, 0) }}</b><small>/ передел. {{ num(t.redo, 0) }}</small></span>
        </span>
        <span v-if="openDefects > 0" class="pill pill--red">брак не устранён: {{ num(openDefects, 0) }} шт</span>
      </button>
      <template v-if="open">
        <div class="ov-scroll">
          <table class="ov-objtable">
            <colgroup><col><col style="width: 44px"><col v-for="k in ALL" :key="k" style="width: 74px"></colgroup>
            <thead><tr><th>Изделие</th><th class="r">Кол.</th><th v-for="k in ALL" :key="k" class="c" :title="stages[k]">{{ short[k] }}</th></tr></thead>
            <tbody>
              <tr v-for="it in order.progress.items" :key="it.calc_id">
                <td class="ov-ellip" :title="it.name">{{ it.name }}</td><td class="r">{{ num(it.qty, 0) }}</td>
                <td v-for="k in ALL" :key="k" class="c">
                  <button type="button" class="ov-objcell" :class="cellClass(it, k)" :disabled="readonly" @click="openAdd(it, k)" :title="readonly ? stages[k] : 'Отметить: ' + stages[k]">
                    {{ it[k] ? num(it[k], 0) : '·' }}<i>+</i></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <form v-if="f.open && !readonly" class="ov-form ov-objadd" @submit.prevent="save">
          <b>{{ stages[f.stage] }}: {{ f.name }}</b>
          <label>кол-во <input type="number" step="1" v-model.number="f.qty"></label>
          <label>дата <input type="date" v-model="f.event_date"></label>
          <input v-model.trim="f.note" placeholder="примечание: № накладной, этаж, кто принял, причина брака…">
          <button class="btn btn--sm">Отметить</button>
          <button type="button" class="ov-link" @click="f.open = false">отмена</button>
        </form>
        <details v-if="order.events.length" class="ov-fold ov-fold--in">
          <summary><ico n="chev"/>Журнал отметок <small>{{ order.events.length }}</small></summary>
          <table class="ov-journal">
            <tbody>
              <tr v-for="e in order.events" :key="e.id">
                <td class="nw">{{ date(e.event_date) }}</td><td>{{ stages[e.stage] }}</td><td>{{ itemName(e.calc_id) }}</td>
                <td class="r nw"><b>{{ num(e.qty, 0) }}</b> шт</td><td class="ov-faint">{{ e.note }}</td>
                <td class="r"><button v-if="!readonly" type="button" class="ov-ib ov-ib--xs ov-ib--danger" title="Удалить отметку" @click="remove(e)"><ico n="x"/></button></td>
              </tr>
            </tbody>
          </table>
        </details>
      </template>
      <p v-if="f.err" class="alert alert--error">{{ f.err }}</p>
    </section>
  `,
  setup(props, { emit }) {
    const ALL = [...FLOW, 'defect', 'redo'];
    const short = { ready: 'Изгот.', shipped: 'Отгруж.', installed: 'Смонт.', accepted: 'Принято', defect: 'Брак', redo: 'Передел.' };
    let saved = false;
    try { saved = localStorage.getItem('ov.obj') === '1'; } catch (e) { /* нет хранилища */ }
    const open = ref(saved);
    const toggle = () => { open.value = !open.value; try { localStorage.setItem('ov.obj', open.value ? '1' : '0'); } catch (e) { /* нет хранилища */ } };
    const f = reactive({ open: false, calc_id: null, name: '', stage: 'ready', qty: 1, event_date: today(), note: '', err: '' });
    const pct = (v, q) => (q > 0 ? Math.min(100, (v / q) * 100) : 0);
    const cellClass = (it, k) => {
      if (k === 'defect') return it.defect > it.redo ? 'is-bad' : '';
      if (k === 'redo') return '';
      return it[k] >= it.qty && it.qty > 0 ? 'is-done' : it[k] > 0 ? 'is-part' : '';
    };
    /** Сколько осталось отметить на этапе (по умолчанию в форме). */
    const left = (it, k) => {
      if (k === 'redo') return Math.max(1, it.defect - it.redo);
      if (k === 'defect') return 1;
      return Math.max(1, it.qty - it[k]);
    };
    const openAdd = (it, k) => Object.assign(f, { open: true, calc_id: it.calc_id, name: it.name, stage: k, qty: left(it, k), event_date: today(), note: '', err: '' });
    async function save() {
      if (f.busy) return; // двойная отправка не записывает количество дважды
      f.busy = true;
      f.err = '';
      try {
        emit('update', await api.addEvent(props.order.id, { calc_id: f.calc_id, stage: f.stage, qty: f.qty, event_date: f.event_date, note: f.note }));
        f.open = false;
      } catch (e) { f.err = (e.errors && Object.values(e.errors).join('; ')) || e.message; } finally { f.busy = false; }
    }
    async function remove(e) {
      if (!confirm('Удалить отметку?')) return;
      emit('update', await api.deleteEvent(e.id));
    }
    const itemName = (id) => props.order.items.find((x) => x.id == id)?.name || '—';
    return { FLOW, ALL, short, open, toggle, f, pct, cellClass, openAdd, save, remove, itemName, date, num };
  },
  computed: {
    t() { return this.order.progress.total; },
    openDefects() { return Math.max(0, this.t.defect - this.t.redo); },
  },
};
