import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num, STATUS_TONE } from '../format.js';
import { moveCut } from '../manualCut.js';
import CutBar from '../components/CutBar.js';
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
        <label class="opt-f" title="Остаток не короче — деловой (на склад), короче — в отход"><span>Общий порог, кроме ПВХ с нормами</span><span class="ig"><input type="number" min="0" step="50" v-model.number="opt.remnant_min" placeholder="из настроек"><i>мм</i></span></label>
        <label class="opt-f" title="Пусто — длина хлыста из справочника (у артикула или общая)"><span>Длина хлыста</span><span class="ig"><input type="number" min="0" step="100" v-model.number="opt.whip" placeholder="как в справочнике"><i>мм</i></span></label>
        <label class="opt-f" title="Остатки такой длины и хранить неудобно, и выбросить жалко. Программа переложит отрезки, чтобы таких было меньше; хлыстов больше не станет. Пусто — не учитывать"><span>Неудобный остаток от</span><span class="ig"><input type="number" min="0" step="50" v-model.number="opt.tail_from" placeholder="не задан"><i>мм</i></span></label>
        <label class="opt-f" title="Верхняя граница неудобного остатка"><span>Неудобный остаток до</span><span class="ig"><input type="number" min="0" step="50" v-model.number="opt.tail_to" placeholder="не задан"><i>мм</i></span></label>
        <label class="opt-f" title="Сколько разных длин можно резать из одного хлыста: меньше — реже переставлять упор пилы, но хлыстов может стать больше. Пусто — сколько угодно"><span>Размеров на хлысте, до</span><span class="ig"><input type="number" min="0" max="20" step="1" v-model.number="opt.sizes_max" placeholder="любое"><i>шт</i></span></label>
        <label class="sw" title="Одинаковые отрезки рамы, створки и армирования — из двух сложенных хлыстов (настройка cut_pairs)">
          <input type="checkbox" :checked="opt.pairs !== false" @change="opt.pairs = $event.target.checked"><span class="sw__track"></span>
          <span class="sw__t">Резать парами<small>Авто экономит хлысты</small></span></label>
        <label class="sw" title="Сначала резать из деловых остатков склада (раздел «Склад»), потом — из новых хлыстов">
          <input type="checkbox" :checked="opt.use_remnants !== false" @change="opt.use_remnants = $event.target.checked"><span class="sw__track"></span>
          <span class="sw__t">Сначала остатки склада<small>деловые обрезки</small></span></label>
      </div>`;
/** Параметры, которые сравниваются с настройками (внутри задания карта должна совпасть с картой на планшетах цеха). */
const NORM = { kerf: 'пила', kerf_reinf: 'болгарка', trim: 'кант в начале', trim_end: 'кант в конце', remnant_min: 'деловой остаток', whip: 'длина хлыста',
  tail_from: 'неудобный остаток от', tail_to: 'неудобный остаток до', sizes_max: 'размеров на хлысте' };

/**
 * Раскрой и оптимизация по заказам. Экран — компактно: параметры в одну строку, итог хлыстов по артикулам,
 * карты по артикулам, деловые остатки. Печать / PDF — отдельная форма для цеха (только при печати):
 * итог хлыстов, по каждому хлысту — отрезки с заказом, изделием, элементом и углом, остаток.
 * embedded — внутри задания в цех: заказы задания (props.orders), без выбора заказов и адреса страницы,
 * параметры свёрнуты, остатки склада по умолчанию не берутся — карта как на планшетах цеха.
 */
export default {
  name: 'CuttingView',
  components: { CutBar, OrderPicker },
  inheritAttrs: false,
  props: {
    /** id заказов (внутри задания). */
    orders: { type: Array, default: () => [] },
    /** Встроен в страницу задания. */
    embedded: { type: Boolean, default: false },
    /** Свои параметры раскроя задания ({ kerf, trim, … } или null — как в настройках цеха). */
    jobId: Number,
    jobOpt: { type: Object, default: null },
    /** Можно сохранить параметры у задания. */
    canSave: { type: Boolean, default: false },
    /** Печатается пакетом (книжный лист — хлыст уже, подписи считаются под него). */
    pack: { type: Boolean, default: false },
  },
  // busy — начал (пере)считать, ready — посчитал (успешно или с ошибкой): странице задания — для печати пакета;
  // save-opt — сохранить параметры у задания (null — как в настройках цеха)
  emits: ['busy', 'ready', 'stored', 'saved-plan', 'save-opt'],
  template: `
    <!-- Своя страница: профиль, стекло или рамки стеклопакетов — те же заказы -->
    <div v-if="!embedded" class="seg seg--sm no-print" role="group" aria-label="Что раскраивать">
      <button type="button" class="is-active" aria-pressed="true">Профиль</button>
      <button type="button" aria-pressed="false" title="Раскрой стекла по листам — те же заказы" @click="toGlass">Стекло</button>
      <button type="button" aria-pressed="false" title="Рамки стеклопакетов: раскрой спейсера пачками, сборка рамок, бутил, тиокол, сито — те же заказы" @click="toSpacers">Рамки</button>
    </div>

    <!-- Заказы и параметры раскроя -->
    <order-picker v-if="!embedded" v-model="picked" :orders="candidates" :statuses="statuses" :tone="tone" :busy="loading" @run="build" collapsible
                  title="Заказы для раскроя" hint="профиль, армирование, штапик, доборы и москитный профиль — карты резки хлыстов" action="Рассчитать раскрой">${OPTS}
    </order-picker>
    <!-- Внутри задания параметры — по значку ⚙ у итога (свои у задания или как в настройках цеха) -->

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
    <p v-if="loading && !d" class="muted no-print">Оптимизируем раскрой…</p>

    <template v-if="d">
      <!-- ===== Экран: итог строкой, профили кнопками, сразу карты хлыстов ===== -->
      <div class="no-print">
        <div class="cx-sum">
          <div class="cx-sum__title">
            <b :title="'Заказы: ' + d.orders.join(', ')">Раскрой: {{ who(false) }}</b>
            <span class="muted small">{{ d.items }} поз. · {{ d.summary.pieces }} отрезков · {{ optLine }}<template v-if="loading"> · считаем…</template></span>
          </div>
          <div class="statline">
            <span :title="'Хлыстов ' + d.summary.bars + ' — всего ' + num(d.summary.whip_m, 1) + ' м; использование ' + num(d.summary.use_pct, 1) + '% (в деле ' + num(d.summary.used_m, 1) + ' м)'">хлыстов <b>{{ d.summary.bars }}</b></span>
            <span title="Деловые остатки: обрезки не короче «делового остатка» — уходят на склад и режутся первыми">деловые <b class="is-ok">{{ num(d.summary.remnant_m, 1) }} м</b></span>
            <span :title="'Отход ' + num(d.summary.waste_m, 1) + ' м' + (d.summary.waste_pct > 10 ? ' — больше 10%' : '')">отход <b :class="{ 'is-bad': d.summary.waste_pct > 10 }">{{ num(d.summary.waste_pct, 1) }}%</b></span>
          </div>
          <div v-if="d.batch" class="small" title="Сравниваем только новые хлысты после единого подбора складских остатков">
            Раздельно {{ d.batch.separate }} → по карте <b>{{ d.summary.bars }}</b> хл.
            <b v-if="d.batch.delta" :class="d.batch.delta > 0 ? 'is-ok' : 'is-bad'"> · {{ d.batch.delta > 0 ? 'экономия' : 'доп. расход на пары' }} {{ num(Math.abs(d.batch.metres), 3) }} м</b>
          </div>
          <div class="cx-sum__btns">
            <button v-if="embedded" type="button" class="btn btn--ghost btn--xs cx-gear" :class="{ 'is-on': showOpt, 'is-own': hasOwn }" :aria-expanded="showOpt" @click="showOpt = !showOpt"
                    :title="hasOwn ? 'У задания свои параметры раскроя — щёлкните, чтобы посмотреть или поменять' : 'Параметры раскроя: кант, пила, деловой остаток, резка парами — как в настройках цеха'">⚙ {{ hasOwn ? 'свои параметры' : 'параметры' }}</button>
            <router-link v-if="!embedded" class="btn btn--ghost btn--xs" :to="'/cutting/glass?orders=' + d.order_ids.join(',')" title="Стёкла стеклопакетов этих заказов — по листам">Раскрой стекла</router-link>
            <button v-if="!embedded" type="button" class="btn btn--ghost btn--xs" :aria-expanded="showLen" @click="showLen = !showLen" title="Какой длины хлыст выгоднее заказать для этих заказов">Подбор длины</button>
            <a v-if="!d.manual&&!d.saved_manual" class="btn btn--ghost btn--xs" :href="csvUrl">CSV</a>
            <label class="check cx-listchk" title="Печать списком, как у RasKon: по каждому хлысту отрезки строками — угол, длина, угол, изделие и деталь; компактно, на листе A4 стоя. Без галочки — цветные карты хлыстов"><input type="checkbox" v-model="listPrint"> списком</label>
            <button class="btn btn--sm" @click="print" title="Форма для цеха; в окне печати выберите «Сохранить как PDF», чтобы получить файл">🖨 Печать / PDF</button>
          </div>
        </div>
        <!-- Подбор длины хлыста: карту не меняет, только показывает, что заказать -->
        <section v-if="showLen && !embedded" class="card card--tight cx-opt cx-len">
          <p class="cx-opt__t"><b>Какой длины хлыст заказать</b> <span class="muted small">длина в мм × сколько хлыстов; карту раскроя и цены это не меняет</span></p>
          <div class="opt-grid">
            <label class="opt-f"><span>Длина от</span><span class="ig"><input type="number" min="1000" max="12000" step="100" v-model.number="len.from"><i>мм</i></span></label>
            <label class="opt-f"><span>Длина до</span><span class="ig"><input type="number" min="1000" max="12000" step="100" v-model.number="len.to"><i>мм</i></span></label>
            <label class="opt-f"><span>Шаг</span><span class="ig"><input type="number" min="10" step="10" v-model.number="len.step"><i>мм</i></span></label>
          </div>
          <div class="btn-row"><button type="button" class="btn btn--sm" :disabled="len.busy || !picked.length" @click="findLen">{{ len.busy ? 'Считаем…' : 'Подобрать' }}</button></div>
          <p v-if="len.error" class="alert alert--error">{{ len.error }}</p>
          <template v-if="len.rows">
            <p v-if="len.partial" class="muted small">Заказ большой: проверены не все варианты. Увеличьте шаг.</p>
            <div class="cx-len__scroll"><table class="table table--dense">
              <thead><tr><th>Профиль</th><th>Сейчас</th><th>Выгоднее</th><th>Экономия</th></tr></thead>
              <tbody><tr v-for="x in len.rows" :key="x.key">
                <td><b>{{ x.role }}</b> {{ x.sku }}<small v-if="x.color"> · {{ x.color }}</small></td>
                <td class="cx-len__n">{{ x.whip }} × {{ x.whips }}<small>{{ num(x.m, 1) }} м · отход {{ num(x.waste, 0) }}%</small></td>
                <td class="cx-len__n"><template v-if="x.best"><b>{{ x.best.len }} × {{ x.best.whips }}</b><small>{{ num(x.best.m, 1) }} м · отход {{ num(x.best.waste_pct, 0) }}%</small></template><span v-else class="muted">{{ x.none ? 'нет подходящей длины' : 'текущая подходит' }}</span></td>
                <td class="cx-len__n"><b v-if="x.best" class="is-ok">{{ num(x.m - x.best.m, 1) }} м</b><template v-else>—</template></td>
              </tr></tbody>
            </table></div>
            <p class="muted small">Экономия — это сколько метров не придётся покупать. Деловые остатки от длинных хлыстов в ней не вычтены: если они у вас уходят в дело, выгода меньше. Перед заказом уточните у поставщика, даёт ли он такую длину.</p>
          </template>
        </section>
        <!-- Параметры задания: общие — из настроек цеха, у задания можно свои (по ним же режут на планшетах) -->
        <section v-if="embedded && showOpt" class="card card--tight cx-opt">
          <p class="cx-opt__t"><b>Параметры раскроя этого задания</b> <span class="muted small">{{ hasOwn ? 'свои — для этого задания (на планшетах цеха — те же)' : 'как в настройках цеха; поменяйте и сохраните — будут свои у этого задания' }}</span></p>
          ${OPTS}
          <div class="btn-row">
            <button type="button" class="btn btn--sm btn--ghost" :disabled="loading || !picked.length" @click="build">{{ loading ? 'Считаем…' : 'Пересчитать' }}</button>
            <button v-if="canSave" type="button" class="btn btn--sm" :disabled="loading || !d" @click="saveOpt" title="Запомнить параметры у задания: карта в офисе и на планшетах цеха будет по ним">Сохранить для задания</button>
            <button v-if="canSave && hasOwn" type="button" class="btn btn--sm btn--ghost" :disabled="loading" @click="resetOwn" title="Убрать свои параметры — как в настройках цеха">Как в настройках цеха</button>
          </div>
        </section>
        <ul v-if="offNorm.length" class="warnings">
          <li>⚠ Карта посчитана не по параметрам задания ({{ offNorm.join(', ') }}) — на планшетах цеха карта будет по сохранённым.
            <button v-if="canSave" type="button" class="btn btn--xs" :disabled="loading" @click="saveOpt">Сохранить для задания</button>
            <button type="button" class="btn btn--ghost btn--xs" :disabled="loading" @click="resetOpt">Вернуть</button></li>
        </ul>
        <section v-if="d.from_remnants && d.from_remnants.length" class="card card--tight">
          <h4 class="cx-h">Режется из деловых остатков склада <small class="muted">{{ d.remnants_used.length }} ост. · {{d.stock_pieces}} дет. · {{d.stock_net_m}} м нетто</small></h4>
          <div v-for="g in d.from_remnants" :key="'fr' + g.sku + '|' + (g.color || '')" class="rem-used">
            <b>{{ g.sku }}{{ g.color ? ' · ' + g.color : '' }}</b> <span class="muted small">{{ g.name }}</span>
            <div v-for="b in g.bars" :key="b.id" class="rem-used__bar"><span class="pill pill--teal">R{{b.id}} · {{ b.len }} мм · {{b.place || 'без адреса'}}</span>
              → {{ b.pieces.map((p) => p.len + (p.mark ? ' (' + p.mark + ')' : '')).join(' + ') }} <span class="muted">· останется {{ b.free }} мм</span></div>
          </div>
        </section>
        <ul v-if="d.errors.length" class="warnings"><li v-for="e in d.errors" :key="e">⚠ {{ e }}</li></ul>

        <!-- Профили: рама, створка, импост, штапик, армирование — каждый своей картой; «Все» — подряд -->
        <nav v-if="d.articles.length > 1" class="cx-arts" aria-label="Профиль">
          <button type="button" class="cx-art" :class="{ 'is-on': sel === 'all' }" :aria-pressed="sel === 'all'" @click="sel = 'all'">Все <small>{{ d.summary.bars }} хл.</small></button>
          <button v-for="a in d.articles" :key="'n' + akey(a)" type="button" class="cx-art" :class="{ 'is-on': sel === akey(a) }" :aria-pressed="sel === akey(a)"
                  :title="a.sku + ' — ' + a.name + (a.color ? ', ' + a.color : '')" @click="sel = akey(a)"><span>{{ roleT(a) }}</span> <b>{{ a.sku }}</b><i v-if="a.color">{{ a.color }}</i> <small>{{ a.whips }} хл.</small></button>
        </nav>

        <!-- Карты: хлысты крупно, в отрезке — длина, деталь и изделие -->
        <p v-if="embedded&&jobId&&!d.revision" class="warnings">Пробный раскрой. Сверьте сохранённую карту задания перед резкой. <button type="button" @click="resetOpt">Карта цеха</button></p>
        <b v-if="d.saved_manual&&!d.manual">Ручная карта задания · на планшетах после обновления</b>
        <div v-if="d.manual" class="wb-tools" role="status">
          <button v-if="embedded&&canSave&&d.revision" type="button" :disabled="loading||storing" @click="saveManual">Сохранить для цеха</button>
          <b>Ручная карта для печати</b> Только до перерасчёта. Склад и планшеты без изменений.
          <button type="button" @click="undoCut(false)" :disabled="loading">Отменить перенос</button>
          <button type="button" @click="undoCut(true)" :disabled="loading">Вернуть автоматическую</button>
        </div>
        <div ref="mapsEl" class="cx-maps">
          <section v-for="a in shownArts" :key="'m' + akey(a)" class="card card--tight cx-card">
            <div class="cx-card__head">
              <b class="cx-card__role">{{ roleT(a) }}</b><b>{{ a.sku }}{{ a.color ? ' · ' + a.color : '' }}</b><span>{{ a.name }}</span>
              <span class="muted small">хлыст {{ a.whip }} мм · <b>{{ a.whips }}</b> шт{{ a.paired ? ' (парами)' : '' }} · отрезков {{ a.pieces }} · отход {{ num(a.waste_pct, 0) }}% · деловой от {{ a.remnant_min ?? d.options.remnant_min }} мм · пропил {{ a.kerf }} мм</span>
            </div>
            <div v-if="a.batch" class="small muted">Заказов {{ a.batch.orders }} · раздельно {{ a.batch.separate }} хл. · вместе {{ a.batch.joint }} хл. · {{ a.batch.split ? 'выбрана раздельная резка' : a.batch.delta < 0 ? 'сохранены заданные пары' : 'общая карта' }}</div>
            <ul v-if="a.oversize.length" class="warnings"><li v-for="o in a.oversize" :key="o">⚠ Длиннее хлыста: {{ o }}</li></ul>
            <button v-if="(!embedded||canSave&&d.revision)&&!stored&&!a.oversize.length&&!d.errors.length" class="btn btn--xs btn--ghost" :disabled="loading||storing" type="button" @click="toggleMove(a)">{{editing===a?'Закрыть перенос':'Перенести отрезок'}}</button>
            <div v-if="editing===a" class="cut-move">
              <small>Выберите деталь, затем укажите хлыст или перетащите её в нужную строку. До сохранения вариант действует только для печати.</small>
              <strong role="status">{{moveMessage}}</strong>
              <div v-for="(b,i) in a.bars" :key="i" @dragover.prevent @drop.prevent="placeCut(a,i)">
                <button class="btn btn--xs" type="button" :disabled="!moving||moving.from===i" @click="placeCut(a,i)">→ №{{b.n}}</button>
                <button type="button" v-for="(p,k) in b.pieces" :key="k" class="cut-chip" :aria-pressed="moving?.from===i&&moving.index===k" draggable="true"
                  :title="p.mark+' · '+p.label+' · '+angle(p.angle)" @dragstart="pickCut(a,i,k,$event)" @click="pickCut(a,i,k)">{{p.len}} · {{shortMark(p.mark)}}</button>
                <small>Остаток {{b.free}} мм</small>
              </div>
              <button class="btn btn--xs" type="button" :disabled="!moving" @click="placeCut(a,a.bars.length)">На новый хлыст / пару</button>
            </div>
            <div class="cx-map">
              <div v-for="(g, gi) in grouped(a)" :key="gi" class="cx-row cx-row--big" :class="{ 'is-pair': g.bar.count > 1, 'is-solo': a.paired && g.bar.count === 1 }">
                <!-- Пара (два хлыста сложены вместе) — красной плашкой «2 хлыста»; одиночный среди пар — «1 хлыст» -->
                <span class="cx-row__n" :class="{ 'is-pair': g.bar.count > 1 }" :title="g.title">{{ g.label }}<small v-if="g.whips > 1 && g.bar.count === 1">×{{ g.whips }}</small>
                  <em v-if="g.bar.count > 1" class="cx-pair">{{ g.bar.count }} хлыста</em>
                  <em v-else-if="a.paired" class="cx-solo">1 хлыст</em></span>
                <cut-bar :bar="g.bar" :whip="a.whip" :kerf="+a.kerf" :trim="+(a.trim ?? d.options.trim)" :trim-end="+(a.trim_end ?? d.options.trim_end)" :color="color" big :height="26" :scale="scaleOf(a)" :mark-text="shortMark"/>
                <span class="cx-row__pct" :class="{ 'is-low': g.bar.pct < 70 }">{{ num(g.bar.pct, 0) }}%</span>
              </div>
            </div>
          </section>
        </div>

        <!-- Сводка по хлыстам — свёрнута: на шаге задания главное — сами карты -->
        <details class="card card--tight cx-fold" :open="!embedded">
          <summary>Сводка по хлыстам <small class="muted">— сколько хлыстов какого профиля взять</small></summary>
          <table class="cx-total">
            <thead><tr><th>Артикул</th><th>Наименование</th><th class="c">Хлыст, мм</th><th class="c">Хлыстов</th><th class="c">Отрезков</th><th class="c">Пропил</th><th class="c">Исп.</th><th class="c">Деловые, м</th><th class="c">Отход</th></tr></thead>
            <tbody>
              <template v-for="(list, g) in byGroup" :key="g">
                <tr class="cx-total__grp"><td colspan="9">{{ g }}</td></tr>
                <tr v-for="a in list" :key="akey(a)" @click="sel = akey(a)">
                  <td><b>{{ a.sku }}</b><span v-if="a.color" class="cx-color"> · {{ a.color }}</span></td><td class="cx-total__name">{{ a.name }}</td><td class="c">{{ a.whip }}</td>
                  <td class="c"><b class="cx-big">{{ a.whips }}</b><small v-if="a.paired" class="muted"> парами</small></td>
                  <td class="c">{{ a.pieces }}</td><td class="c muted">{{ a.kerf }}</td>
                  <td class="c">{{ num(a.use_pct, 0) }}%</td><td class="c">{{ num(a.remnant_m, 2) }}</td>
                  <td class="c" :class="{ 'text-danger': a.waste_pct > 10 }">{{ num(a.waste_pct, 0) }}%</td>
                </tr>
              </template>
              <tr class="cx-total__sum"><td colspan="3">Итого</td><td class="c"><b class="cx-big">{{ d.summary.bars }}</b></td><td class="c">{{ d.summary.pieces }}</td><td></td>
                <td class="c">{{ num(d.summary.use_pct, 0) }}%</td><td class="c">{{ num(d.summary.remnant_m, 2) }}</td><td class="c">{{ num(d.summary.waste_pct, 0) }}%</td></tr>
            </tbody>
          </table>
        </details>

        <!-- Деловые остатки и маркировка -->
        <div class="cx-bottom">
          <section class="card card--tight">
            <h4 class="cx-h">Деловые остатки <small class="muted">по нормам артикулов · на склад</small>
              <button v-if="!d.manual && canStore && (d.remnants.length || d.remnants_used?.length)" class="btn btn--xs" :disabled="stored || storing || loading || !!d.errors.length" @click="storeRem"
                      title="Положить эти обрезки на склад деловых остатков, а использованные остатки списать">{{ storing ? 'Проведение…' : stored || 'Сохранить остатки на склад' }}</button></h4>
            <p v-if="!d.remnants.length" class="muted small">Деловых остатков нет.</p>
            <table v-else class="cx-small">
              <thead><tr><th>Артикул</th><th>Наименование</th><th class="c">Длина, мм</th><th class="c">Шт</th></tr></thead>
              <tbody><tr v-for="r in remnantsSorted" :key="r.sku + '|' + (r.color || '') + '|' + r.len"><td><b>{{ r.sku }}</b></td><td>{{ r.name }}</td><td class="c"><b>{{ r.len }}</b></td><td class="c">{{ r.qty }}</td></tr></tbody>
            </table>
          </section>
          <section class="card card--tight">
            <h4 class="cx-h">Изделия <small class="muted">на отрезках — номер без года: «0004/3» — заказ 2026-0004, изделие 3</small></h4>
            <div class="cx-legend">
              <div v-for="(text, mark) in d.legend" :key="mark"><span class="mark" :style="{ background: color(mark) }">{{ shortMark(mark) }}</span> {{ text }}</div>
            </div>
            <p class="muted small">«#2» — второй экземпляр. ДО — деловой остаток, V — рез импоста под сварку.</p>
          </section>
        </div>
      </div>

      <!-- ===== Печать / PDF: белый лист, хлысты крупно, подписи — в отрезках; каждый профиль — своей картой ===== -->
      <div class="cx-print" :class="{ 'cx-print--pages': manyPages && !listPrint, 'cx-print--list': listPrint }">
        <div class="cx-print__head">
          <b>КАРТА РАСКРОЯ <template v-if="d.manual">· РУЧНОЙ ВАРИАНТ · вне планшетов и склада</template><template v-else-if="d.saved_manual"> · РУЧНАЯ КАРТА ЗАДАНИЯ</template></b>
          <span>Заказы: {{ who(true) }}</span>
          <span>Кант: начало {{ d.options.trim }} / конец {{ d.options.trim_end }} мм · пила {{ d.options.kerf }} мм · болгарка {{ d.options.kerf_reinf }} мм · общий порог {{ d.options.remnant_min }} мм<template v-if="d.options.tail_to"> · без остатков {{ d.options.tail_from }}–{{ d.options.tail_to }} мм</template><template v-if="d.options.sizes_max"> · размеров на хлысте до {{ d.options.sizes_max }}</template><template v-if="aluLine"> · {{ aluLine }}</template></span>
        </div>
        <table class="cxp-table cxp-total">
          <thead><tr><th>Профиль</th><th>Артикул</th><th>Наименование</th><th>Хлыст</th><th>Хлыстов</th><th>Отрезков</th><th>Деловые</th></tr></thead>
          <tbody>
            <tr v-for="a in d.articles" :key="'pt' + akey(a)"><td>{{ roleT(a) }}</td><td><b>{{ a.sku }}{{ a.color ? ' · ' + a.color : '' }}</b></td><td>{{ a.name }}</td><td>{{ a.whip }}</td><td><b>{{ a.whips }}</b>{{ a.paired ? ' (пары)' : '' }}</td><td>{{ a.pieces }}</td><td>{{ num(a.remnant_m, 2) }} м</td></tr>
            <tr class="cxp-sum"><td colspan="4">ИТОГО</td><td><b>{{ d.summary.bars }}</b></td><td>{{ d.summary.pieces }}</td><td>{{ num(d.summary.remnant_m, 2) }} м</td></tr>
          </tbody>
        </table>

        <div v-if="d.from_remnants?.length" class="cxp-art">
          <div class="cxp-art__head">Взять со склада до начала резки</div>
          <div v-for="g in d.from_remnants" :key="g.sku+'|'+g.color">
            <div v-for="b in g.bars" :key="b.id"><b>R{{b.id}} · {{b.place||'без адреса'}} · {{g.sku}} {{g.color}} · {{b.len}} мм</b> → {{b.pieces.map(p=>p.len+' '+(p.mark||'')).join(' + ')}} · остаток {{b.free}} мм</div>
          </div>
        </div>
        <!-- Списком (как RasKon): хлыст — строкой «артикул, наименование, хлыст, остаток», под ним отрезки: угол · длина · угол · фигурка · изделие и деталь -->
        <table v-if="listPrint" class="cxp-list">
          <thead><tr><th>Артикул</th><th>Наименование</th><th class="c">Хлыст</th><th class="c">Ост.</th><th class="c" colspan="3">Угол · длина · угол</th><th></th><th>Изделие · деталь</th><th class="c">✓</th></tr></thead>
          <template v-for="a in d.articles" :key="'pl' + akey(a)">
            <tbody v-for="(g, gi) in grouped(a)" :key="'plb' + gi" class="cxp-list__bar" :class="{ 'is-pair': g.bar.count > 1 }">
              <tr class="cxp-list__head">
                <td><b>{{ a.sku }}</b><span v-if="a.color"> · {{ a.color }}</span></td>
                <td>{{ roleT(a) }} · {{ a.name }}</td>
                <td class="c"><b>{{ a.whip }}</b></td>
                <td class="c"><b>{{ g.bar.free }}</b><small v-if="g.bar.remnant"> ДО</small></td>
                <td colspan="5" class="cxp-list__n">хлыст {{ g.label }}<template v-if="g.whips > 1"> — {{ g.whips }} шт</template><b v-if="g.bar.count > 1" class="cxp-pair">{{ g.bar.count }} хлыста вместе</b></td>
                <td class="c cxp-ok">☐</td>
              </tr>
              <tr v-for="(p, j) in g.bar.pieces" :key="j">
                <td colspan="4"></td>
                <td class="c cxp-list__a">{{ ends(p.angle)[0] }}</td><td class="c"><b class="cxp-list__len">{{ p.len }}</b></td><td class="c cxp-list__a">{{ ends(p.angle)[1] }}</td>
                <td class="cxp-list__fig"><svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><polygon :points="shape(p.angle)"/></svg></td>
                <td class="cxp-list__mk">{{ shortMark(p.markShown ?? p.markList ?? p.mark) }} <span>{{ p.label }}</span></td>
                <td></td>
              </tr>
            </tbody>
          </template>
        </table>
        <div v-for="a in (listPrint ? [] : d.articles)" :key="'pa' + akey(a)" class="cxp-art cxp-art--map">
          <div class="cxp-art__head"><b class="cxp-role">{{ roleT(a) }}</b> <b>{{ a.sku }}{{ a.color ? ' · ' + a.color : '' }}</b> {{ a.name }}
            <span>· хлыст {{ a.whip }} мм · {{ a.whips }} шт{{ a.paired ? ' (режутся парами)' : '' }} · пропил {{ a.kerf }} мм</span></div>
          <table class="cxp-table">
            <thead><tr><th class="cxp-n">Хл.</th><th>Отрезки по порядку — на каждом длина, деталь и изделие</th><th class="cxp-rest">Остаток</th><th class="cxp-ok">✓</th></tr></thead>
            <tbody>
              <tr v-for="(g, gi) in grouped(a)" :key="'pb' + gi" :class="{ 'is-pair': g.bar.count > 1 }">
                <td class="cxp-n"><b>{{ g.label }}</b><div v-if="g.bar.count > 1" class="cxp-pair">{{ g.bar.count }} хлыста</div><div v-else-if="a.paired" class="cxp-times">1 хлыст</div>
                  <div v-if="g.whips > 1 && g.bar.count === 1" class="cxp-times">{{ g.whips }} хл.</div></td>
                <td class="cxp-barcell"><cut-bar class="cxp-bar" :bar="g.bar" :whip="a.whip" :kerf="+a.kerf" :trim="+(a.trim ?? d.options.trim)" :trim-end="+(a.trim_end ?? d.options.trim_end)" :color="color" big print :height="24" :scale="(pack ? 520 : 860) / a.whip" :mark-text="shortMark"/></td>
                <td class="cxp-rest"><b>{{ g.bar.free }}</b><br><small>{{ g.bar.remnant ? 'ДО' : 'отход' }}</small></td>
                <td class="cxp-ok">☐</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="d.remnants.length" class="cxp-art">
          <div class="cxp-art__head"><b>Деловые остатки — на склад</b></div>
          <table class="cxp-table">
            <thead><tr><th>Артикул</th><th>Наименование</th><th>Длина, мм</th><th>Шт</th></tr></thead>
            <tbody><tr v-for="r in remnantsSorted" :key="'pr' + r.sku + '|' + (r.color || '') + '|' + r.len"><td><b>{{ r.sku }}</b></td><td>{{ r.name }}</td><td><b>{{ r.len }}</b></td><td>{{ r.qty }}</td></tr></tbody>
          </table>
        </div>
        <div class="cxp-art">
          <div class="cxp-art__head"><b>Изделия</b> <span>· на отрезках — номер без года</span></div>
          <div class="cxp-legend"><span v-for="(text, mark) in d.legend" :key="'pl' + mark"><b>{{ shortMark(mark) }}</b> — {{ text }}</span></div>
        </div>
        <footer class="sheet__foot"><span>Начальник производства: ____________________</span><b>Результаты расчётов требуют обязательной проверки</b><span>напечатано {{ new Date().toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) }}</span></footer>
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
    const OWN_KEYS = ['kerf', 'kerf_reinf', 'trim', 'trim_end', 'remnant_min', 'whip', 'pairs', 'tail_from', 'tail_to', 'sizes_max'];
    const own = () => (props.jobOpt && typeof props.jobOpt === 'object' ? props.jobOpt : {});
    const opt = reactive({ kerf: null, kerf_reinf: null, trim: null, trim_end: null, remnant_min: null, whip: null, pairs: null, tail_from: null, tail_to: null, sizes_max: null, use_remnants: props.embedded ? false : null });
    if (props.embedded) for (const k of OWN_KEYS) if (own()[k] !== undefined && own()[k] !== null) opt[k] = own()[k];
    const canStore = computed(() => can('cutting') || can('jobs'));
    const stored = ref(false),storing=ref(false);
    async function storeRem() {
      if(stored.value||storing.value||loading.value||!d.value||d.value.manual||d.value.errors.length)return;
      const plan=d.value;
      error.value='';
      const n = d.value.remnants.reduce((a, r) => a + r.qty, 0), u = d.value.remnants_used?.length || 0;
      if (!confirm(`На склад: ${n} деловых остатков${u ? `, списать использованные остатки: ${u}` : ''}. Делайте это, когда раскрой действительно пошёл в работу.`)) return;
      try {
        storing.value=true;
        const response=await api.storeRemnants({...(plan.revision?{job_id:props.jobId,revision:plan.revision}:{}),order_ids:plan.order_ids, remnants:plan.remnants,used:plan.remnants_used||[],source:'Раскрой '+plan.orders.join(', ')});
        if(d.value===plan)stored.value=response.duplicate?'Уже проведено · повтор пропущен':'✓ на складе';
        emit('stored');
      } catch (e) { error.value = e.message; } finally {storing.value=false}
    }
    const d = ref(null);
    const editing=ref(null),moving=ref(null),moveMessage=ref('');
    let original=null,history=[];
    function toggleMove(a){editing.value=editing.value===a?null:a;moving.value=null;moveMessage.value=''}
    function pickCut(a,from,index,event){
      moving.value={a,from,index};moveMessage.value='Выбрано · '+a.bars[from].pieces[index].len+' мм';
      event?.dataTransfer?.setData('text/plain','cut');
    }
    function placeCut(a,to){
      const m=moving.value,idx=d.value.articles.indexOf(a);
      if(loading.value||storing.value||stored.value||(props.embedded&&(!props.canSave||!d.value.revision))||!m||m.a!==a||idx<0)return;
      try{
        const after=moveCut(d.value,idx,m.from,m.index,to);
        after.moves=[...(d.value.moves||[]),[idx,m.from,m.index,to]];
        original??=d.value;history.push(d.value);if(history.length>20)history.shift();
        d.value=after;editing.value=d.value.articles[idx];moving.value=null;moveMessage.value='Перенесено. Итоги и остатки обновлены.';
      }catch(e){moveMessage.value=e.message}
    }
    function undoCut(all){
      if(!original||loading.value)return;
      d.value=all?original:(history.pop()||original);
      toggleMove(null);
      if(!d.value.manual){original=null;history=[]}
    }
    const loading = ref(false);
    const error = ref('');
    // Какой профиль показан: 'all' — все карты подряд, иначе ключ профиля
    const sel = ref('all');
    const showOpt = ref(false);
    // Подбор длины хлыста: отдельный запрос с теми же параметрами
    const showLen = ref(false);
    const len = reactive({ from: 5000, to: 6500, step: 100, busy: false, error: '', rows: null, partial: false });
    async function findLen() {
      len.busy = true; len.error = ''; len.rows = null;
      try {
        const r = (await api.cutting({ ...query(), len_from: len.from || 0, len_to: len.to || 0, len_step: len.step || 0 })).data;
        len.partial = r.lengths_partial;
        len.rows = r.articles.map((a) => {
          const best = [...(a.lengths || [])].sort((x, y) => x.m - y.m || x.whips - y.whips)[0];
          return { key: akey(a), role: roleT(a), sku: a.sku, color: a.color, whip: a.whip, whips: a.whips, m: a.whip_m, waste: a.waste_pct,
            none: !best, best: best && best.m < a.whip_m - 0.05 && !a.oversize.length ? best : null };
        });
      } catch (e) { len.error = e.message; } finally { len.busy = false; }
    }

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
        const key = JSON.stringify([b.count, b.free, b.remnant, b.pieces.map(p => [p.len, p.angle, p.label, p.mateLabel])]);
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
    // Профиль словом — рама, створка, импост…: цех видит, какую карту взять
    const ROLE_T = { frame: 'Рама', sash: 'Створка', mullion: 'Импост', threshold: 'Порог', threshold_pvc: 'Порог', bead: 'Штапик', addon: 'Добор',
      reinf_frame: 'Арм. рамы', reinf_sash: 'Арм. створки', reinf_mullion: 'Арм. импоста', mosq_profile: 'Москитный профиль' };
    const roleT = (a) => ROLE_T[a.role] || a.group || '';
    /** Метка изделия на отрезке — без года заказа: «2026-0004/3#2» → «0004/3#2». */
    const shortMark = (m) => String(m ?? '').replace(/(^|[\s+])20\d\d-/g, '$1');
    const shownArts = computed(() => (d.value?.articles || []).filter((a) => sel.value === 'all' || akey(a) === sel.value));
    // Большой раскрой — в печати каждый профиль с нового листа (рама, створка, импост, штапик — отдельными картами)
    const manyPages = computed(() => (d.value?.articles || []).reduce((n, a) => n + grouped(a).length, 0) > 24);
    // Печать списком (как RasKon) — выбор запоминается в браузере
    const listPrint = ref(localStorage.getItem('cx.print.list') === '1');
    watch(listPrint, (v) => localStorage.setItem('cx.print.list', v ? '1' : '0'));
    /** Углы торцов отрезка: 45 → 45°, 45°; «90/45» → 90°, 45°; V-рез — V. */
    const ends = (a) => (a === 'V' ? ['V', 'V'] : String(a ?? 45).includes('/') ? String(a).split('/').map((v) => v + '°') : [a + '°', a + '°']);
    /** Фигурка отрезка: торец 45° — скос, 90° — прямо, V — вырез. */
    const shape = (a) => {
      if (a === 'V') return '1,1 99,1 93,12 99,23 1,23 7,12';
      const [l, r] = ends(a).map((v) => parseFloat(v) < 89.5);
      return `${l ? 9 : 1},1 ${r ? 91 : 99},1 99,23 1,23`;
    };
    // Ширина карты на экране — подписи в отрезках подбираются под неё (как на планшетах цеха)
    const mapsEl = ref(null);
    const mapW = ref(0);
    let ro = null;
    watch(mapsEl, (el) => {
      ro?.disconnect();
      if (!el || typeof ResizeObserver === 'undefined') return;
      ro = new ResizeObserver(([e]) => { mapW.value = Math.round(e.contentRect.width); });
      ro.observe(el);
    });
    onUnmounted(() => ro?.disconnect());
    // хлыст = ширина карты − поля карточки − номер − % (см. .cx-row--big)
    const scaleOf = (a) => Math.max(0.02, ((mapW.value || 1000) - 22 - 64 - 44 - 16) / (+a.whip || 6000));
    const remnantsSorted = computed(() => [...(d.value?.remnants || [])].sort((x, y) => x.sku.localeCompare(y.sku) || y.len - x.len));
    const remnantPcs = computed(() => (d.value?.remnants || []).reduce((n, r) => n + r.qty, 0));
    const marks = computed(() => Object.keys(d.value?.legend || {}));
    // Цвет — по позиции (без номера экземпляра), чтобы все экземпляры одного изделия были одного цвета.
    const colorOf = computed(() => markColors(marks.value));
    const color = (mark) => colorOf.value(mark);
    const angle = (a) => (a === 'V' ? 'V' : String(a).split('/').map((v) => v + '°').join('/'));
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
    const toSpacers = () => router.push({ path: '/cutting/spacers', query: picked.value.length ? { orders: picked.value.join(',') } : {} });

    // ----- Внутри задания: параметры — настройки цеха, поверх них свои у задания (по ним же режут на планшетах) -----
    const hasOwn = computed(() => Object.keys(own()).length > 0);
    /** Сохранённые параметры задания: настройки цеха (из ответа раскроя) + свои. */
    const saved = computed(() => (d.value?.defaults ? { ...d.value.defaults, ...own() } : null));
    /** Чем карта отличается от сохранённых параметров — тогда на планшетах цеха карта другая. */
    const offNorm = computed(() => {
      const o = d.value?.options, b = saved.value;
      if (!props.embedded || !o || !b) return [];
      const out = Object.entries(NORM).filter(([k]) => +o[k] !== +b[k]).map(([, t]) => t);
      if (!!o.pairs !== !!b.pairs) out.push(o.pairs ? 'резка парами' : 'без резки парами');
      if (o.use_remnants) out.push('остатки склада');
      return out;
    });
    /** Параметры одной строкой — под заголовком итога. */
    const optLine = computed(() => {
      const o = d.value?.options;
      return o ? `кант ${o.trim}/${o.trim_end} · пила ${o.kerf} · болгарка ${o.kerf_reinf} · деловой от ${o.remnant_min} мм${o.pairs && d.value.articles?.some((a) => a.paired) ? ' · парами' : ''}` + (o.tail_to ? ` · без остатков ${o.tail_from}–${o.tail_to} мм` : '') + (o.sizes_max ? ` · размеров на хлысте до ${o.sizes_max}` : '') + (o.use_remnants ? ' · с остатками склада' : '') + (aluLine.value ? ' · ' + aluLine.value : '') : '';
    });
    /** Алюминий в раскрое — свои припуски пилы (настройки): кант и пропил. */
    const aluLine = computed(() => {
      const o = d.value?.options;
      return o && o.kerf_alu != null && d.value.articles?.some((a) => a.alu) ? `алюминий: кант ${o.trim_alu}/${o.trim_end_alu} · пила ${o.kerf_alu} мм` : '';
    });
    /** Вернуть сохранённые параметры задания и пересчитать. */
    function resetOpt() {
      for (const k of Object.keys(opt)) opt[k] = null;
      opt.use_remnants = false;
      for (const k of OWN_KEYS) if (own()[k] !== undefined && own()[k] !== null) opt[k] = own()[k];
      build(true);
    }
    /** Свои параметры у задания: только то, что отличается от настроек цеха (всё как в настройках — null). */
    function saveOpt() {
      const o = d.value?.options, def = d.value?.defaults;
      if (!o || !def) return;
      // что сейчас в полях (пустое поле — как в последнем расчёте), а не только последний расчёт: поменяли и сразу «Сохранить»
      const cur = (k) => (opt[k] !== null && opt[k] !== undefined && opt[k] !== '' ? opt[k] : o[k]);
      const out = {};
      for (const k of Object.keys(NORM)) if (Number.isFinite(+cur(k)) && +cur(k) !== +(def[k] ?? 0)) out[k] = +cur(k);
      const pairs = opt.pairs === null || opt.pairs === undefined ? !!o.pairs : !!opt.pairs;
      if (pairs !== !!def.pairs) out.pairs = pairs;
      emit('save-opt', Object.keys(out).length ? out : null);
      opt.use_remnants = false;
      build(); // карта — по сохранённым параметрам (как на планшетах цеха)
    }
    function resetOwn() {
      for (const k of Object.keys(opt)) opt[k] = null;
      opt.use_remnants = false;
      emit('save-opt', null);
      build();
    }

    // Номер расчёта: ответ прежнего расчёта (состав задания поменялся, пока считали) не ложится поверх нового
    let runNo = 0;
    async function saveManual(){
      if(!props.canSave||!props.jobId||!d.value?.manual||!d.value.revision||loading.value||storing.value)return;
      const plan=d.value;
      storing.value=true;error.value='';
      try{
        await api.updateJob(props.jobId,{manual_plan:{revision:plan.revision,moves:plan.moves}});
        emit('saved-plan'); // задание перечитает карту и откроет раскрой заново
      }catch(e){error.value=e.message}finally{storing.value=false}
    }
    async function build(savedPlan=false) {
      const my = ++runNo;
      loading.value = true;
      emit('busy');
      error.value = '';
      try {
        // Внутри задания адрес страницы — задания (шаг), его не трогаем
        if (!props.embedded) router.replace({ query: { orders: picked.value.join(',') } });
        let r;
        if(props.embedded&&props.jobId&&savedPlan===true)r=(await api.jobSheets(props.jobId)).data.cutting;
        else r=(await api.cutting(query())).data;
        if (my !== runNo) return;
        toggleMove(null);original=null;history=[];
        d.value = r;
        len.rows = null;
        for (const k of ['kerf', 'kerf_reinf', 'trim', 'trim_end', 'remnant_min', 'pairs']) opt[k] ??= d.value.options[k];
        if (sel.value !== 'all' && !r.articles.some((a) => akey(a) === sel.value)) sel.value = 'all';
        stored.value = r.posted?'✓ на складе':false;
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
        if (picked.value.length) build(true); else { runNo++; loading.value = false; d.value = null; emit('ready'); }
      });
    }

    onMounted(async () => {
      if (props.embedded) {
        // Раскрой — сразу; список заказов нужен только для подписи «чьи заказы» (нет прав — подпись номерами)
        api.cuttingCandidates().then((r) => { candidates.value = r.data; statuses.value = r.statuses; }).catch(() => {});
        if (picked.value.length) build(true); else emit('ready');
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

    return { saveManual,editing,moving,moveMessage,toggleMove,pickCut,placeCut,undoCut,showLen, len, findLen, canStore, storing, stored, storeRem, grouped, candidates, statuses, picked, opt, d, loading, error, sel, showOpt, byGroup, remnantsSorted, remnantPcs, color, angle, pickStatus, csvUrl, build,
      toGlass, toSpacers, offNorm, optLine, aluLine, resetOpt, hasOwn, saveOpt, resetOwn, roleT, shortMark, shownArts, manyPages, listPrint, ends, shape, mapsEl, scaleOf,
      akey, who, num, tone: STATUS_TONE, print: () => window.print() };
  },
};
