import {glazingBars} from '../glazingBars.js';
import { isTiltTurnHinge, windowHingeShape } from '../windowHinge.js';
import { isDoorHinge, doorHingeShape, DOOR_HINGE } from '../doorHinge.js';
import { coverHex } from '../hwkit/colors.js';
import {jointProfile,adapterProfile,jointFaces} from '../connectorSections.js';
import { proplex, extensionEnd } from '../proplex.js';
import { bindPinch } from '../viewZoom.js';
import { glassColor, glassLook, LOOK_TONES } from '../glassKind.js';
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import WindowDrawing from './WindowDrawing.js';
import { ROSE, BOSS_R, layerImage, darken, centerHandle } from '../handleShape.js';
import { bayLayout } from '../bayTurn.js';

/**
 * Объёмный вид изделия (CSS 3D).
 * Рама — «коробка» на монтажную глубину профиля: лицо изнутри, лицо снаружи, торцы и откосы проёмов створок.
 * Створки — отдельные коробки: изнутри выступают над рамой, снаружи утоплены в проём; открываются на петлях
 * (поворот вокруг стороны петель, откид — вокруг низа). Ручка: розетка, шейка с зазором, рычаг; при открывании
 * сначала поворачивается ручка (вниз — закрыто, вбок — поворот, вверх — откид), затем створка.
 * За открытой створкой на раме видны ответные планки — против каждой цапфы (подсказка — артикул и название).
 */
const PROTRUDE = 9;   // насколько створка выступает над рамой изнутри, мм
const DEPTH_K = 1.15; // глубину показываем чуть крупнее реальной, чтобы торцы читались

