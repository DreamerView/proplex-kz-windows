import { ref, reactive, computed, onMounted, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { TEMPLATES, newConstruction } from '../construction.js';

/** На что «вешается» правило — по-человечески. */
export const PER = {
  item: 'на каждое изделие', frame_m: 'на каждый метр периметра рамы', sash_m: 'на каждый метр периметра створок',
  area_m2: 'на каждый м² изделия', mullion: 'на каждый импост',
  sash: 'на каждую открывающуюся створку (окно и дверь)', sash_window: 'на каждую оконную створку',
  sash_turn: 'на каждую поворотную створку', sash_tilt_turn: 'на каждую поворотно-откидную створку', sash_tilt: 'на каждую откидную створку (фрамугу)',
  door_leaf: 'на каждую дверную створку', balcony_door: 'на каждую балконную дверь', hinge: 'на каждую дверную петлю',
  hw_screw: 'на каждый саморез из состава фурнитуры', lock_point: 'на каждую запорную цапфу (по составу фурнитуры)',
  fixed: 'на каждую глухую ячейку', glass: 'на каждое заполнение (стеклопакет или панель)', panel: 'на каждую сэндвич-панель',
  sill: 'на подоконник (если есть)', drip_m: 'на каждый метр отлива', addon_m: 'на каждый метр доборов (расширители, подставочный, эркер)',
  joint_corner_frame: 'на каждый сварной угол рамы', joint_corner_sash: 'на каждый сварной угол створки',
  joint_t_mech: 'на каждый Т-стык импоста (механический)', joint_t_weld: 'на каждый Т-стык импоста (сварной)',
  joint_cross: 'на каждый крестовой стык импостов', joint_threshold: 'на каждый стык порога со стойкой рамы',
  joint_sash_mullion: 'на каждый стык импоста в створке',
  bar_frame: 'на каждый брус рамы', bar_sash: 'на каждый брус створки', bar_mullion: 'на каждый импост (брус)',
  bar_threshold: 'на каждый порог (брус)', bar_addon: 'на каждый брус добора (расширитель, подставочный, труба, эркер)',
};
export const COND = {
  any: '', white: 'только для белого профиля', colored: 'только для ламинированного профиля',
  install: 'только если заказан монтаж', mosquito: 'только если есть москитная сетка', door: 'только если в изделии есть дверь',
  hw_plain: 'только если у фурнитуры не загружен состав',
};

const GROUPS = [
  { key: 'joints', title: 'Стыковки профилей', icon: '🔗', hint: 'Соединители, прокладки и саморезы на каждый стык: импост к раме, крест импостов, порог к стойке, импост в створке.', test: (r) => r.per.startsWith('joint_') && r.cond !== 'install', defaultPer: 'joint_t_mech' },
  { key: 'bars', title: 'Крепление армирования и профилей', icon: '🔩', hint: 'Саморезы «по шагу»: на каждый брус считается ⌊(длина − 2×отступ) / шаг⌋ + 1, но не меньше минимума.', test: (r) => r.per.startsWith('bar_') && r.cond !== 'install', defaultPer: 'bar_frame', step: true },
  { key: 'hardware', title: 'Фурнитура: крепёж и аксессуары', icon: '🗝', hint: 'Саморезы фурнитуры, накладки, балконная защёлка, дренажные крышки двери.', test: (r) => (r.per.startsWith('sash') || ['door_leaf', 'balcony_door', 'hinge', 'hw_screw', 'lock_point'].includes(r.per)) && r.cond !== 'install', defaultPer: 'sash_tilt_turn' },
  { key: 'fill', title: 'Заполнение и общие расходники', icon: '▦', hint: 'Подкладки под стеклопакет, заглушки дренажа и всё, что считается на изделие.', test: (r) => ['glass', 'panel', 'fixed', 'item', 'mullion', 'frame_m', 'sash_m', 'area_m2'].includes(r.per) && r.cond !== 'install', defaultPer: 'glass' },
  { key: 'extras', title: 'Подоконник, отлив, доборы', icon: '▬', hint: 'Заглушки подоконника, саморезы отлива, крепёж соединительного профиля.', test: (r) => ['sill', 'drip_m', 'addon_m'].includes(r.per) && r.cond !== 'install', defaultPer: 'sill' },
  { key: 'install', title: 'Монтаж: материалы', icon: '🏗', hint: 'Считается только когда в изделии отмечен «Монтаж»: пена, анкерные пластины, дюбели, лента, герметик.', test: (r) => r.cond === 'install', defaultPer: 'frame_m', cond: 'install' },
];

const SAMPLES = [
  { key: 'win', label: 'Окно 1300×1400', tpl: 'double', extras: { install: true, sill_depth: 300, drip_depth: 150 } },
  { key: 'door', label: 'Входная дверь', tpl: 'door', extras: { install: true } },
  { key: 'block', label: 'Балк. блок', tpl: 'balcony_block', extras: { install: true, couple_right: false } },
];

export default {
  name: 'KitRulesEditor',
  template: `
    <div class="kit">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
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
    RuleForm: {
      props: ['rule', 'articles', 'systems', 'step'],
      emits: ['save', 'cancel'],
      template: `
        <form class="rule-form" @submit.prevent="$emit('save')">
          <label class="field rule-form__wide"><span>Название правила (как его увидят в спецификации)</span><input v-model.trim="rule.name" required></label>
          <label class="field"><span>Сколько</span><input type="number" step="any" min="0" v-model.number="rule.qty" required></label>
          <label class="field rule-form__wide"><span>Чего (артикул)</span>
            <select v-model.number="rule.article_id" required>
              <option v-for="a in articles" :key="a.id" :value="a.id">{{ a.sku }} — {{ a.name }} ({{ a.unit }})</option>
            </select></label>
          <label class="field rule-form__wide"><span>На что</span>
            <select v-model="rule.per"><option v-for="(t, k) in PER" :key="k" :value="k">{{ t }}</option></select></label>
          <template v-if="step">
            <label class="field"><span>Шаг, мм</span><input type="number" min="0" v-model.number="rule.step_mm" placeholder="300"></label>
            <label class="field"><span>Отступ от торца, мм</span><input type="number" min="0" v-model.number="rule.offset_mm"></label>
            <label class="field"><span>Не меньше, шт</span><input type="number" min="0" v-model.number="rule.min_qty"></label>
          </template>
          <label class="field"><span>Условие</span>
            <select v-model="rule.cond"><option v-for="(t, k) in COND" :key="k" :value="k">{{ t || 'всегда' }}</option></select></label>
          <label class="field"><span>Система</span>
            <select v-model="rule.system_id"><option :value="null">все системы</option><option v-for="s in systems" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
          <label class="check"><input type="checkbox" v-model="rule.round_up" :true-value="1" :false-value="0"> Округлять вверх до целого</label>
          <label class="field rule-form__wide"><span>Пояснение (необязательно)</span><input v-model.trim="rule.note"></label>
          <div class="btn-row rule-form__wide"><button class="btn btn--sm">Сохранить</button><button type="button" class="btn btn--ghost btn--sm" @click="$emit('cancel')">Отмена</button></div>
        </form>
      `,
      setup: () => ({ PER, COND }),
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
    const rulesOf = (g) => rules.value.filter((r) => GROUPS.find((x) => x.test(r)) === g);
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
        step_mm: g.step ? 300 : null, offset_mm: g.step ? 50 : 0, min_qty: g.step ? 2 : 0, cond: g.cond || 'any', system_id: null, round_up: 1, note: '', active: 1, sort: 900 };
      editId.value = 'new:' + g.key;
    }
    async function save() {
      error.value = '';
      const d = { ...draft.value };
      if (!isBar(d.per)) d.step_mm = null;
      try {
        if (typeof editId.value === 'number') await api.adminUpdate('kit_rules', editId.value, d);
        else await api.adminCreate('kit_rules', d);
        editId.value = null;
        await load();
      } catch (e) {
        error.value = e.errors ? Object.values(e.errors).join('; ') : e.message;
      }
    }
    async function quick(r, data) {
      Object.assign(r, (await api.adminUpdate('kit_rules', r.id, data)).data);
      loadUsage();
    }
    async function remove(r) {
      if (!confirm(`Удалить правило «${r.name}»?`)) return;
      await api.adminDelete('kit_rules', r.id);
      load();
    }

    return { targetId, GROUPS, SAMPLES, rules, articles, systems, usage, error, editId, draft, rulesOf, isBar, fmt, sentence, edit, startNew, save, quick, remove };
  },
};
