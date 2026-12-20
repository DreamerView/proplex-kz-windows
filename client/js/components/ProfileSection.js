import {sections} from '../catalogSections.js';
import {materialPhoto} from '../materialPhoto.js';
import { computed, reactive, ref } from 'vue';

const PHOTO = new URL('../../img/profile/section.jpg', import.meta.url).href;
/** Сечения алюминиевых профилей из каталога поставщика: client/img/profile/alu/<артикул>.png */
const ALU_DIR = new URL('../../img/profile/alu/', import.meta.url).href;
/** Список артикулов, для которых есть рисунок (index.json рядом с рисунками); нет списка — пробуем каждый артикул. */
const aluKnown = ref(null);
let aluAsked = false;
function loadAluIndex() {
  if (aluAsked) return;
  aluAsked = true;
  fetch(ALU_DIR + 'index.json').then((r) => (r.ok ? r.json() : null)).then((a) => { if (Array.isArray(a)) aluKnown.value = new Set(a); }).catch(() => {});
}
const VIEW_KEY = 'bases.psec.view';
/**
 * Метки на фото разреза (координаты — в пикселях исходного снимка 436×333; в проекте — его вырез x 120…360): точка на профиле, подпись,
 * какие поля формы её подсвечивают. Слева на срезе — улица, справа — комната (там штапик).
 */
const CALLOUTS = [
  { k: ['glass_min', 'glass_max'], p: [262, 118], t: (g) => `Стеклопакет — ${g.gmin}–${g.gmax} мм` },
  { k: ['glass_bite', 'glass_gap'], p: [268, 172], t: (g) => `Заход стеклопакета в створку — ${g.bite} мм` + (g.gap ? `, зазор ${g.gap} мм` : '') },
  { k: [], p: [262, 194], t: () => 'Подкладка под стеклопакет' },
  { k: [], p: [298, 188], t: () => 'Штапик' },
  { k: ['sash_h'], p: [300, 236], t: (g) => `Створка — высота ${g.sh} мм` },
  { k: ['reinf_inset'], p: [270, 214], t: () => 'Армирование створки' },
  { k: ['sash_overlap'], p: [236, 246], t: (g) => `Нахлёст створки на раму — ${g.ov} мм` },
  { k: [], p: [292, 264], t: () => 'Уплотнители' },
  { k: ['reinf_inset'], p: [256, 284], t: () => 'Армирование рамы' },
  { k: ['frame_h'], p: [226, 296], t: (g) => `Рама — высота ${g.fh} мм` },
  { k: ['depth_mm', 'chambers'], p: [252, 318], t: (g) => `Глубина ${g.D} мм, ${g.ch} камер(ы)` },
];

/**
 * Разрез профильной системы в духе технических каталогов: многокамерные рама и створка (стенки и камеры),
 * стальное армирование в главной камере, стеклопакет (стёкла, дистанционная рамка, герметик, подкладка),
 * штапик с защёлкой, уплотнители EPDM. Размеры подписаны и меняются вместе с полями формы;
 * поле, которое сейчас правят (hl), подсвечивается на рисунке.
 * Сечение — поперёк профиля: слева улица, справа комната, рама снизу, стекло уходит вверх. Единицы — мм.
 * Ниже — «вдоль профиля»: рама/створка и импост, припуск на сварку / прибавка, отступы армирования от торцов.
 * Рисунок свой (не из каталогов производителей) — пропорции условные, размеры — из полей.
 */
