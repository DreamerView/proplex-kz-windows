// Что видит участок на планшете: по изделию (ProductDetail) и по заданию целиком (JobMaps — карты раскроя, листы стекла, сводки).
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import CutBar from '../components/CutBar.js';
import GlassSheet from '../components/GlassSheet.js';
import { cutGlass, groupSheets, ranges } from '../glassCut.js';
import { num } from './store.js';

const angle = (a) => (a === 'V' ? 'V' : `${a}°`);
const isBead = (b) => /^Штапик/.test(b.label);
const isMullion = (b) => /импост/i.test(b.label);

/** Одинаковые брусья (профиль, элемент без стороны, длина, угол) — одной строкой с количеством. */
export function groupBars(bars) {
  const out = new Map();
  for (const b of bars) {
    const side = (b.label.match(/ (верх|низ|лево|право)$/) || [])[1];
    const label = b.label.replace(/ (верх|низ|лево|право)$/, '');
    const key = [b.sku, label, b.len, b.angle].join('|');
    const row = out.get(key) || { ...b, label, n: 0, sides: [] };
    row.n++;
    if (side) row.sides.push(side);
    out.set(key, row);
  }
  return [...out.values()].map((r) => ({ ...r, label: r.sides.length ? `${r.label} (${r.sides.join(', ')})` : r.label }));
}

