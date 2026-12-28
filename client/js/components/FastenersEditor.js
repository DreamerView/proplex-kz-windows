import { ref, reactive, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { TEMPLATES, newConstruction } from '../construction.js';
import { PER, COND, SAMPLES, barScrews } from './KitRulesEditor.js';

/** Крепёж — это правила комплектации, у которых артикул — саморез, шуруп, дюбель, анкер, винт… */
const FAST_RE = /саморез|шуруп|дюбел|анкер|винт|болт|заклеп|заклёп|гвозд|крепёж|крепеж|скоб/i;
const isFast = (a) => !!a && FAST_RE.test(`${a.sku} ${a.name}`);

/** Куда идёт крепёж — разделы экрана; def — «на что» нового правила раздела. */
const SECTIONS = [
  { key: 'reinf', title: 'Армирование', icon: '🔩', def: 'bar_frame', bar: true, name: 'Армирование рамы: саморезы',
    hint: 'По шагу на каждый брус: у обоих краёв — обязательно, между ними — не реже шага; количество округляется вверх.',
    test: (r) => ['bar_frame', 'bar_sash', 'bar_mullion', 'bar_threshold'].includes(r.per) },
  { key: 'joints', title: 'Импосты и стыки', icon: '🔗', def: 'joint_t_mech', name: 'Т-стык импоста: саморезы',
    hint: 'Соединители импоста к раме, крестовые стыки, импост в створке, порог к стойке — штук на каждый стык.',
    test: (r) => r.per.startsWith('joint_') },
  { key: 'addons', title: 'Доборы и соединители', icon: '▭', def: 'bar_addon', bar: true, name: 'Доборы и связка: саморезы',
    hint: 'Расширители, подставочный, соединительный профиль, H-профиль, труба с адаптером, угловой квадрат — по шагу на брус или на метр.',
    test: (r) => ['bar_addon', 'addon_m'].includes(r.per) },
  { key: 'hw', title: 'Фурнитура', icon: '🗝', def: 'sash_tilt_turn', name: 'Фурнитура: саморезы',
    hint: 'Если у фурнитуры загружен состав — саморезы берутся по нему (правило «на каждый саморез из состава»); иначе — штук на створку по виду открывания.',
    test: (r) => r.per.startsWith('sash') || ['door_leaf', 'balcony_door', 'hinge', 'hw_screw', 'lock_point'].includes(r.per) },
  { key: 'outer', title: 'Отлив, подоконник, откосы', icon: '▬', def: 'drip_m', name: 'Отлив: саморезы',
    hint: 'Саморезы с прессшайбой на отлив, крепёж подоконника и откосов.',
    test: (r) => ['drip_m', 'casing_m', 'sill', 'slope_m'].includes(r.per) },
  { key: 'other', title: 'Прочий крепёж изделия', icon: '◇', def: 'item', name: 'Крепёж',
    hint: 'На изделие, на метр рамы или створки, на заполнение.', test: () => true },
];
const INSTALL = { key: 'install', title: 'Монтаж (если заказан)', icon: '🏗', def: 'frame_m', cond: 'install', name: 'Монтаж: крепёж',
  hint: 'Анкерные пластины, дюбели, монтажные шурупы — считаются, только когда в изделии отмечен монтаж.' };

export default {
  name: 'FastenersEditor',
  template: `
    <div class="fx">
      <p v-if="error" class="alert alert--error">{{ error }}</p>

      <!-- Сколько всего крепежа уходит на типовые изделия -->
      <section class="fx-sum">
        <h3>Сколько уходит на изделие</h3>
        <p class="muted small">По включённым правилам ниже, с монтажом. Меняете количество или шаг — цифры пересчитываются.</p>
        <div class="fx-sum__grid">
          <div v-for="s in SAMPLES" :key="s.key" class="fx-sum__card">
            <b>{{ s.label }}</b>
            <table v-if="totals[s.key]?.length" class="fx-sum__t">
              <tr v-for="t in totals[s.key]" :key="t.id"><td><b>{{ t.sku }}</b> {{ t.name }}</td><td class="r"><b>{{ fmt(t.qty) }}</b> {{ t.unit }}</td></tr>
            </table>
            <p v-else class="muted small">{{ loadingUsage ? 'считаю…' : 'крепежа нет' }}</p>
          </div>
        </div>
      </section>

      <section v-for="g in sections" :key="g.key" class="fx-grp">
        <header class="fx-grp__head">
          <div><h3>{{ g.icon }} {{ g.title }}</h3><p class="muted small">{{ g.hint }}</p>
            <p v-if="g.key === 'reinf' && ownSteps.length" class="small fx-note">Свой шаг у систем (заменяет шаг правил рамы / створки / импоста):
              <span v-for="o in ownSteps" :key="o.id" class="fx-chip">{{ o.name }}: {{ o.t }}</span></p>
            <p v-if="g.key === 'reinf'" class="muted small">Шаг для одной системы — «Профильные системы → Параметры → Армирование».</p>
            <p v-if="g.key === 'hw'" class="muted small">Сколько саморезов на каждую деталь фурнитуры — в «Материалы и цены → Фурнитура», колонка «Саморезы».</p>
          </div>
          <button type="button" class="btn btn--ghost btn--sm" @click="add(g)">+ Саморез</button>
        </header>

        <div v-for="r in rulesOf(g)" :key="r.id" class="fx-row" :class="{ 'is-off': !+r.active }">
          <label class="switch" title="Считать / не считать"><input type="checkbox" :checked="!!+r.active" @change="save(r, { active: $event.target.checked ? 1 : 0 })"><span></span></label>
          <div class="fx-row__main">
            <input class="fx-row__name" :value="r.name" @change="save(r, { name: $event.target.value.trim() || r.name })" title="Название — так строка видна в спецификации">
            <div class="fx-row__line">
              <select class="fx-row__art" :value="r.article_id" @change="save(r, { article_id: +$event.target.value })" title="Какой саморез">
                <option v-for="a in artsFor(r)" :key="a.id" :value="a.id">{{ a.sku }} — {{ a.name }}</option></select>
              <span class="fx-num" title="Сколько штук">
                <button type="button" @click="bump(r, 'qty', -1)" :disabled="+r.qty <= 0">−</button>
                <input type="number" min="0" step="any" :value="+r.qty" @change="save(r, { qty: +$event.target.value || 0 })">
                <button type="button" @click="bump(r, 'qty', 1)">+</button></span>
              <span class="fx-per">{{ unitOf(r) }} {{ isBar(r) && +r.step_mm > 0 ? 'в точке крепления, ' + PER[r.per] : PER[r.per] || r.per }}</span>
            </div>
            <div v-if="isBar(r)" class="fx-row__line fx-row__line--step">
              <span>шаг</span>
              <span class="fx-num"><button type="button" @click="bump(r, 'step_mm', -50)" :disabled="+r.step_mm <= 50">−</button>
                <input type="number" min="0" step="10" :value="r.step_mm" @change="save(r, { step_mm: +$event.target.value || null })">
                <button type="button" @click="bump(r, 'step_mm', 50)">+</button></span><span>мм, от края</span>
              <input class="fx-sm" type="number" min="0" :value="+r.offset_mm" @change="save(r, { offset_mm: +$event.target.value || 0 })"><span>мм, не меньше</span>
              <input class="fx-sm" type="number" min="0" :value="+r.min_qty" @change="save(r, { min_qty: +$event.target.value || 0 })"><span>шт на брус</span>
              <span class="fx-ex" v-if="+r.step_mm > 0">брус 600 → <b>{{ ex(r, 600) }}</b>, 1200 → <b>{{ ex(r, 1200) }}</b>, 2000 → <b>{{ ex(r, 2000) }}</b></span>
            </div>
            <div class="fx-row__line fx-row__line--soft">
              <select :value="r.system_id ?? ''" @change="save(r, { system_id: $event.target.value ? +$event.target.value : null })" title="Для каких систем">
                <option value="">все системы</option><option v-for="s in systems" :key="s.id" :value="s.id">только {{ s.name }}</option></select>
              <select :value="r.cond" @change="save(r, { cond: $event.target.value })" title="Когда считать">
                <option v-for="(t, k) in COND" :key="k" :value="k">{{ t || 'всегда' }}</option></select>
            </div>
          </div>
          <div class="fx-row__use">
            <span v-for="s in SAMPLES" :key="s.key" class="sample-chip" :class="{ 'is-zero': !usage[s.key]?.[r.id] }" :title="s.label">{{ fmt(usage[s.key]?.[r.id]) }}</span>
          </div>
          <button type="button" class="icon-btn icon-btn--danger" title="Удалить" @click="remove(r)">✕</button>
        </div>
        <p v-if="!rulesOf(g).length" class="muted small">Крепежа нет — «+ Саморез».</p>
      </section>
    </div>
  `,
  setup() {
    const rules = ref([]);
    const articles = ref([]);
    const systems = ref([]);
    const usage = reactive({});
    const loadingUsage = ref(false);
    const error = ref('');
    const sections = [...SECTIONS, INSTALL];

    const artById = computed(() => Object.fromEntries(articles.value.map((a) => [+a.id, a])));
    const fastRules = computed(() => rules.value.filter((r) => isFast(artById.value[+r.article_id])));
    /** Раздел правила: монтажные — в «Монтаж», остальные — по «на что», первый подходящий. */
    const sectionOf = (r) => (r.cond === 'install' ? 'install' : SECTIONS.find((g) => g.test(r)).key);
    const rulesOf = (g) => fastRules.value.filter((r) => sectionOf(r) === g.key);
    const isBar = (r) => String(r.per).startsWith('bar_');
    const fastArts = computed(() => articles.value.filter((a) => +a.active && isFast(a)));
    const artsFor = (r) => { const a = artById.value[+r.article_id]; return a && !fastArts.value.includes(a) ? [a, ...fastArts.value] : fastArts.value; };
    const unitOf = (r) => artById.value[+r.article_id]?.unit || 'шт';
    const fmt = (v) => (v ? (Number.isInteger(v) ? v : +(+v).toFixed(2)) : '—');
    const ex = (r, L) => Math.max(+r.min_qty || 0, barScrews(L, +r.step_mm, +r.offset_mm || 0)) * (+r.qty || 1);
    const ownSteps = computed(() => systems.value.filter((s) => +s.screw_step_frame || +s.screw_step_sash || +s.screw_step_mullion)
      .map((s) => ({ id: s.id, name: s.name, t: [['рама', s.screw_step_frame], ['створка', s.screw_step_sash], ['импост', s.screw_step_mullion]].filter(([, v]) => +v).map(([k, v]) => `${k} ${v}`).join(', ') })));

    /** Итого крепежа на типовом изделии: по артикулам, из того, что насчитали правила. */
    const totals = computed(() => Object.fromEntries(SAMPLES.map((s) => {
      const by = {};
      for (const r of fastRules.value) {
        const q = +usage[s.key]?.[r.id] || 0;
        if (!q) continue;
        const a = artById.value[+r.article_id];
        by[a.id] ??= { id: a.id, sku: a.sku, name: a.name, unit: a.unit || 'шт', qty: 0 };
        by[a.id].qty += q;
      }
      return [s.key, Object.values(by).sort((x, y) => y.qty - x.qty)];
    })));

    let usageTimer = 0;
    async function loadUsage() {
      loadingUsage.value = true;
      try {
        const catalog = await api.catalog();
        await Promise.all(SAMPLES.map(async (s) => {
          const c = newConstruction(catalog, TEMPLATES.find((t) => t.id === s.tpl));
          Object.assign(c.extras, s.extras);
          try { usage[s.key] = (await api.calc(c)).kit_usage || {}; } catch { usage[s.key] = {}; }
        }));
      } catch { /* пример — не критично */ } finally { loadingUsage.value = false; }
    }
    const usageSoon = () => { clearTimeout(usageTimer); usageTimer = setTimeout(loadUsage, 500); };

    async function load() {
      try {
        const [r, a, s] = await Promise.all([api.adminList('kit_rules'), api.adminList('articles'), api.adminList('systems')]);
        rules.value = r.data;
        articles.value = a.data.sort((x, y) => String(x.sku).localeCompare(String(y.sku)));
        systems.value = s.data.filter((x) => +x.active);
      } catch (e) { error.value = e.message; }
    }
    onMounted(async () => { await load(); loadUsage(); });

    const errText = (e) => (e.errors && Object.values(e.errors).join('; ')) || e.message;
    async function save(r, data) {
      error.value = '';
      try {
        Object.assign(r, (await api.adminUpdate('kit_rules', r.id, data)).data);
        usageSoon();
      } catch (e) { error.value = errText(e); load(); }
    }
    function bump(r, f, d) {
      const v = Math.max(0, (+r[f] || 0) + d);
      r[f] = v; // сразу на экране; запись — следом
      save(r, { [f]: f === 'step_mm' && !v ? null : v });
    }
    async function add(g) {
      error.value = '';
      const art = fastArts.value.find((a) => /саморез/i.test(a.name)) || fastArts.value[0];
      if (!art) { error.value = 'В номенклатуре нет саморезов — добавьте артикул (роль «Комплектующее») в «Материалах и ценах»'; return; }
      const bar = g.bar;
      try {
        await api.adminCreate('kit_rules', { name: g.name, qty: bar ? 1 : 2, article_id: art.id, per: g.def, step_mm: bar ? 300 : null, offset_mm: bar ? 50 : 0,
          min_qty: bar ? 2 : 0, cond: g.cond || 'any', system_id: null, round_up: 1, note: '', active: 1, sort: 900 });
        await load();
        usageSoon();
      } catch (e) { error.value = errText(e); }
    }
    async function remove(r) {
      if (!confirm(`Удалить «${r.name}»? Этот крепёж перестанет считаться во всех расчётах.`)) return;
      error.value = '';
      try { await api.adminDelete('kit_rules', r.id); await load(); usageSoon(); } catch (e) { error.value = errText(e); }
    }

    return { SAMPLES, PER, COND, sections, systems, usage, loadingUsage, error, totals, ownSteps, rulesOf, isBar, artsFor, unitOf, fmt, ex, save, bump, add, remove };
  },
};
