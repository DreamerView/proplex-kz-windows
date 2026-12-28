import { ref, computed, inject, nextTick, onUnmounted, watch } from 'vue';
import { api } from '../api.js';
import {checkCode,codeOf,scannerSample} from '../workshop.js';
import Barcode from './Barcode.js';
import { pieceKey } from '../productionCarts.js';

/*
 * Этикетки задания для термопринтера: отрезки профиля (по порядку резки), стеклопакеты, изделия, пачки профиля.
 * Чёрно-белые, размер — 100×50, 75×50, 58×40 мм (каждая этикетка — своя страница) или лист A4 по 10 штук.
 * Печать — своим окном: на время печати этикетки выносятся в корень страницы (body.printing-labels), остальное скрыто.
 * Данные — документы задания (sheets): изделия с брусьями и стёклами, раскрой профиля (хлысты по порядку).
 */
const KEY = 'jv.labels';
const SIZES = [
  { k: '100x50', t: '100 × 50 мм', w: 100, h: 50 },
  { k: '75x50', t: '75 × 50 мм', w: 75, h: 50 },
  { k: '58x40', t: '58 × 40 мм', w: 58, h: 40 },
  { k: 'a4', t: 'Лист A4 (100 × 50, по 10)', w: 100, h: 50, sheet: true },
];
const KINDS = [
  { k: 'piece', t: 'Отрезки профиля' },
  { k: 'glass', t: 'Стеклопакеты' },
  { k: 'product', t: 'Изделия' },
  { k: 'bundle', t: 'Пачки профиля' },
];
// Какие отрезки печатать: профиль (рама, створка, импост, порог, доборы) — всегда; штапик, армирование, москитный — по галочке
const SETS = { bead: 'Штапик', reinf: 'Армирование', mosq: 'Москитный профиль' };
const setOf = (role) => (role === 'bead' ? 'bead' : role.startsWith('reinf_') ? 'reinf' : role === 'mosq_profile' ? 'mosq' : 'profile');
const ROLE_T = { frame: 'Рама', sash: 'Створка', mullion: 'Импост', threshold: 'Порог', threshold_pvc: 'Порог', bead: 'Штапик', addon: 'Добор',
  reinf_frame: 'Арм. рамы', reinf_sash: 'Арм. створки', reinf_mullion: 'Арм. импоста', mosq_profile: 'Москитный профиль' };
const REINF = { frame: 'reinf_frame', sash: 'reinf_sash', mullion: 'reinf_mullion' };
const SIDE = { верх: 'ВЕРХ', низ: 'НИЗ', лево: 'ЛЕВО', право: 'ПРАВО' };

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const fmt = (v, d = 0) => (v == null || v === '' ? '' : Number(v).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }));
// Длины и размеры — без разрядного пробела (1318, не 1 318), дробь — через запятую
const mm = (v) => String(Math.round(Number(v) * 10) / 10).replace('.', ',');
const shortMark = (m) => String(m || '').replace(/^\d{4}-/, '');
const ddmm = (d) => (d ? String(d).slice(8, 10) + '.' + String(d).slice(5, 7) : '');
const ascii = (s) => String(s).replace(/[^\x20-\x7e]/g, '');
const two = (n) => String(n).padStart(2, '0');
/** Дата и время печати по часам этого устройства — как с сервера: «17.12.2026 23:15» и короткая «17.12.26 23:15» (для 58×40). */
const stampOf = (d) => {
  const day = `${two(d.getDate())}.${two(d.getMonth() + 1)}.`, hm = ` ${two(d.getHours())}:${two(d.getMinutes())}`;
  return { text: day + d.getFullYear() + hm, short: day + two(d.getFullYear() % 100) + hm };
};

/** Сторона отрезка по подписи («Створка 1 лево», «Рама лево (низ 90°)» — первое слово стороны), импост — ИМПОСТ. */
function sideOf(b) {
  if (b.role === 'mullion') return 'ИМПОСТ';
  const m = String(b.label || '').toLowerCase().match(/верх|низ|лево|право/);
  if (m) return SIDE[m[0]];
  if (/гор/i.test(b.label)) return 'ГОРИЗ.';
  if (/верт/i.test(b.label)) return 'ВЕРТ.';
  return '';
}
/** Что подсветить на эскизе: сторону рамы, створки (по номеру), импосты (по направлению). */
function hlOf(b) {
  const l = String(b.label || '').toLowerCase();
  const side = (l.match(/верх|низ|лево|право/) || [])[0];
  if (b.role === 'frame' && side) return { kind: 'frame', side };
  if (b.role === 'sash' && side) return { kind: 'sash', side, n: +((b.label.match(/(\d+)/) || [])[1] || 1) };
  if (b.role === 'mullion') return { kind: 'mullion', dir: /гор/.test(l) ? 'h' : /верт/.test(l) ? 'v' : '' };
  return null;
}
const angleT = (a) => (a === 'V' ? 'V-рез' : a == null ? '' : String(a).includes('/') ? String(a).split('/').map((v) => v + '°').join('/') : `${a}°/${a}°`);
/** Масса стеклопакета ≈ 2,5 кг на м² на мм стекла (стёкла — нечётные слои формулы; триплекс 33.1 — 3+3). */
function glassKg(f) {
  const layers = String(f.formula || '').split(/[-x×]/).filter((x, i) => i % 2 === 0);
  const t = layers.reduce((s, x) => { const tr = x.match(/^(\d)(\d)\.\d/); return s + (tr ? +tr[1] + +tr[2] : parseFloat(x) || 0); }, 0);
  return t && f.area ? Math.round(t * 2.5 * f.area * 10) / 10 : null;
}