/** Участок по изделию: что именно сделать с этим изделием. */
export const ProductDetail = {
  name: 'ProductDetail',
  props: { view: { type: String, required: true }, p: { type: Object, required: true }, meshes: { type: Array, default: () => [] }, hint: { type: String, default: '' } },
  template: `
    <div class="sx-detail">
      <!-- Раскрой профиля / армирования: брусья изделия -->
      <template v-if="view === 'profile' || view === 'reinf'">
        <h4>{{ view === 'reinf' ? 'Армирование изделия' : 'Профиль изделия' }} <small>на 1 изделие · всего × {{ p.qty }}</small></h4>
        <table v-if="cutRows.length" class="sx-table">
          <thead><tr><th>Профиль</th><th>Элемент</th><th class="r">Длина</th><th>Угол</th><th class="r">Шт</th><th class="r">Всего</th></tr></thead>
          <tbody><tr v-for="(b, i) in cutRows" :key="i"><td class="sx-sku">{{ b.sku }}</td><td>{{ b.label }}</td><td class="r"><b>{{ b.len }}</b></td><td>{{ angle(b.angle) }}</td><td class="r">{{ b.n }}</td><td class="r"><b>{{ b.n * p.qty }}</b></td></tr></tbody>
        </table>
        <p v-else class="sx-muted">Для этого изделия здесь нечего резать.</p>
      </template>

      <!-- Сварка: стыки и брусья -->
      <template v-else-if="view === 'weld'">
        <div v-if="joints.length" class="sx-chips"><span v-for="j in joints" :key="j.code" class="sx-chip">{{ j.name }} <small>{{ j.method }}</small> <b>×{{ j.count }}</b></span></div>
        <template v-if="p.geometry.shape && p.geometry.shape.frame_sides">
          <h4>Фигурная рама — стороны и углы реза</h4>
          <table class="sx-table"><thead><tr><th>Сторона</th><th class="r">Длина</th><th class="r">Рез в начале</th><th class="r">Рез в конце</th></tr></thead>
            <tbody><tr v-for="s in p.geometry.shape.frame_sides" :key="s.n"><td><b>{{ s.n }}</b>{{ s.arc ? ' · дуга R ' + s.r : '' }}</td><td class="r"><b>{{ s.len }}</b></td><td class="r">{{ s.cut1 }}°</td><td class="r">{{ s.cut2 }}°</td></tr></tbody></table>
        </template>
        <h4>Брусья <small>на 1 изделие</small></h4>
        <table class="sx-table"><thead><tr><th>Профиль</th><th>Элемент</th><th class="r">Длина</th><th>Угол</th><th class="r">Шт</th></tr></thead>
          <tbody><tr v-for="(b, i) in weldRows" :key="i"><td class="sx-sku">{{ b.sku }}</td><td>{{ b.label }}</td><td class="r"><b>{{ b.len }}</b></td><td>{{ angle(b.angle) }}</td><td class="r">{{ b.n }}</td></tr></tbody></table>
      </template>

      <!-- Фрезеровка и дренаж: отверстия -->
      <template v-else-if="view === 'mill'">
        <table v-if="drill.length" class="sx-table">
          <thead><tr><th>Элемент</th><th>Где</th><th>Отверстие</th><th class="r">Шт</th><th>Сторона</th><th>От угла</th></tr></thead>
          <tbody><tr v-for="(d, i) in drill" :key="i"><td><b>{{ d.el }}</b></td><td>{{ d.where }}</td>
            <template v-if="d.hole"><td>{{ d.hole }}</td><td class="r"><b>{{ d.n }}</b></td><td>{{ d.side }}</td><td>{{ d.corner }}</td></template>
            <td v-else colspan="4">{{ d.what }}</td></tr></tbody>
        </table>
        <p v-else class="sx-muted">Отверстий по каталогу для изделия нет.</p>
      </template>

      <!-- Импосты -->
      <template v-else-if="view === 'mullion'">
        <table v-if="mullRows.length" class="sx-table"><thead><tr><th>Профиль</th><th>Элемент</th><th class="r">Длина</th><th>Торцы</th><th class="r">Шт</th></tr></thead>
          <tbody><tr v-for="(b, i) in mullRows" :key="i"><td class="sx-sku">{{ b.sku }}</td><td>{{ b.label }}</td><td class="r"><b>{{ b.len }}</b></td><td>{{ angle(b.angle) }}</td><td class="r">{{ b.n }}</td></tr></tbody></table>
        <p v-else class="sx-muted">В изделии нет импостов.</p>
        <div v-if="joints.length" class="sx-chips"><span v-for="j in joints.filter((x) => /импост/i.test(x.name))" :key="j.code" class="sx-chip">{{ j.name }} <b>×{{ j.count }}</b></span></div>
      </template>

      <!-- Уплотнитель -->
      <template v-else-if="view === 'seal'">
        <table v-if="p.seal && p.seal.length" class="sx-table"><thead><tr><th>Артикул</th><th>Уплотнитель</th><th class="r">На 1 изд.</th><th class="r">Всего</th></tr></thead>
          <tbody><tr v-for="(s, i) in p.seal" :key="i"><td class="sx-sku">{{ s.sku }}</td><td>{{ s.name }}</td><td class="r"><b>{{ num(s.qty, 2) }}</b> {{ s.unit }}</td><td class="r">{{ num(s.qty * p.qty, 2) }} {{ s.unit }}</td></tr></tbody></table>
        <p v-else class="sx-muted">Уплотнитель в расчёте изделия не указан.</p>
      </template>

      <!-- Фурнитура: по створкам -->
      <template v-else-if="view === 'hardware'">
        <div v-if="p.sashes.length" class="sx-sashes">
          <div v-for="s in p.sashes" :key="s.n" class="sx-sash">
            <div class="sx-sash__head"><span class="sx-sash__n">{{ s.door ? 'Д' : 'С' }}{{ s.n }}</span><span>{{ s.label }}</span><b class="sx-sash__size">{{ s.w }} × {{ s.h }}</b></div>
            <dl class="sx-dl">
              <dt>Петли</dt><dd>{{ s.hinge }}<template v-if="s.hinges"> · {{ s.hinges }} шт</template></dd>
              <dt>Ручка</dt><dd>{{ s.handle }}<template v-if="s.handle_h"> · {{ s.handle_h }} мм от низа</template></dd>
              <dt>Фурнитура</dt><dd>{{ s.hardware || '—' }}</dd>
            </dl>
            <div v-if="(s.parts_sash || []).length" class="sx-parts"><small>на створку</small><span v-for="(it, i) in s.parts_sash" :key="i" class="sx-chip">{{ it.sku }}<small v-if="+it.qty !== 1"> ×{{ +it.qty }}</small></span></div>
            <div v-if="(s.parts_frame || []).length" class="sx-parts"><small>на раму</small><span v-for="(it, i) in s.parts_frame" :key="i" class="sx-chip sx-chip--alt">{{ it.sku }}<small v-if="+it.qty !== 1"> ×{{ +it.qty }}</small></span></div>
          </div>
        </div>
        <p v-else class="sx-muted">Изделие глухое — фурнитуры нет.</p>
      </template>

      <!-- Стёкла изделия (резка стекла и остекление) -->
      <template v-else-if="view === 'glass' || view === 'glazing'">
        <table v-if="fills.length" class="sx-table"><thead><tr><th>Ячейка</th><th>{{ view === 'glass' ? 'Стекло пакета' : 'Заполнение' }}</th><th class="r">Ширина</th><th class="r">Высота</th><th class="r">Всего</th></tr></thead>
          <tbody><tr v-for="(f, i) in fills" :key="i"><td>{{ f.cell || '—' }}{{ f.part ? '.' + f.part : '' }}</td>
            <td><b>{{ f.kind === 'panel' ? f.name : f.formula }}</b><div v-if="f.shape_note" class="sx-small">фигурное, по габариту: {{ f.shape_note }}</div></td>
            <td class="r"><b>{{ f.w }}</b></td><td class="r"><b>{{ f.h }}</b></td><td class="r">× {{ p.qty }}</td></tr></tbody></table>
        <p v-else class="sx-muted">Стёкол нет.</p>
        <p v-if="view === 'glazing' && beads.length" class="sx-small"><b>Штапик:</b> {{ beads.join(', ') }} мм</p>
      </template>

      <!-- Москитные сетки -->
      <template v-else-if="view === 'mosquito'">
        <table v-if="mine.length" class="sx-table"><thead><tr><th>Ств.</th><th>Где</th><th class="r">Рамка</th><th>Нарезка (45°)</th><th>Полотно</th><th>Цвет</th></tr></thead>
          <tbody><tr v-for="(m, i) in mine" :key="i"><td>С{{ m.n }}</td><td>{{ m.place === 'in' ? 'внутри' : 'снаружи' }}</td><td class="r"><b>{{ m.w }} × {{ m.h }}</b></td>
            <td>2 × {{ m.w }} · 2 × {{ m.h }}</td><td>{{ m.mesh || '—' }}</td><td>{{ m.color || '—' }}</td></tr></tbody></table>
        <p v-else class="sx-muted">Сеток в изделии нет.</p>
      </template>

      <!-- Контроль: что проверить -->
      <template v-else-if="view === 'qc'">
        <ul class="sx-check"><li v-for="(c, i) in checklist" :key="i" :class="{ 'is-done': qc[i] }" role="checkbox" :aria-checked="!!qc[i]" tabindex="0"
          @click="qcToggle(i)" @keydown.enter.prevent="qcToggle(i)" @keydown.space.prevent="qcToggle(i)">
          <span class="sx-unit__box"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span>{{ c }}</span></li></ul>
        <p class="sx-small sx-muted">Отметки проверки остаются на этом планшете — помогают ничего не пропустить.</p>
      </template>
    </div>`,
  setup(props) {
    const own = (b) => (props.view === 'reinf' ? b.reinf : !b.reinf);
    const cutRows = computed(() => groupBars((props.p.bars || []).filter(own)));
    const weldRows = computed(() => groupBars((props.p.bars || []).filter((b) => !b.reinf && !isBead(b))));
    const mullRows = computed(() => groupBars((props.p.bars || []).filter((b) => !b.reinf && isMullion(b))));
    const joints = computed(() => (props.p.joints || []).filter((j) => !String(j.code).startsWith('bar_')));
    const drill = computed(() => props.p.geometry?.drill || []);
    const fills = computed(() => (props.p.fills || []).filter((f) => props.view !== 'glass' || f.kind !== 'panel'));
    const beads = computed(() => (props.p.bars || []).filter(isBead).map((b) => b.len));
    const mine = computed(() => props.meshes.filter((m) => m.mark === props.p.mark));
    const checklist = computed(() => {
      const base = ['Размеры по габариту и диагонали (разница не больше 2–3 мм)', 'Створки открываются и закрываются без усилия, прижим ровный',
        'Уплотнитель по всему контуру, без разрывов и волн', 'Стеклопакет на подкладках, штапик плотно', 'Маркировка и защитная плёнка на месте'];
      return props.hint ? [props.hint, ...base] : base;
    });
    const { ticks: qc, toggle: qcToggle } = useTicks(`shop.qc.${props.p.mark}`);
    return { angle, num, cutRows, weldRows, mullRows, joints, drill, fills, beads, mine, checklist, qc, qcToggle };
  },
};

