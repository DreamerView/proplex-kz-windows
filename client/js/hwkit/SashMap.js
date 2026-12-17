import { computed } from 'vue';
import { SLOT_INFO } from './icons.js';

/**
 * Створка изнутри: рама, створка, места узлов фурнитуры.
 * Режим «выбор» — по месту щёлкают, на месте — число деталей; режим «результат» (parts) — подобранные детали и цапфы.
 * Петли слева (hand L) или справа (R) — картинка зеркалится.
 */
export default {
  name: 'SashMap',
  props: {
    w: { type: Number, default: 700 }, h: { type: Number, default: 1400 },
    hand: { type: String, default: 'L' }, opening: { type: String, default: 'tilt_turn' },
    parts: { type: Array, default: null }, counts: { type: Object, default: null },
    selected: { type: String, default: '' }, hover: { type: String, default: '' },
    maxW: { type: Number, default: 230 }, maxH: { type: Number, default: 300 },
  },
  emits: ['pick', 'hover'],
  template: `
    <svg :viewBox="'0 0 ' + g.VW + ' ' + g.VH" class="hwm" :class="{ 'hwm--result': parts }">
      <rect :x="g.x0 - g.m" :y="g.y0 - g.m" :width="g.sw + 2 * g.m" :height="g.sh + 2 * g.m" rx="4" class="hwm__frame" />
      <rect :x="g.x0" :y="g.y0" :width="g.sw" :height="g.sh" rx="2" class="hwm__sash" />
      <rect :x="g.x0 + 14" :y="g.y0 + 14" :width="g.sw - 28" :height="g.sh - 28" class="hwm__glass" />
      <path :d="openPath" class="hwm__open" />
      <rect v-if="opening === 'door'" :x="mx(g.x1 - 30, 10)" :y="g.y0 + g.sh * 0.52 - 16" width="10" height="32" rx="4" class="hwm__handle" />
      <rect v-else-if="opening === 'door_passive'" :x="mx(g.x1 - 9, 9)" :y="g.y0" width="9" :height="g.sh" rx="2" class="hwm__handle" />
      <rect v-else-if="opening !== 'tilt'" :x="mx(g.x1 - 30, 10)" :y="g.y0 + g.sh / 2 - 16" width="10" height="32" rx="4" class="hwm__handle" />
      <rect v-else :x="g.x0 + g.sw / 2 - 16" :y="g.y0 + 18" width="32" height="10" rx="4" class="hwm__handle" />
      <text :x="g.x0 + g.sw / 2" :y="g.VH - 4" class="hwm__dim">FFB {{ w }}</text>
      <text :x="12" :y="g.y0 + g.sh / 2" class="hwm__dim" :transform="'rotate(-90 12 ' + (g.y0 + g.sh / 2) + ')'">FFH {{ h }}</text>

      <!-- Подобранные детали — как настоящие: стальные планки с бликом, редуктор привода, петли, ножницы, грибковые цапфы -->
      <g v-if="parts">
        <g v-for="(p, i) in drawn" :key="i" class="hwm__p" :class="['hwm__p--' + p.cls, { 'is-hl': hover === p.slot || selected === p.slot }]">
          <rect :x="p.rx" :y="p.ry" :width="p.rw" :height="p.rh" :rx="p.rr" :fill="p.fill" class="hwm__strip" />
          <path :d="p.shine" class="hwm__shine" />
          <path v-if="p.arm" :d="p.arm" class="hwm__arm" />
          <g v-if="p.box">
            <rect :x="p.box[0]" :y="p.box[1]" :width="p.box[2]" :height="p.box[3]" rx="2" fill="url(#hwSH)" class="hwm__strip" />
            <rect :x="p.box[0] + 2" :y="p.box[1] + 3" :width="p.box[2] - 4" :height="p.box[3] - 6" rx="1.4" fill="url(#hwD)" />
            <rect :x="p.box[0] + p.box[2] / 2 - 1.6" :y="p.box[1] + p.box[3] / 2 - 1.6" width="3.2" height="3.2" fill="#c8ced4" :transform="'rotate(45 ' + (p.box[0] + p.box[2] / 2) + ' ' + (p.box[1] + p.box[3] / 2) + ')'" />
          </g>
          <g v-for="(c, j) in p.cams" :key="j">
            <circle :cx="c[0] + 0.6" :cy="c[1] + 0.9" r="3.8" fill="#000" opacity=".2" />
            <circle :cx="c[0]" :cy="c[1]" r="3.8" fill="url(#hwCam)" class="hwm__cam" />
            <circle :cx="c[0]" :cy="c[1]" r="1.3" fill="#9aa3ad" />
          </g>
        </g>
      </g>

      <g v-for="z in zones" :key="z.key" class="hwm__z" :class="{ 'is-sel': selected === z.slot, 'is-hov': hover === z.slot, 'is-has': counts && counts[z.slot], 'is-empty': counts && !counts[z.slot] }"
        @click="$emit('pick', z.slot)" @mouseenter="$emit('hover', z.slot)" @mouseleave="$emit('hover', '')">
        <title>{{ SLOT_INFO[z.slot]?.name }}</title>
        <rect :x="z.x" :y="z.y" :width="z.w" :height="z.h" rx="5" />
        <g v-if="counts && counts[z.slot] && z.badge">
          <circle :cx="z.bx" :cy="z.by" r="8.5" class="hwm__badge" />
          <text :x="z.bx" :y="z.by + 3.5" class="hwm__badge-t">{{ counts[z.slot] }}</text>
        </g>
      </g>
    </svg>`,
  setup(props) {
    const g = computed(() => {
      const W = Math.max(150, props.w || 700), H = Math.max(150, props.h || 1400);
      const k = Math.min(props.maxW / W, props.maxH / H);
      const sw = Math.min(props.maxW, Math.max(130, W * k)), sh = Math.min(props.maxH, Math.max(130, H * k));
      const m = 22, pad = 18;
      const x0 = pad + m, y0 = pad + m;
      return { W, H, sw, sh, m, pad, x0, y0, x1: x0 + sw, y1: y0 + sh, VW: sw + 2 * (pad + m), VH: sh + 2 * (pad + m), kx: sw / W, ky: sh / H };
    });
    const right = computed(() => props.hand === 'R');
    const door = computed(() => String(props.opening).startsWith('door'));
    const mx = (x, w = 0) => (right.value ? g.value.VW - x - w : x);

    const openPath = computed(() => {
      const { x0, y0, sw, sh } = g.value;
      const a = x0 + 14, b = y0 + 14, c = x0 + sw - 14, d = y0 + sh - 14;
      const hx = right.value ? c : a, ox = right.value ? a : c;
      const turn = 'M' + ox + ' ' + b + ' L' + hx + ' ' + (b + d) / 2 + ' L' + ox + ' ' + d;
      const tilt = 'M' + a + ' ' + b + ' L' + (a + c) / 2 + ' ' + d + ' L' + c + ' ' + b;
      return props.opening === 'turn' || door.value ? turn : props.opening === 'tilt' ? tilt : turn + ' ' + tilt;
    });

    /** Места узлов (для петель слева; справа — зеркально). */
    const zones = computed(() => {
      const { x0, y0, x1, y1, sw, sh, m } = g.value;
      const t = 18, c = 30;
      // Дверь: петли по стороне петель, замок по стороне ручки, гарнитур и цилиндр — у ручки, доводчик — вверху, порог и прочее — внизу
      const list = door.value ? [
        ['door_hinge', x0 - 11, y0 + sh * 0.06, c, sh * 0.88], ['closer', x0 + c, y0, sw - 2 * c, t],
        ['drive', x1 - t, y0 + sh * 0.1, t, sh * 0.8], ['handle', x1 - t - 34, y0 + sh * 0.38, 26, sh * 0.12],
        ['cylinder', x1 - t - 34, y0 + sh * 0.52, 26, sh * 0.08], ['extra', x0 + c, y1 - t, sw - 2 * c, t],
        ['striker', x1 + 3, y0 + sh * 0.12, m - 6, sh * 0.76],
      ] : [
        ['hinge_top', x0 - 11, y0 - 11, c, c], ['hinge_bottom', x0 - 11, y1 - c + 11, c, c],
        ['cover', x0 - m + 2, y0 + c + 2, m - 5, 26],
        ['scissors_drive', x0, y0 + c + 4, t, sh * 0.26], ['mid_press', x0, y0 + sh * 0.66, t, sh * 0.1], ['hinge_mid', x0 - 11, y0 + sh * 0.5, c, 22],
        ['scissors', x0 + c, y0, sw * 0.5, t], ['aux_drive', x0 + c + sw * 0.5 + 4, y0, Math.max(14, sw - 2 * c - sw * 0.5 - 8), t],
        ['corner', x1 - c, y0, c, c], ['corner', x1 - c, y1 - c, c, c],
        ['ext', x1 - t, y0 + c + 4, t, sh * 0.2], ['drive', x1 - t, y0 + sh * 0.34, t, sh * 0.32],
        ['handle', x1 - t - 34, y0 + sh * 0.43, 26, sh * 0.14],
        ['v_lock', x1 - t, y0 + sh * 0.68, t, sh * 0.07], ['microlift', x1 - t, y0 + sh * 0.77, t, Math.max(14, sh * 0.1)],
        ['bolt', x1 - c - sw * 0.3, y1 - t, sw * 0.3 - 4, t], ['mid_lock', x0 + c + 4, y1 - t, sw * 0.34, t],
        ['striker', x1 + 3, y0 + sh * 0.12, m - 6, sh * 0.76],
      ];
      const seen = {};
      return list.map(([slot, x, y, w, h]) => {
        const first = !seen[slot]; seen[slot] = true;
        const X = mx(x, w);
        return { key: slot + x + y, slot, x: X, y, w, h, badge: first, bx: X + w / 2, by: y + h / 2 };
      });
    });

    /** Подобранные детали: по сторонам створки с длиной и отступом, цапфы — точками. */
    const drawn = computed(() => {
      if (!props.parts) return [];
      const { x0, y0, x1, y1, kx, ky, W, H } = g.value;
      const out = [];
      const used = { handle: 0, hinge: 0, top: 0, bottom: 0 };
      // последняя деталь стороны: [от, до, держится за дальний конец] — удлинитель идёт за ней (как в расчёте)
      const tail = {};
      const sideOf = (s) => (s.startsWith('corner_') ? (s[7] === 't' ? 'top' : 'bottom') : s);
      // Угловая у петель с длиной (вертикальная угловая — привод ножниц AGB): как в расчёте — плечо L по стороне петель
      // от угла, цапфы «v:» — от угла; удлинители стороны петель идут сцепкой от конца этого плеча
      const hingeLeg = (r) => (r.side === 'corner_tp' || r.side === 'corner_bp') && +r.part_len > 0 && props.opening !== 'tilt';
      // Угловая у ручки с обоими плечами (AGB: «Длина» — плечо по стороне ручки, «Длина 2» — по верху / низу): по брусу — плечо 2,
      // по стороне ручки — второй планкой плечо 1; цапфы «h:» — на брусе, «v:» — на стороне ручки. Ножницы на створке по верху
      // рубятся до плеча верхней угловой (как в расчёте)
      const twoLegs = (r) => (r.side === 'corner_th' || r.side === 'corner_bh') && +r.part_len > 0 && +r.part_len2 > 0;
      const topLeg = Math.max(0, ...props.parts.filter((r) => twoLegs(r) && r.side === 'corner_th' && r.mount !== 'frame').map((r) => +r.part_len2));
      for (const r of props.parts) {
        if (['handle', 'cover', 'striker'].includes(r.slot) || r.mount === 'frame') continue;
        const side = r.slot === 'mid_press' || hingeLeg(r) ? 'hinge' : sideOf(r.side || 'handle');
        if (!(side in used)) continue;
        const vert = side === 'handle' || side === 'hinge';
        const L = vert ? H : W;
        const ext = r.slot === 'ext';
        const copies = ext && props.opening !== 'tilt' ? Math.max(1, Math.min(4, Math.ceil(+r.qty || 1))) : 1;
       for (let cp = 0; cp < copies; cp++) {
        let len = Math.min(L, (twoLegs(r) ? +r.part_len2 : +r.part_len) || (r.slot === 'mid_press' ? 96 : String(r.slot).startsWith('hinge') ? 70 : 140));
        if (r.slot === 'scissors' && side === 'top' && topLeg && r.part_from == null) len = Math.max(20, Math.min(len, L - topLeg));
        let from = r.part_from == null ? null : +r.part_from;
        // по низу отступ в составе — от угла ручки (как в расчёте), здесь по горизонтали отсчёт — от стороны петель
        const flipB = side === 'bottom' && !(r.side || '').startsWith('corner_');
        let high = from != null && (from < 0) !== flipB;
        if (ext && tail[side]) {
          const [lo, hi, hg] = tail[side];
          high = hg;
          from = hg ? lo - len : hi;
          if (from < 0) { len += from; from = 0; }
          len = Math.min(len, L - from);
          if (len < 20) break;
        } else if (r.slot === 'mid_press') {
          // средний прижим — ниже ручки: посередине между её высотой и нижней петлёй
          from = Math.max(20, Math.min(L - len - 20, (L / 2 + 60) / 2 - len / 2));
        } else if (hingeLeg(r)) {
          // по вертикали отсчёт — от низа: у верхнего угла плечо — от L − len до L и «держится» за верх
          high = r.side === 'corner_tp';
          from = high ? L - len : 0;
        } else if (from == null) {
          if ((r.side || '').startsWith('corner_')) from = r.side[8] === 'h' ? L - len : 0;
          else if (r.slot === 'drive' || r.slot === 'aux_drive') from = Math.max(0, (L - len) / 2);
          else if (r.slot === 'hinge_top') from = L - len;
          else if (r.slot === 'hinge_bottom') from = 0;
          else from = Math.min(used[side], Math.max(0, L - len)); // за сторону створки не выходит
        } else {
          if (from < 0) from = L - len + from;
          if (flipB) from = L - len - from;
          from = Math.max(0, Math.min(from, L - len));
        }
        used[side] = Math.min(L, Math.max(used[side], from + len));
        if (+r.part_len) tail[side] = [from, from + len, high];
        const n = out.filter((p) => p.side === side && !p.leg).length;
        const off = 7 + (n % 3) * 4;
        let a, b, c, d;
        if (vert) {
          const isHinge = side === 'hinge';
          const x = isHinge ? x0 + off : x1 - off;
          a = c = x; b = y1 - from * ky; d = y1 - (from + len) * ky;
        } else {
          // по горизонтали отсчёт — от стороны петель
          const y = side === 'top' ? y0 + off : y1 - off;
          a = x0 + from * kx; c = x0 + (from + len) * kx; b = d = y;
        }
        if (right.value) { a = g.value.VW - a; c = g.value.VW - c; }
        // Цапфы: по «Цапфы, мм» детали (мм от начала, у угла — v:/h:, у привода — g: и ±от ручки), иначе равномерно
        const cams = [];
        const q = copies > 1 ? 1 : Math.max(1, Math.round(+r.qty || 1));
        // «g:400» — привод с ручкой по центру (G2 из каталога — для справки), «+118» / «-349» — цапфа от оси ручки; иначе — мм от начала детали
        const toks = String(r.cam_pos || '').split(',').map((v) => v.trim()).filter(Boolean);
        const hp = len / 2;
        // у вертикального плеча угловой у петель — только цапфы «v:», мм от угла (у верхнего — от верха)
        const legCams = hingeLeg(r) ? toks.filter((v) => /^v:/i.test(v)).map((v) => parseFloat(v.slice(2))).map((d) => (r.side === 'corner_tp' ? len - d : d))
          : twoLegs(r) ? toks.filter((v) => /^h:/i.test(v)).map((v) => parseFloat(v.slice(2))).map((d) => len - d) : null;
        const pos = r.slot === 'mid_press' ? [len / 2] : (legCams || toks.filter((v) => !/^g:/i.test(v)).map((v) => (/^[+-]/.test(v) ? hp + parseFloat(v) : parseFloat(v.replace(/^[vh]:/i, ''))))).filter((v) => v >= 0 && v <= len);
        // цапфы — от начала детали; по низу начало — у угла ручки (как в расчёте)
        const ts = pos.length || twoLegs(r) ? pos.map((v) => (flipB ? 1 - v / len : v / len)) : Array.from({ length: +r.locks || 0 }, (_, i) => (i + 0.5) / r.locks);
        for (let k = 0; k < q; k++) for (const t of ts) cams.push([a + (c - a) * t, b + (d - b) * t]);
        const cls = String(r.slot).startsWith('hinge') || r.slot === 'mid_press' ? 'hinge' : String(r.slot).startsWith('scissors') ? 'sc' : r.slot === 'drive' ? 'drive' : 'other';
        // Планка: ширина 5, петли — 9 (корпус шарнира)
        const wd = cls === 'hinge' ? 9 : 5;
        const x = Math.min(a, c), y = Math.min(b, d), lw = Math.abs(c - a), lh = Math.abs(d - b);
        const geo = vert ? { rx: x - wd / 2, ry: y, rw: wd, rh: Math.max(wd, lh) } : { rx: x, ry: y - wd / 2, rw: Math.max(wd, lw), rh: wd };
        const shine = vert ? 'M' + (geo.rx + wd * 0.32) + ' ' + (geo.ry + 2) + 'v' + Math.max(0, geo.rh - 4) : 'M' + (geo.rx + 2) + ' ' + (geo.ry + wd * 0.3) + 'h' + Math.max(0, geo.rw - 4);
        const fill = cls === 'hinge' ? 'url(#hwKn)' : vert ? 'url(#hwSH)' : 'url(#hwSV)';
        // Привод — редуктор под ручку посередине; ножницы — рычаг от петли вниз по диагонали
        const box = cls === 'drive' && vert ? [geo.rx - 2.5, (b + d) / 2 - 9, wd + 5, 18] : null;
        let arm = null;
        if (cls === 'sc' && !vert) {
          const hx = right.value ? Math.max(a, c) : Math.min(a, c), dir = right.value ? -1 : 1;
          arm = 'M' + (hx + dir * 6) + ' ' + b + 'L' + (hx + dir * lw * 0.55) + ' ' + (b + Math.min(28, lw * 0.3));
        }
        out.push({ side, slot: r.slot, cams, cls, ...geo, rr: wd / 2, shine, fill, box, arm });
        if (twoLegs(r)) {
          // плечо по стороне ручки — от угла (верхняя — вниз от верха, нижняя — вверх от низа), цапфы «v:» — мм от угла
          const vl = Math.min(H, +r.part_len), top = r.side === 'corner_th';
          let vx = x1 - 7; if (right.value) vx = g.value.VW - vx;
          const vy0 = top ? y0 + 7 : y1 - 7 - vl * ky, vh = vl * ky;
          const vc = toks.filter((v) => /^v:/i.test(v)).map((v) => parseFloat(v.slice(2))).filter((d) => d >= 0 && d <= vl)
            .map((d) => [vx, top ? y0 + 7 + d * ky : y1 - 7 - d * ky]);
          out.push({ side: 'handle', leg: true, slot: r.slot, cams: vc, cls: 'other', rx: vx - 2.5, ry: vy0, rw: 5, rh: Math.max(5, vh), rr: 2.5,
            shine: 'M' + (vx - 2.5 + 1.6) + ' ' + (vy0 + 2) + 'v' + Math.max(0, vh - 4), fill: 'url(#hwSH)', box: null, arm: null });
        }
       }
      }
      return out;
    });

    return { g, mx, openPath, zones, drawn, SLOT_INFO };
  },
};