/** Эскиз изделия для этикетки: контур рамы, импосты, створки со знаком открывания; подсветка стороны или ячейки. */
const LabelSketch = {
  name: 'LabelSketch',
  props: { g: { type: Object, required: true }, hl: { type: Object, default: null } },
  computed: {
    W() { return Number(this.g.width) || 1000; },
    H() { return Number(this.g.height) || 1000; },
    pad() { return Math.max(this.W, this.H) * 0.03; },
    th() { return Math.max(this.W, this.H) * 0.075; }, // толщина подсветки
    frames() { return this.g.frames?.length ? this.g.frames : [{ x: 0, y: 0, w: this.W, h: this.H, frame_h: 60 }]; },
    sashes() {
      return (this.g.cells || []).filter((c) => c.sash).map((c) => {
        const s = c.sash, x0 = s.x, y0 = s.y, x1 = s.x + s.w, y1 = s.y + s.h, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, t = c.type || '';
        const lines = [];
        const right = t.endsWith('_r'), left = t.endsWith('_l');
        if (t.startsWith('slide')) lines.push(right ? `M${x0 + s.w * 0.2} ${ym}H${x1 - s.w * 0.2}m${-s.w * 0.1} ${-s.w * 0.07}l${s.w * 0.1} ${s.w * 0.07}l${-s.w * 0.1} ${s.w * 0.07}`
          : `M${x1 - s.w * 0.2} ${ym}H${x0 + s.w * 0.2}m${s.w * 0.1} ${-s.w * 0.07}l${-s.w * 0.1} ${s.w * 0.07}l${s.w * 0.1} ${s.w * 0.07}`);
        else {
          if (right) lines.push(`M${x1} ${y0}L${x0} ${ym}L${x1} ${y1}`);
          if (left) lines.push(`M${x0} ${y0}L${x1} ${ym}L${x0} ${y1}`);
          if (t === 'tilt' || t.startsWith('tilt_turn')) lines.push(`M${x0} ${y1}L${xm} ${y0}L${x1} ${y1}`);
        }
        return { key: c.path, n: s.n, x: x0, y: y0, w: s.w, h: s.h, lines };
      });
    },
    mullions() {
      return (this.g.mullions || []).map((m) => {
        const t = Math.max(Number(m.t) || 70, 40);
        return m.dir === 'v' ? { dir: 'v', x: m.x1 - t / 2, y: m.y1, w: t, h: m.y2 - m.y1 } : { dir: 'h', x: m.x1, y: m.y1 - t / 2, w: m.x2 - m.x1, h: t };
      });
    },
    marks() {
      const h = this.hl;
      if (!h) return [];
      const th = this.th, bar = (r, side) => ({ верх: { x: r.x, y: r.y, w: r.w, h: th }, низ: { x: r.x, y: r.y + r.h - th, w: r.w, h: th },
        лево: { x: r.x, y: r.y, w: th, h: r.h }, право: { x: r.x + r.w - th, y: r.y, w: th, h: r.h } })[side];
      if (h.kind === 'frame') return this.frames.map((f) => bar(f, h.side));
      if (h.kind === 'sash') { const s = this.sashes.find((x) => x.n === h.n) || this.sashes[0]; return s ? [bar(s, h.side)] : []; }
      if (h.kind === 'mullion') return this.mullions.filter((m) => !h.dir || m.dir === h.dir).map((m) => (m.dir === 'v' ? { ...m, x: m.x + m.w / 2 - th / 2, w: th } : { ...m, y: m.y + m.h / 2 - th / 2, h: th }));
      return [];
    },
    cell() {
      if (this.hl?.kind !== 'cell') return null;
      const c = (this.g.cells || []).find((x) => x.path === this.hl.path);
      const r = c?.light?.w ? c.light : c;
      return r ? { x: r.x, y: r.y, width: r.w, height: r.h } : null;
    },
  },
  template: `
    <svg class="lb-sk" :viewBox="(-pad) + ' ' + (-pad) + ' ' + (W + 2 * pad) + ' ' + (H + 2 * pad)" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect v-if="cell" v-bind="cell" fill="#000" fill-opacity=".22"/>
      <template v-for="(f, i) in frames" :key="'f' + i">
        <rect :x="f.x" :y="f.y" :width="f.w" :height="f.h" fill="none" stroke="#000" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
        <rect :x="f.x + (f.frame_h || 60)" :y="f.y + (f.frame_h || 60)" :width="Math.max(0, f.w - 2 * (f.frame_h || 60))" :height="Math.max(0, f.h - 2 * (f.frame_h || 60))"
              fill="none" stroke="#000" stroke-width=".8" vector-effect="non-scaling-stroke"/>
      </template>
      <rect v-for="(m, i) in mullions" :key="'m' + i" :x="m.x" :y="m.y" :width="m.w" :height="m.h" fill="#fff" stroke="#000" stroke-width=".8" vector-effect="non-scaling-stroke"/>
      <template v-for="s in sashes" :key="s.key">
        <rect :x="s.x" :y="s.y" :width="s.w" :height="s.h" fill="none" stroke="#000" stroke-width="1" vector-effect="non-scaling-stroke"/>
        <path v-for="(d, i) in s.lines" :key="i" :d="d" fill="none" stroke="#000" stroke-width=".7" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/>
      </template>
      <rect v-for="(r, i) in marks" :key="'h' + i" :x="r.x" :y="r.y" :width="r.w" :height="r.h" fill="#000"/>
    </svg>`,
};

