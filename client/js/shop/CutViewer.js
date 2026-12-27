// Карты раскроя на планшете цеха: хлысты профиля / армирования, ряды полотна сеток и листы стекла — по одной странице во всю панель задания.
// Страницы листаются пальцем (за пальцем, с доводкой), касание карты — на весь экран: тёмный просмотр, щипок — увеличить,
// палец — двигать, листать — когда не увеличено, двойной тап — обратно. Всё движение — transform, без перестройки страницы.
import { ref, shallowRef, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CutBar from '../components/CutBar.js';
import ClothRow, { groupRows } from '../components/ClothRow.js';
import GlassSheet from '../components/GlassSheet.js';
import { glassCutter, groupSheets, ranges } from '../glassCut.js';
import { groupShown } from '../markColors.js';
import { num, plural } from './store.js';
import { Icon, Sheet, calm, buzz } from './ui.js';
import { useTicks, cutFull } from './ticks.js';

/**
 * Размеры строк хлыстов, px. Страницы и высоты строк считаются из них (без замеров DOM — ничего не прыгает);
 * в разметку они уходят переменными CSS, так что shop-cut.css и расчёт не расходятся.
 * pad — поля страницы, gap — между строками, py / px — поля строки, bar — высота хлыста (barN — на узком экране),
 * mk — строка «изделия …» под хлыстом, top — верхняя строка на узком экране, no — номер хлыста,
 * tick — кнопка «нарезано» (у строки из многих одинаковых хлыстов — круг «сколько нарезано», он открывает счёт), cg — промежуток колонок.
 */
const R = { pad: 6, gap: 6, py: 5, px: 8, bar: 56, barN: 52, mk: 18, top: 20, no: 68, tick: 48, cg: 10, narrow: 560 };
const GAP = 24; // промежуток между страницами при листании
const MAXZ = 8; // увеличение щипком — до 8 раз
const TOP = 56; // верхняя панель полного экрана
const BOTTOM = 36; // точки страниц внизу
const CHECK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';

const normCode = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Сколько хлыстов строки нарезано: галочка (true) — все, счётчик — сколько насчитали. */
const cutOf = (ticks, r) => { const v = ticks[r.key]; return v === true ? r.count : clamp(Math.floor(+v || 0), 0, r.count); };
const SUM_HEAD = 24 + 52; // сводка: поля и строка «Что резать… всего N хл.»
const SUM_ROW = 30; // самая низкая строка сводки — мельче не читается
/** Строк на странице сводки: профили и заголовки разделов. */
const sumLines = (page) => page.groups.reduce((t, g) => t + g.list.length + (g.title ? 1 : 0), 0);
const GLASS = new WeakMap(); // раскрой листов уже посчитан для этого задания — повторно не считать

/**
 * У пилы профиля — разделы, что режутся потом и отдельно (пока у них нет своего включённого участка): последними, со своим итогом.
 * title — заголовок в сводке, short — в шапке сводки, bars — в шапке страницы хлыстов.
 */
const SECS = {
  bead: { title: 'Штапик — режется потом, отдельно', short: 'штапик', bars: 'штапик режется потом, отдельно' },
  mosq: { title: 'Москитный профиль — режется отдельно', short: 'москитный профиль', bars: 'москитный профиль режется отдельно' },
};
const secOf = (view, role) => (view !== 'profile' ? '' : role === 'bead' ? 'bead' : role === 'mosq_profile' ? 'mosq' : '');
const SEC_N = { '': 0, bead: 1, mosq: 2 };

/**
 * Полотно сеток (участок «Москитные сетки»): ряды рулона на странице — слева направо, как разматывается рулон.
 * pad — поля, head — номер и длина ряда, tick — кнопка «нарезано», inn — промежутки в колонке, gap — между рядами,
 * minW — самая узкая колонка (подпись и кнопка), cap — высота рисунка на всю ширину рулона в панели (на полном экране — во всю высоту).
 */
const CL = { pad: 10, head: 38, tick: 48, inn: 6, gap: 14, minW: 112, cap: 300 };
const clothH = (h) => h - CL.pad * 2 - CL.head - CL.tick - CL.inn * 2;
/** Ряды одного полотна — по страницам: сколько влезает по ширине (хотя бы один). */
function clothPaginate(rows, W, H, rollW) {
  const k = Math.max(0.01, Math.min(clothH(H) / rollW, CL.cap / rollW));
  const avail = W - CL.pad * 2;
  const out = [];
  let cur = [], acc = 0;
  for (const r of rows) {
    const w = Math.max(CL.minW, r.row.len * k);
    if (cur.length && acc + CL.gap + w > avail) { out.push(cur); cur = []; acc = 0; }
    acc += (cur.length ? CL.gap : 0) + w;
    cur.push(r);
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Высота строки хлыста. */
function rowH(row, wide, bar) {
  return wide ? R.py * 2 + bar + (row.marks ? R.mk : 0) : R.py * 2 + R.top + Math.max(bar, R.tick);
}

/** Строки одного артикула — по страницам: сколько влезает по высоте (хотя бы одна). */
function paginate(rows, H, wide) {
  const avail = H - R.pad * 2;
  const out = [];
  let cur = [], acc = 0;
  for (const r of rows) {
    const h = rowH(r, wide, wide ? R.bar : R.barN);
    if (cur.length && acc + R.gap + h > avail) { out.push(cur); cur = []; acc = 0; }
    acc += (cur.length ? R.gap : 0) + h;
    cur.push(r);
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Раскладка страницы хлыстов в рамке w×h: свободное место по высоте отдаётся хлыстам (крупнее — читается издалека). */
function barsLayout(page, w, h, full) {
  const wide = full || w >= R.narrow;
  const base = wide ? R.bar : R.barN;
  const hs = page.rows.map((r) => rowH(r, wide, base));
  const used = hs.reduce((a, b) => a + b, 0) + R.gap * Math.max(0, page.rows.length - 1);
  // Строк мало — хлысты выше (до +90 px в панели, +110 — на полном экране), подписи на них крупнее; пустого поля меньше
  const inc = Math.max(0, Math.min(full ? 110 : 90, Math.floor((h - R.pad * 2 - used) / Math.max(1, page.rows.length))));
  const bar = base + inc;
  const barW = wide ? w - R.pad * 2 - R.px * 2 - R.no - R.tick - R.cg * 2 : w - R.pad * 2 - R.px * 2 - R.tick - R.cg;
  return {
    wide, bar, scale: Math.max(0.001, barW / (page.whip || 6000)),
    rows: page.rows.map((r, i) => ({ r, h: hs[i] + inc })),
    vars: { '--pad': R.pad + 'px', '--gap': R.gap + 'px', '--py': R.py + 'px', '--px': R.px + 'px', '--no': R.no + 'px', '--tick': R.tick + 'px',
      '--cg': R.cg + 'px', '--bar': bar + 'px', '--mk': R.mk + 'px', '--top': R.top + 'px' },
  };
}

/**
 * Рамка страницы на полном экране (до увеличения): лист стекла — во весь экран; хлысты — шире экрана, если иначе
 * длина самого короткого отрезка не влезет крупно (телефон): тогда страница вписана уменьшенной, щипок — и всё читается.
 */
function fullBox(page, vw, vh) {
  // Сводка выше экрана (страницы считались по панели, а экран ниже) — вписать уменьшенной, а не обрезать
  if (page.kind === 'sum') {
    const need = SUM_HEAD + sumLines(page) * SUM_ROW;
    return need > vh ? { cw: Math.round(vw * need / vh), ch: need, f: vh / need } : { cw: vw, ch: vh, f: 1 };
  }
  if (page.kind !== 'bars' || !page.rows.length) return { cw: vw, ch: vh, f: 1 };
  const fixed = R.pad * 2 + R.px * 2 + R.no + R.tick + R.cg * 2;
  // Отрезки короче 300 мм не уменьшают всю страницу: их длина встаёт вертикально или мельче
  const min = Math.max(300, page.minLen);
  const need = fixed + page.whip * ((String(min).length * 20 * 0.62 + 8) / min);
  const cw = Math.round(clamp(need, vw, Math.max(vw * 1.6, 1100)));
  const f = vw / cw;
  return { cw, ch: Math.round(vh / f), f };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isCtl = (t) => !!(t && t.closest && t.closest('button, a, input, select, [data-tick], .sx-cut__notes, .cbar__tiny'));

/**
 * Вышли двойным тапом — просмотр уже убран, а браузер ещё пришлёт «щелчок» в ту же точку, по экрану под ним
 * (карта открылась бы снова, или нажалась бы кнопка задания): ближайший щелчок погасить.
 */
function swallowClick(ms = 600) {
  let t = 0;
  const off = () => { clearTimeout(t); window.removeEventListener('click', kill, true); };
  const kill = (e) => { e.stopPropagation(); e.preventDefault(); off(); };
  window.addEventListener('click', kill, true);
  t = setTimeout(off, ms);
}

/** «×3 одинаковых листа» / «×5 одинаковых листов». */
const sameSheets = (n) => '×' + plural(n, 'одинаковый лист', 'одинаковых листа', 'одинаковых листов');

/** Одна страница: хлысты артикула, лист стекла или заметка «карты нет». */
const CutPage = {
  name: 'CutPage',
  components: { CutBar, ClothRow, GlassSheet },
  props: {
    page: { type: Object, required: true }, w: { type: Number, required: true }, h: { type: Number, required: true },
    full: Boolean, zoom: { type: Number, default: 1 }, ticks: { type: Object, required: true },
    color: { type: Function, required: true }, markText: { type: Function, required: true },
  },
  emits: ['tick', 'open'],
  template: `
    <div class="sx-cut__page" :class="'is-' + page.kind">
      <div v-if="page.kind === 'bars'" class="sx-cut__rows" :class="{ 'is-wide': L.wide }" :style="L.vars">
        <p v-if="!page.rows.length" class="sx-cut__empty">Хлыстов нет — все отрезки длиннее хлыста (список — под значком предупреждения вверху).</p>
        <div v-for="x in L.rows" :key="x.r.key" class="sx-cut__row" :class="{ 'is-done': cut(x.r) >= x.r.count, 'has-marks': !!x.r.marks, 'is-pair': x.r.pair, 'is-cnt': x.r.cnt, 'is-pack': x.r.pack && x.r.count > 1 }"
          :data-cnt="x.r.cnt ? x.r.key : null" :style="{ height: x.h + 'px' }">
          <template v-if="L.wide">
            <span class="sx-cut__no"><template v-if="x.r.to"><b><i>с</i> {{ x.r.from }}</b><b><i>по</i> {{ x.r.to }}</b></template><b v-else><i>{{ x.r.pack ? 'пачка' : '№' }}</i> {{ x.r.n }}</b><small v-if="kind(x.r)">{{ kind(x.r) }}</small></span>
            <cut-bar class="sx-cut__bar" big :height="L.bar" :scale="L.scale" :mark-text="markText" :bar="x.r" :whip="page.whip" :kerf="page.kerf" :trim="page.trim" :trim-end="page.trimEnd" :color="color" :hide-angle="!!page.art?.igu"/>
            <small v-if="x.r.marks" class="sx-cut__marks"><b v-if="x.r.cnt && cut(x.r)" class="sx-cut__prog">{{ prog(x.r) }} · </b>{{ x.r.marks }}</small>
          </template>
          <template v-else>
            <span class="sx-cut__top"><b>{{ x.r.to ? 'с ' + x.r.from + ' по ' + x.r.to : (x.r.pack ? 'Пачка ' : '№ ') + x.r.n }}</b><small v-if="kind(x.r) && (x.r.pair || x.r.pack || !x.r.marks)">{{ kind(x.r) }}</small><em v-if="x.r.cnt && cut(x.r)" class="sx-cut__prog">{{ prog(x.r, true) }}</em><span v-if="x.r.marks">{{ x.r.marks }}</span></span>
            <cut-bar class="sx-cut__bar" big :height="L.bar" :scale="L.scale" :mark-text="markText" :bar="x.r" :whip="page.whip" :kerf="page.kerf" :trim="page.trim" :trim-end="page.trimEnd" :color="color" :hide-angle="!!page.art?.igu"/>
          </template>
          <!-- Много одинаковых хлыстов — круг: сколько нарезано (заполняется по кругу); касание — окно счёта -->
          <button v-if="x.r.cnt" type="button" class="sx-cut__tick sx-cut__ring" data-tick :class="{ 'is-on': cut(x.r) > 0 }" :style="{ '--p': cut(x.r) / x.r.count }"
            :aria-label="'Хлысты с ' + x.r.from + ' по ' + x.r.to + ': нарезано ' + cut(x.r) + ' из ' + x.r.count + ' — открыть счёт'" @click.stop="$emit('open', x.r.key)">
            <svg v-if="cut(x.r) >= x.r.count" viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg>
            <span v-else><b>{{ cut(x.r) }}</b><small>из {{ x.r.count }}</small></span></button>
          <button v-else type="button" class="sx-cut__tick" data-tick :aria-pressed="cut(x.r) >= x.r.count"
            :aria-label="(x.r.to ? 'Хлысты с ' + x.r.from + ' по ' + x.r.to : x.r.pack ? 'Пачка ' + x.r.n + ', ' + x.r.count + ' хл.' : 'Хлыст ' + x.r.n) + (cut(x.r) >= x.r.count ? (x.r.to ? ' нарезаны' : x.r.pack ? ' нарезана' : ' нарезан') + ' — снять отметку' : ' — отметить: нарезано')" @click.stop="$emit('tick', x.r.key)">
            <svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg></button>
        </div>
      </div>
      <div v-else-if="page.kind === 'sum'" class="sx-cut__sum" :class="{ 'is-narrow': w < 560 }" :style="S">
        <div class="sx-cut__sumhead"><b>Что резать по заданию<small v-if="page.part"> · {{ page.part }}</small></b><span>всего <b>{{ page.total }}</b> {{ page.unit || 'хл.' }}</span></div>
        <template v-for="g in page.groups" :key="g.key">
          <div v-if="g.title" class="sx-cut__sumsec"><b>{{ g.title }}</b><span><b>{{ g.total }}</b> {{ g.unit || 'хл.' }}</span></div>
          <div v-for="x in g.list" :key="x.key" class="sx-cut__sumrow" :class="{ 'is-done': fin(x) }">
            <!-- Полотно сеток: сколько метров рулона, сколько рядов нарезано -->
            <template v-if="x.cloth">
              <span class="sx-cut__sumname"><b>{{ x.m.name }}</b></span>
              <span class="sx-cut__sumwhip">рулон {{ x.m.roll_w }} · {{ plural(x.total, 'ряд', 'ряда', 'рядов') }}</span>
              <span class="sx-cut__sumn"><b>{{ num(x.m.len_m, 1) }}</b> м</span>
              <span class="sx-cut__sumdone" :class="{ 'is-bad': !x.total }"><template v-if="!x.total">шире рулона</template><template v-else-if="fin(x)"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg>нарезано</template><template v-else-if="doneOf(x)">рядов {{ doneOf(x) }}</template></span>
            </template>
            <template v-else>
              <span class="sx-cut__sumname"><b>{{ x.a.sku }}<template v-if="x.a.color"> · {{ x.a.color }}</template></b> {{ x.a.name }}</span>
              <span class="sx-cut__sumwhip">хлыст {{ x.a.whip }}<template v-if="x.paired"> · парами</template></span>
              <span class="sx-cut__sumn"><b>{{ x.total }}</b> хл.</span>
              <span class="sx-cut__sumdone" :class="{ 'is-bad': !x.total }"><template v-if="!x.total">длиннее хлыста</template><template v-else-if="fin(x)"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg>нарезано</template><template v-else-if="doneOf(x)">нарезано {{ doneOf(x) }}</template></span>
            </template>
          </div>
        </template>
      </div>
      <!-- Полотно сеток: ряды рулона слева направо, у каждого — «нарезано» -->
      <div v-else-if="page.kind === 'cloth'" class="sx-cloth" :style="C.vars">
        <div v-for="x in C.rows" :key="x.r.key" class="sx-cloth__row" :class="{ 'is-done': cut(x.r) >= x.r.count }" :style="{ width: x.w + 'px' }">
          <span class="sx-cloth__no"><b>{{ x.r.count > 1 ? 'Ряды ' + x.r.n : 'Ряд ' + x.r.n }}</b><small>{{ Math.round(x.r.row.len) }} мм<template v-if="x.r.count > 1"> · {{ x.r.count }} одинаковых</template></small></span>
          <cloth-row class="sx-cloth__pic" :rows="x.r.rows" :roll-w="page.rollW" :k="C.k" :color="color" :mark-text="markText" big/>
          <button type="button" class="sx-cut__tick sx-cloth__tick" data-tick :aria-pressed="cut(x.r) >= x.r.count"
            :aria-label="(x.r.count > 1 ? 'Ряды ' + x.r.n : 'Ряд ' + x.r.n) + (cut(x.r) >= x.r.count ? ' нарезан — снять отметку' : ' — отметить: нарезано')" @click.stop="$emit('tick', x.r.key)">
            <svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg></button>
        </div>
      </div>
      <div v-else-if="page.kind === 'glass'" class="sx-cut__sheet" :class="{ 'is-done': ticks[page.tick] }">
        <glass-sheet :sheet="page.s.sheet" :color="color" :px="px" :zoom="zoom" :mark-text="markText" :subs="page.subs" :shown="page.shown"/>
        <span v-if="ticks[page.tick]" class="sx-cut__stamp"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg>Нарезано</span>
      </div>
      <div v-else class="sx-cut__note">
        <b>{{ page.g.label }}</b>
        <ul class="sx-warn"><li v-for="n in page.notes" :key="n">{{ n }}</li></ul>
      </div>
    </div>`,
  setup(props) {
    const L = computed(() => (props.page.kind === 'bars' ? barsLayout(props.page, props.w, props.h, props.full) : null));
    // Сводка: высота строки и шрифт — от того, сколько строк влезает в страницу (профилей обычно 5–12)
    const S = computed(() => {
      if (props.page.kind !== 'sum') return null;
      const rh = clamp(Math.floor((props.h - SUM_HEAD) / Math.max(1, sumLines(props.page))), SUM_ROW, props.full ? 64 : 56);
      return { '--rh': rh + 'px', '--fs': clamp(Math.round(rh * 0.36), 13, props.full ? 22 : 19) + 'px' };
    });
    const cut = (r) => cutOf(props.ticks, r);
    const doneOf = (x) => x.rows.reduce((t, r) => t + cut(r), 0);
    // Профиль, у которого все отрезки длиннее хлыста (хлыстов 0), — не «нарезано»: резать его нечем
    const fin = (x) => x.total > 0 && doneOf(x) >= x.total;
    // Под строкой из многих одинаковых хлыстов — сколько нарезано и сколько осталось (narrow — короче, для телефона)
    const prog = (r, narrow) => {
      const c = cut(r);
      if (c >= r.count) return 'все нарезаны';
      return narrow ? `${c} из ${r.count}, ост. ${r.count - c}` : `нарезано ${c} из ${r.count}, осталось ${r.count - c}`;
    };
    // Подпись под номером: пара — «2 хлыста» (красной плашкой: два хлыста сложить вместе) или сколько хлыстов;
    // одиночный хлыст среди пар — «1 хлыст», чтобы не сложить два
    // пачка спейсера — «×12 хл.»: столько одинаковых хлыстов пила режет разом (одна галочка на пачку)
    const kind = (r) => (r.pack ? (r.count > 1 ? '×' + r.count + ' хл.' : '1 хлыст') : r.pair ? '2 хлыста' : r.count > 1 ? r.count + ' хл.' : props.page.art?.paired ? '1 хлыст' : '');
    // Один объект на размер: новый на каждую перерисовку заставил бы лист пересчитывать все подписи
    const px = computed(() => ({ w: props.w, h: props.h }));
    // Полотно: масштаб — ширина рулона во всю высоту (в панели — не выше CL.cap), все ряды страницы — по ширине
    const C = computed(() => {
      const p = props.page;
      if (p.kind !== 'cloth') return null;
      const lens = p.rows.map((r) => +r.row.len || 1);
      const availW = props.w - CL.pad * 2 - CL.gap * Math.max(0, p.rows.length - 1);
      const k = Math.max(0.01, Math.min(clothH(props.h) / p.rollW, props.full ? Infinity : CL.cap / p.rollW, availW / lens.reduce((a, b) => a + b, 0)));
      return { k, rows: p.rows.map((r, i) => ({ r, w: Math.max(CL.minW, Math.round(lens[i] * k)) })),
        vars: { '--pad': CL.pad + 'px', '--gap': CL.gap + 'px', '--head': CL.head + 'px', '--tick': CL.tick + 'px', '--inn': CL.inn + 'px' } };
    });
    return { L, S, C, cut, doneOf, fin, prog, kind, px, num, plural, CHECK };
  },
};

export default {
  name: 'CutViewer',
  components: { CutPage, SxIcon: Icon, SxSheet: Sheet },
  props: { d: { type: Object, required: true }, color: { type: Function, required: true } },
  template: `
    <div ref="root" class="sx-cut" :class="{ 'is-glass': isGlass }">
      <!-- Шапка страницы: что за карта, сколько страниц, листать, на весь экран -->
      <div class="sx-cut__head">
        <div class="sx-cut__title"><b>{{ head.t1 }}</b><span>{{ head.t2 }}</span></div>
        <button v-if="notes.length" type="button" class="sx-cut__btn sx-cut__btn--warn" :aria-expanded="warnOpen" @click="warnOpen = !warnOpen"
          :title="'Важно: ' + notes.length" :aria-label="'Важно: ' + notes.length"><sx-icon name="alert"/><span>{{ notes.length }}</span></button>
        <button v-if="cur && cur.kind === 'glass'" type="button" class="sx-cut__btn sx-cut__btn--done" :class="{ 'is-on': ticks[cur.tick] }" :aria-pressed="!!ticks[cur.tick]" @click="tick(cur.tick)">
          <span class="sx-cut__box"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg></span><span class="sx-cut__btn-t">Нарезано</span></button>
        <span class="sx-cut__count"><b>{{ pages.length ? idx + 1 : 0 }}</b>/{{ pages.length }}</span>
        <button type="button" class="sx-cut__btn" :disabled="idx <= 0" @click="go(-1)" aria-label="Предыдущая страница" title="Предыдущая"><sx-icon name="chev-l"/></button>
        <button type="button" class="sx-cut__btn" :disabled="idx >= pages.length - 1" @click="go(1)" aria-label="Следующая страница" title="Следующая"><sx-icon name="chev-r"/></button>
        <button type="button" class="sx-cut__btn sx-cut__btn--full" :disabled="!cur" @click="open" aria-label="На весь экран" title="На весь экран">
          <svg class="sx-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span class="sx-cut__btn-t">На весь экран</span></button>
      </div>
      <ul v-if="warnOpen && notes.length" class="sx-cut__notes" @click="warnOpen = false"><li v-for="n in notes" :key="n">{{ n }}</li></ul>

      <!-- Страница во всю панель: листается пальцем вбок, касание — на весь экран -->
      <div ref="stage" class="sx-cut__stage" @pointerdown="iDown" @pointermove="iMove" @pointerup="iUp" @pointercancel="iUp" @click="iClick">
        <p v-if="busy" class="sx-cut__empty"><span class="sx-loader"><i></i><i></i><i></i></span>Считаю раскрой листов…</p>
        <p v-else-if="!pages.length" class="sx-cut__empty">{{ isGlass ? 'Стёкол для резки нет.' : isIgu ? 'Резать спейсер нечего: в задании нет стеклопакетов своей сборки — или только фигурные, их рамки гнут по месту (список — «Рамки и материалы»).' : 'Раскраивать нечего.' }}</p>
        <template v-else-if="!full && box.w">
          <div v-for="s in slots" :key="s.page.key" class="sx-cut__slot" :data-off="s.off" :style="{ '--off': s.off }" :aria-hidden="s.off ? 'true' : null" :inert="s.off ? '' : null">
            <cut-page :page="s.page" :w="box.w" :h="box.h" :ticks="ticks" :color="color" :mark-text="markText" @tick="tick" @open="openCnt"/>
          </div>
        </template>
      </div>

      <!-- На весь экран: тёмный просмотр поверх всего (в общем слое — смена экранов его не сдвигает) -->
      <Teleport to="#sx-layer" defer>
        <div v-if="full" ref="fdlg" class="sx-cutfull" @pointerdown.capture="clearTap" role="dialog" aria-modal="true" tabindex="-1" :aria-label="'Карта раскроя на весь экран: ' + head.t1">
          <div ref="fstage" class="sx-cutfull__stage" @pointerdown="fDown" @pointermove="fMove" @pointerup="fUp" @pointercancel="fUp" @wheel="fWheel">
            <template v-if="fbox.w">
              <div v-for="s in slots" :key="s.page.key" class="sx-cutfull__slot" :data-off="s.off" :style="{ '--off': s.off }" :aria-hidden="s.off ? 'true' : null" :inert="s.off ? '' : null">
                <div class="sx-cutfull__content" :style="fitStyle(s.page)">
                  <cut-page :page="s.page" :w="fitOf(s.page).cw" :h="fitOf(s.page).ch" full :zoom="s.off ? 1 : zoomLv" :ticks="ticks" :color="color" :mark-text="markText" @tick="tick" @open="openCnt"/>
                </div>
              </div>
            </template>
          </div>
          <div class="sx-cutfull__bar">
            <button type="button" class="sx-cutfull__btn" @click="close" aria-label="Закрыть — обычный вид" title="Закрыть (двойной тап)"><sx-icon name="x"/></button>
            <div class="sx-cutfull__title" aria-live="polite"><b>{{ head.t1 }}</b><span>{{ head.t2 }}</span></div>
            <button v-if="notes.length" type="button" class="sx-cutfull__btn sx-cutfull__btn--warn" :aria-expanded="warnOpen" @click="warnOpen = !warnOpen"
              :aria-label="'Важно: ' + notes.length"><sx-icon name="alert"/><span>{{ notes.length }}</span></button>
            <button v-if="cur && cur.kind === 'glass'" type="button" class="sx-cutfull__btn sx-cutfull__btn--done" :class="{ 'is-on': ticks[cur.tick] }" :aria-pressed="!!ticks[cur.tick]" @click="tick(cur.tick)">
              <span class="sx-cut__box"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg></span><span>Нарезано</span></button>
            <button type="button" class="sx-cutfull__btn sx-cutfull__btn--one" :disabled="!zoomed" @click="resetZoom(true)" aria-label="Исходный размер" title="Исходный размер (0)">1:1</button>
            <span class="sx-cutfull__count"><b>{{ idx + 1 }}</b>/{{ pages.length }}</span>
          </div>
          <ul v-if="warnOpen && notes.length" class="sx-cut__notes sx-cut__notes--full" @click="warnOpen = false"><li v-for="n in notes" :key="n">{{ n }}</li></ul>
          <button type="button" class="sx-cutfull__edge sx-cutfull__edge--l" :disabled="idx <= 0" @click="fGo(-1)" aria-label="Предыдущая страница"><sx-icon name="chev-l"/></button>
          <button type="button" class="sx-cutfull__edge sx-cutfull__edge--r" :disabled="idx >= pages.length - 1" @click="fGo(1)" aria-label="Следующая страница"><sx-icon name="chev-r"/></button>
          <div class="sx-cutfull__dots" aria-hidden="true">
            <template v-if="pages.length <= 24"><i v-for="(p, k) in pages" :key="p.key" :class="{ 'is-on': k === idx, 'is-done': pageDone(p) }"></i></template>
            <span v-else class="sx-cutfull__progress"><i :style="{ transform: 'scaleX(' + (idx + 1) / pages.length + ')' }"></i></span>
          </div>
        </div>
      </Teleport>

      <!-- Счёт одинаковых хлыстов: клетка — рез (хлыст или пара), закрашено — нарезано. Поверх и обычного вида, и полного экрана -->
      <sx-sheet :open="!!cr" kind="sx-modal--cnt" :label="cr ? cntTitle : ''" @close="cntBackdrop">
        <div v-if="cr" class="sx-cnt" @click.capture="cntGuard">
          <div class="sx-modal__head"><h2>{{ cntTitle }}</h2><button type="button" class="sx-iconbtn" @click="closeCnt" aria-label="Закрыть"><sx-icon name="x"/></button></div>
          <p class="sx-cnt__sub"><b>{{ cr.x.a.sku }}<template v-if="cr.x.a.color"> · {{ cr.x.a.color }}</template></b> {{ cr.x.a.name }} · {{ cr.r.count }} хл. одинаково<template v-if="cr.r.pair"> · <em>парами: 2 хлыста за рез</em></template></p>
          <div class="sx-cnt__now" :class="{ 'is-done': cDone >= cr.r.count }" aria-live="polite">
            <b>{{ cDone }}</b><span>из {{ cr.r.count }} нарезано</span>
            <em>{{ cDone >= cr.r.count ? 'все нарезаны' : 'осталось ' + (cr.r.count - cDone) }}</em>
            <i><i :style="{ transform: 'scaleX(' + cDone / cr.r.count + ')' }"></i></i>
          </div>
          <div ref="cgrid" class="sx-cnt__grid" role="group" :aria-label="cr.r.pair ? 'Пары: клетка — 2 хлыста' : 'Хлысты: клетка — 1 хлыст'">
            <button v-for="i in cr.r.count / cr.r.step" :key="i" type="button" class="sx-cnt__cell"
              :class="{ 'is-on': i * cr.r.step <= cDone, 'is-last': i * cr.r.step === cDone, 'is-next': (i - 1) * cr.r.step === cDone }"
              :aria-pressed="i * cr.r.step <= cDone" :aria-label="'Нарезано ' + i * cr.r.step" @click="cntCell(i)">{{ i * cr.r.step }}</button>
          </div>
          <div class="sx-cnt__ctl">
            <button type="button" class="sx-btn sx-btn--soft sx-btn--lg" :disabled="!cDone" @click="cntAdd(-1)" :aria-label="'Минус ' + cr.r.step">−{{ cr.r.step }}</button>
            <button type="button" class="sx-btn sx-btn--go sx-btn--lg" :disabled="cDone >= cr.r.count" @click="cntAdd(1)">+{{ cr.r.step }} · {{ cr.r.pair ? 'пара нарезана' : 'нарезан' }}</button>
          </div>
          <div class="sx-row sx-cnt__foot">
            <button type="button" class="sx-btn sx-cnt__reset" :class="resetAsk ? 'sx-btn--bad' : 'sx-btn--ghost'" :disabled="!cDone" @click="cntReset"
              :aria-label="resetAsk ? 'Точно сбросить счёт? Нажмите ещё раз' : 'Сбросить счёт'">
              <span :class="{ 'is-off': resetAsk }" aria-hidden="true">Сбросить</span><span :class="{ 'is-off': !resetAsk }" aria-hidden="true">Точно сбросить?</span></button>
            <button type="button" class="sx-btn sx-btn--soft" :disabled="cDone >= cr.r.count" @click="cntSet(cr.r.count)"><sx-icon name="checks"/>Все нарезаны</button>
            <button type="button" class="sx-btn sx-btn--go" @click="closeCnt">Готово</button>
          </div>
        </div>
      </sx-sheet>
    </div>`,
  setup(props) {
    const route = useRoute();
    const router = useRouter();
    const view = computed(() => props.d.station.view);
    const isGlass = computed(() => view.value === 'glass');
    // Участок «Стеклопакеты»: хлысты спейсера пачками (раскрой сервера — d.igu_cut)
    const isIgu = computed(() => view.value === 'igu');
    const { ticks, toggle, put } = useTicks(`shop.ticks.${props.d.job.id}.${props.d.station.code}`);
    const tick = (k) => { toggle(k); buzz(ticks.value[k] ? 14 : 8); };
    // Сколько хлыстов строки нарезано: все — та же отметка, что галочка (true), иначе число
    const setCut = (r, n) => {
      const was = cutOf(ticks.value, r);
      n = clamp(n, 0, r.count);
      if (n === was) return;
      put(r.key, n >= r.count ? true : n);
      buzz(n >= r.count ? [18, 60, 18] : n > was ? 12 : 8);
    };

    // ---------- Метки изделий: «2026-0004/3#2» → «Окно 3 №2» ----------
    const prodBy = computed(() => new Map((props.d.products || []).map((p) => [p.mark, p])));
    const oneOrder = computed(() => (props.d.orders || []).length <= 1);
    function baseName(b) {
      const p = prodBy.value.get(b);
      const cut = b.lastIndexOf('/');
      const order = cut >= 0 ? b.slice(0, cut) : '';
      const pos = cut >= 0 ? b.slice(cut + 1) : b;
      const word = (String(p?.name || '').trim().match(/^[A-Za-zА-Яа-яЁё]{2,}/) || [])[0] || 'поз.';
      return `${word} ${oneOrder.value || !order ? '' : order.split('-').pop() + '/'}${pos}`;
    }
    // Отрезок пары «X#1 + X#2» (два хлыста вместе) — «Окно 3 №1+2»; разные изделия — через «+»
    function markText(m) {
      const by = new Map();
      for (const x of String(m || '').split(' + ')) {
        if (!x) continue;
        const [b, i] = x.split('#');
        if (!by.has(b)) by.set(b, []);
        if (i) by.get(b).push(i);
      }
      return [...by].map(([b, is]) => baseName(b) + (is.length ? ' №' + is.join('+') : '')).join(' + ');
    }
    /** Окно отрезка без номера экземпляра: «2026-0003/4#7» → «2026-0003/4», пара «A#1 + B#2» → «A + B» (одно окно — «A»). */
    const winOf = (m) => [...new Set(String(m || '').split(' + ').map((x) => x.split('#')[0].trim()).filter(Boolean))].join(' + ');
    /** Список изделий: «Окно 3 № 1–3, 7; Окно 5». */
    function listMarks(marks) {
      const by = new Map();
      for (const m of marks) for (const x of String(m || '').split(' + ')) {
        if (!x) continue;
        const [b, i] = x.split('#');
        if (!by.has(b)) by.set(b, new Set());
        if (i && Number.isFinite(+i)) by.get(b).add(+i);
      }
      return [...by].map(([b, set]) => baseName(b) + (set.size ? ' № ' + ranges([...set].sort((x, y) => x - y)) : '')).join('; ');
    }

    // ---------- Хлысты: строки как раньше (те же номера — те же отметки «нарезано»), по страницам ----------
    const trim = computed(() => (isIgu.value ? +(props.d.igu_cut?.settings?.trim || 0) : +(props.d.cutting?.options?.trim || 0)));
    const trimEnd = computed(() => (isIgu.value ? 0 : props.d.cutting?.options?.trim_end != null ? +props.d.cutting.options.trim_end : null));
    // ---------- Спейсер стеклопакетов: группа (ширина, вид, бутил) — как профиль, пачка одинаковых хлыстов — одна строка «×K» ----------
    // Пачку не делим по окнам: пила режет её разом; у отрезка — окно, если оно одно на всю пачку, иначе серый и список окон
    const IGU_KIND = { alu: 'алюминиевая', warm: 'тёплая рамка' };
    const iguWin = (m) => String(m || '').split(' ')[0].split('#')[0];
    const iguArts = computed(() => {
      const ic = props.d.igu_cut;
      if (!ic) return [];
      const st = ic.settings || {};
      return (ic.groups || []).filter((g) => (g.bundles || []).length).map((g) => {
        const w = String(Math.round(+g.w * 10) / 10).replace('.', ',');
        const a = { sku: w + ' мм', name: `${IGU_KIND[g.kind] || g.kind} · ${g.butyl ? 'с бутилом' : 'без бутила'}${g.spacer?.sku ? ' · ' + g.spacer.sku : ''}`,
          whip: +g.bar || 6000, kerf: +st.kerf || 0, use_pct: Math.max(0, 100 - (+g.waste_pct || 0)), oversize: [], role: 'spacer' };
        const key = 'igu|' + g.key + '|' + g.bar;
        const rows = g.bundles.map((b) => {
          const pieces = b.pieces.map((p) => {
            const cnt = new Map();
            for (const m of p.marks || []) { const x = iguWin(m); cnt.set(x, (cnt.get(x) || 0) + 1); }
            const base = { len: +p.len, angle: 90, label: p.label };
            if (cnt.size === 1) { const x = [...cnt.keys()][0]; return { ...base, mark: x, markShown: x }; }
            return { ...base, mark: '', markShown: '', markList: [...cnt].map(([x, n]) => (n > 1 ? x + ' ×' + n : x)).join(', ') };
          });
          // Под хлыстом: отрезки словами и для каких изделий («Окно 3 № 1–2; Окно 5»)
          const marks = [b.text, listMarks(b.pieces.flatMap((p) => (p.marks || []).map((m) => String(m).split(' ')[0])))].filter(Boolean).join(' · ');
          return { pieces, free: +b.free || 0, remnant: false, n: b.n, from: '', to: '', count: +b.count || 1, pair: false, pack: true, cnt: false, step: 1, marks,
            key: key + '|' + b.n + '|' + b.count + '|' + b.text };
        });
        const notes = [g.note, g.shaped_frames ? `Фигурные рамки: ${g.shaped_frames} шт, ${num(g.shaped_m, 1)} м — гнуть по месту, на них ${plural(g.shaped_bars, 'хлыст', 'хлыста', 'хлыстов')} отдельно` : ''].filter(Boolean);
        return { a, key, rows, total: rows.reduce((t, r) => t + r.count, 0), paired: false, sec: '', sep: false, igu: g, notes };
      });
    });
    const arts = computed(() => (isIgu.value ? iguArts.value : profArts.value));
    const profArts = computed(() => (props.d.cutting?.articles || []).map((a0) => {
      // Москитный профиль — карта на свой цвет (он в шапке): «Москитная рамка С1 верт. · Коричневая» → «Москитная рамка С1 верт.»
      const tail = a0.color ? ' · ' + a0.color : '';
      const a = tail ? { ...a0, bars: a0.bars.map((b) => ({ ...b, pieces: b.pieces.map((p) => (String(p.label).endsWith(tail) ? { ...p, label: p.label.slice(0, -tail.length) } : p)) })) } : a0;
      // Ключ профиля для отметок: артикул, у москитного профиля — «артикул|цвет» (белый и коричневый МП-25 — разные карты)
      const gk = a.gkey || a.sku;
      // Подряд идущие хлысты с одинаковым раскроем — одной строкой: сколько хлыстов и для каких изделий
      const groups = [];
      // Пара (два хлыста вместе) и одиночный хлыст с той же картой — разные строки: режутся по-разному.
      // Хлысты для разных окон — тоже разные строки («с 3 по 66» — зал, «с 69 по 140» — другое окно): у отрезка
      // честный цвет и подпись окна, по ним детали раскладывают по окнам
      const sig = (b) => b.pieces.map((p) => `${p.len}/${p.angle}/${p.label}/${winOf(p.mark)}`).join(',') + `|${b.free}|${b.remnant ? 1 : 0}|${b.count || 1}`;
      // Номер строки: «№ 7» или «с 3 по 140» (диапазон «3–140» читался как список «3, 140», а «×138» — как «Х на 138»)
      const span = (n) => { const [from, to] = String(n).split('–'); return to ? { from, to } : { from: '', to: '' }; };
      // Ключ строки, как был до v69 (без деления по окнам и пар от одиночных): её отметку «нарезано» перенести на части
      const sig68 = (b) => b.pieces.map((p) => `${p.len}/${p.angle}/${p.label}`).join(',') + `|${b.free}|${b.remnant ? 1 : 0}`;
      const old = new Map();
      for (let i = 0; i < a.bars.length;) {
        let j = i + 1;
        while (j < a.bars.length && sig68(a.bars[j]) === sig68(a.bars[i])) j++;
        const k = gk + '|' + (j - i === 1 ? a.bars[i].n : `${String(a.bars[i].n).split('–')[0]}–${String(a.bars[j - 1].n).split('–').pop()}`);
        for (let t = i; t < j; t++) old.set(a.bars[t], k);
        i = j;
      }
      for (const b of a.bars) {
        const last = groups[groups.length - 1];
        if (last && last.sig === sig(b)) { last.list.push(b); continue; }
        groups.push({ sig: sig(b), list: [b] });
      }
      const rows = groups.map(({ list }) => {
        const pair = (list[0].count || 1) > 1; // два хлыста режутся вместе — у пары и у строки из пар
        const legacy = old.get(list[0]);
        if (list.length === 1) return { ...list[0], ...span(list[0].n), count: list[0].count || 1, pair, cnt: false, step: 1, marks: '', key: gk + '|' + list[0].n, legacy };
        const first = String(list[0].n).split('–')[0];
        const last = String(list[list.length - 1].n).split('–').pop();
        const n = `${first}–${last}`;
        const count = list.reduce((t, b) => t + (b.count || 1), 0);
        const pairs = pair ? ` (${plural(list.length, 'пара', 'пары', 'пар')})` : '';
        const marks = `${count} хл. одинаково${pairs} · ${listMarks(list.flatMap((b) => b.pieces.map((p) => p.mark)))}`;
        // Подпись и цвет отрезка — для всех хлыстов строки: окно (без номера экземпляра; у пары разных окон — «A + B»,
        // отрезок двухцветный). Строки делятся по окнам, так что у всех хлыстов строки оно одно; иначе — без окна, серый
        const pieces = list[0].pieces.map((p, i) => {
          const ws = new Set(list.map((b) => winOf(b.pieces[i]?.mark)));
          return { ...p, markShown: ws.size === 1 ? [...ws][0] : '' };
        });
        // Счётчик: шаг — один хлыст, у пар — два (одно нажатие — один рез)
        return { ...list[0], pieces, n, from: first, to: last, count, pair, cnt: true, step: pair ? 2 : 1, marks, key: gk + '|' + n, legacy };
      });
      // sec — раздел у пилы профиля (штапик, москитный профиль), пока у него нет своего участка: режется потом и отдельно —
      // последним разделом, свой итог (SECS); sep — профиль из такого раздела
      const sec = secOf(view.value, a.role);
      return { a, key: gk, rows, total: a.bars.reduce((t, b) => t + (b.count || 1), 0), paired: a.bars.some((b) => (b.count || 1) > 1), sec, sep: !!sec };
    }).sort((x, y) => SEC_N[x.sec] - SEC_N[y.sec]));
    // Полотно сеток (участок «Москитные сетки»): ряды рулона по видам полотна; одинаковые ряды подряд — одной строкой
    const cloths = computed(() => (props.d.mesh_cloth || []).map((m) => {
      const ck = 'cloth|' + (m.mesh_id || m.name);
      const rows = groupRows(m.rows).map((g) => ({ ...g, key: ck + '|' + g.n }));
      return { cloth: true, m, key: ck, rows, total: (m.rows || []).length, notes: m.oversize || [] };
    }).filter((x) => x.rows.length || x.notes.length));
    const clothSum = computed(() => {
      const list = cloths.value;
      return { m: num(list.reduce((t, x) => t + (+x.m.len_m || 0), 0), 1), n: list.reduce((t, x) => t + x.total, 0),
        done: list.reduce((t, x) => t + x.rows.reduce((s, r) => s + cutOf(ticks.value, r), 0), 0) };
    });
    const barsDone = (x) => x.rows.reduce((t, r) => t + cutOf(ticks.value, r), 0);
    // v68 → v69: прежняя строка одинаковых хлыстов разделилась (по окнам, пары отдельно) — её «нарезано» переходит на все
    // части, прежний ключ удаляется (иначе задание, начатое до обновления, после перезагрузки показало бы «нарезано 0»)
    watch(arts, (list) => {
      const keys = new Set(list.flatMap((x) => x.rows.map((r) => r.key)));
      const moved = new Set();
      for (const x of list) for (const r of x.rows) {
        if (!r.legacy || keys.has(r.legacy) || ticks.value[r.legacy] !== true) continue;
        if (ticks.value[r.key] === undefined) put(r.key, true);
        moved.add(r.legacy);
      }
      for (const k of moved) put(k, 0);
    }, { immediate: true });

    // ---------- Окно счёта строки из многих одинаковых хлыстов ----------
    const cntKey = ref(null);
    const cgrid = ref(null);
    const resetAsk = ref(false);
    let resetT = 0;
    let cntAt = 0; // когда открылось окно счёта
    let cntTap = null; // окно открыто касанием строки на полном экране: где было касание
    // Строка ищется по ключу заново: задание обновилось — в окне те же хлысты (а пропала строка — окно закрывается)
    const cr = computed(() => {
      const k = cntKey.value;
      if (!k) return null;
      for (const x of arts.value) { const r = x.rows.find((y) => y.key === k); if (r) return { x, r }; }
      return null;
    });
    const cDone = computed(() => (cr.value ? cutOf(ticks.value, cr.value.r) : 0));
    const cntTitle = computed(() => (cr.value ? `Хлысты с ${cr.value.r.from} по ${cr.value.r.to}` : ''));
    function openCnt(k, tap = null) {
      clearTimeout(resetT);
      cntAt = performance.now();
      cntTap = tap;
      resetAsk.value = false;
      cntKey.value = k;
      // Клетки прокручены к месту, где остановились
      nextTick(() => {
        const g = cgrid.value, c = g && (g.querySelector('.is-next') || g.querySelector('.is-last'));
        if (g && c) g.scrollTop = Math.max(0, c.offsetTop - g.offsetTop - g.clientHeight / 2 + c.offsetHeight / 2);
      });
    }
    function closeCnt() { cntKey.value = null; cntTap = null; clearTimeout(resetT); resetAsk.value = false; }
    // Первые 0,4 с окно не принимает касаний: второе касание медленного двойного тапа (в перчатках — до 0,6 с) или «дребезг»
    // попали бы в клетку или «+» и записали рез, которого не было. Касание там же, где открыли на полном экране, — это и был
    // двойной тап: закрыть окно и выйти из полного экрана
    const GUARD = 400;
    function cntGuard(e) {
      if (performance.now() - cntAt >= GUARD) return;
      e.stopPropagation();
      e.preventDefault();
      if (cntTap && Math.hypot(e.clientX - cntTap.x, e.clientY - cntTap.y) < 40) { closeCnt(); close(); }
    }
    // Касание мимо окна (по затемнению) сразу после открытия — тоже второе касание, а не «закрыть»
    function cntBackdrop() {
      if (performance.now() - cntAt >= GUARD) { closeCnt(); return; }
      if (cntTap) { closeCnt(); close(); }
    }
    const cntSet = (n) => { if (cr.value) setCut(cr.value.r, n); };
    const cntAdd = (d) => { if (cr.value) setCut(cr.value.r, cDone.value + d * cr.value.r.step); };
    // Клетка: незакрашенная — нарезано до неё; последняя закрашенная — снять её (ошибся на один рез)
    const cntCell = (i) => { const c = cr.value; if (c) setCut(c.r, i * c.r.step === cDone.value ? (i - 1) * c.r.step : i * c.r.step); };
    // «Сбросить» — вторым нажатием (за 3 с): случайно стереть счёт 60 резов обидно
    function cntReset() {
      clearTimeout(resetT);
      if (!resetAsk.value) { resetAsk.value = true; resetT = setTimeout(() => { resetAsk.value = false; }, 3000); return; }
      resetAsk.value = false;
      cntSet(0);
    }
    // Сколько хлыстов резать по заданию: основной раздел и разделы «режется отдельно» (штапик, москитный профиль) — каждый своим итогом
    const totals = computed(() => {
      const sum = (l) => l.reduce((t, x) => t + x.total, 0);
      const main = arts.value.filter((x) => !x.sep), sep = arts.value.filter((x) => x.sep);
      const secs = Object.keys(SECS).map((k) => ({ k, list: sep.filter((x) => x.sec === k) })).filter((s) => s.list.length).map((s) => ({ ...s, n: sum(s.list) }));
      return { main, sep, secs, nMain: sum(main), nSep: sum(sep) };
    });
    const secTotal = (k) => totals.value.secs.find((s) => s.k === k)?.n || 0;

    // Размер панели (обычный вид) — от него, сколько хлыстов на странице
    const stage = ref(null);
    const root = ref(null);
    const box = ref({ w: 0, h: 0 });
    const barPages = computed(() => {
      const H = box.value.h || 480, wide = (box.value.w || 1000) >= R.narrow;
      // Первые страницы — сводка «Что резать»: каждый профиль, сколько хлыстов, и всего по заданию.
      // Профилей больше, чем строк по 30 px влезает, — сводка на нескольких страницах (раздел штапика — с заголовком на каждой)
      const T = totals.value;
      const CS = clothSum.value;
      const secs = [
        { key: 'main', title: '', list: T.main, total: T.nMain },
        ...T.secs.map((s) => ({ key: 'sec-' + s.k, title: SECS[s.k].title, list: s.list, total: s.n })),
        // Полотно сеток — своим разделом: сколько метров рулона и рядов
        { key: 'cloth', title: 'Полотно сеток — из рулона', list: cloths.value, total: CS.m, unit: 'м' },
      ].filter((g) => g.list.length);
      const per = Math.max(3, Math.floor((H - SUM_HEAD) / SUM_ROW));
      const sums = [[]];
      const firsts = [0]; // номер первого профиля страницы сводки (по всей сводке) — по нему страница держится при пересчёте
      let used = 0, row = 0;
      for (const g of secs) {
        for (let i = 0; i < g.list.length;) {
          const head = g.title ? 1 : 0;
          if (used && used + head + 1 > per) { sums.push([]); firsts.push(row); used = 0; }
          const take = g.list.slice(i, i + Math.max(1, per - used - head));
          sums[sums.length - 1].push({ ...g, key: g.key + i, list: take });
          used += head + take.length;
          i += take.length;
          row += take.length;
        }
      }
      const sumNotes = [...arts.value.flatMap((x) => (x.a.oversize || []).map((o) => `${x.a.sku}${x.a.color ? ' · ' + x.a.color : ''}: длиннее хлыста ${o}`)),
        ...cloths.value.flatMap((x) => x.notes.map((o) => `Полотно «${x.m.name}»: ${o}`)), ...(isIgu.value ? props.d.igu_cut?.warnings || [] : [])];
      // Всего в шапке сводки: хлысты основного раздела (нет его — разделов «отдельно»), а если резать только полотно — метры
      const bars = T.main.length || T.sep.length;
      const out = bars || cloths.value.length ? sums.map((groups, k) => ({ kind: 'sum', key: k ? 'sum' + k : 'sum', first: firsts[k], notes: sumNotes,
        total: T.main.length ? T.nMain : bars ? T.nSep : CS.m, unit: bars ? '' : 'м', groups, part: sums.length > 1 ? `${k + 1} из ${sums.length}` : '' })) : [];
      for (const x of arts.value) {
        const a = x.a;
        const notes = [...(a.oversize || []).map((o) => `Длиннее хлыста: ${o}`), ...(x.notes || [])];
        const chunks = x.rows.length ? paginate(x.rows, H, wide) : [[]];
        chunks.forEach((rs) => {
          const minLen = Math.max(20, Math.min(...rs.flatMap((r) => r.pieces.map((p) => +p.len || 1e9)), 1e9));
          out.push({ kind: 'bars', key: x.key + '|' + (rs[0] ? rs[0].n : '-'), art: x, a, rows: rs, notes,
            whip: +a.whip || 6000, kerf: +a.kerf || 0, trim: a.trim != null ? +a.trim : trim.value, trimEnd: a.trim_end != null ? +a.trim_end : trimEnd.value, minLen });
        });
      }
      // Полотно: ряды по страницам (сколько влезает по ширине панели); не влезло в рулон ничего — заметка
      const W = box.value.w || 1000;
      for (const x of cloths.value) {
        const notes = x.notes; // «2026-0004/1 С1: 1500×1500 — шире рулона 1400»
        if (!x.rows.length) { out.push({ kind: 'note', key: x.key + '|-', g: { label: `Полотно · ${x.m.name}` }, notes }); continue; }
        for (const rs of clothPaginate(x.rows, W, H, +x.m.roll_w || 1400)) {
          out.push({ kind: 'cloth', key: x.key + '|' + rs[0].n, art: x, m: x.m, rows: rs, notes, rollW: +x.m.roll_w || 1400 });
        }
      }
      return out;
    });

    // ---------- Стекло: раскрой листов считается на планшете (форматы — шаблоны для этого стекла, иначе общие) ----------
    const glass = shallowRef([]);
    const busy = ref(false);
    let dead = false; // карту закрыли — счёт остальных групп бросить: иначе он грузит слабый планшет впустую
    let run = 0; // задание перезагрузили, пока шёл счёт, — прежний счёт бросить
    let cutter = null; // фоновый поток раскроя (планшет не замирает); нет потока — считается здесь же
    async function cutAll() {
      const gc = props.d.glass_cut;
      const my = ++run;
      if (!gc) { glass.value = []; busy.value = false; return; }
      if (GLASS.has(gc)) { glass.value = GLASS.get(gc); busy.value = false; return; }
      busy.value = true;
      // finally: сбой в подготовке данных не оставит «Считаю раскрой листов…» навсегда
      try {
        const fmts = (gc.formats || []).map((f) => ({ key: 't' + f.id, name: f.name, w: +f.w, h: +f.h, toks: String(f.glass || '').split(/[,;]+/).map(normCode).filter(Boolean) }));
        const out = [];
        for (const g of gc.groups || []) {
          await new Promise((r) => setTimeout(r, 0)); // экран не замирает
          if (dead || my !== run) return;
          const pieces = [];
          for (const p of g.pieces) for (const m of p.marks) pieces.push({ w: p.w, h: p.h, mark: m, label: p.label, shape: p.shape, temper: p.temper });
          const fit = fmts.filter((f) => f.toks.some((x) => x === g.code || (!g.triplex && /^\d+(\.\d+)?$/.test(x) && +x === +g.mm)));
          const use = fit.length ? fit : fmts.filter((f) => !f.toks.length);
          const notes = [];
          if (g.tempered || pieces.some((x) => x.temper)) notes.push('Закалка: на карте — красная рамка и «ЗАК». Стекло режется до закалки — после закалки не режется.');
          if (pieces.some((x) => x.shape)) notes.push('Фигурные: на карте прямоугольник по габариту — дальше по шаблону.');
          if (g.pattern) notes.push('Узорчатое: узор у всех стёкол в одну сторону — без поворота.');
          let res = null;
          try {
            if (use.length && pieces.length) {
              if (!cutter) cutter = glassCutter();
              res = await cutter.cut(pieces, use, { trim: gc.options.trim, gap: gc.options.gap, remnantMin: gc.options.remnant_min, rotate: !g.pattern, effort: 1 });
            }
          } catch (e) {
            if (dead || my !== run) return; // карту закрыли — поток остановлен
            notes.push('Не удалось посчитать раскрой: ' + e.message);
          }
          if (dead || my !== run) return;
          out.push({ ...g, pieces, fmts: use, notes, res, grouped: res ? groupSheets(res.sheets) : [] });
        }
        GLASS.set(gc, out);
        glass.value = out;
      } finally {
        if (my === run && !dead) busy.value = false;
      }
    }
    watch(() => props.d.glass_cut, () => { if (isGlass.value) cutAll(); });
    const glassPages = computed(() => {
      const out = [];
      for (const g of glass.value) {
        const notes = [...g.notes, ...(g.res ? g.res.oversize : []).map((o) => `Больше листа: ${o.w}×${o.h} (${markText(o.mark)})`)];
        if (!g.fmts.length) notes.unshift(`Нет формата листа для «${g.label}» — добавьте в «Раскрой стекла → справочник форматов».`);
        if (!g.grouped.length) { out.push({ kind: 'note', key: 'n|' + g.code, g, notes: notes.length ? notes : ['Карты нет.'] }); continue; }
        const total = g.res.sheets.length;
        for (const s of g.grouped) {
          out.push({ kind: 'glass', key: g.code + '|' + s.nums[0], tick: g.code + '|' + s.nums[0], g, s, total, notes,
            subs: s.marks.map((list) => listMarks(list.map((p) => p.mark))), shown: groupShown(s.marks), all: listMarks(s.marks.flat().map((p) => p.mark)) });
        }
      }
      return out;
    });

    const pages = computed(() => (isGlass.value ? glassPages.value : barPages.value));
    const idx = ref(0);
    const cur = computed(() => pages.value[idx.value] || null);
    // Соседние страницы — рядом, за краем: палец тянет текущую, и следующая въезжает следом
    const slots = computed(() => [-1, 0, 1].map((off) => ({ off, page: pages.value[idx.value + off] })).filter((s) => s.page));
    const pageDone = (p) => (p.kind === 'glass' ? !!ticks.value[p.tick] : p.kind === 'bars' || p.kind === 'cloth' ? p.rows.length > 0 && p.rows.every((r) => cutOf(ticks.value, r) >= r.count)
      : p.kind === 'sum' ? p.groups.every((g) => g.list.every((x) => x.total > 0 && barsDone(x) >= x.total)) : false);
    const notes = computed(() => (cur.value ? cur.value.notes || [] : []));
    const warnOpen = ref(false);
    watch(() => cur.value?.key, () => { warnOpen.value = false; });

    // Шапка: что на странице
    const head = computed(() => {
      const p = cur.value;
      if (busy.value) return { t1: 'Листы стекла', t2: 'Считаю раскрой…' };
      if (!p) return { t1: isGlass.value ? 'Листы стекла' : isIgu.value ? 'Раскрой спейсера' : 'Карты раскроя', t2: '' };
      const T = totals.value;
      if (p.kind === 'sum') {
        const CS = clothSum.value;
        const cloth = CS.n ? `полотно ${CS.m} м, ${plural(CS.n, 'ряд', 'ряда', 'рядов')}` : '';
        // Резать только полотно сеток (хлыстов нет) — итог по нему
        if (!arts.value.length) {
          return { t1: 'Что резать по заданию' + (p.part ? ` (${p.part})` : ''), t2: [cloth, `нарезано рядов ${CS.done} из ${CS.n}`].filter(Boolean).join(' · ') };
        }
        // В задании только штапик (а своего участка нет) — итог по нему
        const main = T.main.length ? T.main : T.sep, n = T.main.length ? T.nMain : T.nSep;
        const done = main.reduce((t, x) => t + barsDone(x), 0);
        return {
          t1: 'Что резать по заданию' + (p.part ? ` (${p.part})` : ''),
          t2: [`всего ${plural(n, 'хлыст', 'хлыста', 'хлыстов')}`, isIgu.value ? plural(main.length, 'вид спейсера', 'вида спейсера', 'видов спейсера') : plural(main.length, 'профиль', 'профиля', 'профилей'),
            ...(T.main.length ? T.secs.map((s) => `${SECS[s.k].short} отдельно — ${s.n} хл.`) : []), cloth, `нарезано ${done} из ${n}`].filter(Boolean).join(' · '),
        };
      }
      if (p.kind === 'cloth') {
        const m = p.m, x = p.art;
        const first = String(p.rows[0].n).split('–')[0], last = String(p.rows[p.rows.length - 1].n).split('–').pop();
        return {
          t1: `Полотно · ${m.name}`,
          t2: [first === last ? `здесь ряд ${first}` : `здесь ряды с ${first} по ${last}`, `нарезано ${barsDone(x)} из ${plural(x.total, 'ряда', 'рядов', 'рядов')}`,
            `рулон ${m.roll_w} мм`, `расход ${num(m.len_m, 2)} м`, m.add != null ? `припуск ${m.add} мм` : ''].filter(Boolean).join(' · '),
        };
      }
      if (p.kind === 'bars' && p.art?.igu) {
        // Спейсер: пачки на странице, сколько хлыстов нарезано, пила за раз
        const a = p.a, x = p.art, st = props.d.igu_cut?.settings || {};
        const first = p.rows.length ? p.rows[0].n : '', last = p.rows.length ? p.rows[p.rows.length - 1].n : '';
        return {
          t1: `Спейсер ${a.sku} · ${a.name}`,
          t2: [first ? (first === last ? `здесь пачка ${first}` : `здесь пачки с ${first} по ${last}`) : '', `нарезано ${barsDone(x)} из ${plural(x.total, 'хлыста', 'хлыстов', 'хлыстов')}`,
            `всего по заданию ${T.nMain} хл.`, `хлыст ${a.whip} мм`, st.bundle ? `пила за раз до ${st.bundle} хл.` : '', `отход ${num(x.igu.waste_pct, 1)}%`].filter(Boolean).join(' · '),
        };
      }
      if (p.kind === 'bars') {
        const a = p.a, x = p.art, tot = x.total;
        const first = p.rows.length ? String(p.rows[0].n).split('–')[0] : '';
        const last = p.rows.length ? String(p.rows[p.rows.length - 1].n).split('–').pop() : '';
        // Пары — по этой странице: одиночные хлысты (остались без пары) идут после пар, их не складывать
        const pr = p.rows.filter((r) => r.pair).length;
        const pairs = !x.paired ? '' : pr === p.rows.length ? 'парами — 2 хлыста вместе' : pr ? 'пары и по одному — см. строки' : 'здесь по одному хлысту';
        // Строка не помещается — обрезается с конца: сначала то, что нужно у пилы (номера на странице, сколько нарезано)
        return {
          t1: `${a.sku}${a.color ? ' · ' + a.color : ''} · ${a.name}`,
          t2: [first ? (first === last ? `здесь № ${first}` : `здесь с ${first} по ${last}`) : '', `нарезано ${barsDone(x)} из ${plural(tot, 'хлыста', 'хлыстов', 'хлыстов')}`,
            x.sec ? `${SECS[x.sec].bars} — всего ${secTotal(x.sec)} хл.` : `всего по заданию ${T.nMain} хл.`, pairs,
            `хлыст ${a.whip} мм`, `исп. ${num(a.use_pct, 1)}%`].filter(Boolean).join(' · '),
        };
      }
      if (p.kind === 'glass') {
        const s = p.s;
        return {
          t1: `${s.count > 1 ? `Листы ${ranges(s.nums)}` : `Лист ${s.nums[0]}`} из ${p.total} · ${p.g.label} · ${s.sheet.w}×${s.sheet.h}`,
          t2: [s.count > 1 ? sameSheets(s.count) : '', `полезно ${num(s.sheet.usedPct, 1)}%`, `${s.sheet.placed.length} шт на листе`, p.all ? `изделия ${p.all}` : ''].filter(Boolean).join(' · '),
        };
      }
      return { t1: p.g.label, t2: 'карты нет — см. ниже' };
    });

    // Страница на экране держится при пересчёте (поворот планшета, другая высота панели): по первой строке на ней
    let anchor = null;
    const anchorOf = (p) => (!p ? null : p.kind === 'sum' ? 'sum@' + p.first : p.rows && p.rows.length ? p.rows[0].key : p.key);
    // Сводка: последняя её страница, где первый профиль не дальше того, что был наверху (страниц сводки стало больше или меньше)
    const sumAt = (ps, n) => { let k = -1; ps.forEach((p, i) => { if (p.kind === 'sum' && p.first <= n) k = i; }); return k; };
    function setIdx(k) {
      idx.value = clamp(k, 0, Math.max(0, pages.value.length - 1));
      anchor = anchorOf(pages.value[idx.value]);
    }
    watch(pages, (ps) => {
      settleNow(inl);
      settleNow(fx);
      let k = !anchor ? -1 : anchor.startsWith('sum@') ? sumAt(ps, +anchor.slice(4))
        : ps.findIndex((p) => p.key === anchor || (p.rows || []).some((r) => r.key === anchor));
      const found = k >= 0;
      if (!found) k = Math.min(idx.value, Math.max(0, ps.length - 1));
      idx.value = k;
      // Не нашли — держаться за то, что теперь на экране (а не за пропавшую страницу)
      if (!anchor || !found) anchor = anchorOf(ps[k]);
      if (full.value) nextTick(() => { fitState(); paintZoom(); });
    });

    // ---------- Листание: общее для обычного вида и полного экрана ----------
    // ctx: el — где лежат страницы, w — ширина страницы; dx — сдвиг пальцем; anim — доводка идёт
    const inl = { el: () => stage.value, w: () => box.value.w, dx: 0, raf: 0, anim: null };
    const fx = { el: () => fstage.value, w: () => fbox.value.w, dx: 0, raf: 0, anim: null };
    const slotEls = (ctx) => { const el = ctx.el(); return el ? el.querySelectorAll(':scope > [data-off]') : []; };
    function paint(ctx) {
      const step = ctx.w() + GAP;
      for (const s of slotEls(ctx)) s.style.transform = ctx.dx ? `translate3d(${(+s.dataset.off) * step + ctx.dx}px, 0, 0)` : '';
    }
    function frame(ctx) {
      if (!ctx.raf) ctx.raf = requestAnimationFrame(() => { ctx.raf = 0; paint(ctx); });
    }
    // У края (первая или последняя страница) — тянется туго
    function rubber(dx) {
      if ((dx > 0 && idx.value <= 0) || (dx < 0 && idx.value >= pages.value.length - 1)) return dx * 0.3;
      return dx;
    }
    function slide(ctx, dir) {
      cancelAnimationFrame(ctx.raf);
      ctx.raf = 0;
      const step = ctx.w() + GAP;
      const target = -dir * step;
      const els = slotEls(ctx);
      if (calm.value || !els.length || Math.abs(target - ctx.dx) < 1) { ctx.anim = { dir, timer: 0 }; finish(ctx); return; }
      for (const s of els) {
        s.style.transition = 'transform .3s var(--sx-out)';
        s.style.transform = `translate3d(${(+s.dataset.off) * step + target}px, 0, 0)`;
      }
      ctx.anim = { dir, timer: setTimeout(() => finish(ctx), 320) };
    }
    function finish(ctx) {
      const a = ctx.anim;
      if (!a) return;
      ctx.anim = null;
      clearTimeout(a.timer);
      for (const s of slotEls(ctx)) s.style.transition = '';
      ctx.dx = 0;
      if (a.dir) {
        setIdx(idx.value + a.dir);
        if (ctx === fx) { fitState(); zoomed.value = false; zoomLv.value = 1; }
      }
      // Соседние страницы встали на свои места (переменная --off) — сдвиг пальцем убрать после перерисовки
      nextTick(() => { paint(ctx); if (ctx === fx) paintZoom(); });
    }
    function settleNow(ctx) { if (ctx.anim) finish(ctx); }
    // Палец отпустили: дальше трети… пятой части ширины или быстрый взмах — к соседней странице, иначе — назад
    function release(ctx, d) {
      const W = ctx.w();
      const h = d.hist;
      const a = h[0], b = h[h.length - 1];
      const v = a && b && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
      const dir = ctx.dx < -W * 0.2 || v < -0.45 ? 1 : ctx.dx > W * 0.2 || v > 0.45 ? -1 : 0;
      slide(ctx, dir && idx.value + dir >= 0 && idx.value + dir < pages.value.length ? dir : 0);
    }
    const track = (d, e) => { d.hist.push([e.timeStamp, e.clientX]); while (d.hist.length > 2 && e.timeStamp - d.hist[0][0] > 100) d.hist.shift(); };

    function go(dir) {
      if (idx.value + dir < 0 || idx.value + dir >= pages.value.length) return;
      settleNow(inl);
      inl.dx = 0;
      slide(inl, dir);
    }

    // ---------- Обычный вид: палец вбок — листать; касание — на весь экран ----------
    let drag = null;
    let quietUntil = 0; // после листания пальцем «щелчок» не открывает полный экран
    function iDown(e) {
      if (full.value || (e.pointerType === 'mouse' && e.button !== 0) || isCtl(e.target) || !pages.value.length) return;
      if (drag) {
        if (!e.isPrimary) return; // второй палец, пока листаем, — не наш
        // Прежнее касание потерялось (мышь отпустили за краем карты) — страницу на место, начать заново
        if (drag.mode === 'swipe') { inl.dx = 0; paint(inl); }
        drag = null;
      }
      settleNow(inl);
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, mode: '', hist: [[e.timeStamp, e.clientX]] };
    }
    function iMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      // Кнопку мыши уже отпустили (за краем карты) — это не листание, а просто движение мыши
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) { iUp(e); return; }
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.mode) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) <= Math.abs(dy)) { drag = null; return; } // вертикально — не наше
        drag.mode = 'swipe';
        try { stage.value.setPointerCapture(e.pointerId); } catch (er) { /* уже отпущен */ }
      }
      track(drag, e);
      inl.dx = rubber(dx);
      frame(inl);
    }
    function iUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const d0 = drag;
      drag = null;
      if (d0.mode !== 'swipe') return;
      quietUntil = performance.now() + 450;
      if (e.type === 'pointercancel') slide(inl, 0); else release(inl, d0);
    }
    function iClick(e) {
      if (performance.now() < quietUntil || isCtl(e.target) || busy.value || !cur.value) return;
      const k = e.target.closest?.('[data-cnt]')?.dataset.cnt;
      if (k) openCnt(k); else open();
    }

    // ---------- Полный экран ----------
    const full = ref(false);
    const fdlg = ref(null);
    const fstage = ref(null);
    const fbox = ref({ w: 0, h: 0 });
    const zoomed = ref(false); // увеличено (кнопка «1:1»)
    const zoomLv = ref(1); // увеличение, когда жест закончился (подписи мелких стёкол)
    // Область, куда вписана страница: между верхней панелью и точками, по бокам — место под стрелки (на широком экране)
    const vbox = computed(() => {
      const W = fbox.value.w, H = fbox.value.h;
      const side = W >= 700 ? 64 : 8;
      return { L: side, T: TOP, w: Math.max(100, W - side * 2), h: Math.max(100, H - TOP - BOTTOM) };
    });
    const fits = computed(() => {
      const V = vbox.value;
      const m = new Map();
      for (const s of slots.value) {
        const b = fullBox(s.page, V.w, V.h);
        m.set(s.page.key, { ...b, fx: V.L + (V.w - b.cw * b.f) / 2, fy: V.T + (V.h - b.ch * b.f) / 2 });
      }
      return m;
    });
    const fitOf = (p) => fits.value.get(p.key) || { cw: vbox.value.w, ch: vbox.value.h, f: 1, fx: vbox.value.L, fy: vbox.value.T };
    const fitStyle = (p) => {
      const b = fitOf(p);
      return { '--cw': b.cw + 'px', '--ch': b.ch + 'px', '--fx': b.fx + 'px', '--fy': b.fy + 'px', '--fs': b.f };
    };

    // Масштаб и сдвиг текущей страницы — не реактивно: жест двигает только transform одного слоя, экран не перерисовывается
    const st = { S: 1, x: 0, y: 0 };
    const curFit = () => (cur.value ? fitOf(cur.value) : null);
    function fitState() {
      const b = curFit();
      if (b) { st.S = b.f; st.x = b.fx; st.y = b.fy; }
    }
    const isZoomed = () => { const b = curFit(); return !!b && st.S > b.f * 1.01; };
    // Страница не уходит с экрана: больше области — края не отходят от краёв, меньше — по центру
    function clampSt() {
      const b = curFit(), V = vbox.value;
      if (!b) return;
      const sw = b.cw * st.S, sh = b.ch * st.S;
      st.x = sw <= V.w ? V.L + (V.w - sw) / 2 : clamp(st.x, V.L + V.w - sw, V.L);
      st.y = sh <= V.h ? V.T + (V.h - sh) / 2 : clamp(st.y, V.T + V.h - sh, V.T);
    }
    const curContent = () => fstage.value?.querySelector(':scope > [data-off="0"] .sx-cutfull__content') || null;
    function paintZoom() {
      const el = curContent(), b = curFit();
      if (!el || !b) return;
      const fit = Math.abs(st.S - b.f) < 1e-4 && Math.abs(st.x - b.fx) < 0.5 && Math.abs(st.y - b.fy) < 0.5;
      el.style.transform = fit ? '' : `translate3d(${st.x}px, ${st.y}px, 0) scale(${st.S})`;
    }
    let zraf = 0;
    const frameZoom = () => { if (!zraf) zraf = requestAnimationFrame(() => { zraf = 0; paintZoom(); }); };
    // На время жеста — свой слой (плавно); после — без него: браузер перерисует текст и линии чётко в новом масштабе
    function moving(on) {
      const el = curContent();
      if (el) el.style.willChange = on ? 'transform' : '';
    }
    function animated(fn) {
      const el = curContent();
      if (el && !calm.value) {
        el.style.transition = 'transform .25s var(--sx-out)';
        setTimeout(() => { el.style.transition = ''; }, 280);
      }
      fn();
      cancelAnimationFrame(zraf);
      zraf = 0;
      paintZoom();
    }
    let zt = 0;
    function zoomEnd() {
      moving(false);
      const b = curFit();
      if (!b) return;
      if (st.S < b.f * 1.03) animated(fitState);
      zoomed.value = isZoomed();
      clearTimeout(zt);
      zt = setTimeout(() => { zoomLv.value = Math.round((st.S / b.f) * 10) / 10; }, 160);
    }
    function resetZoom(anim) {
      if (anim) animated(fitState); else { fitState(); paintZoom(); }
      zoomed.value = false;
      clearTimeout(zt);
      zoomLv.value = 1;
    }
    function zoomAt(mx, my, S) {
      const b = curFit();
      if (!b) return;
      S = clamp(S, b.f, b.f * MAXZ);
      const cx = (mx - st.x) / st.S, cy = (my - st.y) / st.S;
      st.S = S;
      st.x = mx - cx * S;
      st.y = my - cy * S;
      clampSt();
      frameZoom();
    }

    // Пальцы: один — листать (не увеличено) или двигать (увеличено); два — щипок вокруг середины между пальцами
    const ptrs = new Map();
    let g = null;
    let lastTap = null;
    let tapT = 0; // касание строки со счётом на полном экране: окно — если за ним не последует второе касание (двойной тап — выход)
    function fDown(e) {
      clearTimeout(tapT);
      if ((e.pointerType === 'mouse' && e.button !== 0) || isCtl(e.target) || !cur.value) return;
      // Первый палец нового касания — прежние точно сняты (их «отпускание» могло потеряться): иначе щипок с пальцем-призраком
      if (e.isPrimary && ptrs.size) {
        ptrs.clear();
        if (g) { fx.dx = 0; cancelAnimationFrame(fx.raf); fx.raf = 0; paint(fx); moving(false); }
        g = null;
      }
      settleNow(fx);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { fstage.value.setPointerCapture(e.pointerId); } catch (er) { /* уже отпущен */ }
      if (ptrs.size === 1) {
        g = { kind: 'one', id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, sx: st.x, sy: st.y, mode: '', moved: false, multi: false, hist: [[e.timeStamp, e.clientX]] };
      } else if (ptrs.size === 2) {
        if (g && g.mode === 'swipe') { fx.dx = 0; cancelAnimationFrame(fx.raf); fx.raf = 0; paint(fx); }
        const [a, b] = [...ptrs.values()];
        g = { kind: 'pinch', d0: Math.max(10, dist(a, b)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, S0: st.S, sx: st.x, sy: st.y, multi: true };
        moving(true);
      }
    }
    function fMove(e) {
      const p = ptrs.get(e.pointerId);
      if (!p || !g) return;
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) { fUp(e); return; } // кнопку отпустили, а «отпускание» потерялось
      p.x = e.clientX;
      p.y = e.clientY;
      if (g.kind === 'pinch') {
        if (ptrs.size < 2) return;
        const [a, b] = [...ptrs.values()];
        const b0 = curFit();
        if (!b0) return;
        const S = clamp(g.S0 * dist(a, b) / g.d0, b0.f, b0.f * MAXZ);
        // Точка страницы, что была между пальцами в начале, остаётся между пальцами
        const cx = (g.mx - g.sx) / g.S0, cy = (g.my - g.sy) / g.S0;
        st.S = S;
        st.x = (a.x + b.x) / 2 - cx * S;
        st.y = (a.y + b.y) / 2 - cy * S;
        clampSt();
        frameZoom();
        return;
      }
      if (e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (!g.mode) {
        if (Math.hypot(dx, dy) < 8) return;
        g.moved = true;
        if (isZoomed()) { g.mode = 'pan'; moving(true); } else g.mode = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'none';
      }
      if (g.mode === 'pan') {
        st.x = g.sx + dx;
        st.y = g.sy + dy;
        clampSt();
        frameZoom();
      } else if (g.mode === 'swipe') {
        track(g, e);
        fx.dx = rubber(dx);
        frame(fx);
      }
    }
    function fUp(e) {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (!g) return;
      if (g.kind === 'pinch') {
        if (ptrs.size >= 2) {
          // Сняли третий палец — щипок дальше по двум оставшимся, от того, что сейчас на экране (без скачка)
          const [a, b] = [...ptrs.values()];
          g = { kind: 'pinch', d0: Math.max(10, dist(a, b)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, S0: st.S, sx: st.x, sy: st.y, multi: true };
        } else if (ptrs.size === 1) {
          // Остался один палец — двигать дальше им (листать после щипка не начинаем: случайно уйти со страницы обидно)
          const [[id, p]] = [...ptrs.entries()];
          g = { kind: 'one', id, x0: p.x, y0: p.y, t0: e.timeStamp, sx: st.x, sy: st.y, mode: isZoomed() ? 'pan' : 'none', moved: true, multi: true, hist: [] };
        } else if (!ptrs.size) { g = null; zoomEnd(); }
        return;
      }
      if (e.pointerId !== g.id) return;
      const was = g;
      g = null;
      if (was.mode === 'swipe') { if (e.type === 'pointercancel') slide(fx, 0); else release(fx, was); return; }
      if (was.mode === 'pan' || was.multi) { zoomEnd(); return; }
      if (!was.moved && e.type === 'pointerup' && e.timeStamp - was.t0 < 350) {
        // Двойной тап — обратно в обычный вид (увеличено или нет)
        if (lastTap && was.t0 - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap = null; swallowClick(); close(); return; }
        lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
        const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-cnt]')?.dataset.cnt;
        const i0 = idx.value, at = { x: e.clientX, y: e.clientY };
        if (k) tapT = setTimeout(() => { if (full.value && idx.value === i0 && !g) { lastTap = null; openCnt(k, at); } }, 320);
      }
    }
    // Колёсико мыши — увеличить у курсора
    let wt = 0;
    function fWheel(e) {
      if (!cur.value) return;
      e.preventDefault();
      const k = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.06 : e.deltaMode === 2 ? 0.5 : 0.002));
      if (!wt) moving(true);
      zoomAt(e.clientX, e.clientY, st.S * k);
      clearTimeout(wt);
      wt = setTimeout(() => { wt = 0; zoomEnd(); }, 180);
    }
    const clearTap = () => clearTimeout(tapT);
    function fGo(dir) {
      clearTap();
      if (idx.value + dir < 0 || idx.value + dir >= pages.value.length) return;
      settleNow(fx);
      if (isZoomed()) resetZoom(false);
      fx.dx = 0;
      slide(fx, dir);
    }
    function zoomKey(k) {
      const V = vbox.value;
      zoomAt(V.L + V.w / 2, V.T + V.h / 2, st.S * k);
      zoomEnd();
    }

    // Открыть: в историю — «?full=1», чтобы «назад» на Android закрывал просмотр, а не уводил с задания
    let pushed = false;
    let prevFocus = null;
    function open() {
      if (full.value || !cur.value) return;
      settleNow(inl);
      lastTap = null;
      warnOpen.value = false;
      prevFocus = document.activeElement;
      measureFull();
      full.value = true;
      cutFull.value = true;
      zoomed.value = false;
      zoomLv.value = 1;
      fitState();
      if (route.query.full !== '1') {
        pushed = true;
        router.push({ query: { ...route.query, full: '1' } }).catch(() => {});
      }
      nextTick(() => { fdlg.value?.focus({ preventScroll: true }); fitState(); paintZoom(); });
    }
    function shut() {
      if (!full.value) return;
      clearTimeout(tapT);
      if (cntKey.value) closeCnt();
      settleNow(fx);
      ptrs.clear();
      g = null;
      full.value = false;
      cutFull.value = false;
      zoomed.value = false;
      zoomLv.value = 1;
      warnOpen.value = false;
      const el = prevFocus;
      prevFocus = null;
      nextTick(() => { if (el && el.isConnected && el.focus) el.focus({ preventScroll: true }); });
    }
    function close() {
      if (!full.value) return;
      shut();
      if (route.query.full === '1') {
        if (pushed) router.back();
        else { const q = { ...route.query }; delete q.full; router.replace({ query: q }).catch(() => {}); }
      }
      pushed = false;
    }
    // «Назад» на планшете убрал «?full=1» — закрыть
    watch(() => route.query.full, (v) => { if (v !== '1' && full.value) { pushed = false; shut(); } });

    // Размер просмотра — по самому окну просмотра (оно во весь экран), пока его нет — по окну браузера
    function measureFull() {
      const el = fdlg.value, de = document.documentElement;
      const w = Math.round(el ? el.clientWidth : de.clientWidth || window.innerWidth);
      const h = Math.round(el ? el.clientHeight : de.clientHeight || window.innerHeight);
      if (w > 0 && h > 0 && (w !== fbox.value.w || h !== fbox.value.h)) fbox.value = { w, h };
    }
    let fro = null;
    watch(fdlg, (el) => {
      fro?.disconnect();
      fro = null;
      if (el && window.ResizeObserver) { fro = new ResizeObserver(onResize); fro.observe(el); }
    });
    // Повернули планшет на полном экране — страница вписывается заново
    let rraf = 0;
    function onResize() {
      if (!full.value || rraf) return;
      rraf = requestAnimationFrame(() => {
        rraf = 0;
        const was = fbox.value;
        measureFull();
        if (was !== fbox.value) nextTick(() => { resetZoom(false); paint(fx); });
      });
    }

    function onKey(e) {
      if (cntKey.value || /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) return;
      if (full.value) {
        const k = e.key;
        if (k === 'Escape') close();
        else if (k === 'ArrowRight') fGo(1);
        else if (k === 'ArrowLeft') fGo(-1);
        else if (k === '+' || k === '=') zoomKey(1.5);
        else if (k === '-' || k === '_') zoomKey(1 / 1.5);
        else if (k === '0') resetZoom(true);
        else return;
        e.preventDefault();
        return;
      }
      // Обычный вид: стрелки листают, если карта на экране и поверх нет окна
      if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || !root.value || root.value.offsetParent === null) return;
      if (document.querySelector('#sx-layer .sx-modal, #sx-layer .sx-cele')) return;
      go(e.key === 'ArrowRight' ? 1 : -1);
    }

    // Размер панели: страницы пересчитываются, только если он правда изменился (и не в скрытой вкладке — там 0)
    let ro = null;
    function measure() {
      const el = stage.value;
      if (!el) return;
      const w = Math.round(el.clientWidth), h = Math.round(el.clientHeight);
      if (w > 0 && h > 0 && (w !== box.value.w || h !== box.value.h)) box.value = { w, h };
    }
    onMounted(() => {
      measure();
      if (window.ResizeObserver) { ro = new ResizeObserver(measure); ro.observe(stage.value); }
      window.addEventListener('resize', onResize);
      window.addEventListener('keydown', onKey, true); // раньше окна счёта: его Escape не должен закрыть и полный экран
      // Перезагрузили страницу с открытым просмотром — адрес без «?full=1» (просмотр открывается касанием)
      if (route.query.full === '1') { const q = { ...route.query }; delete q.full; router.replace({ query: q }).catch(() => {}); }
      if (isGlass.value) cutAll();
      anchor = anchorOf(pages.value[0]);
    });
    onUnmounted(() => {
      dead = true;
      cutter?.stop();
      ro?.disconnect();
      fro?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey, true);
      cancelAnimationFrame(inl.raf);
      cancelAnimationFrame(fx.raf);
      cancelAnimationFrame(zraf);
      cancelAnimationFrame(rraf);
      clearTimeout(inl.anim?.timer);
      clearTimeout(fx.anim?.timer);
      clearTimeout(zt);
      clearTimeout(wt);
      clearTimeout(tapT);
      clearTimeout(resetT);
      if (full.value) cutFull.value = false;
    });

    return { CHECK, root, stage, box, isGlass, isIgu, busy, pages, idx, cur, slots, head, notes, warnOpen, ticks, tick, markText, pageDone,
      cr, cDone, cntTitle, cgrid, resetAsk, openCnt, closeCnt, cntGuard, cntBackdrop, cntSet, cntAdd, cntCell, cntReset, clearTap,
      go, iDown, iMove, iUp, iClick, full, fdlg, fstage, fbox, zoomed, zoomLv, fitOf, fitStyle, fDown, fMove, fUp, fWheel, fGo, open, close, resetZoom };
  },
};