export default {
  name: 'ProfileSection',
  props: {
    sys: { type: Object, required: true },
    /** Шаг саморезов из общих правил «на брус», если у системы свой не задан: { frame, sash, mullion } */
    ruleStep: { type: Object, default: () => ({}) },
    /** Поле формы в фокусе: frame_h, sash_h, sash_overlap, glass_bite, glass_gap, depth_mm, glass_min, glass_max, weld_allow, mullion_add, reinf_inset… */
    hl: { type: String, default: '' },
    /** Артикулы системы для сечений по каталогу (алюминий): [{ sku, name, label }] */
    parts: { type: Array, default: () => [] },
  },
  template: `
    <figure class="psec">
      <div v-if="!facade" class="seg seg--xs psec__sw" role="tablist">
        <button type="button" :class="{ 'is-active': view === 'photo' }" @click="setView('photo')">{{ alu ? 'Сечения по каталогу' : 'Фото' }}</button>
        <button type="button" :class="{ 'is-active': view === 'draw' }" @click="setView('draw')">Чертёж с размерами</button>
      </div>
      <!-- Алюминий: вместо фото ПВХ — сечения профилей этой системы из каталога -->
      <div v-if="alu && (facade || view === 'photo')" class="psec__alu">
        <template v-if="shots.length">
          <div class="psec__aimg"><img :src="src(cur.sku)" :alt="'Сечение ' + cur.sku" :key="cur.sku"></div>
          <p class="psec__aname"><b>{{ cur.sku }}</b> {{ cur.label }}<span v-if="cur.name" class="muted"> · {{ cur.name }}</span></p>
          <div class="psec__athumbs">
            <button v-for="a in shots" :key="a.sku" type="button" :class="{ 'is-active': a.sku === cur.sku }" :title="a.sku + ' — ' + (a.name || a.label)" @click="pick = a.sku">
              <img :src="src(a.sku)" :alt="a.sku" loading="lazy" @error="bad[a.sku] = true"><span>{{ a.sku }}</span>
            </button>
          </div>
        </template>
        <p v-else class="muted small">Рисунков сечений для этой системы нет. Положите файлы «артикул.png» в папку client/img/profile/alu — они появятся здесь.</p>
      </div>
      <!-- Фото разреза с подписями: подпись поля в фокусе — цветом -->
      <div v-else-if="view === 'photo'" class="psec__photo">
        <div class="psec__pimg">
          <img :src="PHOTO" alt="Разрез ПВХ-профиля: рама, створка, армирование, стеклопакет" width="720" height="999">
          <svg viewBox="120 0 240 333" class="psec__ov" aria-hidden="true">
            <g v-for="(c, i) in CALLOUTS" :key="i" class="psec__mk" :class="{ 'is-hl': c.k.includes(hl) }">
              <circle :cx="c.p[0]" :cy="c.p[1]" r="6.5"/>
              <text :x="c.p[0]" :y="c.p[1] + 3.2" text-anchor="middle">{{ i + 1 }}</text>
            </g>
            <text x="196" y="326" class="psec__side2">улица</text><text x="356" y="326" text-anchor="end" class="psec__side2">комната</text>
          </svg>
        </div>
        <ol class="psec__leg">
          <li v-for="(c, i) in CALLOUTS" :key="i" :class="{ 'is-hl': c.k.includes(hl) }"><b>{{ i + 1 }}</b>{{ c.t(g) }}</li>
        </ol>
      </div>
      <svg v-else-if="!facade" :viewBox="'-46 -8 ' + (g.W + 92) + ' ' + (g.H + 26)" class="psec__svg" preserveAspectRatio="xMidYMid meet" role="img"
           :aria-label="'Разрез профиля: рама ' + g.fh + ', створка ' + g.sh + ', нахлёст ' + g.ov + ' мм'">
        <defs>
          <linearGradient id="psPvc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" :stop-color="alu ? '#e9edf1' : '#ffffff'"/><stop offset=".55" :stop-color="alu ? '#c9d0d7' : '#f4f3ef'"/><stop offset="1" :stop-color="alu ? '#a4adb7' : '#e4e1da'"/></linearGradient>
          <clipPath id="psClipF"><path :d="g.frame"/></clipPath><clipPath id="psClipS"><path :d="g.sash"/></clipPath>
          <linearGradient id="psHole" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d5cc"/><stop offset=".35" stop-color="#ece9e3"/><stop offset="1" stop-color="#f6f4f0"/></linearGradient>
          <linearGradient id="psGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9d8ee"/><stop offset=".45" stop-color="#e6f2fa"/><stop offset="1" stop-color="#a9cde8"/></linearGradient>
          <linearGradient id="psSteel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7f8a96"/><stop offset=".45" stop-color="#dfe4e9"/><stop offset="1" stop-color="#6f7a86"/></linearGradient>
          <linearGradient id="psAlu" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa3ad"/><stop offset=".5" stop-color="#d7dce1"/><stop offset="1" stop-color="#8c96a1"/></linearGradient>
          <pattern id="psWall" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="#ece5da"/><path d="M0 0v4" stroke="#d3c8b9" stroke-width="1.2"/></pattern>
          <pattern id="psFoam" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#f3e3a6"/><circle cx="1.5" cy="1.5" r=".6" fill="#e2cb78"/></pattern>
        </defs>

        <!-- Стена и монтажный шов -->
        <rect x="-16" :y="Y(g.fh * .62)" width="11" :height="g.fh * .62 + 4" fill="url(#psWall)"/>
        <rect x="-5" :y="Y(g.fh * .62)" width="5" :height="g.fh * .62" fill="url(#psFoam)" opacity=".9"/>

        <!-- Стеклопакет: стёкла, дистанционные рамки (с осушителем), герметик снизу, подкладка -->
        <g>
          <rect :x="g.gx0" :y="Y(g.H)" :width="g.T" :height="g.H - g.gy" fill="#f2f8fc"/>
          <rect v-for="(p, i) in g.panes" :key="'p' + i" :x="p.x" :y="Y(g.H)" :width="p.w" :height="g.H - g.gy" fill="url(#psGlass)" stroke="#6f9bbd" stroke-width=".3"/>
          <template v-for="(f, i) in g.frames" :key="'f' + i">
            <rect :x="f.x + .3" :y="Y(g.gy + 11)" :width="f.w - .6" height="7.5" rx=".6" fill="url(#psAlu)" stroke="#7d8792" stroke-width=".25"/>
            <circle v-for="k in 3" :key="k" :cx="f.x + f.w * k / 4" :cy="Y(g.gy + 7.2)" r=".35" fill="#5e6873"/>
            <rect :x="f.x" :y="Y(g.gy + 3.5)" :width="f.w" height="3.5" fill="#2b2f33"/>
          </template>
          <rect v-if="g.gap > .5" :x="g.gx0 + 1" :y="Y(g.gy)" :width="g.T - 2" :height="g.gap" fill="#c9b37a" stroke="#9c8653" stroke-width=".25"/>
        </g>

        <!-- Рама: контур, камеры, армирование -->
        <path :d="g.frame" fill="url(#psPvc)" stroke="#8f887d" stroke-width=".5" stroke-linejoin="round"/>
        <rect v-for="(c, i) in g.fCh" :key="'fc' + i" :x="c.x" :y="Y(c.y + c.h)" :width="c.w" :height="c.h" :rx="c.r ?? .8" fill="url(#psHole)" stroke="#b4ada2" stroke-width=".3"/>
        <path v-if="!alu" :d="g.fSteel" fill="url(#psSteel)" stroke="#5f6974" stroke-width=".25" stroke-linejoin="round"/>
        <rect v-if="alu && g.ch > 1" :x="g.tb0" :y="Y(g.fh)" :width="g.tb1 - g.tb0" :height="g.fh" clip-path="url(#psClipF)" class="psec__tb"/>

        <!-- Створка: контур, камеры, армирование -->
        <path :d="g.sash" fill="url(#psPvc)" stroke="#8f887d" stroke-width=".5" stroke-linejoin="round"/>
        <rect v-for="(c, i) in g.sCh" :key="'sc' + i" :x="c.x" :y="Y(c.y + c.h)" :width="c.w" :height="c.h" :rx="c.r ?? .8" fill="url(#psHole)" stroke="#b4ada2" stroke-width=".3"/>
        <path v-if="!alu" :d="g.sSteel" fill="url(#psSteel)" stroke="#5f6974" stroke-width=".25" stroke-linejoin="round"/>
        <rect v-if="alu && g.ch > 1" :x="g.tb0" :y="Y(g.sy1)" :width="g.tb1 - g.tb0" :height="g.sh" clip-path="url(#psClipS)" class="psec__tb"/>

        <!-- Штапик с защёлкой -->
        <path :d="g.bead" fill="url(#psPvc)" stroke="#8f887d" stroke-width=".45" stroke-linejoin="round"/>
        <rect :x="g.bh.x" :y="Y(g.bh.y + g.bh.h)" :width="g.bh.w" :height="g.bh.h" rx=".6" fill="url(#psHole)" stroke="#b4ada2" stroke-width=".25"/>

        <!-- Уплотнители (EPDM): корпус в пазу и лепесток -->
        <path v-for="(s, i) in g.seals" :key="'s' + i" :d="s" fill="#24282c" stroke="#111" stroke-width=".15" stroke-linejoin="round"/>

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
        <g class="psec__dim" :class="{ 'is-hl': hl === 'chambers' }">
          <text :x="g.D * .5" :y="Y(g.fh * .3) + 1.4" text-anchor="middle" class="psec__in">{{ alu ? (g.ch > 1 ? 'термомост' : 'холодный') : g.ch + ' кам.' }}</text>
        </g>
        <text class="psec__side" :x="-44" :y="Y(g.H) + 4">улица</text>
        <text class="psec__side" :x="g.W + 46" :y="Y(g.H) + 4" text-anchor="end">комната</text>
      </svg>

      <!-- Вдоль профиля: откуда берутся длины -->
      <svg v-if="!facade" :viewBox="alu ? '0 0 200 84' : '0 0 200 104'" class="psec__len" role="img" aria-label="Рама, импост и армирование вдоль: припуск на сварку, прибавка импоста, отступы армирования">
        <text x="2" y="7" class="psec__lt">Вдоль профиля (длины)</text>
        <!-- Рама / створка: усы 45°, припуск на сварку с торцов, армирование короче на отступ -->
        <text x="2" y="16" class="psec__lt2">рама и створка — рез 45°</text>
        <g class="psec__dim" :class="{ 'is-hl': hl === 'weld_allow' }">
          <path d="M14 25v-4M22 25v-4M14 22.5H22M186 25v-4M178 25v-4M178 22.5H186"/>
          <text x="100" y="23.5" text-anchor="middle">{{ alu ? 'припуск на рез' : 'припуск на сварку' }} {{ L.weld }} мм — с каждого торца</text>
        </g>
        <path d="M14 26H186L176 38H24Z" fill="url(#psPvc)" stroke="#8f887d" stroke-width=".5"/>
        <rect v-if="!alu" :x="L.f0" y="29.5" :width="L.f1 - L.f0" height="5" rx=".6" fill="url(#psSteel)" stroke="#5f6974" stroke-width=".25"/>
        <g v-if="!alu" class="psec__scr" :class="{ 'is-hl': hl === 'screw_step_frame' || hl === 'screw_step_sash' }"><circle v-for="x in L.fs" :key="x" :cx="x" cy="32" r="1.1"/></g>
        <text v-if="alu" x="100" y="46" text-anchor="middle" class="psec__lt2">углы — на закладных уголках, без сварки и армирования</text>
        <g v-if="!alu" class="psec__dim" :class="{ 'is-hl': hl === 'reinf_inset' }">
          <path :d="'M14 40v4M' + L.f0 + ' 36v8M14 42H' + L.f0 + 'M186 40v4M' + L.f1 + ' 36v8M186 42H' + L.f1"/>
          <text x="100" y="49" text-anchor="middle">армирование = рама − 2 × {{ L.ri }} мм</text>
        </g>
        <!-- Импост: рез 90°, прибавка с торцов, своё армирование -->
        <text x="2" y="60" class="psec__lt2">импост — рез 90°</text>
        <g class="psec__dim" :class="{ 'is-hl': hl === 'mullion_add' }">
          <path d="M14 69v-4M20 69v-4M14 66.5H20M186 69v-4M180 69v-4M180 66.5H186"/>
          <text x="100" y="67.5" text-anchor="middle">прибавка {{ L.madd }} мм — с каждого торца</text>
        </g>
        <rect x="14" y="70" width="172" height="10" fill="url(#psPvc)" stroke="#8f887d" stroke-width=".5"/>
        <rect v-if="!alu" :x="L.m0" y="72.5" :width="L.m1 - L.m0" height="5" rx=".6" fill="url(#psSteel)" stroke="#5f6974" stroke-width=".25"/>
        <g v-if="!alu" class="psec__scr" :class="{ 'is-hl': hl === 'screw_step_mullion' }"><circle v-for="x in L.ms" :key="x" :cx="x" cy="75" r="1.1"/></g>
        <g v-if="!alu" class="psec__dim" :class="{ 'is-hl': hl === 'reinf_inset_mullion' }">
          <path :d="'M14 82v4M' + L.m0 + ' 79v7M14 84H' + L.m0 + 'M186 82v4M' + L.m1 + ' 79v7M186 84H' + L.m1"/>
          <text x="100" y="91" text-anchor="middle">армирование = импост − 2 × {{ L.rim }} мм</text>
        </g>
        <g v-if="!alu" class="psec__dim" :class="{ 'is-hl': String(hl).startsWith('screw_step') }">
          <text x="100" y="101" text-anchor="middle">● саморезы: у краёв + шаг ≤ {{ L.sf }} / {{ L.ss }} / {{ L.sm }} мм (рама / створка / импост)</text>
        </g>
      </svg>

      <figcaption v-if="!facade && !(alu && view === 'photo')" class="psec__cap">
        <span v-if="alu"><i class="psec__k psec__k--alu"></i>профиль алюминий</span><span v-if="alu && g.ch > 1"><i class="psec__k psec__k--tb"></i>термомост (полиамид)</span>
        <span v-if="!alu"><i class="psec__k psec__k--pvc"></i>профиль ПВХ</span><span v-if="!alu"><i class="psec__k psec__k--st"></i>армирование</span>
        <span><i class="psec__k psec__k--gl"></i>стеклопакет</span><span><i class="psec__k psec__k--seal"></i>уплотнитель</span>
      </figcaption>
    </figure>
  `,
  setup(props) {
    const alu = computed(() => props.sys.material === 'alu');
    const facade = computed(() => props.sys.kind === 'facade');
    // Сечения по каталогу: артикулы системы, у которых есть файл рисунка (не загрузился — убрать из ленты)
    const bad = reactive({});
    const pick = ref('');
    const src = (sku) => sections.has(sku) ? materialPhoto(sku,true).src : ALU_DIR + encodeURIComponent(sku) + '.png';
    const shots = computed(() => {
      const seen = new Set();
      if (!alu.value) return [];
      loadAluIndex();
      const known = aluKnown.value;
      return props.parts.filter((a) => a.sku && (sections.has(a.sku) || (known ? known.has(a.sku) : !/^AH-/.test(a.sku))) && !bad[a.sku] && !seen.has(a.sku) && seen.add(a.sku));
    });
    const cur = computed(() => shots.value.find((a) => a.sku === pick.value) || shots.value[0] || {});
    const num = (v, d) => (Number.isFinite(+v) && +v > 0 ? +v : d);
    const g = computed(() => {
      const s = props.sys;
      const D = Math.min(100, Math.max(40, num(s.depth_mm, 58)));
      const fh = Math.min(140, Math.max(30, num(s.frame_h, 63)));
      const sh = Math.min(160, Math.max(30, num(s.sash_h, 77)));
      const ov = Math.min(30, Math.max(0, +s.sash_overlap || 0));
      const bite = Math.min(30, Math.max(4, num(s.glass_bite, 15)));
      const gap = Math.min(10, Math.max(0, +s.glass_gap || 0));
      const gmin = num(s.glass_min, 4), gmax = num(s.glass_max, 32);
      const ch = Math.min(8, Math.max(1, Math.round(num(s.chambers, 3))));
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
      const Yv = (v) => H - v;
      const P = (pts) => 'M' + pts.map(([x, y]) => `${+x.toFixed(2)} ${+Yv(y).toFixed(2)}`).join('L') + 'Z';
      const w = 2.2; // стенка ПВХ

      // Рама: наружная губа (улица) до верха рамы с зубом под наружный уплотнитель, полка под створку, средний зуб, скруглённая комнатная кромка
      const lipW = D * 0.17;
      const shelf = sy0 - 2;
      const tooth = D * 0.6;
      const frame = P([[0, 1.2], [1.2, 0], [D - 2.5, 0], [D, 2.5], [D, shelf - 2.5], [D - 2.5, shelf], [tooth + 2.2, shelf], [tooth + 2.2, shelf + 4],
        [tooth, shelf + 4], [tooth, shelf], [lipW + 1.5, shelf], [lipW + 1.5, fh - 1.5], [lipW, fh], [1.5, fh], [0, fh - 1.5],
        [0, 6], [-1.2, 5], [-1.2, 3], [0, 2.4]]);
      // Камеры рамы: по числу камер — уличная (узкая высокая), главная (под армирование), комнатная; лишние — делят главную по высоте
      const mainX0 = lipW + 1.5 + w * 0.4, mainX1 = D * 0.74;
      const fCh = [
        { x: w, y: w, w: lipW - w, h: fh - 2 * w - 1 },
        { x: mainX0, y: w, w: mainX1 - mainX0, h: shelf * 0.62 - w },
        { x: mainX1 + w, y: w, w: D - mainX1 - 2 * w, h: shelf - 2 * w },
      ];
      if (ch >= 4) fCh.push({ x: mainX0, y: shelf * 0.62 + w * 0.6, w: mainX1 - mainX0, h: shelf * 0.38 - w * 1.6 });
      if (ch >= 5) fCh.push({ x: w, y: fh * 0.5, w: lipW - w, h: fh * 0.5 - w - 1 }, { x: w, y: w, w: lipW - w, h: fh * 0.5 - w - .8 });
      if (ch >= 5) fCh.splice(0, 1);
      const fs = fCh[1];
      // Армирование рамы: П-образное, стенка 1,5 мм, во всю главную камеру с зазором 0,6
      const uPath = (c, t = 1.5) => {
        const x0 = c.x + 0.6, x1 = c.x + c.w - 0.6, y0 = c.y + 0.6, y1 = c.y + c.h - 0.6;
        return P([[x0, y1], [x0, y0], [x1, y0], [x1, y1], [x1 - t, y1], [x1 - t, y0 + t], [x0 + t, y0 + t], [x0 + t, y1]]);
      };
      const fSteel = uPath(fs);

      // Створка: уличная губа до верха (держит наружный уплотнитель стекла), фальц, комнатная часть до дна фальца, наплав со скруглением
      const sw = sx1 - sx0;
      const sash = P([[sx0 + 1.5, sy0], [sx1 - 3, sy0], [sx1, sy0 + 3], [sx1, floor - 3], [sx1 - 3, floor], [gx0 + T * 0.45 + 3, floor],
        [gx0 + T * 0.45 + 3, floor - 2.2], [gx0 - 1.2, floor - 2.2], [gx0 - 1.2, sy1 - 3], [gx0 - 2.4, sy1], [sx0 + 1.5, sy1], [sx0, sy1 - 1.5],
        [sx0, sy0 + 1.5]]);
      const sMain0 = sx0 + sw * 0.3, sMain1 = sx0 + sw * 0.72;
      const sCh = [
        { x: sx0 + w, y: sy0 + w, w: gx0 - 1.2 - sx0 - 2 * w, h: sy1 - sy0 - 2 * w - 2 },
        { x: sMain0, y: sy0 + w, w: sMain1 - sMain0, h: floor - 2.2 - sy0 - 2 * w },
        { x: sMain1 + w, y: sy0 + w, w: sx1 - sMain1 - 2 * w, h: floor - sy0 - 2 * w },
      ].filter((c) => c.w > 1 && c.h > 1);
      if (ch >= 4 && sCh[1]) { const c = sCh[1]; sCh.push({ x: c.x, y: c.y + c.h * 0.62 + w * 0.5, w: c.w, h: c.h * 0.38 - w * 0.5 }); c.h = c.h * 0.62 - w * 0.5; }
      const sSteel = sCh[1] ? uPath(sCh[1]) : '';

      // Штапик: от стекла до комнатной кромки, скруглённое лицо; внутри камера; защёлка — в паз створки
      const bx0 = gx1 + 1.6;
      const bTop = sy1 + 2;
      const bead = P([[bx0, floor], [sx1 - 1, floor], [sx1 - 1, floor + bite * 0.5], [sx1 - 2.5, floor + bite * 0.8], [bx0 + 4, bTop], [bx0 + 1.6, bTop],
        [bx0, bTop - 2], [bx0, floor + 1], [bx0 + 2, floor + 1], [bx0 + 2, floor - 2], [bx0 + 4, floor - 2], [bx0 + 4, floor]]);
      const bh = { x: bx0 + 2, y: floor + 2.2, w: Math.max(1, sx1 - bx0 - 5.5), h: Math.max(1, bite * 0.42) };

      // Стёкла и рамки по толщине: 4-10-4-10-4 при 30+ мм, иначе однокамерный
      const parts = T >= 30 ? [4, (T - 12) / 2, 4, (T - 12) / 2, 4] : T >= 14 ? [4, T - 8, 4] : [T];
      const panes = [], frames = [];
      let x = gx0;
      parts.forEach((wd, i) => { (i % 2 ? frames : panes).push({ x, w: wd }); x += wd; });

      // Уплотнители: корпус (якорь в пазу) + лепесток к прижимаемой поверхности
      const seal = (x0, y0, dir) => {
        // dir: 'r' — лепесток вправо, 'l' — влево, 'u' — вверх
        if (dir === 'u') return P([[x0, y0], [x0 + 2.4, y0], [x0 + 2.4, y0 + 1.6], [x0 + 1.9, y0 + 3.4], [x0 + 0.5, y0 + 3.4], [x0, y0 + 1.6]]);
        const k = dir === 'r' ? 1 : -1;
        return P([[x0, y0], [x0 + k * 1.6, y0], [x0 + k * 3.2, y0 + 1.2], [x0 + k * 3.2, y0 + 2.4], [x0 + k * 1.6, y0 + 3.2], [x0, y0 + 3.2]]);
      };
      const seals = [
        seal(gx0 - 1.2, sy1 - 4.5, 'r'),          // наружный уплотнитель стекла (в губе створки)
        seal(bx0 + 1.4, bTop - 5, 'l'),             // внутренний — в штапике
        seal(lipW + 1.5, sy0 + 1.2, 'r'),          // наружный притвора — в губе рамы
        seal(tooth - 0.1, shelf + 4, 'u'),          // средний — на зубе рамы
        seal(sx1 - 6.5, sy0 - 3.4, 'u'),           // внутренний притвора — в створке
      ];
      return {
        D, fh, sh, ov, bite, gap, gmin, gmax, ch, T, gx0, gx1, sx0, sx1, sy0, sy1, gy, H, W, tb0: D * 0.4, tb1: D * 0.6,
        frame, fCh, fSteel, sash, sCh, sSteel, bead, bh, panes, frames, seals,
      };
    });
    const Y = (v) => g.value.H - v;
    const view = ref((() => { try { return localStorage.getItem(VIEW_KEY) === 'draw' ? 'draw' : 'photo'; } catch (e) { return 'photo'; } })());
    const setView = (v) => { view.value = v; try { localStorage.setItem(VIEW_KEY, v); } catch (e) { /* приватный режим */ } };
    // Вдоль профиля: масштаб условный, отступы — пропорционально значениям (чтобы было видно, что меняется)
    const L = computed(() => {
      const s = props.sys;
      const n = (v, d) => (Number.isFinite(+v) && +v >= 0 && `${v}` !== '' ? +v : d);
      const weld = n(s.weld_allow, 3), madd = n(s.mullion_add, 3), ri = n(s.reinf_inset, 60), rim = n(s.reinf_inset_mullion, 20);
      const k = 0.18; // мм → доли рисунка
      const off = (v) => Math.min(60, Math.max(3, v * k + 2));
      const f0 = 24 + off(ri), f1 = 176 - off(ri), m0 = 14 + off(rim), m1 = 186 - off(rim);
      const st = (bar) => +s['screw_step_' + bar] || +props.ruleStep[bar] || 300;
      const sf = st('frame'), ss = st('sash'), sm = st('mullion');
      // Саморезы на схеме: брус условно 1 м — у краёв (3 мм от торца металла) и между ними не реже шага
      const marks = (a, b, step) => {
        const n = Math.ceil(1000 / step) + 1;
        return Array.from({ length: n }, (_, i) => +(a + 3 + ((b - a - 6) * i) / (n - 1)).toFixed(2));
      };
      return { weld, madd, ri, rim, f0, f1, m0, m1, sf, ss, sm, fs: marks(f0, f1, sf), ms: marks(m0, m1, sm) };
    });
    return { g, Y, L, view, setView, PHOTO, CALLOUTS, alu, facade, bad, pick, src, shots, cur };
  },
};
