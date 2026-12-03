import { computed } from 'vue';

/**
 * Разрез профильной системы — «как на картинке в каталоге»: рама, створка с нахлёстом, стеклопакет в фальце,
 * штапик, армирование, уплотнители. Размеры подписаны и меняются вместе с полями формы;
 * поле, которое сейчас правят (hl), подсвечивается на рисунке.
 * Сечение — поперёк профиля: слева улица, справа комната, рама снизу, стекло уходит вверх. Единицы — мм.
 */
export default {
  name: 'ProfileSection',
  props: {
    sys: { type: Object, required: true },
    /** Поле формы в фокусе: frame_h, sash_h, sash_overlap, glass_bite, glass_gap, depth_mm, glass_min, glass_max… */
    hl: { type: String, default: '' },
  },
  template: `
    <figure class="psec">
      <svg :viewBox="'-46 -8 ' + (g.W + 92) + ' ' + (g.H + 26)" class="psec__svg" role="img" :aria-label="'Разрез профиля: рама ' + g.fh + ', створка ' + g.sh + ', нахлёст ' + g.ov + ' мм'">
        <defs>
          <linearGradient id="psPvc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f3f2ee"/><stop offset="1" stop-color="#e2e0da"/></linearGradient>
          <linearGradient id="psGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfe5f5"/><stop offset=".5" stop-color="#e9f4fb"/><stop offset="1" stop-color="#bcd9ee"/></linearGradient>
          <linearGradient id="psSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#aab3bd"/><stop offset=".5" stop-color="#e3e7eb"/><stop offset="1" stop-color="#8f99a4"/></linearGradient>
          <pattern id="psWall" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="#efe9e1"/><path d="M0 0v4" stroke="#d8cfc3" stroke-width="1.2"/></pattern>
        </defs>
        <!-- Стеклопакет: стёкла и рамка -->
        <g>
          <rect :x="g.gx0" :y="Y(g.H)" :width="g.T" :height="g.H - g.gy" fill="#f4f9fd"/>
          <rect v-for="(p, i) in g.panes" :key="'p' + i" :x="p.x" :y="Y(g.H)" :width="p.w" :height="g.H - g.gy" fill="url(#psGlass)" stroke="#7ea6c4" stroke-width=".35"/>
          <rect v-for="(f, i) in g.frames" :key="'f' + i" :x="f.x + .4" :y="Y(g.gy + 9)" :width="f.w - .8" height="7" rx=".8" fill="#b6bec7" stroke="#8a94a0" stroke-width=".3"/>
          <rect :x="g.gx0" :y="Y(g.gy + 1.6)" :width="g.T" height="1.6" fill="#3d434a" opacity=".55"/>
        </g>
        <!-- Рама -->
        <path :d="g.frame" fill="url(#psPvc)" stroke="#9c968c" stroke-width=".55" stroke-linejoin="round"/>
        <path :d="g.frameWalls" fill="none" stroke="#c9c4ba" stroke-width=".45"/>
        <rect :x="g.rf.x" :y="Y(g.rf.y + g.rf.h)" :width="g.rf.w" :height="g.rf.h" fill="none" stroke="url(#psSteel)" stroke-width="1.6" rx=".6"/>
        <!-- Створка -->
        <path :d="g.sash" fill="url(#psPvc)" stroke="#9c968c" stroke-width=".55" stroke-linejoin="round"/>
        <path :d="g.sashWalls" fill="none" stroke="#c9c4ba" stroke-width=".45"/>
        <rect :x="g.rs.x" :y="Y(g.rs.y + g.rs.h)" :width="g.rs.w" :height="g.rs.h" fill="none" stroke="url(#psSteel)" stroke-width="1.6" rx=".6"/>
        <!-- Штапик -->
        <path :d="g.bead" fill="url(#psPvc)" stroke="#9c968c" stroke-width=".5" stroke-linejoin="round"/>
        <!-- Уплотнители -->
        <rect v-for="(s, i) in g.seals" :key="'s' + i" :x="s.x" :y="Y(s.y + s.h)" :width="s.w" :height="s.h" rx=".7" fill="#2f3439"/>
        <!-- Стена условно -->
        <rect :x="-14" :y="Y(g.fh * .55)" width="12" :height="g.fh * .55" fill="url(#psWall)" opacity=".8"/>

        <!-- Размеры -->
        <g class="psec__dim" :class="{ 'is-hl': hl === 'frame_h' }">
          <path :d="'M-24 ' + Y(0) + 'V' + Y(g.fh) + 'M-27 ' + Y(0) + 'h6M-27 ' + Y(g.fh) + 'h6'"/>
          <text :x="-26" :y="Y(g.fh / 2)" :transform="'rotate(-90 -26 ' + Y(g.fh / 2) + ')'" text-anchor="middle">рама {{ g.fh }}</text>
        </g>
        <g class="psec__dim" :class="{ 'is-hl': hl === 'sash_overlap' }">
          <path :d="'M-6 ' + Y(g.sy0) + 'H' + g.sx0 + 'M-6 ' + Y(g.fh) + 'H0'" class="psec__ext"/>
          <path :d="'M-9 ' + Y(g.sy0) + 'V' + Y(g.fh) + 'M-12 ' + Y(g.sy0) + 'h6M-12 ' + Y(g.fh) + 'h6'"/>
          <text :x="-38" :y="Y(g.sy0 + g.ov / 2) + 1.4" text-anchor="start">нахлёст {{ g.ov }}</text>
        </g>
        <g class="psec__dim" :class="{ 'is-hl': hl === 'sash_h' }">
          <path :d="'M' + (g.W + 10) + ' ' + Y(g.sy0) + 'V' + Y(g.sy1) + 'M' + (g.W + 7) + ' ' + Y(g.sy0) + 'h6M' + (g.W + 7) + ' ' + Y(g.sy1) + 'h6'"/>
          <path :d="'M' + g.sx1 + ' ' + Y(g.sy0) + 'H' + (g.W + 13) + 'M' + g.sx1 + ' ' + Y(g.sy1) + 'H' + (g.W + 13)" class="psec__ext"/>
          <text :x="g.W + 12" :y="Y((g.sy0 + g.sy1) / 2)" :transform="'rotate(-90 ' + (g.W + 12) + ' ' + Y((g.sy0 + g.sy1) / 2) + ')'" text-anchor="middle">створка {{ g.sh }}</text>
        </g>
        <g class="psec__dim" :class="{ 'is-hl': hl === 'glass_bite' || hl === 'glass_gap' }">
          <path :d="'M' + (g.W + 24) + ' ' + Y(g.gy) + 'V' + Y(g.sy1) + 'M' + (g.W + 21) + ' ' + Y(g.gy) + 'h6M' + (g.W + 21) + ' ' + Y(g.sy1) + 'h6'"/>
          <path :d="'M' + g.gx1 + ' ' + Y(g.gy) + 'H' + (g.W + 27)" class="psec__ext"/>
          <text :x="g.W + 29" :y="Y((g.gy + g.sy1) / 2) + 1.4">заход {{ g.bite }}<tspan v-if="g.gap" :x="g.W + 29" dy="4.6">зазор {{ g.gap }}</tspan></text>
        </g>
        <g class="psec__dim" :class="{ 'is-hl': hl === 'glass_min' || hl === 'glass_max' }">
          <path :d="'M' + g.gx0 + ' ' + Y(g.H - 6) + 'H' + g.gx1 + 'M' + g.gx0 + ' ' + Y(g.H - 3) + 'v-6M' + g.gx1 + ' ' + Y(g.H - 3) + 'v-6'"/>
          <text :x="(g.gx0 + g.gx1) / 2" :y="Y(g.H - 1.5)" text-anchor="middle">стеклопакет {{ g.gmin }}–{{ g.gmax }}</text>
        </g>
        <g class="psec__dim" :class="{ 'is-hl': hl === 'depth_mm' }">
          <path :d="'M0 ' + (Y(0) + 7) + 'H' + g.D + 'M0 ' + (Y(0) + 4) + 'v6M' + g.D + ' ' + (Y(0) + 4) + 'v6'"/>
          <text :x="g.D / 2" :y="Y(0) + 13.5" text-anchor="middle">глубина {{ g.D }}</text>
        </g>
        <text class="psec__side" :x="-44" :y="Y(g.H) + 4">улица</text>
        <text class="psec__side" :x="g.W + 46" :y="Y(g.H) + 4" text-anchor="end">комната</text>
      </svg>
      <figcaption class="psec__cap">
        <span><i class="psec__k psec__k--pvc"></i>профиль</span><span><i class="psec__k psec__k--st"></i>армирование</span>
        <span><i class="psec__k psec__k--gl"></i>стеклопакет</span><span><i class="psec__k psec__k--seal"></i>уплотнитель</span>
      </figcaption>
    </figure>
  `,
  setup(props) {
    const num = (v, d) => (Number.isFinite(+v) && +v > 0 ? +v : d);
    const g = computed(() => {
      const s = props.sys;
      const D = Math.min(100, Math.max(40, num(s.depth_mm, 58)));
      const fh = Math.min(140, Math.max(30, num(s.frame_h, 63)));
      const sh = Math.min(160, Math.max(30, num(s.sash_h, 77)));
      const ov = Math.min(20, Math.max(0, +s.sash_overlap || 0));
      const bite = Math.min(30, Math.max(4, num(s.glass_bite, 15)));
      const gap = Math.max(0, +s.glass_gap || 0);
      const gmin = num(s.glass_min, 4), gmax = num(s.glass_max, 32);
      // Створка: чуть утоплена от улицы, выступает в комнату на 3 мм
      const sx0 = D * 0.2, sx1 = D + 3;
      const lip = 5.5, beadW = Math.max(8, D * 0.17);
      const T = Math.max(4, Math.min(Math.min(32, gmax), sx1 - sx0 - lip - beadW - 2));
      const gx0 = sx0 + lip + 1.2, gx1 = gx0 + T;
      const sy0 = fh - ov, sy1 = sy0 + sh;
      const floor = sy1 - bite - gap; // дно фальца створки
      const gy = floor + gap; // низ стеклопакета
      const H = sy1 + 34;
      const W = Math.max(D, sx1);
      // Рама: наружная губа во всю высоту, внутренняя часть ниже — на ней лежит створка
      const lipW = D * 0.17;
      const shelf = sy0 - 2;
      const frame = ['M0', 0, 'H', D, 'V', shelf, 'H', lipW + 1.5, 'V', fh, 'H', 0, 'Z'].join(' ');
      const frameWalls = 'M' + lipW + ' 0V' + shelf + 'M' + (D * 0.5) + ' 0V' + shelf + 'M' + (D * 0.78) + ' 0V' + shelf + 'M' + lipW + ' ' + (shelf * 0.62) + 'H' + D;
      const sash = ['M' + sx0, sy0, 'H', sx1, 'V', floor, 'H', gx0 - 1.2, 'V', sy1, 'H', sx0, 'Z'].join(' ');
      const sashWalls = 'M' + (sx0 + (sx1 - sx0) * 0.3) + ' ' + sy0 + 'V' + floor + 'M' + (sx0 + (sx1 - sx0) * 0.66) + ' ' + sy0 + 'V' + floor + 'M' + sx0 + ' ' + (sy0 + (floor - sy0) * 0.45) + 'H' + sx1;
      const bx0 = gx1 + 1.6;
      const bead = ['M' + bx0, floor, 'H', sx1, 'V', floor + bite * 0.55, 'Q', sx1, sy1 + 2, bx0 + 2, sy1 + 2, 'H', bx0, 'Z'].join(' ');
      // В пути SVG — y вниз: переворачиваем все высоты
      const flip = (d) => d.replace(/([MHVLQZ])\s*([^MHVLQZ]*)/g, (m, cmd, args) => {
        const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
        if (cmd === 'V') return 'V' + n.map((v) => H - v).join(' ') + ' ';
        if (cmd === 'H' || cmd === 'Z') return cmd + n.join(' ') + ' ';
        const out = [];
        for (let i = 0; i < n.length; i += 2) out.push(n[i], H - n[i + 1]);
        return cmd + out.join(' ') + ' ';
      });
      // Стёкла и рамки по формуле толщины: 4-10-4-10-4 при 32 мм, иначе одна камера
      const parts = T >= 30 ? [4, (T - 12) / 2, 4, (T - 12) / 2, 4] : T >= 14 ? [4, T - 8, 4] : [T];
      const panes = [], frames = [];
      let x = gx0;
      parts.forEach((w, i) => { (i % 2 ? frames : panes).push({ x, w }); x += w; });
      const seals = [
        { x: sx0 + lip - 0.4, y: gy + 3, w: 2, h: 3.2 },
        { x: gx1 - 0.2, y: sy1 - 2.5, w: 1.9, h: 3.4 },
        { x: lipW + 1.8, y: sy0 + 0.6, w: 2.2, h: 3 },
        { x: sx1 - 6, y: sy0 - 1.4, w: 2.4, h: 2.4 },
      ];
      return {
        D, fh, sh, ov, bite, gap, gmin, gmax, T, gx0, gx1, sx0, sx1, sy0, sy1, gy, H, W,
        frame: flip(frame), frameWalls: flip(frameWalls), sash: flip(sash), sashWalls: flip(sashWalls), bead: flip(bead),
        rf: { x: D * 0.52, y: shelf * 0.12, w: D * 0.24, h: shelf * 0.42 },
        rs: { x: sx0 + (sx1 - sx0) * 0.33, y: sy0 + 3, w: (sx1 - sx0) * 0.3, h: Math.max(6, (floor - sy0) * 0.38) },
        panes, frames, seals,
      };
    });
    const Y = (v) => g.value.H - v;
    return { g, Y };
  },
};