/** Одна этикетка (экран и печать — одна разметка). */
const LabelCard = {
  name: 'LabelCard',
  components: { Barcode, LabelSketch },
  props: { x: { type: Object, required: true }, cls: { type: Array, default: () => [] }, barcode: Boolean, small: Boolean, jobNo: { type: String, default: '' },
    at: { type: Object, default: null } }, // дата и время печати {text, short}; нет — просмотр на экране
  computed: {
    // Внизу справа (видно и на 58×40): на печатной копии — момент печати, в просмотре — серая заготовка того же места
    dt() { return this.at ? (this.small ? this.at.short : this.at.text) : (this.small ? 'дд.мм.гг чч:мм' : 'дд.мм.гггг чч:мм'); },
  },
  template: `
    <div class="lb" :class="[cls, 'lb--' + x.kind, {'lb--has-cart':x.cart}]">
          <template v-if="x.kind === 'piece'">
            <div class="lb__no" :class="{'lb__no--cart':x.cart}" :title="x.cart ? 'Тележка и ячейка' : 'Порядок реза'">{{ x.cart || x.no || '·' }}</div>
            <div class="lb__top"><b>{{ x.mark }}</b> · {{ x.elem }}<span class="lb__sp"></span>{{ x.size }}</div>
            <div class="lb__sub"><span>{{ x.client }} · {{ jobNo }}</span><span>{{ x.color }}</span></div>
            <div class="lb__body"><label-sketch :g="x.g" :hl="x.hl"/>
              <div class="lb__main">
                <div class="lb__l1"><span class="lb__sku">{{ x.sku }}</span><b class="lb__big">{{ x.len }}</b></div>
                <div class="lb__l2"><span v-if="x.side" class="lb__side">{{ x.side }}</span><span class="lb__sm">{{ x.angle }}<br>{{ x.name }}</span></div>
                <div class="lb__sm lb__opt">{{ x.info }}</div>
              </div></div>
            <div class="lb__foot"><barcode v-if="barcode" :value="x.code" :height="small ? 5 : 6" :module="small ? 0.22 : 0.3"/><span class="lb__fr">{{ x.cut }}<span class="lb__x"><br>{{ x.reinf }}</span><span class="lb__dt" :class="{ 'is-ph': !at }">Печать: <b>{{ dt }}</b></span></span></div>
          </template>
          <template v-else-if="x.kind === 'glass'">
            <div class="lb__no">{{ x.no }}</div>
            <div class="lb__top"><b>{{ x.mark }}</b> · {{ x.cell || (x.panel ? 'панель' : 'стеклопакет') }}<span class="lb__sp"></span>{{ jobNo }}</div>
            <div class="lb__sub"><span>{{ x.client }}<template v-if="x.address"> · {{ x.address }}</template></span></div>
            <div class="lb__body"><label-sketch :g="x.g" :hl="{ kind: 'cell', path: x.hl.path }"/>
              <div class="lb__main">
                <b class="lb__big">{{ x.size }}</b>
                <div class="lb__f2">{{ x.formula }}</div>
                <div class="lb__sm"><span v-for="o in x.opts" :key="o" class="lb__inv">{{ o }}</span> {{ x.name }}</div>
                <div class="lb__sm lb__opt">{{ x.area }} м²<template v-if="x.kg"> · <b>≈ {{ x.kg }} кг</b></template></div>
              </div></div>
            <div class="lb__foot"><barcode v-if="barcode" :value="x.code" :height="small ? 5 : 6" :module="small ? 0.22 : 0.3"/><span class="lb__fr">↑ ВЕРХ<br>не класть плашмя на угол<span class="lb__dt" :class="{ 'is-ph': !at }">Печать: <b>{{ dt }}</b></span></span></div>
          </template>
          <template v-else-if="x.kind === 'product'">
            <div class="lb__no">{{ x.no }}</div>
            <div class="lb__top lb__top--client"><b>{{ x.client || 'Без клиента' }}</b></div>
            <div class="lb__sub"><span>{{ [x.address, x.phone].filter(Boolean).join(' · ') }}</span></div>
            <div class="lb__body"><label-sketch :g="x.g"/>
              <div class="lb__main">
                <b class="lb__big">{{ x.size }}</b>
                <div class="lb__f2">Заказ {{ x.order }}<template v-if="x.pos"> · поз. {{ x.pos }}</template></div>
                <div class="lb__sm">{{ x.name }} · {{ x.system }}</div>
                <div class="lb__sm lb__opt">{{ x.info }}</div>
                <div class="lb__sm" v-if="x.kg || x.install || x.pack"><span v-if="x.pack" class="lb__inv">{{ x.pack }}</span><template v-if="x.install">монтаж <b>{{ x.install }}</b></template><template v-if="x.kg && x.install"> · </template><b v-if="x.kg">≈ {{ x.kg }} кг</b></div>
              </div></div>
            <div class="lb__foot"><barcode v-if="barcode" :value="x.code" :height="small ? 5 : 6" :module="small ? 0.22 : 0.3"/><span class="lb__fr">↑ ВЕРХ · {{ jobNo }}<br>ОТК ______<span class="lb__dt" :class="{ 'is-ph': !at }">Готово: <b>{{ dt }}</b></span></span></div>
          </template>
          <template v-else>
            <div class="lb__no lb__no--t" v-if="x.paired">ПАРЫ</div>
            <div class="lb__top"><b>{{ x.sku }}</b><template v-if="x.color"> · {{ x.color }}</template></div>
            <div class="lb__name">{{ x.name }}</div>
            <div class="lb__rows">
              <div><span>Хлыстов: <b>{{ x.whips }}</b> × {{ x.whip }} мм</span><span>Отрезков: <b>{{ x.pieces }}</b></span></div>
              <div><span>Изделий: <b>{{ x.items }}</b> · заказы {{ x.orders }}</span><span>Остатков: <b>{{ x.rem }}</b></span></div>
              <div class="lb__sm lb__opt"><span>{{ x.group }}</span><span>пила {{ x.kerf }} мм</span></div>
            </div>
            <div class="lb__foot"><barcode v-if="barcode" :value="x.code" :height="small ? 5 : 6" :module="small ? 0.22 : 0.3"/><span class="lb__fr"><b>{{ jobNo }}</b><br>участок: резка<span class="lb__dt" :class="{ 'is-ph': !at }">Печать: <b>{{ dt }}</b></span></span></div>
          </template>
    </div>`,
};

