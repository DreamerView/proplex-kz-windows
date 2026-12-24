import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num, money, date, STATUS_TONE } from '../format.js';
import CutBar from '../components/CutBar.js';
import { markColors } from '../markColors.js';
import OrderPicker from '../components/OrderPicker.js';
import SettingsForm from '../components/SettingsForm.js';
import { ordersByClient } from './CuttingView.js';

// Параметры своей страницы запоминаются, пока открыта вкладка (как у раскроя стекла)
const LS_OPT = 'scut.opt';
const loadOpt = () => { try { const v = JSON.parse(sessionStorage.getItem(LS_OPT) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
const keepOpt = (v) => { try { sessionStorage.setItem(LS_OPT, JSON.stringify(v)); } catch (e) { /* хранилище недоступно — не страшно */ } };

/** Длина без лишних нулей и без пробелов-разрядов: 1188, 15,5. */
const mm = (v) => String(Math.round((+v || 0) * 10) / 10).replace('.', ',');
const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
const barsN = (n) => n + ' ' + plural(n, 'хлыст', 'хлыста', 'хлыстов');
/** Окно (позиция заказа) по метке рамки: «2026-0004/3#1 С1 к2» → «2026-0004/3». */
const win = (m) => String(m ?? '').split(' ')[0].split('#')[0];
/** Метка без года заказа: «2026-0004/3#1 С1 к2» → «0004/3#1 С1 к2». */
const shortMark = (m) => String(m ?? '').replace(/(^|[\s+,])(\D*?)20\d\d-/g, '$1$2');
const KIND = { alu: 'алюминиевая', warm: 'тёплая рамка' };
const groupName = (g) => `${mm(g.w)} мм · ${KIND[g.kind] || g.kind} · ${g.butyl ? 'с бутилом' : 'без бутила'}`;
const buildText = (b) => (b === 'bend' ? 'гибка: рамка из одного отрезка, стык — прямым соединителем' : 'резка: 4 отрезка, углы — уголками');

/** Параметры: спейсер, как раскраивать, сколько хлыстов пила режет за раз. На своей странице — в выборе заказов, внутри задания — в свёрнутом блоке. */
const SP_OPTS = `
      <div class="opt-grid sp-opts">
        <div class="opt-f" title="Спейсер без бутила (бутил наносят в цеху) или с уже нанесённым бутилом — у них разные длины хлыстов"><span>Спейсер</span>
          <div class="seg seg--sm" role="group" aria-label="Спейсер">
            <button type="button" :class="{ 'is-active': cur.pref === 'plain' }" :aria-pressed="cur.pref === 'plain'" @click="setOpt('pref', 'plain')">без бутила</button>
            <button type="button" :class="{ 'is-active': cur.pref === 'butyl' }" :aria-pressed="cur.pref === 'butyl'" @click="setOpt('pref', 'butyl')">с бутилом</button>
          </div></div>
        <div class="opt-f" title="Пачками — побольше одинаковых хлыстов: пила режет их разом. Экономно — меньше отходов, но хлысты разные"><span>Раскрой</span>
          <div class="seg seg--sm" role="group" aria-label="Раскрой">
            <button type="button" :class="{ 'is-active': cur.mode === 'bundle' }" :aria-pressed="cur.mode === 'bundle'" @click="setOpt('mode', 'bundle')">пачками</button>
            <button type="button" :class="{ 'is-active': cur.mode === 'economy' }" :aria-pressed="cur.mode === 'economy'" @click="setOpt('mode', 'economy')">экономно</button>
          </div></div>
        <label class="opt-f" title="Сколько одинаковых хлыстов пила режет за один раз — столько хлыстов в пачке"><span>Пила режет за раз</span>
          <span class="ig"><input type="number" min="1" max="200" step="1" v-model.number="opt.bundle" :placeholder="String(defaults.bundle ?? '')"><i>хл.</i></span></label>
      </div>`;

/**
 * Рамки стеклопакетов своего производства: раскрой спейсера (дистанционной рамки) пачками одинаковых хлыстов для пилы,
 * рамки для сборки по размерам, фигурные рамки (гнуть по месту) и расход — бутил, тиокол (основа и отвердитель), сито,
 * уголки и прямые соединители, аргон. Считает сервер (GET /cutting/spacers); длину хлыста группы можно выбрать.
 * Печать / PDF — «Карта раскроя спейсера» для цеха. embedded — внутри задания (заказы задания, параметры свёрнуты).
 */
export default {
  name: 'SpacerCutView',
  components: { CutBar, OrderPicker, SettingsForm },
  inheritAttrs: false,
  props: {
    /** id заказов (внутри задания). */
    orders: { type: Array, default: () => [] },
    /** Встроен в страницу задания: без выбора заказов и адреса страницы, параметры свёрнуты. */
    embedded: { type: Boolean, default: false },
    /** Печатается пакетом (книжный лист — хлыст уже). */
    pack: { type: Boolean, default: false },
  },
  // busy — начал (пере)считать, ready — посчитал (успешно или с ошибкой): странице задания — для печати пакета
  emits: ['busy', 'ready'],
  template: `
    <!-- Своя страница: профиль, стекло или рамки — те же заказы -->
    <div v-if="!embedded" class="seg seg--sm no-print" role="group" aria-label="Что раскраивать">
      <button type="button" aria-pressed="false" title="Раскрой профиля по хлыстам — те же заказы" @click="toPath('/cutting')">Профиль</button>
      <button type="button" aria-pressed="false" title="Раскрой стекла по листам — те же заказы" @click="toPath('/cutting/glass')">Стекло</button>
      <button type="button" class="is-active" aria-pressed="true">Рамки</button>
    </div>

    <order-picker v-if="!embedded" v-model="picked" :orders="candidates" :statuses="statuses" :tone="tone" :busy="busy" @run="build" collapsible
                  title="Заказы для раскроя рамок" hint="спейсер стеклопакетов, которые собираете в цеху: хлысты пачками для пилы, рамки для сборки, бутил, тиокол, сито" action="Раскроить спейсер">${SP_OPTS}
    </order-picker>
    <details v-if="!embedded && canSettings" class="fold no-print sp-defaults">
      <summary>Настройки по умолчанию: глубина герметика, вычет уголка, длины хлыстов, нормы бутила, тиокола и сита</summary>
      <p class="muted small">Сохраняются сразу для всех (и для планшетов цеха); после правки нажмите «Раскроить спейсер» ещё раз.</p>
      <settings-form grp="igu"/>
    </details>
    <!-- Внутри задания: параметры свёрнуты, по умолчанию — как на планшетах цеха -->
    <details v-if="embedded" class="fold no-print">
      <summary>Параметры раскроя рамок <small>{{ optLine }}</small></summary>${SP_OPTS}
      <div class="btn-row"><button type="button" class="btn btn--sm" :disabled="busy || !picked.length" @click="build">{{ busy ? 'Считаем…' : 'Пересчитать' }}</button>
        <span class="muted small">по умолчанию — как на планшетах цеха: по настройкам</span></div>
      <details v-if="canSettings" class="fold fold--inner"><summary>Настройки по умолчанию (для всех)</summary><settings-form grp="igu"/></details>
    </details>
    <ul v-if="offNorm.length" class="warnings no-print">
      <li>⚠ Карта не как на планшетах цеха ({{ offNorm.join(', ') }}) — там считают по настройкам.
        <button type="button" class="btn btn--ghost btn--xs" :disabled="busy" @click="resetOpt">Как в настройках</button></li>
    </ul>

    <section v-if="!d && !busy && !embedded" class="card how no-print">
      <div class="how__art" aria-hidden="true"><svg viewBox="0 0 96 80"><rect x="10" y="8" width="52" height="52" rx="2" fill="none" stroke="#8592a2" stroke-width="5"/>
        <path d="M10 8l9 9M62 8l-9 9M10 60l9-9M62 60l-9-9" stroke="#b5521d" stroke-width="2.4"/>
        <rect x="6" y="68" width="84" height="7" rx="1" fill="#e8ecf1" stroke="#8592a2" stroke-width="1.2"/><path d="M30 66v11M52 66v11M74 66v11" stroke="#b5521d" stroke-width="1.6"/>
        <rect x="70" y="14" width="20" height="40" rx="1.5" fill="#cfe0f7" stroke="#5f6b79"/><rect x="73" y="17" width="14" height="34" fill="none" stroke="#8592a2" stroke-width="2"/></svg></div>
      <ol class="how__steps"><li><b>Отметьте заказы</b><span>стеклопакеты всех изделий — по формуле: 4-16-4i → рамка 16 мм</span></li>
        <li><b>Проверьте спейсер и пилу</b><span>с бутилом или без, пачками или экономно, сколько хлыстов пила режет за раз</span></li>
        <li><b>Раскроить спейсер</b><span>пачки хлыстов для пилы, рамки для сборки по размерам, бутил, тиокол и сито — и печать для цеха</span></li></ol>
    </section>

    <p v-if="error" class="alert alert--error no-print">{{ error }}</p>
    <p v-if="busy && !d" class="muted no-print">Раскраиваем спейсер…</p>

    <template v-if="d">
      <!-- ===== Экран ===== -->
      <div class="no-print sp-screen">
        <div class="cx-sum">
          <div class="cx-sum__title">
            <b :title="d.orders.length ? 'Заказы: ' + d.orders.join(', ') : ''">Рамки стеклопакетов{{ d.orders.length ? ': ' + who(false) : '' }}</b>
            <span class="muted small">{{ iguN(d.igu_count) }} · рамок {{ total.frames }}{{ total.shaped ? ' + фигурных ' + total.shaped : '' }} · {{ optLine }}<template v-if="busy"> · считаем…</template></span>
          </div>
          <div v-if="d.groups.length" class="statline">
            <span :title="'Хлыстов всего, с фигурными рамками: ' + total.bars">хлыстов <b>{{ total.bars }}</b></span>
            <span :title="'Покупка: ' + num(total.m, 1) + ' м, в рамках ' + num(total.net, 1) + ' м'"><b>{{ num(total.m, 1) }}</b> м</span>
            <span :title="'Отход ' + num(total.m - total.net, 1) + ' м'">отход <b :class="{ 'is-bad': total.waste > 10 }">{{ num(total.waste, 1) }}%</b></span>
          </div>
          <div class="cx-sum__btns">
            <router-link v-if="d.order_ids.length && !embedded" class="btn btn--ghost btn--xs" :to="'/cutting/glass?orders=' + d.order_ids.join(',')">Раскрой стекла</router-link>
            <button v-if="d.groups.length" class="btn btn--ghost btn--xs" @click="csv">CSV</button>
            <button class="btn btn--sm" :disabled="!d.groups.length" @click="print" title="Карта раскроя спейсера для цеха; в окне печати выберите «Сохранить как PDF», чтобы получить файл">🖨 Печать / PDF</button>
          </div>
        </div>
        <ul v-if="d.warnings.length" class="warnings"><li v-for="w in d.warnings" :key="w">⚠ {{ w }}</li></ul>
        <p v-if="d.skipped.panels || d.skipped.single" class="muted small sp-skip">Без рамки — пропущены: {{ [d.skipped.single ? 'одиночные стёкла ' + d.skipped.single + ' шт' : '', d.skipped.panels ? 'панели ' + d.skipped.panels + ' шт' : ''].filter(Boolean).join(', ') }}.</p>
        <p v-if="!d.groups.length && !d.shaped.length" class="muted">Рамок для раскроя нет: в заказах нет стеклопакетов своей сборки. Заказные стеклопакеты приходят собранными;
          «Своя сборка» отмечается у стеклопакета в «Материалы и цены → Заполнения» или в изделии.</p>

        <!-- Группы спейсера: ширина, вид, бутил — у каждой свои хлысты и пачки -->
        <div ref="mapsEl" class="sp-groups">
          <section v-for="g in groups" :key="g.key" class="card card--tight sp-group" :class="'sp-group--' + g.kind">
            <header class="sp-group__head">
              <div class="sp-group__t">
                <span class="sp-w">{{ mm(g.w) }}<small>мм</small></span>
                <span class="sp-tags">
                  <span class="pill pill--xs" :class="g.kind === 'warm' ? 'pill--orange' : 'pill--gray'">{{ KIND[g.kind] }}</span>
                  <span class="pill pill--xs" :class="g.butyl ? 'pill--teal' : 'pill--gray'">{{ g.butyl ? 'с бутилом' : 'без бутила' }}</span>
                  <span class="pill pill--xs pill--blue" :title="buildText(g.build)">{{ g.build === 'bend' ? 'гибка' : 'резка + уголки' }}</span>
                </span>
                <span class="sp-group__name" :title="g.spacer.virtual ? 'Такого спейсера нет в «Номенклатуре» — длины хлыстов из настроек' : ''"><b v-if="g.spacer.sku">{{ g.spacer.sku }}</b> {{ g.spacer.name }}<em v-if="g.spacer.virtual"> · нет в справочнике</em></span>
              </div>
              <div class="gc-group__kpi">
                <span>хлыст <b>{{ g.bar }}</b> мм</span>
                <span>хлыстов <b>{{ g.bars_total }}</b></span>
                <span :title="'В рамках ' + num(g.net_m, 1) + ' м'"><b>{{ num(g.metres, 1) }}</b> м</span>
                <span :class="{ 'is-bad': g.waste_pct > 10 }">отход <b>{{ num(g.waste_pct, 1) }}%</b></span>
              </div>
            </header>
            <p class="muted small sp-group__info">рамок {{ g.frames }} · отрезков {{ g.pieces }} · {{ buildText(g.build) }}{{ g.orders.length > 1 ? ' · заказы ' + g.orders.map(shortMark).join(', ') : '' }}</p>
            <!-- Длина хлыста: несколько в справочнике или в настройках — программа берёт выгоднее, можно выбрать -->
            <div v-if="g.variants.length > 1" class="sp-vars">
              <span class="gc-group__lbl">Хлыст:</span>
              <button v-for="v in g.variants" :key="v.bar" type="button" class="chip gc-chip" :class="{ 'is-on': v.bar === g.bar }" :aria-pressed="v.bar === g.bar" :disabled="busy"
                      :title="'Хлыст ' + v.bar + ' мм: ' + barsN(v.bars) + ', покупка ' + num(v.metres, 1) + ' м, отход ' + num(v.waste_pct, 1) + '%' + (v.sku ? ' · ' + v.sku : '')" @click="pickBar(g, v.bar)">
                <span>{{ v.bar }} мм</span><small>{{ v.bars }} хл. · отход {{ num(v.waste_pct, 1) }}%</small></button>
            </div>
            <p v-if="g.note" class="sp-note">{{ g.note }} <button v-if="cur.mode === 'bundle'" type="button" class="btn btn--ghost btn--xs" :disabled="busy" @click="setOpt('mode', 'economy'); build()">Раскроить экономно</button></p>
            <p v-if="g.shaped_frames" class="sp-note sp-note--shape">Фигурные рамки: {{ g.shaped_frames }} шт, {{ num(g.shaped_m, 1) }} м — гнуть по месту; на них {{ barsN(g.shaped_bars) }} (в пачки не входят).</p>

            <!-- Пачки: одинаковые хлысты, пила режет их разом -->
            <div v-if="g.rows.length" class="sp-bundles">
              <div v-for="b in g.rows" :key="b.n" class="sp-bundle" :class="{ 'is-pack': b.count > 1 }">
                <div class="sp-bundle__head">
                  <b class="sp-bundle__n">Пачка {{ b.n }}</b>
                  <span class="sp-bundle__k">{{ barsN(b.count) }}</span>
                  <span class="sp-bundle__t">в каждом <b>{{ b.text }}</b></span>
                  <span class="muted small">остаток {{ b.free }} мм</span>
                </div>
                <cut-bar :bar="b.bar" :whip="g.bar" :kerf="+d.settings.kerf" :trim="+d.settings.trim" :trim-end="0" :color="color" big :height="26" :scale="scaleOf(g)" :mark-text="shortMark" hide-angle/>
                <small v-if="b.wins" class="sp-bundle__mk" :title="b.winsAll">{{ b.wins }}</small>
              </div>
            </div>
            <p v-else-if="!g.shaped_frames" class="muted small">Резать нечего.</p>
          </section>
        </div>

        <!-- Рамки для сборки: одинаковые размеры — одной строкой, по всем заказам -->
        <section v-if="frameGroups.length" class="card card--tight sp-frames">
          <h4 class="cx-h">Рамки для сборки <small class="muted">размер рамки — стеклопакет минус {{ mm(2 * d.settings.seal_depth) }} мм (герметик по {{ mm(d.settings.seal_depth) }} мм с каждой стороны)</small></h4>
          <div class="sp-wrap">
            <table class="cx-small sp-table">
              <thead><tr><th class="c">Рамка, мм</th><th class="c">Шт</th><th>Отрезки на одну рамку</th><th class="c">Периметр, мм</th><th>Изделия</th></tr></thead>
              <tbody v-for="fg in frameGroups" :key="fg.key">
                <tr class="sp-table__grp"><td colspan="5">{{ fg.title }} <span class="muted">— {{ framesN(fg.qty) }}, {{ fg.build === 'bend' ? 'гибка' : 'резка + уголки' }}</span></td></tr>
                <tr v-for="f in fg.list" :key="f.w + 'x' + f.h">
                  <td class="c"><b>{{ mm(f.w) }} × {{ mm(f.h) }}</b></td><td class="c"><b class="cx-big">{{ f.qty }}</b></td>
                  <td>{{ partsText(f) }}</td><td class="c">{{ mm(f.perimeter) }}</td>
                  <td class="small sp-marks" :title="f.marks.map(shortMark).join(', ')">{{ marksText(f.marks) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Фигурные: рамка гнётся по месту по шаблону -->
        <section v-if="d.shaped.length" class="card card--tight">
          <h4 class="cx-h">Фигурные стеклопакеты <small class="muted">рамку гнуть по месту; периметр — примерно, по контуру стеклопакета</small></h4>
          <div class="sp-wrap">
            <table class="cx-small sp-table">
              <thead><tr><th>Изделие</th><th>Спейсер</th><th>Формула</th><th class="c">Стеклопакет, мм</th><th>Форма</th><th class="c">Рамка, мм</th></tr></thead>
              <tbody><tr v-for="(s, k) in d.shaped" :key="k"><td>{{ shortMark(s.mark) }}</td><td>{{ titleOf(s.group) }}</td><td>{{ s.formula }}</td>
                <td class="c">{{ s.igu_w }} × {{ s.igu_h }}</td><td class="small">{{ s.note }}</td><td class="c"><b>{{ s.perimeter }}</b></td></tr></tbody>
            </table>
          </div>
        </section>

        <!-- Раскладка в стеклопакеты: ставится в камеру при сборке -->
        <section v-if="(d.glass_bars || []).length" class="card card--tight">
          <h4 class="cx-h">Раскладка в стеклопакеты <small class="muted">ставится в камеру при сборке; длины шпросов — уже за вычетом рамки</small></h4>
          <p class="small"><span v-for="(b, k) in d.glass_bars_sum" :key="k" class="sp-barsum"><i class="bar-sw" :style="{ background: b.hex }"></i>
            {{ b.name }}: {{ b.igus }} ст/п, шпросов {{ b.pieces }}, {{ num(b.m, 1) }} м{{ b.crosses ? ', крестовин ' + b.crosses : '' }}</span></p>
          <div class="sp-wrap">
            <table class="cx-small sp-table">
              <thead><tr><th>Изделие</th><th>Формула</th><th class="c">Стеклопакет, мм</th><th>Раскладка</th></tr></thead>
              <tbody><tr v-for="(b, k) in d.glass_bars" :key="k"><td>{{ shortMark(b.mark) }}</td><td>{{ b.formula }}</td>
                <td class="c">{{ b.igu_w }} × {{ b.igu_h }}</td><td class="small"><i class="bar-sw" :style="{ background: b.hex }"></i> {{ b.text }}</td></tr></tbody>
            </table>
          </div>
        </section>

        <!-- Материалы: спейсер, уголки, соединители, бутил, тиокол, сито, аргон -->
        <section v-if="d.consumables.length || d.argon || d.krypton" class="card card--tight">
          <h4 class="cx-h">Материалы стеклопакетов <small class="muted">с запасом на отход из «Номенклатуры»; заводятся там с ролями «Стеклопакет: …»</small></h4>
          <div class="sp-wrap">
            <table class="cx-small sp-table">
              <thead><tr><th>Материал</th><th class="c">Кол-во</th><th class="c">Ед.</th><th class="c">Без запаса</th><th>Артикул</th><th>Поставщик</th>
                <th v-if="showCost" class="c">Цена</th><th v-if="showCost" class="c">Сумма</th></tr></thead>
              <tbody>
                <tr v-for="(c, k) in d.consumables" :key="k" :class="{ 'sp-sub': isPart(c) }">
                  <td>{{ isPart(c) ? '— ' : '' }}{{ c.name }}<small v-if="c.code === 'spacer'" class="muted"> · хлыст {{ c.bar }} мм</small></td>
                  <td class="c"><b>{{ qtyText(c) }}</b><small v-if="c.code === 'spacer'" class="muted"> = {{ num(c.metres, 1) }} м</small></td>
                  <td class="c">{{ c.unit }}</td>
                  <td class="c muted">{{ netText(c) }}</td>
                  <td>{{ c.sku || (isPart(c) ? '' : '—') }}</td><td class="small">{{ c.supplier || '' }}</td>
                  <td v-if="showCost" class="c">{{ c.price != null ? money(c.price) + (c.price_per ? ' / ' + c.price_per : '') : '' }}</td>
                  <td v-if="showCost" class="c">{{ c.cost != null ? money(c.cost) : '' }}</td>
                </tr>
                <tr v-if="d.argon"><td>Аргон</td><td class="c"><b>{{ d.argon }}</b></td><td class="c">камер</td><td class="c muted" :colspan="showCost ? 5 : 3">заполнить аргоном</td></tr>
                <tr v-if="d.krypton"><td>Криптон</td><td class="c"><b>{{ d.krypton }}</b></td><td class="c">камер</td><td class="c muted" :colspan="showCost ? 5 : 3">заполнить криптоном</td></tr>
                <tr v-if="showCost && costTotal" class="sp-table__sum"><td colspan="7">Итого материалы</td><td class="c"><b>{{ money(costTotal) }}</b></td></tr>
              </tbody>
            </table>
          </div>
          <p v-if="!d.consumables.some((c) => c.sku)" class="muted small">Материалов стеклопакета нет в «Номенклатуре» — расход посчитан по нормам из настроек, без артикулов и цен.</p>
        </section>

        <p class="muted small sp-legend">Метки: «0004/3#1 С1 к2» — заказ 0004, изделие 3, экземпляр 1, створка 1 (Д — дверь, «глух.» — глухая часть), камера 2.
          Длины отрезков — с вычетом на уголки ({{ mm(d.settings.key_deduct) }} мм с каждого конца){{ d.groups.some((g) => g.build === 'bend') ? ', у гибки — с поправкой на угол ' + mm(d.settings.bend_deduct) + ' мм' : '' }}; пропил {{ mm(d.settings.kerf) }} мм, кант {{ mm(d.settings.trim) }} мм.</p>
      </div>

      <!-- ===== Печать / PDF: карта раскроя спейсера для цеха ===== -->
      <div v-if="d.igu_count" class="cx-print sp-print">
        <div class="cx-print__head">
          <b>КАРТА РАСКРОЯ СПЕЙСЕРА</b>
          <span>{{ d.orders.length ? 'Заказы: ' + who(true) : '' }} · {{ date(d.date) }}</span>
          <span>{{ d.settings.mode === 'economy' ? 'экономно' : 'пачками' }} · пила режет за раз до {{ d.settings.bundle }} хл. · пропил {{ mm(d.settings.kerf) }} мм · кант {{ mm(d.settings.trim) }} мм · рамка = стеклопакет − {{ mm(2 * d.settings.seal_depth) }} мм</span>
          <span>Хлыстов {{ total.bars }} · {{ num(total.m, 1) }} м · отход {{ num(total.waste, 1) }}%</span>
        </div>
        <table class="cxp-table cxp-total">
          <thead><tr><th>Спейсер</th><th>Артикул</th><th>Сборка</th><th class="c">Хлыст, мм</th><th class="c">Хлыстов</th><th class="c">Метров</th><th class="c">Рамок</th></tr></thead>
          <tbody>
            <tr v-for="g in groups" :key="'pt' + g.key"><td><b>{{ groupName(g) }}</b></td><td>{{ g.spacer.sku || '—' }} {{ g.spacer.name }}</td><td>{{ g.build === 'bend' ? 'гибка' : 'резка + уголки' }}</td>
              <td class="c">{{ g.bar }}</td><td class="c"><b>{{ g.bars_total + g.shaped_bars }}</b>{{ g.shaped_bars ? ' (фиг. ' + g.shaped_bars + ')' : '' }}</td><td class="c">{{ num(g.metres + g.shaped_bars * g.bar / 1000, 1) }}</td><td class="c">{{ g.frames + g.shaped_frames }}</td></tr>
          </tbody>
        </table>

        <div v-for="g in groups.filter((x) => x.rows.length)" :key="'pg' + g.key" class="cxp-art cxp-art--map">
          <div class="cxp-art__head"><b class="cxp-role">{{ mm(g.w) }} мм</b> <b>{{ KIND[g.kind] }}, {{ g.butyl ? 'с бутилом' : 'без бутила' }}</b> {{ g.spacer.sku ? g.spacer.sku + ' · ' : '' }}{{ g.spacer.name }}
            <span>· хлыст {{ g.bar }} мм · {{ barsN(g.bars_total) }} · {{ g.build === 'bend' ? 'гибка' : 'резка + уголки' }}</span></div>
          <table class="cxp-table">
            <thead><tr><th class="cxp-n">Пачка</th><th>Отрезки в каждом хлысте пачки</th><th class="cxp-rest">Остаток</th><th class="cxp-ok">✓</th></tr></thead>
            <tbody>
              <tr v-for="b in g.rows" :key="'pb' + b.n">
                <td class="cxp-n"><b>{{ b.n }}</b><div class="sp-pk">{{ b.count }} хл.</div></td>
                <td class="cxp-barcell"><div class="sp-ptext"><b>{{ b.text }}</b></div>
                  <cut-bar class="cxp-bar" :bar="b.bar" :whip="g.bar" :kerf="+d.settings.kerf" :trim="+d.settings.trim" :trim-end="0" :color="color" big print :height="22" :scale="(pack ? 520 : 840) / g.bar" :mark-text="shortMark" hide-angle/></td>
                <td class="cxp-rest"><b>{{ b.free }}</b><br><small>отход</small></td>
                <td class="cxp-ok">☐</td>
              </tr>
            </tbody>
          </table>
          <p v-if="g.shaped_frames" class="sp-pnote">Фигурные рамки: {{ g.shaped_frames }} шт, {{ num(g.shaped_m, 1) }} м — гнуть по месту, {{ barsN(g.shaped_bars) }} отдельно.</p>
        </div>

        <div v-if="frameGroups.length" class="cxp-art sp-pframes">
          <div class="cxp-art__head"><b>Рамки для сборки</b> <span>· размер рамки (стеклопакет − {{ mm(2 * d.settings.seal_depth) }} мм), сколько штук, отрезки на одну рамку</span></div>
          <table class="cxp-table">
            <thead><tr><th>Спейсер</th><th class="c">Рамка, мм</th><th class="c">Шт</th><th>Отрезки на рамку</th><th>Изделия</th><th class="cxp-ok">✓</th></tr></thead>
            <tbody>
              <template v-for="fg in frameGroups" :key="'pf' + fg.key">
                <tr v-for="f in fg.list" :key="'pf' + fg.key + f.w + 'x' + f.h"><td>{{ fg.title }}</td><td class="c"><b>{{ mm(f.w) }} × {{ mm(f.h) }}</b></td><td class="c"><b>{{ f.qty }}</b></td>
                  <td>{{ partsText(f) }}</td><td class="sp-pmarks">{{ f.marks.map(shortMark).join(', ') }}</td><td class="cxp-ok">☐</td></tr>
              </template>
            </tbody>
          </table>
        </div>

        <div v-if="d.shaped.length" class="cxp-art">
          <div class="cxp-art__head"><b>Фигурные — гнуть по месту</b></div>
          <table class="cxp-table">
            <thead><tr><th>Изделие</th><th>Спейсер</th><th>Формула</th><th class="c">Стеклопакет, мм</th><th>Форма</th><th class="c">Рамка, мм</th><th class="cxp-ok">✓</th></tr></thead>
            <tbody><tr v-for="(s, k) in d.shaped" :key="'ps' + k"><td>{{ shortMark(s.mark) }}</td><td>{{ titleOf(s.group) }}</td><td>{{ s.formula }}</td><td class="c">{{ s.igu_w }} × {{ s.igu_h }}</td><td>{{ s.note }}</td><td class="c"><b>{{ s.perimeter }}</b></td><td class="cxp-ok">☐</td></tr></tbody>
          </table>
        </div>

        <div v-if="(d.glass_bars || []).length" class="cxp-art">
          <div class="cxp-art__head"><b>Раскладка в стеклопакеты</b> <span>· {{ d.glass_bars_sum.map((b) => b.name + ' ' + num(b.m, 1) + ' м').join(' · ') }}</span></div>
          <table class="cxp-table">
            <thead><tr><th>Изделие</th><th>Формула</th><th class="c">Стеклопакет, мм</th><th>Раскладка</th><th class="cxp-ok">✓</th></tr></thead>
            <tbody><tr v-for="(b, k) in d.glass_bars" :key="'pb' + k"><td>{{ shortMark(b.mark) }}</td><td>{{ b.formula }}</td><td class="c">{{ b.igu_w }} × {{ b.igu_h }}</td><td>{{ b.text }}</td><td class="cxp-ok">☐</td></tr></tbody>
          </table>
        </div>

        <div v-if="d.consumables.length || d.argon || d.krypton" class="cxp-art sp-pcons">
          <div class="cxp-art__head"><b>Материалы</b> <span>· с запасом на отход</span></div>
          <table class="cxp-table">
            <thead><tr><th>Материал</th><th class="c">Кол-во</th><th class="c">Ед.</th><th>Артикул</th></tr></thead>
            <tbody>
              <tr v-for="(c, k) in d.consumables" :key="'pc' + k"><td>{{ isPart(c) ? '— ' : '' }}{{ c.name }}{{ c.code === 'spacer' ? ' · хлыст ' + c.bar + ' мм' : '' }}</td>
                <td class="c"><b>{{ qtyText(c) }}</b>{{ c.code === 'spacer' ? ' (' + num(c.metres, 1) + ' м)' : '' }}</td><td class="c">{{ c.unit }}</td><td>{{ c.sku || '' }}</td></tr>
              <tr v-if="d.argon"><td>Аргон</td><td class="c"><b>{{ d.argon }}</b></td><td class="c">камер</td><td></td></tr>
              <tr v-if="d.krypton"><td>Криптон</td><td class="c"><b>{{ d.krypton }}</b></td><td class="c">камер</td><td></td></tr>
            </tbody>
          </table>
        </div>
        <div v-if="d.warnings.length" class="cxp-art">
          <div class="cxp-art__head"><b>Внимание</b></div>
          <ul class="sp-pwarn"><li v-for="w in d.warnings" :key="'pw' + w">{{ w }}</li></ul>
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
    // Свои параметры (null — как в настройках); внутри задания — с нуля, как на планшетах цеха
    const saved = props.embedded ? {} : loadOpt();
    const opt = reactive({ pref: ['plain', 'butyl'].includes(saved.pref) ? saved.pref : null, mode: ['bundle', 'economy'].includes(saved.mode) ? saved.mode : null,
      bundle: +saved.bundle >= 1 ? +saved.bundle : null });
    watch(opt, (v) => { if (!props.embedded) keepOpt({ ...v }); }, { deep: true });
    /** Выбранная руками длина хлыста по группам: ключ группы → мм. */
    const barPick = reactive({});
    const defaults = ref({});
    const d = ref(null);
    const busy = ref(false);
    const error = ref('');
    const canSettings = computed(() => can('cutting') || can('rules'));
    const showCost = computed(() => can('cost') && (d.value?.consumables || []).some((c) => c.price != null));

    /** Что сейчас выбрано: своё или из настроек. */
    const cur = computed(() => ({ pref: opt.pref || defaults.value.pref || 'plain', mode: opt.mode || defaults.value.mode || 'bundle' }));
    /** Выбор совпал с настройкой — своего нет (запрос и карта — как на планшетах). */
    function setOpt(k, v) { opt[k] = defaults.value[k] === v ? null : v; }
    const params = () => {
      const q = { orders: picked.value.join(',') };
      if (opt.pref) q.pref = opt.pref;
      if (opt.mode) q.mode = opt.mode;
      if (+opt.bundle >= 1) q.bundle = Math.min(200, Math.round(+opt.bundle));
      for (const [k, v] of Object.entries(barPick)) if (+v > 0) q['bar[' + k + ']'] = v;
      return q;
    };

    // Номер расчёта: ответ прежнего расчёта (состав задания поменялся, пока считали) не ложится поверх нового
    let runNo = 0;
    onUnmounted(() => { runNo++; });
    async function build() {
      const my = ++runNo;
      busy.value = true;
      emit('busy');
      error.value = '';
      try {
        // Внутри задания адрес страницы — задания (шаг), его не трогаем
        if (!props.embedded) router.replace({ query: picked.value.length ? { orders: picked.value.join(',') } : {} });
        if (!picked.value.length) { d.value = null; return; }
        const q = params();
        const r = (await api.spacerCutting(q)).data;
        if (my !== runNo) return;
        // Настройки по умолчанию — из ответа, кроме того, что поменяли в запросе
        defaults.value = { ...defaults.value, ...Object.fromEntries(Object.entries(r.settings || {}).filter(([k]) => !(k in q))) };
        d.value = r;
        // Выбор хлыста — только у групп, что есть в раскрое
        for (const k of Object.keys(barPick)) if (!r.groups.some((g) => g.key === k)) delete barPick[k];
      } catch (e) {
        if (my === runNo) error.value = e.message;
      } finally {
        if (my === runNo) {
          busy.value = false;
          emit('ready');
        }
      }
    }
    function pickBar(g, len) {
      if (busy.value || g.bar === len) return;
      barPick[g.key] = len;
      build();
    }
    function resetOpt() {
      Object.assign(opt, { pref: null, mode: null, bundle: null });
      for (const k of Object.keys(barPick)) delete barPick[k];
      build();
    }
    /** Внутри задания: чем карта отличается от карты на планшетах цеха (там — по настройкам). */
    const offNorm = computed(() => {
      if (!props.embedded || !d.value) return [];
      const s = d.value.settings || {}, b = defaults.value, out = [];
      if (s.pref !== b.pref) out.push(s.pref === 'butyl' ? 'спейсер с бутилом' : 'спейсер без бутила');
      if (s.mode !== b.mode) out.push(s.mode === 'economy' ? 'экономно' : 'пачками');
      if (+s.bundle !== +b.bundle) out.push('пила за раз — ' + s.bundle + ' хл.');
      if (Object.keys(barPick).length) out.push('выбрана длина хлыста');
      return out;
    });
    const optLine = computed(() => {
      const s = d.value?.settings || defaults.value;
      if (!s || s.bundle == null) return '';
      return `спейсер ${s.pref === 'butyl' ? 'с бутилом' : 'без бутила'} · ${s.mode === 'economy' ? 'экономно' : 'пачками'} · пила за раз до ${s.bundle} хл. · пропил ${mm(s.kerf)} · кант ${mm(s.trim)} мм`;
    });

    // ----- Группы и пачки для экрана и печати -----
    /** Отрезок пачки для CutBar: у всех хлыстов пачки одно окно — его цвет и подпись, разные — серый и список окон. */
    function pieceOf(p) {
      const cnt = new Map();
      for (const m of p.marks || []) { const w = win(m); cnt.set(w, (cnt.get(w) || 0) + 1); }
      const base = { len: +p.len, angle: 90, label: p.label };
      if (cnt.size === 1) { const w = [...cnt.keys()][0]; return { ...base, mark: w, markShown: w }; }
      return { ...base, mark: '', markShown: '', markList: [...cnt].map(([w, n]) => (n > 1 ? w + ' ×' + n : w)).join(', ') };
    }
    /** Изделия пачки строкой: «изделия 0004/3, 0004/5 и ещё 4». */
    function winsOf(b) {
      const set = [...new Set(b.pieces.flatMap((p) => (p.marks || []).map(win)))].map(shortMark);
      return { wins: set.length ? 'изделия ' + set.slice(0, 8).join(', ') + (set.length > 8 ? ' и ещё ' + (set.length - 8) : '') : '', winsAll: set.join(', ') };
    }
    const groups = computed(() => (d.value?.groups || []).map((g) => ({
      ...g, spacer: g.spacer || { sku: '', name: '', virtual: true }, orders: g.orders || [], variants: g.variants || [],
      rows: (g.bundles || []).map((b) => ({ ...b, bar: { pieces: b.pieces.map(pieceOf), free: b.free, remnant: false }, ...winsOf(b) })),
    })));
    const gByKey = computed(() => new Map((d.value?.groups || []).map((g) => [g.key, g])));
    /** Название группы по ключу «16-alu-plain». */
    function titleOf(key) {
      const g = gByKey.value.get(key);
      if (g) return groupName(g);
      const [w, kind, b] = String(key).split('-');
      return groupName({ w: +w || 0, kind, butyl: b === 'butyl' });
    }
    /** Рамки для сборки по группам спейсера. */
    const frameGroups = computed(() => {
      const out = new Map();
      for (const f of d.value?.frames || []) {
        if (!out.has(f.group)) out.set(f.group, { key: f.group, title: titleOf(f.group), build: f.build, qty: 0, list: [] });
        const g = out.get(f.group);
        g.qty += f.qty;
        g.list.push(f);
      }
      return [...out.values()];
    });
    /** Отрезки одной рамки: «2 × 1188 верх/низ + 2 × 788 бок · 4 уголка». */
    function partsText(f) {
      const ps = (f.parts || []).map((p) => (p.n > 1 ? p.n + ' × ' : '') + mm(p.len) + ' ' + p.label).join(' + ');
      const n = (f.parts || []).reduce((t, p) => t + (+p.n || 1), 0);
      return ps + (f.build === 'bend' ? ' · ' + n + ' ' + plural(n, 'соединитель', 'соединителя', 'соединителей') : ' · 4 уголка');
    }
    /** Метки рамок строки — первые несколько (все — во всплывающей подсказке). */
    const marksText = (list) => list.slice(0, 6).map(shortMark).join(', ') + (list.length > 6 ? ' и ещё ' + (list.length - 6) : '');
    const isPart = (c) => c.code === 'seal_a' || c.code === 'seal_b';
    /** Количество: штуки и хлысты — целые, граммы — целые, кг — до сотых. */
    const qtyText = (c) => num(c.qty, c.unit === 'шт' || c.unit === 'хлыст' || /^г/.test(c.unit || '') ? 0 : 2);
    function netText(c) {
      if (c.code === 'spacer') return 'в рамках ' + num(c.net, 1) + ' м';
      if (!(+c.waste_pct > 0)) return '';
      return num(c.net, c.unit === 'шт' || /^г/.test(c.unit || '') ? 0 : 2) + ' · +' + num(c.waste_pct, 0) + '%';
    }
    const costTotal = computed(() => (d.value?.consumables || []).reduce((t, c) => t + (isPart(c) ? 0 : +c.cost || 0), 0));
    const total = computed(() => {
      let bars = 0, m = 0, net = 0, frames = 0, shaped = 0;
      for (const g of d.value?.groups || []) {
        const n = (+g.bars_total || 0) + (+g.shaped_bars || 0);
        bars += n; m += n * g.bar / 1000; net += (+g.net_m || 0) + (+g.shaped_m || 0); frames += +g.frames || 0; shaped += +g.shaped_frames || 0;
      }
      return { bars, m, net, frames, shaped, waste: m > 0 ? Math.max(0, (m - net) / m * 100) : 0 };
    });
    const iguN = (n) => n + ' ' + plural(n, 'стеклопакет', 'стеклопакета', 'стеклопакетов');
    const framesN = (n) => n + ' ' + plural(n, 'рамка', 'рамки', 'рамок');

    // Цвет отрезка — изделия (окна), как на картах профиля
    const colorOf = computed(() => markColors((d.value?.frames || []).flatMap((f) => f.marks.map(win))));
    const color = (m) => colorOf.value(m);
    // Ширина карт на экране — подписи в отрезках подбираются под неё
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
    // хлыст = ширина карт − поля карточки (2 × 12) и пачки (2 × 8 + полоса 4 + рамка)
    const scaleOf = (g) => Math.max(0.02, ((mapW.value || 1000) - 56) / (+g.bar || 6000));

    const who = (full) => ordersByClient(d.value?.orders, d.value?.order_ids, candidates.value, full);
    const toPath = (path) => router.push({ path, query: picked.value.length ? { orders: picked.value.join(',') } : {} });

    /** CSV для Excel: пачки по группам и рамки для сборки. */
    function csv() {
      const safe = (v) => { const s = String(v ?? ''); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; };
      const cell = (v) => '"' + safe(v).replace(/"/g, '""') + '"';
      const rows = [['Спейсер', 'Артикул', 'Хлыст, мм', 'Пачка', 'Хлыстов', 'Отрезки в каждом хлысте', 'Остаток, мм']];
      for (const g of groups.value) for (const b of g.rows) rows.push([groupName(g), g.spacer.sku || '', g.bar, b.n, b.count, b.text, b.free]);
      rows.push([]);
      rows.push(['Спейсер', 'Рамка, ширина', 'Рамка, высота', 'Шт', 'Отрезки на рамку', 'Периметр, мм', 'Изделия']);
      for (const fg of frameGroups.value) for (const f of fg.list) rows.push([fg.title, mm(f.w), mm(f.h), f.qty, partsText(f), mm(f.perimeter), f.marks.join(', ')]);
      rows.push([]);
      rows.push(['Материал', 'Кол-во', 'Ед.', 'Артикул']);
      for (const c of d.value.consumables) rows.push([c.name, qtyText(c), c.unit, c.sku || '']);
      const blob = new Blob(['﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'raskroy-speisera' + (d.value.orders.length ? '-' + d.value.orders.join('_') : '') + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    // Внутри задания: состав задания поменялся — пересчитать
    if (props.embedded) {
      watch(() => idsOf(props.orders).join(','), (v, old) => {
        if (v === old) return;
        picked.value = v ? v.split(',').map(Number) : [];
        build();
      });
    }

    onMounted(async () => {
      if (props.embedded) {
        // Раскрой — сразу; список заказов нужен только для подписи «чьи заказы» (нет прав — подпись номерами)
        api.cuttingCandidates().then((c) => { candidates.value = c.data; statuses.value = c.statuses; }).catch(() => {});
        if (picked.value.length) build(); else emit('ready');
        return;
      }
      try {
        // Заказы в адресе — сразу раскрой (он же вернёт настройки); иначе — только настройки (для подсказок в полях)
        const [c, s] = await Promise.all([api.cuttingCandidates(), picked.value.length ? null : api.spacerCutting({})]);
        candidates.value = c.data;
        statuses.value = c.statuses;
        if (s) defaults.value = { ...(s.data.settings || {}) };
      } catch (e) { error.value = e.message; }
      if (picked.value.length) build();
    });

    return { candidates, statuses, picked, opt, cur, setOpt, defaults, d, busy, error, canSettings, showCost, build, pickBar, resetOpt, offNorm, optLine,
      groups, frameGroups, titleOf, partsText, marksText, isPart, qtyText, netText, costTotal, total, iguN, framesN, color, mapsEl, scaleOf, who, toPath, csv,
      mm, barsN, shortMark, groupName, buildText, KIND, num, money, date, tone: STATUS_TONE, print: () => window.print() };
  },
};
