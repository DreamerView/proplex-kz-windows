// Карты раскроя на планшете цеха: хлысты профиля / армирования и листы стекла — по одной странице во всю панель задания.
// Страницы листаются пальцем (за пальцем, с доводкой), касание карты — на весь экран: тёмный просмотр, щипок — увеличить,
// палец — двигать, листать — когда не увеличено, двойной тап — обратно. Всё движение — transform, без перестройки страницы.
import { ref, shallowRef, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CutBar from '../components/CutBar.js';
import GlassSheet from '../components/GlassSheet.js';
import { cutGlass, groupSheets, ranges } from '../glassCut.js';
import { num } from './store.js';
import { Icon, calm, buzz } from './ui.js';
import { useTicks, cutFull } from './ticks.js';

/**
 * Размеры строк хлыстов, px. Страницы и высоты строк считаются из них (без замеров DOM — ничего не прыгает);
 * в разметку они уходят переменными CSS, так что shop-cut.css и расчёт не расходятся.
 * pad — поля страницы, gap — между строками, py / px — поля строки, bar — высота хлыста (barN — на узком экране),
 * mk — строка «изделия …» под хлыстом, top — верхняя строка на узком экране, no — номер хлыста, tick — кнопка «нарезано», cg — промежуток колонок.
 */
const R = { pad: 6, gap: 6, py: 5, px: 8, bar: 56, barN: 52, mk: 18, top: 20, no: 68, tick: 48, cg: 10, narrow: 560 };
const GAP = 24; // промежуток между страницами при листании
const MAXZ = 8; // увеличение щипком — до 8 раз
const TOP = 56; // верхняя панель полного экрана
const BOTTOM = 36; // точки страниц внизу
const CHECK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';

const normCode = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GLASS = new WeakMap(); // раскрой листов уже посчитан для этого задания — повторно не считать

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
  if (page.kind !== 'bars' || !page.rows.length) return { cw: vw, ch: vh, f: 1 };
  const fixed = R.pad * 2 + R.px * 2 + R.no + R.tick + R.cg * 2;
  // Отрезки короче 300 мм не уменьшают всю страницу: их длина встаёт вертикально или мельче
  const min = Math.max(300, page.minLen);
  const need = fixed + page.whip * ((String(Math.round(min)).length * 20 * 0.62 + 8) / min);
  const cw = Math.round(clamp(need, vw, Math.max(vw * 1.6, 1100)));
  const f = vw / cw;
  return { cw, ch: Math.round(vh / f), f };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isCtl = (t) => !!(t && t.closest && t.closest('button, a, input, select, [data-tick], .sx-cut__notes'));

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
function sameSheets(n) {
  const a = n % 10, b = n % 100;
  return `×${n} ${a === 1 && b !== 11 ? 'одинаковый лист' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'одинаковых листа' : 'одинаковых листов'}`;
}

/** Одна страница: хлысты артикула, лист стекла или заметка «карты нет». */
const CutPage = {
  name: 'CutPage',
  components: { CutBar, GlassSheet },
  props: {
    page: { type: Object, required: true }, w: { type: Number, required: true }, h: { type: Number, required: true },
    full: Boolean, zoom: { type: Number, default: 1 }, ticks: { type: Object, required: true },
    color: { type: Function, required: true }, markText: { type: Function, required: true },
  },
  emits: ['tick'],
  template: `
    <div class="sx-cut__page" :class="'is-' + page.kind">
      <div v-if="page.kind === 'bars'" class="sx-cut__rows" :class="{ 'is-wide': L.wide }" :style="L.vars">
        <p v-if="!page.rows.length" class="sx-cut__empty">Хлыстов нет — все отрезки длиннее хлыста (список — под значком предупреждения вверху).</p>
        <div v-for="x in L.rows" :key="x.r.key" class="sx-cut__row" :class="{ 'is-done': ticks[x.r.key], 'has-marks': !!x.r.marks }" :style="{ height: x.h + 'px' }">
          <template v-if="L.wide">
            <span class="sx-cut__no"><b>{{ x.r.n }}</b><small v-if="x.r.count > 1">×{{ x.r.count }}</small></span>
            <cut-bar class="sx-cut__bar" big :height="L.bar" :scale="L.scale" :mark-text="markText" :bar="x.r" :whip="page.whip" :kerf="page.kerf" :trim="page.trim" :trim-end="page.trimEnd" :color="color"/>
            <small v-if="x.r.marks" class="sx-cut__marks">{{ x.r.marks }}</small>
          </template>
          <template v-else>
            <span class="sx-cut__top"><b>№ {{ x.r.n }}</b><small v-if="x.r.count > 1">×{{ x.r.count }}</small><span v-if="x.r.marks">{{ x.r.marks }}</span></span>
            <cut-bar class="sx-cut__bar" big :height="L.bar" :scale="L.scale" :mark-text="markText" :bar="x.r" :whip="page.whip" :kerf="page.kerf" :trim="page.trim" :trim-end="page.trimEnd" :color="color"/>
          </template>
          <button type="button" class="sx-cut__tick" data-tick :aria-pressed="!!ticks[x.r.key]"
            :aria-label="'Хлыст ' + x.r.n + (ticks[x.r.key] ? ' нарезан — снять отметку' : ' — отметить: нарезан')" @click.stop="$emit('tick', x.r.key)">
            <svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg></button>
        </div>
      </div>
      <div v-else-if="page.kind === 'glass'" class="sx-cut__sheet" :class="{ 'is-done': ticks[page.tick] }">
        <glass-sheet :sheet="page.s.sheet" :color="color" :px="px" :zoom="zoom" :mark-text="markText" :subs="page.subs"/>
        <span v-if="ticks[page.tick]" class="sx-cut__stamp"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="CHECK"></svg>Нарезано</span>
      </div>
      <div v-else class="sx-cut__note">
        <b>{{ page.g.label }}</b>
        <ul class="sx-warn"><li v-for="n in page.notes" :key="n">{{ n }}</li></ul>
      </div>
    </div>`,
  setup(props) {
    const L = computed(() => (props.page.kind === 'bars' ? barsLayout(props.page, props.w, props.h, props.full) : null));
    // Один объект на размер: новый на каждую перерисовку заставил бы лист пересчитывать все подписи
    const px = computed(() => ({ w: props.w, h: props.h }));
    return { L, px, CHECK };
  },
};

export default {
  name: 'CutViewer',
  components: { CutPage, SxIcon: Icon },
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
        <p v-else-if="!pages.length" class="sx-cut__empty">{{ isGlass ? 'Стёкол для резки нет.' : 'Раскраивать нечего.' }}</p>
        <template v-else-if="!full && box.w">
          <div v-for="s in slots" :key="s.page.key" class="sx-cut__slot" :data-off="s.off" :style="{ '--off': s.off }" :aria-hidden="s.off ? 'true' : null" :inert="s.off ? '' : null">
            <cut-page :page="s.page" :w="box.w" :h="box.h" :ticks="ticks" :color="color" :mark-text="markText" @tick="tick"/>
          </div>
        </template>
      </div>

      <!-- На весь экран: тёмный просмотр поверх всего (в общем слое — смена экранов его не сдвигает) -->
      <Teleport to="#sx-layer" defer>
        <div v-if="full" ref="fdlg" class="sx-cutfull" role="dialog" aria-modal="true" tabindex="-1" :aria-label="'Карта раскроя на весь экран: ' + head.t1">
          <div ref="fstage" class="sx-cutfull__stage" @pointerdown="fDown" @pointermove="fMove" @pointerup="fUp" @pointercancel="fUp" @wheel="fWheel">
            <template v-if="fbox.w">
              <div v-for="s in slots" :key="s.page.key" class="sx-cutfull__slot" :data-off="s.off" :style="{ '--off': s.off }" :aria-hidden="s.off ? 'true' : null" :inert="s.off ? '' : null">
                <div class="sx-cutfull__content" :style="fitStyle(s.page)">
                  <cut-page :page="s.page" :w="fitOf(s.page).cw" :h="fitOf(s.page).ch" full :zoom="s.off ? 1 : zoomLv" :ticks="ticks" :color="color" :mark-text="markText" @tick="tick"/>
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
    </div>`,
  setup(props) {
    const route = useRoute();
    const router = useRouter();
    const view = computed(() => props.d.station.view);
    const isGlass = computed(() => view.value === 'glass');
    const { ticks, toggle } = useTicks(`shop.ticks.${props.d.job.id}.${props.d.station.code}`);
    const tick = (k) => { toggle(k); buzz(ticks.value[k] ? 14 : 8); };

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
    const trim = computed(() => +(props.d.cutting?.options?.trim || 0));
    const trimEnd = computed(() => (props.d.cutting?.options?.trim_end != null ? +props.d.cutting.options.trim_end : null));
    const arts = computed(() => (props.d.cutting?.articles || []).map((a) => {
      // Подряд идущие хлысты с одинаковым раскроем — одной строкой: сколько хлыстов и для каких изделий
      const groups = [];
      const sig = (b) => b.pieces.map((p) => `${p.len}/${p.angle}/${p.label}`).join(',') + `|${b.free}|${b.remnant ? 1 : 0}`;
      for (const b of a.bars) {
        const last = groups[groups.length - 1];
        if (last && last.sig === sig(b)) { last.list.push(b); continue; }
        groups.push({ sig: sig(b), list: [b] });
      }
      const rows = groups.map(({ list }) => {
        if (list.length === 1) return { ...list[0], count: list[0].count || 1, marks: '', key: a.sku + '|' + list[0].n };
        const first = String(list[0].n).split('–')[0];
        const last = String(list[list.length - 1].n).split('–').pop();
        const n = `${first}–${last}`;
        const count = list.reduce((t, b) => t + (b.count || 1), 0);
        const marks = `${count} хл. одинаково · ${listMarks(list.flatMap((b) => b.pieces.map((p) => p.mark)))}`;
        return { ...list[0], n, count, marks, key: a.sku + '|' + n };
      });
      return { a, rows, total: a.bars.reduce((t, b) => t + (b.count || 1), 0) };
    }));
    const barsDone = (x) => x.rows.reduce((t, r) => t + (ticks.value[r.key] ? r.count : 0), 0);

    // Размер панели (обычный вид) — от него, сколько хлыстов на странице
    const stage = ref(null);
    const root = ref(null);
    const box = ref({ w: 0, h: 0 });
    const barPages = computed(() => {
      const H = box.value.h || 480, wide = (box.value.w || 1000) >= R.narrow;
      const out = [];
      for (const x of arts.value) {
        const a = x.a;
        const notes = (a.oversize || []).map((o) => `Длиннее хлыста: ${o}`);
        const chunks = x.rows.length ? paginate(x.rows, H, wide) : [[]];
        chunks.forEach((rs) => {
          const minLen = Math.max(20, Math.min(...rs.flatMap((r) => r.pieces.map((p) => +p.len || 1e9)), 1e9));
          out.push({ kind: 'bars', key: a.sku + '|' + (rs[0] ? rs[0].n : '-'), art: x, a, rows: rs, notes,
            whip: +a.whip || 6000, kerf: +a.kerf || 0, trim: trim.value, trimEnd: trimEnd.value, minLen });
        });
      }
      return out;
    });

    // ---------- Стекло: раскрой листов считается на планшете (форматы — шаблоны для этого стекла, иначе общие) ----------
    const glass = shallowRef([]);
    const busy = ref(false);
    let dead = false; // карту закрыли — счёт остальных групп бросить: иначе он грузит слабый планшет впустую
    let run = 0; // задание перезагрузили, пока шёл счёт, — прежний счёт бросить
    async function cutAll() {
      const gc = props.d.glass_cut;
      const my = ++run;
      if (!gc) { glass.value = []; busy.value = false; return; }
      if (GLASS.has(gc)) { glass.value = GLASS.get(gc); busy.value = false; return; }
      busy.value = true;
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
        if (g.tempered || pieces.some((x) => x.temper)) notes.push('Закалка: стекло режется до закалки — после закалки не режется.');
        if (pieces.some((x) => x.shape)) notes.push('Фигурные: на карте прямоугольник по габариту — дальше по шаблону.');
        if (g.pattern) notes.push('Узорчатое: узор у всех стёкол в одну сторону — без поворота.');
        let res = null;
        try {
          res = use.length && pieces.length ? cutGlass(pieces, use, { trim: gc.options.trim, gap: gc.options.gap, remnantMin: gc.options.remnant_min, rotate: !g.pattern, effort: 1 }) : null;
        } catch (e) { notes.push('Не удалось посчитать раскрой: ' + e.message); }
        out.push({ ...g, pieces, fmts: use, notes, res, grouped: res ? groupSheets(res.sheets) : [] });
      }
      GLASS.set(gc, out);
      glass.value = out;
      busy.value = false;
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
            subs: s.marks.map((list) => listMarks(list.map((p) => p.mark))), all: listMarks(s.marks.flat().map((p) => p.mark)) });
        }
      }
      return out;
    });

    const pages = computed(() => (isGlass.value ? glassPages.value : barPages.value));
    const idx = ref(0);
    const cur = computed(() => pages.value[idx.value] || null);
    // Соседние страницы — рядом, за краем: палец тянет текущую, и следующая въезжает следом
    const slots = computed(() => [-1, 0, 1].map((off) => ({ off, page: pages.value[idx.value + off] })).filter((s) => s.page));
    const pageDone = (p) => (p.kind === 'glass' ? !!ticks.value[p.tick] : p.kind === 'bars' ? p.rows.length > 0 && p.rows.every((r) => ticks.value[r.key]) : false);
    const notes = computed(() => (cur.value ? cur.value.notes || [] : []));
    const warnOpen = ref(false);
    watch(() => cur.value?.key, () => { warnOpen.value = false; });

    // Шапка: что на странице
    const head = computed(() => {
      const p = cur.value;
      if (busy.value) return { t1: 'Листы стекла', t2: 'Считаю раскрой…' };
      if (!p) return { t1: isGlass.value ? 'Листы стекла' : 'Карты раскроя', t2: '' };
      if (p.kind === 'bars') {
        const a = p.a, tot = p.art.total;
        const first = p.rows.length ? String(p.rows[0].n).split('–')[0] : '';
        const last = p.rows.length ? String(p.rows[p.rows.length - 1].n).split('–').pop() : '';
        return {
          t1: `${a.sku} · ${a.name}`,
          t2: [`хлыст ${a.whip}`, first ? `№ ${first === last ? first : first + '–' + last} из ${tot}` : '', `исп. ${num(a.use_pct, 1)}%`, `нарезано ${barsDone(p.art)} из ${tot}`].filter(Boolean).join(' · '),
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
    const anchorOf = (p) => (p ? (p.rows && p.rows.length ? p.rows[0].key : p.key) : null);
    function setIdx(k) {
      idx.value = clamp(k, 0, Math.max(0, pages.value.length - 1));
      anchor = anchorOf(pages.value[idx.value]);
    }
    watch(pages, (ps) => {
      settleNow(inl);
      settleNow(fx);
      let k = anchor ? ps.findIndex((p) => p.key === anchor || (p.rows || []).some((r) => r.key === anchor)) : -1;
      if (k < 0) k = Math.min(idx.value, Math.max(0, ps.length - 1));
      idx.value = k;
      if (!anchor) anchor = anchorOf(ps[k]);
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
      open();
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
    function fDown(e) {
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
    function fGo(dir) {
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
      if (/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '')) return;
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
      window.addEventListener('keydown', onKey);
      // Перезагрузили страницу с открытым просмотром — адрес без «?full=1» (просмотр открывается касанием)
      if (route.query.full === '1') { const q = { ...route.query }; delete q.full; router.replace({ query: q }).catch(() => {}); }
      if (isGlass.value) cutAll();
      anchor = anchorOf(pages.value[0]);
    });
    onUnmounted(() => {
      dead = true;
      ro?.disconnect();
      fro?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(inl.raf);
      cancelAnimationFrame(fx.raf);
      cancelAnimationFrame(zraf);
      cancelAnimationFrame(rraf);
      clearTimeout(inl.anim?.timer);
      clearTimeout(fx.anim?.timer);
      clearTimeout(zt);
      clearTimeout(wt);
      if (full.value) cutFull.value = false;
    });

    return { CHECK, root, stage, box, isGlass, busy, pages, idx, cur, slots, head, notes, warnOpen, ticks, tick, markText, pageDone,
      go, iDown, iMove, iUp, iClick, full, fdlg, fstage, fbox, zoomed, zoomLv, fitOf, fitStyle, fDown, fMove, fUp, fWheel, fGo, open, close, resetZoom };
  },
};
