import { ref, reactive, computed, watch, nextTick, provide, inject, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num, date, today, shortNo } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import { meshCut } from '../components/ClothRow.js';
import JobLabels from '../components/JobLabels.js';
import JobBlank from '../components/JobBlank.js';
import JobCarts from '../components/JobCarts.js';
import { makeCartPlan } from '../productionCarts.js';
import MeshSketch from '../components/MeshSketch.js';
import Ico, { closeDd, dismissDd } from '../components/Ico.js';
import { markColors } from '../markColors.js';
import { DESC } from './OrderView.js';
import { DRILL_DOC, drillDocPage } from '../drillDoc.js';
import { glassType, GLASS_TYPES } from '../glassKind.js';
import { boardUnitMatches } from '../productionNav.js';

/**
 * Задание в цех — одна строка вкладок: Бланк · Тележки · Раскрой профиля · Сварка · Фурнитура · Стекло · Сетки · Материалы · Этикетки · Цех.
 * У вкладки с документом для цеха — галочка «в пакет»; «🖨 Пакет (N)» в конце строки печатает отмеченное одним окном
 * (каждый документ с нового листа), «🖨 Печать» в шапке — только открытую вкладку. Каждая вещь — в одном месте:
 * карты хлыстов (и профиль сеток) — только в «Раскрое профиля», стекло и его раскрой — в «Стекле», материалы — спецификацией
 * (заказ поставщикам — в «Снабжении»). Раскрой профиля и стекла — те же страницы «Раскрой», встроенные во вкладку
 * (считаются при первом заходе и остаются). Вкладка — в адресе: /jobs/5?step=weld; старые ссылки (?step=docs&doc=…, ?tab=…) — на нужную.
 */
import {stations,stationOff} from '../workshop.js';
const TABS = [
  { k: 'blank', t: 'Бланк', pack: true, hint: 'Бланк «Задание в цех»: лист A4 на изделие — эскиз со всеми размерами, профиль с армированием, штапик, створки и заполнение' },
  { k: 'cut', t: 'Раскрой профиля', pack: true, hint: 'Карты хлыстов по профилям (и профиль москитных сеток) — как на планшетах цеха; ⚙ — параметры раскроя задания' },
  { k: 'carts', t: 'Тележки', hint: 'Карта ячеек для нарезанных профилей, армирования и штапика' },
  { k: 'weld', t: 'Сборка', pack: true, hint: 'По изделиям: отрезки рисунками, стыки, отверстия и подкладки' },
  { k: 'hw', t: 'Фурнитура', pack: true, hint: 'По створкам: петли, ручка и её высота, комплект на створку и на раму' },
  { k: 'glass', t: 'Стекло', pack: true, hint: 'Стеклопакеты по видам стекла и штапик; ниже — раскрой стекла по листам' },
  { k: 'mesh', t: 'Сетки', pack: true, hint: 'Москитные сетки: что нарезать — профиль (прямой рез 90°) и полотно, комплектация' },
  { k: 'kit', t: 'Материалы', pack: true, hint: 'Спецификация материалов задания; заказ поставщикам — в «Снабжении», списание со склада — здесь' },
  { k: 'labels', t: 'Этикетки', hint: 'Этикетки со штрихкодом: отрезки, стеклопакеты, изделия, пачки — на принтер этикеток (не в пакете A4)' },
  { k: 'shop', t: 'Цех', hint: 'Отметки этапов по изделиям; всё готово — заказы в «Готов к монтажу»' },
];
const TAB_KEYS = TABS.map((t) => t.k);
// Заголовки документов (шапка листа в печати)
const DOCS = { naryad: { t: 'Наряд' }, weld: { t: 'Сварка и сборка' }, hw: { t: 'Фурнитура' }, glass: { t: 'Остекление' },
  mesh: { t: 'Москитные сетки' }, kit: { t: 'Комплектация (спецификация материалов)' }, labels: { t: 'Этикетки' } };
// Отрезок на «Сварке» рисунком: ус 45° — трапеция, 90° — прямоугольник, V — с вырезом
const PC_SHAPE = { 45: '9,1 91,1 99,23 1,23', 90: '1,1 99,1 99,23 1,23', V: '1,1 99,1 93,12 99,23 1,23 7,12',
  // торцы с разными углами (стойка рамы на пороге: верх 45°, низ 90°)
  '45/90': '9,1 99,1 99,23 1,23', '90/45': '1,1 91,1 99,23 1,23' };
// Старые ссылки → вкладка: шаги до версии 91 (?step=docs&doc=weld) и ещё более старые ?tab=…
const OLD_DOC = { weld: 'weld', hw: 'hw', glass: 'glass', mesh: 'mesh', mqcut: 'mesh', labels: 'labels' };
const OLD_TAB = { board: 'shop', summary: 'blank', cutting: 'cut', kit: 'kit', weld: 'weld', hardware: 'hw', glazing: 'glass', mosquito: 'mesh', labels: 'labels' };
const BOARD_HINT = 'Отметки в ячейках — этап одного изделия. Заголовок этапа и ✓✓ — массовые действия с подтверждением.';
// Условные обозначения эскиза отверстий: на экране — по кнопке «обозначения», в печати — всегда
const DRILL_LEGEND = 'на эскизе: ▭ №1 в фальце, ▬ наружу, ▮ в наплаве / через импост, ○ Ø6; пунктир — с другой стороны; число — мм от угла; подкладки ■ несущие, ▨ дистанционные';
// Свёрнутые на экране разделы документов (в печати раскрыты всегда) — запоминаются в браузере
const FOLD_KEY = 'jv.folds';
// Вкладки, убранные из пакета печати, — запоминаются в браузере
const PACK_KEY = 'jv.pack.tabs.off';
// Рамки стеклопакетов во вкладке «Стекло» скрыты (стеклопакеты покупают готовыми) — запоминается в браузере
const IGU_KEY = 'jv.igu.off';
// Фурнитура: подсказки у заголовков столбцов (в печати — сноской под таблицей)
const HW_NOTE = {
  handle: 'Окно — середина створки, дверь — ≈1000 мм от низа створки',
  kit: 'Доп. прижимы и комплектация — в документе «Комплектация»',
};
/** Длина контура SVG-пути (мм): периметр фигурного стеклопакета. */
const pathLen = (d) => { try { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return p.getTotalLength(); } catch (e) { return 0; } };
const readLs = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch (e) { return def; } };
const JV = Symbol('jobView');
/** Упаковка заказа коротко (заказ дилера): «РАСТАХ. · ЗАПАК.»; «не растахозивать / не запакетить» — не пишем. */
export const packShort = (o) => [+o?.glaze_sash === 1 && 'РАСТАХ.', +o?.glaze_fixed === 1 && 'ЗАПАК.'].filter(Boolean).join(' · ');

/**
 * Один документ задания (Наряд, Сварка, Фурнитура, Остекление, Сетки, Комплектация, Этикетки) — лист с шапкой для печати.
 * Данные и помощники — от страницы задания (provide/inject). pack — печатается пакетом: у «Сеток» без карт,
 * которые уже есть в карте раскроя профиля (разделы «Москитная система» и «Полотно сеток»).
 */
