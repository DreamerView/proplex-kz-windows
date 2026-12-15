import { ref, reactive, computed, watch, nextTick, provide, inject, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num, date, today, shortNo } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import CutBar from '../components/CutBar.js';
import ClothRow, { groupRows, pieceMarks, pieceLabel, clothMark, meshCut } from '../components/ClothRow.js';
import JobSteps from '../components/JobSteps.js';
import JobLabels from '../components/JobLabels.js';
import Ico, { closeDd, dismissDd } from '../components/Ico.js';
import { markColors } from '../markColors.js';
import { DESC } from './OrderView.js';
import { DRILL_DOC, drillDocPage } from '../drillDoc.js';

/**
 * Задание в цех — шагами, по порядку работы технолога: 1 Состав → 2 Раскрой профиля → 3 Стекло → 4 Материалы →
 * 5 Документы (весь пакет — одним окном печати) → 6 Цех (доска выполнения). «← Назад» / «Далее →», у шага — статус.
 * Раскрой профиля и стекла — те же страницы «Раскрой», встроенные в шаг (считаются при первом заходе и остаются).
 * Шаг и документ — в адресе: /jobs/5?step=docs&doc=weld; старые ссылки ?tab=… ведут на нужный шаг.
 */
const STEPS = [
  { k: 'compose', t: 'Состав', hint: 'изделия, эскизы и предупреждения — проверьте перед запуском' },
  { k: 'cut', t: 'Раскрой профиля', hint: 'карта по настройкам цеха — такая же, как на планшетах; остатки — на склад, когда раскрой пошёл в работу' },
  { k: 'glass', t: 'Стекло', hint: 'стёкла стеклопакетов — по листам' },
  { k: 'kit', t: 'Материалы', hint: 'комплектация задания; недостающее — заказать поставщикам, затем списать со склада' },
  { k: 'docs', t: 'Документы', hint: 'отметьте, что печатать, — весь пакет одним окном печати' },
  { k: 'shop', t: 'Цех', hint: 'отметки этапов по изделиям; всё готово — заказы в «Готов к монтажу»' },
];
const STEP_KEYS = STEPS.map((s) => s.k);
// Шаги, которые отмечают вручную (сервер: steps.compose|cut|glass|docs); «Материалы» — по списанию, «Цех» — по доске
const MARKABLE = ['compose', 'cut', 'glass', 'docs'];
// Документы для цеха (порядок — как в пакете печати). step — документ живёт в своём шаге (карты раскроя)
const DOCS = {
  naryad: { t: 'Наряд' },
  cutmap: { t: 'Карта раскроя профиля', s: 'Раскрой профиля', step: 'cut' },
  glassmap: { t: 'Карта раскроя стекла', s: 'Раскрой стекла', step: 'glass' },
  weld: { t: 'Сварка и сборка', s: 'Сварка' },
  hw: { t: 'Фурнитура' },
  glass: { t: 'Остекление' },
  mesh: { t: 'Москитные сетки', s: 'Сетки' },
  mqcut: { t: 'Москитные сетки: раскрой и комплектация', s: 'Раскрой москиток' },
  kit: { t: 'Комплектация' },
  // Этикетки печатаются своим окном на принтер этикеток — не в пакете A4
  labels: { t: 'Этикетки', own: true },
};
const DOC_KEYS = Object.keys(DOCS);
// Документ в адресе (&doc=) — только те, что показываются в шаге «Документы»
const DOC_URL = ['naryad', 'weld', 'hw', 'glass', 'mesh', 'mqcut', 'kit', 'labels'];
// Старые ссылки ?tab=… → шаг (и документ)
const OLD_TAB = { board: ['shop'], summary: ['compose'], cutting: ['cut'], kit: ['kit'], weld: ['docs', 'weld'], hardware: ['docs', 'hw'],
  glazing: ['docs', 'glass'], mosquito: ['docs', 'mesh'], labels: ['docs', 'labels'] };
const BOARD_HINT = 'Отметьте этап у изделия щелчком. Заголовок этапа — отметить у всех изделий, кнопка ✓✓ в строке — все этапы изделия.';
// Условные обозначения эскиза отверстий: на экране — по кнопке «обозначения», в печати — всегда
const DRILL_LEGEND = 'на эскизе: ▭ №1 в фальце, ▬ наружу, ▮ в наплаве / через импост, ○ Ø6; пунктир — с другой стороны; число — мм от угла; подкладки ■ несущие, ▨ дистанционные';
// Свёрнутые на экране разделы документов (в печати раскрыты всегда) — запоминаются в браузере
const FOLD_KEY = 'jv.folds';
// Документы, убранные из пакета печати, — запоминаются в браузере
const PACK_KEY = 'jv.pack.off';
// Фурнитура: подсказки у заголовков столбцов (в печати — сноской под таблицей)
const HW_NOTE = {
  handle: 'Окно — середина створки, дверь — ≈1000 мм от низа створки',
  kit: 'Доп. прижимы и комплектация — в документе «Комплектация»',
};
const readLs = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch (e) { return def; } };
const JV = Symbol('jobView');

/**
 * Один документ задания (Наряд, Сварка, Фурнитура, Остекление, Сетки, Комплектация, Этикетки) — лист с шапкой для печати.
 * Данные и помощники — от страницы задания (provide/inject). pack — печатается пакетом: у «Сеток» без карт,
 * которые уже есть в карте раскроя профиля (разделы «Москитная система» и «Полотно сеток»).
 */