/** Ключ отметок «нарезано» на этом планшете (хлысты, листы) — помогает не сбиться; на сервер не уходит. */
function useTicks(key) {
  const read = () => { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; } };
  const ticks = ref(read());
  watch(ticks, (v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* ничего */ } }, { deep: true });
  const toggle = (k) => { ticks.value = { ...ticks.value, [k]: !ticks.value[k] }; };
  return { ticks, toggle };
}

const normCode = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');

/** Задание целиком: карты раскроя профиля / армирования, листы стекла, сводки фурнитуры, уплотнителя, остекления, сеток. */
export const JobMaps = {
  name: 'JobMaps',
  components: { CutBar, GlassSheet },
  props: { d: { type: Object, required: true }, color: { type: Function, required: true } },
  template: `
    <div class="sx-maps">
      <!-- Раскрой профиля и армирования -->
      <template v-if="view === 'profile' || view === 'reinf'">
        <p v-if="!d.cutting || !d.cutting.articles.length" class="sx-muted sx-card">Раскраивать нечего.</p>
        <section v-for="a in (d.cutting ? d.cutting.articles : [])" :key="a.sku" class="sx-card sx-art">
          <header class="sx-art__head"><b>{{ a.sku }}</b><span>{{ a.name }}</span>
            <small>хлыст {{ a.whip }} · {{ a.whips }} шт · исп. {{ num(a.use_pct) }}% · пропил {{ a.kerf }}</small>
            <span class="sx-art__done sx-pill" :class="doneBars(a) >= barsOf(a).total ? 'sx-pill--ok' : 'sx-pill--go'">{{ doneBars(a) }} / {{ barsOf(a).total }} хл.</span></header>
          <ul v-if="a.oversize && a.oversize.length" class="sx-warn"><li v-for="o in a.oversize" :key="o">Длиннее хлыста: {{ o }}</li></ul>
          <!-- Подряд идущие хлысты с одинаковым раскроем — одной строкой: сколько хлыстов и для каких изделий -->
          <div v-for="b in barsOf(a).rows" :key="b.n" class="sx-barrow" :class="{ 'is-done': ticks[a.sku + '|' + b.n] }" @click="toggle(a.sku + '|' + b.n)">
            <span class="sx-barrow__n">{{ b.n }}<small v-if="b.count > 1">×{{ b.count }}</small></span>
            <div class="sx-barrow__bar">
              <cut-bar :bar="b" :whip="a.whip" :kerf="+a.kerf" :trim="+(d.cutting.options.trim || 0)" :color="color" compact/>
              <small v-if="b.marks" class="sx-barrow__marks">{{ b.count }} хл. одинаково · изделия {{ b.marks }}</small>
            </div>
            <span class="sx-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
          </div>
        </section>
        <p class="sx-small sx-muted">Нажмите на хлыст, когда нарежете, — отметка остаётся на этом планшете и помогает не сбиться.</p>
      </template>

      <!-- Листы стекла -->
      <template v-else-if="view === 'glass'">
        <p v-if="glassBusy" class="sx-card sx-muted sx-row"><span class="sx-loader"><i></i><i></i><i></i></span>Считаю раскрой листов…</p>
        <p v-else-if="!glass.length" class="sx-card sx-muted">Стёкол для резки нет.</p>
        <section v-for="g in glass" :key="g.code" class="sx-card sx-art">
          <header class="sx-art__head"><b>{{ g.label }}</b><span>{{ g.pieces.length }} шт</span>
            <small v-if="g.res">листов {{ g.res.sheets.length }} · полезно {{ num(g.res.totals.usedPct) }}%</small></header>
          <ul v-if="g.notes.length" class="sx-warn"><li v-for="n in g.notes" :key="n">{{ n }}</li></ul>
          <ul v-if="g.res && g.res.oversize.length" class="sx-warn"><li v-for="(o, i) in g.res.oversize" :key="i">Больше листа: {{ o.w }}×{{ o.h }} ({{ o.mark }})</li></ul>
          <p v-if="!g.fmts.length" class="sx-alert sx-alert--bad">Нет формата листа для этого стекла — добавьте в «Раскрой стекла → справочник форматов».</p>
          <div class="sx-sheets">
            <!-- Одинаковые листы — одной картой «×N» -->
            <figure v-for="(s, k) in g.grouped" :key="k" class="sx-sheet" :class="{ 'is-done': ticks[g.code + '|' + s.nums[0]] }" @click="toggle(g.code + '|' + s.nums[0])">
              <figcaption><b>{{ s.count > 1 ? 'Листы ' + ranges(s.nums) : 'Лист ' + s.nums[0] }}</b><span v-if="s.count > 1" class="sx-tag sx-tag--warn">×{{ s.count }}</span>
                {{ s.sheet.w }}×{{ s.sheet.h }} · {{ s.sheet.placed.length }} шт на листе</figcaption>
              <span class="sx-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
              <glass-sheet :sheet="s.sheet" :color="color"/>
            </figure>
          </div>
        </section>
      </template>

      <!-- Фурнитура: все створки задания и комплектация -->
      <template v-else-if="view === 'hardware'">
        <section class="sx-card">
          <h3>Створки задания</h3>
          <div class="sx-tablewrap"><table class="sx-table"><thead><tr><th>Изделие</th><th>Ств.</th><th>Тип</th><th class="r">Ш × В</th><th>Петли</th><th>Ручка</th><th>Фурнитура</th><th class="r">Шт</th></tr></thead>
            <tbody><template v-for="p in d.products" :key="p.mark"><tr v-for="s in p.sashes" :key="p.mark + s.n">
              <td><span class="sx-mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span></td><td><b>{{ s.door ? 'Д' : 'С' }}{{ s.n }}</b></td><td>{{ s.label }}</td>
              <td class="r"><b>{{ s.w }} × {{ s.h }}</b></td><td>{{ s.hinge }}</td><td>{{ s.handle }}{{ s.handle_h ? ', ' + s.handle_h + ' мм' : '' }}</td><td class="sx-small">{{ s.hardware }}</td><td class="r">{{ p.qty }}</td></tr></template></tbody></table></div>
        </section>
        <section v-if="d.kit.length" class="sx-card"><h3>Комплектация</h3><kit-table :kit="d.kit"/></section>
      </template>

      <!-- Уплотнитель: сколько всего -->
      <template v-else-if="view === 'seal'">
        <section class="sx-card">
          <h3>Уплотнитель на всё задание</h3>
          <div class="sx-tablewrap" v-if="sealTotal.length"><table class="sx-table"><thead><tr><th>Артикул</th><th>Уплотнитель</th><th class="r">Всего</th></tr></thead>
            <tbody><tr v-for="s in sealTotal" :key="s.sku"><td class="sx-sku">{{ s.sku }}</td><td>{{ s.name }}</td><td class="r"><b>{{ num(s.qty, 1) }}</b> {{ s.unit }}</td></tr></tbody></table></div>
          <p v-else class="sx-muted">Уплотнитель в расчётах не указан.</p>
        </section>
      </template>

      <!-- Остекление: сводный список -->
      <template v-else-if="view === 'glazing'">
        <section class="sx-card">
          <h3>Стеклопакеты и панели по размерам</h3>
          <div class="sx-tablewrap"><table class="sx-table"><thead><tr><th>№</th><th>Формула</th><th class="r">Ширина</th><th class="r">Высота</th><th class="r">Шт</th><th>Изделия</th></tr></thead>
            <tbody><tr v-for="(g, i) in d.glass" :key="i"><td>{{ i + 1 }}</td><td><b>{{ g.kind === 'panel' ? g.name : g.formula }}</b></td><td class="r"><b>{{ g.w }}</b></td><td class="r"><b>{{ g.h }}</b></td><td class="r">{{ g.qty }}</td><td class="sx-small">{{ g.marks.join('; ') }}</td></tr></tbody></table></div>
        </section>
      </template>

      <!-- Москитные сетки -->
      <template v-else-if="view === 'mosquito'">
        <section class="sx-card">
          <h3>Сетки задания</h3>
          <div class="sx-tablewrap" v-if="d.meshes.length"><table class="sx-table"><thead><tr><th>Изделие</th><th>Ств.</th><th class="r">Рамка</th><th>Полотно</th><th>Цвет</th><th class="r">Шт</th></tr></thead>
            <tbody><tr v-for="(m, i) in d.meshes" :key="i"><td><span class="sx-mark" :style="{ background: color(m.mark) }">{{ m.mark }}</span></td><td>С{{ m.n }}</td><td class="r"><b>{{ m.w }} × {{ m.h }}</b></td><td>{{ m.mesh || '—' }}</td><td>{{ m.color || '—' }}</td><td class="r">{{ m.qty }}</td></tr></tbody></table></div>
          <p v-else class="sx-muted">В задании нет сеток.</p>
        </section>
        <section v-if="d.kit.length" class="sx-card"><h3>Комплектующие</h3><kit-table :kit="d.kit"/></section>
      </template>
    </div>`,
  setup(props) {
    const view = computed(() => props.d.station.view);
    const { ticks, toggle } = useTicks(`shop.ticks.${props.d.job.id}.${props.d.station.code}`);
    // Строки карты: одинаковый раскрой подряд — одна строка (сотня одинаковых окон — не сотня строк)
    const merged = computed(() => {
      const out = {};
      for (const a of props.d.cutting?.articles || []) {
        const rows = [];
        const sig = (b) => b.pieces.map((p) => `${p.len}/${p.angle}/${p.label}`).join(',') + `|${b.free}|${b.remnant ? 1 : 0}`;
        for (const b of a.bars) {
          const last = rows[rows.length - 1];
          if (last && last.sig === sig(b)) { last.list.push(b); continue; }
          rows.push({ sig: sig(b), list: [b] });
        }
        out[a.sku] = {
          total: a.bars.reduce((t, b) => t + (b.count || 1), 0),
          rows: rows.map(({ list }) => {
            if (list.length === 1) return { ...list[0], count: list[0].count || 1, marks: '' };
            const first = String(list[0].n).split('–')[0];
            const last = String(list[list.length - 1].n).split('–').pop();
            const byBase = new Map();
            for (const b of list) for (const p of b.pieces) {
              const [base, inst] = String(p.mark).split('#');
              if (!byBase.has(base)) byBase.set(base, new Set());
              if (inst) byBase.get(base).add(+inst);
            }
            const marks = [...byBase].map(([base, set]) => base + (set.size ? ' № ' + ranges([...set].sort((x, y) => x - y)) : '')).join('; ');
            return { ...list[0], n: `${first}–${last}`, count: list.reduce((t, b) => t + (b.count || 1), 0), marks };
          }),
        };
      }
      return out;
    });
    const barsOf = (a) => merged.value[a.sku] || { total: 0, rows: [] };
    const doneBars = (a) => barsOf(a).rows.filter((b) => ticks.value[a.sku + '|' + b.n]).reduce((t, b) => t + b.count, 0);
    const sealTotal = computed(() => {
      const m = new Map();
      for (const p of props.d.products) for (const s of p.seal || []) {
        const r = m.get(s.sku) || { ...s, qty: 0 };
        r.qty += s.qty * p.qty;
        m.set(s.sku, r);
      }
      return [...m.values()];
    });

    // Листы стекла: форматы — шаблоны для этого стекла, иначе общие; раскрой считается на планшете
    const glass = ref([]);
    const glassBusy = ref(false);
    // Карту закрыли — счёт остальных групп бросить: иначе он грузит слабый планшет впустую
    let dead = false;
    async function cutAll() {
      const gc = props.d.glass_cut;
      if (!gc) return;
      glassBusy.value = true;
      const fmts = (gc.formats || []).map((f) => ({ key: 't' + f.id, name: f.name, w: +f.w, h: +f.h, toks: String(f.glass || '').split(/[,;]+/).map(normCode).filter(Boolean) }));
      const out = [];
      for (const g of gc.groups || []) {
        await new Promise((r) => setTimeout(r, 0)); // экран не замирает
        if (dead) return;
        const pieces = [];
        for (const p of g.pieces) for (const m of p.marks) pieces.push({ w: p.w, h: p.h, mark: m, label: p.label, shape: p.shape, temper: p.temper });
        const fit = fmts.filter((f) => f.toks.some((x) => x === g.code || (!g.triplex && /^\d+(\.\d+)?$/.test(x) && +x === +g.mm)));
        const use = fit.length ? fit : fmts.filter((f) => !f.toks.length);
        const notes = [];
        if (g.tempered || pieces.some((x) => x.temper)) notes.push('Закалка: стекло режется до закалки — после закалки не режется.');
        if (pieces.some((x) => x.shape)) notes.push('Фигурные: на карте прямоугольник по габариту — дальше по шаблону.');
        if (g.pattern) notes.push('Узорчатое: узор у всех стёкол в одну сторону — без поворота.');
        let res = null;
        try {
          res = use.length && pieces.length ? cutGlass(pieces, use, { trim: gc.options.trim, gap: gc.options.gap, remnantMin: gc.options.remnant_min, rotate: !g.pattern, effort: 1 }) : null;
        } catch (e) { notes.push('Не удалось посчитать раскрой: ' + e.message); }
        out.push({ ...g, pieces, fmts: use, notes, res, grouped: res ? groupSheets(res.sheets) : [] });
      }
      glass.value = out;
      glassBusy.value = false;
    }
    onMounted(() => { if (view.value === 'glass') cutAll(); });
    onUnmounted(() => { dead = true; });
    return { view, ticks, toggle, barsOf, doneBars, sealTotal, glass, glassBusy, num, ranges };
  },
};

/** Комплектация (фурнитура, уплотнитель, сетки) — таблица. */
export const KitTable = {
  name: 'KitTable',
  props: { kit: { type: Array, required: true } },
  template: `
    <div class="sx-tablewrap"><table class="sx-table"><thead><tr><th>Артикул</th><th>Наименование</th><th class="r">Кол-во</th></tr></thead>
      <tbody><tr v-for="(k, i) in kit" :key="i"><td class="sx-sku">{{ k.sku }}</td><td>{{ k.name }}</td><td class="r"><b>{{ num(k.qty, k.unit === 'шт' || k.unit === 'компл' ? 0 : 2) }}</b> {{ k.unit }}</td></tr></tbody></table></div>`,
  setup: () => ({ num }),
};
JobMaps.components.KitTable = KitTable;

/** Есть ли у участка вкладка «по заданию целиком». */
export const MAPS_TAB = { profile: 'Карты раскроя', reinf: 'Карты раскроя', glass: 'Листы стекла', hardware: 'Все створки', seal: 'Всего на задание', glazing: 'Сводный список', mosquito: 'Все сетки' };
