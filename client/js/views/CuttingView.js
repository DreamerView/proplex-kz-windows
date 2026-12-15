import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num, STATUS_TONE } from '../format.js';
import CutBar from '../components/CutBar.js';
import ClothRow, { groupRows, pieceMarks, pieceLabel, clothMark } from '../components/ClothRow.js';
import { markColors } from '../markColors.js';
import OrderPicker from '../components/OrderPicker.js';

// Цвет позиции (заказ/позиция) — чтобы на карте было видно, какие отрезки к какому изделию относятся.

/**
 * Чьи заказы в раскрое: «ТОО Смарт №0008, №0007 · ИП ТОР №0006» (full — номера с годом, для печати).
 * numbers и ids — из ответа раскроя (по порядку), клиент — из списка заказов для выбора; нет там — просто номер.
 */
export function ordersByClient(numbers, ids, list, full = false) {
  const byId = new Map((list || []).map((o) => [+o.id, o]));
  const byNo = new Map((list || []).map((o) => [String(o.number), o]));
  const groups = new Map();
  (numbers || []).forEach((n, k) => {
    const o = byId.get(+(ids || [])[k]) || byNo.get(String(n));
    const client = o ? String(o.client_name ?? '').trim() || 'без клиента' : '';
    if (!groups.has(client)) groups.set(client, []);
    groups.get(client).push(full ? '№ ' + n : '№' + String(n).replace(/^\d{4}-/, ''));
  });
  return [...groups].map(([client, nums]) => (client ? client + ' ' : '') + nums.join(', ')).join(' · ');
}

/** Параметры раскроя: на своей странице — в выборе заказов, внутри задания — в свёрнутом блоке. */
const OPTS = `
      <div class="opt-grid">
        <label class="opt-f" title="Обрезка торца в начале хлыста"><span>Кант в начале</span><span class="ig"><input type="number" min="0" step="1" v-model.number="opt.trim" placeholder="из настроек"><i>мм</i></span></label>
        <label class="opt-f" title="Обрезка в конце хлыста"><span>Кант в конце</span><span class="ig"><input type="number" min="0" step="1" v-model.number="opt.trim_end" placeholder="из настроек"><i>мм</i></span></label>
        <label class="opt-f" title="Толщина пилы — сколько съедает каждый рез профиля, штапика, доборов"><span>Пила, профиль</span><span class="ig"><input type="number" min="0" step="0.5" v-model.number="opt.kerf" placeholder="из настроек"><i>мм</i></span></label>
        <label class="opt-f" title="Сколько съедает болгарка на каждом резе армирования"><span>Болгарка, армир.</span><span class="ig"><input type="number" min="0" step="0.5" v-model.number="opt.kerf_reinf" placeholder="из настроек"><i>мм</i></span></label>
        <label class="opt-f" title="Остаток не короче — деловой (на склад), короче — в отход"><span>Деловой остаток от</span><span class="ig"><input type="number" min="0" step="50" v-model.number="opt.remnant_min" placeholder="из настроек"><i>мм</i></span></label>
        <label class="opt-f" title="Пусто — длина хлыста из справочника (у артикула или общая)"><span>Длина хлыста</span><span class="ig"><input type="number" min="0" step="100" v-model.number="opt.whip" placeholder="как в справочнике"><i>мм</i></span></label>
        <label class="sw" title="Одинаковые отрезки рамы, створки и армирования — из двух сложенных хлыстов (настройка cut_pairs)">
          <input type="checkbox" :checked="opt.pairs !== false" @change="opt.pairs = $event.target.checked"><span class="sw__track"></span>
          <span class="sw__t">Резать парами<small>два хлыста вместе</small></span></label>
        <label class="sw" title="Сначала резать из деловых остатков склада (раздел «Склад»), потом — из новых хлыстов">
          <input type="checkbox" :checked="opt.use_remnants !== false" @change="opt.use_remnants = $event.target.checked"><span class="sw__track"></span>
          <span class="sw__t">Сначала остатки склада<small>деловые обрезки</small></span></label>
      </div>`;
/** Параметры, которые сравниваются с настройками (внутри задания карта должна совпасть с картой на планшетах цеха). */
const NORM = { kerf: 'пила', kerf_reinf: 'болгарка', trim: 'кант в начале', trim_end: 'кант в конце', remnant_min: 'деловой остаток', whip: 'длина хлыста' };

/**
 * Раскрой и оптимизация по заказам. Экран — компактно: параметры в одну строку, итог хлыстов по артикулам,
 * карты по артикулам, деловые остатки. Печать / PDF — отдельная форма для цеха (только при печати):
 * итог хлыстов, по каждому хлысту — отрезки с заказом, изделием, элементом и углом, остаток.
 * embedded — внутри задания в цех: заказы задания (props.orders), без выбора заказов и адреса страницы,
 * параметры свёрнуты, остатки склада по умолчанию не берутся — карта как на планшетах цеха.
 */
