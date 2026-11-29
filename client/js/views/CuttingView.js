import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { num, date, STATUS_TONE } from '../format.js';
import CutBar from '../components/CutBar.js';

// Цвет позиции (заказ/позиция) — чтобы на карте было видно, какие отрезки к какому изделию относятся.
const PALETTE = ['#cfe0f7', '#d9f0d3', '#fde2c4', '#e6dcf7', '#fbd5d8', '#d3eef0', '#f3ecc2', '#e1e6ec', '#f7d9ef', '#d6e9c6'];

export default {
  name: 'CuttingView',
  components: { CutBar },
  template: `
    <section class="card no-print">
      <div class="card__head">
        <h2 class="card__title">Заказы для раскроя</h2>
        <div class="btn-row">
          <button class="btn btn--ghost btn--sm" @click="pickStatus(['contract', 'prepaid', 'production'])">Договор → производство</button>
          <button class="btn btn--ghost btn--sm" @click="picked = []">Снять все</button>
        </div>
      </div>
      <div class="order-picks">
        <label v-for="o in candidates" :key="o.id" class="order-pick" :class="{ 'is-on': picked.includes(o.id) }">
          <input type="checkbox" :value="o.id" v-model="picked">
          <b>№ {{ o.number }}</b><span class="muted small">{{ o.client_name || 'без клиента' }} · {{ o.items_qty }} изд.</span>
          <span class="pill" :class="'pill--' + tone[o.status]">{{ statuses[o.status] }}</span>
        </label>
        <p v-if="!candidates.length" class="muted">Заказов пока нет.</p>
      </div>
      <div class="cut-params">
        <label class="field" title="Толщина пилы: столько миллиметров съедает каждый рез. По умолчанию — из «Настройки конструктора → Расчёт»"><span>Пропил (толщина пилы), мм</span><input type="number" min="0" step="0.5" v-model.number="opt.kerf"></label>
        <label class="field"><span>Обрезка торца хлыста, мм</span><input type="number" min="0" v-model.number="opt.trim"></label>
        <label class="field"><span>Деловой остаток от, мм</span><input type="number" min="0" step="50" v-model.number="opt.remnant_min"></label>
        <label class="field"><span>Длина хлыста, мм</span><input type="number" min="0" step="100" v-model.number="opt.whip" placeholder="по справочнику"></label>
        <label class="check" title="Одинаковые отрезки рамы, створки и армирования режутся сразу из двух сложенных хлыстов (роли — в настройке cut_pairs)">
          <input type="checkbox" :checked="opt.pairs !== false" @change="opt.pairs = $event.target.checked"> Резать парами</label>
        <button class="btn" :disabled="!picked.length || loading" @click="build">Рассчитать раскрой ({{ picked.length }})</button>
      </div>
    </section>

    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <p v-if="loading" class="muted">Оптимизируем раскрой…</p>

    <template v-if="d">
      <div class="purchase-head">
        <div>
          <h2 class="page-head__title">Раскрой и оптимизация</h2>
          <p class="muted">Заказы: {{ d.orders.join(', ') }} · позиций: {{ d.items }} · отрезков: {{ d.summary.pieces }} · пропил {{ d.options.kerf }} мм, обрезка {{ d.options.trim }} мм · {{ date(d.date) }}</p>
        </div>
        <div class="btn-row no-print">
          <button class="btn btn--ghost" @click="showTables = !showTables">{{ showTables ? 'Скрыть таблицы' : 'Таблицы резки' }}</button>
          <a class="btn btn--ghost" :href="csvUrl">CSV для цеха</a>
          <button class="btn" @click="print">Печать карт раскроя</button>
        </div>
      </div>

      <div class="kpis">
        <div class="kpi"><span>Хлыстов всего</span><b>{{ d.summary.bars }}</b><small>{{ num(d.summary.whip_m, 1) }} м</small></div>
        <div class="kpi"><span>Использование</span><b>{{ num(d.summary.use_pct, 1) }}%</b><small>в изделия {{ num(d.summary.used_m, 1) }} м</small></div>
        <div class="kpi"><span>Деловые остатки</span><b>{{ num(d.summary.remnant_m, 1) }} м</b><small>от {{ d.options.remnant_min }} мм — на склад</small></div>
        <div class="kpi" :class="{ 'kpi--warn': d.summary.waste_pct > 10 }"><span>Отход</span><b>{{ num(d.summary.waste_pct, 1) }}%</b><small>{{ num(d.summary.waste_m, 1) }} м</small></div>
      </div>
      <ul v-if="d.errors.length" class="warnings"><li v-for="e in d.errors" :key="e">⚠ {{ e }}</li></ul>

      <div class="chips no-print">
        <button class="chip" :class="{ 'is-active': !group }" @click="group = ''">Всё</button>
        <button v-for="g in groups" :key="g" class="chip" :class="{ 'is-active': group === g }" @click="group = g">{{ g }}</button>
      </div>

      <section v-for="a in shown" :key="a.sku" class="card cut-card">
        <div class="card__head">
          <div>
            <h3 class="card__title">{{ a.sku }} · {{ a.name }}</h3>
            <p class="muted small">{{ a.group }} · хлыст {{ a.whip }} мм · отрезков {{ a.pieces }} · алгоритм {{ a.algo === 'BFD' ? 'наилучший подходящий' : 'первый подходящий' }}</p>
          </div>
          <div class="cut-stats">
            <span><b>{{ a.whips ?? a.bars.length }}</b> хлыст.<template v-if="a.paired"> (парами)</template></span>
            <span>исп. <b>{{ num(a.use_pct, 1) }}%</b></span>
            <span>ДО <b>{{ num(a.remnant_m, 2) }} м</b></span>
            <span :class="{ 'text-danger': a.waste_pct > 10 }">отход <b>{{ num(a.waste_pct, 1) }}%</b></span>
          </div>
        </div>
        <ul v-if="a.oversize.length" class="warnings"><li v-for="o in a.oversize" :key="o">⚠ Длиннее хлыста: {{ o }}</li></ul>

        <div class="cut-map">
          <div class="cut-ruler"><span></span><div class="cut-ruler__scale"><i v-for="m in Math.floor(a.whip / 1000)" :key="m" :style="{ left: (m * 1000 / a.whip * 100) + '%' }">{{ m }} м</i></div><span></span></div>
          <div v-for="b in a.bars" :key="b.n" class="cut-row">
            <span class="cut-row__n" :class="{ 'is-pair': b.count > 1 }" :title="b.count > 1 ? 'Два хлыста режутся вместе — одинаковая карта' : ''">{{ b.n }}<small v-if="b.count > 1">×2</small></span>
            <cut-bar :bar="b" :whip="a.whip" :kerf="+d.options.kerf" :trim="+d.options.trim" :color="color"/>
            <span class="cut-row__pct" :class="{ 'is-low': b.pct < 70 }">{{ num(b.pct, 0) }}%</span>
          </div>
          <p class="cut-note muted small">Пропил {{ d.options.kerf }} мм × {{ a.pieces }} резов = {{ num(a.pieces * d.options.kerf / 1000, 2) }} м уходит в стружку — учтено в раскрое.
            Обрезка торца {{ d.options.trim }} мм. Усы 45° — трапеции, V — рез импоста под сварку.</p>
        </div>

        <div v-if="showTables" class="table-wrap cut-table">
          <table class="table table--dense">
            <thead><tr><th>Хлыст</th><th>№</th><th class="r">Длина, мм</th><th>Угол</th><th>Элемент</th><th>Заказ / позиция</th><th class="r">Остаток</th></tr></thead>
            <tbody>
              <template v-for="b in a.bars" :key="b.n">
                <tr v-for="(p, j) in b.pieces" :key="b.n + '-' + j" :class="{ 'cut-table__first': j === 0 }">
                  <td><b v-if="j === 0">{{ b.n }}</b></td><td>{{ j + 1 }}</td><td class="r"><b>{{ p.len }}</b></td><td>{{ angle(p.angle) }}</td>
                  <td>{{ p.label }}</td><td><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span></td>
                  <td class="r"><template v-if="j === b.pieces.length - 1">{{ b.free }}<span v-if="b.remnant" class="rule-tag">ДО</span></template></td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </section>

      <section class="card">
        <h3 class="card__title">Маркировка позиций</h3>
        <div class="legend">
          <div v-for="(text, mark) in d.legend" :key="mark"><span class="mark" :style="{ background: color(mark) }">{{ mark }}</span> {{ text }}</div>
        </div>
        <p class="muted small">Метка «#2» — второй экземпляр позиции, если изделий несколько. «ДО» — деловой остаток, «V» — V-рез импоста под сварку.</p>
      </section>
    </template>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const candidates = ref([]);
    const statuses = ref({});
    const picked = ref((route.query.orders || '').split(',').filter(Boolean).map(Number));
    const opt = reactive({ kerf: null, trim: null, remnant_min: null, whip: null, pairs: null });
    const d = ref(null);
    const loading = ref(false);
    const error = ref('');
    const group = ref('');
    const showTables = ref(false);

    const groups = computed(() => [...new Set((d.value?.articles || []).map((a) => a.group))]);
    const shown = computed(() => d.value.articles.filter((a) => !group.value || a.group === group.value));
    const marks = computed(() => Object.keys(d.value?.legend || {}));
    // Цвет — по позиции (без номера экземпляра), чтобы все экземпляры одного изделия были одного цвета.
    const color = (mark) => PALETTE[Math.max(0, marks.value.indexOf(String(mark).split('#')[0])) % PALETTE.length];
    const angle = (a) => (a === 'V' ? 'V' : `${a}°`);
    const pickStatus = (list) => (picked.value = candidates.value.filter((o) => list.includes(o.status)).map((o) => o.id));
    const query = () => {
      const q = { orders: picked.value.join(',') };
      for (const [k, v] of Object.entries(opt)) if (v !== null && v !== '') q[k] = typeof v === 'boolean' ? (v ? 1 : 0) : v;
      return q;
    };
    const csvUrl = computed(() => '/api/cutting?' + new URLSearchParams({ ...query(), format: 'csv' }));

    async function build() {
      loading.value = true;
      error.value = '';
      try {
        router.replace({ query: { orders: picked.value.join(',') } });
        d.value = (await api.cutting(query())).data;
        for (const k of ['kerf', 'trim', 'remnant_min', 'pairs']) opt[k] ??= d.value.options[k];
        group.value = '';
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
      }
    }

    onMounted(async () => {
      try {
        const r = await api.purchaseCandidates();
        candidates.value = r.data;
        statuses.value = r.statuses;
        if (picked.value.length) build();
      } catch (e) {
        error.value = e.message;
      }
    });

    return { candidates, statuses, picked, opt, d, loading, error, group, groups, shown, showTables, color, angle, pickStatus, csvUrl, build,
      num, date, tone: STATUS_TONE, print: () => { showTables.value = true; setTimeout(() => window.print(), 100); } };
  },
};