export default {
  name: 'JobLabels',
  components: { LabelCard, Barcode },
  setup() {
    const ctx = inject('jobLabels');
    const { job, sheets, cartPlan, labelCart } = ctx;
    const saved = read();
    const kind = ref(KINDS.some((k) => k.k === saved.kind) ? saved.kind : 'piece');
    const size = ref(SIZES.some((s) => s.k === saved.size) ? saved.size : '100x50');
    const barcode = ref(saved.barcode !== false);
    const sets = ref(Array.isArray(saved.sets) ? saved.sets : ['bead','reinf']);
    const order = ref(saved.order === 'product' ? 'product' : 'cut');
    const only = ref(''); // одно изделие (марка) — перепечатать
    const all = ref(false);
    const cartOnly = ref('');
    const cartChoices = computed(() => Object.values(cartPlan?.value?.types || {}).flatMap(t=>Array.from({length:t.carts},(_,i)=>t.prefix+String(i+1).padStart(2,'0'))));
    watch(cartChoices,choices=>{if(cartOnly.value&&!choices.includes(cartOnly.value))cartOnly.value='';});
    watch(()=>labelCart?.value,code=>{if(code){kind.value='piece';only.value='';cartOnly.value=code;all.value=false;labelCart.value='';}},{immediate:true});
    const SHOW = 24;
    function save() {
      try { localStorage.setItem(KEY, JSON.stringify({ kind: kind.value, size: size.value, barcode: barcode.value, sets: sets.value, order: order.value })); } catch (e) { /* приватный режим */ }
    }
    const sz = computed(() => SIZES.find((s) => s.k === size.value));
    const toggleSet = (k) => { sets.value = sets.value.includes(k) ? sets.value.filter((x) => x !== k) : [...sets.value, k]; save(); };

    const products = computed(() => sheets.value?.products || []);
    const jobNo = computed(() => job.value?.number || '');
    const jobId = computed(() => job.value?.id || 0);
    const color = (p) => String(p.description?.color || '').replace(/\s*\(.*\)$/, '');

    // ----- Отрезки профиля: из изделий; номер хлыста и порядок реза — из раскроя профиля задания -----
    const pieces = computed(() => {
      const list = [];
      const pool = new Map();
      products.value.forEach((p) => {
        const reinf = {};
        p.bars.forEach((b) => { if (b.reinf && !reinf[b.role]) reinf[b.role] = b; });
        p.instances.forEach((inst, k) => {
          p.bars.forEach((b, bi) => {
            const x = { p, inst, k: k + 1, b, bi, set: setOf(b.role || ''), cut: null, reinf: reinf[REINF[b.role]] || null };
            list.push(x);
            const key = `${b.sku}|${Number(b.len).toFixed(1)}|${b.angle}|${inst}`;
            if (!pool.has(key)) pool.set(key, []);
            pool.get(key).push(x);
          });
        });
      });
      const ordered = [];
      const c = sheets.value?.cutting;
      const arts = [...(c?.articles || []).map((a) => [a, false]), ...(c?.from_remnants || []).map((a) => [a, true])];
      arts.forEach(([a, rem]) => (a.bars || []).forEach((bar, bi) => (bar.pieces || []).forEach((pc, j) => {
        const marks = String(pc.mark || '').split(' + ');
        for (let n = 0; n < (pc.pair || 1); n++) {
          const arr = pool.get(`${a.sku}|${Number(pc.len).toFixed(1)}|${pc.angle}|${marks[n] ?? marks[0]}`);
          if (!arr?.length) continue;
          const i = Math.max(0, n === 0 ? arr.findIndex((x) => x.b.label === pc.label) : -1);
          const x = arr.splice(i, 1)[0];
          x.cut = { whip: rem ? 'ост.' : String(bar.n ?? bi + 1), seq: j + 1, of: bar.pieces.length, pair: (bar.count || 1) > 1 };
          ordered.push(x);
        }
      })));
      const rest = list.filter((x) => !x.cut);
      return order.value === 'cut' ? [...ordered, ...rest] : list;
    });
    const pieceItems = computed(() => pieces.value.filter((x) => (cartOnly.value ? cartPlan?.value?.byPiece.get(pieceKey(x.inst,x.bi))?.address.startsWith(cartOnly.value+'-') : (x.set === 'profile' || sets.value.includes(x.set))) && (!only.value || x.p.mark === only.value))
      .map((x) => {
        const { p, b } = x;
        return {
          id: `p${x.inst}-${x.bi}`, kind: 'piece', cart: cartPlan?.value?.byPiece.get(pieceKey(x.inst,x.bi))?.address || '', g: p.geometry, hl: hlOf(b), mk: x.inst,
          mark: shortMark(x.inst), elem: b.role === 'sash' ? (b.label.match(/Створка \d+/) || [ROLE_T.sash])[0] : ROLE_T[b.role] || b.name,
          size: `${p.geometry.width}×${p.geometry.height}`, client: p.client || '', color: color(p),
          sku: b.sku, len: mm(b.len), side: sideOf(b), angle: angleT(b.angle), name: b.name,
          info: [p.description?.glass, (p.sashes || []).length ? p.sashes.map((s) => s.label).join(', ') : ''].filter(Boolean).join(' · '),
          no: x.cut ? x.cut.seq : '', cut: x.cut ? `${x.cut.whip === 'ост.' ? 'из остатка' : (x.cut.pair ? 'хлысты ' : 'хлыст ') + x.cut.whip} · ${x.cut.seq} из ${x.cut.of}` : '',
          reinf: x.reinf ? `арм.: ${x.reinf.sku}` : '',
          code: ascii(`P${jobId.value}-${p.item_id}-${x.k}-${x.bi + 1}`),
        };
      }));

    // ----- Стеклопакеты: по ячейкам каждого экземпляра изделия -----
    const glassItems = computed(() => {
      const out = [];
      products.value.filter((p) => !only.value || p.mark === only.value).forEach((p) => p.instances.forEach((inst, k) => (p.fills || []).forEach((f, i) => {
        out.push({
          id: `g${inst}-${i}`, kind: 'glass', g: p.geometry, hl: { kind: 'cell', path: f.cell }, mk: inst,
          mark: shortMark(inst), cell: f.cell ? 'ячейка ' + f.cell + (f.part ? '.' + f.part : '') : '', client: p.client || '', address: p.address || '',
          no: `${i + 1}/${p.fills.length}`, size: `${mm(f.w)} × ${mm(f.h)}`, formula: f.formula + (f.thickness ? ` · ${f.thickness} мм` : ''),
          name: f.name || '', opts: f.opts || [], area: fmt(f.area, 2), kg: fmt(glassKg(f), 1), panel: f.kind === 'panel',
          code: ascii(`G${jobId.value}-${p.item_id}-${k + 1}-${i + 1}`),
        });
      })));
      return out;
    });

    // ----- Изделия: на раму перед отгрузкой -----
    const productItems = computed(() => {
      const out = [];
      const total = products.value.reduce((s, p) => s + p.instances.length, 0);
      let n = 0;
      products.value.forEach((p) => p.instances.forEach((inst, k) => {
        n++;
        if (only.value && p.mark !== only.value) return;
        const d = p.description || {};
        out.push({
          id: `w${inst}`, kind: 'product', mk: inst, g: p.geometry, client: p.client || '', phone: p.phone || '', address: p.address || '',
          no: `${n}/${total}`, size: `${p.geometry.width} × ${p.geometry.height}`, order: p.order_number, pos: shortMark(inst).split('/')[1] || '',
          name: p.name, system: [String(d.system || '').split(',')[0], color(p)].filter(Boolean).join(' · '),
          info: [d.glass, d.hardware, d.opening].filter(Boolean).join(' · '),
          kg: p.weight ? fmt(p.weight, 0) : '', install: ddmm(p.install_date),
          // Упаковка заказа дилера: только когда отмечено «растахозить» / «запакетить»
          pack: [+p.glaze_sash === 1 && 'РАСТАХ.', +p.glaze_fixed === 1 && 'ЗАПАК.'].filter(Boolean).join(' · '),
          code: ascii(`W${p.item_id}-${k + 1}`),
        });
      }));
      return out;
    });

    // ----- Пачки профиля: артикул раскроя целиком (хлысты, отрезки, для каких заказов) -----
    const bundleItems = computed(() => {
      const c = sheets.value?.cutting;
      return (c?.articles || []).filter((a) => setOf(a.role || '') === 'profile' || sets.value.includes(setOf(a.role || ''))).map((a, i) => {
        const marks = new Set();
        (a.bars || []).forEach((b) => (b.pieces || []).forEach((pc) => String(pc.mark || '').split(' + ').forEach((m) => marks.add(m))));
        const orders = [...new Set([...marks].map((m) => shortMark(m.split('/')[0])))];
        return {
          id: 'b' + i, kind: 'bundle', mk: [...marks], sku: a.sku, color: a.color || '', name: a.name, paired: a.paired, group: a.group,
          whips: a.whips, whip: mm(a.whip), pieces: a.pieces, items: [...new Set([...marks].map((m) => m.split('#')[0]))].length, orders: orders.join(', '),
          rem: (a.bars || []).reduce((s, b) => s + (b.remnant ? b.count || 1 : 0), 0), kerf: fmt(a.kerf, a.kerf % 1 ? 1 : 0),
          code: ascii(`B${jobId.value}-${i + 1}`),
        };
      });
    });

    const items = computed(() => ({ piece: pieceItems, glass: glassItems, product: productItems, bundle: bundleItems })[kind.value].value);
    const diagnostic=ref(false),proof=ref(null),reader=ref(null);
    function toggleProof(){
      diagnostic.value=!diagnostic.value;
      last.value=null;scan.value='';
      nextTick(()=>reader.value?.focus());
    }
    function printProof(){
      if(!diagnostic.value||!proof.value)return;
      const frame=document.createElement('iframe');
      frame.style.cssText='position:fixed;width:1px;height:1px;bottom:0;left:0;border:none';
      document.body.appendChild(frame);
      const doc=frame.contentDocument,css=doc.createElement('style');
      css.textContent='@page{size:58mm 40mm;margin:0}body{margin:0;font:10pt Arial}article{width:58mm;height:39mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2mm}span,svg{display:block;text-align:center}div{width:40mm;height:1mm;background:black;print-color-adjust:exact;border-top:.4mm solid black}';
      doc.title='Проверка принтера 58 × 40 мм';
      doc.head.appendChild(css);doc.body.appendChild(proof.value.cloneNode(true));
      frame.contentWindow.onafterprint=()=>frame.remove();
      try{frame.contentWindow.print()}finally{setTimeout(()=>frame.remove(),120000)}
    }
    const scan=ref(''),seen=ref(new Set()),last=ref(null),missing=ref(false);
    const index=computed(()=>new Map(items.value.map(r=>[r.code,r])));
    const unchecked=computed(()=>items.value.filter(x=>!seen.value.has(x.code)));
    const resetScan=()=>{diagnostic.value=false;scan.value='';seen.value.clear();last.value=null;missing.value=false};
    watch([jobId,kind,only,sets,cartOnly,sheets],resetScan,{deep:false});
    function verify(){
      if(!scan.value.trim())return;
      if(diagnostic.value){
        const code=codeOf(scan.value),ok=code===scannerSample;
        last.value={code,ok,message:ok?'Тестовый код прочитан верно':'Режим проверки. Ожидается '+scannerSample};
        scan.value='';
        return;
      }
      if(index.value.size!==items.value.length){last.value={message:'Найдены одинаковые коды в задании. Уточните список изделий.'};return}
      last.value=checkCode(index.value,seen.value,scan.value);
      if(last.value.ok)seen.value.add(last.value.code);
      scan.value='';
    }
    const counts = computed(() => ({ piece: pieceItems.value.length, glass: glassItems.value.length, product: productItems.value.length, bundle: bundleItems.value.length }));
    const shown = computed(() => (all.value ? items.value : items.value.slice(0, SHOW)));
    const marksList = computed(() => products.value.map((p) => ({ k: p.mark, t: `${shortMark(p.mark)} · ${p.name} · ${p.geometry.width}×${p.geometry.height}` })));
    const hasCut = computed(() => !!sheets.value?.cutting?.articles?.length);

    // ----- Печать: этикетки — в корень страницы, остальное скрыто; каждая этикетка — своя страница нужного размера -----
    const printing = ref(false);
    const stamp = ref(null); // дата и время печати на этикетках: {text: '17.12.2026 23:15', short: '17.12.26 23:15'}
    const waiting = ref(false);
    let off = null;
    async function print() {
      if (diagnostic.value || !items.value.length || waiting.value) return;
      // Момент печати — по часам сервера в часовом поясе программы (и запись в историю заказов);
      // нет ответа за 1,5 с или ошибка — по часам этого устройства: печать не ждёт и не отменяется
      waiting.value = true;
      const at = Date.now();
      const req = jobId.value ? api.labelsPrinted(jobId.value, { kind: kind.value, size: size.value, marks: items.value.map((x) => x.mk), at }).then((r) => r?.data, () => null) : null;
      const r = req && await Promise.race([req, new Promise((ok) => setTimeout(ok, 1500, null))]);
      stamp.value = r?.at_text ? { text: r.at_text, short: r.at_short || r.at_text } : stampOf(new Date(at));
      waiting.value = false;
      printing.value = true;
      await nextTick();
      document.body.classList.add('printing-labels');
      const done = () => {
        window.removeEventListener('afterprint', done);
        document.body.classList.remove('printing-labels');
        printing.value = false;
        off = null;
      };
      off = done;
      window.addEventListener('afterprint', done);
      setTimeout(() => window.print(), 50);
    }
    ctx.labelsPrint.fn = print;
    onUnmounted(() => { off?.(); if (ctx.labelsPrint.fn === print) ctx.labelsPrint.fn = null; });

    const style = computed(() => ({ '--lw': sz.value.w + 'mm', '--lh': sz.value.h + 'mm' }));
    const lbCls = computed(() => ['lb--' + size.value, sz.value.w < 70 ? 'lb--s' : sz.value.w < 90 ? 'lb--m' : '']);
    return { diagnostic,proof,reader,toggleProof,printProof,scannerSample,scan,last,missing,unchecked,seen,verify,resetScan,KINDS, SIZES, SETS, kind, size, barcode, sets, order, only, all, SHOW, save, toggleSet, items, shown, counts, marksList, hasCut, cartOnly, cartChoices,
      printing, print, stamp, waiting, style, lbCls, jobNo, sz };
  },
  template: `
    <div class="lbv">
      <div class="lbv__bar no-print">
        <div class="seg seg--sm" role="tablist">
          <button v-for="k in KINDS" :key="k.k" type="button" :class="{ 'is-active': kind === k.k }" @click="kind = k.k; all = false; save()">{{ k.t }} <small class="muted">{{ counts[k.k] }}</small></button>
        </div>
        <label class="lbv__f">Размер
          <select v-model="size" @change="save"><option v-for="s in SIZES" :key="s.k" :value="s.k">{{ s.t }}</option></select></label>
        <label class="lbv__f" v-if="kind !== 'bundle'">Изделие
          <select v-model="only"><option value="">все</option><option v-for="m in marksList" :key="m.k" :value="m.k">{{ m.t }}</option></select></label>
        <label v-if="kind==='piece' && cartChoices.length" class="lbv__f">Тележка
          <select v-model="cartOnly" @change="only='';all=false"><option value="">Все по материалу</option><option v-for="c in cartChoices" :key="c" :value="c">{{c}}</option></select></label>
        <label class="lbv__ck"><input type="checkbox" v-model="barcode" @change="save"> штрихкод</label>
        <button type="button" class="btn btn--sm btn--primary" :disabled="diagnostic || !items.length || waiting" @click="print">🖨 Печать этикеток ({{ items.length }})</button>
      </div>
      <div class="lbv__bar lbv__bar--2 no-print" v-if="kind === 'piece' || kind === 'bundle'">
        <span class="muted small">Кроме профиля (рама, створка, импост):</span>
        <label v-for="(t, k) in SETS" :key="k" class="lbv__ck"><input type="checkbox" :checked="sets.includes(k)" :disabled="kind==='piece' && !!cartOnly" @change="toggleSet(k)"> {{ t.toLowerCase() }}</label>
        <template v-if="kind === 'piece'">
          <span class="muted small lbv__sep">Порядок:</span>
          <div class="seg seg--xs">
            <button type="button" :class="{ 'is-active': order === 'cut' }" @click="order = 'cut'; save()" :disabled="!hasCut" :title="hasCut ? 'Как режут: хлыст за хлыстом' : 'Раскрой профиля не посчитан'">как режут</button>
            <button type="button" :class="{ 'is-active': order === 'product' }" @click="order = 'product'; save()">по изделиям</button>
          </div>
        </template>
      </div>
      <div class="wk no-print" v-if="kind!=='bundle'&&items.length">
        <div class="wb-tools"><b>Сверка штрихкодов · {{items.length-unchecked.length}} из {{items.length}}</b>
          <input ref="reader" v-model="scan" placeholder="Сканер или код + Enter" :aria-label="diagnostic?'Тестовый штрихкод':'Штрихкод детали'" @keydown.enter.prevent.stop="verify" @keydown.tab="if(scan.trim()&&!$event.shiftKey){$event.preventDefault();verify()}">
          <button type="button" class="btn btn--sm" @click="verify">Проверить</button>
          <button type="button" class="btn btn--sm" @click="missing=!missing">Не проверено · {{unchecked.length}}</button>
          <button v-if="!diagnostic" type="button" class="btn btn--sm" @click="resetScan">Сбросить</button>
          <button type="button" class="btn btn--sm" :aria-pressed="diagnostic" @click="toggleProof">{{diagnostic?'Вернуться к сверке':'Тест принтера и сканера'}}</button>
        </div>
        <div v-if="diagnostic" class="wb-tools">
          <article ref="proof" style="text-align:center"><b>ТЕСТ · 58 × 40 мм</b>
            <barcode :value="scannerSample" :module=".25" :height="9"/>
            <div style="width:40mm;border-top:.4mm solid black;margin:1mm auto"></div><small>Контрольная линия 40 мм</small>
          </article>
          <div><b>Сверка задания приостановлена</b>
            <p>Печатайте без полей в масштабе 100 %. Измерьте линию и отсканируйте код с окончанием Enter или Tab.</p>
            <button type="button" class="btn btn--sm" @click="printProof">Пробная этикетка 58 × 40</button>
            <small>Тест не попадает в историю заказа и не меняет счётчик.</small>
          </div>
        </div>
        <b v-if="last" role="status" :class="{'wk-bad':!last.ok}">{{last.code}} · {{last.message}}
          <template v-if="last.item"> · {{last.item.mark||last.item.mk}} · {{last.item.sku||last.item.formula||last.item.name}} · {{last.item.len||last.item.size}} {{last.item.cart}}</template>
        </b>
        <small>Сверка действует в текущем списке до смены фильтра или задания. Не изменяет этапы производства и склад.</small>
        <div v-if="missing" class="wk-list"><div class="wk-line" v-for="x in unchecked" :key="x.id"><b>{{x.code}}</b><span>{{x.mk}} · {{x.sku||x.name}} · {{x.len||x.size}}</span><span>{{x.cart}}</span></div></div>
      </div>
      <p class="muted small no-print lbv__hint">В окне печати выберите принтер этикеток; поля — «нет», масштаб — 100 %.
        Дата и время печати ставятся сами, когда нажмёте «Печать»; серым показано, где они будут.
        <template v-if="sz.sheet">Лист A4 — для обычного принтера: 10 этикеток на листе, режутся по пунктиру.</template></p>
      <p v-if="!items.length" class="muted no-print">Нет этикеток этого вида.</p>

      <div class="lbv__grid no-print" :style="style">
        <label-card v-for="x in shown" :key="x.id" :x="x" :cls="lbCls" :barcode="barcode" :small="sz.w < 70" :job-no="jobNo"/>
      </div>
      <p v-if="items.length > SHOW && !all" class="no-print"><button type="button" class="btn btn--ghost btn--sm" @click="all = true">Показать все ({{ items.length }})</button>
        <span class="muted small"> — в печать идут все</span></p>

      <!-- Печатная копия: в корне страницы, только на время печати -->
      <teleport to="body">
        <div v-if="printing" class="lb-print" :class="sz.sheet ? 'lb-print--a4' : 'lb-print--roll'" :style="style">
          <label-card v-for="x in items" :key="x.id" :x="x" :cls="lbCls" :barcode="barcode" :small="sz.w < 70" :job-no="jobNo" :at="stamp"/>
        </div>
      </teleport>
    </div>`,
};

