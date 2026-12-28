import { ref, reactive, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num, STATUS_TONE } from '../format.js';
import { checkedStock, glassCutter, groupSheets, ranges } from '../glassCut.js';
import GlassSheet from '../components/GlassSheet.js';
import { markColors, groupShown } from '../markColors.js';
import OrderPicker from '../components/OrderPicker.js';
import EditableTable from '../components/EditableTable.js';
import { glassType, GLASS_TYPES } from '../glassKind.js';
import SettingsForm from '../components/SettingsForm.js';
import { ordersByClient } from './CuttingView.js';

// Цвет стекла — по позиции (заказ/изделие), как на карте раскроя профиля
// Запоминается в браузере: стёкла вручную и выбор листов по видам стекла; свой формат и параметры — только пока открыта вкладка
const LS = { manual: 'gcut.manual', custom: 'gcut.custom', cfg: 'gcut.cfg', opt: 'gcut.opt' };
const box = (t) => (t === 'session' ? sessionStorage : localStorage);
const load = (k, def, t) => { try { const v = JSON.parse(box(t).getItem(k) || 'null'); return v ?? def; } catch (e) { return def; } };
const keep = (k, v, t) => { try { box(t).setItem(k, JSON.stringify(v)); } catch (e) { /* хранилище недоступно — не страшно */ } };
const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/** Код стекла: «4», «4i», «4бронза», «3.3.1» — как в формуле стеклопакета. */
const normCode = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');
const sqm = (mm2) => mm2 / 1e6;

/** Параметры раскроя стекла: на своей странице — в выборе заказов, внутри задания — в свёрнутом блоке. */
const GC_OPTS = `
      <div class="opt-grid">
        <label class="opt-f" title="Кромка листа обычно с дефектами — её обрезают с каждой стороны"><span>Обрезка кромки</span><span class="ig"><input type="number" min="0" step="1" v-model.number="opt.trim" :placeholder="String(defaults.trim ?? '')"><i>мм</i></span></label>
        <label class="opt-f" title="Сколько оставлять между стёклами на рез. Резец стекло не съедает — обычно 0"><span>Зазор на рез</span><span class="ig"><input type="number" min="0" step="0.5" v-model.number="opt.gap" :placeholder="String(defaults.gap ?? '')"><i>мм</i></span></label>
        <label class="opt-f" title="Остаток, у которого меньшая сторона не короче этого, — деловой (пойдёт в дело), уже — в отход"><span>Деловой остаток от</span><span class="ig"><input type="number" min="0" step="10" v-model.number="opt.remnant_min" :placeholder="String(defaults.remnant_min ?? '')"><i>мм</i></span></label>
        <label class="opt-f" title="Стекло меньше стеклопакета с каждой стороны (обычно 0 — стекло режут в размер пакета)"><span>Стекло меньше пакета</span><span class="ig"><input type="number" min="0" step="0.5" v-model.number="opt.deduct" :placeholder="String(defaults.deduct ?? '')"><i>мм</i></span></label>
        <label class="opt-f" title="Сколько вариантов раскладки перебирать: максимум — дольше, иногда на лист меньше"><span>Тщательность</span>
          <select v-model.number="opt.effort" class="gc-sel"><option :value="1">быстро</option><option :value="2">обычно</option><option :value="3">максимум</option></select></label>
      </div>`;
/** Форматы листов (шаблоны и свой формат) и стёкла вручную — там же: на странице открыто, внутри задания свёрнуто. */
const GC_SETUP = `
      <section class="card card--tight">
        <h4 class="cx-h">Форматы листов <small class="muted">шаблоны — для всех; свой — пока не закроете вкладку</small></h4>
        <div class="gc-fmts">
          <span v-for="f in templates" :key="f.key" class="gc-fmt" :title="(f.glass ? 'Для стёкол: ' + f.glass : 'Для любых стёкол') + (f.note ? ' · ' + f.note : '')">
            <b>{{ f.w }}×{{ f.h }}</b><small>{{ f.name }}{{ f.glass ? ' · ' + f.glass : '' }}</small></span>
          <span v-for="(f, k) in custom" :key="f.key" class="gc-fmt gc-fmt--own"><b>{{ f.w }}×{{ f.h }}</b><small>свой</small>
            <button type="button" class="gc-fmt__x" title="Убрать" @click="dropCustom(k)">✕</button></span>
          <span v-if="!templates.length && !custom.length" class="muted small">Форматов нет — впишите свой ниже{{ canSheets ? ' или добавьте шаблон' : '' }}.</span>
        </div>
        <div class="gc-own">
          <span class="ig"><input type="number" min="100" step="10" v-model.number="own.w" placeholder="ширина"><i>×</i><input type="number" min="100" step="10" v-model.number="own.h" placeholder="высота"><i>мм</i></span>
          <button type="button" class="btn btn--ghost btn--sm" :disabled="!ownOk || busy" @click="addCustom">+ Свой формат</button>
          <button v-if="canSheets" type="button" class="btn btn--ghost btn--sm" :disabled="!ownOk || busy || saving" @click="saveTemplate" title="Сохранить формат в справочник — будет у всех">★ В шаблоны</button>
          <button v-if="canSheets" type="button" class="btn btn--ghost btn--xs" @click="showTpl = !showTpl">{{ showTpl ? 'скрыть справочник' : 'справочник форматов…' }}</button>
        </div>
        <div v-if="showTpl && canSheets" class="gc-tpl">
          <editable-table :key="tplKey" table="glass_sheets" :cols="sheetCols" :defaults="{ name: 'Лист', w: 2250, h: 3210, glass: null, note: null, sort: 30, active: 1 }" @changed="templatesChanged"/>
        </div>
        <details v-if="canSettings" class="fold gc-defaults"><summary>Параметры по умолчанию: кромка, зазор, деловой остаток, какое стекло закаляют</summary><settings-form grp="glass_cut"/></details>
      </section>
      <section class="card card--tight">
        <details class="fold gc-stock"><summary>Остатки стекла со склада{{ stock.length ? ' · ' + stock.length : '' }}</summary>
          <p class="muted small">Одна строка — одна заготовка: номер со склада, стекло как в формуле и размеры. Со склада не списывается.</p>
          <table v-if="stock.length" class="cx-small gc-manual">
            <thead><tr><th>Номер</th><th>Стекло</th><th class="r">Ширина</th><th class="r">Высота</th><th></th></tr></thead>
            <tbody>
              <tr v-for="(m, k) in stock" :key="k">
                <td><input v-model.trim="m.id" class="gc-in gc-in--mark" maxlength="48" placeholder="А-1" :disabled="busy"></td>
                <td><input v-model.trim="m.code" list="gc-codes" class="gc-in gc-in--code" placeholder="4" :disabled="busy"></td>
                <td class="r"><input type="number" min="1" v-model.number="m.w" class="gc-in" :disabled="busy"></td>
                <td class="r"><input type="number" min="1" v-model.number="m.h" class="gc-in" :disabled="busy"></td>
                <td><button type="button" class="icon-btn icon-btn--danger" title="Убрать строку" :disabled="busy" @click="stock.splice(k, 1)">✕</button></td>
              </tr>
            </tbody>
          </table>
          <button class="btn btn--ghost btn--sm" type="button" :disabled="busy" @click="stock.push({ id: '', code: '4', w: null, h: null })">+ Остаток</button>
        </details>
        <h4 class="cx-h">Стёкла вручную <small class="muted">добавятся к стёклам заказов (или раскрой только их)</small></h4>
        <table class="cx-small gc-manual">
          <thead><tr><th>Стекло</th><th class="r">Ширина</th><th class="r">Высота</th><th class="r">Шт</th><th>Метка</th><th></th></tr></thead>
          <tbody>
            <tr v-for="(m, k) in manual" :key="k">
              <td><input v-model.trim="m.code" list="gc-codes" placeholder="4" class="gc-in gc-in--code" title="Вид стекла как в формуле: 4, 4i, 6зак, 3.3.1"></td>
              <td class="r"><input type="number" min="1" v-model.number="m.w" class="gc-in"></td>
              <td class="r"><input type="number" min="1" v-model.number="m.h" class="gc-in"></td>
              <td class="r"><input type="number" min="1" v-model.number="m.qty" class="gc-in gc-in--qty"></td>
              <td><input v-model.trim="m.mark" class="gc-in gc-in--mark" placeholder="напр. Иванов"></td>
              <td><button type="button" class="icon-btn icon-btn--danger" title="Убрать строку" @click="manual.splice(k, 1)">✕</button></td>
            </tr>
          </tbody>
        </table>
        <datalist id="gc-codes"><option v-for="c in knownCodes" :key="c" :value="c"></option></datalist>
        <div class="gc-manual__foot">
          <button type="button" class="btn btn--ghost btn--sm" @click="manual.push({ code: manual[manual.length - 1]?.code || '4', w: null, h: null, qty: 1, mark: '' })">+ Стекло</button>
          <button v-if="manual.length" type="button" class="btn btn--ghost btn--xs" @click="manual.splice(0)">очистить</button>
          <label v-if="manualCount" class="check check--sm" title="Добавлять эти стёкла к раскрою (к стёклам отмеченных заказов)"><input type="checkbox" v-model="useManual"> в раскрой: {{ manualCount }} шт</label>
          <span v-else class="muted small">0 шт</span>
          <button type="button" class="btn btn--sm gc-manual__run" :disabled="busy || (!manualCount && !picked.length)" @click="useManual = true; build()">{{ busy ? 'Считаем…' : 'Раскроить' }} →</button>
        </div>
      </section>`;
