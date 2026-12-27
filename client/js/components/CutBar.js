/**
 * Хлыст на карте раскроя в виде профиля: отрезки с резом 45° (трапеция), 90° или V,
 * пропил пилы — тёмная щель между отрезками, обрезка торца, деловой остаток и отход — штриховкой.
 * Форма — SVG в миллиметрах по длине (растягивается), подписи — HTML поверх, чтобы текст не искажался.
 */
const MITER = 55; // смещение уса на карте, мм (≈ ширина профиля)

// Подписи узкого отрезка: сначала полностью, потом короче — «Створка 1 лево» → «Ств. 1 лево», «Окно 0004/1 №149» → «0004/1 №149» → «0004/1»
const ABBR = { створка: 'Ств.', штапик: 'Шт.', импост: 'Имп.', армирование: 'Арм.', соединитель: 'Соед.', расширитель: 'Расш.', москитная: 'Моск.', порог: 'Пор.' };
const SUB_MIN = 12; // мельче подпись не делаем — с многоточием
// Номер заказа на коротком отрезке важнее детали: не влез обычным шрифтом — мельче, но виден (в печати — до 8 px)
const MARK_MIN = 10, MARK_MIN_PRINT = 8;
const uniq = (a) => [...new Set(a.filter(Boolean))];
/** Элемент: полностью; первое слово сокращено; все длинные слова сокращены. */
function elVariants(el) {
  const w = el.split(' ');
  const first = ABBR[(w[0] || '').toLowerCase()] || (w[0].length > 6 ? w[0].slice(0, 4) + '.' : w[0]);
  const all = w.map((x, i) => (i === 0 ? first : x.length > 5 && /^[А-Яа-яЁё]+$/.test(x) ? x.slice(0, 3) + '.' : x)).join(' ');
  return uniq([el, [first, ...w.slice(1)].join(' '), all]);
}
/**
 * Изделие: полностью; без названия, если номер с заказом («0004/1 №149»), иначе без номера экземпляра («Окно 3»);
 * короче всего — номер заказа/позиции без номера отрезка («0008/2#1» → «0008/2»).
 * Пара хлыстов на два изделия («0008/2#1 + 0008/2#2»): «0008/2 #1+#2» → «0008/2»; разные заказы — «0008/2 + 0009/1».
 */