export default {
  name: 'CuttingView',
  components: { CutBar, ClothRow, OrderPicker },
  inheritAttrs: false,
  props: {
    /** id заказов (внутри задания). */
    orders: { type: Array, default: () => [] },
    /** Встроен в страницу задания. */
    embedded: { type: Boolean, default: false },
  },
  // busy — начал (пере)считать, ready — посчитал (успешно или с ошибкой): странице задания — для печати пакета
  emits: ['busy', 'ready', 'stored'],
  template: `
    <!-- Своя страница: профиль или стекло — те же заказы -->
    <div v-if="!embedded" class="seg seg--sm no-print" role="group" aria-label="Что раскраивать">
      <button type="button" class="is-active" aria-pressed="true">Профиль</button>
      <button type="button" aria-pressed="false" title="Раскрой стекла по листам — те же заказы" @click="toGlass">Стекло</button>
    </div>

    <!-- Заказы и параметры раскроя -->
    <order-picker v-if="!embedded" v-model="picked" :orders="candidates" :statuses="statuses" :tone="tone" :busy="loading" @run="build" collapsible
                  title="Заказы для раскроя" hint="профиль, армирование, штапик, доборы и москитные сетки — карты резки хлыстов и полотна сеток" action="Рассчитать раскрой">${OPTS}
    </order-picker>
    <!-- Внутри задания: заказы — задания, параметры свёрнуты -->
    <details v-else class="fold no-print">
      <summary>Параметры раскроя <small>{{ optLine }}</small></summary>${OPTS}
      <div class="btn-row"><button type="button" class="btn btn--sm" :disabled="loading || !picked.length" @click="build">{{ loading ? 'Считаем…' : 'Пересчитать' }}</button>
        <span class="muted small">по умолчанию — как в настройках и без остатков склада: так же режут по карте на планшетах цеха</span></div>
    </details>
    <ul v-if="offNorm.length" class="warnings no-print">
      <li>⚠ Карта посчитана не по настройкам ({{ offNorm.join(', ') }}) — на планшетах цеха карта по настройкам и будет другой.
        <button type="button" class="btn btn--ghost btn--xs" :disabled="loading" @click="resetOpt">Как в настройках</button></li>
    </ul>

    <!-- Пока ничего не посчитано: как пользоваться -->
    <section v-if="!d && !loading && !embedded" class="card how no-print">
      <div class="how__art" aria-hidden="true"><svg viewBox="0 0 96 80"><defs><linearGradient id="howBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#e8ecf1"/><stop offset="1" stop-color="#b9c3cf"/></linearGradient></defs>
        <path d="M6 50h22l6-10h56v10l-6 10H6z" fill="url(#howBar)" stroke="#8592a2" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M34 40l-6 10" stroke="#8592a2" stroke-width="1.4"/>
        <circle cx="31" cy="22" r="16" fill="#f2f4f7" stroke="#8592a2" stroke-width="1.4"/>
        <path d="M31 6l3 5 5-3 0 6 6 0-3 5 5 3-5 3 3 5-6 0 0 6-5-3-3 5-3-5-5 3 0-6-6 0 3-5-5-3 5-3-3-5 6 0 0-6 5 3z" fill="none" stroke="#b5521d" stroke-width="1.3" stroke-linejoin="round"/>
        <circle cx="31" cy="22" r="4" fill="#b5521d"/></svg></div>
      <ol class="how__steps"><li><b>Отметьте заказы</b><span>клиента целиком или по одному заказу</span></li><li><b>Проверьте параметры</b><span>пила, кант, деловой остаток — как на вашем станке; обычно трогать не нужно</span></li><li><b>Рассчитать раскрой</b><span>карты хлыстов по каждому профилю, печать для цеха, остатки — на склад</span></li></ol>
    </section>

    <p v-if="error" class="alert alert--error no-print">{{ error }}</p>
    <p v-if="loading" class="muted no-print">Оптимизируем раскрой…</p>

    <template v-if="d">
      <!-- ===== Экран ===== -->
      <div class="no-print">
        <div class="cx-sum">
          <div class="cx-sum__title">
            <b :title="'Заказы: ' + d.orders.join(', ')">Раскрой: {{ who(false) }}</b>
            <span class="muted small">{{ d.items }} поз. · {{ d.summary.pieces }} отрезков · кант {{ d.options.trim }}/{{ d.options.trim_end }} · пила {{ d.options.kerf }} · болгарка {{ d.options.kerf_reinf }} мм</span>
          </div>
          <!-- Итог одной строкой; подробности — в подсказках и в строке «Итого» таблицы ниже -->
          <div class="statline">
            <span :title="'Хлыстов ' + d.summary.bars + ' — всего ' + num(d.summary.whip_m, 1) + ' м; использование ' + num(d.summary.use_pct, 1) + '% (в деле ' + num(d.summary.used_m, 1) + ' м)'">хлыстов <b>{{ d.summary.bars }}</b> ({{ num(d.summary.whip_m, 1) }} м)</span>
            <span title="Деловые остатки: обрезки не короче «делового остатка» — уходят на склад и режутся первыми">деловые <b class="is-ok">{{ num(d.summary.remnant_m, 1) }} м</b> / {{ remnantPcs }} шт</span>
            <span :title="'Отход ' + num(d.summary.waste_m, 1) + ' м' + (d.summary.waste_pct > 10 ? ' — больше 10%' : '')">отход <b :class="{ 'is-bad': d.summary.waste_pct > 10 }">{{ num(d.summary.waste_pct, 1) }}%</b></span>
            <span v-if="cloth.length" :title="'Полотно москитных сеток: ' + cloth.map((m) => m.name + ' — ' + num(m.len_m, 2) + ' м').join('; ')">полотно сеток <b>{{ num(d.summary.cloth_m, 1) }} м</b> / {{ clothPcs }} шт</span>
          </div>
          <div class="cx-sum__btns">
            <router-link v-if="!embedded" class="btn btn--ghost btn--xs" :to="'/cutting/glass?orders=' + d.order_ids.join(',')" title="Стёкла стеклопакетов этих заказов — по листам">Раскрой стекла</router-link>
            <a class="btn btn--ghost btn--xs" :href="csvUrl">CSV</a>
            <button class="btn btn--sm" @click="print" title="Форма для цеха; в окне печати выберите «Сохранить как PDF», чтобы получить файл">🖨 Печать / PDF</button>
          </div>
        </div>
        <section v-if="d.from_remnants && d.from_remnants.length" class="card card--tight">
          <h4 class="cx-h">Режется из деловых остатков склада <small class="muted">{{ d.remnants_used.length }} шт — возьмите их со склада первыми</small></h4>
          <div v-for="g in d.from_remnants" :key="'fr' + g.sku + '|' + (g.color || '')" class="rem-used">
            <b>{{ g.sku }}{{ g.color ? ' · ' + g.color : '' }}</b> <span class="muted small">{{ g.name }}</span>
            <div v-for="b in g.bars" :key="b.id" class="rem-used__bar"><span class="pill pill--teal">остаток {{ b.len }} мм</span>
              → {{ b.pieces.map((p) => p.len + (p.mark ? ' (' + p.mark + ')' : '')).join(' + ') }} <span class="muted">· останется {{ b.free }} мм</span></div>
          </div>
        </section>
        <ul v-if="d.errors.length" class="warnings"><li v-for="e in d.errors" :key="e">⚠ {{ e }}</li></ul>

        <!-- Итого хлыстов по артикулам -->
        <section class="card card--tight">
          <table class="cx-total">
            <thead><tr><th>Артикул</th><th>Наименование</th><th class="r">Хлыст, мм</th><th class="r">Хлыстов</th><th class="r">Отрезков</th><th class="r">Пропил</th><th class="r">Исп.</th><th class="r">Деловые, м</th><th class="r">Отход</th><th></th></tr></thead>
            <tbody>
              <template v-for="(list, g) in byGroup" :key="g">
                <tr class="cx-total__grp"><td colspan="10">{{ g }}</td></tr>
                <tr v-for="a in list" :key="akey(a)" :class="{ 'is-open': open === akey(a) }" @click="open = open === akey(a) ? null : akey(a)">
                  <td><b>{{ a.sku }}</b><span v-if="a.color" class="cx-color"> · {{ a.color }}</span></td><td class="cx-total__name">{{ a.name }}</td><td class="r">{{ a.whip }}</td>
                  <td class="r"><b class="cx-big">{{ a.whips }}</b><small v-if="a.paired" class="muted"> парами</small></td>
                  <td class="r">{{ a.pieces }}</td><td class="r muted">{{ a.kerf }}</td>
                  <td class="r">{{ num(a.use_pct, 0) }}%</td><td class="r">{{ num(a.remnant_m, 2) }}</td>
                  <td class="r" :class="{ 'text-danger': a.waste_pct > 10 }">{{ num(a.waste_pct, 0) }}%</td>
                  <td class="r cx-total__arr">{{ open === akey(a) ? '▾' : 'карта ▸' }}</td>
                </tr>
              </template>
              <tr class="cx-total__sum"><td colspan="3">Итого</td><td class="r"><b class="cx-big">{{ d.summary.bars }}</b></td><td class="r">{{ d.summary.pieces }}</td><td></td>
                <td class="r">{{ num(d.summary.use_pct, 0) }}%</td><td class="r">{{ num(d.summary.remnant_m, 2) }}</td><td class="r">{{ num(d.summary.waste_pct, 0) }}%</td><td></td></tr>
            </tbody>
          </table>
          <div class="cx-total__tools">
            <button class="btn btn--ghost btn--xs" @click="open = 'all'">развернуть все карты</button>
            <button class="btn btn--ghost btn--xs" @click="open = null">свернуть</button>
          </div>
        </section>

        <!-- Полотно москитных сеток: рулон режется поперёк рядами, по видам полотна -->
        <section v-if="cloth.length" class="card card--tight">
          <h4 class="cx-h">Полотно москитных сеток <small class="muted">рулон режется поперёк — рядами; кусок = рамка сетки + припуск с каждой стороны</small></h4>
          <table class="cx-total">
            <thead><tr><th>Полотно</th><th class="r">Рулон, мм</th><th class="r">Расход, м</th><th class="r">Рулонов</th><th class="r">Кусков</th><th class="r">Исп.</th><th class="r">Отход</th><th></th></tr></thead>
            <tbody>
              <tr v-for="(m, i) in cloth" :key="'cl' + i" :class="{ 'is-open': open === 'cl' + i }" @click="open = open === 'cl' + i ? null : 'cl' + i">
                <td><b>{{ m.name }}</b> <small class="muted">{{ m.add == null ? 'припуск разный' : 'припуск ' + num(m.add, 0) + ' мм' }}</small></td>
                <td class="r" :title="'Ширина рулона ' + num(m.roll_w, 0) + ' мм, длина ' + num(m.roll_len / 1000, 0) + ' м'">{{ num(m.roll_w, 0) }}</td>
                <td class="r"><b class="cx-big">{{ num(m.len_m, 2) }}</b></td>
                <td class="r" :title="(m.roll_use || []).map((u) => 'рулон ' + u.roll + ': ' + num(u.len / 1000, 2) + ' м, остаётся ' + num(u.free / 1000, 2) + ' м').join('; ')">{{ m.rolls }}</td>
                <td class="r">{{ m.pieces }}</td>
                <td class="r">{{ clothUse(m) }}%</td>
                <td class="r" :class="{ 'text-danger': m.waste_pct > 30 }">{{ num(m.waste_pct, 0) }}%</td>
                <td class="r cx-total__arr">{{ open === 'cl' + i ? '▾' : 'карта ▸' }}</td>
              </tr>
              <tr v-if="cloth.length > 1" class="cx-total__sum"><td colspan="2">Итого</td><td class="r"><b class="cx-big">{{ num(d.summary.cloth_m, 2) }}</b></td>
                <td></td><td class="r">{{ clothPcs }}</td><td colspan="3"></td></tr>
            </tbody>
          </table>
          <ul v-if="clothOversize.length" class="warnings"><li v-for="o in clothOversize" :key="o">⚠ {{ o }}</li></ul>
        </section>

        <!-- Карты раскроя -->
        <section v-for="a in d.articles.filter((x) => open === 'all' || open === akey(x))" :key="'m' + akey(a)" class="card card--tight cx-card">
          <div class="cx-card__head">
            <b>{{ a.sku }}{{ a.color ? ' · ' + a.color : '' }}</b><span>{{ a.name }}</span>
            <span class="muted small">хлыст {{ a.whip }} · {{ a.whips }} шт{{ a.paired ? ' (парами)' : '' }} · исп. {{ num(a.use_pct, 0) }}% · пропил {{ a.kerf }} мм</span>
          </div>
          <ul v-if="a.oversize.length" class="warnings"><li v-for="o in a.oversize" :key="o">⚠ Длиннее хлыста: {{ o }}</li></ul>
          <div class="cx-map">
            <div v-for="(g, gi) in grouped(a)" :key="gi" class="cx-row">
              <span class="cx-row__n" :class="{ 'is-pair': g.bar.count > 1 }" :title="g.title">{{ g.label }}<small v-if="g.whips > 1">×{{ g.whips }}</small></span>
              <cut-bar :bar="g.bar" :whip="a.whip" :kerf="+a.kerf" :trim="+d.options.trim" :trim-end="+d.options.trim_end" :color="color" compact/>
              <span class="cx-row__pct" :class="{ 'is-low': g.bar.pct < 70 }">{{ num(g.bar.pct, 0) }}%</span>
            </div>
          </div>
        </section>

        <!-- Карты полотна: ряды по порядку с начала рулона; одинаковые ряды подряд — одной картой «×N» -->
        <template v-for="(m, i) in cloth" :key="'cm' + i">
          <section v-if="open === 'all' || open === 'cl' + i" class="card card--tight cx-card">
            <div class="cx-card__head">
              <b>Полотно</b><span>{{ m.name }}</span>
              <span class="muted small">рулон {{ num(m.roll_w, 0) }} мм · рядов {{ m.rows.length }} · расход {{ num(m.len_m, 2) }} м · исп. {{ clothUse(m) }}% · по горизонтали — длина по рулону, по вертикали — ширина рулона</span>
            </div>
            <ul v-if="m.oversize.length" class="warnings"><li v-for="o in m.oversize" :key="o">⚠ {{ o }}</li></ul>
            <div class="clr-map">
              <div v-for="g in clothGroups(m)" :key="g.n + '|' + g.roll" class="clr-cell">
                <div class="clr-cell__n"><b>{{ g.count > 1 ? 'Ряды ' + g.n : 'Ряд ' + g.n }}</b><small v-if="g.count > 1">×{{ g.count }}</small>
                  <span>{{ num(g.row.len, 0) }} мм</span><span v-if="m.rolls > 1" class="muted">рулон {{ g.roll }}</span></div>
                <cloth-row :rows="g.rows" :roll-w="+m.roll_w" :height="132" :color="color"/>
              </div>
            </div>
          </section>
        </template>

        <!-- Деловые остатки и маркировка -->
        <div class="cx-bottom">
          <section class="card card--tight">
            <h4 class="cx-h">Деловые остатки <small class="muted">от {{ d.options.remnant_min }} мм — на склад</small>
              <button v-if="canStore && (d.remnants.length || d.remnants_used?.length)" class="btn btn--xs" :disabled="stored" @click="storeRem"
                      title="Положить эти обрезки на склад деловых остатков, а использованные остатки списать">{{ stored ? '✓ на складе' : 'Сохранить остатки на склад' }}</button></h4>
            <p v-if="!d.remnants.length" class="muted small">Деловых остатков нет.</p>
            <table v-else class="cx-small">
              <thead><tr><th>Артикул</th><th>Наименование</th><th class="r">Длина, мм</th><th class="r">Шт</th></tr></thead>
              <tbody><tr v-for="r in remnantsSorted" :key="r.sku + '|' + (r.color || '') + '|' + r.len"><td><b>{{ r.sku }}</b></td><td>{{ r.name }}</td><td class="r"><b>{{ r.len }}</b></td><td class="r">{{ r.qty }}</td></tr></tbody>
            </table>
          </section>
          <section class="card card--tight">
            <h4 class="cx-h">Маркировка: заказ / изделие</h4>
            <div class="cx-legend">
              <div v-for="(text, mark) in d.legend" :key="mark"><span class="mark" :style="{ background: color(mark) }">{{ mark }}</span> {{ text }}</div>
            </div>
            <p class="muted small">«2026-0004/3» — заказ 2026-0004, изделие 3; «#2» — второй экземпляр. ДО — деловой остаток, V — рез импоста под сварку.</p>
          </section>
        </div>
      </div>

      <!-- ===== Форма для печати / PDF (только при печати) ===== -->
      <div class="cx-print">
        <div class="cx-print__head">
          <b>КАРТА РАСКРОЯ</b>
          <span>Заказы: {{ who(true) }}</span>
          <span>Кант: начало {{ d.options.trim }} / конец {{ d.options.trim_end }} мм · пила {{ d.options.kerf }} мм · болгарка {{ d.options.kerf_reinf }} мм · деловой от {{ d.options.remnant_min }} мм</span>
        </div>
        <table class="cxp-table cxp-total">
          <thead><tr><th>Артикул</th><th>Наименование</th><th>Хлыст</th><th>Хлыстов</th><th>Отрезков</th><th>Исп.</th><th>Деловые</th></tr></thead>
          <tbody>
            <template v-for="(list, g) in byGroup" :key="'ptg' + g">
              <tr class="cxp-grp"><td colspan="7">{{ g }}</td></tr>
              <tr v-for="a in list" :key="'pt' + akey(a)"><td><b>{{ a.sku }}{{ a.color ? ' · ' + a.color : '' }}</b></td><td>{{ a.name }}</td><td>{{ a.whip }}</td><td><b>{{ a.whips }}</b>{{ a.paired ? ' (пары)' : '' }}</td><td>{{ a.pieces }}</td><td>{{ num(a.use_pct, 0) }}%</td><td>{{ num(a.remnant_m, 2) }} м</td></tr>
            </template>
            <tr class="cxp-sum"><td colspan="3">ИТОГО</td><td><b>{{ d.summary.bars }}</b></td><td>{{ d.summary.pieces }}</td><td>{{ num(d.summary.use_pct, 0) }}%</td><td>{{ num(d.summary.remnant_m, 2) }} м</td></tr>
            <tr v-if="cloth.length" class="cxp-sum"><td colspan="3">ПОЛОТНО СЕТОК</td><td colspan="4"><b>{{ num(d.summary.cloth_m, 2) }} м</b> · {{ clothPcs }} кусков ({{ cloth.map((m) => m.name + ' — ' + num(m.len_m, 2) + ' м').join('; ') }})</td></tr>
          </tbody>
        </table>

        <template v-for="(list, g) in byGroup" :key="'pag' + g">
        <div class="cxp-sec">{{ g }}</div>
        <div v-for="a in list" :key="'pa' + akey(a)" class="cxp-art">
          <div class="cxp-art__head"><b>{{ a.sku }}{{ a.color ? ' · ' + a.color : '' }}</b> {{ a.name }} <span>· хлыст {{ a.whip }} мм · {{ a.whips }} шт{{ a.paired ? ' (режутся парами)' : '' }} · пропил {{ a.kerf }} мм</span></div>
          <table class="cxp-table">
            <thead><tr><th class="cxp-n">Хл.</th><th>Отрезки по порядку: длина · угол · заказ / изделие · элемент</th><th class="cxp-rest">Остаток</th><th class="cxp-ok">✓</th></tr></thead>
            <tbody>
              <tr v-for="(g, gi) in grouped(a)" :key="'pb' + gi">
                <td class="cxp-n"><b>{{ g.label }}</b><div v-if="g.whips > 1" class="cxp-times">{{ g.whips }} хл.</div></td>
                <td>
                  <cut-bar class="cxp-bar" :bar="g.bar" :whip="a.whip" :kerf="+a.kerf" :trim="+d.options.trim" :trim-end="+d.options.trim_end" :color="color" compact print/>
                  <div class="cxp-pieces">
                    <span v-for="(p, j) in g.bar.pieces" :key="j" class="cxp-p"><i>{{ j + 1 }}</i><b>{{ p.len }}</b> {{ angle(p.angle) }} · {{ p.label }} · <span class="cxp-mk">{{ g.marks[j] }}</span></span>
                  </div>
                </td>
                <td class="cxp-rest"><b>{{ g.bar.free }}</b><br><small>{{ g.bar.remnant ? 'ДО' : 'отход' }}</small></td>
                <td class="cxp-ok">☐</td>
              </tr>
            </tbody>
          </table>
        </div>
        </template>

        <!-- Полотно сеток: ряды с начала рулона; рисунок — длина по рулону × ширина рулона -->
        <template v-if="cloth.length">
          <div class="cxp-sec">Полотно сеток</div>
          <div v-for="(m, i) in cloth" :key="'pc' + i" class="cxp-art">
            <div class="cxp-art__head"><b>{{ m.name }}</b> <span>· рулон {{ num(m.roll_w, 0) }} мм · расход {{ num(m.len_m, 2) }} м{{ m.rolls > 1 ? ' (' + m.rolls + ' рулона)' : '' }} · кусков {{ m.pieces }} · {{ m.add == null ? 'припуск разный' : 'припуск ' + num(m.add, 0) + ' мм' }} · отход {{ num(m.waste_pct, 0) }}%</span></div>
            <ul v-if="m.oversize.length" class="cxp-warn"><li v-for="o in m.oversize" :key="o">⚠ {{ o }}</li></ul>
            <table class="cxp-table">
              <thead><tr><th class="cxp-n">Ряд</th><th class="cxp-clr">Карта ряда</th><th>Куски: размер · сетка · изделие</th><th class="cxp-rest">Длина ряда</th><th class="cxp-ok">✓</th></tr></thead>
              <tbody>
                <tr v-for="g in clothGroups(m)" :key="'pcr' + g.n + '|' + g.roll">
                  <td class="cxp-n"><b>{{ g.n }}</b><div v-if="g.count > 1" class="cxp-times">{{ g.count }} ряда</div><div v-if="m.rolls > 1" class="cxp-times">рулон {{ g.roll }}</div></td>
                  <td class="cxp-clr"><cloth-row :rows="g.rows" :roll-w="+m.roll_w" :height="76" :color="color" print/></td>
                  <td><div class="cxp-pieces"><span v-for="(p, j) in g.row.pieces" :key="j" class="cxp-p"><b>{{ p.size }}</b> · {{ pieceLabel(g.rows, j) }} · <span class="cxp-mk">{{ clothMark(pieceMarks(g.rows, j)) }}</span></span></div></td>
                  <td class="cxp-rest"><b>{{ num(g.row.len, 0) }}</b></td>
                  <td class="cxp-ok">☐</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <div v-if="d.remnants.length" class="cxp-art">
          <div class="cxp-art__head"><b>Деловые остатки — на склад</b></div>
          <table class="cxp-table">
            <thead><tr><th>Артикул</th><th>Наименование</th><th>Длина, мм</th><th>Шт</th></tr></thead>
            <tbody><tr v-for="r in remnantsSorted" :key="'pr' + r.sku + '|' + (r.color || '') + '|' + r.len"><td><b>{{ r.sku }}</b></td><td>{{ r.name }}</td><td><b>{{ r.len }}</b></td><td>{{ r.qty }}</td></tr></tbody>
          </table>
        </div>
        <div class="cxp-art">
          <div class="cxp-art__head"><b>Изделия</b></div>
          <div class="cxp-legend"><span v-for="(text, mark) in d.legend" :key="'pl' + mark"><b>{{ mark }}</b> — {{ text }}</span></div>
        </div>
      </div>
    </template>
  `,
  setup(props, { emit }) {
    const route = useRoute();
    const router = useRouter();
    const candidates = ref([]);
    const statuses = ref({});
    const idsOf = (list) => (list || []).map(Number).filter((x) => x > 0);
    const picked = ref(props.embedded ? idsOf(props.orders) : (route.query.orders || '').split(',').filter(Boolean).map(Number));
    // Внутри задания остатки склада по умолчанию не берутся: планшеты цеха режут без них
    const opt = reactive({ kerf: null, kerf_reinf: null, trim: null, trim_end: null, remnant_min: null, whip: null, pairs: null, use_remnants: props.embedded ? false : null });
    const canStore = computed(() => can('cutting') || can('jobs'));
    const stored = ref(false);
    async function storeRem() {
      const n = d.value.remnants.reduce((a, r) => a + r.qty, 0), u = d.value.remnants_used?.length || 0;
      if (!confirm(`На склад: ${n} деловых остатков${u ? `, списать использованные остатки: ${u}` : ''}. Делайте это, когда раскрой действительно пошёл в работу.`)) return;
      try {
        await api.storeRemnants({ remnants: d.value.remnants, used: d.value.remnants_used || [], source: 'Раскрой ' + d.value.orders.join(', ') });
        stored.value = true;
        emit('stored');
      } catch (e) { error.value = e.message; }
    }
    const d = ref(null);
    const loading = ref(false);
    const error = ref('');
    const open = ref(null);

    const byGroup = computed(() => {
      const out = {};
      for (const a of d.value?.articles || []) (out[a.group] ??= []).push(a);
      return out;
    });
    /**
     * Одинаковые хлысты (те же отрезки по длине и углу в том же порядке) — одной строкой «×N»:
     * номера хлыстов «3–4 … 131–132», для каждого отрезка — изделия, к которым он идёт (заказ/изделие ×кол-во).
     */
    const groupCache = new WeakMap();
    function grouped(a) {
      if (groupCache.has(a)) return groupCache.get(a);
      const out = [];
      for (const b of a.bars) {
        const key = b.count + '|' + b.pieces.map((p) => p.len + p.angle).join(',');
        const last = out[out.length - 1];
        if (last && last.key === key) { last.list.push(b); continue; }
        out.push({ key, list: [b] });
      }
      const res = out.map(({ list }) => {
        const first = list[0], lastBar = list[list.length - 1];
        const whips = list.reduce((n, b) => n + b.count, 0);
        const marks = first.pieces.map((_, j) => {
          const cnt = new Map();
          for (const b of list) for (const m of String(b.pieces[j].mark || '').split(' + ')) {
            const base = m.split('#')[0];
            cnt.set(base, (cnt.get(base) || 0) + 1);
          }
          return [...cnt].map(([m, n]) => (n > 1 ? m + ' ×' + n : m)).join(', ');
        });
        const firstN = String(first.n).split('–')[0], lastN = String(lastBar.n).split('–').pop();
        // Цвет отрезка — окна; хлысты группы для разных окон — серый (а не цвет первого хлыста: он «прикидывался» одним окном)
        const win = (m) => [...new Set(String(m || '').split(' + ').map((x) => x.split('#')[0]))].join(' + ');
        const bar = list.length > 1 ? { ...first, pieces: first.pieces.map((p, j) => {
          const ws = new Set(list.map((b) => win(b.pieces[j]?.mark)));
          return ws.size === 1 ? { ...p, markShown: [...ws][0] } : { ...p, markShown: '', markList: marks[j] };
        }) } : first;
        return { bar, whips, marks, label: list.length > 1 ? firstN + '–' + lastN : first.n,
          title: list.length > 1 ? 'Одинаковая карта для ' + whips + ' хлыстов (№ ' + firstN + '–' + lastN + ')' : (first.count > 1 ? 'Два хлыста режутся вместе' : '') };
      });
      groupCache.set(a, res);
      return res;
    }
    // Ключ профиля: москитный профиль — по цвету (у белого и коричневого МП-25 свои карты)
    const akey = (a) => a.gkey || a.sku;
    // Полотно сеток: виды полотна, где есть что резать (или что не влезло в рулон)
    const cloth = computed(() => (d.value?.mesh_cloth || []).filter((m) => (m.rows || []).length || (m.oversize || []).length));
    const clothPcs = computed(() => cloth.value.reduce((n, m) => n + (+m.pieces || 0), 0));
    const clothOversize = computed(() => cloth.value.flatMap((m) => m.oversize || []));
    const clothUse = (m) => (+m.area_m2 > 0 ? Math.round(m.used_m2 / m.area_m2 * 100) : 0);
    const clothCache = new WeakMap();
    const clothGroups = (m) => { if (!clothCache.has(m)) clothCache.set(m, groupRows(m.rows)); return clothCache.get(m); };
    const remnantsSorted = computed(() => [...(d.value?.remnants || [])].sort((x, y) => x.sku.localeCompare(y.sku) || y.len - x.len));
    const remnantPcs = computed(() => (d.value?.remnants || []).reduce((n, r) => n + r.qty, 0));
    const marks = computed(() => Object.keys(d.value?.legend || {}));
    // Цвет — по позиции (без номера экземпляра), чтобы все экземпляры одного изделия были одного цвета.
    const colorOf = computed(() => markColors(marks.value));
    const color = (mark) => colorOf.value(mark);
    const angle = (a) => (a === 'V' ? 'V' : `${a}°`);
    const pickStatus = (list) => (picked.value = candidates.value.filter((o) => list.includes(o.status)).map((o) => o.id));
    const who = (full) => ordersByClient(d.value?.orders, d.value?.order_ids, candidates.value, full);
    const query = () => {
      const q = { orders: picked.value.join(',') };
      for (const [k, v] of Object.entries(opt)) if (v !== null && v !== '') q[k] = typeof v === 'boolean' ? (v ? 1 : 0) : v;
      return q;
    };
    const csvUrl = computed(() => '/api/cutting?' + new URLSearchParams({ ...query(), format: 'csv' }));
    /** Своя страница: к раскрою стекла — с теми же заказами. */
    const toGlass = () => router.push({ path: '/cutting/glass', query: picked.value.length ? { orders: picked.value.join(',') } : {} });

    // ----- Внутри задания: параметры как в настройках (первый расчёт — без своих значений) -----
    const base = ref(null);
    /** Чем карта отличается от настроек — тогда на планшетах цеха карта другая. */
    const offNorm = computed(() => {
      const o = d.value?.options, b = base.value;
      if (!props.embedded || !o || !b) return [];
      const out = Object.entries(NORM).filter(([k]) => +o[k] !== +b[k]).map(([, t]) => t);
      if (!!o.pairs !== !!b.pairs) out.push(o.pairs ? 'резка парами' : 'без резки парами');
      if (o.use_remnants) out.push('остатки склада');
      return out;
    });
    /** Параметры одной строкой — в заголовке свёрнутого блока. */
    const optLine = computed(() => {
      const o = d.value?.options;
      return o ? `пила ${o.kerf} · кант ${o.trim}/${o.trim_end} · деловой от ${o.remnant_min} мм` + (o.use_remnants ? ' · с остатками склада' : '') : '';
    });
    function resetOpt() {
      for (const k of Object.keys(opt)) opt[k] = null;
      opt.use_remnants = false;
      build();
    }

    // Номер расчёта: ответ прежнего расчёта (состав задания поменялся, пока считали) не ложится поверх нового
    let runNo = 0;
    async function build() {
      const my = ++runNo;
      loading.value = true;
      emit('busy');
      error.value = '';
      try {
        // Внутри задания адрес страницы — задания (шаг), его не трогаем
        if (!props.embedded) router.replace({ query: { orders: picked.value.join(',') } });
        const plain = Object.keys(NORM).every((k) => opt[k] === null || opt[k] === '') && opt.pairs === null;
        const r = (await api.cutting(query())).data;
        if (my !== runNo) return;
        d.value = r;
        if (props.embedded && plain && !opt.use_remnants && !base.value) base.value = { ...d.value.options };
        for (const k of ['kerf', 'kerf_reinf', 'trim', 'trim_end', 'remnant_min', 'pairs']) opt[k] ??= d.value.options[k];
        open.value = null;
        stored.value = false;
      } catch (e) {
        if (my === runNo) error.value = e.message;
      } finally {
        if (my === runNo) {
          loading.value = false;
          emit('ready');
        }
      }
    }

    // Внутри задания: состав задания поменялся — пересчитать
    if (props.embedded) {
      watch(() => idsOf(props.orders).join(','), (v, old) => {
        if (v === old) return;
        picked.value = v ? v.split(',').map(Number) : [];
        if (picked.value.length) build(); else { runNo++; loading.value = false; d.value = null; emit('ready'); }
      });
    }

    onMounted(async () => {
      if (props.embedded) {
        // Раскрой — сразу; список заказов нужен только для подписи «чьи заказы» (нет прав — подпись номерами)
        api.cuttingCandidates().then((r) => { candidates.value = r.data; statuses.value = r.statuses; }).catch(() => {});
        if (picked.value.length) build(); else emit('ready');
        return;
      }
      try {
        const r = await api.cuttingCandidates();
        candidates.value = r.data;
        statuses.value = r.statuses;
        if (picked.value.length) build();
      } catch (e) {
        error.value = e.message;
      }
    });

    return { canStore, stored, storeRem, grouped, candidates, statuses, picked, opt, d, loading, error, open, byGroup, remnantsSorted, remnantPcs, color, angle, pickStatus, csvUrl, build,
      toGlass, offNorm, optLine, resetOpt,
      akey, cloth, clothPcs, clothOversize, clothUse, clothGroups, pieceMarks, pieceLabel, clothMark,
      who, num, tone: STATUS_TONE, print: () => window.print() };
  },
};