const JobDoc = {
  name: 'JobDoc',
  components: { WindowDrawing, CutBar, ClothRow, JobLabels },
  props: { k: { type: String, required: true }, pack: { type: Boolean, default: false } },
  setup() { return inject(JV); },
  template: `
    <article class="sheet jv-sheet jv-doc" :class="'jv-doc--' + k">
      <!-- Шапка документа — только в печати: на экране номер, срок и заказы уже в шапке страницы -->
      <header class="sheet__head">
        <div><b>{{ sheets.company.company_name }}</b><br><small>{{ sheets.company.company_phone }}</small></div>
        <div class="sheet__title">{{ DOCS[k].t }}<br><small>Задание {{ job.number }} · {{ date(sheets.date) }}<template v-if="job.due_date"> · срок {{ date(job.due_date) }}</template></small></div>
        <div class="r small">Заказы: {{ job.orders.map((o) => o.number).join(', ') }}</div>
      </header>
      <ul v-if="sheets.errors.length" class="warnings"><li v-for="e in sheets.errors" :key="e">⚠ {{ e }}</li></ul>

      <!-- Наряд: все изделия с эскизами (на экране эскиз мельче — щелчок увеличивает, свойства — строкой) -->
      <template v-if="k === 'naryad'">
        <div v-for="p in sheets.products" :key="p.mark" class="sheet-item" :class="{ 'is-zoom': zoom === p.mark }">
          <div class="sheet-item__drawing" :title="zoom === p.mark ? 'Щёлкните — уменьшить' : 'Щёлкните — крупнее'" @click="zoomTo(p.mark)"><window-drawing :geometry="p.geometry"/></div>
          <div>
            <h3><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }} <small class="muted">× {{ p.qty }} шт</small></h3>
            <dl class="specs jv-specs"><template v-for="(label, dk) in DESC" :key="dk"><div v-if="p.description[dk]"><dt>{{ label }}</dt><dd>{{ p.description[dk] }}</dd></div></template></dl>
            <p class="small muted" v-if="p.client">Клиент: {{ p.client }} · заказ {{ p.order_number }}</p>
            <ul v-if="p.warnings.length" class="warnings"><li v-for="w in p.warnings" :key="w">⚠ {{ w }}</li></ul>
          </div>
        </div>
      </template>

      <!-- Сварка и сборка: брусья по каждому изделию (без штапика и москитного профиля — они режутся отдельно) -->
      <template v-if="k === 'weld'">
        <div v-for="p in sheets.products" :key="p.mark" class="sheet-item sheet-item--weld" :class="{ 'is-zoom': zoom === p.mark }">
          <div class="sheet-item__drawing" :title="zoom === p.mark ? 'Щёлкните — уменьшить' : 'Щёлкните — крупнее'" @click="zoomTo(p.mark)"><window-drawing :geometry="p.geometry"/></div>
          <div>
            <h3><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }} · {{ p.geometry.width }}×{{ p.geometry.height }} <small class="muted">× {{ p.qty }} шт</small></h3>
            <p class="small">Стыки: <template v-for="j in p.joints.filter((x) => !x.code.startsWith('bar_'))" :key="j.code">{{ j.name }} ({{ j.method }}) ×{{ j.count }}; </template></p>
            <template v-if="p.geometry.shape && p.geometry.shape.frame_sides">
              <p class="small"><b>Фигурная рама ({{ shapeName(p.geometry.shape.type) }})</b> — стороны по наружному контуру, от левого нижнего угла по часовой. Угол реза на каждом торце — половина угла в вершине.</p>
              <table class="table table--dense sheet-table shape-sides">
                <thead><tr><th>Сторона</th><th class="r">Длина (наруж.)</th><th class="r">Угол в начале</th><th class="r">Рез в начале</th><th class="r">Угол в конце</th><th class="r">Рез в конце</th></tr></thead>
                <tbody><tr v-for="s in p.geometry.shape.frame_sides" :key="s.n">
                  <td><b>{{ s.n }}</b>{{ s.arc ? ' · дуга R ' + s.r : '' }}</td><td class="r"><b>{{ s.len }}</b></td>
                  <td class="r">{{ s.corner1 }}°</td><td class="r"><b>{{ s.cut1 }}°</b></td><td class="r">{{ s.corner2 }}°</td><td class="r"><b>{{ s.cut2 }}°</b></td>
                </tr></tbody>
              </table>
            </template>
            <table class="table table--dense sheet-table">
              <thead><tr><th>Профиль</th><th>Элемент</th><th class="r">Длина</th><th>Угол</th><th class="r">На 1 изд.</th><th class="r">Всего</th></tr></thead>
              <tbody><tr v-for="(b, i) in groupBars(p.bars)" :key="i">
                <td class="small">{{ b.sku }}</td><td>{{ b.label }}</td><td class="r"><b>{{ b.len }}</b></td><td>{{ b.angle === 'V' ? 'V' : b.angle + '°' }}</td>
                <td class="r">{{ b.n }}</td><td class="r"><b>{{ b.n * p.qty }}</b></td>
              </tr></tbody>
            </table>
            <!-- Отверстия (водоотвод, термокомпенсация, давление) и подкладки под стеклопакет — по каталогу системы.
                 Каталог — у каждого изделия; таблица — если в изделии включены «Отверстия»; без них заголовок и пометка не печатаются -->
            <h4 class="drill-title jv-fold" :class="{ 'is-open': folds.legend, 'no-print': !(p.geometry.drill || []).length }">Отверстия и подкладки
              <a class="drill-doc no-print" :href="DRILL_DOC" target="_blank" rel="noopener" title="Выписка из каталога PROPLEX 2024: схемы отверстий и подкладок">📄 Каталог: отверстия и подкладки</a>
              <template v-if="(p.geometry.drill || []).length">
                <button type="button" class="jv-legend-btn no-print" :aria-expanded="!!folds.legend" :title="folds.legend ? 'Скрыть условные обозначения' : 'Условные обозначения — ' + DRILL_LEGEND" @click="toggleFold('legend')">обозначения</button>
                <small class="muted jv-fold__body">— {{ DRILL_LEGEND }}</small>
              </template></h4>
            <table v-if="(p.geometry.drill || []).length" class="table table--dense sheet-table drill-table">
              <thead><tr><th>Элемент</th><th>Где</th><th>Отверстие</th><th class="r">Шт</th><th>Сторона</th><th>От угла</th><th>На профиле (от края)</th><th class="no-print">Стр.</th></tr></thead>
              <tbody><tr v-for="(d, i) in p.geometry.drill" :key="i" :class="{ 'drill-row--pk': d.page === 54 }">
                <td><b>{{ d.el }}</b></td><td>{{ d.where }}</td>
                <template v-if="d.hole">
                  <td>{{ d.hole }}</td><td class="r"><b>{{ d.n }}</b></td><td class="small">{{ d.side }}</td><td class="small">{{ d.corner }}</td><td class="small">{{ d.edge }}</td>
                  <td class="no-print"><a :href="drillDocPage(d.page)" target="_blank" rel="noopener" :title="'Каталог, стр. ' + d.page">{{ d.page }}</a><template v-if="d.page2"> · <a :href="drillDocPage(d.page2)" target="_blank" rel="noopener" :title="'Каталог, стр. ' + d.page2">{{ d.page2 }}</a></template></td>
                </template>
                <td v-else colspan="6" class="small">{{ d.what }}</td>
              </tr></tbody>
            </table>
            <p v-else class="small muted no-print jv-nodrill">Отверстия в изделии не включены (кнопка «Отверстия» в конструкторе) — схемы смотрите в каталоге.</p>
          </div>
        </div>
      </template>

      <!-- Фурнитура: по створкам -->
      <template v-if="k === 'hw'">
        <table class="table table--dense sheet-table">
          <thead><tr><th>Изделие</th><th>Створка</th><th>Тип</th><th class="r">Ш × В</th><th>Петли</th><th>Ручка</th><th class="r jv-tip" :title="HW_NOTE.handle">Высота ручки</th><th class="jv-tip" :title="HW_NOTE.kit">Фурнитура</th><th class="r">Шт</th></tr></thead>
          <tbody>
            <template v-for="p in sheets.products" :key="p.mark">
              <tr v-for="s in p.sashes" :key="p.mark + s.n">
                <td><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }}</td>
                <td><b>{{ s.door ? 'Д' : 'С' }}{{ s.n }}</b></td><td>{{ s.label }}</td>
                <td class="r"><b>{{ s.w }} × {{ s.h }}</b></td><td>{{ s.hinge }}<template v-if="s.hinges"> · {{ s.hinges }} шт</template></td>
                <td>{{ s.handle }}</td><td class="r">{{ s.handle_h ? s.handle_h + ' мм от низа' : '—' }}</td>
                <td class="small">{{ s.hardware }}</td><td class="r">{{ p.qty }}</td>
              </tr>
              <tr v-for="s in p.sashes.filter((x) => (x.parts_sash || []).length || (x.parts_frame || []).length)" :key="p.mark + s.n + 'parts'" class="hw-parts-row">
                <td colspan="9">
                  <div class="hw-parts">
                    <div><b class="kit-mount--sash hw-parts__tag">на створку {{ s.door ? 'Д' : 'С' }}{{ s.n }}</b>
                      <span v-for="(it, i) in s.parts_sash" :key="i" class="hw-part">{{ it.sku }}<small v-if="+it.qty !== 1"> ×{{ +it.qty }}</small></span></div>
                    <div v-if="s.parts_frame.length"><b class="kit-mount--frame hw-parts__tag">на раму</b>
                      <span v-for="(it, i) in s.parts_frame" :key="i" class="hw-part">{{ it.sku }}<small v-if="+it.qty !== 1"> ×{{ +it.qty }}</small></span></div>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
        <!-- Сноска — в печати; на экране та же подсказка у заголовков «Высота ручки» и «Фурнитура» -->
        <p class="small muted jv-print-only">Высота ручки: {{ HW_NOTE.handle.toLowerCase() }}. {{ HW_NOTE.kit }}.</p>
      </template>

      <!-- Остекление: стеклопакеты и панели по размерам + штапик по изделиям (раскрой стекла по листам — шаг «Стекло») -->
      <template v-if="k === 'glass'">
        <h4>Сводный список заполнений</h4>
        <table class="table table--dense sheet-table">
          <thead><tr><th>№</th><th>Формула</th><th class="r">Ширина</th><th class="r">Высота</th><th class="r">Кол-во</th><th>Изделие / ячейка</th></tr></thead>
          <tbody><tr v-for="(g, i) in sheets.glass" :key="i">
            <td>{{ i + 1 }}</td><td><b>{{ g.kind === 'panel' ? g.name : g.formula }}</b><div v-if="g.shape_note" class="small shape-note">▱ фигурный, по габариту: {{ g.shape_note }}</div></td><td class="r"><b>{{ g.w }}</b></td><td class="r"><b>{{ g.h }}</b></td>
            <td class="r">{{ g.qty }}</td><td class="small">{{ g.marks.join('; ') }}</td>
          </tr></tbody>
        </table>
        <!-- Штапик: на экране свёрнут (щелчок по заголовку раскрывает), в печати — всегда -->
        <section class="jv-fold" :class="{ 'is-open': folds.bead }">
          <h4><button type="button" class="jv-fold__btn" :aria-expanded="!!folds.bead" :title="folds.bead ? 'Свернуть' : 'Показать длины штапика по изделиям'" @click="toggleFold('bead')">Штапик по изделиям</button> <small
              v-if="!folds.bead" class="muted no-print">— {{ sheets.products.length }} изд.</small></h4>
          <table class="table table--dense sheet-table jv-fold__body">
            <thead><tr><th>Изделие</th><th>Штапик: длины, мм</th><th class="r">Шт</th></tr></thead>
            <tbody><tr v-for="p in sheets.products" :key="p.mark">
              <td><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }}</td>
              <td class="small">{{ p.bars.filter((b) => b.label.startsWith('Штапик')).map((b) => b.len).join(', ') }}</td>
              <td class="r">{{ p.qty }}</td>
            </tr></tbody>
          </table>
        </section>
      </template>

      <!-- Москитные сетки: рамки по размерам, нарезка профиля, кусок полотна; карты раскроя рамок и полотна; комплектующие -->
      <template v-if="k === 'mesh'">
        <p v-if="!(sheets.meshes || []).length" class="muted">В задании нет москитных сеток.</p>
        <template v-else>
          <table class="table table--dense sheet-table">
            <thead><tr><th>Изделие</th><th>Ств.</th><th>Где</th><th class="r">Рамка, мм</th><th>Нарезка профиля</th><th>Полотно, кусок</th><th>Система</th><th>Полотно</th><th>Цвет</th><th class="r">Шт</th><th class="no-print">Готово</th></tr></thead>
            <tbody><tr v-for="(m, i) in sheets.meshes" :key="i">
              <td><span class="mark" :style="{ background: color(m.mark) }">{{ m.mark }}</span> <span class="small">{{ m.product }}</span></td>
              <td>С{{ m.n }}</td>
              <td><span class="mesh-place" :class="'mesh-place--' + m.place">{{ m.place === 'in' ? 'внутри' : 'снаружи' }}</span></td>
              <td class="r"><b>{{ m.w }} × {{ m.h }}</b></td>
              <td class="small">{{ meshCutText(m) }}</td>
              <td class="small"><template v-if="m.cloth_w">{{ m.cloth_w }} × {{ m.cloth_h }} <span class="muted">(припуск {{ m.cloth_add }})</span></template><template v-else>—</template></td>
              <td class="small">{{ m.system }}</td><td class="small">{{ m.mesh || '—' }}</td><td class="small">{{ m.color || '—' }}</td>
              <td class="r"><b>{{ m.qty }}</b></td>
              <td class="no-print"><input type="checkbox"></td>
            </tr></tbody>
            <!-- итоги — строкой под таблицей -->
            <tfoot><tr>
              <td colspan="10" class="jv-total">Итого: <b>{{ meshTotal }}</b> шт — наружных <b>{{ meshCount('out') }}</b>, внутренних <b>{{ meshCount('in') }}</b></td>
              <td class="no-print"></td>
            </tr></tfoot>
          </table>

          <p v-if="mosqArts.length" class="small muted">Раскрой профиля рамок — отдельным документом «Раскрой москитного профиля».</p>

      </template>
      </template>

      <!-- Раскрой москитного профиля: отдельный лист — отрезки по длинам и карты хлыстов по артикулу и цвету -->
      <template v-if="k === 'mqcut'">
        <p v-if="!(sheets.meshes || []).length" class="muted">В задании нет москитных сеток.</p>
        <template v-else>
          <ul v-if="mqWarn.length" class="warnings"><li v-for="w in mqWarn" :key="w">⚠ {{ w }}</li></ul>
          <!-- Рамки: что отрезать на каждую сетку (прямой рез под уголки, поперечина у высоких) -->
          <table class="table table--dense sheet-table">
            <thead><tr><th>Изделие</th><th>Ств.</th><th class="r">Рамка, мм</th><th>Нарезка профиля</th><th>Система</th><th class="r">Шт</th></tr></thead>
            <tbody><tr v-for="(m, i) in sheets.meshes" :key="i">
              <td><span class="mark" :style="{ background: color(m.mark) }">{{ m.mark }}</span> <span class="small">{{ m.product }}</span></td>
              <td>С{{ m.n }}</td>
              <td class="r"><b>{{ m.w }} × {{ m.h }}</b></td>
              <td>{{ meshCutText(m) }}</td>
              <td class="small">{{ m.system }}{{ m.color ? ' · ' + m.color : '' }}</td>
              <td class="r"><b>{{ m.qty }}</b></td>
            </tr></tbody>
          </table>
        </template>
        <p v-if="(sheets.meshes || []).length && !mosqArts.length" class="muted small">Раскроя профиля нет: у системы сеток не выбран профиль рамки (роль «Москитный профиль» в каталоге).</p>
        <template v-if="mosqArts.length">
          <h4>Отрезки профиля</h4>
          <table class="table table--dense sheet-table jv-mqp">
            <thead><tr><th>Профиль</th><th>Цвет</th><th class="r">Длина, мм</th><th class="r">Угол</th><th class="r">Шт</th></tr></thead>
            <tbody><template v-for="a in mosqArts" :key="a.gkey || a.sku"><tr v-for="(pc, i) in mqPieces(a)" :key="i">
              <td><template v-if="!i"><b>{{ a.sku }}</b> <span class="small">{{ a.name }}</span></template></td>
              <td class="small">{{ !i ? (a.color || '—') : '' }}</td>
              <td class="r"><b>{{ pc.len }}</b></td><td class="r">{{ pc.angle }}°</td><td class="r"><b>{{ pc.qty }}</b></td>
            </tr></template></tbody>
            <tfoot><tr><td colspan="5" class="jv-total">Итого: <template v-for="(a, i) in mosqArts" :key="'t' + i">{{ i ? '; ' : '' }}<b>{{ a.sku }}</b>{{ a.color ? ' ' + a.color : '' }} — <b>{{ a.pieces }}</b> отр., хлыстов <b>{{ a.bars.reduce((n, b) => n + (b.count || 1), 0) }}</b> × {{ a.whip }} мм</template></td></tr></tfoot>
          </table>
          <p v-if="pack && cutInPack" class="small muted jv-print-only">Карты хлыстов — в карте раскроя профиля, раздел «Москитная система».</p>
          <template v-else>
            <h4>Карты раскроя</h4>
            <div v-for="a in mosqArts" :key="a.gkey || a.sku" class="sheet-block jv-mq">
              <div class="jv-mq__h"><b>{{ a.sku }}{{ a.color ? ' · ' + a.color : '' }}</b> · {{ a.name }} <small class="muted">— {{ a.bars.length }} × {{ a.whip }} мм, {{ a.pieces }} отр., пропил {{ a.kerf }} мм</small></div>
              <div class="cx-map">
                <div v-for="b in a.bars" :key="b.n" class="cx-row">
                  <span class="cx-row__n" :class="{ 'is-pair': b.count > 1 }">{{ b.n }}<small v-if="b.count > 1">×{{ b.count }}</small></span>
                  <cut-bar :bar="b" :whip="+a.whip" :kerf="+a.kerf" :trim="+sheets.cutting.options.trim" :trim-end="+sheets.cutting.options.trim_end" :color="color" compact/>
                  <span class="cx-row__pct" :title="b.remnant ? 'Деловой остаток' : 'Отход'">{{ b.free }}<b v-if="b.remnant"> ДО</b></span>
                </div>
              </div>
            </div>
          </template>
        </template>
        <!-- Комплектация сеток: на одну сетку (если у всех одинаково) и всего по заданию -->
        <template v-if="mqKit.length">
          <h4>Комплектация сеток</h4>
          <table class="table table--dense sheet-table">
            <thead><tr><th>Артикул</th><th>Наименование</th><th class="r">На сетку</th><th class="r">Всего</th><th>Ед.</th><th class="no-print">Взято</th></tr></thead>
            <tbody><tr v-for="(x, i) in mqKit" :key="i">
              <td class="small">{{ x.sku }}</td><td>{{ x.name }}</td>
              <td class="r">{{ x.per != null ? num(x.per, x.unit === 'м' ? 2 : 0) : 'разное' }}</td>
              <td class="r"><b>{{ num(x.qty, x.unit === 'м' ? 2 : 0) }}</b></td><td class="small">{{ x.unit }}</td>
              <td class="no-print"><input type="checkbox"></td>
            </tr></tbody>
          </table>
        </template>
      </template>

      <template v-if="k === 'mesh'">
        <template v-if="(sheets.meshes || []).length">
          <!-- Полотно сеток: рулон режется поперёк — рядами; кусок = рамка + припуск -->
          <template v-if="cloth.length">
            <h4>Полотно сеток</h4>
            <table class="table table--dense sheet-table">
              <thead><tr><th>Полотно</th><th class="r">Рулон, мм</th><th class="r">Расход, м</th><th class="r">Рулонов</th><th class="r">Кусков</th><th class="r">Исп.</th><th class="r">Отход</th></tr></thead>
              <tbody><tr v-for="(m, i) in cloth" :key="i">
                <td><b>{{ m.name }}</b> <small class="muted">{{ m.add == null ? 'припуск разный' : 'припуск ' + num(m.add, 0) + ' мм' }}</small></td>
                <td class="r">{{ num(m.roll_w, 0) }}</td><td class="r"><b>{{ num(m.len_m, 2) }}</b></td><td class="r">{{ m.rolls }}</td>
                <td class="r">{{ m.pieces }}</td><td class="r">{{ clothUse(m) }}%</td><td class="r">{{ num(m.waste_pct, 0) }}%</td>
              </tr></tbody>
              <tfoot v-if="cloth.length > 1"><tr><td colspan="2" class="jv-total">Итого</td><td class="r"><b>{{ num(sheets.cutting.summary.cloth_m, 2) }}</b></td><td colspan="4"></td></tr></tfoot>
            </table>
            <ul v-if="clothOversize.length" class="warnings"><li v-for="o in clothOversize" :key="o">⚠ {{ o }}</li></ul>
            <template v-if="!(pack && cutInPack)">
              <div v-for="(m, i) in cloth" :key="'cm' + i" class="sheet-block jv-mq">
                <div class="jv-mq__h"><b>{{ m.name }}</b> <small class="muted">— рулон {{ num(m.roll_w, 0) }} мм, рядов {{ m.rows.length }}; по горизонтали — длина по рулону, по вертикали — ширина рулона</small></div>
                <div class="clr-map">
                  <div v-for="g in clothGroups(m)" :key="g.n + '|' + g.roll" class="clr-cell">
                    <div class="clr-cell__n"><b>{{ g.count > 1 ? 'Ряды ' + g.n : 'Ряд ' + g.n }}</b><small v-if="g.count > 1">×{{ g.count }}</small>
                      <span>{{ num(g.row.len, 0) }} мм</span><span v-if="m.rolls > 1">рулон {{ g.roll }}</span></div>
                    <cloth-row class="no-print" :rows="g.rows" :roll-w="+m.roll_w" :height="132" :color="color"/>
                    <cloth-row class="jv-print-only" :rows="g.rows" :roll-w="+m.roll_w" :height="76" :color="color" print/>
                    <small class="jv-print-only jv-mq__pcs"><template v-for="(pc, j) in g.row.pieces" :key="j">{{ j ? '; ' : '' }}<b>{{ pc.size }}</b> · {{ pieceLabel(g.rows, j) }} · {{ clothMark(pieceMarks(g.rows, j)) }}</template></small>
                  </div>
                </div>
              </div>
            </template>
          </template>
          <p v-if="pack && cutInPack && cloth.length" class="small muted jv-print-only">Карты раскроя полотна — в карте раскроя профиля (раздел «Полотно сеток»).</p>

          <h4>Комплектующие сеток</h4>
          <table class="table table--dense sheet-table">
            <thead><tr><th>Артикул</th><th>Наименование</th><th class="r">Кол-во</th><th>Ед.</th></tr></thead>
            <tbody><tr v-for="(x, i) in sheets.kit.filter((y) => y.group === 'Москитные сетки')" :key="i">
              <td>{{ x.sku }}</td><td>{{ x.name }}</td><td class="r"><b>{{ num(x.qty, x.unit === 'шт' || x.unit === 'компл' ? 0 : 2) }}</b></td><td>{{ x.unit }}</td>
            </tr></tbody>
          </table>
        </template>
      </template>

      <!-- Комплектация: крепёж, фурнитура, расходники на всё задание -->
      <template v-if="k === 'kit'">
        <!-- на экране группа — строкой-заголовком над своими позициями; в печати — столбцом (лист не растёт) -->
        <table class="table table--dense sheet-table">
          <thead><tr><th class="jv-print-only">Группа</th><th>Артикул</th><th>Наименование</th><th class="r">Кол-во</th><th>Ед.</th><th class="no-print">Выдано</th></tr></thead>
          <tbody v-for="g in kitGroups" :key="g.name">
            <tr class="jv-grp no-print"><td colspan="4">{{ g.name }} <span class="muted">· {{ g.items.length }} поз.</span></td><td></td></tr>
            <tr v-for="(x, i) in g.items" :key="i">
              <td class="small muted jv-print-only">{{ x.group }}</td><td>{{ x.sku }}</td><td>{{ x.name }}</td><td class="r"><b>{{ num(x.qty, x.unit === 'шт' || x.unit === 'компл' ? 0 : 2) }}</b></td><td>{{ x.unit }}</td>
              <td class="no-print"><input type="checkbox"></td>
            </tr>
          </tbody>
        </table>
      </template>

      <!-- Этикетки: отрезки, стеклопакеты, изделия, пачки — для термопринтера -->
      <job-labels v-if="k === 'labels'"/>
    </article>`,
};