/** Внутри задания: карта как на планшетах цеха — параметры по умолчанию и «быстро» (планшет считает так же). */
const SHOP_EFFORT = 1;

/**
 * Раскрой стекла по заказам и вручную: стёкла стеклопакетов (по формуле: 4-16-4i → стекло 4 и стекло 4i)
 * раскладываются по листам выбранных форматов (шаблоны из справочника или свой размер), карта каждого листа —
 * стёкла, деловые остатки и отход с процентами. Печать / PDF — форма для стекольщика.
 */
export default {
  name: 'GlassCutView',
  components: { GlassSheet, OrderPicker, EditableTable, SettingsForm },
  inheritAttrs: false,
  props: {
    /** id заказов (внутри задания). */
    orders: { type: Array, default: () => [] },
    /** Встроен в страницу задания: без выбора заказов и адреса страницы, листы и параметры свёрнуты. */
    embedded: { type: Boolean, default: false },
  },
  // busy — начал (пере)считать, ready — посчитал (успешно или с ошибкой): странице задания — для печати пакета
  emits: ['busy', 'ready'],
  template: `
    <!-- Своя страница: профиль, стекло или рамки стеклопакетов — те же заказы -->
    <div v-if="!embedded" class="seg seg--sm no-print" role="group" aria-label="Что раскраивать">
      <button type="button" aria-pressed="false" title="Раскрой профиля по хлыстам — те же заказы" @click="toProfile">Профиль</button>
      <button type="button" class="is-active" aria-pressed="true">Стекло</button>
      <button type="button" aria-pressed="false" title="Рамки стеклопакетов: раскрой спейсера пачками, сборка рамок, бутил, тиокол, сито — те же заказы" @click="toSpacers">Рамки</button>
    </div>

    <order-picker v-if="!embedded" v-model="picked" :orders="candidates" :statuses="statuses" :tone="tone" :busy="busy" @run="build" collapsible
                  title="Заказы для раскроя стекла" hint="стёкла стеклопакетов, которые собираете в цеху: формула 4-16-4i → стекло 4 и стекло 4i" action="Раскроить стекло">${GC_OPTS}
    </order-picker>

    <!-- Листы (шаблоны и свой формат) и стёкла вручную -->
    <div v-if="!embedded" class="gc-setup no-print">${GC_SETUP}
    </div>
    <!-- Внутри задания: заказы — задания, листы и параметры свёрнуты -->
    <details v-else class="fold no-print">
      <summary>Листы, параметры и стёкла вручную <small>{{ optLine }}</small></summary>${GC_OPTS}
      <div class="btn-row"><button type="button" class="btn btn--sm" :disabled="busy || !picked.length" @click="build">{{ busy ? 'Считаем…' : 'Пересчитать' }}</button>
        <span class="muted small">по умолчанию — как на планшетах цеха: параметры из настроек, тщательность «быстро»</span></div>
      <div class="gc-setup">${GC_SETUP}
      </div>
    </details>
    <ul v-if="offNorm.length" class="warnings no-print">
      <li>⚠ Карта не как на планшетах цеха ({{ offNorm.join(', ') }}) — там считают по настройкам.
        <button v-if="offOpt" type="button" class="btn btn--ghost btn--xs" :disabled="busy" @click="resetOpt">Параметры как в настройках</button></li>
    </ul>

    <section v-if="!res && !busy && !embedded" class="card how no-print">
      <div class="how__art" aria-hidden="true"><svg viewBox="0 0 96 80"><rect x="8" y="10" width="80" height="58" rx="2" fill="#eef4fa" stroke="#8592a2" stroke-width="1.4"/>
        <rect x="12" y="14" width="30" height="40" fill="#cfe0f7" stroke="#5f6b79"/><rect x="44" y="14" width="22" height="26" fill="#d9f0d3" stroke="#5f6b79"/>
        <rect x="44" y="42" width="22" height="12" fill="#fde2c4" stroke="#5f6b79"/><rect x="68" y="14" width="16" height="50" fill="#e7f5ec" stroke="#3f9a62" stroke-dasharray="3 2"/>
        <path d="M12 58h54" stroke="#b5521d" stroke-width="1.6" stroke-dasharray="4 3"/></svg></div>
      <ol class="how__steps"><li><b>Отметьте заказы</b><span>или впишите стёкла вручную — размеры, количество, вид стекла (4, 4i, 6зак…)</span></li>
        <li><b>Проверьте форматы листов</b><span>шаблоны 1800×2600, 2550×3200 или свой размер; у каждого вида стекла можно выбрать свои листы</span></li>
        <li><b>Раскроить</b><span>карта каждого листа, деловые остатки и отход в процентах, печать для стекольщика</span></li></ol>
    </section>

    <p v-if="error" class="alert alert--error no-print">{{ error }}</p>
    <p v-if="busy" class="muted no-print">Раскладываем стёкла по листам… {{ progress }}</p>

    <template v-if="res">
      <!-- ===== Экран ===== -->
      <div class="no-print">
        <div class="cx-sum">
          <div class="cx-sum__title">
            <b :title="res.orders.length ? 'Заказы: ' + res.orders.join(', ') : ''">Раскрой стекла{{ res.orders.length ? ': ' + who(false) : ' — вручную' }}</b>
            <span class="muted small">{{ glassN(total.pieces) }}{{ unplacedN ? ' из ' + allN + ', не раскроено ' + unplacedN : '' }}{{ res.manualN ? ' (вручную ' + res.manualN + ')' : '' }} · кромка {{ res.opt.trim }} · зазор {{ res.opt.gap }} · деловой от {{ res.opt.remnant_min }} мм{{ res.opt.deduct ? ' · стекло меньше пакета на ' + res.opt.deduct + ' мм' : '' }}</span>
          </div>
          <!-- Итог по всем видам стекла одной строкой; при одном виде он равен строке этого вида ниже — не дублируем -->
          <div v-if="groups.length > 1" class="statline">
            <span :title="'Листы: ' + total.formats">листов <b>{{ total.sheets }}</b></span>
            <span :title="'Полезно ' + num(sqm(total.used), 2) + ' из ' + num(sqm(total.area), 2) + ' м²'">полезно <b>{{ num(total.usedPct, 1) }}%</b></span>
            <span :title="'Деловые остатки: ' + num(sqm(total.useful), 2) + ' м² · ' + total.remnants + ' шт'">деловые <b class="is-ok">{{ num(total.usefulPct, 1) }}%</b> · {{ total.remnants }} шт</span>
            <span :title="'Отход ' + num(sqm(total.waste), 2) + ' м²' + (total.wastePct > 12 ? ' — больше 12%' : '')">отход <b :class="{ 'is-bad': total.wastePct > 12 }">{{ num(total.wastePct, 1) }}%</b></span>
          </div>
          <div class="cx-sum__btns">
            <router-link v-if="res.order_ids.length && !embedded" class="btn btn--ghost btn--xs" :to="'/cutting?orders=' + res.order_ids.join(',')">Раскрой профиля</router-link>
            <button class="btn btn--ghost btn--xs" @click="csv">CSV</button>
            <button class="btn btn--sm" @click="print" title="Форма для стекольщика; в окне печати выберите «Сохранить как PDF», чтобы получить файл">🖨 Печать / PDF</button>
          </div>
        </div>
        <ul v-if="res.errors.length" class="warnings"><li v-for="e in res.errors" :key="e">⚠ {{ e }}</li></ul>
        <p v-if="res.skipped.panels" class="muted small gc-skip">Панели ({{ res.skipped.panels }} шт) не режутся из стекла — пропущены.</p>
        <p v-if="!groups.length" class="muted">Стёкол для раскроя нет: в заказах только панели или нет изделий, и вручную ничего не вписано.</p>

        <!-- Виды стекла -->
        <section v-for="g in groups" :key="g.code" class="card card--tight gc-group" :class="'gc-group--' + gType(g)">
          <header class="gc-group__head">
            <!-- Вид стекла — крупно и цветом: бронзу, энергосберегающее и прозрачное в цеху не перепутать -->
            <div class="gc-group__t"><span class="gc-type"><span class="gl-tag" :class="'gl-tag--' + gType(g)">{{ GLASS_TYPES[gType(g)] }}</span> <b>{{ g.label }}</b></span><span class="muted small">код «{{ g.code }}» · {{ glassN(g.pieces.length) }} · {{ num(sqm(g.pieceArea), 2) }} м²</span></div>
            <b v-if="g.res?.sheets.some(x=>x.fmt.stockId)">Остатков использовано {{g.res.sheets.filter(x=>x.fmt.stockId).length}} · экономия новых листов {{num(g.res.savedArea/1e6,2)}} м²</b>
          <div class="gc-group__kpi" v-if="g.res && g.res.totals.sheets">
              <span><b>{{ g.res.totals.sheets }}</b> лист.</span>
              <span>полезно <b>{{ p0(g.res.totals).u }}%</b></span>
              <span class="is-ok">деловые <b>{{ p0(g.res.totals).r }}%</b></span>
              <span :class="{ 'is-bad': g.res.totals.wastePct > 12 }">отход <b>{{ p0(g.res.totals).w }}%</b></span>
            </div>
          </header>
          <div class="gc-group__cfg">
            <span class="gc-group__lbl">Листы:</span>
            <button v-for="f in allFormats" :key="f.key" type="button" class="chip gc-chip" :class="{ 'is-on': cfgOf(g).fmts.includes(f.key) }" :disabled="busy" @click="toggleFmt(g, f.key)"
                    :title="cfgOf(g).fmts.includes(f.key) ? 'Не брать этот лист для «' + g.code + '»' : 'Брать и этот лист — программа выберет выгоднее'">{{ f.w }}×{{ f.h }}</button>
            <label class="sw gc-rot" :title="g.pattern ? 'Узорчатое стекло: узор должен идти в одну сторону — по умолчанию не поворачиваем' : 'Стёкла можно класть повёрнутыми на 90°'">
              <input type="checkbox" :checked="cfgOf(g).rotate" :disabled="busy" @change="setRotate(g, $event.target.checked)"><span class="sw__track"></span><span class="sw__t">Поворачивать<small>{{ g.pattern ? 'узор!' : 'на 90°' }}</small></span></label>
          </div>
          <ul v-if="g.notes.length" class="gc-notes"><li v-for="n in g.notes" :key="n">{{ n }}</li></ul>
          <ul v-if="g.res && g.res.oversize.length" class="warnings"><li v-for="(p, k) in g.res.oversize" :key="k">⚠ Не помещается ни на один выбранный лист: {{ p.w }}×{{ p.h }} мм{{ p.mark ? ' (' + p.mark + ')' : '' }}{{ !cfgOf(g).rotate ? ' — попробуйте разрешить поворот' : '' }}</li></ul>
          <p v-if="!cfgOf(g).fmts.length" class="alert alert--error">{{ allFormats.length ? 'Не выбран ни один лист — отметьте формат выше.' : 'Нет ни одного формата листа — впишите свой формат или добавьте шаблон вверху страницы.' }}</p>

          <div v-if="g.res" class="gc-maps">
            <article v-for="(s, k) in g.grouped" :key="k" class="gc-map">
              <div class="gc-map__head">
                <b>{{ s.count > 1 ? 'Листы ' + ranges(s.nums) : 'Лист ' + s.nums[0] }}</b><span v-if="s.count > 1" class="pill pill--xs pill--blue">×{{ s.count }}</span>
                <b v-if="s.sheet.fmt.stockId">Остаток №{{s.sheet.fmt.stockId}}</b><span class="muted small">{{ s.sheet.w }}×{{ s.sheet.h }} · {{ glassN(s.sheet.placed.length) }}</span>
              </div>
              <glass-sheet :sheet="s.sheet" :color="color" :shown="groupShown(s.marks)"/>
              <div class="gc-bar" :title="'Полезно ' + s.sheet.usedPct + '%, деловой остаток ' + s.sheet.usefulPct + '%, отход ' + s.sheet.wastePct + '%'">
                <i class="gc-bar__u" :style="{ width: s.sheet.usedPct + '%' }"></i><i class="gc-bar__r" :style="{ width: s.sheet.usefulPct + '%' }"></i><i class="gc-bar__w" :style="{ width: s.sheet.wastePct + '%' }"></i>
              </div>
              <div class="gc-map__pct"><span>полезно <b>{{ num(s.sheet.usedPct, 1) }}%</b></span><span class="is-ok">деловые <b>{{ num(s.sheet.usefulPct, 1) }}%</b></span><span>отход <b>{{ num(s.sheet.wastePct, 1) }}%</b></span></div>
              <details class="gc-list">
                <summary>Стёкла на листе</summary>
                <ol><li v-for="(p, j) in s.sheet.placed" :key="j"><b>{{ p.piece.w }}×{{ p.piece.h }}</b> <span class="mark" :style="{ background: color(groupShown(s.marks)[j] ?? p.piece.mark) }">{{ marksOf(s, j) }}</span> <span class="muted">{{ p.piece.label }}</span></li></ol>
              </details>
            </article>
          </div>
          <div v-if="g.res && g.remnants.length" class="gc-rems"><span class="gc-group__lbl">Деловые остатки:</span>
            <span v-for="r in g.remnants" :key="r.size" class="pill pill--xs pill--green">{{ r.size }}{{ r.qty > 1 ? ' ×' + r.qty : '' }}</span></div>
        </section>

        <section v-if="Object.keys(legend).length" class="card card--tight">
          <h4 class="cx-h">Маркировка: заказ / изделие</h4>
          <div class="cx-legend"><div v-for="(text, mark) in legend" :key="mark"><span class="mark" :style="{ background: color(mark) }">{{ mark }}</span> {{ text }}</div></div>
          <p class="muted small">«2026-0004/3» — заказ 2026-0004, изделие 3; «#2» — второй экземпляр. С1 — створка 1, «глух.» — глухая часть; наружное / внутреннее — место стекла в пакете. ДО — деловой остаток.</p>
        </section>
      </div>

      <!-- ===== Форма для печати / PDF (только при печати) ===== -->
      <div class="cx-print gc-print">
        <div class="cx-print__head">
          <b>КАРТА РАСКРОЯ СТЕКЛА</b>
          <span>{{ res.orders.length ? 'Заказы: ' + who(true) : 'Стёкла вручную' }} · {{ res.date }}</span>
          <span>Кромка {{ res.opt.trim }} мм · зазор {{ res.opt.gap }} мм · деловой остаток от {{ res.opt.remnant_min }} мм</span>
          <span>Листов {{ total.sheets }} ({{ total.formats }}) · полезно {{ num(total.usedPct, 1) }}% · деловые {{ num(total.usefulPct, 1) }}% · отход {{ num(total.wastePct, 1) }}%</span>
        </div>
        <template v-for="g in groups" :key="'pg' + g.code">
          <div v-for="(s, k) in g.grouped" :key="'ps' + g.code + k" class="gcp-sheet">
            <div class="cxp-art__head"><b class="gcp-type">{{ GLASS_TYPES[gType(g)] }} · {{ g.label }}</b> · {{ s.count > 1 ? 'листы ' + ranges(s.nums) + ' (×' + s.count + ')' : 'лист ' + s.nums[0] }}
              <b v-if="s.sheet.fmt.stockId"> · Остаток №{{s.sheet.fmt.stockId}}</b><span>· {{ s.sheet.w }}×{{ s.sheet.h }} мм · полезно {{ p0(s.sheet).u }}% · деловые {{ p0(s.sheet).r }}% · отход {{ p0(s.sheet).w }}%</span></div>
            <div class="gcp-body">
              <glass-sheet :sheet="s.sheet" :color="color" :shown="groupShown(s.marks)" print class="gcp-map"/>
              <table class="cxp-table gcp-list">
                <thead><tr><th>№</th><th>Размер</th><th>Заказ / изделие</th><th>Место</th><th class="cxp-ok">✓</th></tr></thead>
                <tbody>
                  <tr v-for="(p, j) in s.sheet.placed" :key="j"><td><b>{{ j + 1 }}</b></td><td><b>{{ p.piece.w }}×{{ p.piece.h }}</b>{{ p.piece.temper ? ' зак.' : '' }}{{ p.piece.shape ? ' фиг.' : '' }}</td><td>{{ marksOf(s, j) }}</td><td>{{ p.piece.label }}</td><td class="cxp-ok">☐</td></tr>
                  <tr v-for="(f, q) in s.sheet.free.filter((x) => x.useful)" :key="'r' + q" class="gcp-rem"><td>ДО</td><td><b>{{ f.w }}×{{ f.h }}</b></td><td colspan="3">деловой остаток{{ s.count > 1 ? ' × ' + s.count : '' }}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
        <div v-if="unplacedN || res.errors.length" class="cxp-art gcp-miss">
          <div class="cxp-art__head"><b>Не раскроено</b> <span>— этих стёкол нет на картах</span></div>
          <table class="cxp-table">
            <thead><tr><th>Стекло</th><th>Размер</th><th>Заказ / изделие</th><th>Почему</th></tr></thead>
            <tbody>
              <tr v-for="(u, k) in unplaced" :key="'u' + k"><td>{{ u.code }}</td><td><b>{{ u.piece.w }}×{{ u.piece.h }}</b></td><td>{{ u.piece.mark }}</td><td>{{ u.why }}</td></tr>
              <tr v-for="e in res.errors" :key="'e' + e"><td colspan="4">⚠ {{ e }}</td></tr>
            </tbody>
          </table>
        </div>
        <div v-if="Object.keys(legend).length" class="cxp-art">
          <div class="cxp-art__head"><b>Изделия</b></div>
          <div class="cxp-legend"><span v-for="(text, mark) in legend" :key="'pl' + mark"><b>{{ mark }}</b> — {{ text }}</span></div>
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
    // Внутри задания — параметры по умолчанию, как у планшетов цеха (своя страница — как оставили в этой вкладке)
    const opt = reactive(props.embedded ? { trim: null, gap: null, remnant_min: null, deduct: null, effort: SHOP_EFFORT }
      : { trim: null, gap: null, remnant_min: null, deduct: null, effort: 2, ...obj(load(LS.opt, {}, 'session')) });
    const defaults = ref({});
    const templates = ref([]);
    // Внутри задания свои форматы и выбор листов — с нуля, как на планшетах (правки там живут, пока открыта карта, и в браузер не пишутся)
    const custom = ref(props.embedded ? [] : arr(load(LS.custom, [], 'session')).filter((c) => c && c.key && +c.w > 0 && +c.h > 0));
    const manual = ref(arr(load(LS.manual, [])).filter((m) => m && typeof m === 'object'));
    // Стёкла вручную идут в раскрой, только если их вписали или поправили сейчас, нажали «Раскроить» у списка
    // или отметили галочку: старый список из браузера сам к заказу не подмешивается
    const useManual = ref(false);
    /** Выбор листов по видам стекла: только то, что поменяли руками (вкл. / выкл.), — новые шаблоны подхватываются сами. */
    const cfg = reactive(Object.fromEntries(Object.entries(props.embedded ? {} : obj(load(LS.cfg, {}))).filter(([, c]) => c && Array.isArray(c.on) && Array.isArray(c.off))));
    const saving = ref(false);
    const tplKey = ref(0);
    const own = reactive({ w: null, h: null });
    const showTpl = ref(false);
    const res = ref(null);
    const groups = ref([]);
    const busy = ref(false);
    const stock=ref([]);
    // Карта устарела — «Печать пакета» задания ждёт новую, а не печатает пакет без стекла
    watch(stock,()=>{if(!busy.value){res.value=null;groups.value=[];emit('busy')}},{deep:true});
    const progress = ref('');
    const error = ref('');
    const canSheets = computed(() => can('cutting') || can('catalog'));
    const canSettings = computed(() => can('cutting') || can('rules'));

    // Параметры внутри задания своей странице не передаются
    watch(opt, (v) => { if (!props.embedded) keep(LS.opt, { ...v }, 'session'); }, { deep: true });
    // Правят список вручную — значит, он нужен в раскрое
    watch(manual, (v) => { keep(LS.manual, v); useManual.value = true; }, { deep: true });
    watch(custom, (v) => { if (!props.embedded) keep(LS.custom, v, 'session'); }, { deep: true });
    watch(cfg, (v) => { if (!props.embedded) keep(LS.cfg, v); }, { deep: true });

    const sheetCols = [
      { f: 'name', label: 'Название', type: 'text', w: 150 },
      { f: 'w', label: 'Ширина, мм', type: 'int', w: 80 },
      { f: 'h', label: 'Высота, мм', type: 'int', w: 80 },
      { f: 'glass', label: 'Для стёкол', type: 'text', w: 120, hint: 'Через запятую: 4, 4i, 6зак (пробелы внутри кода не важны: «4 бронза» = 4бронза). Число — любое стекло этой толщины (кроме триплекса). Пусто — для любых' },
      { f: 'note', label: 'Заметка', type: 'text', w: 160 },
      { f: 'sort', label: 'Порядок', type: 'int', w: 60 },
      { f: 'active', label: 'Вкл.', type: 'bool', w: 50 },
    ];

    async function loadTemplates() {
      try {
        templates.value = (await api.adminList('glass_sheets')).data.filter((t) => +t.active && +t.w > 0 && +t.h > 0)
          .map((t) => ({ key: 't' + t.id, id: +t.id, name: t.name, w: +t.w, h: +t.h, glass: t.glass || '', note: t.note || '' }));
      } catch (e) { error.value = e.message; }
    }
    const allFormats = computed(() => [...templates.value, ...custom.value]);
    const ownOk = computed(() => +own.w >= 100 && +own.h >= 100 && +own.w <= 9000 && +own.h <= 9000);
    /** Убрать формат из ручного выбора всех видов стекла (формат удалили). */
    const forget = (key) => { for (const c of Object.values(cfg)) { c.on = c.on.filter((x) => x !== key); c.off = c.off.filter((x) => x !== key); } };
    function addCustom() {
      if (!ownOk.value || busy.value) return;
      const w = Math.round(+own.w), h = Math.round(+own.h);
      if (!allFormats.value.some((f) => f.w === w && f.h === h)) {
        // Свой формат сразу предлагается всем видам стекла
        custom.value.push({ key: 'c' + w + 'x' + h, name: 'Свой ' + w + '×' + h, w, h });
        recutAll();
      }
      own.w = own.h = null;
    }
    function dropCustom(k) {
      if (busy.value) return;
      forget(custom.value[k].key);
      custom.value.splice(k, 1);
      recutAll();
    }
    async function saveTemplate() {
      if (!ownOk.value || busy.value || saving.value) return;
      const w = Math.round(+own.w), h = Math.round(+own.h);
      if (templates.value.some((t) => (t.w === w && t.h === h) || (t.w === h && t.h === w))) { error.value = `Шаблон ${w}×${h} уже есть в справочнике`; return; }
      saving.value = true;
      error.value = '';
      try {
        await api.adminCreate('glass_sheets', { name: 'Лист ' + w + '×' + h, w, h, glass: null, note: null, sort: 50, active: 1 });
        own.w = own.h = null;
        // Такой же свой формат больше не нужен — теперь это шаблон
        const k = custom.value.findIndex((c) => c.w === w && c.h === h);
        if (k >= 0) { forget(custom.value[k].key); custom.value.splice(k, 1); }
        await loadTemplates();
        tplKey.value++;
        recutAll();
      } catch (e) {
        error.value = Object.values(e.errors || {}).join('; ') || e.message;
      } finally {
        saving.value = false;
      }
    }
    /** Справочник поправили в таблице: перечитать шаблоны и пересчитать раскрой. */
    async function templatesChanged() {
      await loadTemplates();
      recutAll();
    }

    // ----- Вид стекла: листы и поворот -----
    const glassToks = (t) => String(t.glass || '').split(/[,;]+/).map(normCode).filter(Boolean);
    /** Шаблон «для этого стекла»: «4i» — ровно этот код, число «4» — любое стекло 4 мм (триплекс — только по коду). */
    const tplFor = (t, g) => glassToks(t).some((x) => x === g.code || (!g.triplex && /^\d+(\.\d+)?$/.test(x) && +x === +g.mm));
    /** Листы по умолчанию: шаблоны для этого стекла, если есть, иначе — шаблоны без ограничения; плюс свои форматы. */
    function defaultFmts(g) {
      const fit = templates.value.filter((t) => tplFor(t, g));
      const base = fit.length ? fit : templates.value.filter((t) => !glassToks(t).length);
      return [...base.map((t) => t.key), ...custom.value.map((c) => c.key)];
    }
    /** Выбранные листы и поворот вида стекла — без записи в состояние (можно звать при отрисовке). */
    function cfgOf(g) {
      const c = cfg[g.code];
      const keys = new Set(allFormats.value.map((f) => f.key));
      const fmts = new Set(defaultFmts(g));
      for (const k of c?.on || []) fmts.add(k);
      for (const k of c?.off || []) fmts.delete(k);
      return { fmts: [...fmts].filter((k) => keys.has(k)), rotate: typeof c?.rotate === 'boolean' ? c.rotate : !g.pattern };
    }
    const userCfg = (g) => (cfg[g.code] ??= { on: [], off: [] });
    function toggleFmt(g, key) {
      if (busy.value) return;
      const c = userCfg(g), isDefault = defaultFmts(g).includes(key), isOn = cfgOf(g).fmts.includes(key);
      c.on = c.on.filter((k) => k !== key);
      c.off = c.off.filter((k) => k !== key);
      if (isOn && isDefault) c.off.push(key);
      if (!isOn && !isDefault) c.on.push(key);
      recut(g);
    }
    function setRotate(g, on) {
      if (busy.value) return;
      const c = userCfg(g);
      if (on === !g.pattern) delete c.rotate; else c.rotate = on;
      recut(g);
    }

    // ----- Расчёт -----
    const eff = (k) => (opt[k] !== null && opt[k] !== '' && Number.isFinite(+opt[k]) && +opt[k] >= 0 ? +opt[k] : +(defaults.value[k] ?? 0));
    const manualCount = computed(() => manual.value.reduce((a, m) => a + (+m.w > 0 && +m.h > 0 ? Math.max(1, Math.round(+m.qty || 1)) : 0), 0));
    const knownCodes = computed(() => [...new Set(['4', '4i', '5', '6', '6зак', '3.3.1', '4.4.1', ...groups.value.map((g) => g.code)])]);
    const markBase = (m) => String(m || '').split('#')[0];
    const legend = ref({});
    const marks = computed(() => Object.keys(legend.value));
    const colorOf = computed(() => markColors(marks.value));
    const color = (mark) => colorOf.value(mark);

    /** Название вида стекла, вписанного вручную (стёкла заказов подписывает сервер по справочнику). */
    function labelOf(code) {
      const m = /^(\d+(?:\.\d+)*)(.*)$/.exec(code);
      if (!m) return code;
      const tri = /^\d+\.\d+\.\d+$/.test(m[1]);
      const rest = m[2].replace(/^i$/, 'энергосберегающее (i)').replace(/зак(ал[её]нное)?/, 'закалённое').trim();
      return (tri ? 'триплекс ' + m[1] : m[1] + ' мм') + (rest ? ' ' + rest : tri ? '' : ' прозрачное');
    }
    /** Проценты целыми — в сумме ровно 100. */
    const p0 = (t) => {
      if (!(t.area > 0)) return { u: 0, r: 0, w: 0 };
      const u = Math.round(t.usedPct), r = Math.min(Math.round(t.usefulPct), 100 - u);
      return { u, r, w: Math.max(0, 100 - u - r) };
    };
    const glassN = (n) => {
      const a = n % 10, b = n % 100;
      return n + ' ' + (a === 1 && b !== 11 ? 'стекло' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'стекла' : 'стёкол');
    };

    // Раскладка считается в фоновом потоке — на сотнях стёкол страница не «замирает».
    // Номер расчёта: ответ для закрытой страницы (или прежнего расчёта) не ложится поверх нового.
    const cutter = glassCutter();
    let runNo = 0;
    onBeforeUnmount(() => { runNo++; cutter.stop(); });
    /** Раскладка одного вида стекла (по его листам и повороту). false — расчёт отменён (ушли со страницы). */
    async function cutGroup(g, my) {
      const c = cfgOf(g);
      const fmts = allFormats.value.filter((f) => c.fmts.includes(f.key));
      const available=res.value.opt.stock.filter(x=>x.code===g.code);
      const r = (fmts.length||available.length) && g.pieces.length
        ? await cutter.cut(g.pieces, fmts, { stock:available, trim: res.value.opt.trim, gap: res.value.opt.gap, remnantMin: res.value.opt.remnant_min, rotate: c.rotate, effort: res.value.opt.effort })
        : null;
      if (my !== runNo) return false;
      g.res = r;
      g.grouped = g.res ? groupSheets(g.res.sheets) : [];
      // Деловые остатки: размеры с количеством (одинаковые листы — × число листов)
      const rem = new Map();
      for (const s of g.res?.sheets || []) for (const f of s.free) if (f.useful) {
        const k = Math.max(f.w, f.h) + '×' + Math.min(f.w, f.h);
        rem.set(k, (rem.get(k) || 0) + 1);
      }
      g.remnants = [...rem].map(([size, qty]) => ({ size, qty })).sort((a, b) => parseInt(b.size) - parseInt(a.size));
      return true;
    }
    const tick = () => new Promise((r) => setTimeout(r, 0));
    // Форматы поменяли, пока идёт расчёт, — пересчитать всё, когда он закончится
    let pending = false;
    // Пересчёт (раскрой, смена форматов) начался — «busy»; закончился и следующий не начат — «ready»
    watch(busy, (b) => { if (b) emit('busy'); }, { flush: 'sync' });
    const done = () => { busy.value = false; if (pending) { pending = false; recutAll(); } if (!busy.value) emit('ready'); };
    async function recut(g) {
      if (!res.value) return;
      if (busy.value) { pending = true; return; }
      busy.value = true;
      const my = ++runNo;
      await tick();
      try {
        if (!(await cutGroup(g, my))) return; // ушли со страницы
        groups.value = [...groups.value];
      } catch (e) {
        if (my !== runNo) return;
        error.value = e.message;
      }
      done();
    }
    /** Пересчитать все виды стекла (сменился набор форматов). */
    async function recutAll() {
      if (!res.value) return;
      if (busy.value) { pending = true; return; }
      busy.value = true;
      const my = ++runNo;
      try {
        for (const g of groups.value) { await tick(); if (!(await cutGroup(g, my))) return; }
        groups.value = [...groups.value];
      } catch (e) {
        if (my !== runNo) return;
        error.value = e.message;
      }
      done();
    }

    async function build() {
      if (busy.value) return;
      busy.value = true;
      const my = ++runNo;
      error.value = '';
      progress.value = '';
      try {
        // Внутри задания адрес страницы — задания (шаг), его не трогаем
        if (!props.embedded) router.replace({ query: picked.value.length ? { orders: picked.value.join(',') } : {} });
        const params = picked.value.length ? { orders: picked.value.join(',') } : {};
        if (opt.deduct !== null && opt.deduct !== '' && +opt.deduct >= 0) params.deduct = +opt.deduct;
        const d = (await api.glassCutting(params)).data;
        defaults.value = d.options;
        if (!base.value && !('deduct' in params)) base.value = { ...d.options };
        const o = { stock:checkedStock(stock.value.map(x=>({...x,code:normCode(x.code)}))), trim: eff('trim'), gap: eff('gap'), remnant_min: eff('remnant_min'), deduct: d.options.deduct, effort: +opt.effort || 2 };
        // Стёкла заказов — по одному на каждое стекло каждого экземпляра изделия
        const byCode = new Map();
        for (const gr of d.groups) {
          const pieces = [];
          for (const p of gr.pieces) for (const m of p.marks) pieces.push({ w: p.w, h: p.h, mark: m, label: p.label, shape: p.shape, temper: p.temper });
          byCode.set(gr.code, { ...gr, pieces });
        }
        // Вручную: вид стекла — по коду (если такой есть в заказах — в ту же группу)
        const leg = { ...d.legend };
        let manualN = 0;
        if (useManual.value) manual.value.forEach((m, k) => {
          const w = Math.round(+m.w), h = Math.round(+m.h), q = Math.max(1, Math.round(+m.qty || 1));
          if (!(w > 0 && h > 0)) return;
          const code = normCode(m.code) || '4';
          if (!byCode.has(code)) {
            const mm = parseFloat(code) || 0;
            byCode.set(code, { code, label: labelOf(code), mm: /^\d+\.\d+\.\d+/.test(code) ? code.split('.').slice(0, 2).reduce((a, x) => a + +x, 0) : mm,
              pattern: /узор|рифл|кризет|шинш|флора|дельт|маруш/.test(code), tempered: code.includes('зак'), triplex: /^\d+\.\d+\.\d+/.test(code), pieces: [] });
          }
          const mark = m.mark || 'вручную ' + (k + 1);
          leg[mark] ??= 'вписано вручную';
          manualN += q;
          for (let i = 1; i <= q; i++) byCode.get(code).pieces.push({ w, h, mark: q > 1 ? mark + '#' + i : mark, label: 'вручную', shape: null, temper: code.includes('зак') ? 'all' : null });
        });
        legend.value = leg;
        res.value = { ...d, opt: o, manualN };
        const list = [...byCode.values()].sort((a, b) => a.mm - b.mm || a.code.localeCompare(b.code)).map((g) => {
          const notes = [];
          const shaped = g.pieces.filter((p) => p.shape).length, temper = g.pieces.filter((p) => p.temper).length;
          if (g.tempered || temper) notes.push(`Закалка${temper && !g.tempered ? ` (${temper} шт)` : ''}: на карте — красная рамка и «ЗАК». Стекло режется до закалки — после закалки не режется и не подрезается.`);
          if (shaped) notes.push(`Фигурные (${shaped} шт): на карте — прямоугольник по габариту, дальше вырезать по шаблону.`);
          if (g.pattern) notes.push('Узорчатое: узор у всех стёкол — в одну сторону, поэтому по умолчанию без поворота.');
          if (g.triplex) notes.push('Триплекс режется с двух сторон и разрезанием плёнки — проверьте, что стол это умеет.');
          return reactive({ ...g, notes, pieceArea: g.pieces.reduce((a, p) => a + p.w * p.h, 0), res: null, grouped: [], remnants: [] });
        });
        groups.value = list;
        for (let k = 0; k < list.length; k++) {
          progress.value = `${k + 1} из ${list.length}: ${list[k].label}`;
          await tick();
          if (!(await cutGroup(list[k], my))) return; // ушли со страницы
        }
        groups.value = [...list];
      } catch (e) {
        if (my === runNo) error.value = e.message;
      } finally {
        // ушли со страницы — ничего не трогаем и не запускаем отложенный пересчёт
        // («ready» — из done(), если отложенный пересчёт форматов не начался)
        if (my === runNo) {
          progress.value = '';
          done();
        }
      }
    }

    // ----- Внутри задания: как на планшетах цеха -----
    /** Настройки раскроя стекла (первый расчёт без своего «стекло меньше пакета»). */
    const base = ref(null);
    /** Параметры отличаются от настроек (кромка, зазор, деловой, стекло меньше пакета, тщательность). */
    const offOpt = computed(() => {
      const o = res.value?.opt, b = base.value;
      return !!(props.embedded && o && b && (['trim', 'gap', 'remnant_min', 'deduct'].some((k) => +o[k] !== +b[k]) || +o.effort !== SHOP_EFFORT));
    });
    /** Чем карта внутри задания отличается от карты на планшетах цеха. */
    const offNorm = computed(() => {
      if (!props.embedded || !res.value) return [];
      const out = [];
      if (offOpt.value) out.push('параметры');
      if (custom.value.length) out.push('свои форматы листов');
      if (groups.value.some((g) => { const c = cfg[g.code]; return c && (c.on.length || c.off.length || typeof c.rotate === 'boolean'); })) out.push('выбор листов');
      if (res.value.opt.stock.length) out.push('введены складские остатки');
      if (res.value.manualN) out.push('стёкла вручную');
      return out;
    });
    /** Параметры одной строкой — в заголовке свёрнутого блока. */
    const optLine = computed(() => {
      const o = res.value?.opt;
      return o ? `кромка ${o.trim} · зазор ${o.gap} · деловой от ${o.remnant_min} мм · ${['', 'быстро', 'обычно', 'максимум'][o.effort] || ''}` : '';
    });
    function resetOpt() {
      Object.assign(opt, { trim: null, gap: null, remnant_min: null, deduct: null, effort: SHOP_EFFORT });
      build();
    }
    /** Своя страница: к раскрою профиля — с теми же заказами. */
    const toProfile = () => router.push({ path: '/cutting', query: picked.value.length ? { orders: picked.value.join(',') } : {} });
    const toSpacers = () => router.push({ path: '/cutting/spacers', query: picked.value.length ? { orders: picked.value.join(',') } : {} });
    // Состав задания поменялся — пересчитать
    if (props.embedded) {
      watch(() => idsOf(props.orders).join(','), (v, old) => {
        if (v === old) return;
        picked.value = v ? v.split(',').map(Number) : [];
        build();
      });
    }

    // ----- Итоги -----
    const total = computed(() => {
      const t = { sheets: 0, pieces: 0, area: 0, used: 0, useful: 0, waste: 0, remnants: 0, fm: {} };
      for (const g of groups.value) {
        const r = g.res?.totals;
        if (!r) continue;
        t.sheets += r.sheets; t.pieces += r.pieces; t.area += r.area; t.used += r.used; t.useful += r.useful; t.waste += r.waste; t.remnants += r.remnants;
        for (const f of r.byFormat) t.fm[f.w + '×' + f.h] = (t.fm[f.w + '×' + f.h] || 0) + f.count;
      }
      const p = (a) => (t.area > 0 ? Math.round(a / t.area * 1000) / 10 : 0);
      const usedPct = p(t.used), usefulPct = Math.min(p(t.useful), Math.round((100 - usedPct) * 10) / 10);
      return { ...t, usedPct, usefulPct, wastePct: t.area > 0 ? Math.max(0, Math.round((100 - usedPct - usefulPct) * 10) / 10) : 0,
        formats: Object.entries(t.fm).map(([k, n]) => n + ' × ' + k).join(', ') || '—' };
    });
    /** Стёкла, которых нет на картах: не помещаются ни на один выбранный лист или у вида стекла нет листов. */
    const unplaced = computed(() => groups.value.flatMap((g) => (g.res
      ? g.res.oversize.map((piece) => ({ code: g.code, piece, why: 'не помещается ни на один выбранный лист' }))
      : g.pieces.map((piece) => ({ code: g.code, piece, why: 'не выбран ни один лист' })))));
    const unplacedN = computed(() => unplaced.value.length);
    /** Чьи заказы в раскрое: клиенты с номерами (full — с годом, для печати). */
    const who = (full) => ordersByClient(res.value?.orders, res.value?.order_ids, candidates.value, full);
    const allN = computed(() => groups.value.reduce((a, g) => a + g.pieces.length, 0));
    /** Метки стекла на группе одинаковых листов: «2026-0004/3 ×2, 2026-0005/1». */
    function marksOf(s, j) {
      const cnt = new Map();
      for (const p of s.marks[j]) { const m = markBase(p.mark); cnt.set(m, (cnt.get(m) || 0) + 1); }
      return [...cnt].map(([m, n]) => (n > 1 ? m + ' ×' + n : m)).join(', ');
    }

    /** CSV для стола / Excel: строка на стекло. */
    function csv() {
      const safe = (v) => { const s = String(v ?? ''); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; };
      const cell = (v) => '"' + safe(v).replace(/"/g, '""') + '"';
      const rows = [['Стекло', 'Лист №', 'Формат', '№ на листе', 'Ширина', 'Высота', 'X', 'Y', 'Повёрнуто', 'Заказ/изделие', 'Место']];
      for (const g of groups.value) (g.res?.sheets || []).forEach((s, k) => s.placed.forEach((p, j) => rows.push([
        g.code, k + 1, (s.fmt.stockId?'Остаток №'+s.fmt.stockId+' · ':'')+s.w + '×' + s.h, j + 1, p.piece.w, p.piece.h, p.x, p.y, p.rot ? 'да' : '', p.piece.mark, p.piece.label])));
      for (const u of unplaced.value) rows.push([u.code, 'не раскроено', u.why, '', u.piece.w, u.piece.h, '', '', '', u.piece.mark, u.piece.label]);
      const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'raskroy-stekla' + (res.value.orders.length ? '-' + res.value.orders.join('_') : '') + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    onMounted(async () => {
      await loadTemplates();
      if (props.embedded) {
        // Внутри задания — раскрой сразу; список заказов нужен только для подписи «чьи заказы» (нет прав — номерами)
        api.cuttingCandidates().then((c) => { candidates.value = c.data; statuses.value = c.statuses; }).catch(() => {});
        if (picked.value.length) build(); else emit('ready');
        return;
      }
      try {
        // Заказы в адресе — сразу раскрой (он же вернёт параметры по умолчанию); иначе — только параметры
        const [c, d] = await Promise.all([api.cuttingCandidates(), picked.value.length ? null : api.glassCutting({})]);
        candidates.value = c.data;
        statuses.value = c.statuses;
        if (d) defaults.value = d.data.options;
      } catch (e) { error.value = e.message; }
      if (picked.value.length) build();
    });

    /** Вид стекла группы — по названию листа и коду («4 мм бронза» → бронза). */
    const gType = (g) => glassType((g.label || '') + ' ' + (g.code || ''));
    return { stock,gType, GLASS_TYPES, groupShown, candidates, statuses, picked, opt, defaults, templates, custom, manual, own, ownOk, showTpl, res, groups, busy, progress, error,
      canSheets, canSettings, sheetCols, templatesChanged, allFormats, addCustom, dropCustom, saveTemplate, cfgOf, toggleFmt, setRotate,
      manualCount, useManual, saving, tplKey, unplaced, unplacedN, allN, who, knownCodes, legend, color, build, total, marksOf, csv, ranges, num, sqm, glassN, p0, tone: STATUS_TONE, print: () => window.print(),
      offOpt, offNorm, optLine, resetOpt, toProfile, toSpacers };
  },
};
