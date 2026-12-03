import { reactive } from 'vue';
import { api } from '../api.js';
import { date, num, today } from '../format.js';

/**
 * Ход объектового заказа: по каждому изделию — сколько изготовлено, отгружено, смонтировано, принято, брак, переделано.
 * Каждая отметка — запись с датой (частичные отгрузки и монтаж), её можно удалить.
 */
const FLOW = ['ready', 'shipped', 'installed', 'accepted'];

export default {
  name: 'ObjectProgress',
  props: { order: { type: Object, required: true }, stages: { type: Object, default: () => ({}) } },
  emits: ['update'],
  template: `
    <section class="card card--tight obj-card">
      <div class="card__head">
        <h3 class="card__title">Ход объекта <span class="muted small">{{ num(t.qty, 0) }} шт</span></h3>
        <span v-if="openDefects > 0" class="pill pill--red">брак не устранён: {{ num(openDefects, 0) }} шт</span>
      </div>
      <!-- Итог по этапам -->
      <div class="obj-flow">
        <div v-for="k in FLOW" :key="k" class="obj-flow__step">
          <span>{{ stages[k] }}</span>
          <div class="obj-bar"><i :style="{ width: pct(t[k], t.qty) + '%' }" :class="'obj-bar--' + k"></i></div>
          <b>{{ num(t[k], 0) }} <small>из {{ num(t.qty, 0) }}</small></b>
        </div>
        <div class="obj-flow__step obj-flow__step--bad">
          <span>Брак / переделано</span>
          <b>{{ num(t.defect, 0) }} / {{ num(t.redo, 0) }}</b>
        </div>
      </div>
      <!-- По изделиям -->
      <div class="obj-scroll">
      <table class="table table--dense obj-table">
        <colgroup><col><col style="width: 48px"><col v-for="k in ALL" :key="k" style="width: 82px"></colgroup>
        <thead><tr><th>Изделие</th><th class="r">Кол.</th><th v-for="k in ALL" :key="k" class="c">{{ short[k] }}</th></tr></thead>
        <tbody>
          <tr v-for="it in order.progress.items" :key="it.calc_id">
            <td class="obj-name">{{ it.name }}</td><td class="r">{{ num(it.qty, 0) }}</td>
            <td v-for="k in ALL" :key="k" class="c">
              <button type="button" class="obj-cell" :class="cellClass(it, k)" @click="openAdd(it, k)" :title="'Отметить: ' + stages[k]">
                {{ it[k] ? num(it[k], 0) : '·' }}<i>+</i></button>
            </td>
          </tr>
        </tbody>
      </table>
      </div>
      <!-- Отметка -->
      <form v-if="f.open" class="obj-add" @submit.prevent="save">
        <b>{{ stages[f.stage] }}: {{ f.name }}</b>
        <label>кол-во <input type="number" step="1" v-model.number="f.qty"></label>
        <label>дата <input type="date" v-model="f.event_date"></label>
        <input v-model.trim="f.note" placeholder="примечание: № накладной, этаж, кто принял, причина брака…">
        <button class="btn btn--sm">Отметить</button>
        <button type="button" class="btn btn--ghost btn--sm" @click="f.open = false">Отмена</button>
      </form>
      <!-- Журнал -->
      <details class="fold" v-if="order.events.length">
        <summary>Журнал отметок <small>{{ order.events.length }}</small></summary>
        <table class="table table--dense table--mini">
          <tbody>
            <tr v-for="e in order.events" :key="e.id">
              <td class="nw">{{ date(e.event_date) }}</td><td>{{ stages[e.stage] }}</td><td>{{ itemName(e.calc_id) }}</td>
              <td class="r nw"><b>{{ num(e.qty, 0) }}</b> шт</td><td class="muted small">{{ e.note }}</td>
              <td class="r"><button class="icon-btn icon-btn--danger icon-btn--xs" @click="remove(e)">✕</button></td>
            </tr>
          </tbody>
        </table>
      </details>
      <p v-if="f.err" class="alert alert--error">{{ f.err }}</p>
    </section>
  `,
  setup(props, { emit }) {
    const ALL = [...FLOW, 'defect', 'redo'];
    const short = { ready: 'Изгот.', shipped: 'Отгруж.', installed: 'Смонт.', accepted: 'Принято', defect: 'Брак', redo: 'Передел.' };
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
      f.err = '';
      try {
        emit('update', await api.addEvent(props.order.id, { calc_id: f.calc_id, stage: f.stage, qty: f.qty, event_date: f.event_date, note: f.note }));
        f.open = false;
      } catch (e) { f.err = e.errors ? Object.values(e.errors).join('; ') : e.message; }
    }
    async function remove(e) {
      if (!confirm('Удалить отметку?')) return;
      emit('update', await api.deleteEvent(e.id));
    }
    const itemName = (id) => props.order.items.find((x) => x.id == id)?.name || '—';
    return { FLOW, ALL, short, f, pct, cellClass, openAdd, save, remove, itemName, date, num };
  },
  computed: {
    t() { return this.order.progress.total; },
    openDefects() { return Math.max(0, this.t.defect - this.t.redo); },
  },
};
