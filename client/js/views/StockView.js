import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num } from '../format.js';

/** Склад: остатки, «в пути», неснижаемый остаток, инвентаризация, движения, деловые остатки профиля. */
import RemnantDesk from '../components/RemnantDesk.js';
export default {components:{RemnantDesk},
  name: 'StockView',
  template: `
    <div class="stock-page">
      <p v-if="error" class="alert alert--error">{{ error }}</p>

      <section class="card stk">
        <div class="stk__head">
          <h2 class="card__title">Остатки</h2>
          <!-- Фильтры: щелчок — только эти строки, ещё раз — все -->
          <div class="stk__chips">
            <button type="button" class="ord-todo__chip" :class="{ 'is-on': filter === '' }" title="Все позиции склада" @click="filter = ''">Все <b>{{ list.length }}</b></button>
            <button type="button" class="ord-todo__chip stk__chip--neg" :class="{ 'is-on': filter === 'neg', 'is-zero': !cnt.neg }" title="В минусе: списано больше, чем пришло — докупить"
                    @click="filter = filter === 'neg' ? '' : 'neg'"><i></i>В минусе <b>{{ cnt.neg }}</b></button>
            <button type="button" class="ord-todo__chip stk__chip--low" :class="{ 'is-on': filter === 'low', 'is-zero': !cnt.low }" title="Остаток ниже нормы (неснижаемого остатка)"
                    @click="filter = filter === 'low' ? '' : 'low'"><i></i>Ниже нормы <b>{{ cnt.low }}</b></button>
            <button type="button" class="ord-todo__chip stk__chip--transit" :class="{ 'is-on': filter === 'transit', 'is-zero': !cnt.transit }" title="В пути от поставщиков: заказано, ещё не принято"
                    @click="filter = filter === 'transit' ? '' : 'transit'"><i></i>В пути <b>{{ cnt.transit }}</b></button>
          </div>
          <input v-model.trim="q" type="search" class="stk__q" placeholder="Найти: артикул или наименование">
          <span class="muted small stk__help" title="Приход — по заказам поставщикам («Принять»), расход — списанием по заданию в цех. «Факт» — инвентаризация: впишите, сколько есть на самом деле. «Норма» — неснижаемый остаток: ниже неё строка подсвечивается.">ⓘ как считается</span>
        </div>
        <table v-if="groups.length" class="spec-t stk__t">
          <thead><tr><th class="stk__st"></th><th>Артикул</th><th>Наименование</th><th class="r">Остаток</th><th class="r">В пути</th><th class="r" title="Неснижаемый остаток: ниже — строка подсвечивается">Норма</th><th class="r" title="Инвентаризация: впишите, сколько есть на самом деле">Факт</th><th></th></tr></thead>
          <tbody v-for="g in groups" :key="g.name">
            <tr class="spec-t__grp"><td colspan="8">{{ g.name }} <small>{{ g.rows.length }}</small></td></tr>
            <tr v-for="s in g.rows" :key="s.item_key" :class="'is-' + state(s)">
              <td class="stk__st"><i :title="STATE_T[state(s)]"></i></td>
              <td class="spec-t__sku">{{ s.sku }}</td><td>{{ s.name }}</td>
              <td class="r nowrap"><b class="stk__qty">{{ num(s.qty, dec(s)) }}</b> <small class="muted">{{ s.unit }}</small></td>
              <td class="r nowrap" :class="{ muted: !+s.transit }">{{ +s.transit ? '+' + num(s.transit, dec(s)) : '—' }}</td>
              <td class="r"><input class="stk__in" type="number" step="any" min="0" :value="s.min_qty ?? ''" placeholder="—" :disabled="!canEdit" @change="adjust(s, { min_qty: $event.target.value })"></td>
              <td class="r"><input class="stk__in" type="number" step="any" :placeholder="num(s.qty, dec(s))" :disabled="!canEdit" @change="fact(s, $event)"></td>
              <td class="r"><button type="button" class="stk__mv" title="Движения: приход, списание, инвентаризация" @click="openMoves(s)">⇅</button></td>
            </tr>
          </tbody>
        </table>
        <p v-else-if="list.length" class="muted">Ничего не найдено.</p>
        <p v-else class="muted">Склад пуст. Позиции появятся после приёмки заказа поставщику.</p>
      </section>

      <section id="stk-rem" class="card stk">
        <div class="stk__head"><h2 class="card__title">Деловые остатки профиля <small v-if="remTotal" class="stk__n">{{ remTotal }} шт</small></h2>
          <span class="muted small">Обрезки не короче «делового остатка» — попадают сюда из «Раскроя» и режутся в следующем раскрое первыми.</span></div>
        <remnant-desk :pieces="pieces" :editable="canLocate" @refresh="load"/>
        <details v-if="remnants.length"><summary>Сводка по длинам и артикулам</summary><div class="stk-rems">
          <div v-for="r in remnants" :key="r.sku + '|' + (r.color || '') + '|' + r.len" class="stk-rem">
            <span class="stk-rem__bar" :style="{ width: Math.min(100, r.len / 65) + '%' }"></span>
            <b>{{ r.len }} мм</b><span class="spec-t__sku">{{ r.sku }}</span><span class="stk-rem__name">{{ r.name }}</span><span class="stk-rem__n">× {{ r.n }}</span>
          </div>
        </div></details>
        <p v-else class="muted small">Пока нет.</p>
      </section>

      <div v-if="moves" class="modal-back" @click.self="moves = null">
        <div class="pw-modal stock-moves">
          <h3 class="card__title">Движения — {{ moves.s.sku }} {{ moves.s.name }}</h3>
          <table class="table table--dense"><thead><tr><th>Когда</th><th>Что</th><th class="r">Кол-во</th><th>Кто</th></tr></thead>
            <tbody><tr v-for="m in moves.list" :key="m.id"><td class="small nowrap">{{ m.created_at.slice(0, 16) }}</td>
              <td>{{ KINDS[m.kind] || m.kind }} <span class="muted small">{{ m.po_number || m.job_number || '' }} {{ m.note || '' }}</span></td>
              <td class="r" :class="+m.qty < 0 ? 'text-danger' : 'text-ok'">{{ +m.qty > 0 ? '+' : '' }}{{ num(m.qty, dec(moves.s)) }}</td><td class="small">{{ m.user_name || '' }}</td></tr></tbody></table>
          <div class="btn-row"><button class="btn btn--ghost btn--sm" @click="moves = null">Закрыть</button></div>
        </div>
      </div>
    </div>
  `,
  setup() {
    const list = ref([]);
    const remnants = ref([]);
    const error = ref('');
    const pieces=ref([]),canLocate=can('purchase')||can('cutting');
    const q = ref('');
    const filter = ref('');
    const moves = ref(null);
    const canEdit = computed(() => can('purchase'));
    const KINDS = { receipt: 'Приход', issue: 'Списание', adjust: 'Инвентаризация' };
    const dec = (s) => (s.unit === 'шт' || s.unit === 'компл' ? 0 : 2);
    const load = async () => { try { const r = await api.stock(); list.value = r.data; remnants.value = r.remnants;pieces.value=r.pieces||[]; } catch (e) { error.value = e.message; } };
    onMounted(load);
    /** Состояние строки: минус, ниже нормы, в пути, есть, пусто. */
    const state = (s) => (+s.qty < 0 ? 'neg' : s.min_qty !== null && s.min_qty !== '' && +s.qty < +s.min_qty ? 'low' : +s.qty > 0 ? 'ok' : 'zero');
    const STATE_T = { neg: 'В минусе — списано больше, чем пришло', low: 'Ниже нормы', ok: 'Есть на складе', zero: 'Нет на складе' };
    const cnt = computed(() => ({
      neg: list.value.filter((s) => state(s) === 'neg').length,
      low: list.value.filter((s) => state(s) === 'low').length,
      transit: list.value.filter((s) => +s.transit > 0).length,
    }));
    const shown = computed(() => list.value.filter((s) => {
      if (filter.value === 'neg' && state(s) !== 'neg') return false;
      if (filter.value === 'low' && state(s) !== 'low') return false;
      if (filter.value === 'transit' && !(+s.transit > 0)) return false;
      const t = q.value.toLowerCase();
      return !t || String(s.sku || '').toLowerCase().includes(t) || String(s.name).toLowerCase().includes(t);
    }));
    const groups = computed(() => {
      const m = new Map();
      for (const s of shown.value) {
        const g = s.category || 'Прочее';
        if (!m.has(g)) m.set(g, { name: g, rows: [] });
        m.get(g).rows.push(s);
      }
      return [...m.values()];
    });
    const remTotal = computed(() => remnants.value.reduce((a, r) => a + +r.n, 0));
    async function adjust(s, data) {
      error.value = '';
      try { const r = await api.stockAdjust({ item_key: s.item_key, ...data }); list.value = r.data; remnants.value = r.remnants;pieces.value=r.pieces||[]; } catch (e) { error.value = e.message; }
    }
    function fact(s, ev) {
      const v = ev.target.value;
      if (v === '') return;
      if (!confirm(`${s.name}: на складе ${v} ${s.unit} (было ${num(s.qty, dec(s))})?`)) { ev.target.value = ''; return; }
      adjust(s, { fact: v });
      ev.target.value = '';
    }
    async function openMoves(s) {
      try { moves.value = { s, list: (await api.stockMoves(s.item_key)).data }; } catch (e) { error.value = e.message; }
    }
    return { list, remnants, pieces,canLocate,load,error, q, filter, state, STATE_T, cnt, groups, moves, canEdit, KINDS, dec, shown, remTotal, adjust, fact, openMoves, num };
  },
};
