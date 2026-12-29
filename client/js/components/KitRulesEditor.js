import AluReview from './AluReview.js';
import { ref, reactive, computed, onMounted, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { TEMPLATES, newConstruction } from '../construction.js';

/** На что «вешается» правило — по-человечески. */
export const PER = {
  item: 'на каждое изделие', frame_m: 'на каждый метр периметра рамы', sash_m: 'на каждый метр периметра створок', glass_m: 'на каждый метр периметра стеклопакетов',
  area_m2: 'на каждый м² изделия', mullion: 'на каждый импост',
  sash: 'на каждую открывающуюся створку (окно и дверь)', sash_window: 'на каждую оконную створку',
  sash_turn: 'на каждую поворотную створку', sash_tilt_turn: 'на каждую поворотно-откидную створку', sash_tilt: 'на каждую откидную створку (фрамугу)',
  door_leaf: 'на каждую дверную створку', balcony_door: 'на каждую балконную дверь', hinge: 'на каждую дверную петлю',
  door_seal_m: 'на каждый метр низа дверной створки по фальцу (порожный уплотнитель; рама с четырёх сторон)',
  hw_screw: 'на каждый саморез из состава фурнитуры', lock_point: 'на каждую запорную цапфу (по составу фурнитуры)',
  fixed: 'на каждую глухую ячейку', glass: 'на каждое заполнение (стеклопакет или панель)', panel: 'на каждую сэндвич-панель',
  sill: 'на подоконник (если есть)', drip_m: 'на каждый метр отлива', casing_m: 'на каждый метр нащельников по размерам', slope_m: 'на каждый метр откосов', addon_m: 'на каждый метр доборов (расширители, подставочный, труба)',
  joint_corner_frame: 'на каждый сварной угол рамы', joint_corner_sash: 'на каждый сварной угол створки',
  joint_corner_sash_in: 'на каждый угол створки внутрь (алюминий)', joint_corner_sash_out: 'на каждый угол створки наружу (алюминий)',
  joint_t_mech: 'на каждый Т-стык импоста (механический)',
  joint_t_conn: 'на каждый Т-стык импоста на соединителях (не на винтах через раму)', joint_cross_conn: 'на каждый крестовой стык импостов на соединителях', joint_t_weld: 'на каждый Т-стык импоста (сварной)',
  joint_cross: 'на каждый крестовой стык импостов', joint_threshold: 'на каждый стык порога со стойкой рамы',
  joint_sash_mullion: 'на каждый стык импоста в створке',
  bar_frame: 'на каждый брус рамы', bar_sash: 'на каждый брус створки', bar_mullion: 'на каждый импост (брус)',
  bar_threshold: 'на каждый порог (брус)', bar_addon: 'на каждый брус добора (расширитель, подставочный, труба, угловой квадрат)',
  fac_post: 'на каждую стойку фасада', fac_post_end: 'на каждый торец стойки у края (крепление к перекрытию)', fac_transom: 'на каждый ригель фасада',
  joint_fac: 'на каждый стык ригеля со стойкой', void: 'на каждый проём без заполнения', bar_fac_press: 'на каждую прижимную планку фасада (брус)',
};
/** «На что» — по смыслу, чтобы список было легко читать. */
const PER_GROUPS = [
  { t: 'Изделие', keys: ['item', 'area_m2', 'frame_m', 'sash_m', 'glass_m', 'mullion'] },
  { t: 'Брусья (по шагу)', keys: ['bar_frame', 'bar_sash', 'bar_mullion', 'bar_threshold', 'bar_addon'] },
  { t: 'Фасад (стойки и ригели)', keys: ['fac_post', 'fac_post_end', 'fac_transom', 'joint_fac', 'void', 'bar_fac_press'] },
  { t: 'Стыки', keys: ['joint_corner_frame', 'joint_corner_sash', 'joint_corner_sash_in', 'joint_corner_sash_out', 'joint_t_mech', 'joint_t_conn', 'joint_t_weld', 'joint_cross', 'joint_cross_conn', 'joint_threshold', 'joint_sash_mullion'] },
  { t: 'Створки и фурнитура', keys: ['sash', 'sash_window', 'sash_turn', 'sash_tilt_turn', 'sash_tilt', 'door_leaf', 'door_seal_m', 'balcony_door', 'hinge', 'hw_screw', 'lock_point'] },
  { t: 'Заполнение', keys: ['glass', 'panel', 'fixed'] },
  { t: 'Подоконник, отлив, откосы, доборы', keys: ['sill', 'drip_m', 'casing_m', 'slope_m', 'addon_m'] },
];
/** Для примера: «на одну …». */
const PER_ONE = {
  item: 'одно изделие', area_m2: '1 м² изделия', frame_m: '1 м рамы', sash_m: '1 м створки', glass_m: '1 м периметра стеклопакетов', mullion: 'один импост',
  joint_corner_frame: 'один угол рамы', joint_corner_sash: 'один угол створки', joint_corner_sash_in: 'один угол створки внутрь', joint_corner_sash_out: 'один угол створки наружу', joint_t_mech: 'один стык импоста', joint_t_conn: 'один стык импоста на соединителе', joint_cross_conn: 'один крестовой стык на соединителях', joint_t_weld: 'один сварной стык импоста',
  joint_cross: 'один крестовой стык', joint_threshold: 'один стык порога', joint_sash_mullion: 'один стык импоста в створке',
  sash: 'одну створку', sash_window: 'одну оконную створку', sash_turn: 'одну поворотную створку', sash_tilt_turn: 'одну поворотно-откидную створку',
  sash_tilt: 'одну фрамугу', door_leaf: 'одну дверь', door_seal_m: '1 м низа дверной створки', balcony_door: 'одну балконную дверь', hinge: 'одну петлю', hw_screw: 'один саморез фурнитуры', lock_point: 'одну цапфу',
  glass: 'одно заполнение', panel: 'одну панель', fixed: 'одну глухую ячейку', sill: 'подоконник', drip_m: '1 м отлива', casing_m: '1 м нащельника', addon_m: '1 м добора',
  fac_post: 'одну стойку', fac_post_end: 'один торец стойки', fac_transom: 'один ригель', joint_fac: 'один стык ригеля', void: 'один проём',
};
/** Саморезов на брус длиной L: по одному у каждого края (отступ off), между ними — не реже шага (вверх). Как в расчёте (Engine::stepCount). */
export const barScrews = (L, step, off) => {
  const span = Math.max(0, L - 2 * off);
  return span <= 0 ? 1 : Math.ceil(+(span / step).toFixed(6)) + 1;
};
export const COND = {
  any: '', white: 'только для белого профиля', colored: 'только для ламинированного профиля',
  install: 'только если заказан монтаж', mosquito: 'только если есть москитная сетка', door: 'только если в изделии есть дверь',
  hw_plain: 'только если у фурнитуры не загружен состав',
};

const GROUPS = [
  { key: 'joints', title: 'Стыковки профилей', icon: '🔗', hint: 'Соединители, прокладки и саморезы на каждый стык: импост к раме, крест импостов, порог к стойке, импост в створке.', test: (r) => r.per.startsWith('joint_') && r.cond !== 'install', defaultPer: 'joint_t_mech' },
  { key: 'bars', title: 'Крепление армирования и профилей', icon: '🔩', hint: 'Саморезы «по шагу»: у каждого края по саморезу, между ними — не реже шага: ⌈(длина − 2×отступ) / шаг⌉ + 1, но не меньше минимума. Шаг армирования рамы, створки и импоста можно задать у системы («Профильные системы → Параметры → Армирование»).', test: (r) => r.per.startsWith('bar_') && r.cond !== 'install', defaultPer: 'bar_frame', step: true },
  { key: 'hardware', title: 'Фурнитура: крепёж и аксессуары', icon: '🗝', hint: 'Саморезы фурнитуры, накладки, балконная защёлка, дренажные крышки двери.', test: (r) => (r.per.startsWith('sash') || ['door_leaf', 'door_seal_m', 'balcony_door', 'hinge', 'hw_screw', 'lock_point'].includes(r.per)) && r.cond !== 'install', defaultPer: 'sash_tilt_turn' },
  { key: 'fill', title: 'Заполнение и общие расходники', icon: '▦', hint: 'Подкладки под стеклопакет, заглушки дренажа и всё, что считается на изделие.', test: (r) => ['glass', 'glass_m', 'panel', 'fixed', 'item', 'mullion', 'frame_m', 'sash_m', 'area_m2'].includes(r.per) && r.cond !== 'install', defaultPer: 'glass' },
  { key: 'extras', title: 'Подоконник, отлив, откосы, доборы', icon: '▬', hint: 'Заглушки подоконника, саморезы отлива, крепёж соединительного профиля.', test: (r) => ['sill', 'drip_m', 'casing_m', 'slope_m', 'addon_m'].includes(r.per) && r.cond !== 'install', defaultPer: 'sill' },
  { key: 'install', title: 'Монтаж: материалы', icon: '🏗', hint: 'Считается только когда в изделии отмечен «Монтаж»: пена, анкерные пластины, дюбели, лента, герметик.', test: (r) => r.cond === 'install', defaultPer: 'frame_m', cond: 'install' },
  // Всё, что не попало в группы выше (стойки и ригели фасада, проёмы без заполнения): правило считается в расчёте — значит, и в списке оно есть
  { key: 'other', title: 'Прочее', icon: '⋯', hint: 'Правила с остальными основаниями счёта: стойки и ригели фасада, проёмы без заполнения.', test: () => true, defaultPer: 'fac_post' },
];

export const SAMPLES = [
  { key: 'win', label: 'Окно 1300×1400', tpl: 'double', extras: { install: true, sill_depth: 300, drip_depth: 150 } },
  { key: 'door', label: 'Входная дверь', tpl: 'door', extras: { install: true } },
  { key: 'block', label: 'Балк. блок', tpl: 'balcony_block', extras: { install: true, couple_right: false } },
];

export default {
  name: 'KitRulesEditor',
  template: `
    <div class="kit">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <alu-review @filter="focusSystem"/>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">
        <select aria-label="Фильтр по системе" v-model="scope" :disabled="editId!=null" style="max-width:100%">
          <option value="">Все системы</option><option v-for="s in systems" :key="s.id" :value="s.id">{{s.name}}</option>
        </select>
        <input type="search" aria-label="Поиск правила" placeholder="Артикул, узел или правило" v-model="query" :disabled="editId!=null">
        <button class="btn btn--sm btn--ghost" type="button" :disabled="editId!=null" @click="scope='';query=''">Сбросить</button>
      </div>
      <div class="kit__legend muted small">
        Пример расчёта по правилу:
        <span v-for="s in SAMPLES" :key="s.key" class="sample-chip">{{ s.label }}</span>
        <span>(с монтажом)</span>
      </div>

      <section v-for="g in GROUPS" :key="g.key" class="kit-group">
        <header class="kit-group__head">
          <div><h3>{{ g.icon }} {{ g.title }}</h3><p class="muted small">{{ g.hint }}</p></div>
          <button class="btn btn--ghost btn--sm" @click="startNew(g)">+ Правило</button>
        </header>

        <div v-for="r in rulesOf(g)" :key="r.id" class="rule" :data-rule="r.id" :class="{ 'is-off': r.active == 0, 'is-editing': editId === r.id, 'is-target': targetId === r.id }">
          <template v-if="editId !== r.id">
            <label class="switch" title="Включить/выключить правило"><input type="checkbox" :checked="r.active == 1" @change="quick(r, { active: $event.target.checked ? 1 : 0 })"><span></span></label>
            <div class="rule__text">
              <b>{{ r.name }}</b>
              <div class="rule__sentence" v-html="sentence(r)"></div>
              <small v-if="r.note" class="muted">{{ r.note }}</small>
            </div>
            <div class="rule__samples">
              <span v-for="s in SAMPLES" :key="s.key" class="sample-chip" :class="{ 'is-zero': !usage[s.key]?.[r.id] }" :title="s.label">
                {{ fmt(usage[s.key]?.[r.id]) }}
              </span>
            </div>
            <div class="btn-row"><button class="icon-btn" title="Изменить" @click="edit(r)">✎</button><button class="icon-btn icon-btn--danger" title="Удалить" @click="remove(r)">✕</button></div>
          </template>
          <rule-form v-else :rule="draft" :articles="articles" :systems="systems" :step="isBar(draft.per)" @save="save" @cancel="editId = null"/>
        </div>
        <div v-if="editId === 'new:' + g.key" class="rule is-editing">
          <rule-form :rule="draft" :articles="articles" :systems="systems" :step="isBar(draft.per)" @save="save" @cancel="editId = null"/>
        </div>
        <p v-if="!rulesOf(g).length && editId !== 'new:' + g.key" class="muted small">Правил нет.</p>
      </section>
    </div>
  `,
  components: {
    AluReview,
    RuleForm: {
      props: ['rule', 'articles', 'systems', 'step'],
      emits: ['save', 'cancel'],
      template: `
        <form class="rf" @submit.prevent="$emit('save')">
          <!-- Название -->
          <div class="rf__name">
            <input v-model.trim="rule.name" required placeholder="Как назвать правило (так увидят в спецификации)">
          </div>
          <!-- Правило одной фразой -->
          <div class="rf__sentence">
            <div class="rf__line">
              <span class="rf__word">Класть</span>
              <input class="rf__num" type="number" step="any" min="0" v-model.number="rule.qty" required>
              <span class="rf__word">{{ art?.unit || 'шт' }}</span>
              <span class="rf__pick">
                <input class="rf__search" v-model="q" placeholder="🔍 найти артикул">
                <select v-model.number="rule.article_id" required>
                  <option v-for="a in shownArticles" :key="a.id" :value="a.id">{{ a.sku }} — {{ a.name }}</option>
                </select>
              </span>
            </div>
            <div class="rf__line">
              <select class="rf__per" v-model="rule.per">
                <optgroup v-for="g in PER_GROUPS" :key="g.t" :label="g.t"><option v-for="k in g.keys" :key="k" :value="k">{{ PER[k] }}</option></optgroup>
              </select>
            </div>
            <div v-if="step" class="rf__line">
              <span class="rf__word">через каждые</span><input class="rf__num" type="number" min="0" v-model.number="rule.step_mm" placeholder="300"><span class="rf__word">мм,</span>
              <span class="rf__word">от края</span><input class="rf__num" type="number" min="0" v-model.number="rule.offset_mm"><span class="rf__word">мм,</span>
              <span class="rf__word">не меньше</span><input class="rf__num" type="number" min="0" v-model.number="rule.min_qty"><span class="rf__word">шт</span>
            </div>
            <div class="rf__line rf__line--soft">
              <span class="rf__word">когда</span>
              <select v-model="rule.cond"><option v-for="(t, k) in COND" :key="k" :value="k">{{ t || 'всегда' }}</option></select>
              <span class="rf__word">для</span>
              <select v-model="rule.system_id"><option :value="null">всех систем</option><option v-for="s in systems" :key="s.id" :value="s.id">{{ s.name }}</option></select>
              <label class="rf__chk" title="Например 2,3 шт → 3 шт"><input type="checkbox" v-model="rule.round_up" :true-value="1" :false-value="0"> округлять вверх</label>
            </div>
          </div>
          <!-- Как это будет считаться -->
          <div class="rf__example">
            <b>Пример:</b>
            <template v-if="step && +rule.step_mm > 0">
              <span v-for="L in [600, 1200, 2000]" :key="L" class="rf__ex">брус {{ L }} мм → <b>{{ stepCount(L) }} {{ art?.unit || 'шт' }}</b></span>
            </template>
            <span v-else class="rf__ex">{{ exampleText }}</span>
          </div>
          <details class="rf__more" :open="!!rule.note">
            <summary>пояснение</summary>
            <input v-model.trim="rule.note" placeholder="Например: шаг 300 мм, не меньше 3 на брус">
          </details>
          <div class="rf__btns"><button class="btn btn--sm">Сохранить</button><button type="button" class="btn btn--ghost btn--sm" @click="$emit('cancel')">Отмена</button></div>
        </form>
      `,
      setup(props) {
        const q = ref('');
        const art = computed(() => props.articles.find((x) => +x.id === +props.rule.article_id) || null);
        const shownArticles = computed(() => {
          const t = q.value.trim().toLowerCase();
          const list = t ? props.articles.filter((x) => (x.sku + ' ' + x.name).toLowerCase().includes(t)) : props.articles;
          return art.value && !list.includes(art.value) ? [art.value, ...list] : list;
        });
        /** Саморезы по шагу на брус длиной L: у краёв + не реже шага — ⌈(L − 2×отступ) / шаг⌉ + 1, не меньше минимума, × «класть». */
        const stepCount = (L) => {
          const r = props.rule, st = +r.step_mm || 1, off = +r.offset_mm || 0;
          const n = Math.max(+r.min_qty || 0, barScrews(L, st, off));
          const v = n * (+r.qty || 1);
          return +r.round_up ? Math.ceil(v) : +v.toFixed(2);
        };
        const exampleText = computed(() => {
          const r = props.rule;
          const one = PER_ONE[r.per] || 'единицу';
          const v = +r.qty || 0;
          return 'на ' + one + ' — ' + (+r.round_up ? Math.ceil(v) : v) + ' ' + (art.value?.unit || 'шт') + (art.value ? ' «' + art.value.name + '»' : '');
        });
        return { PER, COND, PER_GROUPS, q, art, shownArticles, stepCount, exampleText };
      },
    },
  },
  setup() {
    const rules = ref([]);
    const articles = ref([]);
    const systems = ref([]);
    const usage = reactive({});
    const error = ref('');
    const editId = ref(null);
    const draft = ref({});

    const artById = computed(() => Object.fromEntries(articles.value.map((a) => [a.id, a])));
    const scope=ref(''),query=ref('');
    function focusSystem(id){
      if(editId.value!=null)return;
      scope.value=id;query.value='';
      nextTick(()=>document.querySelector('.kit .kit-group')?.scrollIntoView({block:'center'}));
    }
    const rulesOf = (g) => rules.value.filter(r=>GROUPS.find(x=>x.test(r))===g &&
      (!scope.value||+r.system_id===+scope.value) &&
      [r.name,r.note,PER[r.per],artById.value[r.article_id]?.sku,artById.value[r.article_id]?.name].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()));
    const isBar = (per) => String(per).startsWith('bar_');
    const fmt = (v) => (v ? (Number.isInteger(v) ? v : v.toFixed(2)) : '—');

    /** Правило словами: «2 шт Саморез 4,2×19 — на каждый Т-стык импоста». */
    function sentence(r) {
      const a = artById.value[r.article_id];
      const what = a ? `<b>${a.sku}</b> ${a.name}` : '<span class="text-danger">артикул не найден</span>';
      const unit = a?.unit || 'шт';
      let s = isBar(r.per) && +r.step_mm > 0
        ? `${PER[r.per]}: ${+r.qty} ${unit} ${what} через каждые <b>${r.step_mm} мм</b>` +
          (+r.offset_mm ? `, отступ ${r.offset_mm} мм от торцов` : '') + (+r.min_qty ? `, не меньше <b>${r.min_qty}</b>` : '')
        : `<b>${+r.qty} ${unit}</b> ${what} — ${PER[r.per] || r.per}`;
      if (COND[r.cond]) s += ` · <i>${COND[r.cond]}</i>`;
      if (r.system_id) s += ` · <i>система: ${systems.value.find((x) => x.id == r.system_id)?.name || r.system_id}</i>`;
      if (!+r.round_up) s += ' · без округления';
      return s;
    }

    async function loadUsage() {
      const catalog = await api.catalog();
      await Promise.all(SAMPLES.map(async (s) => {
        const tpl = TEMPLATES.find((t) => t.id === s.tpl);
        const c = newConstruction(catalog, tpl);
        Object.assign(c.extras, s.extras);
        try {
          usage[s.key] = (await api.calc(c)).kit_usage || {};
        } catch {
          usage[s.key] = {};
        }
      }));
    }

    async function load() {
      try {
        const [r, a, s] = await Promise.all([api.adminList('kit_rules'), api.adminList('articles'), api.adminList('systems')]);
        rules.value = r.data;
        articles.value = a.data.filter((x) => x.active == 1 || r.data.some((y) => y.article_id === x.id));
        articles.value.sort((x, y) => (x.role === 'kit' ? 0 : 1) - (y.role === 'kit' ? 0 : 1) || x.sku.localeCompare(y.sku));
        systems.value = s.data;
        await loadUsage();
      } catch (e) {
        error.value = e.message;
      }
    }
    // Переход из спецификации «по правилу»: открыть это правило на правку и прокрутить к нему
    const route = useRoute();
    const targetId = ref(null);
    onMounted(async () => {
      await load();
      const name = route.query.rule;
      if (!name) return;
      const r = rules.value.find((x) => x.name === name);
      if (!r) return;
      targetId.value = r.id;
      edit(r);
      await nextTick();
      document.querySelector('[data-rule="' + r.id + '"]')?.scrollIntoView({ block: 'center' });
    });

    function edit(r) {
      draft.value = { ...r, qty: +r.qty, round_up: +r.round_up };
      editId.value = r.id;
    }
    function startNew(g) {
      draft.value = { name: '', qty: 1, article_id: articles.value.find((a) => a.role === 'kit')?.id, per: g.defaultPer,
        step_mm: g.step ? 300 : null, offset_mm: g.step ? 50 : 0, min_qty: g.step ? 2 : 0, cond: g.cond || 'any', system_id: scope.value || null, round_up: 1, note: '', active: 1, sort: 900 };
      editId.value = 'new:' + g.key;
    }
    let saving = false; // двойное нажатие «Сохранить» не создаёт два одинаковых правила
    async function save() {
      if (saving) return;
      saving = true;
      error.value = '';
      const d = { ...draft.value };
      if (!isBar(d.per)) d.step_mm = null;
      try {
        if (typeof editId.value === 'number') await api.adminUpdate('kit_rules', editId.value, d);
        else await api.adminCreate('kit_rules', d);
        editId.value = null;
        await load();
      } catch (e) {
        error.value = (e.errors && Object.values(e.errors).join('; ')) || e.message;
      } finally { saving = false; }
    }
    // Ошибку показываем (раньше она терялась: переключатель оставался в новом положении, запись — нет)
    const errText = (e) => (e.errors && Object.values(e.errors).join('; ')) || e.message;
    async function quick(r, data) {
      error.value = '';
      try {
        Object.assign(r, (await api.adminUpdate('kit_rules', r.id, data)).data);
        loadUsage().catch(() => { /* пример расчёта — не критично */ });
      } catch (e) { error.value = errText(e); load(); }
    }
    async function remove(r) {
      if (!confirm(`Удалить правило «${r.name}»?`)) return;
      error.value = '';
      try {
        await api.adminDelete('kit_rules', r.id);
        load();
      } catch (e) { error.value = errText(e); }
    }

    return { scope, query, focusSystem, targetId, GROUPS, SAMPLES, rules, articles, systems, usage, error, editId, draft, rulesOf, isBar, fmt, sentence, edit, startNew, save, quick, remove };
  },
};