const JobDoc = {
  name: 'JobDoc',
  components: { WindowDrawing, JobLabels, MeshSketch },
  /** titled — заголовок документа на экране (на странице «Документы» их несколько подряд). */
  props: { k: { type: String, required: true }, pack: { type: Boolean, default: false }, titled: { type: Boolean, default: false } },
  setup() { return inject(JV); },
  template: `
    <article class="sheet jv-sheet jv-doc" :class="'jv-doc--' + k">
      <!-- Шапка документа — только в печати: на экране номер, срок и заказы уже в шапке страницы -->
      <header class="sheet__head">
        <div><b>{{ sheets.company.company_name }}</b><br><small>{{ sheets.company.company_phone }}</small></div>
        <div class="sheet__title">{{ DOCS[k].t }}<br><small>Задание {{ job.number }} · {{ date(sheets.date) }}<template v-if="job.due_date"> · срок {{ date(job.due_date) }}</template></small></div>
        <div class="r small">Заказы: {{ job.orders.map((o) => o.number + (packShort(o) ? ' (' + packShort(o) + ')' : '')).join(', ') }}</div>
        <!-- Заказчик и адрес — как в шапке листов RasKon -->
        <div v-if="k !== 'labels'" class="sheet__who">Заказчик: {{ job.orders.map((o) => [o.number, o.client_name, (sheets.products.find((p) => p.order_number === o.number) || {}).address].filter(Boolean).join(' · ')).join('; ') }}</div>
      </header>
      <h3 v-if="titled" class="jv-doc__t no-print">{{ DOCS[k].t }}</h3>
      <ul v-if="sheets.errors.length && k !== 'labels'" class="warnings"><li v-for="e in sheets.errors" :key="e">⚠ {{ e }}</li></ul>

      <!-- Наряд: все изделия — эскиз с размерами (щелчок — крупнее), свойства столбиком: подпись слева, значение справа -->
      <template v-if="k === 'naryad'">
        <div v-for="p in sheets.products" :key="p.mark" class="sheet-item" :class="{ 'is-zoom': zoom === p.mark }">
          <div class="sheet-item__drawing" :title="zoom === p.mark ? 'Щёлкните — уменьшить' : 'Щёлкните — крупнее'" @click="zoomTo(p.mark)"><window-drawing :geometry="p.geometry" big-dims/></div>
          <div>
            <h3><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }} <small class="muted">× {{ p.qty }} шт</small>
              <span v-if="meshesOf(p.mark).length" class="jv-meshtag" :title="'Москитные сетки: ' + meshesOf(p.mark).length + ' на изделие — вкладка «Сетки»'">сетка{{ meshesOf(p.mark).length > 1 ? ' ×' + meshesOf(p.mark).length : '' }}</span></h3>
            <dl class="jv-specs"><template v-for="(label, dk) in DESC" :key="dk"><template v-if="p.description[dk]"><dt>{{ label }}</dt><dd>{{ p.description[dk] }}</dd></template></template>
              <template v-if="p.geometry?.item !== 'glass'"><dt>Москитная сетка</dt>
                <dd v-if="meshesOf(p.mark).length" class="jv-specs__mesh"><template v-for="(m, j) in meshesOf(p.mark)" :key="j">{{ j ? ' · ' : '' }}<b>{{ m.n ? 'С' + m.n : 'сетка' }}</b> — {{ m.w }}×{{ m.h }}, {{ m.place === 'in' ? 'внутри' : 'снаружи' }}</template></dd>
                <dd v-else class="muted">нет</dd></template>
              <template v-if="p.client"><dt>Клиент</dt><dd>{{ p.client }} · заказ {{ p.order_number }}</dd></template>
              <template v-if="p.packing"><dt>Упаковка</dt><dd class="jv-specs__pack">{{ p.packing }}</dd></template></dl>
            <ul v-if="p.warnings.length" class="warnings"><li v-for="w in p.warnings" :key="w">⚠ {{ w }}</li></ul>
          </div>
        </div>
      </template>

      <!-- Сварка и сборка: по изделию — эскиз с размерами и отрезки рисунками (ус 45° — трапеция, 90° — прямо); штапик и сетки — отдельно -->
      <template v-if="k === 'weld'">
        <div v-for="p in sheets.products" :key="p.mark" class="sheet-item sheet-item--weld" :class="{ 'is-zoom': zoom === p.mark }">
          <div class="sheet-item__drawing" :title="zoom === p.mark ? 'Щёлкните — уменьшить' : 'Щёлкните — крупнее'" @click="zoomTo(p.mark)"><window-drawing :geometry="p.geometry" big-dims/></div>
          <div>
            <h3><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }} · {{ p.geometry.width }}×{{ p.geometry.height }} <small class="muted">× {{ p.qty }} шт</small></h3>
            <template v-if="p.geometry.shape && p.geometry.shape.frame_sides">
              <p class="small"><b>Фигурная рама ({{ shapeName(p.geometry.shape.type) }})</b> — стороны по наружному контуру, от левого нижнего угла по часовой. Угол реза на каждом торце — половина угла в вершине.</p>
              <table class="table table--dense sheet-table shape-sides">
                <thead><tr><th>Сторона</th><th class="c">Длина (наруж.)</th><th class="c">Угол в начале</th><th class="c">Рез в начале</th><th class="c">Угол в конце</th><th class="c">Рез в конце</th></tr></thead>
                <tbody><tr v-for="s in p.geometry.shape.frame_sides" :key="s.n">
                  <td><b>{{ s.n }}</b>{{ s.arc ? ' · дуга R ' + s.r : '' }}</td><td class="c"><b>{{ s.len }}</b></td>
                  <td class="c">{{ s.corner1 }}°</td><td class="c"><b>{{ s.cut1 }}°</b></td><td class="c">{{ s.corner2 }}°</td><td class="c"><b>{{ s.cut2 }}°</b></td>
                </tr></tbody>
              </table>
            </template>
            <!-- Элемент — строкой: отрезки рисунком с длиной; под ним — сколько (на все изделия позиции) и какие стороны -->
            <div class="jw">
              <div v-for="g in weldGroups(p)" :key="g.key" class="jw__row" :class="{ 'jw__row--reinf': g.reinf }">
                <span class="jw__t">{{ g.t }}<small>{{ g.sku }}</small></span>
                <span class="jw__pcs">
                  <span v-for="(b, i) in g.items" :key="i" class="jw-pc" :title="g.t + ': ' + b.len + ' мм, рез ' + (b.angle === 'V' ? 'V' : b.angle + '°') + ', ' + b.n + ' шт на изделие' + (b.sides ? ' (' + b.sides + ')' : '')">
                    <span class="jw-pc__bar"><svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><polygon :points="PC_SHAPE[b.angle] || PC_SHAPE[90]"/></svg><b>{{ b.len }}</b></span>
                    <small><b>×{{ b.n * p.qty }}</b>{{ (b.sides ? ' ' + b.sides : '') + (b.angle !== 45 && b.angle !== '45' ? ' · ' + (b.angle === 'V' ? 'V' : b.angle + '°') : '') }}</small>
                  </span>
                </span>
              </div>
            </div>
            <p class="small jw__joints"><b>Стыки:</b> <template v-for="(j, ji) in p.joints.filter((x) => !x.code.startsWith('bar_'))" :key="j.code">{{ ji ? ' · ' : '' }}{{ j.name }} ({{ j.method }}) ×{{ j.count }}</template></p>
            <!-- Отверстия и подкладки — только если в изделии включены «Отверстия» -->
            <template v-if="(p.geometry.drill || []).length">
              <h4 class="drill-title jv-fold" :class="{ 'is-open': folds.legend }">Отверстия и подкладки
                <a class="drill-doc no-print" :href="DRILL_DOC" target="_blank" rel="noopener" title="Выписка из каталога PROPLEX 2024: схемы отверстий и подкладок">📄 Каталог</a>
                <button type="button" class="jv-legend-btn no-print" :aria-expanded="!!folds.legend" :title="folds.legend ? 'Скрыть условные обозначения' : 'Условные обозначения — ' + DRILL_LEGEND" @click="toggleFold('legend')">обозначения</button>
                <small class="muted jv-fold__body">— {{ DRILL_LEGEND }}</small></h4>
              <table class="table table--dense sheet-table drill-table">
                <thead><tr><th>Элемент</th><th>Где</th><th>Отверстие</th><th class="c">Шт</th><th>Сторона</th><th>От угла</th><th>На профиле (от края)</th><th class="no-print">Стр.</th></tr></thead>
                <tbody><tr v-for="(d, i) in p.geometry.drill" :key="i" :class="{ 'drill-row--pk': d.page === 54 }">
                  <td><b>{{ d.el }}</b></td><td>{{ d.where }}</td>
                  <template v-if="d.hole">
                    <td>{{ d.hole }}</td><td class="c"><b>{{ d.n }}</b></td><td class="small">{{ d.side }}</td><td class="small">{{ d.corner }}</td><td class="small">{{ d.edge }}</td>
                    <td class="no-print"><a :href="drillDocPage(d.page)" target="_blank" rel="noopener" :title="'Каталог, стр. ' + d.page">{{ d.page }}</a><template v-if="d.page2"> · <a :href="drillDocPage(d.page2)" target="_blank" rel="noopener" :title="'Каталог, стр. ' + d.page2">{{ d.page2 }}</a></template></td>
                  </template>
                  <td v-else colspan="6" class="small">{{ d.what }}</td>
                </tr></tbody>
              </table>
            </template>
          </div>
        </div>
      </template>

      <!-- Фурнитура: по створкам -->
      <template v-if="k === 'hw'">
        <table class="table table--dense sheet-table">
          <thead><tr><th>Изделие</th><th>Створка</th><th>Тип</th><th class="c">Ш × В</th><th>Петли</th><th>Ручка</th><th class="c jv-tip" :title="HW_NOTE.handle">Высота ручки</th><th class="jv-tip" :title="HW_NOTE.kit">Фурнитура</th><th class="c">Шт</th></tr></thead>
          <tbody>
            <template v-for="p in sheets.products" :key="p.mark">
              <tr v-for="s in p.sashes" :key="p.mark + s.n">
                <td><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }}</td>
                <td><b>{{ s.door ? 'Д' : 'С' }}{{ s.n }}</b></td><td>{{ s.label }}</td>
                <td class="c"><b>{{ s.w }} × {{ s.h }}</b></td><td>{{ s.hinge }}<template v-if="s.hinges"> · {{ s.hinges }} шт</template></td>
                <td>{{ s.handle }}</td><td class="c">{{ s.handle_h ? s.handle_h + ' мм от низа' : '—' }}</td>
                <td class="small">{{ s.hardware }}</td><td class="c">{{ p.qty }}</td>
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

      <!-- Остекление: по формулам — вид стекла крупно и цветом (бронза, энергосберегающее…), чтобы в цеху не перепутали; штапик — ниже -->
      <template v-if="k === 'glass'">
        <table class="table table--dense sheet-table jv-gl">
          <thead><tr><th class="c">№</th><th class="c">Ширина</th><th class="c">Высота</th><th class="c">Кол-во</th><th class="c" title="Периметр одного стеклопакета, м">Периметр, м</th>
            <th class="c" title="Площадь одного стеклопакета, м²">Площадь 1 шт, м²</th><th class="c">Площадь, м²</th><th>Изделие / ячейка</th></tr></thead>
          <tbody v-for="gr in glassGroups" :key="gr.key">
            <tr class="jv-gl__h"><td colspan="8"><span class="gl-tag" :class="'gl-tag--' + gr.type">{{ gr.typeT }}</span> <b class="jv-gl__f">{{ gr.title }}</b> <span class="muted">· {{ gr.qty }} шт · {{ num(gr.area, 3) }} м²</span></td></tr>
            <tr v-for="g in gr.items" :key="g.i"><td class="c">{{ g.i }}</td><td class="c"><b>{{ g.w }}</b></td><td class="c"><b>{{ g.h }}</b></td><td class="c">{{ g.qty }}</td>
              <td class="c">{{ num(g.perim, 3) }}</td><td class="c">{{ num(g.area1, 3) }}</td><td class="c">{{ num(g.area1 * g.qty, 3) }}</td>
              <td class="small"><svg v-if="g.contour || g.bars" class="gl-mini" :viewBox="'-10 -10 ' + (+g.w + 20) + ' ' + (+g.h + 20)" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                  <path v-if="g.contour" :d="g.contour" class="gl-mini__g"/><rect v-else :width="g.w" :height="g.h" class="gl-mini__g"/>
                  <template v-if="g.bars"><line v-for="(x, k) in g.bars.v_pos" :key="'v' + k" :x1="x" :y1="g.bars.v_seg ? g.bars.v_seg[k][0] : 0" :x2="x" :y2="g.bars.v_seg ? g.bars.v_seg[k][1] : g.h" :stroke="g.bars.hex" class="gl-mini__b"/>
                    <line v-for="(y, k) in g.bars.h_pos" :key="'h' + k" :x1="g.bars.h_seg ? g.bars.h_seg[k][0] : 0" :y1="y" :x2="g.bars.h_seg ? g.bars.h_seg[k][1] : g.w" :y2="y" :stroke="g.bars.hex" class="gl-mini__b"/></template></svg>
                {{ g.marks.join('; ') }}<div v-if="g.shape_note" class="shape-note">▱ фигурный — {{ g.shape_note }}<span class="muted"> (ширина × высота — габарит)</span></div>
                <div v-if="g.bars" class="bars-note">▦ {{ g.bars.text }}</div></td></tr>
          </tbody>
          <tfoot v-if="glassGroups.length"><tr class="jv-gl__tot"><td colspan="3">Итого</td><td class="c"><b>{{ glassTotal.qty }}</b></td><td class="c"><b>{{ num(glassTotal.perim, 3) }}</b></td><td></td>
            <td class="c"><b>{{ num(glassTotal.area, 3) }}</b></td><td></td></tr></tfoot>
        </table>
        <!-- Штапик: на экране свёрнут (щелчок по заголовку раскрывает), в печати — всегда -->
        <section class="jv-fold" :class="{ 'is-open': folds.bead }">
          <h4><button type="button" class="jv-fold__btn" :aria-expanded="!!folds.bead" :title="folds.bead ? 'Свернуть' : 'Показать длины штапика по изделиям'" @click="toggleFold('bead')">Штапик по изделиям</button> <small
              v-if="!folds.bead" class="muted no-print">— {{ sheets.products.length }} изд.</small></h4>
          <table class="table table--dense sheet-table jv-fold__body">
            <thead><tr><th>Изделие</th><th>Штапик: длины, мм</th><th class="c">Шт</th></tr></thead>
            <tbody><tr v-for="p in sheets.products" :key="p.mark">
              <td><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }}</td>
              <td class="small">{{ p.bars.filter((b) => b.label.startsWith('Штапик')).map((b) => b.len).join(', ') }}</td>
              <td class="c">{{ p.qty }}</td>
            </tr></tbody>
          </table>
        </section>
      </template>

      <!-- Москитные сетки: каждая сетка рисунком с размерами (одинаковые — одной карточкой), справа — что нарезать из профиля
           (прямой рез 90°), кусок полотна и комплект на сетку; ниже — итоги. Карта хлыстов профиля — в «Раскрое профиля» -->
      <template v-if="k === 'mesh'">
        <p v-if="!(sheets.meshes || []).length" class="muted">В задании нет москитных сеток.</p>
        <template v-else>
          <ul v-if="mqWarn.length" class="warnings"><li v-for="w in mqWarn" :key="w">⚠ {{ w }}</li></ul>
          <div class="jv-mqc-list">
            <section v-for="(m, i) in meshCards" :key="i" class="jv-mqc">
              <div class="jv-mqc__pic"><mesh-sketch :w="+m.w" :h="+m.h" :frame-w="+m.frame_w || 25" :cross="+m.cross || 0" :cross-len="+m.cross_len || 0"
                  :cut-w="m.cut ? +m.cut.w : 0" :cut-h="m.cut ? +m.cut.h : 0" :handles="m.handles ?? 2"/></div>
              <div class="jv-mqc__info">
                <header class="jv-mqc__head">
                  <b class="jv-mqc__size">{{ m.w }} × {{ m.h }}</b>
                  <span class="jv-mqc__qty">× {{ m.qty }} шт</span>
                  <span class="mesh-place" :class="'mesh-place--' + m.place">{{ m.place === 'in' ? 'внутри' : 'снаружи' }}</span>
                  <label class="jv-mqc__done no-print" title="Отметка для себя: сетка готова"><input type="checkbox"> готово</label>
                </header>
                <p class="jv-mqc__where">
                  <template v-for="(x, j) in m.where" :key="j">{{ j ? ', ' : '' }}<span class="mark" :style="{ background: color(x.mark) }">{{ x.mark }}</span>{{ x.n ? ' С' + x.n : '' }}<small v-if="x.qty > 1"> ×{{ x.qty }}</small></template>
                  <small class="muted"> · {{ m.system }}{{ m.color ? ' · ' + m.color : '' }}</small></p>
                <table class="jv-mqc__t">
                  <tbody>
                    <tr class="jv-mqc__sec"><th colspan="3">Профиль {{ m.sku || 'рамки' }} — нарезать <small>рез 90°</small></th></tr>
                    <template v-if="m.cut">
                      <tr><td>горизонталь</td><td class="c"><b>{{ m.cut.w }}</b> мм</td><td class="c">× <b>{{ 2 * m.qty }}</b></td></tr>
                      <tr><td>вертикаль</td><td class="c"><b>{{ m.cut.h }}</b> мм</td><td class="c">× <b>{{ 2 * m.qty }}</b></td></tr>
                      <tr v-if="+m.cross"><td>поперечина</td><td class="c"><b>{{ m.cross_len }}</b> мм</td><td class="c">× <b>{{ m.qty }}</b></td></tr>
                    </template>
                    <tr v-else><td colspan="3" class="muted small">нет профиля рамки в москитной системе</td></tr>
                    <tr class="jv-mqc__sec"><th colspan="3">Полотно{{ m.mesh ? ' — ' + m.mesh : '' }}</th></tr>
                    <tr v-if="m.cloth_w"><td>кусок</td><td class="c"><b>{{ m.cloth_w }} × {{ m.cloth_h }}</b> мм</td><td class="c">× <b>{{ m.qty }}</b></td></tr>
                    <tr v-else><td colspan="3" class="muted small">размер куска не задан</td></tr>
                    <template v-if="(m.kit || []).length">
                      <tr class="jv-mqc__sec"><th colspan="3">Комплект <small>на сетку · всего</small></th></tr>
                      <tr v-for="(x, j) in m.kit" :key="'k' + j"><td>{{ kitName(x.name) }}<small v-if="x.sku" class="jv-mqc__sku">{{ x.sku }}</small></td>
                        <td class="c"><b>{{ num(x.qty, x.unit === 'м' ? 2 : 0) }}</b> {{ x.unit }}</td><td class="c">{{ num(x.qty * m.qty, x.unit === 'м' ? 2 : 0) }}</td></tr>
                    </template>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
          <p class="jv-total jv-mqc-total">Итого: <b>{{ meshTotal }}</b> шт — наружных <b>{{ meshCount('out') }}</b>, внутренних <b>{{ meshCount('in') }}</b>
            <template v-for="(a, i) in mosqArts" :key="'t' + i"> · профиль <b>{{ a.sku }}</b>{{ a.color ? ' ' + a.color : '' }} — хлыстов <b>{{ a.bars.reduce((n, b) => n + (b.count || 1), 0) }}</b> × {{ a.whip }} мм</template>
            <template v-if="mosqArts.length"> (карта хлыстов — в «Раскрое профиля»)</template></p>
          <section v-if="clothList.length" class="jv-mq-cloth">
            <h4>Полотно — нарезать всего</h4>
            <table class="table table--dense sheet-table">
              <thead><tr><th>Полотно</th><th class="c">Кусок, мм</th><th class="c">Шт</th></tr></thead>
              <tbody><tr v-for="(c, i) in clothList" :key="i"><td class="small">{{ i && clothList[i - 1].name === c.name ? '' : c.name }}</td><td class="c"><b>{{ c.w }} × {{ c.h }}</b></td><td class="c"><b>{{ c.qty }}</b></td></tr></tbody>
              <tfoot><tr><td colspan="3" class="jv-total">Кусков <b>{{ clothList.reduce((n, c) => n + c.qty, 0) }}</b> · кусок = рамка + припуск</td></tr></tfoot>
            </table>
          </section>
          <template v-if="mqKit.length">
            <h4>Комплектация сеток</h4>
            <table class="table table--dense sheet-table">
              <thead><tr><th>Артикул</th><th>Наименование</th><th class="c">На сетку</th><th class="c">Всего</th><th class="c">Ед.</th><th class="no-print c">Взято</th></tr></thead>
              <tbody><tr v-for="(x, i) in mqKit" :key="i">
                <td class="small">{{ x.sku }}</td><td>{{ x.name }}</td>
                <td class="c">{{ x.per != null ? num(x.per, x.unit === 'м' ? 2 : 0) : 'разное' }}</td>
                <td class="c"><b>{{ num(x.qty, x.unit === 'м' ? 2 : 0) }}</b></td><td class="c small">{{ x.unit }}</td>
                <td class="no-print c"><input type="checkbox"></td>
              </tr></tbody>
            </table>
          </template>
        </template>
      </template>

      <!-- Комплектация: крепёж, фурнитура, расходники на всё задание -->
      <template v-if="k === 'kit'">
        <!-- на экране группа — строкой-заголовком над своими позициями; в печати — столбцом (лист не растёт) -->
        <table class="table table--dense sheet-table">
          <thead><tr><th class="jv-print-only">Группа</th><th>Артикул</th><th>Наименование</th><th class="c">Кол-во</th><th class="c">Ед.</th><th class="no-print c">Выдано</th></tr></thead>
          <tbody v-for="g in kitGroups" :key="g.name">
            <tr class="jv-grp no-print"><td colspan="4">{{ g.name }} <span class="muted">· {{ g.items.length }} поз.</span></td><td></td></tr>
            <tr v-for="(x, i) in g.items" :key="i">
              <td class="small muted jv-print-only">{{ x.group }}</td><td>{{ x.sku }}</td><td>{{ x.name }}</td><td class="c"><b>{{ num(x.qty, x.unit === 'шт' || x.unit === 'компл' ? 0 : 2) }}</b></td><td class="c">{{ x.unit }}</td>
              <td class="no-print c"><input type="checkbox"></td>
            </tr>
          </tbody>
        </table>
      </template>

      <!-- Этикетки: отрезки, стеклопакеты, изделия, пачки — для термопринтера -->
      <job-labels v-if="k === 'labels'"/>
      <!-- Подвал листа в печати: подпись, предупреждение, время печати (номер страницы — в поле листа) -->
      <footer v-if="k !== 'labels'" class="sheet__foot jv-print-only">
        <span>Начальник производства: ____________________</span><b>Результаты расчётов требуют обязательной проверки</b><span>напечатано {{ new Date().toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) }}</span>
      </footer>
    </article>`,
};

