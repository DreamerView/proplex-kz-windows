import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num } from '../format.js';

/** Склад: остатки, «в пути», неснижаемый остаток, инвентаризация, движения, деловые остатки профиля. */
export default {
  name: 'StockView',
  template: `
    <div class="stock-page">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <div class="kpis">
        <div class="kpi"><span>Позиций на складе</span><b>{{ list.filter((s) => +s.qty > 0).length }}</b><small>с остатком больше нуля</small></div>
        <div class="kpi kpi--warn"><span>В минусе</span><b>{{ list.filter((s) => +s.qty < 0).length }}</b><small>списано больше, чем пришло — докупить</small></div>
        <div class="kpi"><span>В пути</span><b>{{ list.filter((s) => +s.transit > 0).length }}</b><small>заказано у поставщиков, не принято</small></div>
        <div class="kpi"><span>Деловые остатки</span><b>{{ remTotal }}</b><small>шт профиля — режутся в раскрое первыми</small></div>
      </div>
      <section class="card">
        <div class="card__head"><h2 class="card__title">Остатки</h2>
          <div class="stock-tools"><input v-model.trim="q" placeholder="Поиск: артикул, наименование"><label class="check check--sm"><input type="checkbox" v-model="onlyProblem"> только минус и ниже нормы</label></div></div>
        <p class="muted small">Приход — по заказам поставщикам («Принять»), расход — списанием по заданию в цех. «Факт» — инвентаризация: впишите, сколько есть на самом деле.
          «Норма» — неснижаемый остаток: ниже неё строка подсвечивается.</p>
        <table class="table table--dense stock-table">
          <thead><tr><th>Группа</th><th>Артикул</th><th>Наименование</th><th class="r">Остаток</th><th>Ед.</th><th class="r">В пути</th><th class="r">Норма</th><th class="r">Факт</th><th></th></tr></thead>
          <tbody>
            <tr v-for="s in shown" :key="s.item_key" :class="{ 'is-neg': +s.qty < 0, 'is-low': s.min_qty !== null && +s.qty >= 0 && +s.qty < +s.min_qty }">
              <td class="small muted">{{ s.category }}</td><td><b>{{ s.sku }}</b></td><td>{{ s.name }}</td>
              <td class="r"><b>{{ num(s.qty, dec(s)) }}</b></td><td>{{ s.unit }}</td>
              <td class="r" :class="{ muted: !+s.transit }">{{ +s.transit ? num(s.transit, dec(s)) : '—' }}</td>
              <td class="r"><input class="po-qty" type="number" step="any" min="0" :value="s.min_qty ?? ''" placeholder="—" :disabled="!canEdit" @change="adjust(s, { min_qty: $event.target.value })"></td>
              <td class="r"><input class="po-qty" type="number" step="any" :placeholder="num(s.qty, dec(s))" :disabled="!canEdit" @change="fact(s, $event)"></td>
              <td><button class="link-btn" @click="openMoves(s)">движения</button></td>
            </tr>
          </tbody>
        </table>
        <p v-if="!list.length" class="muted">Склад пуст. Позиции появятся после приёмки заказа поставщику.</p>
      </section>

      <section class="card">
        <h3 class="card__title">Деловые остатки профиля</h3>
        <p class="muted small">Обрезки хлыстов не короче «минимального делового остатка» (настройки раскроя). Попадают сюда из «Раскроя» (кнопка «Сохранить остатки на склад»)
          и режутся в следующем раскрое первыми.</p>
        <table class="table table--dense"><thead><tr><th>Артикул</th><th>Наименование</th><th class="r">Длина, мм</th><th class="r">Шт</th></tr></thead>
          <tbody><tr v-for="r in remnants" :key="r.sku + r.len"><td><b>{{ r.sku }}</b></td><td>{{ r.name }}</td><td class="r">{{ r.len }}</td><td class="r">{{ r.n }}</td></tr></tbody></table>
        <p v-if="!remnants.length" class="muted small">Пока нет.</p>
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
    const q = ref('');
    const onlyProblem = ref(false);
    const moves = ref(null);
    const canEdit = computed(() => can('purchase'));
    const KINDS = { receipt: 'Приход', issue: 'Списание', adjust: 'Инвентаризация' };
    const dec = (s) => (s.unit === 'шт' || s.unit === 'компл' ? 0 : 2);
    const load = async () => { try { const r = await api.stock(); list.value = r.data; remnants.value = r.remnants; } catch (e) { error.value = e.message; } };
    onMounted(load);
    const shown = computed(() => list.value.filter((s) => {
      if (onlyProblem.value && !(+s.qty < 0 || (s.min_qty !== null && +s.qty < +s.min_qty))) return false;
      const t = q.value.toLowerCase();
      return !t || String(s.sku || '').toLowerCase().includes(t) || String(s.name).toLowerCase().includes(t);
    }));
    const remTotal = computed(() => remnants.value.reduce((a, r) => a + +r.n, 0));
    async function adjust(s, data) {
      error.value = '';
      try { const r = await api.stockAdjust({ item_key: s.item_key, ...data }); list.value = r.data; remnants.value = r.remnants; } catch (e) { error.value = e.message; }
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
    return { list, remnants, error, q, onlyProblem, moves, canEdit, KINDS, dec, shown, remTotal, adjust, fact, openMoves, num };
  },
};
