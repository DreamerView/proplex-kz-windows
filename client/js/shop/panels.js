// Что видит участок на планшете: по изделию (ProductDetail) и по заданию целиком (JobMaps — карты раскроя и листы стекла
// в просмотре CutViewer, сводки фурнитуры, уплотнителя, остекления, сеток; у сеток — карты профиля рамок и полотна).
import { computed, ref } from 'vue';
import CutViewer from './CutViewer.js';
import { useTicks } from './ticks.js';
import { num } from './store.js';
import { Icon } from './ui.js';
import { meshCut } from '../components/ClothRow.js';
import { DRILL_DOC } from '../drillDoc.js';

const angle = (a) => (a === 'V' ? 'V' : `${a}°`);
const isBead = (b) => /^Штапик/.test(b.label);
const isMullion = (b) => /импост/i.test(b.label);
// Брус москитной рамки: флаг с сервера (по роли артикула), у старых данных — по подписи
const isMosq = (b) => b.mosq ?? /^Москитная рамка/.test(b.label);
// Нарезка профиля рамки сетки: отрезки (с вычетом на уголки) и угол реза; без профиля рамки — null
const mqCut = meshCut;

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
  props: { view: { type: String, required: true }, p: { type: Object, required: true }, meshes: { type: Array, default: () => [] }, hint: { type: String, default: '' }, beadApart: Boolean, mosqApart: Boolean },
  template: `
    <div class="sx-detail">
      <!-- Раскрой профиля / армирования / штапика: брусья изделия -->
      <template v-if="view === 'profile' || view === 'reinf' || view === 'bead'">
        <h4>{{ view === 'reinf' ? 'Армирование изделия' : view === 'bead' ? 'Штапик изделия' : 'Профиль изделия' }} <small>на 1 изделие · всего × {{ p.qty }}</small></h4>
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
        <!-- Каталог — всегда, даже если отверстия в изделии не включены -->
        <a class="sx-chip sx-doc" :href="DRILL_DOC" target="_blank" rel="noopener">📄 Каталог: отверстия и подкладки</a>
        <table v-if="drill.length" class="sx-table">
          <thead><tr><th>Элемент</th><th>Где</th><th>Отверстие</th><th class="r">Шт</th><th>Сторона</th><th>От угла</th></tr></thead>
          <tbody><tr v-for="(d, i) in drill" :key="i"><td><b>{{ d.el }}</b></td><td>{{ d.where }}</td>
            <template v-if="d.hole"><td>{{ d.hole }}</td><td class="r"><b>{{ d.n }}</b></td><td>{{ d.side }}</td><td>{{ d.corner }}</td></template>
            <td v-else colspan="4">{{ d.what }}</td></tr></tbody>
        </table>
        <p v-else class="sx-muted">Отверстия в изделии не включены — смотрите схемы в каталоге.</p>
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

      <!-- Москитные сетки: рамка, нарезка профиля (с вычетом на уголки и углом реза), кусок полотна -->
      <template v-else-if="view === 'mosquito'">
        <div v-if="mine.length" class="sx-tablewrap"><table class="sx-table sx-mqt"><thead><tr><th>Ств.</th><th>Где</th><th class="r">Рамка</th><th>Нарезка профиля</th><th>Полотно</th><th>Цвет</th></tr></thead>
          <tbody><tr v-for="(m, i) in mine" :key="i"><td>С{{ m.n }}</td><td>{{ m.place === 'in' ? 'внутри' : 'снаружи' }}</td><td class="r"><b>{{ m.w }} × {{ m.h }}</b></td>
            <td><template v-if="mqCut(m)"><b>2 × {{ mqCut(m).w }} · 2 × {{ mqCut(m).h }}<template v-if="m.cross"> + {{ m.cross_len }}</template></b> <small>{{ mqCut(m).a }}°{{ m.cross ? ' · поперечина' : '' }}{{ m.sku ? ' · ' + m.sku : '' }}</small></template><span v-else class="sx-muted">нет профиля рамки</span></td>
            <td>{{ m.mesh || '—' }}<template v-if="m.cloth_w"><br><b>{{ m.cloth_w }} × {{ m.cloth_h }}</b> <small>кусок</small></template></td><td>{{ m.color || '—' }}</td></tr></tbody></table></div>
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
    // Штапик — свой участок, если он заведён (beadApart): у пилы профиля его тогда нет; москитный профиль — так же (mosqApart)
    const bead = (b) => b.bead ?? isBead(b);
    const own = (b) => (props.view === 'reinf' ? b.reinf : props.view === 'bead' ? !b.reinf && bead(b)
      : !b.reinf && !(props.beadApart && bead(b)) && !(props.mosqApart && isMosq(b)));
    const cutRows = computed(() => groupBars((props.p.bars || []).filter(own)));
    // Сварка: рамки сеток не свариваются (собираются на уголках) — их здесь нет
    const weldRows = computed(() => groupBars((props.p.bars || []).filter((b) => !b.reinf && !isBead(b) && !isMosq(b))));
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
    return { angle, num, cutRows, weldRows, mullRows, joints, drill, DRILL_DOC, fills, beads, mine, mqCut, checklist, qc, qcToggle };
  },
};

/** Задание целиком: карты раскроя профиля / армирования, листы стекла, сводки фурнитуры, уплотнителя, остекления, сеток. */
export const JobMaps = {
  name: 'JobMaps',
  components: { CutViewer, SxIcon: Icon },
  props: { d: { type: Object, required: true }, color: { type: Function, required: true } },
  template: `
    <div class="sx-maps sx-cutmaps" :class="cut || mqCutting ? 'sx-cutmaps--viewer' : 'sx-cutmaps--scroll'">
      <!-- Раскрой профиля, армирования и листы стекла — просмотр карт во всю панель (листать, на весь экран) -->
      <cut-viewer v-if="cut" :d="d" :color="color"/>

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

      <!-- Москитные сетки: есть что резать — переключатель «Раскрой» (профиль рамок по цветам и полотно из рулона — в просмотре карт)
           и «Сетки и комплект» (список сеток и комплектующие); резать нечего — только список -->
      <template v-else-if="view === 'mosquito'">
        <div v-if="mqCutting" class="sx-mqsw" role="tablist" aria-label="Раскрой или список сеток">
          <button type="button" role="tab" class="sx-chipbtn" :class="{ 'is-on': mq === 'cut' }" :aria-selected="mq === 'cut'" aria-label="Раскрой: профиль рамок и полотно" title="Раскрой: профиль рамок и полотно" @click="mq = 'cut'"><sx-icon name="layers"/><span>Раскрой</span></button>
          <button type="button" role="tab" class="sx-chipbtn" :class="{ 'is-on': mq === 'list' }" :aria-selected="mq === 'list'" aria-label="Сетки задания и комплектующие" title="Сетки задания и комплектующие" @click="mq = 'list'"><sx-icon name="st-mosquito"/><span>Сетки и комплект</span></button>
        </div>
        <!-- Просмотр не пересоздаётся при переключении: страница и отметки остаются -->
        <cut-viewer v-if="mqCutting" v-show="mq === 'cut'" :d="d" :color="color"/>
        <div v-if="mqCutting" v-show="mq === 'list'" class="sx-mqlist"><mosq-list :d="d" :color="color"/></div>
        <mosq-list v-else :d="d" :color="color"/>
      </template>
    </div>`,
  setup(props) {
    const view = computed(() => props.d.station.view);
    // Профиль, армирование и стекло — карты раскроя (свой просмотр); остальное — сводные таблицы, листаются внутри панели
    const cut = computed(() => ['profile', 'reinf', 'bead', 'glass'].includes(view.value));
    // Сетки: профиль рамок (только москитный — его отдаёт сервер этому участку) и полотно из рулона — в том же просмотре карт
    const mqCutting = computed(() => view.value === 'mosquito'
      && ((props.d.cutting?.articles || []).length > 0 || (props.d.mesh_cloth || []).some((m) => (m.rows || []).length || (m.oversize || []).length)));
    const mq = ref('cut');
    const sealTotal = computed(() => {
      const m = new Map();
      for (const p of props.d.products) for (const s of p.seal || []) {
        const r = m.get(s.sku) || { ...s, qty: 0 };
        r.qty += s.qty * p.qty;
        m.set(s.sku, r);
      }
      return [...m.values()];
    });
    return { view, cut, mqCutting, mq, sealTotal, num };
  },
};

/** Сетки задания (по изделиям: рамка, нарезка профиля, кусок полотна) и комплектующие — список участка «Москитные сетки». */
export const MosqList = {
  name: 'MosqList',
  props: { d: { type: Object, required: true }, color: { type: Function, required: true } },
  template: `
    <section class="sx-card">
      <h3>Сетки задания</h3>
      <div class="sx-tablewrap" v-if="d.meshes.length"><table class="sx-table sx-mqt"><thead><tr><th>Изделие</th><th>Ств.</th><th class="r">Рамка</th><th>Нарезка профиля</th><th>Полотно</th><th>Цвет</th><th class="r">Шт</th></tr></thead>
        <tbody><tr v-for="(m, i) in d.meshes" :key="i"><td><span class="sx-mark" :style="{ background: color(m.mark) }">{{ m.mark }}</span></td><td>С{{ m.n }}</td><td class="r"><b>{{ m.w }} × {{ m.h }}</b></td>
          <td><template v-if="mqCut(m)"><b>2 × {{ mqCut(m).w }} · 2 × {{ mqCut(m).h }}<template v-if="m.cross"> + {{ m.cross_len }}</template></b> <small>{{ mqCut(m).a }}°{{ m.cross ? ' · поперечина' : '' }}{{ m.sku ? ' · ' + m.sku : '' }}</small></template><span v-else class="sx-muted">нет профиля рамки</span></td>
          <td>{{ m.mesh || '—' }}<template v-if="m.cloth_w"><br><b>{{ m.cloth_w }} × {{ m.cloth_h }}</b> <small>кусок</small></template></td>
          <td>{{ m.color || '—' }}</td><td class="r">{{ m.qty }}</td></tr></tbody></table></div>
      <p v-else class="sx-muted">В задании нет сеток.</p>
    </section>
    <section v-if="d.kit.length" class="sx-card"><h3>Комплектующие</h3><kit-table :kit="d.kit"/></section>`,
  setup: () => ({ mqCut }),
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
JobMaps.components.MosqList = MosqList;
MosqList.components = { KitTable };

/** Есть ли у участка вкладка «по заданию целиком». */
export const MAPS_TAB = { profile: 'Карты раскроя', reinf: 'Карты раскроя', bead: 'Карты раскроя', glass: 'Листы стекла', hardware: 'Все створки', seal: 'Всего на задание', glazing: 'Сводный список', mosquito: 'Раскрой и сетки' };