export default {
  name: 'JobView',
  components: {
    WindowDrawing, Ico, JobDoc, JobBlank, JobCarts,
    // Раскрой профиля и стекла — те же страницы, встроенные во вкладку; модули грузятся при первом заходе на вкладку
    CuttingView: defineAsyncComponent(() => import('./CuttingView.js')),
    GlassCutView: defineAsyncComponent(() => import('./GlassCutView.js')),
    SpacerCutView: defineAsyncComponent(() => import('./SpacerCutView.js')),
  },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <div v-if="!job && !error" class="muted">Загрузка…</div>
    <template v-if="job">
      <!-- Шапка одной строкой: номер, ход работ, заказы, срок; справа — действия. Назад — вкладка «Задания в цех» вверху -->
      <header class="jv-bar prod-jobbar no-print" :class="'is-' + job.status">
        <router-link to="/jobs" class="prod-back" title="К списку заданий" aria-label="К списку заданий">←</router-link>
        <h2 class="jv-no" :title="'Задание ' + job.number + ' · создано ' + date(job.created_at)">{{ job.number }}<small v-if="job.title">{{ job.title }}</small></h2>
        <span class="prod-created" :title="'Создано ' + date(job.created_at) + ' ' + String(job.created_at||'').slice(11,16)">{{ date(job.created_at) }}</span>
        <span class="statline">
          <span class="jv-prog" :title="'Готовность задания ' + totalPct + '% — доля отмеченных этапов'"><span class="jv-st">{{ statuses[job.status] || job.status }}</span><span class="statline__bar"><i :style="{ width: totalPct + '%' }"></i></span><b class="statline__pct">{{ totalPct }}%</b></span>
          <span title="Изделий готово: все этапы пройдены"><b :class="{ 'is-ok': readyUnits > 0 && readyUnits === job.units.length }">{{ readyUnits }}</b> / <b>{{ job.units.length }}</b> готово</span>
        </span>
        <span v-if="job.orders.length" class="jv-ords">
          <router-link v-for="o in job.orders" :key="o.id" :to="'/orders/' + o.id" class="jv-ord" :title="'Заказ ' + o.number + (o.client_name ? ' — ' + o.client_name : '') + (o.packing ? '. Упаковка: ' + o.packing : '')">№{{ shortNo(o.number) }}<small v-if="o.client_name">{{ o.client_name }}</small><b v-if="packShort(o)" class="jv-pack">{{ packShort(o) }}</b></router-link>
        </span>
        <label v-if="canEdit" class="jv-due" :class="dueCls" :title="dueHint">срок<input type="date" :disabled="progressBusy || patchBusy" :value="job.due_date" @change="patch({ due_date: $event.target.value })"></label>
        <span v-else-if="job.due_date" class="jv-due" :class="dueCls" :title="dueHint">срок <b>{{ date(job.due_date) }}</b></span>
        <span class="jv-acts">
          <button v-if="canReady" type="button" class="btn btn--sm jv-ready" :disabled="readying || progressBusy || patchBusy" @click="ordersReady"
                  title="Все изделия прошли все этапы — перевести заказы из «В производстве» в «Готов к монтажу»">✓ Всё готово → «Готов к монтажу»</button>
          <button type="button" class="btn btn--ghost btn--sm" :title="'Печать открытой вкладки: ' + printWhat + ' (несколько документов сразу — «Пакет»)'" @click="print">🖨 Печать</button>
          <details v-if="canEdit" class="ov-dd ov-dd--end jv-more">
            <summary class="ov-ib" title="Ещё"><ico n="more"/></summary>
            <div class="ov-menu">
              <button type="button" class="is-danger" @click="closeDd($event); remove()"><ico n="trash"/>Удалить задание</button>
            </div>
          </details>
        </span>
      </header>

      <nav class="jtab prod-tabs no-print" aria-label="Разделы задания">
        <span ref="tabsEl" class="jtab__list" role="tablist">
          <span v-for="t in navTabs" :key="t.k" class="jtab__t" :class="{ 'is-cur': t.k === step, 'prod-tab-sep': ['carts','kit'].includes(t.k) }">
            <button type="button" role="tab" class="jtab__b" :aria-selected="t.k === step" :title="t.hint" @click="go(t.k)">{{ t.t }}<small v-if="t.sub" :class="t.subCls">{{ t.sub }}</small></button>
          </span>
        </span>
        <button type="button" class="btn btn--sm jtab__print" :disabled="!!preparing || !sheets" @click="$refs.packDialog.showModal()" aria-haspopup="dialog" title="Выбрать документы для пакетной печати">{{ preparing ? 'Готовим…' : '🖨 Пакет (' + packN + ')' }}</button>
      </nav>
      <dialog ref="packDialog" class="desk-modal prod-pack no-print" aria-label="Пакет печати" @click.self="$refs.packDialog.close()">
        <div><header><b>Пакет печати</b><button type="button" aria-label="Закрыть" @click="$refs.packDialog.close()">×</button></header>
          <div class="wk"><b>Комплект по участку</b>
            <nav class="wb-switch"><button type="button" v-for="[title,keys] in stations" :key="title" :disabled="!!preparing||!packTabs.some(t=>!t.empty&&(!keys||keys.includes(t.k)))" @click="pickStation(keys)">{{title}}</button></nav>
            <p>{{packTitles || 'Выберите документы'}} · A4</p>
            <small>Состав пакета запоминается на этом устройстве. Этикетки печатаются отдельно.</small>
          </div>
          <label v-for="t in packTabs" :key="t.k" class="prod-packrow"><input type="checkbox" :checked="t.on" :disabled="t.empty || !!preparing" @change="togglePack(t.k)">{{t.t}}<small v-if="t.empty">Нет данных</small></label>
          <button type="button" class="btn btn--sm" :disabled="!!preparing || !sheets || !packN" @click="$refs.packDialog.close(); printPack()">Печать ({{packN}})</button>
        </div>
      </dialog>

      <!-- Бланк «Задание в цех»: лист на изделие, как на бланках цеха -->
      <div v-if="seen.blank" v-show="step === 'blank'" class="jv-pane jv-pane--blank" :class="paneOut('blank')">
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <job-blank v-else :job="job" :sheets="sheets" :cart-plan="cartPlan"/>
        <ul v-if="sheets && sheets.errors.length" class="warnings"><li v-for="e in sheets.errors" :key="e">⚠ {{e}}</li></ul>
      </div>

      <!-- Раскрой профиля: страница «Раскрой», встроенная во вкладку (без выбора заказов, параметры свёрнуты) -->
      <div v-if="seen.cut" v-show="step === 'cut'" class="jv-pane jv-pane--cut" :class="paneOut('cut')">
        <p v-if="!canCut" class="jv-na no-print">Нет доступа к раскрою — нужно право «раскрой: смотреть».</p>
        <div v-else class="jv-embed"><button v-if="job.manual_rev&&canEdit" type="button" class="btn no-print" @click="resetManual">Вернуть автоматическую карту задания</button>
          <cutting-view :key="planKey" embedded :job-id="+job.id" @saved-plan="refreshPlan" :orders="orderIds" :job-opt="job.cut_opt" :can-save="canEdit" :pack="packing"
            @busy="ready.cut = false" @ready="ready.cut = true" @save-opt="saveCutOpt"/></div>
      </div>

      <!-- Сварка и сборка -->
      <!-- Карта сортировки: план ячеек, без изменения технологического раскроя -->
      <div v-if="seen.carts" v-show="step === 'carts'" class="jv-pane jv-pane--carts" :class="paneOut('carts')">
        <p v-if="!sheets" class="muted no-print">{{sheetsBusy?'Формируем карту…':'Нет данных'}}</p>
        <job-carts v-else :job="job" :plan="cartPlan" :errors="sheets.errors" :can-edit="canEdit" :busy="patchBusy||progressBusy"
          @save="cells=>patch({cart_cells:cells})" @labels="labelsForCart"/>
      </div>

      <div v-if="seen.weld" v-show="step === 'weld'" class="jv-pane jv-pane--weld" :class="paneOut('weld')">
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <job-doc v-else k="weld"/>
      </div>

      <!-- Фурнитура по створкам -->
      <div v-if="seen.hw" v-show="step === 'hw'" class="jv-pane jv-pane--hw" :class="paneOut('hw')">
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <job-doc v-else k="hw"/>
      </div>

      <!-- Стекло: стеклопакеты по видам стекла и штапик, ниже — раскрой стекла по листам (если есть что резать) -->
      <div v-if="seen.glass" v-show="step === 'glass'" class="jv-pane jv-pane--glass" :class="paneOut('glass')">
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <template v-else>
          <job-doc k="glass"/>
          <template v-if="glassNeed">
            <h3 class="jv-sub no-print">Раскрой стекла по листам</h3>
            <p v-if="!canCut" class="jv-na no-print">Нет доступа к раскрою — нужно право «раскрой: смотреть».</p>
            <div v-else class="jv-embed"><glass-cut-view embedded :orders="orderIds" @busy="ready.glass = false" @ready="ready.glass = true"/></div>
          </template>
          <p v-else class="jv-na no-print">Стекло резать не нужно: в задании нет стёкол для резки{{ panelsN ? ' — только панели (' + panelsN + ' шт)' : '' }}.</p>
          <!-- Рамки стеклопакетов своего производства: раскрой спейсера пачками, рамки для сборки, расход. Скрыли — не считается и не печатается -->
          <template v-if="iguNeed">
            <h3 class="jv-sub jv-sub--igu no-print">Рамки стеклопакетов
              <button type="button" class="btn btn--ghost btn--xs" :aria-expanded="!iguOff" @click="toggleIgu">{{ iguOff ? 'Показать' : 'Скрыть' }}</button>
              <small class="muted">{{ iguOff ? 'скрыто — если стеклопакеты покупаете готовыми; в печать не идёт' : 'раскрой спейсера пачками, рамки для сборки, бутил, тиокол, сито' }}</small></h3>
            <p v-if="!canCut && !iguOff" class="jv-na no-print">Нет доступа к раскрою — нужно право «раскрой: смотреть».</p>
            <div v-else-if="canCut && !iguOff" class="jv-embed"><spacer-cut-view embedded :orders="orderIds" :pack="packing" @busy="ready.igu = false" @ready="ready.igu = true"/></div>
          </template>
        </template>
      </div>

      <!-- Москитные сетки: что нарезать — профиль и полотно; комплектация -->
      <div v-if="seen.mesh" v-show="step === 'mesh'" class="jv-pane jv-pane--mesh" :class="paneOut('mesh')">
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <job-doc v-else k="mesh"/>
      </div>

      <!-- Материалы: спецификация задания; заказ поставщикам — в «Снабжении», списание со склада — здесь -->
      <div v-if="seen.kit" v-show="step === 'kit'" class="jv-pane jv-pane--kit" :class="paneOut('kit')">
        <div class="jv-kitbar no-print">
          <span v-if="poRows.length" class="jv-po"><span class="muted">Поставщикам:</span>
            <span v-for="r in poRows" :key="r.id" class="jv-po__i" :class="{ 'is-ok': r.po }" :title="r.po ? 'Заказы поставщикам: ' + r.po : 'Для этого заказа ещё нет заказа поставщику'">№{{ r.no }} — {{ r.po || 'не заказано' }}</span></span>
          <span v-else class="muted small">Спецификация материалов задания. Заказ поставщикам — в «Снабжении»: там же остатки склада.</span>
          <span class="jv-kitbar__acts">
            <router-link v-if="canPurchase" class="btn btn--sm" :to="purchaseLink"
                         title="Снабжение: потребность заказов этого задания, остатки склада и заказ поставщикам">Заказать в «Снабжении» →</router-link>
            <button v-if="!job.issued_at && canIssue" type="button" class="btn btn--ghost btn--sm" :disabled="issuing" @click="issue(false)"
                    title="Списать со склада профиль (хлыстами по раскрою), армирование, фурнитуру, уплотнители и расходники этого задания">Списать материалы</button>
            <span v-else-if="job.issued_at" class="jstep-ok" :title="'Материалы списаны со склада ' + job.issued_at">✓ списано {{ dm(job.issued_at) }}</span>
          </span>
        </div>
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <job-doc v-else k="kit"/>
      </div>

      <!-- Этикетки: на принтер этикеток своим окном печати (в пакет A4 не входят) -->
      <div v-if="seen.labels" v-show="step === 'labels'" class="jv-pane jv-pane--labels">
        <p v-if="!sheets" class="muted no-print">{{ sheetsBusy ? 'Формируем документы…' : '' }}</p>
        <job-doc v-else k="labels"/>
      </div>

      <!-- Цех: доска выполнения; отмечать могут только «Задания в цех» и «Отметки в цеху» -->
      <div v-if="seen.shop" v-show="step === 'shop'" class="jv-pane jv-pane--shop">
      <section class="card jv-board prod-board" :aria-busy="progressBusy" :class="{ 'is-ro': !canTick, 'jv-board--many': job.stages.length > 8 }">
        <div class="prod-boardbar no-print">
          <span class="prod-boardcount"><b>{{visibleUnits.length}}</b> из {{job.units.length}} изделий <small v-if="progressBusy" role="status">Сохранение…</small></span>
          <label class="prod-boardmode"><select v-model="boardMode" aria-label="Готовность изделия"><option value="all">Все изделия</option><option value="open">Незавершённые</option><option value="done">Готовые</option></select></label>
          <input type="search" v-model.trim="boardQuery" placeholder="Номер, название, размер" aria-label="Поиск изделий">
          <button type="button" class="desk-clear" :disabled="!boardFiltered" :class="{ 'prod-hidden': !boardFiltered }" title="Сбросить поиск и фильтр" aria-label="Сбросить поиск и фильтр" @click="boardQuery='';boardMode='all'">×</button>
        </div>
        <div class="table-wrap">
          <table class="table board">
            <thead><tr>
              <th class="jv-unit" :title="canTick ? BOARD_HINT : ''">Изделие<span v-if="canTick" class="jv-q no-print">?</span></th>
              <th v-for="s in job.stages" :key="s.code" class="board__stage" :title="s.hint">
                <button v-if="canTick" type="button" class="prod-stage" :disabled="progressBusy || patchBusy || boardFiltered || !job.units.length" :title="boardFiltered ? 'Снимите фильтр для массовой отметки' : 'Отметить или снять этап у всех изделий (с подтверждением)'" @click="toggleStage(s.code)">{{s.name}}<small :class="{ 'is-ok': stageDone(s.code) === job.units.length }">{{ stageDone(s.code) }}/{{ job.units.length }}</small></button>
                <template v-else><span>{{s.name}}</span><small>{{stageDone(s.code)}}/{{job.units.length}}</small></template></th>
              <th class="jv-done" title="Готовность изделия">Готово</th>
            </tr></thead>
            <tbody>
              <!-- v-memo: щелчок по отметке перерисовывает только свою строку (на заданиях в сотни изделий — без задержки) -->
              <tr v-for="u in job.units" :key="u.mark" v-show="visibleMarks.has(u.mark)" v-memo="[rowSig(u.mark), boardSig, visibleMarks.has(u.mark), progressBusy, patchBusy]" :class="{ 'is-ready': unitPct(u) === 100 }">
                <td class="jv-unit" :title="unitLine(u)"><div class="jv-unit__in"><span class="mark" :style="{ background: color(u.base) }">{{ u.mark }}</span> <b>{{ u.name }}</b><span class="muted"><template v-if="u.size"> · {{ u.size }}</template><template v-if="u.client && !oneClient"> · {{ u.client }}</template></span></div></td>
                <td v-for="s in job.stages" :key="s.code" class="board__cell" :title="doneAt(u.mark, s.code) ? 'Выполнено ' + doneAt(u.mark, s.code) : 'Не выполнено'">
                  <button v-if="canTick" type="button" class="tick" :class="{ 'is-on': !!doneAt(u.mark, s.code) }" :aria-pressed="!!doneAt(u.mark,s.code)" :aria-label="u.mark + ': ' + s.name" :disabled="progressBusy || patchBusy" @click="toggle(u.mark,s.code)">✓</button>
                  <span v-else class="tick" :class="{ 'is-on': !!doneAt(u.mark, s.code) }">✓</span>
                </td>
                <td class="jv-done"><b>{{ unitPct(u) }}%</b><button v-if="canTick" type="button" class="jv-all no-print" :disabled="progressBusy || patchBusy" :title="unitPct(u) < 100 ? 'Отметить все этапы изделия' : 'Снять все отметки изделия'" @click="toggleAll(u)">✓✓</button></td>
              </tr>
              <tr v-if="!visibleUnits.length" class="no-print"><td :colspan="job.stages.length+2" class="muted">Изделий не найдено</td></tr>
            </tbody>
          </table>
        </div>
      </section>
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
    // Вкладка — из адреса (?step=); старые ссылки (?step=docs&doc=…, ?tab=…) — на нужную вкладку, адрес поправить (fix)
    function fromQuery(q) {
      if (q.step === 'compose' || q.tab === 'compose') return {step: 'blank', fix: true};
      if (TAB_KEYS.includes(q.step)) return { step: q.step, fix: q.doc != null || q.tab != null };
      if (q.step === 'docs') return { step: OLD_DOC[q.doc] || 'weld', fix: true };
      const o = OLD_TAB[q.tab];
      return o ? { step: o, fix: true } : null;
    }
    const q0 = fromQuery(route.query);
    const step = ref(q0?.step || '');
    let dead = false;
    // Вкладки показываются при первом заходе и дальше остаются (раскрой не пересчитывается при каждом переключении)
    const seen = reactive(Object.fromEntries(TAB_KEYS.map((k) => [k, false])));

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
    const boardQuery = ref(''), boardMode = ref('all'), progressBusy = ref(false), patchBusy = ref(false);
    const boardFiltered = computed(() => !!boardQuery.value || boardMode.value !== 'all');
    const visibleUnits = computed(() => (job.value?.units || []).filter(u => boardUnitMatches(unitLine(u), unitPct(u), boardQuery.value, boardMode.value)));
    const visibleMarks = computed(() => new Set(visibleUnits.value.map(u=>u.mark)));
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
        // вкладка из адреса — показать; не задана — «Задания в цех» по умолчанию — бланк
        if (!step.value) show('blank');
        else if (!seen[step.value]) show(step.value);
      } catch (e) { error.value = e.message; }
    }
    // Документы задания (изделия, стёкла, комплектация, сетки, раскрой) — сразу за заданием: по ним видно, каких вкладок нет
    const sheetsBusy = ref(false);
    async function loadSheets() {
      sheetsBusy.value = true;
      try { sheets.value = (await api.jobSheets(id)).data; } catch (e) { error.value = e.message; } finally { sheetsBusy.value = false; }
    }
    async function setProgress(marks, stage, done) {
      if (!canTick.value || progressBusy.value || patchBusy.value || !marks.length) return;
      progressBusy.value = true; error.value = '';
      try { apply(await api.jobProgress(id, { marks, stage, done })); } catch (e) { error.value = e.message; }
      finally { progressBusy.value = false; }
    }
    const toggle = (mark, stage) => setProgress([mark], stage, !doneAt(mark, stage));
    function toggleStage(code) {
      if (boardFiltered.value || progressBusy.value || patchBusy.value) return;
      const done = stageDone(code) < job.value.units.length;
      const name = job.value.stages.find(s=>s.code===code)?.name || code;
      if (window.confirm((done ? 'Отметить' : 'Снять отметку') + ' «' + name + '» у всех ' + job.value.units.length + ' изделий?'))
        return setProgress(job.value.units.map(u=>u.mark), code, done);
    }
    function toggleAll(u) {
      if (progressBusy.value || patchBusy.value) return;
      const done = unitPct(u) < 100;
      if (window.confirm((done ? 'Отметить' : 'Снять отметки') + ' всех этапов изделия ' + u.mark + '?')) return setProgress([u.mark], '*', done);
    }
    async function patch(data) {
      if (patchBusy.value || progressBusy.value) return;
      patchBusy.value = true;
      try { apply(await api.updateJob(id, data)); } catch (e) {
        error.value = e.message;
        job.value = { ...job.value }; // вернуть в поле прежнее значение
      } finally { patchBusy.value = false; }
    }

    // ----- Вкладки: что показать, переходы, адрес -----
    const canCut = computed(() => can('cutting', 'cutting.view'));
    const canPurchase = computed(() => can('purchase', 'purchase.view'));
    const warnN = computed(() => (sheets.value ? sheets.value.errors.length + sheets.value.products.reduce((n, p) => n + (p.warnings || []).length, 0) : 0));
    // Стекло режем, только если есть стёкла (панели не режутся)
    const glassNeed = computed(() => !!sheets.value && sheets.value.glass.some((g) => (g.kind || 'glass') !== 'panel'));
    const panelsN = computed(() => (sheets.value?.glass || []).filter((g) => g.kind === 'panel').reduce((n, g) => n + (+g.qty || 0), 0));
    /** Документ вкладки пустой — в пакет не идёт (нет сеток, нет створок…); вкладки без своего документа (этикетки, цех) — не пустые. */
    function tabEmpty(k) {
      const s = sheets.value;
      if (!s) return false;
      if (k === 'cut') return !canCut.value || !(s.cutting?.articles || []).length;
      if (k === 'hw') return !s.products.some((p) => p.sashes.length);
      if (k === 'glass') return !s.glass.length;
      if (k === 'mesh') return !(s.meshes || []).length;
      if (k === 'kit') return !s.kit.length;
      if (k === 'blank' || k === 'weld' || k === 'carts') return !s.products.length;
      return false;
    }
    /** Короткая пометка у вкладки: замечания, «нет доступа», «списано», сколько изделий готово в цеху. */
    function tabSub(k) {
      const s = sheets.value, j = job.value;
      if (k === 'blank' && warnN.value) return ['⚠ ' + warnN.value, 'is-warn'];
      if (k === 'cut') {
        if (!canCut.value) return ['нет доступа', ''];
        const errs = (s?.cutting?.errors || []).length;
        return errs ? ['⚠ ' + errs, 'is-warn'] : ['', ''];
      }
      if (k === 'mesh' && s) { const n = (s.meshes || []).reduce((t, m) => t + (+m.qty || 1), 0); return n ? [String(n), ''] : ['', '']; }
      if (k === 'kit' && j.issued_at) return ['✓ списано', 'is-ok'];
      if (k === 'shop' && j.units.length) return totalPct.value === 100 ? ['✓ готово', 'is-ok'] : [readyUnits.value + '/' + j.units.length, ''];
      return ['', ''];
    }
    const packOff = ref(readLs(PACK_KEY, []));
    if (!Array.isArray(packOff.value)) packOff.value = [];
    const tabList = computed(() => (job.value ? TABS.map((t) => {
      const empty = tabEmpty(t.k);
      const [sub, subCls] = tabSub(t.k);
      // Нет створок, сеток, стекла — вкладки нет (открытую по ссылке не прячем)
      const hidden = !!sheets.value && empty && ['hw', 'mesh', 'glass'].includes(t.k);
      return { ...t, empty, sub, subCls, hidden, pack: !!t.pack, on: !!t.pack && !empty && !packOff.value.includes(t.k) };
    }) : []));
    const tabsShown = computed(() => tabList.value.filter((t) => !t.hidden || t.k === step.value));
    const navTabs = computed(() => ['blank','shop','cut','carts','weld','hw','glass','mesh','kit','labels'].map(k=>tabsShown.value.find(t=>t.k===k)).filter(Boolean));
    const packTabs = computed(() => tabList.value.filter(t=>t.pack));
    const packSet = computed(() => new Set(tabList.value.filter((t) => t.on).map((t) => t.k)));
    const packN = computed(() => packSet.value.size);
    const packTitles = computed(() => tabList.value.filter((t) => t.on).map((t) => t.t).join(', '));
    function pickStation(keys){
      packOff.value=stationOff(packTabs.value,keys);
      try {localStorage.setItem(PACK_KEY,JSON.stringify(packOff.value))}catch{}
    }
    function togglePack(k) {
      packOff.value = packOff.value.includes(k) ? packOff.value.filter((x) => x !== k) : [...packOff.value, k];
      try { localStorage.setItem(PACK_KEY, JSON.stringify(packOff.value)); } catch (e) { /* приватный режим — не запоминаем */ }
    }
    // Печать пакетом: вкладки не из пакета (и этикетки с доской — всегда) не печатаются
    const packing = ref(false);
    const paneOut = (k) => ({ 'is-out': packing.value && !packSet.value.has(k) });

    function show(k) {
      step.value = k;
      seen[k] = true;
      packing.value = false;
      if (k === 'kit') loadPo();
    }
    function syncUrl() {
      const q = { step: step.value };
      if (route.query.step !== q.step || route.query.doc != null || route.query.tab != null) router.replace({ query: q });
    }
    /** Перейти на вкладку. */
    function go(k) {
      if (!TAB_KEYS.includes(k)) return;
      show(k);
      syncUrl();
    }
    // Строка вкладок шире экрана — открытая вкладка всегда видна (страницу по вертикали не двигаем)
    const tabsEl = ref(null);
    function revealTab() {
      const nav = tabsEl.value, b = nav && nav.querySelector('.is-cur');
      if (!b || nav.scrollWidth <= nav.clientWidth) return;
      if (b.offsetLeft < nav.scrollLeft) nav.scrollLeft = Math.max(0, b.offsetLeft - 24);
      else if (b.offsetLeft + b.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = b.offsetLeft + b.offsetWidth - nav.clientWidth + 24;
    }
    watch(step, () => nextTick(revealTab));
    /** Свои параметры раскроя задания (⚙ во вкладке «Раскрой профиля»): сохранить и обновить документы (этикетки, планшеты — по ним). */
    const planKey=ref(0);
    async function refreshPlan(){try{apply(await api.job(id));await loadSheets()}catch(e){error.value=e.message}planKey.value++}
    async function resetManual(){
      if(!confirm('Вернуть автоматическую карту для цеха?'))return;
      await patch({manual_plan:{reset:job.value.manual_rev}});
      await loadSheets();planKey.value++;
    }
    async function saveCutOpt(o) {
      await patch({ cut_opt: o });planKey.value++;
      loadSheets();
    }
    // Ссылка на этот же адрес с другой вкладкой (назад/вперёд браузера, ссылка изнутри страницы).
    // Уход на другую страницу (её ?tab= / ?step=) — не наше: иначе replace испортил бы чужой адрес
    watch(() => [route.query.step, route.query.doc, route.query.tab], () => {
      const q = fromQuery(route.query);
      if (!q || dead || route.path !== '/jobs/' + id) return;
      if (q.step !== step.value) show(q.step);
      if (q.fix) syncUrl();
    });

    // Заказы задания для встроенного раскроя — тот же массив, пока набор заказов не изменился (иначе раскрой пересчитывался бы на каждой отметке)
    const orderIds = ref([]);
    watch(() => (job.value?.orders || []).map((o) => o.id).join(','), (s) => { orderIds.value = s ? s.split(',').map(Number) : []; }, { immediate: true });
    const purchaseLink = computed(() => ({ path: '/purchase', query: { orders: orderIds.value.join(','), job: String(id) } }));
    // Раскрой посчитан (успешно или с ошибкой) — для печати пакета; встроенный раскрой начал пересчёт (busy) — снова не готов
    const ready = reactive({ cut: false, glass: false, igu: false });
    // Рамки стеклопакетов (раскрой спейсера) во вкладке «Стекло»: есть стеклопакеты (формула с камерой «4-16-4»)
    // своей сборки (igu_own = true — сервер ставит по отметке изделия или справочнику); скрыли — запоминается в браузере
    const iguNeed = computed(() => !!sheets.value && sheets.value.glass.some((g) => (g.kind || 'glass') !== 'panel' && g.igu_own === true && /\d\s*-\s*\d/.test(String(g.formula || ''))));
    const iguOff = ref(!!readLs(IGU_KEY, false));
    function toggleIgu() {
      iguOff.value = !iguOff.value;
      if (iguOff.value) ready.igu = false;
      try { localStorage.setItem(IGU_KEY, JSON.stringify(iguOff.value)); } catch (e) { /* приватный режим — не запоминаем */ }
    }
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

    // ----- Печать: открытая вкладка или пакет (отмеченные галочкой вкладки) одним окном -----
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
     * Печать пакета одним окном: отмеченные вкладки по порядку строки (наряд, карты раскроя профиля, сварка, фурнитура,
     * стекло с картой раскроя, сетки, материалы) — каждый документ с нового листа. Вкладку ещё не открывали — рисуем её сейчас,
     * раскрой профиля и стекла — ждём, пока посчитаются (не дождались за 2 минуты — печатаем, что есть).
     */
    async function printPack() {
      if (preparing.value || !sheets.value || !packN.value) return;
      for (const k of packSet.value) seen[k] = true;
      const needCut = packSet.value.has('cut') && canCut.value, needGlass = packSet.value.has('glass') && canCut.value && glassNeed.value;
      const needIgu = packSet.value.has('glass') && canCut.value && iguNeed.value && !iguOff.value;
      printDone?.(false);
      preparing.value = '…';
      try {
        const t0 = Date.now();
        while (((needCut && !ready.cut) || (needGlass && !ready.glass) || (needIgu && !ready.igu)) && Date.now() - t0 < 120000) {
          preparing.value = [needCut && !ready.cut ? 'раскрой профиля' : '', needGlass && !ready.glass ? 'стекло' : '', needIgu && !ready.igu ? 'рамки' : ''].filter(Boolean).join(', ');
          await sleep(200);
          if (dead) return;
        }
        if((needCut&&!ready.cut)||(needGlass&&!ready.glass)||(needIgu&&!ready.igu)){
          error.value='Пакет не готов. Откройте разделы раскроя и повторите печать.';
          return;
        }
        packing.value = true;
        await nextTick();
        document.body.classList.add('jv-pack');
        printDone = afterPrint(() => {
          printDone = null;
          document.body.classList.remove('jv-pack');
          packing.value = false;
        });
        await sleep(60);
        if (dead) return;
        window.print();
      } finally { preparing.value = ''; }
    }
    /** «🖨 Печать» в шапке — только открытая вкладка (этикетки — своим окном на принтер этикеток). */
    function print() {
      if (step.value === 'labels' && labelsPrint.fn) return labelsPrint.fn();
      printDone?.(false);
      window.print();
    }
    const printWhat = computed(() => ({ carts: 'Карта ячеек выбранной тележки', blank: 'Бланк «Задание в цех»', cut: 'Карта раскроя профиля', weld: 'Сварка и сборка', hw: 'Фурнитура', glass: 'Остекление и раскрой стекла',
      mesh: 'Москитные сетки', kit: 'Комплектация', labels: 'Этикетки', shop: 'Доска выполнения' })[step.value] || '');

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
      if (!confirm(`Удалить задание ${job.value.number}? Заказы и изделия останутся.` + (job.value.issued_at ? ' Списанные по заданию материалы вернутся на склад.' : ''))) return;
      error.value = '';
      try { await api.deleteJob(id); router.push('/jobs'); } catch (e) { error.value = e.message; }
    }

    onMounted(async () => {
      loadSheets();
      await load();
      if (!job.value || dead) return;
      if (q0?.fix) syncUrl(); // старая ссылка (?tab=, ?step=docs&doc=) — в адресе сразу новый вид
      nextTick(revealTab);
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
    // Москитные сетки: нарезка профиля рамки (meshCut — прямой рез 90°), раскрой профиля рамок (по артикулу и цвету) и полотна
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
    /** Рез прямой, на уголках: без вычета на уголок отрезок равен стороне — рамка выйдет больше. Подсказка, где поправить. */
    const mqWarn = computed(() => [...new Set((sheets.value?.meshes || []).filter((m) => m.sku && m.deduct != null && +m.deduct === 0).map((m) => m.system))]
      .map((n) => `«${n}»: вычет на уголок 0 мм — отрезок профиля равен стороне рамки. Если рамка собирается на уголках, укажите вычет в «Материалы и цены → Москитные системы».`));
    const mosqArts = computed(() => (sheets.value?.cutting?.articles || []).filter((a) => a.role === 'mosq_profile'));
    /** Сетки карточками: одинаковые (система, цвет, полотно, размер, нарезка) — одной, с перечнем, где стоят. */
    const meshCards = computed(() => {
      const out = new Map();
      for (const m of sheets.value?.meshes || []) {
        const cut = meshCut(m);
        const key = [m.system, m.color, m.mesh, m.place, m.w, m.h, +m.cross || 0, m.cross_len, m.sku, cut?.w, cut?.h, m.cloth_w, m.cloth_h].join('|');
        const r = out.get(key) || { ...m, cut, qty: 0, where: [] };
        r.qty += +m.qty || 1;
        r.where.push({ mark: m.mark, n: m.n, qty: +m.qty || 1 });
        out.set(key, r);
      }
      return [...out.values()];
    });
    /** Наименование в комплекте сетки — без «(цвет: …)»: цвет уже в шапке карточки. */
    const kitName = (n) => String(n || '').replace(/\s*\(цвет:[^)]*\)/u, '');
    /** Сетки изделия (для «Состава»): «С1 — 586×1314, снаружи». */
    const meshesOf = (mark) => (sheets.value?.meshes || []).filter((m) => m.mark === mark);
    /** Полотно сеток — куски списком: вид полотна, размер (рамка + припуск), сколько. */
    const clothList = computed(() => {
      const m = new Map();
      for (const x of sheets.value?.meshes || []) {
        if (!x.cloth_w) continue;
        const name = x.mesh || 'Полотно', k = name + '|' + x.cloth_w + '|' + x.cloth_h;
        const r = m.get(k) || { name, w: x.cloth_w, h: x.cloth_h, qty: 0 };
        r.qty += +x.qty || 1;
        m.set(k, r);
      }
      return [...m.values()].sort((a, b) => a.name.localeCompare(b.name) || b.w * b.h - a.w * a.h);
    });
    /** Сварка: элементы изделия строками (рама, створка 1, импост, армирование…), в строке — отрезки по длинам со сторонами. */
    function weldGroups(p) {
      const m = new Map();
      for (const r of groupBars(p.bars)) {
        const t = r.label.replace(/\s*\(.*\)$/, '');
        const key = t + '|' + r.sku;
        if (!m.has(key)) m.set(key, { key, t, sku: r.sku, reinf: !!r.reinf, items: [] });
        m.get(key).items.push({ len: r.len, angle: r.angle, n: r.n, sides: (r.sides || []).join(', ') });
      }
      return [...m.values()];
    }
    /** Остекление: строки по формуле (панели — по названию), у формулы — вид стекла словом и цветом; № — сквозной. */
    const glassGroups = computed(() => {
      const out = [];
      let i = 0;
      for (const g of sheets.value?.glass || []) {
        const panel = g.kind === 'panel', key = panel ? 'p|' + g.name : g.formula;
        let gr = out.find((x) => x.key === key);
        if (!gr) {
          const type = panel ? 'panel' : glassType(g.formula + ' ' + (g.name || ''));
          gr = { key, title: panel ? g.name : g.formula, type, typeT: panel ? 'Панель' : GLASS_TYPES[type], qty: 0, area: 0, items: [] };
          out.push(gr);
        }
        // Периметр и площадь одного стеклопакета (как в списке стеклопакетов RasKon): фигурный — по контуру
        const area1 = +g.area > 0 ? +g.area : (+g.w * +g.h) / 1e6;
        const perim = (g.contour ? pathLen(g.contour) : 0) || 2 * (+g.w + +g.h);
        gr.qty += +g.qty || 0;
        gr.area += area1 * (+g.qty || 0);
        gr.items.push({ ...g, i: ++i, area1, perim: perim / 1000 });
      }
      return out;
    });
    const glassTotal = computed(() => glassGroups.value.reduce((a, gr) => ({ qty: a.qty + gr.qty, area: a.area + gr.area,
      perim: a.perim + gr.items.reduce((x, g) => x + g.perim * (+g.qty || 0), 0) }), { qty: 0, area: 0, perim: 0 }));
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
    const labelCart = ref('');
    const labelsForCart = (code) => { labelCart.value = code; go('labels'); };
    const cartPlan = computed(() => makeCartPlan(sheets.value?.products || [], job.value?.cart_cells));
    provide('jobLabels', { job, sheets, labelsPrint, cartPlan, labelCart });
    // Документам (JobDoc) — данные задания и помощники
    provide(JV, { job, sheets, DOCS, DESC, color, zoom, zoomTo, folds, toggleFold, DRILL_DOC, drillDocPage, DRILL_LEGEND, HW_NOTE, groupBars, shapeName,
      meshTotal, meshCount, kitGroups, num, date, meshCut, mosqArts, mqKit, mqWarn, clothList, meshCards, meshesOf, kitName, weldGroups, glassGroups, glassTotal, PC_SHAPE, packShort });
    return { BOARD_HINT, canIssue, issuing, issue, job, statuses, sheets, sheetsBusy, cartPlan, labelsForCart, error, doneAt, stageDone, unitPct, totalPct, readyUnits, color,
      canEdit, canTick, canReady, canCut, canPurchase, oneClient, unitLine, dueCls, dueHint, readying, closeDd, shortNo, date,
      boardQuery, boardMode, boardFiltered, visibleUnits, visibleMarks, progressBusy, patchBusy, toggle, toggleStage, toggleAll, patch, ordersReady, remove, print, printWhat, rowSig, boardSig,
      step, seen, tabsShown, navTabs, packTabs, tabsEl, go, dm, orderIds, ready, planKey,refreshPlan,resetManual,saveCutOpt, glassNeed, iguNeed, iguOff, toggleIgu, panelsN, purchaseLink, poRows,
      stations,pickStation,packN, packTitles, togglePack, packing, paneOut, preparing, printPack, packShort };
  },
};