export default {
  name: 'JobView',
  components: {
    WindowDrawing, Ico, JobSteps, JobDoc,
    // Раскрой профиля и стекла — те же страницы, встроенные в шаг; модули грузятся при первом заходе на шаг
    CuttingView: defineAsyncComponent(() => import('./CuttingView.js')),
    GlassCutView: defineAsyncComponent(() => import('./GlassCutView.js')),
  },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <div v-if="!job && !error" class="muted">Загрузка…</div>
    <template v-if="job">
      <!-- Шапка одной строкой: номер, ход работ, заказы, срок; справа — действия. Назад — вкладка «Задания в цех» вверху -->
      <header class="jv-bar no-print" :class="'is-' + job.status">
        <h2 class="jv-no" :title="'Задание ' + job.number + ' · создано ' + date(job.created_at)">{{ job.number }}<small v-if="job.title">{{ job.title }}</small></h2>
        <span class="statline">
          <span class="jv-prog" :title="'Готовность задания ' + totalPct + '% — доля отмеченных этапов'"><span class="jv-st">{{ statuses[job.status] || job.status }}</span><span class="statline__bar"><i :style="{ width: totalPct + '%' }"></i></span><b class="statline__pct">{{ totalPct }}%</b></span>
          <span title="Изделий готово: все этапы пройдены">готово <b :class="{ 'is-ok': readyUnits > 0 && readyUnits === job.units.length }">{{ readyUnits }}</b> из <b>{{ job.units.length }}</b> изд.</span>
        </span>
        <span v-if="job.orders.length" class="jv-ords">
          <router-link v-for="o in job.orders" :key="o.id" :to="'/orders/' + o.id" class="jv-ord" :title="'Заказ ' + o.number + (o.client_name ? ' — ' + o.client_name : '')">№{{ shortNo(o.number) }}<small v-if="o.client_name">{{ o.client_name }}</small></router-link>
        </span>
        <label v-if="canEdit" class="jv-due" :class="dueCls" :title="dueHint">срок<input type="date" :value="job.due_date" @change="patch({ due_date: $event.target.value })"></label>
        <span v-else-if="job.due_date" class="jv-due" :class="dueCls" :title="dueHint">срок <b>{{ date(job.due_date) }}</b></span>
        <span class="jv-acts">
          <button v-if="canReady && step !== 'shop'" type="button" class="btn btn--sm jv-ready" :disabled="readying" @click="ordersReady"
                  title="Все изделия прошли все этапы — перевести заказы из «В производстве» в «Готов к монтажу»">✓ Всё готово → «Готов к монтажу»</button>
          <!-- «Списать материалы» — в шаге «Материалы»; здесь — только отметка, что списано -->
          <span v-if="job.issued_at" class="jv-issued" :title="'Материалы списаны со склада ' + job.issued_at">✓ списано {{ date(job.issued_at).slice(0, 5) }}</span>
          <button type="button" class="btn btn--ghost btn--sm" :title="'Печать: ' + printWhat + ' (весь пакет документов — в шаге «Документы»)'" @click="print">🖨 Печать</button>
          <details v-if="canEdit" class="ov-dd ov-dd--end jv-more">
            <summary class="ov-ib" title="Ещё"><ico n="more"/></summary>
            <div class="ov-menu">
              <button type="button" class="is-danger" @click="closeDd($event); remove()"><ico n="trash"/>Удалить задание</button>
            </div>
          </details>
        </span>
      </header>

      <!-- Шаги задания одной строкой; ниже — что делать на шаге, его отметка и «← Назад» / «Далее →» -->
      <job-steps :model-value="step" :steps="stepList" @update:model-value="go"/>
      <div class="jstep-head no-print">
        <p class="jstep-head__t"><b>{{ curStep.n }}. {{ curStep.t }}</b> <span class="muted" :title="curHint">— {{ curHint }}</span></p>
        <span class="jstep-acts">
          <template v-if="step === 'kit'">
            <router-link v-if="canPurchase" class="btn btn--ghost btn--sm" :to="purchaseLink"
                         title="Снабжение: потребность заказов этого задания, остатки склада и заказ поставщикам">Потребность и заказ поставщикам →</router-link>
            <button v-if="!job.issued_at && canIssue" type="button" class="btn btn--sm" :disabled="issuing" @click="issue(false)"
                    title="Списать со склада профиль (хлыстами по раскрою), армирование, фурнитуру, уплотнители и расходники этого задания">Списать материалы</button>
          </template>
          <button v-if="step === 'docs'" type="button" class="btn btn--sm" :disabled="!!preparing || !sheets || !packN" @click="printPack"
                  :title="'Одним окном печати: ' + packTitles">{{ preparing ? 'Готовим пакет… ' + preparing : '🖨 Печать пакета (' + packN + ')' }}</button>
          <button v-if="step === 'shop' && canReady" type="button" class="btn btn--sm jv-ready" :disabled="readying" @click="ordersReady"
                  title="Все изделия прошли все этапы — перевести заказы из «В производстве» в «Готов к монтажу»">✓ Всё готово → «Готов к монтажу»</button>
          <!-- Отметка шага: ставит и снимает «Задания в цех»; остальные видят её только для чтения -->
          <template v-if="MARKABLE.includes(step) && curStep.st !== 'na' && curStep.st !== 'off'">
            <span v-if="marks[step]" class="jstep-ok" :title="'Отмечено ' + marks[step]">✓ готово {{ dm(marks[step]) }}<button v-if="canEdit" type="button" class="jstep-x" :disabled="marking"
                  title="Снять отметку" aria-label="Снять отметку" @click="markStep(step, false)">✕</button></span>
            <button v-else-if="canEdit" type="button" class="btn btn--ghost btn--sm" :disabled="marking" @click="markStep(step, true)" title="Шаг сделан — отметить (видно всем в задании)">✓ Отметить готовым</button>
          </template>
          <span v-else-if="step === 'kit' && job.issued_at" class="jstep-ok" :title="'Материалы списаны со склада ' + job.issued_at">✓ списано {{ dm(job.issued_at) }}</span>
          <span v-else-if="step === 'shop' && totalPct === 100" class="jstep-ok">✓ всё готово</span>
          <span class="jstep-nav">
            <button type="button" class="btn btn--ghost btn--sm" :disabled="!prevStep" :title="prevStep ? 'Назад: ' + prevStep.t : ''" @click="go(prevStep.k)">← Назад</button>
            <button v-if="nextStep" type="button" class="btn btn--sm" :class="{ 'btn--ghost': curStep.st !== 'done' && curStep.st !== 'na' && curStep.st !== 'off' }"
                    :title="'Далее: ' + nextStep.t" @click="go(nextStep.k, true)">Далее: {{ nextStep.t }} →</button>
          </span>
        </span>
      </div>

      <!-- 1 Состав: наряд — все изделия с эскизами и предупреждениями -->
      <div v-if="seen.compose" v-show="step === 'compose'" class="jv-pane jv-pane--compose">
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <job-doc v-else k="naryad" :class="{ 'is-out': !packHas('naryad') }"/>
      </div>

      <!-- 2 Раскрой профиля: страница «Раскрой», встроенная в шаг (без выбора заказов, параметры свёрнуты) -->
      <div v-if="seen.cut" v-show="step === 'cut'" class="jv-pane jv-pane--cut">
        <p v-if="!canCut" class="jv-na no-print">Нет доступа к раскрою — нужно право «раскрой: смотреть».</p>
        <div v-else class="jv-embed"><cutting-view embedded :orders="orderIds" @busy="ready.cut = false" @ready="ready.cut = true" @stored="onStored"/></div>
      </div>

      <!-- 3 Стекло: раскрой стекла по листам; нет стёкол для резки (только панели) — шаг не нужен -->
      <div v-if="seen.glass" v-show="step === 'glass'" class="jv-pane jv-pane--glass">
        <p v-if="!canCut" class="jv-na no-print">Нет доступа к раскрою — нужно право «раскрой: смотреть».</p>
        <p v-else-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <p v-else-if="!glassNeed" class="jv-na no-print">Стекло резать не нужно: в задании нет стёкол для резки{{ panelsN ? ' — только панели (' + panelsN + ' шт)' : '' }}.</p>
        <div v-else class="jv-embed"><glass-cut-view embedded :orders="orderIds" @busy="ready.glass = false" @ready="ready.glass = true"/></div>
      </div>

      <!-- 4 Материалы: комплектация задания, заказы поставщикам по заказам, списание со склада -->
      <div v-if="seen.kit" v-show="step === 'kit'" class="jv-pane jv-pane--kit">
        <p v-if="poRows.length" class="jv-po no-print"><span class="muted">Поставщикам:</span>
          <span v-for="r in poRows" :key="r.id" class="jv-po__i" :class="{ 'is-ok': r.po }" :title="r.po ? 'Заказы поставщикам: ' + r.po : 'Для этого заказа ещё нет заказа поставщику'">№{{ r.no }} — {{ r.po || 'не заказано' }}</span></p>
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <job-doc v-else k="kit" class="jv-doc--dup"/>
      </div>

      <!-- 5 Документы: по одному на экране; «в пакет» — что печатать одним окном (пустые — сами не печатаются) -->
      <div v-if="seen.docs" v-show="step === 'docs'" class="jv-pane jv-pane--docs">
        <div class="jdoc no-print" role="group" aria-label="Документы для цеха">
          <span v-for="d in docList" :key="d.k" class="jdoc__c" :class="{ 'is-cur': !d.step && doc === d.k, 'is-out': !d.on, 'is-empty': d.empty }">
            <label class="jdoc__in" :title="d.empty ? 'Пусто — не печатается' : d.own ? 'Печатаются отдельно — кнопкой «Печать этикеток» на принтер этикеток' : d.on ? 'В пакете печати — щёлкните, чтобы убрать' : 'Не в пакете — щёлкните, чтобы добавить'">
              <input type="checkbox" :checked="d.on" :disabled="d.empty || d.own || !!preparing" :aria-label="'В пакет: ' + d.t" @change="togglePack(d.k)"></label>
            <button type="button" class="jdoc__b" :title="d.step ? d.t + ' — в шаге «' + stepT(d.step) + '»' : d.t" @click="openDoc(d.k)">{{ d.s || d.t }}<small v-if="d.empty">нет</small><small v-else-if="d.step">шаг {{ stepNo(d.step) }}</small></button>
          </span>
        </div>
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <template v-else>
          <job-doc v-for="x in docsShown" :key="x" :k="x" :pack="packing" :class="{ 'jv-doc--off': x !== doc, 'is-out': !packHas(x), 'jv-doc--dup': x === 'naryad' }"/>
        </template>
      </div>

      <!-- 6 Цех: доска выполнения; отмечать могут только «Задания в цех» и «Отметки в цеху» -->
      <div v-if="seen.shop" v-show="step === 'shop'" class="jv-pane jv-pane--shop">
      <section class="card jv-board" :class="{ 'is-ro': !canTick, 'jv-board--many': job.stages.length > 8 }">
        <div class="table-wrap">
          <table class="table board">
            <thead><tr>
              <th class="jv-unit" :title="canTick ? BOARD_HINT : ''">Изделие<span v-if="canTick" class="jv-q no-print">?</span></th>
              <th v-for="s in job.stages" :key="s.code" class="board__stage" :title="s.hint + (canTick ? ' — щёлкните, чтобы отметить у всех' : '')" @click="canTick && toggleStage(s.code)">
                <span>{{ s.name }}</span><small :class="{ 'is-ok': stageDone(s.code) === job.units.length }">{{ stageDone(s.code) }}/{{ job.units.length }}</small></th>
              <th class="jv-done" title="Готовность изделия">Готово</th>
            </tr></thead>
            <tbody>
              <!-- v-memo: щелчок по отметке перерисовывает только свою строку (на заданиях в сотни изделий — без задержки) -->
              <tr v-for="u in job.units" :key="u.mark" v-memo="[rowSig(u.mark), boardSig]" :class="{ 'is-ready': unitPct(u) === 100 }">
                <td class="jv-unit" :title="unitLine(u)"><div class="jv-unit__in"><span class="mark" :style="{ background: color(u.base) }">{{ u.mark }}</span> <b>{{ u.name }}</b><span class="muted"><template v-if="u.size"> · {{ u.size }}</template><template v-if="u.client && !oneClient"> · {{ u.client }}</template></span></div></td>
                <td v-for="s in job.stages" :key="s.code" class="board__cell" @click="canTick && toggle(u.mark, s.code)" :title="doneAt(u.mark, s.code) ? 'Выполнено ' + doneAt(u.mark, s.code) : 'Не выполнено'">
                  <span class="tick" :class="{ 'is-on': !!doneAt(u.mark, s.code) }">✓</span>
                </td>
                <td class="jv-done"><b>{{ unitPct(u) }}%</b><button v-if="canTick" type="button" class="jv-all no-print" :title="unitPct(u) < 100 ? 'Отметить все этапы изделия' : 'Снять все отметки изделия'" @click="toggleAll(u)">✓✓</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      </div>

      <!-- Внизу шага — снова «← Назад» / «Далее →»: после длинной карты не надо листать вверх -->
      <div v-if="prevStep || nextStep" class="jstep-foot no-print">
        <button v-if="prevStep" type="button" class="btn btn--ghost btn--sm" @click="go(prevStep.k, true)">← {{ prevStep.t }}</button>
        <button v-if="nextStep" type="button" class="btn btn--sm" :class="{ 'btn--ghost': curStep.st !== 'done' && curStep.st !== 'na' && curStep.st !== 'off' }" @click="go(nextStep.k, true)">Далее: {{ nextStep.t }} →</button>
      </div>
    </template>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const job = ref(null);
    const statuses = ref({});
    const sheets = ref(null);
    const error = ref('');
    const id = route.params.id;
    // Шаг и документ — из адреса (?step=&doc=); старые ссылки ?tab=… — на нужный шаг
    function fromQuery(q) {
      // Неизвестный документ (или его нет) в шаге «Документы» — адрес поправить (bad), документ остаётся прежним
      if (STEP_KEYS.includes(q.step)) return { step: q.step, doc: DOC_URL.includes(q.doc) ? q.doc : null, bad: q.step === 'docs' && !DOC_URL.includes(q.doc) };
      const o = OLD_TAB[q.tab];
      return o ? { step: o[0], doc: o[1] || null, old: true } : null;
    }
    const q0 = fromQuery(route.query);
    const step = ref(q0?.step || '');
    const doc = ref(q0?.doc || 'weld');
    // Шаг не задан в адресе — выбираем сами (у «Заданий в цех» — первый несделанный), пока человек сам никуда не перешёл
    let auto = !q0;
    let dead = false;
    // Шаги показываются при первом заходе и дальше остаются (раскрой не пересчитывается при каждом переключении)
    const seen = reactive({ compose: false, cut: false, glass: false, kit: false, docs: false, shop: false });

    const doneAt = (mark, stage) => job.value.progress?.[mark]?.[stage] || null;
    const stageDone = (code) => job.value.units.filter((u) => doneAt(u.mark, code)).length;
    const unitPct = (u) => Math.round((job.value.stages.filter((s) => doneAt(u.mark, s.code)).length / Math.max(1, job.value.stages.length)) * 100);
    const totalPct = computed(() => {
      const total = job.value.units.length * job.value.stages.length;
      const done = job.value.units.reduce((a, u) => a + job.value.stages.filter((s) => doneAt(u.mark, s.code)).length, 0);
      return total ? Math.round((done / total) * 100) : 0;
    });
    const readyUnits = computed(() => job.value.units.filter((u) => unitPct(u) === 100).length);
    const bases = computed(() => [...new Set(job.value.units.map((u) => u.base))]);
    const colorOf = computed(() => markColors(bases.value));
    const color = (base) => colorOf.value(base);
    // Права: срок и удаление — «Задания в цех»; отметки на доске — ещё и «Отметки в цеху»; заказы — «Заказы»
    const canEdit = computed(() => can('jobs'));
    const canTick = computed(() => can('jobs', 'jobs.progress'));
    const canReady = computed(() => can('orders') && totalPct.value === 100 && job.value.orders.some((o) => o.status === 'production'));
    // Клиент в строке изделия — только если в задании их несколько (один — уже в шапке)
    const oneClient = computed(() => new Set(job.value.units.map((u) => u.client || '')).size <= 1);
    const unitLine = (u) => [u.mark, u.name, u.size, u.client].filter(Boolean).join(' · ');
    // Срок: просрочен / сегодня (у готового задания не подсвечиваем)
    const dueCls = computed(() => {
      const d = String(job.value?.due_date || '').slice(0, 10);
      if (!d || job.value.status === 'done') return '';
      const now = today();
      return d < now ? 'is-late' : d === now ? 'is-today' : '';
    });
    const dueHint = computed(() => (!job.value?.due_date ? 'Срок готовности не задан'
      : dueCls.value === 'is-late' ? 'Срок готовности прошёл' : dueCls.value === 'is-today' ? 'Срок готовности — сегодня' : 'Срок готовности'));

    /**
     * Брусья изделия без штапика и москитного профиля (режутся отдельно, сетки — свой документ):
     * одинаковые (профиль, элемент без стороны, длина, угол) — одной строкой с количеством.
     */
    function groupBars(bars) {
      const out = new Map();
      for (const b of bars) {
        if (b.mosq || b.label.startsWith('Штапик')) continue;
        const label = b.label.replace(/ (верх|низ|лево|право)$/, '').replace(/^(Рама|Створка \d+)$/, (m) => m) ;
        const key = [b.sku, label, b.len, b.angle].join('|');
        const row = out.get(key) || { ...b, label, n: 0, sides: [] };
        row.n++;
        const side = (b.label.match(/ (верх|низ|лево|право)$/) || [])[1];
        if (side) row.sides.push(side);
        out.set(key, row);
      }
      return [...out.values()].map((r) => ({ ...r, label: r.sides.length ? `${r.label} (${r.sides.join(', ')})` : r.label }));
    }

    const apply = (r) => { job.value = r.data; statuses.value = r.statuses; };
    async function load() {
      try {
        apply(await api.job(id));
        // шаг из адреса — показать; не задан — первый несделанный (пока без документов — уточним, когда придут)
        if (!step.value) show(defStep());
        else if (!seen[step.value]) show(step.value);
      } catch (e) { error.value = e.message; }
    }
    // Документы задания (изделия, стёкла, комплектация, сетки, раскрой) — сразу за заданием: по ним статусы шагов
    const sheetsBusy = ref(false);
    async function loadSheets() {
      sheetsBusy.value = true;
      try { sheets.value = (await api.jobSheets(id)).data; } catch (e) { error.value = e.message; } finally { sheetsBusy.value = false; }
    }
    async function setProgress(marks, stage, done) {
      try { apply(await api.jobProgress(id, { marks, stage, done })); } catch (e) { error.value = e.message; }
    }
    const toggle = (mark, stage) => setProgress([mark], stage, !doneAt(mark, stage));
    const toggleStage = (code) => setProgress(job.value.units.map((u) => u.mark), code, stageDone(code) < job.value.units.length);
    const toggleAll = (u) => setProgress([u.mark], '*', unitPct(u) < 100);
    async function patch(data) {
      try { apply(await api.updateJob(id, data)); } catch (e) {
        error.value = e.message;
        job.value = { ...job.value }; // вернуть в поле прежнее значение
      }
    }

    // ----- Шаги: статусы, порядок, переходы -----
    const canCut = computed(() => can('cutting', 'cutting.view'));
    const canPurchase = computed(() => can('purchase', 'purchase.view'));
    // Отметки шагов с сервера: { compose, cut, glass, docs } → 'YYYY-MM-DD HH:MM:SS'
    const marks = computed(() => { const s = job.value?.steps; return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; });
    const warnN = computed(() => (sheets.value ? sheets.value.errors.length + sheets.value.products.reduce((n, p) => n + (p.warnings || []).length, 0) : 0));
    // Стекло режем, только если есть стёкла (панели не режутся)
    const glassNeed = computed(() => !!sheets.value && sheets.value.glass.some((g) => (g.kind || 'glass') !== 'panel'));
    const panelsN = computed(() => (sheets.value?.glass || []).filter((g) => g.kind === 'panel').reduce((n, g) => n + (+g.qty || 0), 0));
    function state(k) {
      const j = job.value, n = j.units.length;
      if (k === 'compose') return marks.value.compose ? { st: 'done' } : warnN.value ? { st: 'warn', sub: '⚠ ' + warnN.value } : { st: 'todo' };
      if (k === 'cut') {
        if (!canCut.value) return { st: 'off', sub: 'нет доступа' };
        // Раскрой сделан: отмечен (или остатки сохранены на склад) — или в цеху у всех изделий отмечен этап «Раскрой»
        const inShop = j.stages.some((s) => s.code === 'cut') ? stageDone('cut') : 0;
        if (marks.value.cut || (n && inShop === n)) return { st: 'done', sub: marks.value.cut ? '' : 'в цеху' };
        const errs = (sheets.value?.cutting?.errors || []).length;
        if (errs) return { st: 'warn', sub: '⚠ ' + errs };
        return { st: 'todo', sub: inShop ? 'в цеху ' + inShop + '/' + n : '' };
      }
      if (k === 'glass') {
        if (!canCut.value) return { st: 'off', sub: 'нет доступа' };
        if (sheets.value && !glassNeed.value) return { st: 'na', sub: '— не нужно' };
        return { st: marks.value.glass ? 'done' : 'todo' };
      }
      if (k === 'kit') return j.issued_at ? { st: 'done', sub: 'списано' } : { st: 'todo' };
      if (k === 'docs') return { st: marks.value.docs ? 'done' : 'todo' };
      return totalPct.value === 100 ? { st: 'done' } : { st: 'todo', sub: readyUnits.value + ' из ' + n };
    }
    const stepList = computed(() => (job.value ? STEPS.map((s, i) => ({ ...s, n: i + 1, sub: '', ...state(s.k) })) : []));
    const curStep = computed(() => stepList.value.find((s) => s.k === step.value) || stepList.value[0] || { n: 1, t: '', st: 'todo' });
    const curHint = computed(() => (curStep.value.st === 'na' ? 'стекло резать не нужно' : curStep.value.st === 'off' ? 'нет доступа' : curStep.value.hint || ''));
    // «Назад» / «Далее» — через ненужные шаги и шаги без доступа
    const usable = (s) => s.st !== 'na' && s.st !== 'off';
    const stepAt = () => stepList.value.findIndex((s) => s.k === step.value);
    const nextStep = computed(() => stepList.value.slice(stepAt() + 1).find(usable) || null);
    const prevStep = computed(() => { const i = stepAt(); return i > 0 ? stepList.value.slice(0, i).reverse().find(usable) || null : null; });
    // С чего начать: «Задания в цех» — первый несделанный шаг, пока цех не начал (задание «Новое»);
    // цех уже отмечает, а также цех, менеджер, монтажник — доска
    const defStep = () => (canEdit.value && job.value.status === 'new' ? (stepList.value.find((s) => s.st !== 'done' && usable(s)) || { k: 'shop' }).k : 'shop');
    const stepT = (k) => STEPS.find((s) => s.k === k)?.t || '';
    const stepNo = (k) => STEP_KEYS.indexOf(k) + 1;

    function show(k) {
      step.value = k;
      seen[k] = true;
      packing.value = false;
      if (k === 'kit') loadPo();
    }
    function syncUrl() {
      const q = { step: step.value };
      if (step.value === 'docs') q.doc = doc.value;
      if (route.query.step !== q.step || route.query.doc !== q.doc || route.query.tab) router.replace({ query: q });
    }
    /** Перейти к шагу (top — снизу страницы: вернуться к началу шага). */
    function go(k, top = false) {
      if (!STEP_KEYS.includes(k)) return;
      auto = false;
      show(k);
      syncUrl();
      if (top && window.scrollY > 0) window.scrollTo({ top: 0 });
    }
    function openDoc(k) {
      if (DOCS[k].step) return go(DOCS[k].step); // карты раскроя — в своих шагах
      doc.value = k;
      packing.value = false;
      syncUrl();
    }
    // Ссылка на этот же адрес с другим шагом (назад/вперёд браузера, ссылка изнутри страницы).
    // Уход на другую страницу (её ?tab= / ?step=) — не наше: иначе replace испортил бы чужой адрес
    watch(() => [route.query.step, route.query.doc, route.query.tab], () => {
      const q = fromQuery(route.query);
      if (!q || dead || route.path !== '/jobs/' + id) return;
      if (q.doc) doc.value = q.doc;
      if (q.step !== step.value) { auto = false; show(q.step); }
      if (q.old || q.bad) syncUrl();
    });

    // Заказы задания для встроенного раскроя — тот же массив, пока набор заказов не изменился (иначе раскрой пересчитывался бы на каждой отметке)
    const orderIds = ref([]);
    watch(() => (job.value?.orders || []).map((o) => o.id).join(','), (s) => { orderIds.value = s ? s.split(',').map(Number) : []; }, { immediate: true });
    const purchaseLink = computed(() => ({ path: '/purchase', query: { orders: orderIds.value.join(','), job: String(id) } }));
    // Раскрой посчитан (успешно или с ошибкой) — для печати пакета; встроенный раскрой начал пересчёт (busy) — снова не готов
    const ready = reactive({ cut: false, glass: false });

    // Отметка шага «готово»: на сервере, видна всем; ставят и снимают «Задания в цех»
    const marking = ref(false);
    async function markStep(k, on) {
      if (!canEdit.value || marking.value) return;
      auto = false;
      marking.value = true;
      error.value = '';
      try { apply(await api.updateJob(id, { steps: { [k]: on ? true : null } })); } catch (e) { error.value = e.message; } finally { marking.value = false; }
    }
    // Деловые остатки ушли на склад — раскрой пошёл в работу
    const onStored = () => { if (canEdit.value && !marks.value.cut) markStep('cut', true); };
    /** «2026-12-15 14:30:00» → «15.12 14:30». */
    const dm = (ts) => { const m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/.exec(String(ts || '')); return m ? m[3] + '.' + m[2] + (m[4] ? ' ' + m[4] + ':' + m[5] : '') : ''; };

    // ----- Материалы: заказы поставщикам по заказам задания -----
    const po = ref(null);
    let poAsked = false;
    async function loadPo() {
      if (poAsked || !canPurchase.value) return;
      poAsked = true;
      try { po.value = Object.fromEntries((await api.purchaseCandidates()).data.map((o) => [+o.id, o.po || ''])); } catch (e) { poAsked = false; }
    }
    const poRows = computed(() => (po.value && job.value ? job.value.orders.map((o) => ({ id: o.id, no: shortNo(o.number), po: po.value[+o.id] || '' })) : []));

    // ----- Документы и пакет печати -----
    const packOff = ref(readLs(PACK_KEY, []));
    if (!Array.isArray(packOff.value)) packOff.value = [];
    /** Документ пустой — в пакет не идёт (нет сеток, нет стёкол для резки…). */
    function docEmpty(k) {
      const s = sheets.value;
      if (!s) return false;
      if (k === 'cutmap') return !canCut.value || !((s.cutting?.articles || []).length || (s.cutting?.mesh_cloth || []).some((m) => (m.rows || []).length));
      if (k === 'glassmap') return !canCut.value || !glassNeed.value;
      if (k === 'hw') return !s.products.some((p) => p.sashes.length);
      if (k === 'glass') return !s.glass.length;
      if (k === 'mesh') return !(s.meshes || []).length;
      if (k === 'mqcut') return !(s.meshes || []).length;
      if (k === 'kit') return !s.kit.length;
      return !s.products.length;
    }
    const docList = computed(() => DOC_KEYS.map((k) => { const empty = docEmpty(k); return { k, ...DOCS[k], empty, on: !empty && !DOCS[k].own && !packOff.value.includes(k) }; }));
    const packSet = computed(() => new Set(docList.value.filter((d) => d.on).map((d) => d.k)));
    const packHas = (k) => packSet.value.has(k);
    const packN = computed(() => packSet.value.size);
    const packTitles = computed(() => docList.value.filter((d) => d.on).map((d) => d.t).join(', '));
    const cutInPack = computed(() => packSet.value.has('cutmap'));
    function togglePack(k) {
      packOff.value = packOff.value.includes(k) ? packOff.value.filter((x) => x !== k) : [...packOff.value, k];
      try { localStorage.setItem(PACK_KEY, JSON.stringify(packOff.value)); } catch (e) { /* приватный режим — не запоминаем */ }
    }
    // Пакет: на экране — только открытый документ, остальные документы пакета рисуются, но видны лишь в печати
    const packing = ref(false);
    const docsShown = computed(() => (packing.value ? DOC_URL.filter((x) => x === doc.value || (x !== 'naryad' && packSet.value.has(x))) : [doc.value]));
    const preparing = ref('');
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    /** После печати (afterprint; на iPad и Android — по смене media print) — один раз. Вернёт функцию «закончить сейчас». */
    function afterPrint(fn) {
      let done = false;
      const mq = window.matchMedia ? window.matchMedia('print') : null;
      const onAfter = () => finish(true);
      const onMq = (e) => { if (!e.matches) finish(true); };
      function finish(printed) {
        if (done) return;
        done = true;
        window.removeEventListener('afterprint', onAfter);
        if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMq); else mq.removeListener(onMq); }
        fn(printed === true);
      }
      window.addEventListener('afterprint', onAfter);
      if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMq); else mq.addListener(onMq); }
      return finish;
    }
    let printDone = null;
    /**
     * Печать пакета одним окном: наряд, карта раскроя профиля, карта раскроя стекла, затем документы шага (каждый — с новой страницы).
     * Раскрой ещё не открывали — считаем его сейчас и ждём готовности; в печать — то, что отмечено «в пакет».
     */
    async function printPack() {
      if (preparing.value || !sheets.value || !packN.value) return;
      const needCut = packSet.value.has('cutmap'), needGlass = packSet.value.has('glassmap');
      seen.compose = true;
      if (needCut) seen.cut = true;
      if (needGlass) seen.glass = true;
      printDone?.(false);
      preparing.value = '…';
      try {
        const t0 = Date.now();
        // не дождались за 2 минуты — печатаем, что есть
        while (((needCut && !ready.cut) || (needGlass && !ready.glass)) && Date.now() - t0 < 120000) {
          preparing.value = [needCut && !ready.cut ? 'раскрой профиля' : '', needGlass && !ready.glass ? 'стекло' : ''].filter(Boolean).join(', ');
          await sleep(200);
          if (dead) return;
        }
        packing.value = true;
        await nextTick();
        const cls = ['jv-pack', needCut ? '' : 'jv-pack--nocut', needGlass ? '' : 'jv-pack--noglass'].filter(Boolean);
        document.body.classList.add(...cls);
        printDone = afterPrint((printed) => {
          printDone = null;
          document.body.classList.remove('jv-pack', 'jv-pack--nocut', 'jv-pack--noglass');
          packing.value = false;
          if (printed && !dead && canEdit.value && !marks.value.docs) markStep('docs', true);
        });
        await sleep(60);
        if (dead) return;
        window.print();
      } finally { preparing.value = ''; }
    }
    /** «🖨 Печать» в шапке — только открытый шаг (в «Документах» — открытый документ). */
    function print() {
      if (step.value === 'docs' && doc.value === 'labels' && labelsPrint.fn) return labelsPrint.fn();
      printDone?.(false);
      window.print();
    }
    const printWhat = computed(() => (step.value === 'docs' ? DOCS[doc.value]?.t : ({ compose: 'Наряд', cut: 'Карта раскроя профиля', glass: 'Карта раскроя стекла', kit: 'Комплектация', shop: 'Доска выполнения' })[step.value] || ''));

    // ----- Доска: отметка перерисовывает только свою строку -----
    const rowSig = (mark) => JSON.stringify(job.value.progress?.[mark] || 0);
    const boardSig = computed(() => [canTick.value, oneClient.value, job.value.stages.map((s) => s.code).join(), bases.value.join()].join('|'));
    // Все изделия готовы — заказы «В производстве» → «Готов к монтажу»; ошибка одного не останавливает остальные
    const readying = ref(false);
    async function ordersReady() {
      readying.value = true; error.value = '';
      const fails = [];
      try {
        for (const o of job.value.orders.filter((x) => x.status === 'production')) {
          try { await api.updateOrder(o.id, { status: 'ready' }); } catch (e) { fails.push('№' + shortNo(o.number) + ': ' + e.message); }
        }
        await load();
      } finally { readying.value = false; }
      if (fails.length) error.value = 'Не удалось перевести в «Готов к монтажу» — ' + fails.join('; ');
    }
    // Списание материалов задания со склада (один раз; повторно — только с подтверждением)
    const canIssue = computed(() => can('jobs') || can('purchase'));
    const issuing = ref(false);
    async function issue(again) {
      if (!again && !confirm('Списать со склада материалы задания ' + job.value.number + '? Профиль — целыми хлыстами по раскрою, остальное — по расчёту. Чего нет на складе — уйдёт в минус.')) return;
      issuing.value = true; error.value = '';
      try {
        const r = await api.issueJob(id, again);
        job.value = { ...job.value, issued_at: r.issued_at };
        alert('Списано позиций: ' + r.issued + '. Остатки — в разделе «Склад».');
      } catch (e) {
        if (e.status === 409 && confirm(e.message + '. Списать ещё раз?')) { issuing.value = false; return issue(true); }
        if (e.status !== 409) error.value = e.message;
      } finally { issuing.value = false; }
    }
    async function remove() {
      if (!confirm(`Удалить задание ${job.value.number}? Заказы и изделия останутся.`)) return;
      error.value = '';
      try { await api.deleteJob(id); router.push('/jobs'); } catch (e) { error.value = e.message; }
    }

    onMounted(async () => {
      const sp = loadSheets();
      await load();
      if (!job.value || dead) return;
      if (q0?.old || q0?.bad) syncUrl(); // старая ссылка ?tab= или неизвестный &doc= — в адресе сразу новый вид
      await sp;
      // документы пришли — статусы шагов точные: первый несделанный мог оказаться «не нужно» (стекло без стёкол)
      if (auto && !dead && job.value) { const k = defStep(); if (k !== step.value) show(k); }
      auto = false;
    });
    // Меню «⋯»: щелчок мимо и Esc закрывают
    let undismiss = null;
    onMounted(() => { undismiss = dismissDd(); });
    onUnmounted(() => { dead = true; undismiss?.(); printDone?.(false); });
    const meshTotal = computed(() => (sheets.value?.meshes || []).reduce((n, m) => n + (+m.qty || 1), 0));
    const meshCount = (p) => (sheets.value?.meshes || []).filter((m) => m.place === p).reduce((n, m) => n + (+m.qty || 1), 0);
    const shapeName = (t) => ({ trapezoid: 'трапеция', triangle: 'треугольник', arch: 'арка' }[t] || t);
    // Комплектация по группам (сервер уже сортирует по группе и названию — порядок сохраняем)
    const kitGroups = computed(() => {
      const m = new Map();
      for (const k of sheets.value?.kit || []) {
        const g = k.group || 'Прочее';
        if (!m.has(g)) m.set(g, []);
        m.get(g).push(k);
      }
      return [...m].map(([name, items]) => ({ name, items }));
    });
    // Москитные сетки: нарезка профиля рамки, раскрой профиля рамок (по артикулу и цвету) и полотна
    const meshCutText = (m) => {
      const c = meshCut(m);
      if (!c) return 'нет профиля рамки';
      return '2 × ' + c.w + ' · 2 × ' + c.h + (m.cross ? ' · поперечина ' + m.cross_len : '') + ' (' + (+c.a === 90 ? 'прямой рез' : c.a + '°') + ')' + (m.sku ? ' ' + m.sku : '');
    };
    /** Комплектация сеток: из расчёта каждой сетки (kit), у старых расчётов — из комплектации задания (группа «Москитные сетки»). */
    const mqKit = computed(() => {
      const ms = sheets.value?.meshes || [];
      if (!ms.length) return [];
      if (ms.every((m) => Array.isArray(m.kit))) {
        const out = new Map();
        for (const m of ms) for (const x of m.kit) {
          const k = x.sku + '|' + x.name;
          const r = out.get(k) || { sku: x.sku, name: x.name, unit: x.unit, qty: 0, pers: new Set(), nets: 0 };
          r.qty += x.qty * (m.qty || 1);
          r.pers.add(+x.qty);
          r.nets += m.qty || 1;
          out.set(k, r);
        }
        const nets = ms.reduce((t, m) => t + (m.qty || 1), 0);
        return [...out.values()].map((r) => ({ ...r, per: r.pers.size === 1 && r.nets === nets ? [...r.pers][0] : null }));
      }
      return (sheets.value?.kit || []).filter((y) => y.group === 'Москитные сетки').map((y) => ({ sku: y.sku, name: y.name, unit: y.unit, qty: +y.qty, per: null }));
    });
    /** Система режется на ус без уголков — у рамочных сеток обычно прямой рез под уголки: подсказка, где поправить. */
    const mqWarn = computed(() => [...new Set((sheets.value?.meshes || []).filter((m) => +m.angle === 45 && m.sku).map((m) => m.system))]
      .map((n) => `«${n}»: профиль режется на ус 45°. Если рамка собирается на уголках — поставьте рез 90° и вычет на уголок в «Справочники → Москитные системы».`));
    const mosqArts = computed(() => (sheets.value?.cutting?.articles || []).filter((a) => a.role === 'mosq_profile'));
    /** Отрезки профиля рамок по длине и углу (с повторами хлыстов) — список для нарезки, длинные сверху. */
    const mqPieces = (a) => {
      const m = new Map();
      for (const b of a.bars || []) for (const p of b.pieces || []) {
        const len = Math.round(+p.len), angle = p.angle ?? 45, key = len + '|' + angle;
        const r = m.get(key) || { len, angle, qty: 0 };
        r.qty += b.count || 1;
        m.set(key, r);
      }
      return [...m.values()].sort((x, y) => y.len - x.len);
    };
    const cloth = computed(() => (sheets.value?.cutting?.mesh_cloth || []).filter((m) => (m.rows || []).length || (m.oversize || []).length));
    const clothOversize = computed(() => cloth.value.flatMap((m) => m.oversize || []));
    const clothUse = (m) => (+m.area_m2 > 0 ? Math.round(m.used_m2 / m.area_m2 * 100) : 0);
    const clothCache = new WeakMap();
    const clothGroups = (m) => { if (!clothCache.has(m)) clothCache.set(m, groupRows(m.rows)); return clothCache.get(m); };
    // Свёрнутые разделы (штапик, обозначения отверстий) и крупный эскиз изделия — только на экране
    const folds = ref(readLs(FOLD_KEY, {}) || {});
    function toggleFold(k) {
      folds.value = { ...folds.value, [k]: !folds.value[k] };
      try { localStorage.setItem(FOLD_KEY, JSON.stringify(folds.value)); } catch (e) { /* приватный режим — не запоминаем */ }
    }
    const zoom = ref('');
    const zoomTo = (mark) => { zoom.value = zoom.value === mark ? '' : mark; };
    // Этикеткам — задание, документы и место для их функции печати (кнопка «🖨 Печать» в шапке)
    const labelsPrint = { fn: null };
    provide('jobLabels', { job, sheets, labelsPrint });
    // Документам (JobDoc) — данные задания и помощники
    provide(JV, { job, sheets, DOCS, DESC, color, zoom, zoomTo, folds, toggleFold, DRILL_DOC, drillDocPage, DRILL_LEGEND, HW_NOTE, groupBars, shapeName,
      meshTotal, meshCount, kitGroups, num, date, meshCutText, mosqArts, mqPieces, mqKit, mqWarn, cloth, clothOversize, clothUse, clothGroups, pieceLabel, pieceMarks, clothMark, cutInPack });
    return { BOARD_HINT, MARKABLE, canIssue, issuing, issue, job, statuses, sheets, sheetsBusy, error, doneAt, stageDone, unitPct, totalPct, readyUnits, color,
      canEdit, canTick, canReady, canCut, canPurchase, oneClient, unitLine, dueCls, dueHint, readying, closeDd, shortNo, date,
      toggle, toggleStage, toggleAll, patch, ordersReady, remove, print, printWhat, rowSig, boardSig,
      step, doc, seen, stepList, curStep, curHint, prevStep, nextStep, go, openDoc, stepT, stepNo, marks, marking, markStep, dm,
      orderIds, ready, onStored, glassNeed, panelsN, purchaseLink, poRows,
      docList, packHas, packN, packTitles, togglePack, packing, docsShown, preparing, printPack };
  },
};