function markVariants(m) {
  if (!m) return uniq([m]);
  const noPc = (x) => x.replace(/#\S*$/, '');
  if (m.includes(' + ')) {
    const parts = m.split(' + ').map((x) => x.trim()).filter(Boolean);
    const bases = uniq(parts.map(noPc));
    const pcs = parts.map((x) => (/#\S+$/.test(x) ? x.slice(x.lastIndexOf('#')) : '')).filter(Boolean);
    return bases.length === 1
      ? uniq([m, pcs.length === parts.length ? bases[0] + ' ' + pcs.join('+') : '', bases[0]])
      : uniq([m, bases.join(' + '), bases.join('+')]);
  }
  const noNo = (x) => x.replace(/\s*№\S*$/, '');
  const w = m.split(' ');
  if (!(w.length > 1 && /^[A-Za-zА-Яа-яЁё.]+$/.test(w[0]))) return uniq([m, noNo(m), noPc(noNo(m))]);
  const bare = w.slice(1).join(' ');
  return bare.includes('/') ? uniq([m, bare, noNo(bare), noPc(noNo(bare))]) : uniq([m, noNo(m), noNo(bare)]);
}

function tallFonts(h) {
  // Высокий хлыст (мало строк на странице) — и подписи крупнее: читаются от станка
  const len = Math.max(15, Math.min(40, Math.round(h * 0.3)));
  const sub = Math.max(12, Math.min(20, Math.round(h * 0.16)));
  const room = h - 6;
  return { h, len, sub, lines: room >= len * 1.15 + sub * 2.4 ? 2 : room >= len * 1.15 + sub * 1.2 ? 1 : 0 };
}

function fitLength(len, text, scale, F, low) {
  const px = scale ? len * scale : Infinity;
  const w = (f) => text.length * f * 0.62 + 6;
  if (px >= w(F.len)) return { mode: 'full', fs: F.len, px };
  // Не влезает крупно — самый крупный шрифт, что влезает по ширине отрезка (не сразу мелкий)
  const fs = Math.floor((px - 6) / (text.length * 0.62));
  const minF = low ? 9 : 13;   // на низком хлысте число мельчает до 9 px, прежде чем встать вертикально
  if (fs >= (low ? F.len * 0.85 : Math.max(15, F.len * 0.75))) return { mode: 'full', fs, px };
  if (fs >= minF) return { mode: 'num', fs: Math.min(fs, F.len), px };
  if (px >= F.len * 1.2 + 2 && F.h >= w(F.len)) return { mode: 'vert', fs: F.len, px };
  if (px >= minF * 1.2 + 2 && F.h >= w(minF)) return { mode: 'vert', fs: minF, px };
  return { mode: 'none', fs: 0, px };
}

let seq = 0;

export default {
  name: 'CutBar',
  props: {
    bar: { type: Object, required: true },
    whip: { type: Number, required: true },
    kerf: { type: Number, default: 4 },
    trim: { type: Number, default: 0 },
    /** Кант в конце хлыста (null — как в начале). */
    trimEnd: { type: Number, default: null },
    /** Компактно (ниже, мельче подписи); print — для печатной формы. */
    compact: { type: Boolean, default: false },
    showOrder: { type: Boolean, default: false },
    print: { type: Boolean, default: false },
    color: { type: Function, required: true },
    /**
     * Крупно (планшет цеха): высокий хлыст, в отрезке — длина, элемент и изделие. Без big всё как раньше.
     * height — высота хлыста, px; scale — сколько CSS-пикселей на 1 мм хлыста: подпись, которой не хватает места,
     * мельчает, встаёт вертикально или прячется — число никогда не обрезается наполовину; markText — как показать метку изделия.
     * Низкий хлыст (height до 32 px): длина и подпись в одну строку; длины отрезков, которым места нет совсем, — строкой под хлыстом.
     */
    big: { type: Boolean, default: false },
    height: { type: Number, default: null },
    scale: { type: Number, default: null },
    markText: { type: Function, default: null },
    /** Не подписывать угол реза у отрезков (спейсер стеклопакета — все резы 90°, подпись только занимала бы место). */
    hideAngle: { type: Boolean, default: false },
  },
  template: `
    <div class="cbar" :class="{ 'cbar--compact': compact && !big, 'cbar--print': print, 'cbar--big': big, 'cbar--tiny': tiny.length > 0 }" :style="big && height ? { height: low && tiny.length ? 'auto' : height + 'px', '--bar-h': bigFs.h + 'px' } : null">
      <svg class="cbar__svg" :viewBox="'0 0 ' + whip + ' 100'" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient :id="id + 'g'" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".18" stop-color="#fff" stop-opacity=".25"/>
            <stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".82" stop-color="#000" stop-opacity=".1"/>
            <stop offset="1" stop-color="#000" stop-opacity=".28"/>
          </linearGradient>
          <!-- Отход и обрезка — светлой штриховкой, деловой остаток — зеленоватой; в печати — тонкие линии по белому (меньше краски) -->
          <pattern :id="id + 'h'" width="40" height="100" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)">
            <rect width="40" height="100" :fill="print ? '#fff' : '#f3f4f6'"/><rect :width="print ? 3 : 6" height="100" :fill="print ? '#b5b5b5' : '#dfe3e8'"/>
          </pattern>
          <pattern :id="id + 'r'" width="40" height="100" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)">
            <rect width="40" height="100" :fill="print ? '#fff' : '#f4faf6'"/><rect :width="print ? 7 : 6" height="100" :fill="print ? '#8a8a8a' : '#d3e9db'"/>
          </pattern>
          <!-- Пара хлыстов для двух разных изделий: верх отрезка — цвет одного, низ — другого -->
          <template v-for="(f, i) in fills" :key="i"><linearGradient v-if="f.b" :id="id + 'p' + i" x1="0" y1="0" x2="0" y2="1">
            <stop offset=".5" :stop-color="f.a"/><stop offset=".5" :stop-color="f.b"/></linearGradient></template>
        </defs>
        <!-- Тело хлыста (пустой профиль) -->
        <rect x="0" y="8" :width="whip" height="84" rx="0" :fill="print ? '#fff' : '#f6f7f9'" :stroke="print ? '#000' : '#c3cad3'" stroke-width="1" vector-effect="non-scaling-stroke"/>
        <!-- Обрезка торца -->
        <rect v-if="trim > 0" x="0" y="8" :width="trim" height="84" :fill="'url(#' + id + 'h)'"/>
        <!-- Отрезки -->
        <g v-for="(p, i) in layout.pieces" :key="i">
          <!-- В печати отрезок белый с чёрным контуром: изделие подписано в отрезке, цвет не нужен -->
          <rect v-if="p.mitre" :x="p.x" y="8" :width="p.len" height="84" :fill="'url(#' + id + 'h)'"/>
          <polygon :points="p.points" :fill="print ? '#fff' : fills[i].b ? 'url(#' + id + 'p' + i + ')' : fills[i].a" :stroke="print ? '#000' : '#5f6b79'" :stroke-width="print ? 1.3 : 1" vector-effect="non-scaling-stroke"/>
          <template v-if="!print">
            <polygon :points="p.points" :fill="'url(#' + id + 'g)'"/>
            <line :x1="p.x" :x2="p.x + p.len" y1="30" y2="30" stroke="#000" stroke-opacity=".12" stroke-width="1" vector-effect="non-scaling-stroke"/>
          </template>
          <!-- Пропил -->
          <rect v-if="kerf > 0" :x="p.kerfX" y="4" :width="Math.max(kerf, whip / 900)" height="92" :fill="print ? '#000' : '#2b323a'" :opacity="print ? 1 : .85"/>
        </g>
        <!-- Остаток -->
        <rect v-if="layout.free > 0" :x="layout.end" y="8" :width="layout.free" height="84" :fill="'url(#' + id + (bar.remnant ? 'r' : 'h') + ')'"/>
        <!-- Кант в конце -->
        <rect v-if="tEnd > 0" :x="whip - tEnd" y="8" :width="tEnd" height="84" :fill="'url(#' + id + 'h)'"/>
      </svg>
      <div v-if="big" class="cbar__labels">
        <span v-for="(l, i) in bigLabels" :key="i" class="cbar__lbl cbar__lbl--big" :class="['is-' + l.mode, low && 'is-row', l.free && 'cbar__lbl--free', l.free && bar.remnant && 'is-remnant']"
              :style="{ left: pct(l.x), width: pct(l.len) }" :title="l.title">
          <b v-if="l.mode !== 'none'" :style="{ fontSize: l.fs + 'px' }">{{ l.text }}</b>
          <small v-for="(s, k) in l.lines" :key="k" :style="{ fontSize: s.fs + 'px' }">{{ s.t }}</small>
        </span>
      </div>
      <div v-else class="cbar__labels">
        <button v-for="(l, i) in compactLabels" :key="i" type="button" class="cbar__lbl cbar__piece"
                :class="{ 'cbar__lbl--free': l.free, 'is-remnant': l.free && bar.remnant, 'is-vert': l.vertical }"
                :style="{ left: pct(l.x), width: pct(l.len) }" :title="l.title"
                :aria-label="(l.free ? '' : '№' + (i + 1) + ' · ') + l.title"
                :aria-pressed="isPicked(i + 1)" @click="pick(i + 1)" @keydown.esc="cancelPick">
          <b v-if="l.number">{{ l.number }}</b>
          <small v-else-if="l.index">№{{ l.index }}</small>
          <small v-if="l.caption">{{ l.caption }}</small>
        </button>
      </div>
      <div v-if="tiny.length" class="cbar__tiny" :class="{ 'is-shop': !low }" :tabindex="low ? null : 0">
        <span v-for="n in tiny" :key="n.start">№{{ n.start }}<template v-if="n.end > n.start">–{{ n.end }}</template> · <b>{{ n.text }} мм</b></span>
      </div>
      <div v-if="!big && notes.length" class="cbar-notes" aria-label="Отрезки слева направо">
        <button v-for="n in notes" :key="n.start" type="button" title="Подсветить на хлысте" :aria-pressed="isPicked(n.start, n.end)"
                @click="pick(n.start, n.end)" @keydown.esc="cancelPick">
          <strong>{{ n.free ? n.description : '№' + n.start + (n.end > n.start ? '–' + n.end : '') }}</strong> <b>{{ n.end > n.start ? (n.end - n.start + 1) + ' × ' : '' }}{{ n.text }} мм</b><template v-if="!n.free && n.description"> · {{ n.description }}</template>
        </button>
      </div>
    </div>
  `,
  data: () => ({ id: 'cb' + (++seq), barWidth: 0, picked: null }),
  watch: {
    bar() { this.picked = null; },
    // После изменения ширины прежняя группа может поместиться прямо на хлысте.
    barWidth() { this.picked = null; },
  },
  mounted() {
    if (this.big) return;
    this.barWidth = this.$el.clientWidth;
    if (typeof ResizeObserver === 'undefined') return;
    this.observer = new ResizeObserver(([entry]) => { this.barWidth = Math.floor(entry.contentRect.width); });
    this.observer.observe(this.$el);
  },
  beforeUnmount() { this.observer?.disconnect(); },
  computed: {
    // У двух хлыстов одной длины может быть совершенно разная ширина на экране.
    compactLabels() {
      const fit = (x, len, text, description, short, free = false) => {
        const room = this.barWidth * len / this.whip - 5;
        const horizontal = room >= text.length * 8;
        const vertical = !horizontal && room >= 10 && text.length * 7 <= 26;
        const number = horizontal || vertical ? text : '';
        const caption = horizontal ? [description, short].find(s => s && s.length * 6 - (s.match(/[ .·]/g)?.length || 0) * 2 <= room) : '';
        return { x, len, free, text, description, number, caption, vertical,
          note: !number || (!!description && !caption), title: [text + ' мм', description].filter(Boolean).join(' · ') };
      };
      const out = this.layout.pieces.map((p, i) => {
        const mark = String(this.shown(p) || p.markList || '').trim();
        const label = String(p.label || '');
        const suffix = !!mark && (label === mark || label.endsWith(' ' + mark));
        const angle = !this.hideAngle && p.angle != null ? this.angleText(p.angle) : '';
        const pos = p.productNo ? 'Поз. ' + p.productNo : '';
        const otherPos = p.mateNo && p.mateNo !== p.productNo ? 'Поз. ' + p.mateNo : '';
        const otherLabel = otherPos ? p.mateLabel || label : p.mateLabel !== label ? p.mateLabel : '';
        const mate = [otherPos, otherLabel].filter(Boolean).join(' · ');
        const first = [pos, suffix || (mark === '—' && label) ? '' : mark, label].filter(Boolean).join(' · ');
        const description = [[first, mate].filter(Boolean).join(' + '), angle].filter(Boolean).join(' · ');
        // В быстром расчёте метка часто повторяет конец названия («Штапик гор.» → «гор.»).
        const short = suffix && !mate ? [pos, elVariants(mark).at(-1), angle].filter(Boolean).join(' · ') : '';
        const item = fit(p.x, p.len, String(p.len), description, short);
        if (!item.number && this.barWidth * p.len / this.whip >= 11 + String(i + 1).length * 6) item.index = i + 1;
        return item;
      });
      const { end, free } = this.layout;
      if (free > 0) out.push(fit(end, free, String(this.bar.free ?? Math.round(free * 10) / 10), this.bar.remnant ? 'Деловой остаток' : 'Отход', this.bar.remnant ? 'остаток' : '', true));
      return out;
    },
    // Позиция — номер реза на данном хлысте. Объединяем только соседние одинаковые детали.
    notes() {
      const out = [];
      this.compactLabels.forEach((l, i) => {
        if (!this.showOrder && !l.note && !this.isPicked(i + 1)) return;
        const last = out[out.length - 1];
        if (!l.free && last && last.end === i && last.text === l.text && last.description === l.description) last.end++;
        else out.push({ start: i + 1, end: i + 1, text: l.text, description: l.description, free: l.free });
      });
      return out;
    },
    tEnd() { return this.trimEnd ?? this.trim; },
    /** Низкий хлыст: подписи в одну строку. */
    low() { return this.big && !!this.height && this.height <= 32; },
    // Слева направо. Сохраняем номер реза, даже если между короткими есть длинные.
    tiny() {
      const out = [];
      if (this.big) this.bigLabels.forEach((l, i) => {
        if (l.free || l.mode !== 'none') return;
        const prev = out[out.length - 1];
        if (prev && prev.end === i && prev.text === l.text) prev.end++;
        else out.push({ start: i + 1, end: i + 1, text: l.text });
      });
      return out;
    },
    /**
     * Цвет отрезка — изделия: то, что на нём подписано (у строки одинаковых хлыстов — общее изделие, а если они для разных
     * окон — без изделия, цвет «нескольких»). Пара «A#1 + B#2» для двух разных окон — два цвета, верх и низ.
     */
    fills() {
      return this.bar.pieces.map((p) => {
        const src = !this.big && p.productNo
          ? uniq([p.productNo, p.mateNo]).map(n => 'Поз. ' + n).join(' + ')
          : this.shown(p);
        const cs = [...new Set(String(src ?? '').split(' + ').map((m) => this.color(m)))];
        return { a: cs[0], b: cs.length > 1 ? cs[1] : '' };
      });
    },
    layout() {
      let x = this.trim;
      const pieces = this.bar.pieces.map((p, i) => {
        const len = +p.len;
        const a = p.angle;
        // Профиль лежит длинной кромкой вниз на всех резах.
        const [e1, e2] = String(a).includes('/') ? String(a).split('/').map((v) => +v < 89.5) : [a === 45 || a === '45', a === 45 || a === '45'];
        const dx=Math.min(MITER,len*.44);
        const m1=e1?dx:0,m2=e2?dx:0;
        let pts;
        if (e1 || e2) {
          pts=[[x+m1,8],[x+len-m2,8],[x+len,92],[x,92]];
        } else if (a === 'V') {
          pts = [[x, 8], [x + len, 8], [x + len - MITER / 2, 50], [x + len, 92], [x, 92], [x + MITER / 2, 50]];
        } else {
          pts = [[x, 8], [x + len, 8], [x + len, 92], [x, 92]];
        }
        const out = { ...p, mitre:e1||e2, len, x, points: pts.map((q) => q.join(',')).join(' '), kerfX: x + len };
        x += len + this.kerf;
        return out;
      });
      const end = Math.min(this.whip - this.tEnd, x);
      return { pieces, end, free: Math.max(0, this.whip - this.tEnd - end) };
    },
    /** Крупный хлыст: шрифт длины и строк под ней — от высоты хлыста; сколько строк влезает по высоте. */
    bigFs() {
      const h = this.height || 60;
      // Низкий хлыст: длина 13 px, подпись 10 px рядом с ней, второй строки нет
      if (this.low) return { h, len: Math.max(11, Math.min(14, Math.round(h * 0.5))), sub: 10, lines: 0 };
      // На планшете высота строки фиксирована. Отводим под короткие резы 18 px внутри строки.
      const full = tallFonts(h);
      return this.layout.pieces.some(p => fitLength(p.len, String(p.len), this.scale, full, false).mode === 'none')
        ? tallFonts(h - 18) : full;
    },
    /**
     * Длина целиком вдоль, поперёк или с номером реза под хлыстом.
     * Под длиной — элемент (угол, если не 45°) и изделие. На узком отрезке — короче и мельче
     * (не мельче 12 px), и только если не влезает и так — с многоточием.
     */
    bigLabels() {
      if (!this.big) return [];
      const F = this.bigFs;
      const out = [];
      const fit = (len, text) => fitLength(len, text, this.scale, F, this.low);
      // Самый подробный вариант строки, что влезает в ширину отрезка шрифтом не мельче min (k — ширина знака в долях шрифта)
      const fitAt = (vars, px, min, k = 0.58) => {
        const room = px - 8;
        for (const t of vars) {
          const fs = Math.min(F.sub, Math.floor(room / (t.length * k)));
          if (fs >= min) return { t, fs };
        }
        return null;
      };
      const pick = (vars, px) => fitAt(vars, px, SUB_MIN) || (vars.length ? { t: vars[vars.length - 1], fs: SUB_MIN } : null);
      // Номер заказа: обычным шрифтом не влез — мельче (короткий вариант), и только потом деталь с многоточием
      const markMin = this.print ? MARK_MIN_PRINT : MARK_MIN;
      const pickMark = (marks, px) => (marks.length ? fitAt(marks, px, markMin, 0.6) : null);
      for (const p of this.layout.pieces) {
        const text = String(p.len);
        const f = fit(p.len, text);
        const src = p.markShown !== undefined ? p.markShown : p.mark; // общая строка одинаковых хлыстов — изделие для всех
        // Пара «A + B» — целиком: markText сам сводит «X#1 + X#2» в «X №1+2» (планшет) и убирает год у обеих (раскрой)
        const mt = (x) => (this.markText ? this.markText(x) : x);
        const mark = src ? mt(String(src)) : '';
        const ang = !this.hideAngle && p.angle !== 45 && p.angle !== '45' ? ` · ${this.angleText(p.angle)}` : '';
        const els = p.label ? elVariants(String(p.label)).map((x) => x + ang) : ang ? [ang.slice(3)] : [];
        // Строка одинаковых хлыстов для разных окон: окна списком («0003/1, 0004/1 ×2»), короче — без «×n», короче всего — номера заказов
        const list = !mark && p.markList ? String(p.markList).split(', ').map((x) => { const [m, n] = x.split(' ×'); return [mt(m), n]; }) : null;
        const marks = list ? uniq([list.map(([m, n]) => m + (n ? ' ×' + n : '')).join(', '), list.map(([m]) => m).join(', '),
          uniq(list.map(([m]) => m.replace(/\/.*$/, ''))).join(', '), uniq(list.map(([m]) => m.replace(/\/.*$/, ''))).join(',')]) : markVariants(mark);
        const ms = marks.filter(Boolean);
        let lines = [];
        if (this.low) {
          // Одна строка: после длины — «изделие · деталь», короче — изделие, короче — деталь; не влезло — только длина
          const room = f.mode === 'full' ? f.px - text.length * f.fs * 0.62 - 16 : 0, vars = [];
          for (const m of ms) for (const e of els) vars.push(`${m} · ${e}`);
          const t = uniq([...vars, ...ms, ...els]).find((x) => x.length * F.sub * 0.56 <= room);
          if (t) lines = [{ t, fs: F.sub }];
        } else if (f.mode === 'full' && f.px >= 40) {
          if (F.lines >= 2) lines = [pick(els, f.px), fitAt(ms, f.px, SUB_MIN) || pickMark(ms, f.px) || pick(ms, f.px)].filter(Boolean);
          else if (F.lines === 1) {
            // Все сочетания «изделие · деталь»: сначала короче деталь, потом изделие (без названия, без номера экземпляра)
            const both = [];
            for (const m of ms) for (const e of els) both.push(`${m} · ${e}`);
            // Номер заказа — раньше детали: «изделие · деталь» → изделие → изделие мельче → только деталь
            lines = [fitAt(uniq([...both, ...ms]), f.px, SUB_MIN) || pickMark(ms, f.px) || pick(uniq([...ms, ...els]), f.px)].filter(Boolean);
          }
        } else if (f.mode === 'num' && f.px >= 30 && F.lines >= 1) {
          // Длина уже мельче — под ней хотя бы номер заказа, мелко
          lines = [pickMark(ms, f.px)].filter(Boolean);
        }
        out.push({ x: p.x, len: p.len, text, lines, ...f, title: [mark || p.markList, p.label, `${text} мм`, `рез ${this.angleText(p.angle)}`].filter(Boolean).join(' · ') });
      }
      const free = this.layout.free;
      if (free > 0) {
        const text = String(this.bar.free ?? Math.round(free * 10) / 10);
        const f = fit(free, text);
        const word = this.bar.remnant ? 'деловой остаток' : 'отход';
        // Остаток / отход — мельче отрезков: глаз сначала видит, что резать
        out.push({ x: this.layout.end, len: free, text, free: true, lines: this.low ? (f.mode === 'full' && f.px - text.length * f.fs * 0.62 - 16 >= (this.bar.remnant ? 'остаток' : word).length * F.sub * 0.56 ? [{ t: this.bar.remnant ? 'остаток' : word, fs: F.sub }] : []) : f.mode === 'full' && f.px >= 40 && F.lines ? [pick(uniq([word, this.bar.remnant ? 'остаток' : '']), f.px)].filter(Boolean) : [], ...f, fs: Math.min(f.fs, Math.round(F.len * 0.72)),
          title: this.bar.remnant ? `Деловой остаток ${text} мм — на склад` : `Отход ${text} мм` });
      }
      return out;
    },
  },
  methods: {
    isPicked(start, end = start) {
      return !!this.picked && this.picked.start <= end && start <= this.picked.end;
    },
    pick(start, end = start) {
      this.picked = this.picked?.start === start && this.picked.end === end ? null : { start, end };
    },
    cancelPick(event) {
      if (!this.picked) return;
      event.stopPropagation();
      event.preventDefault();
      this.picked = null;
    },
    /** Метка на отрезке: у группы одинаковых хлыстов — общее окно (или пусто, если окна разные). */
    shown(p) { return p.markShown !== undefined ? p.markShown : p.mark; },
    pct(v) { return (v / this.whip * 100) + '%'; },
    angleText(a) { return a === 'V' ? 'V-рез' : String(a).split('/').map((v) => v + '°').join('/'); },
  },
};