/** Коробка из граней: лицо (если front) и 4 боковины от z0 на глубину depth. Координаты — px. */
function boxFaces(x, y, w, h, z0, depth, { front = true, color, dark = 0.25 } = {}) {
  const sh = (a) => `linear-gradient(rgb(0 0 0 / ${a}), rgb(0 0 0 / ${a})), ${color}`;
  const f = [];
  if (front) f.push({ cls: 'f-front', style: { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', transform: `translateZ(${z0 + depth}px)` } });
  f.push({ cls: 'f-side', style: { left: x + 'px', top: y + 'px', width: depth + 'px', height: h + 'px', background: sh(dark * 0.5), transformOrigin: 'left center', transform: `translateZ(${z0}px) rotateY(-90deg)` } });
  f.push({ cls: 'f-side', style: { left: x + w + 'px', top: y + 'px', width: depth + 'px', height: h + 'px', background: sh(dark), transformOrigin: 'left center', transform: `translateZ(${z0}px) rotateY(-90deg)` } });
  f.push({ cls: 'f-side', style: { left: x + 'px', top: y + 'px', width: w + 'px', height: depth + 'px', background: sh(dark * 0.2), transformOrigin: 'center top', transform: `translateZ(${z0}px) rotateX(90deg)` } });
  f.push({ cls: 'f-side', style: { left: x + 'px', top: y + h + 'px', width: w + 'px', height: depth + 'px', background: sh(dark * 1.3), transformOrigin: 'center top', transform: `translateZ(${z0}px) rotateX(90deg)` } });
  return f;
}

export default {
  name: 'ProductTurn',
  components: { WindowDrawing },
  props: {
    geometry: { type: Object, required: true },
    sections: { type:Array, default:()=>[] },
    depth: { type: Number, default: 70 },
    ay: { type: Number, default: 0 },
    ax: { type: Number, default: -8 },
    interactive: { type: Boolean, default: true },
    /** Открытые створки: { путь: 'turn' | 'tilt' }. */
    open: { type: Object, default: () => ({}) },
  },
  emits: ['inspect','update:ay', 'update:ax', 'done', 'toggle'],
  template: `
    <div class="turn3d" ref="box" @wheel="wheel" :class="{ 'is-grab': grab }" @pointerdown="down" @dblclick="$emit('done')">
      <div class="turn3d__scene" :style="sceneStyle">
        <div class="turn3d__body" :style="bodyStyle">
          <!-- Блоки изделия. Обычное окно — один блок без поворота. Составное через трубу с адаптером или угловой квадрат 90° —
               блоки между такими соединителями повёрнуты вокруг оси соединителя на свой угол, соединитель — на половину -->
          <div v-for="(f,i) in facadeFaces" :key="'fac'+i" class="fac-face" :style="f.style" :title="f.title" @click.stop="inspect($event,f)" @dblclick.stop="f.role && $emit('inspect',f.role,true)"></div>
          <div v-for="gr in (facadeFaces.length ? [] : view3d)" :key="gr.id" class="turn3d__grp" :style="gr.style">
          <template v-for="(cr, ci) in gr.crops" :key="'cr' + ci">
            <!-- Рама: лицо изнутри и снаружи (без створок), торцы и откосы проёмов -->
            <div class="turn3d__face" :style="cr.faceIn"><window-drawing :geometry="geometry" bare layer="frame" view="in" :crop="cr.crop"/></div>
            <div class="turn3d__face" :style="cr.faceOut"><window-drawing :geometry="geometry" bare layer="frame" view="out" :crop="cr.crop"/></div>
            <div v-for="(sd, i) in cr.sides" :key="'sd' + i" class="turn3d__side" :class="sd.cls" :style="sd.style"></div>
          </template>
          <div v-for="(w, i) in gr.reveals" :key="'rv' + i" class="turn3d__reveal" :style="w"></div>
          <div v-for="(f, i) in gr.addons" :key="'ad' + i" class="b3d" :class="f.cls" :style="f.style" :title="f.title"></div>
          <!-- Москитные сетки: наружная — на раме с улицы, внутренняя — со стороны комнаты; рамка, полотно, крепления -->
          <div v-for="(f, i) in gr.nets" :key="'mn' + i" class="b3d" :class="f.cls" :style="f.style" :title="f.title"></div>

          <!-- Створки -->
          <template v-for="s in gr.sashes" :key="'fx' + s.path">
            <div v-for="(f, i) in s.rebate" :key="'rb' + i" class="b3d" :class="f.cls" :style="f.style"></div>
            <div v-for="(f, i) in s.stays" :key="'sc' + i" class="b3d s3d-stay" :style="f"></div>
            <div v-for="(f, i) in s.keepers" :key="'kp' + i" class="b3d" :class="f.cls" :style="f.style" :title="f.title"></div>
          </template>
          <div v-for="s in gr.sashes" :key="s.path" class="s3d-tilt" :style="s.style" @dblclick.stop="$emit('toggle', s.path)" title="Двойной щелчок — открыть, откинуть или закрыть створку">
          <div class="s3d" :class="{ 'is-open': s.open }" :style="s.turn">
            <div class="s3d__face" :style="s.front"><window-drawing :geometry="geometry" bare layer="sash" :only="s.path" :crop="s.crop" view="in" no-handles no-glass hinges3d/></div>
            <div class="s3d__face s3d__face--body" :style="s.back"><window-drawing :geometry="geometry" bare layer="sash" :only="s.path" :crop="s.bodyCrop" view="out" no-glass hinges3d/></div>
            <div v-for="(gl, i) in s.glass" :key="'g' + i" class="s3d__glass" :class="gl.cls" :style="gl.style"></div>
            <div v-for="(f, i) in s.step" :key="'st' + i" class="b3d" :class="f.cls" :style="f.style"></div>
            <div v-for="(f, i) in s.edges" :key="'e' + i" class="b3d" :class="f.cls" :style="f.style"></div>
            <!-- Ручка: розетка — шейка (зазор) — рычаг, рычаг поворачивается вокруг шейки -->
            <div v-if="s.handle" class="h3d" :style="s.handle.pos">
              <div v-for="(f, i) in s.handle.rose" :key="'r' + i" class="b3d" :class="f.cls" :style="f.style"></div>
              <div v-for="(f, i) in s.handle.neck" :key="'n' + i" class="b3d" :class="f.cls" :style="f.style"></div>
              <div class="h3d__rot" :style="s.handle.rot">
                <div v-for="(f, i) in s.handle.lever" :key="'l' + i" class="b3d" :class="f.cls" :style="f.style"></div>
              </div>
            </div>
          </div>
          </div>
          </div>
        </div>
      </div>
      <div v-if="interactive" class="tablet-zoom" @pointerdown.stop @dblclick.stop>
        <button type="button" aria-label="Приблизить 3D" @click.stop="zoom=Math.min(5,zoom*1.25)">+</button>
        <button type="button" aria-label="Отдалить 3D" @click.stop="zoom=Math.max(1,zoom/1.25)">−</button>
      </div>
      <button v-if="zoom!==1" class="zoom-reset" type="button" @pointerdown.stop @click.stop="zoom=1">Вся модель</button>
      <div class="turn3d__hint">{{ interactive ? 'тяните, чтобы повернуть · двойной щелчок по створке — открыть / откинуть / закрыть · по фону — плоский вид' : '' }}</div>
    </div>
  `,
  setup(props, { emit }) {
    const box = ref(null);
    const avail = ref({ w: 600, h: 420 });
    let ro = null;
    onMounted(() => {
      const measure = () => {
        const r = box.value?.getBoundingClientRect();
        if (!r) return;
        // Высота сцены — по своему окну (в конструкторе оно ровно по чертежу): сцена ×0.8 + поля и подпись ≈ 104 px
        if (box.value.closest('.ctor--focus')) {
          avail.value = { w: Math.max(100,r.width-38)/0.8, h: Math.max(100,r.height-104)/0.8 };
          return;
        }
        const byBox = r.height > 0 ? (r.height - 104) / 0.8 : 640;
        avail.value = { w: Math.max(200, r.width - 40), h: Math.max(160, Math.min(byBox, window.innerHeight * 0.62, 640)) };
      };
      measure();
      ro = new ResizeObserver(measure);
      ro.observe(box.value);
    });
    onBeforeUnmount(() => { ro?.disconnect(); window.removeEventListener('pointermove', move); });

    const g = computed(() => props.geometry);
    /** Выступы доборов за габарит рамы, мм (для масштаба и отступов сцены). */
    const ext = computed(() => {
      const e = { l: 0, r: 0, t: 0, b: 0 };
      for (const a of g.value.addons || []) {
        e.l = Math.max(e.l, -a.x); e.t = Math.max(e.t, -a.y);
        e.r = Math.max(e.r, a.x + a.w - g.value.width); e.b = Math.max(e.b, a.y + a.h - g.value.height);
      }
      if (g.value.sill || g.value.drip) e.b = Math.max(e.b, 60);
      return e;
    });
    // Размеры SVG и граней меняются ступенчато после паузы в масштабировании.
    const zoom=ref(1),detail=ref(1);
    let refine;
    watch(zoom,z=>{clearTimeout(refine);refine=setTimeout(()=>{
      detail.value=Math.min(Math.ceil(z),Math.max(1,Math.floor(3600/Math.max(avail.value.w,avail.value.h))));
    },140);});
    onBeforeUnmount(()=>clearTimeout(refine));
    const k = computed(() => detail.value*Math.min(avail.value.w / (g.value.width + ext.value.l + ext.value.r), avail.value.h / (g.value.height + ext.value.t + ext.value.b)) * 0.8);
    const size = computed(() => ({ w: g.value.width * k.value, h: g.value.height * k.value }));
    // Глубинные размеры. У изделия с трубой / угловым квадратом — в настоящем масштабе: блоки поворачиваются вокруг оси
    // соединителя, и глубина рамы уходит вбок — с преувеличенной глубиной рамы не сошлись бы с трубой
    const mm = (v) => v * k.value * (bay.value.any || g.value.connectors?.some(j=>jointProfile(j)) ? 1 : DEPTH_K);
    const d = computed(() => Math.max(10, mm(props.depth)));
    const colIn = computed(() => g.value.color_in || '#ffffff');
    const colOut = computed(() => g.value.color_out || colIn.value);
    /** Тело ПВХ (белое или окрашенное в массе) и плёнка: торец показывает тело, плёнка — тонкий слой на ламинированной стороне. */
    const core = computed(() => g.value.material==='alu' ? colIn.value : g.value.core_hex || '#f1f3f4');
    const filmIn = computed(() => (g.value.lam_in ? colIn.value : core.value));
    const filmOut = computed(() => (g.value.lam_out || g.value.material==='alu' ? colOut.value : core.value));
    const band = (dirDeg) => `linear-gradient(${dirDeg}deg, ${filmIn.value} 0 2.5%, ${core.value} 2.5% 45%, #2a2f35 45% 47%, ${core.value} 47% 53%, #2a2f35 53% 55%, ${core.value} 55% 97.5%, ${filmOut.value} 97.5% 100%)`;

    const sceneStyle = computed(() => ({ width: size.value.w/detail.value + 'px', height: size.value.h/detail.value + 'px',
      marginLeft: ext.value.l * k.value/detail.value + 'px', marginRight: ext.value.r * k.value/detail.value + 'px',
      marginTop: 20 + ext.value.t * k.value/detail.value + 'px', marginBottom: 44 + ext.value.b * k.value/detail.value + 'px' }));
    /**
     * Доборы (расширители, подставочный, пилястры, нащельник…) — коробки на глубину рамы вокруг неё;
     * подоконник — доска внутрь помещения под рамой, отлив — наружу.
     */
    /**
     * Сечение соединителя для торца (SVG): поперёк — ширина, по глубине — снаружи (0) → внутрь.
     * H-профиль — стенка между рамами и полки с двух сторон; планка — две тонкие пластины и шов;
     * соединительный профиль — сплошная вставка с пазами; труба — скруглённая; эркер/угол — шестигранник.
     */
    function sectionSvg(kind, across, depth, gap, fi, fo, tIn, tOut, D, vertical) {
      const ci = colIn.value, co = colOut.value, cx = across / 2, st = 'stroke="#3c4858" stroke-width="0.8" vector-effect="non-scaling-stroke"';
      const r = (x, y, w, h, fill, extra = '') => (w > 0 && h > 0 ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${st} ${extra}/>` : '');
      const body = 'url(#sg)';
      let shapes = '';
      if (kind === 'pipe') {
        const w = Math.max(gap, Math.min(fi, fo) || gap);
        shapes = r(cx - w / 2, 0.5, w, depth - 1, 'url(#sp)', `rx="${w / 2}"`);
      } else if (kind === 'bay') {
        // Труба с адаптером, поставленная прямо (горизонтально, без поворота): круг на глубину рамы
        const rr = Math.min(across, depth) / 2 - 0.5;
        shapes = `<ellipse cx="${cx}" cy="${depth / 2}" rx="${rr}" ry="${depth / 2 - 0.5}" fill="url(#sp)" ${st}/>`;
      } else if (kind === 'corner') {
        // Угловой квадрат: квадратная стойка с армированием
        const s2 = Math.min(across, depth) / 2 - 0.5;
        shapes = r(cx - s2, depth / 2 - s2, 2 * s2, 2 * s2, body) + r(cx - s2 * 0.45, depth / 2 - s2 * 0.45, s2 * 0.9, s2 * 0.9, '#9aa3ad');
      } else {
        shapes = r(cx - fo / 2, 0, fo, tOut, co) + r(cx - fi / 2, tOut + D, fi, tIn, ci);
        if (gap > 0.5) shapes += r(cx - gap / 2, tOut, gap, D, body);
        if (kind === 'strip' && gap > 4) shapes += `<line x1="${cx - gap * 0.3}" y1="${tOut}" x2="${cx - gap * 0.3}" y2="${tOut + D}" stroke="#000" stroke-opacity=".25"/><line x1="${cx + gap * 0.3}" y1="${tOut}" x2="${cx + gap * 0.3}" y2="${tOut + D}" stroke="#000" stroke-opacity=".25"/>`;
        if (kind === 'plate' || gap <= 0.5) shapes += `<line x1="${cx}" y1="${tOut}" x2="${cx}" y2="${tOut + D}" stroke="#2a2f35" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`;
      }
      const defs = `<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${co}"/><stop offset=".48" stop-color="${co}"/><stop offset=".52" stop-color="${ci}"/><stop offset="1" stop-color="${ci}"/></linearGradient>`
        + `<radialGradient id="sp" cx=".35" cy=".4" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="${ci}"/><stop offset="1" stop-color="#8a949f"/></radialGradient></defs>`;
      const [w, h] = vertical ? [across, depth] : [depth, across];
      const g = vertical ? shapes : `<g transform="matrix(0 1 1 0 0 0)">${shapes}</g>`;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${defs}${g}</svg>`;
    }

    // ---------- Эркер и угол 90° в объёме ----------
    // Изделие делится на блоки по вертикальным соединителям «эркер» / «угол» — между блоками рядом и внутри рядов
    // «друг над другом» (bayTurn.js); блок поворачивается вокруг осей своего ряда левее него, дальние края уходят
    // к помещению (эркер выпуклый на улицу), угол внутри = angle.
    const bay = computed(() => bayLayout(g.value));
    /** Группа детали по точке (мм): 's' + оси, на которые она повёрнута ('s' — без поворота). */
    const grpOf = (xmm, ymm) => 's' + bay.value.keyOf(bay.value.chainAt(xmm, ymm));
    /** Отрезок [a, b] (мм) на высоте y по блокам — для подоконника, отлива, доборов во всю ширину. */
    const spans = (a, b, y) => bay.value.spans(a, b, y).map((s) => ({ ...s, grp: 's' + bay.value.keyOf(s.chain) }));

    /**
     * Ось трубы / углового квадрата: l, r — ось в координатах левого и правого блока (мм по развёртке), z — по глубине (px:
     * 0 — середина рамы, улица — минус). По каталогу (axis = [a, q, p], обновление 054) торец рамы — в «a» от оси,
     * ось — в «q» от уличной плоскости; без размеров каталога — середина зазора на середине глубины. Как в «Живом».
     */
    function axisOf(line) {
      const j = line.j, ax = Array.isArray(j.axis) && +j.axis[0] > 0 ? j.axis.map(Number) : null;
      const ea = ax ? ax[0] : j.w / 2;
      return { ax, l: j.x + ea, r: j.x + j.w - ea, z: ax ? -d.value / 2 + ax[1] * k.value : 0 };
    }
    /**
     * Поворот вокруг оси (CSS). shift — для блока справа: сначала сдвиг, чтобы его торец встал в «a» от оси
     * (на развёртке между рамами зазор по контуру замера, а в объёме рамы стоят у трубы), затем поворот.
     */
    function axisTurn(line, t, shift = true) {
      const L = axisOf(line), K = k.value, x = L.l * K;
      const out = t ? [`translate3d(${x}px, 0, ${L.z}px)`, `rotateY(${t}deg)`, `translate3d(${-x}px, 0, ${-L.z}px)`] : [];
      if (shift && Math.abs(L.l - L.r) > 0.01) out.push(`translateX(${(L.l - L.r) * K}px)`);
      return out.join(' ');
    }
    /**
     * Оси в объёме, как в «Живом». Труба с адаптером — круглая, Ø по каталогу, на оси, в группе, повёрнутой на половину
     * угла: дуга с улицы от рамы до рамы — в цвет снаружи, дуга в комнату — в цвет изнутри; на торцах — сечение
     * с армированием. Адаптеры — от торца рамы до трубы, с блоком своей стороны. Угловой квадрат 90° — стойка w×w на оси,
     * вместе с левым блоком (правый прилегает к соседней грани).
     */
    function hinges3d(out, face) {
      const B = bay.value, K = k.value, D = d.value, Dm = D / K;
      for (const h of B.hinges) {
        const line = h.line, j = line.j, L = axisOf(line), title = j.name;
        const y0 = h.y0 * K, len = (h.y1 - h.y0) * K, cx = L.l * K;
        const w = L.ax ? (+j.width || +j.size || L.ax[1] + L.ax[2]) : 0;
        if (j.kind === 'corner') {
          const s = (L.ax ? w : Math.max(j.w, Dm)) * K;
          out.push(...face(cx - s / 2, y0, s, len, L.z - s / 2, s, colIn.value, 0.3).map((f) => ({ ...f, title, grp: 's' + B.keyOf(h.chain) })));
          continue;
        }
        const r = (L.ax ? w / 2 : Math.hypot(Math.max(j.w, 20) / 2, Dm / 2) + 1) * K;
        const N = 28, fw = 2 * r * Math.tan(Math.PI / N) + 0.8, room = 90 + line.t / 2, grp = 'j' + B.keyOf(h.chain) + ':' + line.i;
        const pipe=jointProfile(j);
        if(pipe){
          jointFaces(out,pipe,true,cx,y0,len,L.z,K,K,colIn.value,colOut.value,core.value,title,grp);
          continue;
        }
        for (let n = 0; n < N; n++) {
          const th = -180 + (n + 0.5) * (360 / N);                       // 0 — в комнату, ±180 — на улицу
          const col = Math.abs(th) < room ? colIn.value : colOut.value;
          const lit = Math.cos(((th + 35) * Math.PI) / 180);             // свет — из комнаты слева
          const ov = lit > 0 ? `rgb(255 255 255 / ${(0.42 * lit).toFixed(3)})` : `rgb(0 0 0 / ${(-0.3 * lit).toFixed(3)})`;
          out.push({ cls: 'f-pipe', title, grp, style: { left: cx - fw / 2 + 'px', top: y0 + 'px', width: fw + 'px', height: len + 'px',
            background: `linear-gradient(${ov}, ${ov}), ${col}`, transform: `translateZ(${L.z}px) rotateY(${th}deg) translateZ(${r}px)` } });
        }
        // Торцы: стенка ПВХ, камера, стальное армирование внутри
        for (const y of [y0, y0 + len]) {
          out.push({ cls: 'f-pipe-cap', title: title + ' — сечение', grp, style: { left: cx - r + 'px', top: y - r + 'px', width: 2 * r + 'px', height: 2 * r + 'px',
            background: `radial-gradient(circle closest-side, #b9c0c7 0 50%, #66707b 50% 57%, #30363d 57% 80%, ${colIn.value} 80% 95%, #3c4858 95%)`,
            transform: `translateZ(${L.z}px) rotateX(90deg)` } });
        }
      }
      // Адаптеры: от торца рамы до трубы (заходят в её паз на 3 мм), по высоте своего соединителя, с блоком своей стороны
      for (const j of g.value.connectors || []) {
        if (!j.adapter || j.kind === 'corner' || !B.isHinge(j)) continue;
        const line = B.lines.find((x) => x.js.includes(j)), L = axisOf(line);
        if (!L.ax) continue;
        const rt = (+j.width || +j.size || L.ax[1] + L.ax[2]) / 2;
        const t = (L.ax[0] - rt + 3) * K, half = Math.min(D / 2 - 3 * K, (rt - 5) * K);
        const z0 = Math.max(-D / 2 + 2 * K, L.z - half), z1 = Math.min(D / 2 - 2 * K, L.z + half);
        const left = B.chainAt(j.x - 1, j.y + j.h / 2), title = j.adapter_name || 'Адаптер трубы';
        for (const [chain, x0] of [[left, j.x * K], [[...left, line.i], (j.x + j.w) * K - t]]) {
          const right=chain!==left, profile=adapterProfile(j,right);
          if(profile){
            jointFaces(out,profile,true,(right?j.x+j.w-profile.across/2:j.x+profile.across/2)*K,j.y*K,j.h*K,0,K,K,colIn.value,colOut.value,core.value,title,'s'+B.keyOf(chain));
            continue;
          }
          out.push(...face(x0, j.y * K, t, j.h * K, z0, z1 - z0, colIn.value, 0.35).map((f) => ({ ...f, title, grp: 's' + B.keyOf(chain) })));
        }
      }
    }

    const addons3d = computed(() => {
      const K = k.value, D = d.value, out = [];
      const face = (x, y, w, h, z0, depth, color, dark = 0.22) => {
        const list = boxFaces(x, y, w, h, z0, depth, { color, dark });
        list[0].style.background = `linear-gradient(90deg, rgb(255 255 255 / 35%), rgb(255 255 255 / 0) 40%, rgb(0 0 0 / 10%)), ${color}`;
        list.push({ cls: 'f-front', style: { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', background: colOut.value, transform: `translateZ(${z0}px) rotateY(180deg)`, backfaceVisibility: 'hidden' } });
        list[0].style.backfaceVisibility = 'hidden';
        return list;
      };
      // Пилястры на импостах — короб снаружи на всю длину (от рамы до рамы), цвет — наружный
      for (const m of g.value.mullions || []) {
        const p = m.pilaster;
        if (!p) continue;
        const v = m.dir === 'v', dep = mm(p.d);
        const x = v ? (m.x1 - p.w / 2) * K : p.from * K, y = v ? p.from * K : (m.y1 - p.w / 2) * K;
        const w = v ? p.w * K : (p.to - p.from) * K, h = v ? (p.to - p.from) * K : p.w * K;
        const grp = grpOf(v ? m.x1 : (p.from + p.to) / 2, v ? (p.from + p.to) / 2 : m.y1);
        out.push(...face(x, y, w, h, -D / 2 - dep, dep, filmOut.value, 0.28).map((f2) => ({ ...f2, title: p.name, grp })));
      }
      for (const a of g.value.addons || []) {
        const aw = Math.max(a.w, 4), h = Math.max(a.h, 4) * K;
        // Добор сверху / снизу во всю ширину — по кускам на каждый блок эркера
        const horiz = a.side === 'top' || a.side === 'bottom' || a.w > a.h * 3;
        for (const sp of horiz ? spans(a.x, a.x + aw, a.y + a.h / 2) : [{ a: a.x, b: a.x + aw, grp: grpOf(a.x + aw / 2, a.y + a.h / 2) }]) {
          const faces = face(sp.a * K, a.y * K, (sp.b - sp.a) * K, h, -D / 2, D, colIn.value);
          const section = proplex(a.sku);
          if (section?.name === 'Расширитель' && /проплекс|proplex/i.test(a.name || '')) {
            const end = extensionEnd(section,a.side);
            for (const i of horiz ? [1,2] : [3,4]) faces[i].style.background = end;
          }
          out.push(...faces.map((f) => ({ ...f, title: a.name, grp: sp.grp })));
        }
      }
      // Соединители блоков в объёме: вставка между рамами на всю глубину + накладки изнутри/снаружи
      // (планка — тонкая, H-профиль — полки потолще, труба — выпуклый цилиндр, эркер/угол — гранёный).
      // Ось эркера / угла — в своей группе (повёрнута на половину угла), одним куском через ряды; горизонтальный
      // соединитель между рядами с эркером — по кускам между осями (каждый с блоком), остальные — с блоком
      const B = bay.value, conns = [];
      hinges3d(out, face);
      for (const j of g.value.connectors || []) {
        if (B.isHinge(j)) continue;
        if (j.dir === 'h' && B.any) for (const p of B.pieces(j.x, j.x + j.w, j.y + j.h / 2)) conns.push({ j: { ...j, x: p.a, w: p.b - p.a }, jgrp: 's' + B.keyOf(p.chain) });
        else conns.push({ j, jgrp: grpOf(j.x + j.w / 2, j.y + j.h / 2) });
      }
      for (const { j, jgrp } of conns) {
        const v = j.dir === 'v', title = j.name, n0 = out.length;
        const profile=jointProfile(j);
        if(profile){
          const finish=(side,color)=>g.value.film?.[side] && 'lam' in j && ![side,'both'].includes(j.lam)?core.value:color;
          jointFaces(out,profile,v,(j.x+(v?j.w/2:0))*K,(j.y+(v?0:j.h/2))*K,(v?j.h:j.w)*K,mm(profile.offset),K,mm(1),finish('in',colIn.value),finish('out',colOut.value),core.value,title,jgrp);
          continue;
        }
        const gap = Math.max(0, v ? j.w : j.h);                  // мм поперёк
        const fi = +(j.face_in ?? 0), fo = +(j.face_out ?? 0);
        // Толщина накладок изнутри/снаружи (px по глубине)
        const tk = { plate: 3, h: 7, pipe: 0, bay: 0, corner: 0, strip: 0 }[j.kind] ?? 0;
        const tOf = (fw) => (fw <= 0 ? 0 : j.kind === 'pipe' ? mm(fw * 0.35) : j.kind === 'bay' || j.kind === 'corner' ? mm(fw * 0.18) : mm(tk));
        const tIn = tOf(fi), tOut = tOf(fo);
        // Вставка между рамами: только лицевые плоскости (боковины скрыты рамами, торцы — сечением ниже)
        if (gap > 2) {
          out.push(...face(j.x * K, j.y * K, Math.max(j.w, 2) * K, Math.max(j.h, 2) * K, -D / 2, D, colIn.value, 0.3)
            .filter((_, i) => i === 0 || i === 5).map((f) => ({ ...f, title })));
        }
        // Накладки: лицо + длинные кромки (торцы закрывает сечение)
        for (const [fw, inside, t] of [[fi, true, tIn], [fo, false, tOut]]) {
          if (fw <= 0 || t <= 0.3) continue;
          const x = v ? (j.x + j.w / 2 - fw / 2) * K : j.x * K, y = v ? j.y * K : (j.y + j.h / 2 - fw / 2) * K;
          const w = v ? fw * K : j.w * K, h = v ? j.h * K : fw * K;
          const col = inside ? colIn.value : colOut.value;
          const z0 = inside ? D / 2 : -D / 2 - t;
          const list = boxFaces(x, y, w, h, z0, t, { color: col, dark: j.kind === 'h' ? 0.32 : 0.2 }).filter((_, i) => (v ? i <= 2 : i === 0 || i >= 3));
          const dirG = v ? 90 : 180;
          list[0].style.background = j.kind === 'pipe'
            ? `linear-gradient(${dirG}deg, rgb(0 0 0 / 30%), rgb(255 255 255 / 70%) 32%, rgb(255 255 255 / 10%) 55%, rgb(0 0 0 / 38%)), ${col}`
            : j.kind === 'bay' || j.kind === 'corner'
              ? `linear-gradient(${dirG}deg, rgb(255 255 255 / 55%) 0 49.5%, rgb(0 0 0 / 20%) 50.5% 100%), ${col}`
              : `linear-gradient(${dirG}deg, rgb(255 255 255 / 50%), rgb(255 255 255 / 0) 18%, rgb(0 0 0 / 0) 82%, rgb(0 0 0 / 18%)), ${col}`;
          if (j.kind === 'pipe') list[0].style.borderRadius = Math.min(w, h) / 2 + 'px';
          if (!inside) list[0].style.transform = `translateZ(${z0}px) rotateY(180deg)`;
          out.push(...list.map((f) => ({ ...f, title })));
        }
        // Сечение профиля на торцах (сверху/снизу у вертикального, слева/справа у горизонтального) — видно форму: H, планку, трубу, эркер
        const across = Math.max(gap, fi, fo, 4) * K;           // px поперёк
        const depthPx = tOut + D + tIn;                         // px по глубине (0 — снаружи)
        const svg = sectionSvg(j.kind, across, depthPx, gap * K, fi * K, fo * K, tIn, tOut, D, v);
        const cx = v ? (j.x + j.w / 2) * K : (j.y + j.h / 2) * K;
        const ends = v ? [j.y * K, (j.y + j.h) * K] : [j.x * K, (j.x + j.w) * K];
        for (const e of ends) {
          const style = v
            ? { left: cx - across / 2 + 'px', top: e + 'px', width: across + 'px', height: depthPx + 'px', transformOrigin: 'center top', transform: `translateZ(${-D / 2 - tOut}px) rotateX(90deg)` }
            : { left: e + 'px', top: cx - across / 2 + 'px', width: depthPx + 'px', height: across + 'px', transformOrigin: 'left center', transform: `translateZ(${-D / 2 - tOut}px) rotateY(-90deg)` };
          out.push({ cls: 'f-cap', style: { ...style, backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundSize: '100% 100%' }, title: title + ' — сечение' });
        }
        for (let q = n0; q < out.length; q++) out[q].grp = jgrp;
      }
      const H = g.value.height * K;
      // Подоконник — под подставочным профилем, если он есть
      const bottomAdd = Math.max(0, ...(g.value.addons || []).filter((a) => a.side === 'bottom').map((a) => a.y + a.h - g.value.height));
      if (g.value.sill) {
        const ovm = g.value.sill_overhang ?? 50, th = Math.max(3, 20 * K), dep = (g.value.sill_depth || 250) * K;
        for (const sp of spans(-ovm, g.value.width + ovm, g.value.height)) {
          out.push(...face(sp.a * K, H + bottomAdd * K, (sp.b - sp.a) * K, th, -D * 0.1, D * 0.6 + dep, g.value.acc?.sill || '#f7f7f5', 0.12)
            .map((f) => ({ ...f, title: 'Подоконник', grp: sp.grp })));
        }
      }
      if (g.value.drip) {
        const dep = (g.value.drip_depth || 150) * K, th = Math.max(2, 6 * K);
        for (const sp of spans(-40, g.value.width + 40, g.value.height)) {
          out.push(...face(sp.a * K, H + bottomAdd * K, (sp.b - sp.a) * K, th, -D / 2 - dep, dep + D * 0.3, g.value.acc?.drip || '#eef0f2', 0.2)
            .map((f) => ({ ...f, title: 'Отлив', grp: sp.grp })));
        }
      }
      return out;
    });

    let unbindPinch;
    onMounted(() => {
      unbindPinch = bindPinch(box.value, factor => {
        zoom.value = Math.min(5, Math.max(1, zoom.value * factor));
      }, () => props.interactive);
    });
    onBeforeUnmount(() => unbindPinch?.());
    function wheel(e) {
      if (!props.interactive || !e.deltaY || e.ctrlKey || (e.deltaY>0 && zoom.value===1)) return;
      e.preventDefault();
      zoom.value=Math.min(5, Math.max(1, zoom.value*(e.deltaY<0 ? 1.15 : 1/1.15)));
    }
    function inspect(e,f) {
      if (f.role?.field!=null)return;
      if (f.role && Math.hypot(e.clientX-press.x,e.clientY-press.y)<5) emit('inspect',f.role);
    }
    // Для плоского фасада все три оси в одном масштабе. Общая плоскость остекления z = 0.
    const facadeFaces=computed(()=>{
      const model=g.value;
      if(model.kind!=='facade' || !model.facade_bars?.length || bay.value.any || model.frames?.length>1 || model.shape || model.addons?.length) return [];
      const K=k.value, faces=[], part=r=>props.sections.find(x=>x.role===r);
      function solid(r,z,depth,role,title,front,back) {
        if (!(depth>0 && r.w>0 && r.h>0)) return;
        const x=r.x*K,y=r.y*K,w=r.w*K,h=r.h*K;
        const list=boxFaces(x,y,w,h,z*K,depth*K,{color:role?.field!=null?'#323c46':front});
        list[0].style.background=front;
        list.push({style:{...list[0].style,background:back,transform:'translateZ('+z*K+'px) rotateY(180deg)'}});
        for(const f of list) faces.push({style:f.style,role,title});
      }
      for(const c of model.cells){
        if(c.void)continue;
        const t=+c.glass?.thickness;
        if(!t)return [];
        solid(c.light,-t,t,{field:c.path},'Стеклопакет '+t+' мм',glassTint(c.glass),glassTint(c.glass));
      }
      for(const c of model.cells)for(const p of c.parts||[]){
        const t=+c.glass?.thickness;
        for(const r of glazingBars(p)){
          const color=p.bars.hex||'#ffffff';
          solid(r,0.05,0.5,null,'Раскладка',color,color);
          solid(r,-t-0.55,0.5,null,'Раскладка',color,color);
        }
      }
      const glass=Math.max(0,...model.cells.map(c=>+c.glass?.thickness||0));
      for(const r of model.facade_bars){
        const role=r.dir==='v'?'frame':'mullion', a=part(role);
        const depth=Number(String(r.dims||'').split(/[xх×]/i)[1]) || a?.depth || (role==='frame'?props.depth:0);
        if(!depth)return [];
        solid(r,0,depth,r.axis_key?r:role,(a?.label||'Стойка')+' '+depth+' мм · рез '+r.len+' мм',colIn.value,colOut.value);
        // Закрываем торец по периметру и между соседними пакетами до прижима.
        if(glass>0)solid(r,-glass,glass,r.axis_key?r:role,'Термомост','#37434d','#37434d');
        let z=-glass;
        for(const key of ['fac_press','fac_cap']){
          const b=part(key);
          if(!b?.depth)continue;
          z-=b.depth;
          const dx=(r.w-b.face)/2,dy=(r.h-b.face)/2;
          const box=r.dir==='v'?{...r,x:r.x+dx,w:b.face}:{...r,y:r.y+dy,h:b.face};
          solid(box,z,b.depth,key,b.label+' '+b.dims+' мм',colOut.value,colOut.value);
        }
      }
      return faces;
    });
    const bodyStyle = computed(() => ({
      inset:(50-detail.value*50)+'%', transform: `scale(${zoom.value/detail.value}) rotateX(${props.ax}deg) rotateY(${props.ay}deg)` }));
    const faceStyle = (deg) => ({ transform: `rotateY(${deg}deg) translateZ(${d.value / 2}px)` });
    // Торцы рам: сечение профиля на всю глубину; на 1 px шире глубины и на 0,6 px внутри — заходят под лицевые грани,
    // на углах нет светлой щели при повороте
    /** Боковой торец (x — px): −90 — смотрит влево, 90 — вправо. */
    const vside = (x, deg, top, h) => ({ left: x - (d.value + 2) / 2 + (deg < 0 ? 0.6 : -0.6) + 'px', top: top + 'px', width: d.value + 2 + 'px', height: h + 'px',
      background: band(deg > 0 ? 90 : 270), transform: `rotateY(${deg}deg)` });
    /** Верхний / нижний торец (y — px): 90 — смотрит вверх, −90 — вниз. */
    const hcap = (y, deg, left, w) => ({ left: left + 'px', top: y - (d.value + 2) / 2 + (deg > 0 ? 0.6 : -0.6) + 'px', width: w + 'px', height: d.value + 2 + 'px',
      background: band(deg > 0 ? 180 : 0), transform: `rotateX(${deg}deg)` });
    /** Рамы блоков (у старых снимков — одна на весь габарит). */
    const frameRects = computed(() => (g.value.frames?.length ? g.value.frames : [{ x: 0, y: 0, w: g.value.width, h: g.value.height }]));

    /**
     * Что рисуем: блоки (обрезка лица рамы, торцы, створки, сетки, доборы — каждый со своим поворотом) и оси
     * эркера / угла между ними. Поворот блока = цепочка поворотов вокруг осей его ряда слева от него; всё изделие
     * развёрнуто так, чтобы крайние блоки смотрели симметрично. Обычное окно — один блок без поворота.
     * Блок с теми же поворотами в разных рядах — одна группа, лицо рамы — по кускам (ряд × блок).
     */
    const view3d = computed(() => {
      const K = k.value, W = g.value.width, B = bay.value;
      const R = (xmm, t) => (t ? `translateX(${xmm * K}px) rotateY(${t}deg) translateX(${-xmm * K}px)` : '');
      const tf = (chain, extra = []) => [R(W / 2, B.center), ...chain.map((i) => axisTurn(B.lines[i], B.lines[i].t)), ...extra].filter(Boolean).join(' ') || 'none';
      const pick = (list, id) => list.filter((f) => (f.grp || 's') === id);
      const groups = new Map();
      const group = (id, transform) => {
        if (!groups.has(id)) {
          groups.set(id, { id, style: { transform }, crops: [], reveals: pick(reveals.value, id).map((r) => r.style),
            addons: pick(addons3d.value, id), nets: pick(nets.value, id), sashes: pick(sashes.value, id) });
        }
        return groups.get(id);
      };
      for (const b of B.bands) {
        for (const s of B.segments(b)) {
          const gr = group('s' + B.keyOf(s.chain), tf(s.chain));
          const cr = { x: s.x0, y: b.y0, w: Math.max(1, s.x1 - s.x0), h: Math.max(1, b.y1 - b.y0) };
          const box = { left: cr.x * K + 'px', top: cr.y * K + 'px', width: cr.w * K + 'px', height: cr.h * K + 'px', right: 'auto', bottom: 'auto' };
          // Торцы — по краям рам в этом куске
          const sides = [];
          for (const f of frameRects.value) {
            const x0 = Math.max(f.x, cr.x), x1 = Math.min(f.x + f.w, cr.x + cr.w), y0 = Math.max(f.y, cr.y), y1 = Math.min(f.y + f.h, cr.y + cr.h);
            if (x1 - x0 < 0.5 || y1 - y0 < 0.5) continue;
            if (Math.abs(x0 - f.x) < 0.5) sides.push({ cls: 'turn3d__side--v', style: vside(x0 * K, -90, y0 * K, (y1 - y0) * K) });
            if (Math.abs(x1 - f.x - f.w) < 0.5) sides.push({ cls: 'turn3d__side--v', style: vside(x1 * K, 90, y0 * K, (y1 - y0) * K) });
            if (Math.abs(y0 - f.y) < 0.5) sides.push({ cls: 'turn3d__side--h', style: hcap(y0 * K, 90, x0 * K, (x1 - x0) * K) });
            if (Math.abs(y1 - f.y - f.h) < 0.5) sides.push({ cls: 'turn3d__side--h', style: hcap(y1 * K, -90, x0 * K, (x1 - x0) * K) });
          }
          gr.crops.push({ crop: cr, faceIn: { ...faceStyle(0), ...box }, faceOut: { ...faceStyle(180), ...box }, sides });
        }
      }
      // Оси трубы / углового квадрата: повёрнуты на половину своего угла вокруг оси
      for (const h of B.hinges) group('j' + B.keyOf(h.chain) + ':' + h.line.i, tf(h.chain, [axisTurn(h.line, h.line.t / 2, false)]));
      return [...groups.values()];
    });

    /**
     * Москитные сетки в объёме: рамка из профиля (ширина frame_w) в цвете сетки, полотно-сетка, крепления и язычки ручек.
     * Наружная — снаружи на раме, Z-крепления сверху и снизу. Внутренняя — вставляется изнутри в проём рамы при открытой
     * створке и стоит в глубине профиля перед створкой (смотрит на улицу); фиксаторы — внутри профиля, по бокам проёма.
     */
    const nets = computed(() => {
      const K = k.value, D = d.value, out = [];
      for (const c of g.value.cells || []) {
        const m = c.mesh_geo;
        if (!m || !c.sash || !c.light) continue;
        const n0 = out.length, grp = grpOf(c.light.x + c.light.w / 2, c.light.y + c.light.h / 2);
        const add = +m.add || 0, fw = Math.max(4, (+m.frame_w || 25) * K), th = Math.max(5, mm(14));
        const R = { x: (c.light.x - add) * K, y: (c.light.y - add) * K, w: (c.light.w + 2 * add) * K, h: (c.light.h + 2 * add) * K };
        const inner = m.place === 'in';
        const z0 = inner ? -D / 2 + mm(4) : -D / 2 - th - mm(4);       // по глубине: внутренняя — в проёме рамы, у наружного края
        const face = z0;                                                  // лицо смотрит на улицу
        const col = m.hex || '#f4f5f7';
        // Объём профиля рамки: светлая кромка сверху, тень снизу — сетка читается даже на раме того же цвета
        const bevel = (dir) => `linear-gradient(${dir}, rgb(255 255 255 / .55), rgb(255 255 255 / 0) 35%, rgb(0 0 0 / 0) 60%, rgb(0 0 0 / .22)), ${col}`;
        const title = (inner ? 'Внутренняя (вставная)' : 'Наружная') + ' москитная сетка ' + m.w + '×' + m.h + ' мм · ' + m.system + (m.mesh ? ' · ' + m.mesh : '');
        // Тень сетки на раму (только у наружной — она стоит перед рамой)
        if (!inner) {
          out.push({ cls: 'n3d-shadow', title, style: { left: R.x + mm(6) + 'px', top: R.y + mm(8) + 'px', width: R.w + 'px', height: R.h + 'px',
            transform: 'translateZ(' + (-D / 2 - 0.6) + 'px)', '--fw': fw + 'px' } });
        }
        const bar = (x, y, w, h, dir) => {
          const f2 = boxFaces(x, y, w, h, z0, th, { color: col, dark: 0.3 });
          f2[0].cls += ' n3d-frame';
          f2[0].style.background = bevel(dir);
          f2[0].style.transform = 'translateZ(' + face + 'px)';
          f2.forEach((x2) => { x2.title = title; });
          out.push(...f2);
        };
        bar(R.x, R.y, R.w, fw, '180deg');
        bar(R.x, R.y + R.h - fw, R.w, fw, '180deg');
        bar(R.x, R.y + fw, fw, R.h - 2 * fw, '90deg');
        bar(R.x + R.w - fw, R.y + fw, fw, R.h - 2 * fw, '90deg');
        // Полотно — чуть в глубине рамки
        out.push({ cls: 'n3d-mesh', title, style: { left: R.x + fw + 'px', top: R.y + fw + 'px', width: R.w - 2 * fw + 'px', height: R.h - 2 * fw + 'px',
          transform: 'translateZ(' + (z0 + th * 0.55) + 'px)' } });
        // Бесшумный комарик в углу полотна
        const bug = Math.max(12, 60 * K);
        out.push({ cls: 'n3d-bug', title: 'Москитная сетка', style: { left: R.x + R.w - fw - bug * 1.25 + 'px', top: R.y + R.h - fw - bug * 1.25 + 'px', width: bug + 'px', height: bug + 'px',
          transform: 'translateZ(' + (z0 + th * 0.55 - 0.5) + 'px)' } });
        // Крепления — в цвет профиля сетки, с обводкой. Наружная: Z-крепления на раме сверху и снизу (заходят за рамку сетки);
        // внутренняя: фиксаторы по кромкам проёма (внутри профиля)
        const n = Math.max(2, +m.mounts || 4), half = Math.ceil(n / 2);
        const mount = (x, y, w, h, z, dep) => {
          const f2 = boxFaces(x, y, w, h, z, dep, { color: col, dark: 0.35 });
          f2[0].cls += ' n3d-mount';
          f2[0].style.background = bevel('180deg');
          f2[0].style.transform = 'translateZ(' + (z - 0.4) + 'px)';
          f2.forEach((x2) => { x2.title = (inner ? 'Фиксатор' : 'Z-крепление') + ' москитной сетки (в цвет профиля)'; });
          out.push(...f2);
        };
        const mw = Math.max(7, mm(40)), mh = Math.max(6, fw * 0.55 + mm(12));
        for (let i = 0; i < half; i++) {
          const t = (i + 1) / (half + 1);
          if (inner) {
            mount(R.x, R.y + R.h * t - mw / 2, Math.max(4, fw * 0.45), mw, z0 - 0.5, th + 1);
            if (i + half < n) mount(R.x + R.w - Math.max(4, fw * 0.45), R.y + R.h * t - mw / 2, Math.max(4, fw * 0.45), mw, z0 - 0.5, th + 1);
          } else {
            // верх: от рамы окна поверх рамки сетки; низ — так же
            mount(R.x + R.w * t - mw / 2, R.y - mm(10), mw, mh, z0 - mm(3), th + mm(7));
            if (i + half < n) mount(R.x + R.w * t - mw / 2, R.y + R.h - mh + mm(10), mw, mh, z0 - mm(3), th + mm(7));
          }
        }
        // Ручки-язычки: выступают из рамки сетки, с петелькой — видны снаружи
        const hn = Math.max(0, +m.handles || 0);
        const tw = Math.max(8, mm(46)), tl = Math.max(7, mm(30));
        for (let i = 0; i < hn; i++) {
          const t = hn === 1 ? 0.5 : 0.14 + 0.72 * i / Math.max(1, hn - 1);
          if (inner) {
            // у вставной — язычок сбоку посередине высоты
            out.push({ cls: 'n3d-tab n3d-tab--side', title: 'Ручка москитной сетки', style: { left: R.x + fw * 0.35 + 'px', top: R.y + R.h * t - tw / 2 + 'px', width: tl + 'px', height: tw + 'px',
              background: bevel('90deg'), transform: 'translateZ(' + (face - 0.8) + 'px)' } });
          } else {
            out.push({ cls: 'n3d-tab', title: 'Ручка москитной сетки', style: { left: R.x + R.w * t - tw / 2 + 'px', top: R.y + R.h - fw * 0.4 + 'px', width: tw + 'px', height: tl + 'px',
              background: bevel('180deg'), transform: 'translateZ(' + (face - 0.8) + 'px)' } });
          }
        }
        for (let q = n0; q < out.length; q++) out[q].grp = grp;
      }
      return out;
    });

    /** Откосы проёмов створок: стенки на всю глубину рамы, видны, когда створка открыта. */
    const reveals = computed(() => {
      const K = k.value, D = d.value, out = [];
      const bg = `linear-gradient(90deg, ${filmIn.value} 0 2.5%, ${core.value} 2.5% 48%, #2a2f35 48% 52%, ${core.value} 52% 97.5%, ${filmOut.value} 97.5%), ${core.value}`;
      for (const c of g.value.cells || []) {
        if (!c.sash) continue;
        const L = { x: c.light.x * K, y: c.light.y * K, w: c.light.w * K, h: c.light.h * K };
        const n0 = out.length, grp = grpOf(c.light.x + c.light.w / 2, c.light.y + c.light.h / 2);
        // Штульповая пара: со стороны стыка створок проём общий — боковой грани (откоса рамы) там нет
        const shts = g.value.cells.filter((x) => x.shtulp).map((x) => x.shtulp);
        const atSht = (e) => shts.some((t) => e > t.x - 90 && e < t.x + t.w + 90 && t.y < c.light.y + c.light.h && t.y + t.h > c.light.y);
        if (!atSht(c.light.x)) out.push({ left: L.x - 0.6 - D / 2 + 'px', top: L.y + 'px', width: D + 'px', height: L.h + 'px', background: bg, transform: 'rotateY(90deg)', filter: 'brightness(.82)' });
        if (!atSht(c.light.x + c.light.w)) out.push({ left: L.x + L.w + 0.6 - D / 2 + 'px', top: L.y + 'px', width: D + 'px', height: L.h + 'px', background: bg, transform: 'rotateY(90deg)', filter: 'brightness(.7)' });
        out.push({ left: L.x + 'px', top: L.y - 0.6 - D / 2 + 'px', width: L.w + 'px', height: D + 'px', background: bg.replace('90deg', '0deg'), transform: 'rotateX(90deg)', filter: 'brightness(.65)' });
        // Что видно в открытом проёме: изнутри — улица, снаружи — комната
        out.push({ left: L.x + 'px', top: L.y + L.h + 0.6 - D / 2 + 'px', width: L.w + 'px', height: D + 'px', background: bg.replace('90deg', '0deg'), transform: 'rotateX(90deg)', filter: 'brightness(.9)' });
        for (let q = n0; q < out.length; q++) out[q] = { grp, style: out[q] };
      }
      return out;
    });

    /** Сечение профиля по глубине (снаружи → внутрь). */
    const section = (dir) => `linear-gradient(${dir}deg, ${filmOut.value} 0 3%, ${core.value} 3% 22%, #2a2f35 22% 25%, ${core.value} 25% 78%, #2a2f35 78% 81%, ${core.value} 81% 97%, ${filmIn.value} 97% 100%)`;
    /** Нахлёст створки: тело + плёнка изнутри (сторона комнаты — конец глубины). */
    const lipSection = (dir) => `linear-gradient(${dir}deg, ${core.value} 0 90%, ${filmIn.value} 90% 100%)`;
    /** Тело створки в проёме: плёнка снаружи, тело, паз уплотнителя. */
    const bodySection = (dir) => `linear-gradient(${dir}deg, ${filmOut.value} 0 4%, ${core.value} 4% 58%, #1c2024 58% 63%, ${core.value} 63% 100%)`;
    /** Оттенок стекла в объёме — по виду стекла. */
    /** Стекло в объёме — те же цвета, что на плоском чертеже, почти непрозрачное, с бликами. */
    const glassTint = (gl) => {
      const look = glassLook(gl);
      const tint = glassColor(gl);
      const c = tint ? [tint,tint,tint] : LOOK_TONES[look] || LOOK_TONES.clear;
      const glare = look === 'frost' || look === 'pattern' ? ''
        : 'linear-gradient(118deg, rgb(255 255 255 / 0) 34%, rgb(255 255 255 / .09) 36% 42%, rgb(255 255 255 / 0) 46% 52%, rgb(255 255 255 / .06) 53% 55%, rgb(255 255 255 / 0) 57%), ';
      return `${glare}linear-gradient(135deg, ${c[0]}, ${c[1]} 55%, ${c[2]})`;
    };
    /** Показанное состояние створок. Из поворота в откид (и обратно) — через закрытие, как у настоящей фурнитуры. */
    const shown = ref({});
    const timers = {};
    watch(() => ({ ...props.open }), (nv) => {
      const paths = new Set([...Object.keys(shown.value), ...Object.keys(nv)]);
      for (const p of paths) {
        const want = nv[p] || null, cur = shown.value[p] || null;
        clearTimeout(timers[p]);
        if (want === cur) continue;
        if (cur && want) {
          shown.value = { ...shown.value, [p]: null };
          timers[p] = setTimeout(() => { if ((props.open[p] || null) === want) shown.value = { ...shown.value, [p]: want }; }, 1250);
        } else {
          shown.value = { ...shown.value, [p]: want };
        }
      }
    }, { immediate: true, deep: true });
    onBeforeUnmount(() => Object.values(timers).forEach(clearTimeout));
    const handleCol = computed(() => (/^#[0-9a-f]{6}$/i.test(g.value.acc?.handle || '') ? g.value.acc.handle : '#f2f3f5'));

    /** Створки как коробки с петлями и ручкой. */
    const sashes = computed(() => {
      const K = k.value, D = d.value, P = mm(PROTRUDE), T = D; // толщина створки ≈ глубине рамы
      // Z-профиль: глубина нахлёста, ширина ступени (нахлёст + зазор), толщина резины
      const T1 = T * 0.36, OV = Math.max(3, ((+g.value.overlap || 8) + 5) * K), SW = Math.max(1.5, mm(3));
      const out = [];
      for (const c of g.value.cells || []) {
        const s = c.sash;
        if (!s) continue;
        const mode = shown.value[c.path] || null;
        const tilt = mode === 'tilt' || c.type === 'tilt';
        const hingeLeft = c.type.endsWith('_l');
        const doorOut = c.type.startsWith('door_out');
        const S = { x: s.x * K, y: s.y * K, w: s.w * K, h: s.h * K };
        // Две независимые оси с постоянными центрами вращения — анимация без рывков
        // Откид: верх створки отходит ≈ на 180 мм (как у фрамуги на ножницах), угол 12–30° — низкая фрамуга открывается заметно
        const tiltDeg = mode && tilt ? -Math.min(30, Math.max(12, Math.asin(Math.min(1, 180 / Math.max(1, s.h))) * 180 / Math.PI)) : 0;
        const slide = c.type.startsWith('slide');
        const turnDeg = mode && !tilt && !slide ? 62 * (hingeLeft ? -1 : 1) * (doorOut ? -1 : 1) : 0;
        // Раздвижная: наружный полоз глубже, при открытии створка уезжает в сторону
        const slideX = slide && mode ? (hingeLeft ? -1 : 1) * S.w * 0.6 : 0;
        // Дверь наружу (Т-створка): наплыв и лицо створки — с улицы, выступают над рамой; изнутри створка утоплена в проём
        const z0 = doorOut ? D / 2 - P : D / 2 + P - (slide && c.rail === 0 ? T * 0.55 : 0); // лицо створки изнутри
        // Тело створки с улицы уже створки на ступень нахлёста (OV): лицо тела — свой кусок чертежа в настоящем масштабе.
        // Весь контур створки, сжатый в тело, оставлял по краю пустую полосу (шириной с нахлёст) — сквозь неё был виден фон
        const bi = OV / K;
        const full = { x: s.x, y: s.y, w: s.w, h: s.h }, inner = { x: s.x + bi, y: s.y + bi, w: Math.max(1, s.w - 2 * bi), h: Math.max(1, s.h - 2 * bi) };
        const boxFull = { left: 0, top: 0, width: S.w + 'px', height: S.h + 'px', right: 'auto', bottom: 'auto' };
        const boxBody = { left: OV + 'px', top: OV + 'px', width: S.w - 2 * OV + 'px', height: S.h - 2 * OV + 'px', right: 'auto', bottom: 'auto' };
        // Слои по глубине [начало, толщина]: наплыв (во всю створку) и тело (уже на ступень нахлёста)
        const zLip = doorOut ? [-T, T1] : [-T1, T1 + 0.5], zBody = doorOut ? [-(T - T1), T - T1 + 0.5] : [-T, T - T1];
        const zStep = doorOut ? -(T - T1) : -T1, sealDz = doorOut ? 0.6 : -0.6;
        const secLip = (dir) => (doorOut ? `linear-gradient(${dir}deg, ${filmOut.value} 0 10%, ${core.value} 10% 100%)` : lipSection(dir));
        const secBody = (dir) => (doorOut ? `linear-gradient(${dir}deg, ${core.value} 0 37%, #1c2024 37% 42%, ${core.value} 42% 96%, ${filmIn.value} 96% 100%)` : bodySection(dir));
        const item = {
          path: c.path, open: !!mode, grp: grpOf(s.x + s.w / 2, s.y + s.h / 2),
          crop: doorOut ? inner : full,
          bodyCrop: doorOut ? full : inner,
          style: { left: S.x + 'px', top: S.y + 'px', width: S.w + 'px', height: S.h + 'px', transformOrigin: c.awning?'50% 0% 0':'50% 100% 0', transform: `translateX(${slideX}px) translateZ(${z0}px) rotateX(${tiltDeg}deg)` },
          // Ось петель: у двери наружу — на лице створки с улицы
          turn: { transformOrigin: (hingeLeft ? '0' : '100%') + ' 50% ' + (doorOut ? -T + 'px' : '0'), transform: `rotateY(${turnDeg}deg)` },
          front: { ...(doorOut ? boxBody : {}), transform: 'translateZ(0.5px)' },
          back: { ...(doorOut ? boxFull : boxBody), transform: `translateZ(${-T}px) rotateY(180deg)` },
          // Торцы створки: изнутри цвет внутренний, снаружи — наружный
          // Торцы створки — сечение профиля: наружная часть, паз уплотнителя, тело, паз, внутренний нахлёст
          // Сечение створки — буква Z: нахлёст со стороны комнаты (во всю створку) и тело в проёме рамы (уже на нахлёст)
          edges: [
            ...boxFaces(0.6, 0.6, S.w - 1.2, S.h - 1.2, zLip[0], zLip[1], { front: false, color: core.value, dark: 0.2 }).map((f, i) => ({
              ...f, style: { ...f.style, background: `linear-gradient(rgb(0 0 0 / ${[0, 0.06, 0.2, 0.02, 0.28][i]}), rgb(0 0 0 / ${[0, 0.06, 0.2, 0.02, 0.28][i]})), ${secLip(i < 2 ? 90 : 180)}` },
            })),
            ...boxFaces(OV, OV, S.w - 2 * OV, S.h - 2 * OV, zBody[0], zBody[1], { front: false, color: core.value, dark: 0.2 }).map((f, i) => ({
              ...f, style: { ...f.style, background: `linear-gradient(rgb(0 0 0 / ${[0, 0.1, 0.25, 0.04, 0.32][i]}), rgb(0 0 0 / ${[0, 0.1, 0.25, 0.04, 0.32][i]})), ${secBody(i < 2 ? 90 : 180)}` },
            })),
          ],
          // Ступень нахлёста (видна с улицы и при открытой створке) и уплотнитель притвора на ней
          step: [
            { cls: 's3d-step', style: { left: 0, top: 0, width: S.w + 'px', height: S.h + 'px', borderWidth: OV + 'px', borderColor: core.value, transform: `translateZ(${zStep}px)` } },
            { cls: 's3d-seal', style: { left: OV - SW + 'px', top: OV - SW + 'px', width: S.w - 2 * (OV - SW) + 'px', height: S.h - 2 * (OV - SW) + 'px', borderWidth: SW + 'px', transform: `translateZ(${zStep + sealDz}px)` } },
          ],
          // Стекло — в толще створки, полупрозрачное; панель рисуется на лицах
          // Стеклопакет: наружное стекло в глубине, дистанционная рамка по краю, внутреннее стекло ближе — объём при повороте
          glass: (c.parts || []).filter((p) => p.glass.kind !== 'panel').flatMap((p) => {
            const box = { left: (p.rect.x - s.x) * K + 'px', top: (p.rect.y - s.y) * K + 'px', width: p.rect.w * K + 'px', height: p.rect.h * K + 'px' };
            const z1 = -Math.min(T * 0.25, mm(14)), gap = Math.max(2, mm(Math.min(24, (p.glass.thickness || 24) * 0.7)));
            return [
              ...glazingBars(p).flatMap(bar=>[z1+0.25,z1-gap-0.25].map(z=>({
                cls:'s3d__muntin',style:{
                  left:(bar.x-s.x)*K+'px',top:(bar.y-s.y)*K+'px',width:bar.w*K+'px',height:bar.h*K+'px',
                  transform:'translateZ('+z+'px)',opacity:1,pointerEvents:'none',background:p.bars.hex||'#fff',
                  boxShadow:'inset 0 0 0 0.6px #0003',backgroundImage:'linear-gradient('+(bar.vertical?90:180)+'deg,#0002,#fff4 23%,transparent 73%,#0003)'
                }
              }))),
              { cls: 's3d__glass--back', style: { ...box, transform: `translateZ(${z1 - gap}px)`, background: glassTint(p.glass), '--sp': Math.max(2, mm(9)) + 'px' } },
              { cls: 's3d__glass--front', style: { ...box, transform: `translateZ(${z1}px)`, background: glassTint(p.glass), '--sp': Math.max(2, mm(9)) + 'px', '--seal': Math.max(1.5, mm(4)) + 'px' } },
            ];
          }),
          handle: null,
          rebate: [],
          stays: [],
          keepers: [],
        };
        // Накладные дверные петли ПВХ объёмом: планка и нижний стакан оси — на раме (стоят на месте), верхний стакан
        // с флажком — на створке (открываются с ней). Ось петель — ось поворота створки. Цвет — накладок створки
        const dh = c.no_hw || (c.hw_codes || []).includes('hidden_hinge') ? [] : (s.hinges || []).filter((h) => isDoorHinge(g.value, c, h));
        const wh = (s.hinges || []).filter(h => isTiltTurnHinge(c,h));
        if (dh.length || wh.length) {
          const cov = coverHex(c, g.value.acc), hcol = /^#[0-9a-f]{6}$/i.test(cov || '') ? cov : '#f4f5f7';
          const sg = doorOut ? -1 : 1;                     // лицо с петлями смотрит в комнату (+) или на улицу (−)
          const zFace = doorOut ? -T : 0.5, hr = DOOR_HINGE.R * K, zAx = zFace + sg * hr;
          const tone = (a) => (a >= 0 ? `linear-gradient(rgb(255 255 255 / ${a}), rgb(255 255 255 / ${a})), ${hcol}` : `linear-gradient(rgb(0 0 0 / ${-a}), rgb(0 0 0 / ${-a})), ${hcol}`);
          const sheen = `linear-gradient(100deg, rgb(255 255 255 / .5), rgb(255 255 255 / .08) 40%, rgb(0 0 0 / 0) 60%, rgb(0 0 0 / .14)), ${hcol}`;
          // Брусок от лица (zA) наружу на толщину t: боковины и крышка
          const slab = (x, y, w, hh, zA, t, radius) => [
            ...boxFaces(x, y, w, hh, Math.min(zA, zA + sg * t), t, { front: false, color: hcol, dark: 0.3 }),
            { cls: 'f-front dh3d', style: { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px', borderRadius: radius, background: sheen, transform: `translateZ(${zA + sg * t}px)` } },
          ];
          // Стакан оси — призма вокруг вертикальной оси, торцы — круги
          const barrel = (cx, y, len, zc, hr = DOOR_HINGE.R * K) => {
            const N = 14, fw = 2 * hr * Math.tan(Math.PI / N) + 0.6, list = [];
            for (let n = 0; n < N; n++) {
              const th = -180 + (n + 0.5) * (360 / N), lit = Math.cos(((th + 35 + (doorOut ? 180 : 0)) * Math.PI) / 180);
              list.push({ cls: 'f-pipe', style: { left: cx - fw / 2 + 'px', top: y + 'px', width: fw + 'px', height: len + 'px',
                background: tone(lit > 0 ? +(0.45 * lit).toFixed(3) : +(0.3 * lit).toFixed(3)), transform: `translateZ(${zc}px) rotateY(${th}deg) translateZ(${hr}px)` } });
            }
            for (const yy of [y, y + len]) list.push({ cls: 'f-pipe-cap', style: { left: cx - hr + 'px', top: yy - hr + 'px', width: 2 * hr + 'px', height: 2 * hr + 'px', background: tone(-0.1), transform: `translateZ(${zc}px) rotateX(90deg)` } });
            return list;
          };
          for (const h of dh) {
            const sh = doorHingeShape(s, h), ax = (sh.ax - s.x) * K, half = (sh.h / 2) * K;
            const f = sh.flag, p = sh.plate, title = 'Петля дверная накладная';
            // На створке: флажок и верхний стакан
            item.edges.push(...slab((f.x - s.x) * K, (f.y - s.y) * K, f.w * K, f.h * K, zFace, mm(DOOR_HINGE.flagT), sh.dir > 0 ? '0 5px 5px 0' : '5px 0 0 5px'),
              ...barrel(ax, (sh.y0 - s.y) * K, half - 0.7, zAx));
            // На раме: планка от лица рамы до лица створки и чуть выше, нижний стакан
            const zFr = sg * D / 2, tPl = P + mm(4);
            const fixed = [...slab(p.x * K, p.y * K, p.w * K, p.h * K, zFr - z0, tPl, '2px'), ...barrel(ax + S.x, (sh.y0 - s.y) * K + S.y + half, half, zAx)]
              .map((q) => ({ ...q, title, style: { ...q.style, transform: `translateZ(${z0}px) ` + q.style.transform } }));
            // Брусок планки задан в координатах изделия (x, y) — стакан уже сдвинут на створку
            item.keepers.push(...fixed);
          }
          if (dh.length) item.turn.transformOrigin = (hingeLeft ? '0' : '100%') + ' 50% ' + zAx + 'px';
          for (const h of wh) {
            const sh = windowHingeShape(s,h), axis = (sh.ax-s.x)*K, depth = zFace+9.5*K;
            const title = sh.top ? 'Верхняя петля окна' : 'Нижняя петля окна';
            const add = (moving, faces) => {
              if (moving) item.edges.push(...faces);
              else item.keepers.push(...faces.map(q=>({...q,title,style:{...q.style,
                transform:'translate3d('+S.x+'px,'+S.y+'px,'+z0+'px) '+q.style.transform}})));
            };
            const block = (p, moving, z, t) => add(moving, slab((p.x-s.x)*K,(p.y-s.y)*K,p.w*K,p.h*K,z,t,'2px'));
            block(sh.plate,false,-P,P+5*K);
            block(sh.tab,!sh.top,zFace,6*K);
            for (const part of sh.sections) add(part.moving,barrel(axis,(part.y-s.y)*K,part.h*K,depth,sh.r*K));
            item.turn.transformOrigin = axis+'px 50% '+depth+'px';
          }
        }
        // Стенки вокруг стекла в толще створки: от заднего стекла до лица — у кромки стекла нет просвета
        for (const p of (c.parts || []).filter((q) => q.glass.kind !== 'panel')) {
          const z1 = -Math.min(T * 0.25, mm(14)), gap = Math.max(2, mm(Math.min(24, (p.glass.thickness || 24) * 0.7)));
          const zb = z1 - gap - mm(3);
          item.edges.push(...boxFaces((p.rect.x - s.x) * K - 0.6, (p.rect.y - s.y) * K - 0.6, p.rect.w * K + 1.2, p.rect.h * K + 1.2, zb, 0.5 - zb, { front: false, color: core.value, dark: 0.2 })
            .map((f2, i) => ({ ...f2, style: { ...f2.style, background: `linear-gradient(rgb(0 0 0 / ${[0.22, 0.08, 0.3, 0.04][i]}), rgb(0 0 0 / ${[0.22, 0.08, 0.3, 0.04][i]})), linear-gradient(${i < 2 ? 90 : 180}deg, ${core.value} 0 72%, #1c2024 72% 76%, ${filmIn.value} 76% 100%)` } })));
        }
        // Рама буквой L: четверть (упор) с наружной стороны проёма закрывает зазор вокруг тела створки, на ней — уплотнитель
        {
          const L = { x: c.light.x * K, y: c.light.y * K, w: c.light.w * K, h: c.light.h * K };
          // У двери наружу рама развёрнута: четверть (упор) — со стороны комнаты
          const zs = doorOut ? D / 2 - mm(6) : -D / 2 + mm(6);
          const bx = S.x + OV, by = S.y + OV, bw = S.w - 2 * OV, bh = S.h - 2 * OV; // тело створки
          const lip = Math.max(1.5, bx - L.x) + 1.2; // до тела створки и чуть под него — без видимого зазора
          // Штульповая пара: со стороны стыка створок рамы нет — четверть не рисуем (иначе при открытых створках в проёме
          // остаётся стоять полоса, похожая на штульп). Штульп — на пассивной створке и уходит вместе с ней
          const shts = g.value.cells.filter((x) => x.shtulp).map((x) => x.shtulp);
          const near = (e) => shts.some((t) => e > t.x - 90 && e < t.x + t.w + 90 && t.y < c.light.y + c.light.h && t.y + t.h > c.light.y);
          const rbw = [lip, near(c.light.x + c.light.w) ? 0 : lip, lip, near(c.light.x) ? 0 : lip].map((v) => v + 'px').join(' ');
          item.rebate.push(
            // Цвет — наружный: с улицы четверть видна узкой полосой у края створки (у ламинированного ПВХ белое тело
            // читалось бы как белая щель вокруг створки)
            { cls: 's3d-step f-rebate', style: { left: L.x + 'px', top: L.y + 'px', width: L.w + 'px', height: L.h + 'px', borderWidth: rbw, borderColor: doorOut ? filmIn.value : filmOut.value, transform: `translateZ(${zs}px)`, ...(rbw.includes(' 0px') ? { boxShadow: 'none' } : {}) } },
            { cls: 's3d-seal', style: { left: bx - SW + 'px', top: by - SW + 'px', width: bw + 2 * SW + 'px', height: bh + 2 * SW + 'px', borderWidth: rbw.replace(/[\d.]+px/g, (v) => (parseFloat(v) ? SW + 'px' : '0px')), transform: `translateZ(${zs + (doorOut ? -0.8 : 0.8)}px)` } },
          );
          // Изнутри створка выступает над рамой: тень по её контуру на лице рамы — видно, где кончается створка,
          // даже когда створка и рама одного цвета (алюминий, белый ПВХ). Открыта — тени нет
          if (!slide) {
            item.rebate.push({ cls: 's3d-shade', style: { left: S.x + 'px', top: S.y + 'px', width: S.w + 'px', height: S.h + 'px',
              transform: doorOut ? `translateZ(${-D / 2 - 0.4}px) rotateY(180deg)` : `translateZ(${D / 2 + 0.4}px)`, opacity: mode ? 0 : 1 } });
          }
        }
        // Планка в фальце рамы, цапфа на торце подвижной створки.
        if (mode && !c.no_hw && c.light && !slide) {
          const lt=c.light, door=c.type.startsWith('door');
          const z=(doorOut?-1:1)*(D/2-mm(20)), metal='#a6b2bd';
          if(door && !c.passive && s.locks?.length){
            const side=hingeLeft?S.w-OV:OV;
            const rail=boxFaces(side+(hingeLeft?0:-mm(2)),OV,mm(2),S.h-2*OV,z-z0-mm(8),mm(16),{color:metal});
            rail[0].style.background=metal;
            item.edges.push(...rail.map(f=>({...f,cls:f.cls+' door-rail'})));
          }
          for (const [x,y,info] of s.locks || []) {
            const dx=x-s.x, dy=y-s.y;
            const vertical=Math.min(Math.abs(dx-14),Math.abs(s.w-dx-14))<=Math.min(Math.abs(dy-14),Math.abs(s.h-dy-14));
            const sign=(vertical ? dx<s.w/2 : dy<s.h/2) ? -1 : 1;
            const edge=vertical ? lt.x+(sign>0?lt.w:0) : lt.y+(sign>0?lt.h:0);
            const along=(vertical?y:x)*K;
            const title=info?.k ? 'Ответная планка '+info.k+' · '+(info.kn||'') : 'Ответная планка';
            const block=(u,a,w,h,zc,depth,color)=> {
              const faces=boxFaces(...(vertical?[u-w/2,a-h/2,w,h]:[a-h/2,u-w/2,h,w]),zc-depth/2,depth,{color,dark:.38});
              faces[0].style.background='linear-gradient(135deg,#f2f5f7,'+color+' 45%,#687684)';
              return faces;
            };
            const joint=vertical && g.value.cells.some(q=>q.shtulp && Math.abs(edge-q.shtulp.x-q.shtulp.w/2)<90);
            if (!joint) {
              const len=mm(door?80:/зацеп откидн|шпингалет/i.test(info?.kn||'')?64:46);
              const plate=block(edge*K-sign*mm(1.5),along,mm(3),len,z,mm(17),metal);
              const face=plate[sign>0?(vertical?1:3):(vertical?2:4)].style;
              face.background=['18%','82%'].map(a=>'radial-gradient(circle at '+(vertical?'50% '+a:a+' 50%')+',#374655 0 1px,transparent 1.5px)').join(',')+',linear-gradient(115deg,#fafafa,#9ba8b3,#e8edf0)';
              plate.push(...block(edge*K-sign*mm(5),along-mm(6),mm(6),mm(14),z,mm(12),metal));
              item.keepers.push(...plate.map(f=>({...f,cls:f.cls+' k3d',title})));
            }
            const side=sign<0?OV:(vertical?S.w:S.h)-OV;
            const pos=along-(vertical?S.y:S.x);
            const pin=block(side+sign*mm(3),pos,mm(7),mm(8),z-z0,mm(8),'#87939c');
            pin.push(...block(side+sign*mm(7),pos,mm(2),mm(12),z-z0,mm(12),metal));
            item.edges.push(...pin.map(f=>({...f,cls:f.cls+' cam3d'})));
          }
        }
        // Ножницы при откидывании: у фрамуги — по боковинам (сколько в составе фурнитуры: 1 или 2), у поворотно-откидной — верхняя
        if (mode === 'tilt' || (mode && tilt)) {
          const th = (tiltDeg * Math.PI) / 180;
          const at = (u, v, zl) => {
            const pivot=c.awning?0:S.h,dy = v - pivot;
            return [S.x + u, S.y + pivot + dy * Math.cos(th) - zl * Math.sin(th), z0 + dy * Math.sin(th) + zl * Math.cos(th)];
          };
          const W = Math.max(2, mm(12)), zl = -T * 0.62;
          const bar = (A, B, w = W) => {
            const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], len = Math.hypot(dx, dy, dz) || 1;
            const beta = (Math.asin(dz / len) * 180) / Math.PI, alpha = (Math.atan2(-dx, dy) * 180) / Math.PI;
            return { left: A[0] - w / 2 + 'px', top: A[1] + 'px', width: w + 'px', height: len + 'px', transformOrigin: `${w / 2}px 0`,
              transform: `translateZ(${A[2]}px) rotateZ(${alpha}deg) rotateX(${beta}deg) rotateY(90deg)` };
          };
          const inset = Math.max(1.5, OV - 3 * K); // в зазоре между телом створки и рамой
          if (c.type === 'tilt') {
            const kitN = (Array.isArray(c.hw_kit) ? c.hw_kit : c.hw_kit?.items || []).filter((it) => it.slot === 'scissors').reduce((a, it) => a + (+it.qty || 0), 0);
            const n = kitN > 0 ? Math.min(2, Math.round(kitN)) : 2;
            const sides = n === 1 ? [S.w - inset] : [inset, S.w - inset];
            const fy = Math.min(S.h * 0.45, Math.max(S.h * 0.22, 220 * K));
            for (const u of sides) {
              const P = at(u, c.awning?Math.min(S.h*.68,fy*1.75):35*K, zl), F = [S.x + u, S.y + fy, z0 + zl];
              const M = [(P[0] + F[0]) / 2, (P[1] + F[1]) / 2, (P[2] + F[2]) / 2];
              const F2 = [F[0], F[1] + 70 * K, F[2]];
              item.stays.push(bar(F, P), bar(F2, M, W * 0.8), { ...bar(F, F2, W * 1.2), opacity: 0.9 });
            }
          } else {
            // Поворотно-откидная: верхние ножницы от угла петель по раме к середине верха створки
            const hx = hingeLeft ? 45 * K : S.w - 45 * K, px = hingeLeft ? S.w * 0.5 : S.w * 0.5;
            const F = [S.x + hx, S.y + inset, z0 + zl], P = at(px, inset, zl);
            item.stays.push(bar(F, P));
          }
        }
        // Доводчик (дверь по позициям): корпус на верхнем брусе створки у петель, как на чертеже — открывается вместе со створкой
        if ((s.closer || (c.hw_codes || []).includes('closer')) && !c.no_hw) {
          const hxm = s.hinges?.length ? s.hinges[0].x : (String(c.type).endsWith('_l') ? s.x + s.w : s.x);
          const dir = hxm < s.x + s.w / 2 ? 1 : -1, Lc = Math.min(250, s.w * 0.4);
          const x0 = dir > 0 ? 60 : s.w - 60 - Lc;
          item.edges.push(...boxFaces(x0 * K, 18 * K, Lc * K, 55 * K, 0.4, mm(48), { color: '#c7ccd2', dark: 0.3 })
            .map((f2) => ({ ...f2, cls: f2.cls + ' k3d', title: 'Доводчик' })));
        }
        // Ручка
        // по центру видимого профиля — как на плоском чертеже
        // У пассивной створки ручки нет — кроме алюминиевой распашной двери с ручкой по позициям (handle.passive)
        const h = (c.passive && !s.handle?.passive) || c.no_hw ? null : centerHandle(s.handle, s, (c.parts || []).map((p) => p.rect).filter(Boolean));
        if (h) {
          const col = /^#[0-9a-f]{6}$/i.test(c.handle_hex || '') ? c.handle_hex : handleCol.value;
          const door = !!h.door || c.type.startsWith('door');
          const hx = (h.x - s.x) * K, hy = (h.y - s.y) * K;
          // Размеры, мм: розетка 34×112 (дверь 40×290), ступица Ø30, рычаг 22×138, толщины 10 / 7 / 11
          const RT = mm(10), BOSS = mm(16), LT = mm(13); // рычаг вынесен «на себя» — заметный зазор до розетки
          const horizontalRose = h.o === 'h';
          const rw = (door ? 40 : 34) * K, rh = (door ? 290 : 112) * K, ryOff = door ? -110 * K : -rh / 2;
          const [RW, RH] = horizontalRose ? [rh, rw] : [rw, rh];
          const lw = Math.max(4, 22 * K), L = (door ? 170 : 138) * K, bd = Math.max(5, 30 * K);
          // Положение рычага: вниз — закрыто, вбок к петлям — поворот, вверх — откид; дверной нажимной — вниз на 35°
          let deg = 0;
          if (door) deg = mode ? 35 : 0;
          else if (mode === 'tilt') deg = 180;
          else if (mode === 'turn') deg = hingeLeft ? 90 : -90;
          const base = horizontalRose ? -90 : 0;
          const doorDir = h.x < s.x + s.w / 2 ? 1 : -1;
          const leverRect = door ? { x: doorDir > 0 ? -lw / 2 : -L + lw / 2, y: -lw / 2, w: L, h: lw } : { x: -lw / 2, y: -lw / 2, w: lw, h: L };
          // Тело из тонких слоёв — даёт скруглённый объём с любого ракурса; верхний слой — металлический блик
          const shade = (a) => `linear-gradient(rgb(0 0 0 / ${a}), rgb(0 0 0 / ${a})), ${col}`;
          const stack = (x, y, w, hh, z0, depth, radius, front) => {
            const n = Math.max(4, Math.min(14, Math.ceil(depth / 0.6)));
            return Array.from({ length: n }, (_, i) => ({
              cls: i === n - 1 ? 'hl hl--top' : 'hl',
              style: { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px', borderRadius: radius + 'px',
                transform: `translateZ(${z0 + depth * i / (n - 1)}px)`, background: i === n - 1 ? front : shade(0.32 - 0.22 * i / (n - 1)) },
            }));
          };
          const metal = (dir) => `linear-gradient(${dir}deg, rgb(255 255 255 / 75%) 0%, rgb(255 255 255 / 15%) 38%, rgb(0 0 0 / 0) 55%, rgb(0 0 0 / 16%) 100%), ${col}`;
          const roseFront = `radial-gradient(circle at 50% ${horizontalRose ? 50 : 22}%, rgb(0 0 0 / 10%) 0 ${rw * 0.16}px, rgb(0 0 0 / 0) ${rw * 0.16 + 0.6}px), ${metal(horizontalRose ? 180 : 90)}`;
          const bossFront = `radial-gradient(circle at 35% 30%, rgb(255 255 255 / 85%), rgb(255 255 255 / 10%) 45%, rgb(0 0 0 / 18%) 100%), ${col}`;
          const lift = ''; // рычаг параллелен створке
          if (!door) {
            // Окно: тот же рисунок, что на чертеже (handleShape.js) — слои-картинки розетки, ступицы и рычага
            const codes = c.hw_codes || [];
            // Слои-картинки; bevel — скругление верхней кромки (слои у верха чуть уже), taper — сужение к верху (шейка)
            // tilt — рычаг концом слегка наклонён к створке (как у настоящей ручки), ось наклона — ось ручки
            const img = (kind, x, y, w, hh, z0, depth, { bevel = 0, taper = 0, tilt = 0, rot = 0 } = {}) => {
              const n = Math.max(5, Math.min(18, Math.ceil(depth / 0.45)));
              return Array.from({ length: n }, (_, i) => {
                const t = i / (n - 1), u = Math.max(0, (t - 0.55) / 0.45);
                const ins = bevel * (1 - Math.sqrt(1 - u * u)) + taper * t;
                const sx = Math.max(0.3, 1 - (2 * ins) / w), sy = Math.max(0.3, 1 - (2 * ins) / hh);
                return {
                  cls: 'hl hl--img',
                  style: { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px', transformOrigin: `${-x}px ${-y}px`,
                    transform: `${rot ? `rotateZ(${rot}deg) ` : ''}${tilt ? `rotateX(${tilt}deg) ` : ''}translateZ(${z0 + depth * t}px) scale(${sx}, ${sy})`,
                    backgroundImage: layerImage(kind, i === n - 1 ? col : darken(col, 0.4 - 0.32 * t), i === n - 1, codes) },
                };
              });
            };
            // Реальные пропорции, мм: розетка 30×78×11, шейка Ø28→24 на 30, рычаг 120×22, толщина 14; вынос ≈ 58
            const RTw = mm(11), NECK = mm(30), LTw = mm(14);
            const rW = ROSE.w * K, rH = ROSE.h * K, bW = (BOSS_R * 2 + 2) * K, lW = 24 * K, lH = 123 * K;
            item.handle = {
              pos: { left: hx + 'px', top: hy + 'px' },
              rose: img('rose', -rW / 2, -rH / 2, rW, rH, 0, RTw, { bevel: mm(4), rot: base }),
              neck: [],
              rot: { transform: `translateZ(${RTw}px) rotateZ(${base + deg}deg)`, transitionDelay: item.open ? '0s' : '.85s' },
              lever: [
                ...img('boss', -bW / 2, -bW / 2, bW, bW, 0, NECK, { taper: 2 * K }),
                ...img('lever', -lW / 2, -K, lW, lH, NECK - LTw, LTw, { bevel: mm(3.5), tilt: -6 }),
              ],
            };
          } else if (h.pull) {
            // Ручка-скоба: штанга по высоте на выносе от полотна (прямая — на двух стойках, дугой — изогнута к полотну
            // концами), как на плоском чертеже; не поворачивается
            const L = Math.min(h.pull, s.h - 240) * K;
            const top = (Math.max(s.y + 120, Math.min(h.y - h.pull / 2, s.y + s.h - 120 - Math.min(h.pull, s.h - 240))) - h.y) * K;
            const dir = h.x < s.x + s.w / 2 ? 1 : -1, OFF = mm(60), BW = Math.max(3, 28 * K);
            const parts = [];
            if (h.arc) {
              const N = 28;
              for (let i = 0; i < N; i++) {
                const t = (i + 0.5) / N, x = dir * 95 * 0.75 * 4 * t * (1 - t) * K, z = OFF * Math.max(0.15, Math.sin(Math.PI * t));
                parts.push(...stack(x - BW / 2, top + (L * i) / N - L / N * 0.2, BW, L / N * 1.4, z - mm(12), mm(12), BW / 2, metal(90)));
              }
            } else {
              const bx = dir * 34 * K, pw = Math.max(3, 18 * K);
              for (const py of [top + Math.min(90 * K, L * 0.15), top + L - Math.min(90 * K, L * 0.15)]) parts.push(...stack(bx - pw / 2, py - pw / 2, pw, pw, 0, OFF, pw / 2, metal(90)));
              parts.push(...stack(bx - BW / 2, top, BW, L, OFF - mm(4), mm(14), BW / 2, metal(90)));
            }
            item.handle = { pos: { left: hx + 'px', top: hy + 'px' }, rose: parts, neck: [], rot: {}, lever: [] };
          } else item.handle = {
            pos: { left: hx + 'px', top: hy + 'px' },
            rose: stack(-RW / 2, horizontalRose ? -RH / 2 : ryOff, RW, RH, 0, RT, Math.min(RW, RH) / 2, roseFront),
            neck: [],
            rot: { transform: `translateZ(${RT}px) rotateZ(${base + deg}deg)`, transitionDelay: item.open ? '0s' : '.85s' },
            lever: [
              ...stack(-bd / 2, -bd / 2, bd, bd, 0, BOSS, bd / 2, bossFront),
              ...stack(leverRect.x, leverRect.y, leverRect.w, leverRect.h, BOSS * 0.6, LT, lw / 2, metal(door ? 180 : 90))
                .map((l) => ({ ...l, style: { ...l.style, transform: `${lift} ${l.style.transform}`, transformOrigin: `${-leverRect.x}px ${-leverRect.y}px` } })),
            ],
          };
        }
        item.style.transitionDelay = item.open ? '.35s' : '0s';
        item.turn.transitionDelay = item.style.transitionDelay;
        out.push(item);
      }
      return out;
    });

    // Вращение мышью
    const grab = ref(false);
    let start = null, press={x:0,y:0};
    function down(ev) {
      if (!props.interactive || ev.button > 0) return;
      press={x:ev.clientX,y:ev.clientY};
      grab.value = true;
      start = { x: ev.clientX, y: ev.clientY, ay: props.ay, ax: props.ax };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up, { once: true });
    }
    function move(ev) {
      if (!start) return;
      emit('update:ay', start.ay + (ev.clientX - start.x) * 0.5);
      emit('update:ax', Math.max(-35, Math.min(35, start.ax - (ev.clientY - start.y) * 0.3)));
    }
    function up() {
      grab.value = false;
      start = null;
      window.removeEventListener('pointermove', move);
    }
    return { zoom, wheel, facadeFaces, inspect, box, size, sceneStyle, view3d, bodyStyle, grab, down };
  },
};
