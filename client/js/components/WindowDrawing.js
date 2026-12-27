import {sideFrames,resizeSide} from '../blockDims.js';
import { moreDims } from '../moreDims.js';
import { sweepMullions, groupDimMove } from '../mullionGroup.js';
import {glassColor} from '../glassKind.js';
import { glassLook } from '../glassKind.js';
import { computed, ref, nextTick, watch, onBeforeUnmount } from 'vue';
import { handleSvg2d, centerHandle } from '../handleShape.js';
import { woodTexture, isColored } from '../woodTexture.js';
import { coverHex } from '../hwkit/colors.js';
import { isTiltTurnHinge, windowHingeShape, windowHingeSvg } from '../windowHinge.js';
import { isDoorHinge, doorHingeShape, doorHingeSvg } from '../doorHinge.js';

/*
 * Реалистичный SVG-чертёж изделия в миллиметрах.
 * Профиль — четыре трапеции на ус 45° со светотенью (свет сверху-слева), у ламинации «под дерево» — текстура.
 * Заполнение: штапик, уплотнитель, стекло с бликами или сэндвич-панель. Фурнитура: петли, ручка, точки прижима.
 * view = 'in' — вид изнутри (ручки, прижимы, подоконник); 'out' — снаружи: зеркально, наружный цвет, отлив.
 * Знак открывания: острие — к ручке, широкая сторона — к петлям (как в большинстве программ расчёта окон).
 */
const PAD = 200;
const SEAL = 5;   // видимая полоска уплотнителя у стекла, мм
const BEAD = 22;  // видимая ширина штапика, мм

/**
 * Сечение профиля полосами вдоль сторон: [от, до (доли толщины от наружной кромки), заливка верх/лево, заливка низ/право].
 * Свет сверху-слева: верх и лево — блики, низ и право — тени (и наоборот на обращённых к свету скосах).
 */
const W = (a) => `rgba(255,255,255,${a})`, K = (a) => `rgba(0,0,0,${a})`;
const PROFILE = {
  // Изнутри: рама — скруглённая кромка у стены, лицо, уступ вниз к полке штапика
  frameIn: [[0, 0.045, W(0.75), K(0.2)], [0.045, 0.1, K(0.05), W(0.14)], [0.58, 0.66, K(0.11), W(0.28)], [0.66, 1, K(0.06), K(0.03)]],
  // Изнутри: створка — накладная губка (софтлайн): блик кромки, скат губки, лицо, уступ к штапику
  sashIn: [[0, 0.035, W(0.85), K(0.26)], [0.035, 0.13, W(0.32), K(0.13)], [0.13, 0.17, K(0.05), W(0.12)], [0.76, 0.83, K(0.12), W(0.26)], [0.83, 1, K(0.05), K(0.02)]],
  // Снаружи: рама — кромка, плоское лицо, у створки — тень в глубину
  frameOut: [[0, 0.05, W(0.6), K(0.18)], [0.05, 0.1, K(0.04), W(0.1)], [0.82, 1, K(0.16), W(0.12)]],
  // Снаружи: створка утоплена — у кромки тень от рамы, к стеклу — скос
  sashOut: [[0, 0.1, K(0.14), W(0.16)], [0.1, 0.16, W(0.25), K(0.08)], [0.8, 1, K(0.08), W(0.1)]],
  // Штапик: скруглённое ребро и скос к стеклу
  bead: [[0, 0.18, W(0.55), K(0.16)], [0.18, 0.35, W(0.15), K(0.06)], [0.7, 1, K(0.1), W(0.12)]],
};
function profileStrips(band, spec) {
  if (!band?.outer || !band.inner) return [];
  const o = band.outer, i = band.inner;
  const ow = o.w ?? o.width, oh = o.h ?? o.height;
  const R = (k) => ({ x0: o.x + (i.x - o.x) * k, y0: o.y + (i.y - o.y) * k,
    x1: o.x + ow + (i.x + i.w - o.x - ow) * k, y1: o.y + oh + (i.y + i.h - o.y - oh) * k });
  const has = new Set(band.sides.map((x) => x.side));
  const pts = (a) => a.map((p) => p.join(',')).join(' ');
  const out = [];
  for (const [a, b, lt, rb] of spec) {
    const A = R(a), B = R(b);
    if (has.has('t')) out.push({ points: pts([[A.x0, A.y0], [A.x1, A.y0], [B.x1, B.y0], [B.x0, B.y0]]), fill: lt });
    if (has.has('b')) out.push({ points: pts([[A.x0, A.y1], [A.x1, A.y1], [B.x1, B.y1], [B.x0, B.y1]]), fill: rb });
    if (has.has('l')) out.push({ points: pts([[A.x0, A.y0], [B.x0, B.y0], [B.x0, B.y1], [A.x0, A.y1]]), fill: lt });
    if (has.has('r')) out.push({ points: pts([[A.x1, A.y0], [B.x1, B.y0], [B.x1, B.y1], [A.x1, A.y1]]), fill: rb });
  }
  return out;
}

/** Полоса профиля как 4 трапеции (верх, низ, лево, право) — для светотени по сторонам. */
function bandSides(r, t, noBottomMiter = false) {
  const [tt, tb, tl, tr] = Array.isArray(t) ? t : [t, t, t, t];
  const o = [r.x, r.y, r.x + r.w, r.y + r.h];
  const i = [r.x + tl, r.y + tt, r.x + r.w - tr, r.y + r.h - tb];
  const pts = (a) => a.map((p) => p.join(',')).join(' ');
  const sides = [
    { side: 't', points: pts([[o[0], o[1]], [o[2], o[1]], [i[2], i[1]], [i[0], i[1]]]) },
    { side: 'b', points: pts([[o[0], o[3]], [o[2], o[3]], [i[2], i[3]], [i[0], i[3]]]) },
    { side: 'l', points: pts([[o[0], o[1]], [i[0], i[1]], [i[0], i[3]], [o[0], o[3]]]) },
    { side: 'r', points: pts([[o[2], o[1]], [i[2], i[1]], [i[2], i[3]], [o[2], o[3]]]) },
  ];
  if (noBottomMiter) {
    // У двери с порогом стойки доходят до низа прямо (рез 90°)
    sides[2].points = pts([[o[0], o[1]], [i[0], i[1]], [i[0], o[3]], [o[0], o[3]]]);
    sides[3].points = pts([[o[2], o[1]], [i[2], i[1]], [i[2], o[3]], [o[2], o[3]]]);
    sides.splice(1, 1);
  }
  // Контур одним целым: внешняя и внутренняя кромка, усовые швы — едва заметной линией (сварной профиль)
  const inner = noBottomMiter
    ? `M${i[0]},${o[3]} L${i[0]},${i[1]} L${i[2]},${i[1]} L${i[2]},${o[3]}`
    : `M${i[0]},${i[1]} H${i[2]} V${i[3]} H${i[0]} Z`;
  const miters = [[o[0], o[1], i[0], i[1]], [o[2], o[1], i[2], i[1]]];
  if (!noBottomMiter) miters.push([o[0], o[3], i[0], i[3]], [o[2], o[3], i[2], i[3]]);
  return { outer: r, inner: { x: i[0], y: i[1], w: i[2] - i[0], h: i[3] - i[1] }, sides, innerPath: inner, miters };
}

// Прямой стык только там, где обе детали из раскроя имеют рез 90°.
function glazingBand(r, cuts) {
  const b = bandSides({ x:r.x-BEAD, y:r.y-BEAD, w:r.w+2*BEAD, h:r.h+2*BEAD }, BEAD-SEAL);
  if (!cuts) return b;
  const [t,bottom,l,right] = b.sides.map(s=>s.points.split(' '));
  const ends = [[t,0,l,0],[t,1,right,0],[bottom,0,l,3],[bottom,1,right,3]];
  ends.forEach(([h,hi,v,vi],j)=>{
    if(cuts[j>>1]?.angle!==90 || cuts[2+(j%2)]?.angle!==90) return;
    const seam=b.miters[j];
    seam[1]=seam[3];
    h[3-hi]=v[vi]=seam[0]+','+seam[1];
    b.butt=true;
  });
  b.sides.forEach((s,k)=>{
    s.points=[t,bottom,l,right][k].join(' ');
    const cut=cuts[k];
    s.label=cut ? 'Штапик '+cut.sku+' · '+cut.len+' мм · рез '+cut.angle+'°' : 'Штапик';
  });
  return b;
}

function coverTitle(bar) {
  const title=(bar.dir==='v'?'Стойка':'Ригель')+' · рез '+bar.len+' мм';
  if(bar.cover_len==null) return title;
  return title+'\nПрижимная планка '+(bar.press_sku||'не задана')+'\nКрышка '+(bar.cap_sku||'не задана')+
    (bar.press_sku||bar.cap_sku?'\nДлина по расчёту '+bar.cover_len+' мм · рез 90°':'');
}

function openingLines(type, g) {
  const L = g.x, R = g.x + g.w, T = g.y, B = g.y + g.h, cx = g.x + g.w / 2, cy = g.y + g.h / 2;
  const lines = [];
  // Раздвижная — стрелка в сторону сдвига
  if (type.startsWith('slide')) {
    const dx = (type.endsWith('_l') ? -1 : 1) * g.w * 0.28, ah = Math.min(70, g.w * 0.08);
    lines.push([cx - dx, cy, cx + dx, cy], [cx + dx, cy, cx + dx - Math.sign(dx) * ah, cy - ah * 0.6], [cx + dx, cy, cx + dx - Math.sign(dx) * ah, cy + ah * 0.6]);
    return lines;
  }
  // Острие — к ручке, широкая сторона — к петлям (как в большинстве программ расчёта окон)
  if (type.endsWith('_l')) lines.push([L, T, R, cy], [L, B, R, cy]);
  if (type.endsWith('_r')) lines.push([R, T, L, cy], [R, B, L, cy]);
  if (type === 'tilt' || type.startsWith('tilt_turn')) lines.push([L, B, cx, T], [R, B, cx, T]);
  return lines;
}

/** Блики на стекле — две диагональные полосы внутри прямоугольника. */
function glare(r) {
  const p = (a) => a.map(([x, y]) => `${r.x + x * r.w},${r.y + y * r.h}`).join(' ');
  return [p([[0.52, 0], [0.70, 0], [0.22, 1], [0.04, 1]]), p([[0.78, 0], [0.83, 0], [0.35, 1], [0.30, 1]])];
}

export default {
  name: 'WindowDrawing',
  props: {
    cutting:Boolean,
    sweepSelect: Boolean,
    tree: Object,
    geometry: { type: Object, required: true },
    selected: { type: String, default: null },
    /** Элементы с предупреждениями (ключи выделения: путь ячейки, «m:…» импост, «frame») — красным. */
    problems: { type: Array, default: () => [] },
    compact: { type: Boolean, default: false },
    editNodes: Boolean, focusNode: String, lockBars:Boolean, lockFrame:Boolean, sizeMax:Number,
    editable: { type: Boolean, default: false },
    view: { type: String, default: 'in' },
    showArticles: { type: Boolean, default: true },
    showLocks: { type: Boolean, default: true },
    beadDetail: Boolean,
    /** Для клиента (КП, печать): крупные размеры, без отверстий, подкладок и запоров. */
    sheet: Boolean,
    clean: { type: Boolean, default: false },
    /** Крупные размеры на маленьком эскизе (документы цеха), остальное — как обычно. */
    bigDims: { type: Boolean, default: false },
    /** Размер створки по наружному краю под её номером (бланк «Задание в цех»). */
    sashSize: { type: Boolean, default: false },
    /** Дополнительные размеры, как на бланках цеха: ширина и высота створки, части створки до оси импоста, от краёв рамы до осей импостов. Только просмотр. */
    moreDims: { type: Boolean, default: false },
    hideEdgeAxes: { type:Boolean, default:true },
    /** Только изделие точно по габариту, без размеров и подписей — для объёмного поворота. */
    bare: { type: Boolean, default: false },
    /** (импост) → { a, b } — оси соседних границ, между которыми его можно двигать. */
    limits: { type: Function, default: null },
    /** Открытые створки: { путь ячейки: 'turn' | 'tilt' } — с анимацией. */
    open: { type: Object, default: () => ({}) },
    /** Не рисовать ручки изнутри (в объёмном виде они строятся отдельно, объёмными). */
    noHandles: { type: Boolean, default: false },
    noGlass: { type: Boolean, default: false },
    /** Накладные дверные петли показаны объёмом (3D) — на лице створки их не рисовать. */
    hinges3d: { type: Boolean, default: false },
    /** Несколько выбранных ячеек (Ctrl/Shift+щелчок). */
    multi: { type: Array, default: () => [] },
    /** Слой для объёмного вида: 'frame' — рама, импосты, глухие ячейки (проёмы створок пустые); 'sash' — одна створка only. */
    layer: { type: String, default: '' },
    only: { type: String, default: '' },
    /** Обрезка viewBox (мм, в координатах изделия) — для слоя створки. */
    crop: { type: Object, default: null },
    /** Подписи «↑130» у цапф (мм по фальцу). В быстром расчёте выключены — расстояние в подсказке у точки. */
    lockDist: { type: Boolean, default: true },
  },
  emits: ['edge-hit','inspect', 'shape-drag', 'select', 'select-mullions', 'edit-dim', 'move-mullion', 'toggle-open', 'context', 'edit-connector', 'resize', 'resize-unit', 'move-inner', 'move-bars', 'resize-sash', 'edit-addon'],  // move-bars — несколько импостов разом, resize-sash — размер створки
  template: `
    <div class="drawing-wrap" ref="wrap" @dblclick.self="resetCamera" @click.self="editable && $emit('select', null)">
    <!-- Отдельное изделие: москитная сетка или стеклопакет по размеру — простой вид с размерами -->
    <svg v-if="geometry.item" class="drawing drawing--item" :class="{ 'drawing--bare': bare }" :viewBox="itemBox" xmlns="http://www.w3.org/2000/svg" role="img"
         :aria-label="(geometry.item === 'mosq' ? 'Москитная сетка ' : 'Стеклопакет ') + geometry.width + ' × ' + geometry.height + ' мм'">
      <defs>
        <linearGradient :id="uid + 'iglass'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dcedf9"/><stop offset=".55" stop-color="#b6d6ef"/><stop offset="1" stop-color="#8fbde3"/></linearGradient>
        <pattern :id="uid + 'imesh'" :width="meshStep" :height="meshStep" patternUnits="userSpaceOnUse">
          <path :d="'M0 0H' + meshStep + 'M0 0V' + meshStep" stroke="#5b6675" :stroke-width="meshStep / 9" stroke-opacity=".55" fill="none"/></pattern>
      </defs>
      <template v-if="geometry.item === 'glass'">
        <rect x="0" y="0" :width="geometry.width" :height="geometry.height" :fill="'url(#' + uid + 'iglass)'" stroke="#4a6a86" :stroke-width="itemLine"/>
        <rect :x="itemSpacer" :y="itemSpacer" :width="geometry.width - 2 * itemSpacer" :height="geometry.height - 2 * itemSpacer" fill="none" stroke="#7d8b99" :stroke-width="itemLine * .8" stroke-opacity=".7"/>
        <!-- Раскладка отдельного стеклопакета -->
        <g v-if="geometry.cells?.[0]?.parts?.[0]?.bars" class="glass-bars">
          <rect v-for="(x, k) in geometry.cells[0].parts[0].bars.v" :key="'ibv' + k" :x="x - geometry.cells[0].parts[0].bars.w / 2" y="0" :width="geometry.cells[0].parts[0].bars.w" :height="geometry.height"
                :fill="geometry.cells[0].parts[0].bars.hex" stroke="#0003" stroke-width="1"/>
          <rect v-for="(y, k) in geometry.cells[0].parts[0].bars.h" :key="'ibh' + k" x="0" :y="y - geometry.cells[0].parts[0].bars.w / 2" :width="geometry.width" :height="geometry.cells[0].parts[0].bars.w"
                :fill="geometry.cells[0].parts[0].bars.hex" stroke="#0003" stroke-width="1"/>
        </g>
      </template>
      <template v-else-if="itemMesh">
        <rect x="0" y="0" :width="geometry.width" :height="geometry.height" :fill="itemMesh.hex || '#f4f5f7'" stroke="#55606c" :stroke-width="itemLine"/>
        <!-- Полотно — своим серым цветом (не цветом профиля рамки), поверх — ячейки сетки -->
        <rect :x="itemMesh.frame_w" :y="itemMesh.frame_w" :width="geometry.width - 2 * itemMesh.frame_w" :height="geometry.height - 2 * itemMesh.frame_w" fill="#c4cad1"/>
        <rect :x="itemMesh.frame_w" :y="itemMesh.frame_w" :width="geometry.width - 2 * itemMesh.frame_w" :height="geometry.height - 2 * itemMesh.frame_w"
              :fill="'url(#' + uid + 'imesh)'" stroke="#55606c" :stroke-width="itemLine * .7"/>
        <rect v-if="itemCross" :x="itemMesh.frame_w" :y="geometry.height / 2 - itemMesh.frame_w / 2" :width="geometry.width - 2 * itemMesh.frame_w" :height="itemMesh.frame_w"
              :fill="itemMesh.hex || '#f4f5f7'" stroke="#55606c" :stroke-width="itemLine * .7"/>
      </template>
      <template v-if="!bare">
        <g class="dim" :font-size="itemFont" text-anchor="middle" fill="currentColor">
          <path :d="'M0 ' + (geometry.height + itemFont * .9) + 'V' + (geometry.height + itemFont * 2.1) + 'M' + geometry.width + ' ' + (geometry.height + itemFont * .9) + 'V' + (geometry.height + itemFont * 2.1) + 'M0 ' + (geometry.height + itemFont * 1.6) + 'H' + geometry.width"
                stroke="currentColor" :stroke-width="itemLine * .6" fill="none"/>
          <text :x="geometry.width / 2" :y="geometry.height + itemFont * 1.35">{{ geometry.width }}</text>
          <path :d="'M' + (geometry.width + itemFont * .9) + ' 0H' + (geometry.width + itemFont * 2.1) + 'M' + (geometry.width + itemFont * .9) + ' ' + geometry.height + 'H' + (geometry.width + itemFont * 2.1) + 'M' + (geometry.width + itemFont * 1.6) + ' 0V' + geometry.height"
                stroke="currentColor" :stroke-width="itemLine * .6" fill="none"/>
          <text :transform="'translate(' + (geometry.width + itemFont * 1.35) + ' ' + geometry.height / 2 + ') rotate(-90)'">{{ geometry.height }}</text>
        </g>
      </template>
    </svg>
    <svg v-else ref="svg" class="drawing" @click.capture="hitEdge" @pointerdown.capture="startPan" @pointermove.capture="movePan" @pointerup.capture="endPan" @pointercancel.capture="endPan" @lostpointercapture.self="endPan" :style="cutting?{cursor:'crosshair'}:null" @wheel="zoomWheel" @dblclick.capture="openProfile" @touchstart="pinchStart" @touchmove="pinchMove" @touchend="pinchEnd" @touchcancel="pinchEnd" @contextmenu="onContext" @click="editable && $emit('select', null)" :class="{ 'can-pan': zoomBox && !cutting, 'is-panning': panning, 'is-dragging': drag && !drag.sweeping, 'is-sweeping': drag?.sweeping, 'drawing--bare': bare, 'is-colored': colored, 'is-wood': wood }" :viewBox="viewBox" :preserveAspectRatio="bare ? 'none' : 'xMidYMid meet'"
         xmlns="http://www.w3.org/2000/svg" role="img" :aria-label="'Чертёж изделия, вид ' + (outside ? 'снаружи' : 'изнутри')">
      <defs>
        <linearGradient :id="uid + 'glass'" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#dcedf9"/><stop offset=".55" stop-color="#b6d6ef"/><stop offset="1" stop-color="#8fbde3"/>
        </linearGradient>
        <linearGradient :id="uid + 'hcylv'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset=".3" stop-color="#fff" stop-opacity=".75"/><stop offset=".55" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
        <linearGradient :id="uid + 'hcylh'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset=".3" stop-color="#fff" stop-opacity=".75"/><stop offset=".55" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
        <!-- Отражение неба в стекле: светлее вверху, «горизонт» и чуть темнее внизу; мягкое облако -->
        <linearGradient :id="uid + 'gref'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity=".08"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".64" stop-color="#0b2a44" stop-opacity=".045"/><stop offset="1" stop-color="#0b2a44" stop-opacity=".11"/></linearGradient>
        <radialGradient :id="uid + 'gcloud'" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".6" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
        <linearGradient :id="uid + 'gsh-t'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1a2a" stop-opacity=".28"/><stop offset=".35" stop-color="#0b1a2a" stop-opacity=".08"/><stop offset="1" stop-color="#0b1a2a" stop-opacity="0"/></linearGradient>
        <linearGradient :id="uid + 'gsh-l'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b1a2a" stop-opacity=".2"/><stop offset=".35" stop-color="#0b1a2a" stop-opacity=".05"/><stop offset="1" stop-color="#0b1a2a" stop-opacity="0"/></linearGradient>
        <linearGradient :id="uid + 'bt'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".06"/></linearGradient>
        <linearGradient :id="uid + 'bb'" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".06"/></linearGradient>
        <linearGradient :id="uid + 'bl'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".05"/></linearGradient>
        <linearGradient :id="uid + 'br'" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".04"/></linearGradient>
        <linearGradient :id="uid + 'mv'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
        <linearGradient :id="uid + 'mh'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
        <linearGradient :id="uid + 'metal'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
        <linearGradient :id="uid + 'metalv'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
        <pattern v-if="woodTex" :id="uid + 'woodh'" :width="woodTex.w" :height="woodTex.hgt" patternUnits="userSpaceOnUse">
          <image :href="woodTex.h" x="0" y="0" :width="woodTex.w" :height="woodTex.hgt" preserveAspectRatio="none"/>
        </pattern>
        <pattern v-if="woodTex" :id="uid + 'woodv'" :width="woodTex.hgt" :height="woodTex.w" patternUnits="userSpaceOnUse">
          <image :href="woodTex.v" x="0" y="0" :width="woodTex.hgt" :height="woodTex.w" preserveAspectRatio="none"/>
        </pattern>
        <!-- Стёкла по типам: прозрачное, энергосберегающее (лёгкий нейтральный оттенок), мультифункциональное (голубовато-серое с отражением),
             тонированное бронза/графит, зеркальное, триплекс (зеленоватый торец), матовое и узорчатое -->
        <linearGradient :id="uid + 'g-lowe'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2f1f1"/><stop offset=".55" stop-color="#bcdcdf"/><stop offset="1" stop-color="#94c2cc"/></linearGradient>
        <linearGradient :id="uid + 'g-mf'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d7e3ec"/><stop offset=".45" stop-color="#a9bfd0"/><stop offset="1" stop-color="#6f8ea8"/></linearGradient>
        <linearGradient :id="uid + 'g-bronze'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9c2a3"/><stop offset=".5" stop-color="#a98762"/><stop offset="1" stop-color="#7a5c3d"/></linearGradient>
        <linearGradient :id="uid + 'g-graphite'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a9b1b8"/><stop offset=".5" stop-color="#6f787f"/><stop offset="1" stop-color="#454c52"/></linearGradient>
        <linearGradient :id="uid + 'g-blue'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe3f3"/><stop offset=".5" stop-color="#7fb0d6"/><stop offset="1" stop-color="#4f86b3"/></linearGradient>
        <linearGradient :id="uid + 'g-green'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6ebe0"/><stop offset=".5" stop-color="#86b8a0"/><stop offset="1" stop-color="#5a8f76"/></linearGradient>
        <linearGradient :id="uid + 'g-mirror'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".3" stop-color="#c3cfd9"/><stop offset=".55" stop-color="#e9eef2"/><stop offset=".8" stop-color="#8fa2b2"/><stop offset="1" stop-color="#b8c5cf"/></linearGradient>
        <linearGradient :id="uid + 'g-triplex'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#def2ec"/><stop offset=".55" stop-color="#b4dbd2"/><stop offset="1" stop-color="#8cc0b5"/></linearGradient>
        <linearGradient :id="uid + 'g-single'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f4fb"/><stop offset="1" stop-color="#b9d8ee"/></linearGradient>
        <linearGradient :id="uid + 'g-satin'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f8f9"/><stop offset="1" stop-color="#dbe2e7"/></linearGradient>
        <pattern :id="uid + 'g-frost'" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" :fill="'url(#' + uid + 'g-satin)'"/><circle cx="3" cy="4" r="1.1" fill="#fff" fill-opacity=".7"/><circle cx="9" cy="9" r="1" fill="#9aa6af" fill-opacity=".25"/>
        </pattern>
        <pattern :id="uid + 'g-pattern'" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill="#e9eef1"/>
          <path d="M0 15 Q15 5 30 15 T60 15 M0 45 Q15 35 30 45 T60 45" fill="none" stroke="#b9c4cc" stroke-width="3"/>
          <circle cx="15" cy="30" r="4" fill="#fff" fill-opacity=".6"/><circle cx="45" cy="30" r="4" fill="#c9d2d8"/>
        </pattern>
        <!-- Москитная сетка -->
        <pattern :id="uid + 'mesh'" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 0 H14 M0 0 V14" fill="none" stroke="#1f262d" stroke-width="1.6"/>
        </pattern>
        <!-- За открытой створкой: улица / помещение -->
        <linearGradient :id="uid + 'sky'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0f5"/><stop offset=".7" stop-color="#dff0fb"/><stop offset=".71" stop-color="#b9d7a4"/><stop offset="1" stop-color="#8fbf76"/></linearGradient>
        <linearGradient :id="uid + 'room'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efe7dc"/><stop offset=".75" stop-color="#e4d8c7"/><stop offset=".76" stop-color="#b9946b"/><stop offset="1" stop-color="#9c7652"/></linearGradient>
        <!-- Фактура сэндвич-панели поверх её цвета -->
        <pattern :id="uid + 'paneltex'" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="40" stroke="#000" stroke-opacity=".07" stroke-width="5"/>
        </pattern>
        <pattern :id="uid + 'panel'" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="40" height="40" fill="#eef0f3"/><line x1="0" y1="0" x2="0" y2="40" stroke="#d3d8de" stroke-width="5"/>
        </pattern>
        <!-- Ручка: размытая тень (вынос рычага) и блик ступицы -->
        <filter :id="uid + 'hsh'" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
        <radialGradient :id="uid + 'hboss'" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".45" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>
        <!-- Труба: цилиндр -->
        <linearGradient :id="uid + 'pipev'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".32" stop-color="#fff" stop-opacity=".7"/><stop offset=".55" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
        <linearGradient :id="uid + 'pipeh'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".32" stop-color="#fff" stop-opacity=".7"/><stop offset=".55" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
        <!-- Полка импоста: слегка выпуклая -->
        <linearGradient :id="uid + 'mfacev'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".03"/></linearGradient>
        <linearGradient :id="uid + 'mfaceh'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".03"/></linearGradient>
        <!-- Штапик: скошен к стеклу — у стекла тень, у профиля блик -->
        <linearGradient :id="uid + 'beadt'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
        <linearGradient :id="uid + 'beadb'" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".55" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
        <linearGradient :id="uid + 'beadl'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
        <linearGradient :id="uid + 'beadr'" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".55" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
        <marker :id="uid + 'arr'" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0,2 L10,5 L0,8 z" class="dim-arrow"/>
        </marker>
        <!-- Откосы: у рамы тень, к стене светлее; верхний — светлее боковых -->
        <linearGradient :id="uid + 'slopel'" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".03"/></linearGradient>
        <linearGradient :id="uid + 'sloper'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".06"/></linearGradient>
        <linearGradient :id="uid + 'slopet'" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient>
        <filter :id="uid + 'shadow'" x="-5%" y="-5%" width="110%" height="115%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#1c2a38" flood-opacity=".18"/>
        </filter>
        <!-- Добор «не в габарите» (нащельник, донный без размера): косая штриховка -->
        <pattern :id="uid + 'adflat'" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="10" stroke="#4a5361" stroke-opacity=".35" stroke-width="3"/>
        </pattern>
      </defs>

      <!-- Откосы (вид изнутри): панели слева/справа/сверху в перспективе, у рамы — стартовый профиль, по краю — F-профиль -->
      <g v-if="slopes" class="slopes">
        <polygon v-for="p in slopes.panels" :key="p.k" :points="p.pts" :fill="acc.slope || '#f6f6f3'" class="slope-panel"/>
        <polygon v-for="p in slopes.panels" :key="'s' + p.k" :points="p.pts" :fill="'url(#' + uid + 'slope' + p.k + ')'" class="slope-shade"/>
        <line v-for="(l, i) in slopes.miters" :key="'m' + i" :x1="l[0]" :y1="l[1]" :x2="l[2]" :y2="l[3]" class="slope-miter"/>
        <polygon v-for="p in slopes.trims" :key="'f' + p.k" :points="p.pts" :fill="acc.slope || '#f6f6f3'" class="slope-trim"/>
        <path :d="slopes.start" class="slope-start"/>
      </g>
      <!-- Подоконник (изнутри) / отлив (снаружи) -->
      <g v-if="!compact && !bare && g.sill && !outside">
        <rect :x="-50 - (slopes?.l || 0)" :y="g.height + ext.b" :width="g.width + 100 + (slopes?.l || 0) + (slopes?.r || 0)" height="34" rx="3" :fill="acc.sill || '#f7f7f5'" class="sill"/>
        <rect :x="-50 - (slopes?.l || 0)" :y="g.height + ext.b + 26" :width="g.width + 100 + (slopes?.l || 0) + (slopes?.r || 0)" height="8" rx="2" fill="#000" fill-opacity=".1"/>
      </g>
      <g v-if="!compact && !bare && g.drip && outside">
        <polygon :points="dripPoints" :fill="acc.drip || '#f2f3f4'" class="drip"/>
      </g>
      <!-- Подоконник / отлив отдельного блока -->
      <template v-if="!compact && !bare">
        <g v-for="(u, k) in g.unit_sills || []" :key="'us' + k">
          <template v-if="!outside && u.sill_depth">
            <rect :x="u.x - 50" :y="u.y + u.h + unitBottomAddon(u)" :width="u.w + 100" height="34" rx="3" :fill="acc.sill || '#f7f7f5'" class="sill"/>
            <rect :x="u.x - 50" :y="u.y + u.h + unitBottomAddon(u) + 26" :width="u.w + 100" height="8" rx="2" fill="#000" fill-opacity=".1"/>
          </template>
          <polygon v-if="outside && u.drip_depth" :points="unitDrip(u)" :fill="acc.drip || '#f2f3f4'" class="drip"/>
        </g>
      </template>

      <!-- Изделие: при виде снаружи — зеркально -->
      <g :transform="outside ? 'matrix(-1 0 0 1 ' + g.width + ' 0)' : ''" :filter="compact || bare ? null : 'url(#' + uid + 'shadow)'">
        <!-- Доборы: каждый на своей стороне, ширина в масштабе; камеры — линиями вдоль; «не в габарите» — штриховкой и пунктиром -->
        <g v-for="(a, i) in bare ? [] : g.addons || []" :key="'ad' + i" class="addon" :class="['addon--' + (a.kind || 'other'), { 'addon--flat': +a.size <= 0 }]">
          <rect :x="a.x" :y="a.y" :width="a.w" :height="a.h" :fill="color" class="prof"/>
          <rect :x="a.x" :y="a.y" :width="a.w" :height="a.h" :fill="'url(#' + uid + (addonVert(a) ? 'mv' : 'mh') + ')'" class="prof-edge"/>
          <rect v-if="+a.size <= 0" :x="a.x" :y="a.y" :width="a.w" :height="a.h" :fill="'url(#' + uid + 'adflat)'" class="prof-edge"/>
          <line v-for="(l, k) in addonLines(a)" :key="k" v-bind="l" class="prof-line"/>
          <title>{{ addonTitle(a) }}</title>
        </g>

        <!-- Фигурное окно (трапеция, треугольник, арка): рама по контуру, штапик, стеклопакет -->
        <g v-if="g.shape" class="shape-win" :class="{ 'is-selected': selected === '*', 'is-problem': !bare && !compact && problems.includes('frame') }" @click.stop="$emit('select', '*')" @dblclick.stop="editable && !compact && !bare && $emit('toggle-open', g.cells[0].path)">
          <path v-if="!noGlass" :d="g.shape.glass" :fill="glassFill(g.cells[0].parts[0].glass)" class="glass"/>
          <!-- Раскладка на фигурном стекле: каждый шпрос обрезан по контуру проёма -->
          <g v-if="!noGlass && g.cells[0].parts[0].bars" class="glass-bars">
            <rect v-for="(x, k) in g.cells[0].parts[0].bars.v" :key="'sbv' + k" :x="x - g.cells[0].parts[0].bars.w / 2" :y="g.cells[0].parts[0].bars.vs[k][0]" :width="g.cells[0].parts[0].bars.w"
              :height="g.cells[0].parts[0].bars.vs[k][1] - g.cells[0].parts[0].bars.vs[k][0]" :fill="g.cells[0].parts[0].bars.hex" stroke="#0003" stroke-width="1"/>
            <rect v-for="(y, k) in g.cells[0].parts[0].bars.h" :key="'sbh' + k" :x="g.cells[0].parts[0].bars.hs[k][0]" :y="y - g.cells[0].parts[0].bars.w / 2"
              :width="g.cells[0].parts[0].bars.hs[k][1] - g.cells[0].parts[0].bars.hs[k][0]" :height="g.cells[0].parts[0].bars.w" :fill="g.cells[0].parts[0].bars.hex" stroke="#0003" stroke-width="1"/>
          </g>
          <path :d="g.shape.outer + ' ' + g.shape.inner" fill-rule="evenodd" :fill="color" class="face shape-win__frame"/>
          <path v-if="wood" :d="g.shape.outer + ' ' + g.shape.inner" fill-rule="evenodd" :fill="'url(#' + uid + 'woodh)'" class="face"/>
          <path :d="g.shape.inner" class="shape-win__bead"/>
          <path :d="g.shape.outer" class="shape-win__edge"/>
        </g>
        <!-- Рамы (у составного изделия — по блоку): цельный контур, щелчок — выбрать изделие целиком -->
        <template v-for="(fr, fi) in layer === 'sash' ? [] : frames" :key="'fr' + fi">
          <rect v-if="!layer" :x="fr.outer.x" :y="fr.outer.y" :width="fr.outer.w" :height="fr.outer.h" class="hole"/>
          <g class="frame" :class="{ 'is-selected': selected === '*' || selected === 'u:' + fr.path || multi.includes('u:' + fr.path), 'is-problem': !bare && !compact && problems.includes('frame') }" @click.stop="$emit('select', fr.multi && fr.path !== undefined ? 'u:' + fr.path : '*', { add: $event.shiftKey || $event.ctrlKey || $event.metaKey })">
            <g v-for="s in fr.sides" :key="'f' + s.side" @click="activeEdge={frame:fr.path,side:s.side};$emit('inspect',g.kind==='facade' && ['t','b'].includes(s.side) ? 'mullion':'frame')">
              <polygon :points="s.points" :fill="color" class="face"/>
              <polygon v-if="wood" :points="s.points" :fill="'url(#' + uid + (s.side === 't' || s.side === 'b' ? 'woodh' : 'woodv') + ')'" class="face"/>
              <polygon :points="s.points" :fill="'url(#' + uid + 'b' + s.side + ')'" class="prof-edge"/>
            <polygon v-if="editable && !compact && !bare && activeEdge && activeEdge.frame===fr.path && activeEdge.side===s.side" :points="s.points" class="qc-edge" pointer-events="none"/>
            </g>
            <polygon v-for="(st, k) in compact ? [] : profileStrips(fr, outside !== frameTurned ? PROFILE.frameOut : PROFILE.frameIn)" :key="'fs' + k" :points="st.points" :fill="st.fill" class="prof-strip"/>
            <line v-for="(l, i) in fr.miters" :key="'fm' + i" :x1="l[0]" :y1="l[1]" :x2="l[2]" :y2="l[3]" class="miter-seam"/>
            <rect :x="fr.outer.x" :y="fr.outer.y" :width="fr.outer.w" :height="fr.outer.h" class="prof-outline"/>
            <path :d="fr.innerPath" class="prof-outline"/>
          </g>
        </template>
        <!-- Алюминиевая дверь с глухарями: низ рамы под глухими частями (порог — только под створками) -->
        <g v-for="(fb, fi) in layer === 'sash' ? [] : g.frame_bottoms || []" :key="'fb' + fi" class="frame">
          <rect :x="fb.x" :y="fb.y" :width="fb.w" :height="fb.h" :fill="color" class="face"/>
          <rect :x="fb.x" :y="fb.y" :width="fb.w" :height="fb.h" :fill="'url(#' + uid + 'bb)'" class="prof-edge"/>
          <rect :x="fb.x" :y="fb.y" :width="fb.w" :height="fb.h" class="prof-outline"/>
        </g>
        <rect @click="$emit('inspect','threshold')" v-for="(t, ti) in layer === 'sash' ? [] : thresholds" :key="'th' + ti" :x="t.x" :y="t.y" :width="t.w" :height="t.h" class="threshold" :class="{ 'threshold--pvc': t.kind === 'pvc' }" :style="t.kind === 'pvc' ? { fill: color } : null"/>

        <!-- Соединители блоков: планка, труба, труба с адаптером, угловой квадрат -->
        <g v-for="(j, ji) in layer === 'sash' ? [] : g.connectors || []" :key="'j' + ji" class="connector" :class="['connector--' + j.kind, { 'is-selected': selected === jkey(j) }]"
           @click.stop="$emit('select', jkey(j))" @dblclick.stop="$emit('edit-connector', jkey(j))">
          <!-- Вставка между рамами (ширина = зазору) -->
          <template v-if="j.w > 0.5 && j.h > 0.5">
            <rect v-bind="connRect(j, null)" :fill="color" class="connector__body"/>
            <rect v-bind="connRect(j, null)" :fill="'url(#' + uid + (j.dir === 'v' ? 'mv' : 'mh') + ')'" class="prof-edge"/>
          </template>
          <!-- Лицо, которое «одевается» на рамы с этой стороны -->
          <g v-if="connFace(j) > 0" :class="'cface cface--' + j.kind">
            <rect v-bind="connRect(j, connFace(j))" :fill="color" :rx="j.kind === 'pipe' ? Math.min(connFace(j) / 2, 20) : 0" class="cface__base"/>
            <!-- Труба — цилиндр -->
            <rect v-if="j.kind === 'pipe'" v-bind="connRect(j, connFace(j))" :fill="'url(#' + uid + (j.dir === 'v' ? 'pipev' : 'pipeh') + ')'" :rx="Math.min(connFace(j) / 2, 20)"/>
            <!-- Эркер / угол — две грани под углом и ребро -->
            <template v-else-if="j.kind === 'bay' || j.kind === 'corner'">
              <rect v-bind="connHalf(j, 0)" class="cface__lit"/>
              <rect v-bind="connHalf(j, 1)" class="cface__shade"/>
              <line v-bind="connAxis(j)" class="cface__ridge"/>
            </template>
            <!-- Сплошная полка перекрывает торцы обеих рам. -->
            <template v-else-if="j.kind === 'h'">
              <rect v-bind="connRect(j,connFace(j))" :fill="'url(#'+uid+(j.dir==='v'?'mv':'mh')+')'" opacity=".24"/>
            </template>
            <!-- Накладная планка — тонкая, плоская -->
            <template v-else-if="j.kind === 'plate'">
              <rect v-for="(b, k) in connBands(j, [[0, .06, 'cface__lit'], [.94, 1, 'cface__shade']])" :key="k" v-bind="b.r" :class="b.cls"/>
            </template>
            <!-- Соединительный профиль — как импост -->
            <template v-else>
              <rect v-for="(b, k) in connBands(j, [[0, .14, 'cface__lit'], [.86, 1, 'cface__shade']])" :key="k" v-bind="b.r" :class="b.cls"/>
            </template>
            <rect v-bind="connRect(j, connFace(j))" :rx="j.kind === 'pipe' ? Math.min(connFace(j) / 2, 20) : 0" class="cface__edge" :class="{ 'cface__edge--thin': j.kind === 'plate' }"/>
          </g>
          <line v-else v-bind="connAxis(j)" class="cface__seam" :style="j.sku?.startsWith('EST-JOIN-')?{stroke:'#b66a05',strokeWidth:2,strokeDasharray:'5 3',vectorEffect:'non-scaling-stroke'}:null"/>
          <text v-if="(j.kind === 'bay' || j.kind === 'corner') && !compact && !bare && !outside" v-bind="connLabelPos(j)" class="cface__angle">{{ j.angle || (j.kind === 'corner' ? 90 : 135) }}°</text>
          <rect :x="j.x - (j.dir === 'v' ? 20 : 0)" :y="j.y - (j.dir === 'h' ? 20 : 0)" :width="j.w + (j.dir === 'v' ? 40 : 0)" :height="j.h + (j.dir === 'h' ? 40 : 0)" class="connector__hit">
            <title>{{ j.name }}{{ j.adapter ? ' + адаптеры' : '' }} — щелчок: выбрать соединитель</title>
          </rect>
          <line v-if="!compact && !bare && editable" v-bind="connAxis(j)" class="qc-track" pointer-events="none"/>
        </g>

        <!-- Импосты: заходят в раму без шва; тянуть — переместить, щелчок — выбрать -->
        <g v-for="(m, i) in layer === 'sash' ? [] : g.mullions" :key="'mu' + i" class="mullion" :class="{ 'is-selected': mSelected(m), 'is-drag': isDragged(m) }"
           :transform="offsetOf(m)">
          <rect v-bind="mullionRect(m, 1.5, mullionEnds(m))" :fill="color"/>
          <rect v-if="wood" v-bind="mullionRect(m, 1.5, mullionEnds(m))" :fill="'url(#' + uid + (m.dir === 'v' ? 'woodv' : 'woodh') + ')'"/>
          <rect v-for="(ch, k) in mullionFace(m, 1.5, mullionEnds(m))" :key="'ch' + k" v-bind="ch.r" :class="ch.cls" :fill="ch.fill"/>
          <line v-for="(l, k) in mullionEdges(m, 1.5, mullionEnds(m))" :key="k" v-bind="l" class="prof-line"/>
        </g>
        <g v-if="g.kind==='facade' && layer!=='sash' && !drag">
          <rect v-for="(bar,j) in g.facade_bars" :key="'fac'+j" :x="bar.x" :y="bar.y" :width="bar.w" :height="bar.h" :fill="color"
                stroke="#162a4066" stroke-width="0.85" vector-effect="non-scaling-stroke"
                @click.stop="$emit('inspect',bar.axis_key ? bar : (bar.dir==='v'?'frame':'mullion'));$emit('select','*')" @dblclick.stop="$emit('inspect',bar,true)">
            <title>{{coverTitle(bar)}}</title>
          </rect>
          <g v-if="outside && !compact && !bare" pointer-events="none">
            <rect v-for="(bar,j) in g.facade_bars" :key="'cap'+j" :x="bar.x+2" :y="bar.y+2" :width="Math.max(0,bar.w-4)" :height="Math.max(0,bar.h-4)" :fill="bar.cap_sku ? '#16978e' : 'none'" fill-opacity=".15" stroke="#14575a" stroke-width="1" vector-effect="non-scaling-stroke"/>
          </g>
          <path v-for="j in g.facade_splices" :key="'splice'+j.x+','+j.y" :d="'M'+(j.x-32)+' '+j.y+'h64'" stroke="#d97706" stroke-width="3" vector-effect="non-scaling-stroke" pointer-events="none"/>


        </g>
        <!-- Ячейки -->
        <g v-for="c in layerCells" :key="c.path" class="cell" :class="{ 'is-selected': c.path === selected || multi.includes(c.path) }" @click.stop="$emit('select', c.path, { add: $event.ctrlKey || $event.shiftKey || $event.metaKey })">
          <rect v-if="!layer" :x="c.light.x" :y="c.light.y" :width="c.light.w" :height="c.light.h" :class="c.void?'fac-opening':'hole'"/>
          <!-- За открытой створкой: улица (вид изнутри) или комната (снаружи), по контуру — уплотнитель и ответные планки на раме -->
          <template v-if="c.sash && openK(c) > 0">
            <rect :x="c.light.x" :y="c.light.y" :width="c.light.w" :height="c.light.h" :fill="'url(#' + uid + (outside ? 'room' : 'sky') + ')'"/>
            <rect :x="c.light.x + 3" :y="c.light.y + 3" :width="c.light.w - 6" :height="c.light.h - 6" class="rebate-seal"/>
            <rect v-for="(p, i) in c.no_hw ? [] : c.sash.locks || []" :key="'k' + i" :x="p[0] - 9" :y="p[1] - 22" width="18" height="44" rx="3" class="keeper"><title>{{ keeperTitle(p) }}</title></rect>
          </template>
          <g v-if="c.reverse && layer !== 'sash'" class="reverse-frame" pointer-events="none">
            <title>{{c.reverse.sku}} · разворот под {{c.reverse.leaf || 'K24'}}</title>
            <polygon v-for="s in reverseBand(c)" :key="s.side" :points="s.points" :fill="color" class="face" stroke="#39434c" stroke-width="2"/>
          </g>
          <g :transform="sashTf(c)" :class="{ 'sash-open': openK(c) > 0, 'sash-lip': c.sash && lipView(c) }">
            <template v-if="c.sash">
              <!-- Изнутри створка перекрывает раму на нахлёст; снаружи рама закрывает край — видна только часть створки, штапика нет -->
              <rect v-if="!noGlass" v-bind="gapRect(c)" class="sash-gap"/>
              <!-- Изнутри створка выступает над рамой (тень на раму), снаружи утоплена в проём (тень от рамы на створку) -->

              <g v-for="s in sashBand(c).sides" @click="$emit('inspect',c.type.startsWith('door_out')?'sash_out':'sash')" :key="'s' + s.side">
                <polygon :points="s.points" :fill="color" class="face"/>
                <polygon v-if="wood" :points="s.points" :fill="'url(#' + uid + (s.side === 't' || s.side === 'b' ? 'woodh' : 'woodv') + ')'" class="face"/>
                <polygon :points="s.points" :fill="'url(#' + uid + 'b' + s.side + ')'" class="prof-edge"/>
              </g>
              <polygon v-for="(st, k) in compact ? [] : profileStrips(sashBand(c), lipView(c) ? PROFILE.sashIn : PROFILE.sashOut)" :key="'ss' + k" :points="st.points" :fill="st.fill" class="prof-strip"/>
              <line v-for="(l, i) in sashBand(c).miters" :key="'sm' + i" :x1="l[0]" :y1="l[1]" :x2="l[2]" :y2="l[3]" class="miter-seam"/>
              <rect v-bind="sashOuter(c)" class="prof-outline"/>
              <path :d="sashBand(c).innerPath" class="prof-outline"/>
              <rect v-if="!lipView(c) && !compact && !bare" v-bind="sashOuter(c)" class="sash-recess"/>
            </template>
            <g v-for="(m, i) in c.inner_mullions || []" :key="'im' + i" class="mullion" :class="{ 'is-drag': isDragged(innerM(c, i)) }" :transform="offsetOf(innerM(c, i))">
              <rect v-bind="mullionRect(m, BEAD_OVER)" :fill="color"/>
              <rect v-for="(ch, k) in mullionFace(m, BEAD_OVER)" :key="'ch' + k" v-bind="ch.r" :class="ch.cls" :fill="ch.fill"/>
              <line v-for="(l, k) in mullionEdges(m, BEAD_OVER)" :key="k" v-bind="l" class="prof-line"/>
            </g>
            <g v-for="(p, i) in partsOf(c)" :key="'p' + i">
              <!-- Штапик — изнутри; у глухой части рамы двери наружу (bead_out) — с улицы -->
              <g v-if="!c.void && g.kind!=='facade' && (c.bead_out ? outside : !outside)" v-for="band in [beadBand(p.rect,p.glass?.beads)]" class="bead" @click="$emit('inspect','bead')">
                <g v-for="sd in band.sides" :key="'b' + sd.side">
                  <title>{{sd.label || 'Штапик'}}</title>
                  <polygon :points="sd.points" :fill="color" class="face"/>
                  <polygon v-if="wood" :points="sd.points" :fill="'url(#' + uid + (sd.side === 't' || sd.side === 'b' ? 'woodh' : 'woodv') + ')'" class="face"/>
                  <polygon :points="sd.points" :fill="'url(#' + uid + 'bead' + sd.side + ')'" class="prof-edge"/>
                </g>
                <polygon v-for="(st, k) in compact || band.butt ? [] : profileStrips(band, PROFILE.bead)" :key="'bs' + k" :points="st.points" :fill="st.fill" class="prof-strip"/>
                <line v-for="(l, k) in band.miters" :key="'bm' + k" :x1="l[0]" :y1="l[1]" :x2="l[2]" :y2="l[3]" class="miter-seam"/>
                <rect v-if="!compact" :x="p.rect.x-13" :y="p.rect.y-13" :width="p.rect.w+26" :height="p.rect.h+26" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
                <rect :x="p.rect.x - BEAD" :y="p.rect.y - BEAD" :width="p.rect.w + 2 * BEAD" :height="p.rect.h + 2 * BEAD" class="bead-outer"/>
              <g v-if="beadDetail && g.material==='alu' && !compact && !bare" class="alu-bead-detail" pointer-events="none" aria-hidden="true">
                <polygon v-for="sd in band.sides" :key="sd.side" :points="sd.points" fill="#18bcb0" fill-opacity=".32" stroke="#085c5b" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
                <line v-for="(l,j) in band.miters" :key="'seam'+j" :x1="l[0]" :y1="l[1]" :x2="l[2]" :y2="l[3]" stroke="#073f43" stroke-width="2" vector-effect="non-scaling-stroke"/>
              </g>
              </g>
              <rect v-if="!noGlass" :x="p.rect.x - SEAL" :y="p.rect.y - SEAL" :width="p.rect.w + 2 * SEAL" :height="p.rect.h + 2 * SEAL" :fill="outside ? '#1d2126' : (acc.seal || '#24272b')"/>
              <rect v-else :x="p.rect.x - SEAL / 2" :y="p.rect.y - SEAL / 2" :width="p.rect.w + SEAL" :height="p.rect.h + SEAL" fill="none" :stroke="outside ? '#1d2126' : (acc.seal || '#24272b')" :stroke-width="SEAL"/>
              <rect v-if="!noGlass || p.glass.kind === 'panel'" :x="p.rect.x" :y="p.rect.y" :width="p.rect.w" :height="p.rect.h" :fill="glassFill(p.glass)" class="glass"/>
              <g v-if="p.glass.slats" pointer-events="none">
                <path v-for="seam in slatSeams(p)" :key="seam" :d="seam" stroke="#172432" stroke-opacity=".45" stroke-width="2"/>
              </g>
              <template v-if="!noGlass && p.glass.kind !== 'panel' && !compact">
                <template v-if="glassLook(p.glass) !== 'frost' && glassLook(p.glass) !== 'pattern'">
                  <rect :x="p.rect.x" :y="p.rect.y" :width="p.rect.w" :height="p.rect.h" :fill="'url(#' + uid + 'gref)'" class="glass-ref"/>
                  <ellipse :cx="p.rect.x + p.rect.w * 0.3" :cy="p.rect.y + Math.min(p.rect.h * 0.16, 260)" :rx="Math.min(p.rect.w * 0.34, 420)" :ry="Math.min(p.rect.h * 0.07, 90)" :fill="'url(#' + uid + 'gcloud)'" class="glass-ref"/>
                </template>
                <rect :x="p.rect.x" :y="p.rect.y" :width="p.rect.w" :height="Math.min(60, p.rect.h / 4)" :fill="'url(#' + uid + 'gsh-t)'"/>
                <rect :x="p.rect.x" :y="p.rect.y" :width="Math.min(60, p.rect.w / 4)" :height="p.rect.h" :fill="'url(#' + uid + 'gsh-l)'"/>
              </template>
              <!-- Раскладка в стеклопакете / фальш-переплёт: шпросы цветом раскладки, на пролёт светового проёма -->
              <g v-if="p.bars && !noGlass" class="glass-bars">
                <rect v-for="(x, k) in p.bars.v" :key="'gbv' + k" :x="x - p.bars.w / 2" :y="p.bars.vs ? p.bars.vs[k][0] : p.rect.y" :width="p.bars.w" :height="p.bars.vs ? p.bars.vs[k][1] - p.bars.vs[k][0] : p.rect.h" :fill="p.bars.hex" stroke="#0003" stroke-width="1"/>
                <rect v-for="(y, k) in p.bars.h" :key="'gbh' + k" :x="p.bars.hs ? p.bars.hs[k][0] : p.rect.x" :y="y - p.bars.w / 2" :width="p.bars.hs ? p.bars.hs[k][1] - p.bars.hs[k][0] : p.rect.w" :height="p.bars.w" :fill="p.bars.hex" stroke="#0003" stroke-width="1"/>
              </g>
              <!-- Дистанционная рамка стеклопакета у кромки -->
              <rect v-if="!noGlass && p.glass.kind !== 'panel' && !compact" :x="p.rect.x + 5" :y="p.rect.y + 5" :width="Math.max(0, p.rect.w - 10)" :height="Math.max(0, p.rect.h - 10)" class="glass-spacer"/>
              <rect v-if="p.glass.kind === 'panel' && panelColor()" :x="p.rect.x" :y="p.rect.y" :width="p.rect.w" :height="p.rect.h" :fill="'url(#' + uid + 'paneltex)'" class="panel-tex"/>
              <template v-if="p.glass.kind !== 'panel' && !compact && !noGlass && glassLook(p.glass) !== 'frost' && glassLook(p.glass) !== 'pattern'">
                <polygon v-for="(gl, k) in glare(p.rect)" :key="k" :points="gl" class="glare" :class="'glare--' + glassLook(p.glass)"/>
              </template>
            </g>
            <!-- Москитная сетка: снаружи — по всему проёму створки, изнутри видна сквозь стекло -->
            <template v-if="c.mosquito && c.sash && !bare">
              <!-- Сетка со своей стороны: рамка в цвете сетки по контуру, полотно, крепления -->
              <g v-if="c.mesh_geo && outside" class="mnet" :class="'mnet--' + c.mesh_geo.place">
                <!-- Полотно — серым, поверх стекла (не цветом рамки сетки) -->
                <rect :x="c.light.x - c.mesh_geo.add" :y="c.light.y - c.mesh_geo.add" :width="c.light.w + 2 * c.mesh_geo.add" :height="c.light.h + 2 * c.mesh_geo.add" class="mnet__cloth"/>
                <rect :x="c.light.x - c.mesh_geo.add" :y="c.light.y - c.mesh_geo.add" :width="c.light.w + 2 * c.mesh_geo.add" :height="c.light.h + 2 * c.mesh_geo.add"
                      :fill="'url(#' + uid + 'mesh)'" class="mesh mesh--out"/>
                <rect :x="c.light.x - c.mesh_geo.add + c.mesh_geo.frame_w / 2" :y="c.light.y - c.mesh_geo.add + c.mesh_geo.frame_w / 2"
                      :width="c.light.w + 2 * c.mesh_geo.add - c.mesh_geo.frame_w" :height="c.light.h + 2 * c.mesh_geo.add - c.mesh_geo.frame_w"
                      class="mnet__frame" :stroke="c.mesh_geo.hex" :stroke-width="c.mesh_geo.frame_w"/>
                <!-- Контур рамки: тонкие тёмные линии по внешнему и внутреннему краю — рамка читается даже на раме того же цвета -->
                <rect :x="c.light.x - c.mesh_geo.add" :y="c.light.y - c.mesh_geo.add" :width="c.light.w + 2 * c.mesh_geo.add" :height="c.light.h + 2 * c.mesh_geo.add" class="mnet__edge"/>
                <rect :x="c.light.x - c.mesh_geo.add + c.mesh_geo.frame_w" :y="c.light.y - c.mesh_geo.add + c.mesh_geo.frame_w"
                      :width="c.light.w + 2 * c.mesh_geo.add - 2 * c.mesh_geo.frame_w" :height="c.light.h + 2 * c.mesh_geo.add - 2 * c.mesh_geo.frame_w" class="mnet__edge"/>
                <rect v-for="(r, k) in meshMounts(c)" :key="'mm' + k" v-bind="r" class="mnet__mount" :fill="c.mesh_geo.hex"/>
                <g v-for="(t, k) in meshTabs(c)" :key="'mt' + k" class="mnet__tab">
                  <rect v-bind="t.r" :fill="c.mesh_geo.hex"/><rect v-bind="t.hole" class="mnet__hole"/>
                </g>
                <!-- Бесшумный комарик в углу — знак, что это москитная сетка -->
                <svg :x="c.light.x + c.light.w + c.mesh_geo.add - c.mesh_geo.frame_w - 78" :y="c.light.y + c.light.h + c.mesh_geo.add - c.mesh_geo.frame_w - 78"
                     width="64" height="64" viewBox="0 0 100 100" class="mosq-bug"><g class="mosq-bug__g"><ellipse cx="50" cy="52" rx="7" ry="20" transform="rotate(-35 50 52)"/><circle cx="62" cy="34" r="5.5"/><path d="M65 30 L80 14" class="mosq-bug__line"/><path d="M48 46 C30 26 18 30 22 40 C26 50 40 50 48 50 Z M54 44 C58 20 70 14 72 24 C74 34 62 42 54 46 Z" class="mosq-bug__wing"/><path d="M46 56 L28 62 L18 78 M50 60 L38 76 L34 94 M56 58 L58 80 L66 96 M44 50 L26 48 L12 56 M58 50 L74 56 L88 66 M54 54 L70 70 L82 86" class="mosq-bug__line"/></g></svg>
                <title>{{ c.mesh_geo.place === 'in' ? 'Внутренняя' : 'Наружная' }} москитная сетка {{ c.mesh_geo.w }}×{{ c.mesh_geo.h }} мм · {{ c.mesh_geo.system }}{{ c.mesh_geo.mesh ? ' · ' + c.mesh_geo.mesh : '' }}</title>
              </g>
              <!-- Изнутри сетка (и наружная, и вставная внутренняя) видна сквозь стекло створки -->
              <template v-else>
                <rect :x="c.glazing.x" :y="c.glazing.y" :width="c.glazing.w" :height="c.glazing.h" :fill="'url(#' + uid + 'mesh)'" class="mesh"/>
                <svg :x="c.glazing.x + c.glazing.w - 80" :y="c.glazing.y + c.glazing.h - 80" width="60" height="60" viewBox="0 0 100 100" class="mosq-bug mosq-bug--far"><g class="mosq-bug__g"><ellipse cx="50" cy="52" rx="7" ry="20" transform="rotate(-35 50 52)"/><circle cx="62" cy="34" r="5.5"/><path d="M65 30 L80 14" class="mosq-bug__line"/><path d="M48 46 C30 26 18 30 22 40 C26 50 40 50 48 50 Z M54 44 C58 20 70 14 72 24 C74 34 62 42 54 46 Z" class="mosq-bug__wing"/><path d="M46 56 L28 62 L18 78 M50 60 L38 76 L34 94 M56 58 L58 80 L66 96 M44 50 L26 48 L12 56 M58 50 L74 56 L88 66 M54 54 L70 70 L82 86" class="mosq-bug__line"/></g></svg>
              </template>
            </template>
            <line v-for="(l, i) in openK(c) > 0 || bare || c.no_hw ? [] : opening(c)" :key="'o' + i" :x1="l[0]" :y1="l[1]" :x2="l[2]" :y2="l[3]" class="opening" :class="{ 'opening--out': c.awning || c.type.startsWith('door_out') }"/>
          </g>
          <rect v-if="!compact && !bare" :x="c.x" :y="c.y" :width="c.w" :height="c.h" class="hit" @dblclick.stop="$emit('toggle-open', c.path)"/>
          <!-- Предупреждение по этой ячейке — красная рамка -->
          <rect v-if="!compact && !bare && problems.includes(c.path)" :x="c.x + 6" :y="c.y + 6" :width="c.w - 12" :height="c.h - 12" class="problem-mark"><title>Есть предупреждение — см. список под чертежом</title></rect>
          <!-- Створка из нескольких заполнений (дверь: стекло + панель): щелчок по заполнению — выбрать только его -->
          <template v-if="editable && !compact && !bare && (c.parts || []).length > 1">
            <rect v-for="(p, k) in c.parts" :key="'ph' + k" :x="p.rect.x" :y="p.rect.y" :width="p.rect.w" :height="p.rect.h" class="part-hit"
                  :class="{ 'is-selected': selected === 'p:' + c.path + ':' + k || multi.includes('p:'+c.path+':'+k) }" @click.stop="$emit('select', 'p:' + c.path + ':' + k, { add: $event.ctrlKey || $event.shiftKey || $event.metaKey })" @dblclick.stop="$emit('toggle-open', c.path)">
              <title>Заполнение {{ k + 1 }}: щелчок — выбрать только его</title>
            </rect>
          </template>
        </g>

        <!-- Пилястры на импостах: снаружи — профиль в цвете снаружи, изнутри не видны — пунктир -->
        <g v-for="(m, i) in layer === 'sash' || compact || (bare && !outside) ? [] : g.mullions.filter((x) => x.pilaster)" :key="'pil' + i" class="pilaster" :class="{ 'pilaster--in': !outside }" :transform="offsetOf(m)">
          <rect v-bind="pilRect(m)" :fill="outside ? (g.color_out || '#fff') : 'none'" rx="2"/>
          <line v-if="outside" v-bind="pilAxis(m)" class="pilaster__line"/>
          <title>{{ m.pilaster.name }} · {{ m.pilaster.w }}×{{ m.pilaster.d }} мм · L {{ m.pilaster.len }} мм{{ m.pilaster.metal ? ' · металл ' + m.pilaster.metal : '' }}</title>
        </g>

        <!-- Штульп пассивной створки — поверх обеих створок: широкая сторона в проёме (до рамы) или узкая полоска на стыке со стороны наплыва -->
        <template v-for="c in layerCells" :key="'sht' + c.path">
          <g v-if="c.shtulp" :transform="sashTf(c)" class="shtulp" :class="{ 'is-selected': selected === shKey(c) }" @click.stop="$emit('select', shKey(c))" @dblclick.stop>
            <rect v-bind="shtulpRect(c)" :fill="color"/>
            <rect v-bind="shtulpRect(c)" :fill="'url(#' + uid + 'mv)'" class="prof-edge"/>
            <rect v-bind="shtulpRect(c)" class="prof-outline"/>
            <rect v-if="editable && !compact && !bare && !layer" v-bind="shtulpHit(c)" class="shtulp-hit"><title>Штульп — щелчок: выбрать (активная створка, ширина створок, профиль)</title></rect>
          </g>
        </template>
        <!-- Зоны захвата импостов — поверх ячеек -->
        <g v-for="(m, i) in layer === 'sash' ? [] : g.mullions" :key="'mh' + i" class="mullion" :class="{ 'is-selected': mSelected(m), 'is-drag': isDragged(m) }" :transform="offsetOf(m)">
          <rect v-if="!compact && !bare && problems.includes(mkey(m))" v-bind="mullionRect(m)" class="problem-mark problem-mark--bar"/>
          <rect v-if="editable && !compact && !bare && m.path !== undefined" v-bind="hitRect(m)" class="mullion-hit" :class="m.dir === 'v' ? 'is-v' : 'is-h'"
                @pointerdown="startDrag($event, m)" @click.stop>
            <title>{{lockBars?'Коснитесь профиля. Для сдвига откройте «Оси».':'Зажмите невыбранный импост и проведите по другим — выделение. Выбранный импост тяните для сдвига. Shift/Ctrl + протянуть — добавить к выбору.'}}</title>
          </rect>
          <g v-if="!compact && !bare && editable" class="qc-track" pointer-events="none">
            <line :x1="m.x1" :y1="m.y1" :x2="m.x2" :y2="m.y2"/>
            <path :d="'M'+m.x1+' '+m.y1+'h.01 M'+m.x2+' '+m.y2+'h.01'"/>
          </g>
        </g>
        <g v-if="editNodes && !compact && !bare && !drag">
          <rect v-for="r in g.facade_bars" :key="r.axis_key+'-'+r.x+'-'+r.y" :x="r.x" :y="r.y" :width="r.w" :height="r.h" fill="transparent" style="cursor:pointer" @pointerdown.stop @click.stop="$emit('inspect',r)" @dblclick.stop="$emit('inspect',r,true)"><title>{{coverTitle(r)}}</title></rect>
          <g v-if="editNodes" class="mq-node">
            <g v-for="n in g.facade_nodes" :key="n.id" :transform="'translate('+n.x+' '+n.y+')'" @pointerdown.stop @click.stop="$emit('inspect',{node:n.id})">
              <circle :r="Math.max(36,g.height/60)" :fill="focusNode===n.id?'#d97706':'#1469ae'" stroke="white" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
              <line :x2="n.through==='h'?Math.max(24,g.height/90):0" :x1="n.through==='h'?-Math.max(24,g.height/90):0" :y1="n.through==='v'?-Math.max(24,g.height/90):0" :y2="n.through==='v'?Math.max(24,g.height/90):0" stroke="white" stroke-width="2" vector-effect="non-scaling-stroke"/>
            </g>
          </g>
        </g>
        <!-- Импосты на одном уровне (по одной линии) — синяя полоса: при перетаскивании и у выбранных -->
        <g v-if="!compact && !bare && levelLines.length" class="level-lines">
          <line v-for="(l, i) in levelLines" :key="'lv' + i" :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2" class="level-line"><title>Импосты на одном уровне</title></line>
        </g>
        <!-- Импосты внутри створок (дверь: стекло сверху, панель снизу) — свои зоны захвата поверх ячеек -->
        <g v-for="c in layer === 'frame' ? [] : layerCells" :key="'imh' + c.path" :transform="sashTf(c)">
          <g v-for="(m, i) in c.inner_mullions || []" :key="'imh' + i" class="mullion" :class="{ 'is-selected': mSelected(innerM(c, i)), 'is-drag': isDragged(innerM(c, i)) }" :transform="offsetOf(innerM(c, i))">
            <rect v-if="editable && !compact && !bare && !layer" v-bind="hitRect(m)" class="mullion-hit" :class="m.dir === 'v' ? 'is-v' : 'is-h'"
                  @pointerdown.stop="startDrag($event, innerM(c, i))" @click.stop @dblclick.stop>
              <title>Импост в створке. Зажмите невыбранный и проведите по другим — выделение. Выбранный тяните для сдвига. Shift/Ctrl + щелчок — добавить к выбору.</title>
            </rect>
          <g v-if="!compact && !bare && editable" class="qc-track" pointer-events="none">
            <line :x1="m.x1" :y1="m.y1" :x2="m.x2" :y2="m.y2"/>
            <path :d="'M'+m.x1+' '+m.y1+'h.01 M'+m.x2+' '+m.y2+'h.01'"/>
          </g>
          </g>
        </g>
        <rect v-if="selUnit && String(selected).startsWith('u:') && !compact && !bare" :x="selUnit.x - 10" :y="selUnit.y - 10" :width="selUnit.w + 20" :height="selUnit.h + 20" rx="8" class="sel-product"/>
        <rect v-if="selected === '*' && !compact && !bare" x="-14" y="-14" :width="g.width + 28" :height="g.height + 28" rx="10" class="sel-product"/>

        <!-- Фурнитура: петли (изнутри), ручки, точки прижима. У створки «без фурнитуры» (c.no_hw) — ни петель, ни ручки -->
        <g v-for="c in layer === 'frame' ? [] : layerCells" :key="'hw' + c.path">
          <template v-if="c.sash && c.sash.hinges && !c.no_hw && lipView(c) && !(c.hw_codes || []).includes('hidden_hinge')">
            <g v-for="(h, i) in c.sash.hinges" :key="'h' + i" :transform="isTiltTurnHinge(c,h) ? null : sashTf(c)">
              <!-- Дверь ПВХ: накладная петля — планка на раме, стакан оси, флажок на створке -->
              <g v-if="doorHinge(c, h)" class="door-hinge" v-html="doorHingeHtml(c, h)"></g>
              <g v-else-if="isTiltTurnHinge(c,h)" class="window-hinge" v-html="windowHingeHtml(c,h)"></g>
              <template v-else>
              <rect v-bind="hingeRect(c, h)" rx="6" :fill="coverFill(c)" class="hinge"/>
              <!-- Накладка петли — цилиндр: блик и тень, стык рамной и створочной части -->
              <rect v-if="!compact" v-bind="hingeRect(c, h)" rx="6" :fill="'url(#' + uid + (h.o === 'h' ? 'hcylh' : 'hcylv') + ')'" class="hinge-sh"/>
              <template v-if="h.k"><line v-for="(j, ji) in hingeJoints(c, h)" :key="ji" v-bind="j" class="hinge-split"/></template>
              <line v-else-if="!compact" v-bind="hingeSplit(c, h)" class="hinge-split"/>
              </template>
            </g>
          </template>
          <g :transform="sashTf(c)">
          <!-- Доводчик (по позициям алюминия или галочка «Доводчик»): корпус на верху створки у петель, тяга к раме — вид изнутри -->
          <g v-if="c.sash && (c.sash.closer || (c.hw_codes || []).includes('closer')) && !c.no_hw && !outside" class="closer" v-html="closerSvg(c)"></g>
          <g v-if="c.sash && (!c.passive || c.sash.handle?.passive) && !c.no_hw && handleOf(c) && !(noHandles && !outside) && (!outside || c.type.startsWith('door') || (c.hw_codes || []).includes('handle_double'))" class="handle" v-html="handleSvg(c)"></g>
          <template v-if="c.sash && c.sash.locks && !c.no_hw && showLocks && !outside && !compact && !bare && !openK(c)">
            <text v-for="(p, i) in partLabels(c)" :key="'ptl' + i" :x="p.x" :y="p.y" :transform="p.rot ? 'rotate(-90 ' + p.x + ' ' + p.y + ')' : ''" class="hw-part-label">{{ p.t }}</text>
            <circle v-for="(p, i) in c.sash.locks" :key="'l' + i" :cx="p[0]" :cy="p[1]" r="15" class="lock-point" :class="{ 'lock-point--burglar': (c.hw_codes || []).includes('burglar') }">
              <title>{{ lockTitle(p) }}</title>
            </circle>
            <!-- Где цапфа: мм по фальцу от ближнего угла створки (стрелка — от какого); ответная планка — в подсказке -->
            <text v-for="(l, i) in lockLabels(c)" :key="'ld' + i" :x="l.x" :y="l.y" class="lock-dist" :style="{ textAnchor: l.a, fontSize: l.fs + 'px', strokeWidth: l.fs / 5 + 'px' }">{{ l.t }}<title>{{ l.title }}</title></text>
          </template>
          </g>
        </g>
      </g>

      <!-- Изменение габарита: тянуть за край рамы -->
      <!-- Фигурное изделие: углы и вершины тянутся мышью (вид изнутри) -->
      <g v-if="g.shape && g.shape.handles && editable && !compact && !bare && !layer && !outside" class="shape-handles">
        <polyline v-if="shapeDrag && shapePreview" :points="shapePreview" class="shape-preview"/>
        <circle v-for="(h, i) in g.shape.handles" :key="'sh' + i" :cx="shapeDrag && shapeDrag.i === i ? shapeDrag.x : h.x" :cy="shapeDrag && shapeDrag.i === i ? shapeDrag.y : h.y"
                :r="Math.max(14, Math.min(g.width, g.height) * 0.018)" class="shape-handle" :class="{ 'is-drag': shapeDrag && shapeDrag.i === i }"
                @pointerdown.stop="startShapeDrag($event, h, i)" @click.stop><title>{{ h.title }} — тяните мышью</title></circle>
        <text v-if="shapeDrag" :x="shapeDrag.x" :y="shapeDrag.y - Math.max(30, g.height * 0.03)" class="shape-drag-label">{{ shapeDragLabel }}</text>
      </g>
      <g v-if="editable && !compact && !bare && !layer" class="resize">
        <rect v-if="rz" v-bind="rzPreview" class="rz-preview"/>
        <text v-if="rz" v-bind="rzLabelPos" class="rz-label">{{ Math.round(rz.cur.w) }} × {{ Math.round(rz.cur.h) }} мм</text>
        <rect v-for="e in edgeHandles" :key="e.side" v-bind="e.r" class="rz" :class="'rz--' + e.side" @pointerdown.stop="startResize($event, e.side)" @click.stop>
          <title>Тяните, чтобы изменить {{ e.side === 'left' || e.side === 'right' ? 'ширину' : 'высоту' }} изделия</title>
        </rect>
      </g>

      <!-- Размеры частей при перетаскивании импоста -->
      <g v-if="dragInfo" class="drag-info">
        <template v-if="dragInfo.dir === 'v'">
          <line :x1="mx(dragInfo.a)" :x2="mx(dragInfo.pos)" :y1="dragInfo.y" :y2="dragInfo.y" class="drag-dim"/>
          <line :x1="mx(dragInfo.pos)" :x2="mx(dragInfo.b)" :y1="dragInfo.y" :y2="dragInfo.y" class="drag-dim"/>
          <text :x="mx((dragInfo.a + dragInfo.pos) / 2)" :y="dragInfo.y - 16" class="drag-text">{{ dragInfo.s1 }}</text>
          <text :x="mx((dragInfo.pos + dragInfo.b) / 2)" :y="dragInfo.y - 16" class="drag-text">{{ dragInfo.s2 }}</text>
        </template>
        <template v-else>
          <line :y1="dragInfo.a" :y2="dragInfo.pos" :x1="dragInfo.x" :x2="dragInfo.x" class="drag-dim"/>
          <line :y1="dragInfo.pos" :y2="dragInfo.b" :x1="dragInfo.x" :x2="dragInfo.x" class="drag-dim"/>
          <text :x="dragInfo.x + 20" :y="(dragInfo.a + dragInfo.pos) / 2" class="drag-text drag-text--l">{{ dragInfo.s1 }}</text>
          <text :x="dragInfo.x + 20" :y="(dragInfo.pos + dragInfo.b) / 2" class="drag-text drag-text--l">{{ dragInfo.s2 }}</text>
        </template>
      </g>

      <!-- Подписи (не зеркалятся) -->
      <template v-if="!compact && !bare">
        <g v-for="c in g.cells" :key="'t' + c.path" class="labels-layer">
            <template v-if="sheet">
            <g v-for="(tag,j) of sheetTags(c)" :key="j" class="sheet-tag" :transform="'translate('+mx(tag.x)+' '+tag.y+')'">
              <text v-for="(line,k) of tag.lines" :key="k" x="0" :y="(k-(tag.lines.length-1)/2)*tag.fs*1.32"
                :style="{fontSize:tag.fs+'px',strokeWidth:tag.fs*.21+'px',fill:k===0?'#102337':'#103f61'}">{{line}}</text>
            </g>
          </template>
          <template v-else>
          <text v-if="c.reverse && !bare && !compact && c.glazing.h>340" class="alu-direction" :x="mx(c.glazing.x+c.glazing.w/2)" :y="c.glazing.y+94" :style="{fontSize:Math.min(32,c.glazing.w/12)+'px'}">{{c.reverse.leaf || 'K24'}} + {{c.reverse.sku}}</text>
          <text v-if="g.material==='alu' && c.sash && !bare && !compact && !c.no_hw && !c.type.startsWith('slide') && c.glazing.w>240 && c.glazing.h>180"
                  class="alu-direction" :x="mx(c.glazing.x+c.glazing.w/2)" :y="c.glazing.y+48"
                  :style="{fontSize:Math.min(30,c.glazing.w/15)+'px'}">{{c.awning||c.type.startsWith('door_out')?'Наружу':'Внутрь'}} · {{!!(c.awning||c.type.startsWith('door_out'))===outside?'на себя':'от себя'}}</text>
          <text :x="mx(c.glazing.x + c.glazing.w / 2)" :y="c.glazing.y + Math.min(c.glazing.h / 2, 260)" class="cell-label" :style="{ fontSize: 70 * labelK + 'px' }">
            {{ c.sash ? (c.type.startsWith('door') ? 'Д' : 'С') + c.sash.n : '' }}
          </text>
          <text :x="mx(c.glazing.x + c.glazing.w / 2)" :y="c.glazing.y + Math.min(c.glazing.h / 2, 260) + 70 * labelK" class="cell-sub" :style="{ fontSize: subSize(c.glazing.w) + 'px' }">
            {{ c.void ? 'проём '+Math.round(c.light.w)+'×'+Math.round(c.light.h) : c.type.startsWith('door_out') ? 'наружу' : c.type.startsWith('door_in') ? 'внутрь' : (c.glass?.w + '×' + c.glass?.h) }}
          </text>
          <text v-if="sashSize && c.sash" :x="mx(c.glazing.x + c.glazing.w / 2)" :y="c.glazing.y + Math.min(c.glazing.h / 2, 260) + 70 * labelK + subSize(c.glazing.w) * 1.3" class="cell-sub cell-sub--sash" :style="{ fontSize: subSize(c.glazing.w) + 'px' }">ств. {{ Math.round(c.sash.w) }}×{{ Math.round(c.sash.h) }}</text>
          <!-- Что стоит в проёме: формула стеклопакета или панель — мелко внизу каждой части -->
          <text v-for="(p, k) in partsOf(c)" :key="'gf' + k" :x="mx(p.rect.x + p.rect.w / 2)" :y="p.rect.y + p.rect.h - Math.min(40 * labelK, p.rect.h * 0.12)" class="glass-tag" :style="{ fontSize: tagSize(p.rect.w) + 'px', strokeWidth: 6 * labelK + 'px' }">{{ p.glass.slats ? 'Ламбри 24' : p.glass.kind === 'panel' ? 'панель' : g.kind==='facade' && p.glass.thickness ? 'СП '+p.glass.thickness+' мм' : p.glass.formula }}{{ (p.glass.opts || []).some((o) => String(o).startsWith('tempered')) ? ' · зак.' : '' }}</text>
          <g v-if="c.mosquito" class="mesh-badge" :transform="'translate(' + (mx(c.glazing.x + c.glazing.w / 2) - 62) + ' ' + (c.glazing.y + Math.min(c.glazing.h / 2, 260) + 105) + ')'">
            <rect width="124" height="40" rx="20"/><path d="M14 10 h20 v20 h-20 z M14 16.5 h20 M14 23 h20 M20.5 10 v20 M27 10 v20"/>
            <text x="42" y="27">сетка</text>
            <title>Москитная сетка</title>
          </g>
        </template></g>
          <!-- Подписи доборов: артикул и +мм по центру полосы (если влезает) -->
        <text v-for="(t, i) in addonTags" :key="'adt' + i" :x="t.x" :y="t.y" :transform="t.rot" class="addon-label" :style="{ fontSize: t.fs + 'px' }">{{ t.t }}</text>
        <text v-if="!clean" :x="g.width / 2" :y="-14 - ext.t - (slopes?.t || 0)" class="view-label">{{ outside ? 'ВИД СНАРУЖИ' : 'ВИД ИЗНУТРИ' }}</text>
      </template>

      <!-- Задание цеху: подкладки под стеклопакет и отверстия (водоотвод, термокомпенсация, давление, импост).
           Отверстия этой стороны (изнутри — в фальце и у створки, снаружи — на лицевой стороне) — сплошные, рядом —
           расстояние от угла до паза, мм; отверстия другой стороны — пунктиром. В «3D» (bare + слой) — только свой слой. -->
      <g v-if="!compact && !clean && (drillHoles.length || (!bare && g.packers?.length))" class="drill" :class="{ 'drill--bare': bare }">
        <template v-if="!bare">
          <rect v-for="(p, k) in g.packers || []" :key="'pk' + k" v-bind="packerRect(p)" :class="'drill-pk drill-pk--' + p.kind">
            <title>{{ p.el }}: подкладка {{ p.kind === 'bear' ? 'несущая' : p.kind === 'dist' ? 'дистанционная' : 'дополнительная' }}</title></rect>
        </template>
        <template v-for="(h, k) in drillHoles" :key="'dh' + k">
          <circle v-if="h.kind === 'd6'" :cx="mx(h.x)" :cy="h.y" :r="bare ? 4 : 6" :class="holeCls(h)"><title>{{ holeTitle(h) }}</title></circle>
          <rect v-else v-bind="holeRect(h)" :class="holeCls(h)"><title>{{ holeTitle(h) }}</title></rect>
          <text v-if="!bare && holeSeen(h) && h.from != null" v-bind="holeTag(h)" class="drill-tag" :style="{ fontSize: 24 * labelK + 'px' }">{{ h.from }}</text>
        </template>
      </g>

      <!-- Размеры -->
      <g v-if="!compact && !bare" class="dims" :style="{ fontSize: 32 * dimK + 'px' }">
        <rect v-if="edit" v-bind="edit.mark" class="dim-target"/>
        <!-- Доли доборов в цепочке и габарит с доборами — серым, не правятся -->
        <g v-for="(d, i) in dimsX" :key="'dx' + i" :class="{ 'dim-add': d.addon || d.outer }">
          <line :x1="d.a" :y1="d.y" :x2="d.b" :y2="d.y" :marker-start="'url(#' + uid + 'arr)'" :marker-end="'url(#' + uid + 'arr)'"/>
          <line :x1="d.a" :y1="g.height + ext.b + 10" :x2="d.a" :y2="d.y + 15" class="ext"/>
          <line :x1="d.b" :y1="g.height + ext.b + 10" :x2="d.b" :y2="d.y + 15" class="ext"/>
          <text :x="d.tx ?? (d.a + d.b) / 2" :y="d.y - 14" :style="sheet&&!d.total&&!d.addon?{fontSize:Math.min(dimK*32,Math.abs(d.b-d.a)/3.4)+'px'}:null" :class="{ 'dim-edit': editable && (!d.ro || d.addon || d.conn) }" @click.stop="startEdit($event, 'x', d)" @dblclick.stop><title>{{dimName(d,'x')}}</title>{{ d.kind==='bottom'?'↧ ':d.kind==='top'?'↥ ':'' }}{{ (Math.round((d.b-d.a)*10)/10).toString().replace('.',',') }}</text>
        </g>
        <g v-for="(d, i) in dimsY" :key="'dy' + i" :class="{ 'dim-add': d.addon || d.outer }">
          <line :x1="d.x" :y1="d.a" :x2="d.x" :y2="d.b" :marker-start="'url(#' + uid + 'arr)'" :marker-end="'url(#' + uid + 'arr)'"/>
          <line :x1="-10 - ext.l" :y1="d.a" :x2="d.x - 15" :y2="d.a" class="ext"/>
          <line :x1="-10 - ext.l" :y1="d.b" :x2="d.x - 15" :y2="d.b" class="ext"/>
          <text :x="d.x - 14" :y="d.ty ?? (d.a + d.b) / 2" :transform="'rotate(-90 ' + (d.x - 14) + ' ' + (d.ty ?? (d.a + d.b) / 2) + ')'" :style="sheet&&!d.total&&!d.addon?{fontSize:Math.min(dimK*32,Math.abs(d.b-d.a)/3.4)+'px'}:null" :class="{ 'dim-edit': editable && (!d.ro || d.addon || d.conn) }" @click.stop="startEdit($event, 'y', d)" @dblclick.stop><title>{{dimName(d,'y')}}</title>{{ d.kind==='bottom'?'↧ ':d.kind==='top'?'↥ ':'' }}{{ (Math.round((d.b-d.a)*10)/10).toString().replace('.',',') }}</text>
        </g>
        <!-- Высота импостов в створках — справа: от верха до оси импоста и до низа -->
        <g v-for="(d, i) in dimsR" :key="'dr' + i">
          <line :x1="d.x" :y1="d.a" :x2="d.x" :y2="d.b" :marker-start="'url(#' + uid + 'arr)'" :marker-end="'url(#' + uid + 'arr)'"/>
          <line :x1="g.width + ext.r + 10" :y1="d.a" :x2="d.x + 15" :y2="d.a" class="ext"/>
          <line :x1="g.width + ext.r + 10" :y1="d.b" :x2="d.x + 15" :y2="d.b" class="ext"/>
          <text :x="d.x + 14 + 28 * dimK" :y="(d.a + d.b) / 2" :transform="'rotate(-90 ' + (d.x + 14 + 28 * dimK) + ' ' + (d.a + d.b) / 2 + ')'" :style="sheet&&!d.total&&!d.addon?{fontSize:Math.min(dimK*32,Math.abs(d.b-d.a)/3.4)+'px'}:null" :class="{ 'dim-edit': editable && (!d.ro || d.addon || d.conn) }" @click.stop="startEdit($event, 'y', d)" @dblclick.stop><title>{{dimName(d,'y')}}</title>{{ d.kind==='bottom'?'↧ ':d.kind==='top'?'↥ ':'' }}{{ Math.round(d.b - d.a) }}</text>
        </g>
      </g>
    </svg>
    <div v-if="editable && !compact && !bare && !g.item" class="tablet-zoom" @pointerdown.stop @dblclick.stop>
      <button type="button" aria-label="Приблизить чертёж" @click.stop="tapZoom(-1)">+</button>
      <button type="button" aria-label="Отдалить чертёж" @click.stop="tapZoom(1)">−</button>
    </div>
    <button v-if="zoomBox" class="zoom-reset" title="Тяните за стекло или фон. Двойной щелчок по фону вернёт весь чертёж" type="button" @click.stop="zoomBox=null">Весь чертёж</button>
    <label v-if="edit" class="dim-box" @pointerdown.stop @click.stop @dblclick.stop :style="{ left: edit.left + 'px', top: edit.top + 'px' }"
           >{{edit.label}} · мм
           <input ref="input" class="dim-input" type="number" step="1" inputmode="numeric" v-model.number="edit.value"  @input="edit.error=''" :aria-invalid="!!edit.error" @keydown.enter.prevent="commit" @keydown.esc.prevent="edit = null" @blur="commit">
        <span v-if="edit.error" role="alert" class="qc-size-error">{{edit.error}} <button type="button" @click.prevent="edit=null">Отмена</button></span></label>
    </div>
  `,
  setup(props, { emit }) {
    /** Ручки-язычки сетки: наружная — снизу, вставная — сбоку посередине; с петелькой. */
    const meshTabs = (c) => {
      const m = c.mesh_geo, L = c.light, a = +m.add || 0, n = Math.max(0, +m.handles || 0), fw = +m.frame_w || 25, out = [];
      const R = { x: L.x - a, y: L.y - a, w: L.w + 2 * a, h: L.h + 2 * a };
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : 0.14 + 0.72 * i / Math.max(1, n - 1);
        if (m.place === 'in') {
          const y = R.y + R.h * t - 24;
          out.push({ r: { x: R.x + fw * 0.4, y, width: 34, height: 48, rx: 8 }, hole: { x: R.x + fw * 0.4 + 18, y: y + 17, width: 10, height: 14, rx: 5 } });
        } else {
          const x = R.x + R.w * t - 26;
          out.push({ r: { x, y: R.y + R.h - fw * 0.4, width: 52, height: 34, rx: 8 }, hole: { x: x + 19, y: R.y + R.h - fw * 0.4 + 16, width: 14, height: 10, rx: 5 } });
        }
      }
      return out;
    };
    /** Крепления сетки на чертеже (вид снаружи): наружная — Z-крепления на раме сверху и снизу; внутренняя (вставная) — фиксаторы в проёме по бокам. */
    const meshMounts = (c) => {
      const m = c.mesh_geo, L = c.light, a = +m.add || 0, n = Math.max(2, +m.mounts || 4), half = Math.ceil(n / 2), out = [];
      const R = { x: L.x - a, y: L.y - a, w: L.w + 2 * a, h: L.h + 2 * a };
      for (let i = 0; i < half; i++) {
        const t = (i + 1) / (half + 1);
        if (m.place === 'in') {
          out.push({ x: R.x, y: R.y + R.h * t - 20, width: 10, height: 40 });
          if (i + half < n) out.push({ x: R.x + R.w - 10, y: R.y + R.h * t - 20, width: 10, height: 40 });
        } else {
          out.push({ x: R.x + R.w * t - 22, y: R.y - 9, width: 44, height: 18 });
          if (i + half < n) out.push({ x: R.x + R.w * t - 22, y: R.y + R.h - 9, width: 44, height: 18 });
        }
      }
      return out;
    };
    const uid = 'wd' + Math.random().toString(36).slice(2, 8);
    const g = computed(() => props.geometry);
    const outside = computed(() => props.view === 'out');
    /**
     * Подписи на стекле крупнее у больших изделий: в мм чертежа текст 40 мм на окне 2,5 м становится мелким.
     * Растёт с размером изделия (от 1,6 м), но не шире стекла.
     */
    const labelK = computed(() => Math.max(1, Math.min(2.2, Math.max(g.value.width || 0, g.value.height || 0) / 1600)));
    /** Размерные линии и цифры — крупнее у больших изделий (отступы рядов растут вместе с цифрами). */
    const dimK = computed(() => props.sheet ? Math.max(1.15,Math.max(g.value.width,g.value.height)/975) : g.value.kind === 'facade' && !props.compact && !props.bare ? Math.max(1.6,Math.min(4.6,Math.max(g.value.width,g.value.height)/4000)) : (props.clean || props.bigDims ? Math.min(2.6, Math.max(1.7, labelK.value * 1.6)) : Math.min(1.6, labelK.value)));
    const subSize = (w) => Math.min(37 * labelK.value, w / 7);
    const tagSize = (w) => Math.min(25 * labelK.value, w / 10.5);
    /** Пилястра: прямоугольник по оси импоста (ширина — лицо профиля) от рамы до рамы. */
    const pilRect = (m) => {
      const p = m.pilaster, w = p.w;
      return m.dir === 'v' ? { x: m.x1 - w / 2, y: p.from, width: w, height: p.to - p.from } : { x: p.from, y: m.y1 - w / 2, width: p.to - p.from, height: w };
    };
    const pilAxis = (m) => (m.dir === 'v' ? { x1: m.x1, y1: m.pilaster.from + 8, x2: m.x1, y2: m.pilaster.to - 8 } : { x1: m.pilaster.from + 8, y1: m.y1, x2: m.pilaster.to - 8, y2: m.y1 });
    const W = () => g.value.width;
    /** Зеркалирование X для вида снаружи (подписи, размеры). */
    const mx = (x) => (outside.value ? W() - x : x);
    const acc = computed(() => g.value.acc || {});
    const color = computed(() => (outside.value ? g.value.color_out : g.value.color_in) || '#ffffff');
    const wood = computed(() => (outside.value ? g.value.texture_out : g.value.texture_in) === 'wood');
    /** Текстура декора по его цвету; цветной профиль — светотень без «выцветания» (мягкий свет). */
    const woodTex = computed(() => (wood.value ? woodTexture(color.value) : null));
    const colored = computed(() => isColored(color.value));

    /** Выступы доборов за раму (вид снаружи — лево/право меняются местами). */
    const extOf = (list) => {
      const e = { l: 0, r: 0, t: 0, b: 0 };
      for (const a of list) {
        e.l = Math.max(e.l, -a.x); e.t = Math.max(e.t, -a.y);
        e.r = Math.max(e.r, a.x + a.w - g.value.width); e.b = Math.max(e.b, a.y + a.h - g.value.height);
      }
      if (outside.value) [e.l, e.r] = [e.r, e.l];
      return e;
    };
    const ext = computed(() => extOf(g.value.addons || []));
    /** То же только для доборов «в габарите» — для размеров (нащельник, донный без добавки в размеры не входят). */
    const extDim = computed(() => extOf((g.value.addons || []).filter((a) => +a.size > 0)));
    const ADDON_SIDE = { top: 'сверху', bottom: 'снизу', left: 'слева', right: 'справа' };
    const addonVert = (a) => a.side === 'left' || a.side === 'right';
    /** Камеры добора вдоль длины — две тонкие линии (у полос от 20 мм; у «не в габарите» — нет). */
    const addonLines = (a) => {
      const v = addonVert(a), t = v ? a.w : a.h;
      if (+a.size <= 0 || t < 20) return [];
      return [0.3, 0.7].map((f) => (v
        ? { x1: a.x + a.w * f, y1: a.y + 4, x2: a.x + a.w * f, y2: a.y + a.h - 4 }
        : { x1: a.x + 4, y1: a.y + a.h * f, x2: a.x + a.w - 4, y2: a.y + a.h * f }));
    };
    const addonTitle = (a) => {
      const n = a.unit != null ? (g.value.frames || []).findIndex((f) => f.path === a.unit) + 1 : 0;
      return `${a.name}${a.sku ? ' (' + a.sku + ')' : ''} — ${ADDON_SIDE[a.side] || ''}${n ? ', блок ' + n : ''}: `
        + (+a.size > 0 ? '+' + a.size + ' мм к габариту' : 'габарит не меняет');
    };
    /** Подписи доборов (не зеркалятся): по центру полосы, вдоль неё; только если читаемо и влезает по длине. */
    const addonTags = computed(() => (props.compact || props.bare || props.clean ? [] : (g.value.addons || []).flatMap((a) => {
      const v = addonVert(a), t = v ? a.w : a.h, len = v ? a.h : a.w;
      const fs = Math.min(t * 0.72, 26 * labelK.value);
      const text = (a.sku || '') + (+a.size > 0 ? ' · +' + a.size : '');
      if (fs < 18 || !text || len < text.length * fs * 0.62 + 40) return [];
      const cx = mx(a.x + a.w / 2), cy = a.y + a.h / 2;
      return [{ x: cx, y: cy, t: text, fs, rot: v ? `rotate(-90 ${cx} ${cy})` : null }];
    })));
    const extra = computed(() => (!props.compact && (g.value.sill || g.value.drip) ? 60 : 0));
    /**
     * Откосы на виде изнутри: глубина в чертеже — около половины настоящей (перспектива), 60…200 мм.
     * Панели — трапеции от наружного контура изделия (с доборами) к краю стены; верхние углы — на ус.
     */
    const slopes = computed(() => {
      const d = +g.value.slope_depth || 0;
      if (props.compact || props.bare || outside.value || !d || g.value.shape) return null;
      const sides = Array.isArray(g.value.slope_sides) ? g.value.slope_sides : ['left', 'right', 'top'];
      if (!sides.length) return null;
      const s = Math.round(Math.min(200, Math.max(60, d * 0.45))), e = ext.value, F = 22;
      const L = sides.includes('left') ? s : 0, R = sides.includes('right') ? s : 0, T = sides.includes('top') ? s : 0;
      const x0 = -e.l, x1 = g.value.width + e.r, y0 = -e.t, y1 = g.value.height + e.b;
      const P = (pts) => pts.map((p) => p.join(',')).join(' ');
      const panels = [], trims = [], miters = [];
      if (L) {
        panels.push({ k: 'l', pts: P([[x0, y0], [x0 - L, y0 - T], [x0 - L, y1], [x0, y1]]) });
        trims.push({ k: 'l', pts: P([[x0 - L, y0 - T], [x0 - L - F, y0 - T - (T ? F : 0)], [x0 - L - F, y1], [x0 - L, y1]]) });
      }
      if (R) {
        panels.push({ k: 'r', pts: P([[x1, y0], [x1 + R, y0 - T], [x1 + R, y1], [x1, y1]]) });
        trims.push({ k: 'r', pts: P([[x1 + R, y0 - T], [x1 + R + F, y0 - T - (T ? F : 0)], [x1 + R + F, y1], [x1 + R, y1]]) });
      }
      if (T) {
        panels.push({ k: 't', pts: P([[x0, y0], [x1, y0], [x1 + R, y0 - T], [x0 - L, y0 - T]]) });
        trims.push({ k: 't', pts: P([[x0 - L, y0 - T], [x1 + R, y0 - T], [x1 + R + (R ? F : 0), y0 - T - F], [x0 - L - (L ? F : 0), y0 - T - F]]) });
        if (L) miters.push([x0, y0, x0 - L - F, y0 - T - F]);
        if (R) miters.push([x1, y0, x1 + R + F, y0 - T - F]);
      }
      // Стартовый профиль — по контуру изделия там, где есть откос
      const start = (L ? `M${x0} ${y1}V${y0}` : '') + (T ? `M${x0} ${y0}H${x1}` : '') + (R ? `M${x1} ${y0}V${y1}` : '');
      return { panels, trims, miters, start, l: L ? L + F : 0, r: R ? R + F : 0, t: T ? T + F : 0 };
    });
    // ----- Отдельное изделие (geometry.item): сетка или стеклопакет -----
    const itemFont = computed(() => Math.max(40, Math.round(Math.max(props.geometry.width, props.geometry.height) * (props.compact ? .075 : .05))));
    const itemLine = computed(() => Math.max(2, Math.max(props.geometry.width, props.geometry.height) / 300));
    const itemSpacer = computed(() => Math.min(14, props.geometry.width / 10, props.geometry.height / 10));
    const itemMesh = computed(() => props.geometry.cells?.[0]?.mesh_geo || (props.geometry.item === 'mosq' ? { frame_w: 25, hex: '#f4f5f7' } : null));
    const itemCross = computed(() => !!props.geometry.cells?.[0]?.mesh_cross);
    const meshStep = computed(() => Math.max(12, Math.round(Math.max(props.geometry.width, props.geometry.height) / 70)));
    const itemBox = computed(() => {
      const W = props.geometry.width, H = props.geometry.height, f = itemFont.value;
      if (props.bare) return `0 0 ${W} ${H}`;
      return `${-f * .6} ${-f * .6} ${W + f * 3} ${H + f * 3}`;
    });
    const baseBox = computed(() => {
      const e = ext.value;
      if (props.crop) {
        const cr = props.crop, x = outside.value ? g.value.width - cr.x - cr.w : cr.x;
        return `${x} ${cr.y} ${cr.w} ${cr.h}`;
      }
      if (props.bare) return `0 0 ${g.value.width} ${g.value.height}`;
      return props.compact
        ? `${-20 - e.l} ${-20 - e.t} ${g.value.width + 40 + e.l + e.r} ${g.value.height + 40 + e.t + e.b}`
        : (() => {
          const sl = slopes.value || { l: 0, r: 0, t: 0 }, k = dimK.value, ed = extDim.value;
          // Ряд «габарит с доборами»: по ширине — ниже (+60·k), по высоте — левее (+60·k)
          const rx = ed.l + ed.r > 0.5 ? 60 * k : 0, ry = ed.t + ed.b > 0.5 ? 60 * k : 0;
          // Цифры мелких доборов сверху и справа вынесены наружу — место под них
          const pt = ed.t > 0.5 ? 60 * k : 0, pr = (ed.r > 0.5 ? 60 * k : 0) + (dimsR.value.length ? 30 + (sides.value?150:70) * k + 75 * k * Math.max(0, mdN.value.r - (dimsRBase.value.length ? 0 : 1)) : 0); // справа — высота импостов в створках
          // Дополнительные размеры: ряды под изделием и слева отодвигают габаритный размер наружу
          const mb = 60 * k * mdN.value.b, ml = 60 * k * mdN.value.l;
          return `${-PAD * k - e.l - sl.l - ry - ml} ${-60 - e.t - sl.t - pt} ${g.value.width + PAD * k + 60 + e.l + e.r + sl.l + sl.r + ry + pr + ml} ${g.value.height + 220 * k + e.t + e.b + extra.value + sl.t + rx + pt + mb}`;
        })();
    });

    const zoomBox = ref(null);
    const viewBox = computed(() => zoomBox.value || baseBox.value);
    const panning=ref(false);
    let pan=null, skipClick=false;
    function resetCamera(){
      if(!props.cutting){endPan();zoomBox.value=null;}
    }
    function setCamera(x,y,w,h){
      const [a,b,W,H]=baseBox.value.split(' ').map(Number);
      zoomBox.value=[Math.max(a,Math.min(a+W-w,x)),Math.max(b,Math.min(b+H-h,y)),w,h].join(' ');
    }
    function startPan(e){
      skipClick=false;
      if(props.cutting){e.stopPropagation();return;}
      if(!zoomBox.value || props.bare || props.compact || !props.editable || !e.isPrimary || pinch)return;
      if(e.button!==1 && (e.button!==0 || (e.target!==svg.value && !e.target.closest('.hit,.part-hit'))))return;
      if(e.button===1){e.preventDefault();e.stopPropagation();}
      pan={id:e.pointerId,x:e.clientX,y:e.clientY,m:svg.value.getScreenCTM().inverse(),box:zoomBox.value.split(' ').map(Number)};
      if(e.pointerType==='mouse')e.target.setPointerCapture(e.pointerId);
    }
    function movePan(e){
      if(!pan || e.pointerId!==pan.id)return;
      const dx=e.clientX-pan.x,dy=e.clientY-pan.y;
      if(!panning.value && Math.hypot(dx,dy)<5)return;
      if(!panning.value)svg.value.setPointerCapture(e.pointerId);
      panning.value=skipClick=true;
      const {m,box:[x,y,w,h]}=pan;
      setCamera(x-m.a*dx-m.c*dy,y-m.b*dx-m.d*dy,w,h);
    }
    function endPan(e){
      if(!pan || (e && pan.id!==e.pointerId))return;
      pan=null;panning.value=false;
    }
    function openProfile(e){
      if(skipClick){e.stopPropagation();return;}
      if(zoomBox.value && e.target===svg.value && !props.cutting){resetCamera();e.stopPropagation();return;}
      if(props.compact || props.bare || g.value.material!=='alu'|| e.target.closest('.mq-node,.dim'))return;
      const p=svgPoint(e), x=outside.value?g.value.width-p.x:p.x, y=p.y;
      const has=r=>r && x>=r.x && y>=r.y && x<=r.x+r.w && y<=r.y+r.h;
      let target=g.value.facade_bars?.find(has);
      if(!target && g.value.kind!=='facade'){
        const cell=g.value.cells?.find(has);
        if(cell?.sash && has(cell.sash) && !(cell.parts||[]).some(q=>has(q.rect))) target=cell.type.startsWith('door_out')?'sash_out':'sash';
        else if(g.value.mullions?.some(m=>Math.abs(m.dir==='v'?x-m.x1:y-m.y1)<m.t/2 && (m.dir==='v'?y>=m.y1&&y<=m.y2:x>=m.x1&&x<=m.x2)))target='mullion';
        else if(x>=0 && y>=0 && x<=g.value.width && y<=g.value.height && Math.min(x,y,g.value.width-x,g.value.height-y)<g.value.frame_h) target='frame';
      }
      if(!target && g.value.kind==='facade'){
        const cell=g.value.cells?.find(has);
        if(cell)target={field:cell.path};
      }
      if(target){e.stopPropagation();emit('inspect',target,true);}
    }
    let pinch=null;
    function touchPair(e){
      const [a,b]=e.touches;
      return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
    }
    function pinchStart(e){
      if(!props.editable || props.bare || props.compact || e.touches.length!==2)return;
      if(e.cancelable)e.preventDefault();
      endPan();drag.value=null;rz.value=null;
      const t=touchPair(e);
      pinch={...t,pt:svgPoint(t),box:viewBox.value.split(' ').map(Number)};
    }
    function pinchMove(e){
      if(!pinch || e.touches.length!==2)return;
      if(e.cancelable)e.preventDefault();
      const t=touchPair(e),[x,y,w,h]=pinch.box, [fx,fy,fw,fh]=baseBox.value.split(' ').map(Number);
      const q=Math.max(fw/(w*8),Math.min(fw/w,pinch.d/t.d));
      if(w*q>=fw-.01){zoomBox.value=null;return;}
      const el=svg.value.getBoundingClientRect(),scale=Math.max(w/el.width,h/el.height),p=pinch.pt;
      const nx=p.x+(x-p.x+(pinch.clientX-t.clientX)*scale)*q,ny=p.y+(y-p.y+(pinch.clientY-t.clientY)*scale)*q;
      zoomBox.value=[Math.max(fx,Math.min(fx+fw-w*q,nx)),Math.max(fy,Math.min(fy+fh-h*q,ny)),w*q,h*q].join(' ');
    }
    function pinchEnd(){pinch=null;}
    function tapZoom(deltaY) {
      if(!svg.value)return;
      const box=svg.value.getBoundingClientRect();
      zoomWheel({deltaY,clientX:box.x+box.width/2,clientY:box.y+box.height/2,preventDefault(){}});
    }
    function zoomWheel(ev) {
      if (!props.editable || props.compact || props.bare || ev.ctrlKey || !ev.deltaY) return;
      if (!zoomBox.value && ev.deltaY>0) return;
      ev.preventDefault();
      const [x,y,w,h]=viewBox.value.split(' ').map(Number);
      const full=Number(baseBox.value.split(' ')[2]);
      const ratio=Math.max(full/(w*8),ev.deltaY<0 ? 1/1.18 : 1.18);
      if(w*ratio>=full-0.01){endPan();zoomBox.value=null;return;}
      const p=svgPoint(ev);
      endPan();setCamera(p.x+(x-p.x)*ratio,p.y+(y-p.y)*ratio,w*ratio,h*ratio);
    }

    const frame = computed(() => bandSides({ x: 0, y: 0, w: g.value.width, h: g.value.height }, g.value.frame_h, !!g.value.threshold));
    // Рамы: у составного изделия — по блоку; у старых снимков — одна на весь габарит
    const frames = computed(() => {
      if (g.value.shape) return []; // фигурное окно рисуется своим контуром
      const list = g.value.frames?.length ? g.value.frames : [{ x: 0, y: 0, w: g.value.width, h: g.value.height, threshold: !!g.value.threshold }];
      return list.map((f) => ({ ...bandSides({ x: f.x, y: f.y, w: f.w, h: f.h }, f.frame_h ?? g.value.frame_h, !!f.threshold), path: f.path, multi: list.length > 1 }));
    });
    /** Ячейки текущего слоя: рама — только глухие; створка — только выбранная. */
    const layerCells = computed(() => (g.value.shape ? [] : props.layer === 'frame' ? g.value.cells.filter((c) => !c.sash)
      : props.layer === 'sash' ? g.value.cells.filter((c) => c.path === props.only) : g.value.cells));
    const thresholds = computed(() => (g.value.thresholds?.length ? g.value.thresholds : g.value.threshold ? [g.value.threshold] : []));
    const jkey = (j) => `j:${j.path}:${j.i}`;
    // ---------- Соединители блоков: геометрия лица по виду и стороне ----------
    /** Видимая ширина лица с текущей стороны (изнутри / снаружи), мм. */
    const connFace = (j) => j.sku==='159' ? 0 : +(outside.value ? (j.face_out ?? j.w) : (j.face_in ?? j.w)) || 0;
    /** Прямоугольник по оси соединителя: ширина face (null — ширина зазора). */
    const connRect = (j, face) => {
      const v = j.dir === 'v', f = face ?? (v ? j.w : j.h);
      return v ? { x: j.x + j.w / 2 - f / 2, y: j.y, width: f, height: j.h } : { x: j.x, y: j.y + j.h / 2 - f / 2, width: j.w, height: f };
    };
    /** Полосы по ширине лица: [от, до (доли), класс]. */
    const connBands = (j, spec) => {
      const r = connRect(j, connFace(j)), v = j.dir === 'v', t = v ? r.width : r.height;
      return spec.map(([a, b, cls]) => ({ cls, r: v ? { x: r.x + t * a, y: r.y, width: t * (b - a), height: r.height } : { x: r.x, y: r.y + t * a, width: r.width, height: t * (b - a) } }));
    };
    const connHalf = (j, k) => connBands(j, [[k * 0.5, k * 0.5 + 0.5, '']])[0].r;
    const connAxis = (j) => (j.dir === 'v'
      ? { x1: j.x + j.w / 2, x2: j.x + j.w / 2, y1: j.y, y2: j.y + j.h }
      : { x1: j.x, x2: j.x + j.w, y1: j.y + j.h / 2, y2: j.y + j.h / 2 });
    /** Отверстия текущего слоя: «3D» рисует раму и каждую створку отдельно. */
    const drillHoles = computed(() => {
      const hs = g.value.holes || [];
      if (props.layer === 'frame') return hs.filter((h) => h.on !== 'sash');
      if (props.layer === 'sash') return hs.filter((h) => h.on === 'sash' && h.path === props.only);
      return hs;
    });
    /** Отверстие на эскизе: настоящий размер, но не тоньше 9 мм (в «3D» — 6) — чтобы было видно на целом окне. */
    const holeSize = (h) => {
      const min = props.bare ? 6 : 9;
      return [Math.max(+h.w || 25, min), Math.max(+h.h || 5, min)];
    };
    const holeRect = (h) => {
      const [w, hh] = holeSize(h);
      return { x: mx(h.x) - w / 2, y: h.y - hh / 2, width: w, height: hh, rx: Math.min(w, hh) / 2 };
    };
    /** Видно ли отверстие с этой стороны: снаружи — на лицевой стороне, изнутри — в фальце и у створки. */
    const holeSeen = (h) => (outside.value ? h.face === 'out' : h.face !== 'out');
    // В «3D» (bare) на лице профиля по-настоящему только наружные пазы (с улицы); остальные спрятаны в профиле —
    // их показываем «насквозь», оранжевым, как в «Живом»
    const holeCls = (h) => ['drill-h', 'drill-h--' + h.kind, { 'is-hidden': props.bare ? !(outside.value && h.face === 'out') : !holeSeen(h) }];
    const HOLE_SIDE = { rebate: 'изнутри, в фальце', out: 'снаружи, на лицевой стороне', groove: 'створка, со стороны фурнитурного паза' };
    const HOLE_KIND = { n1: '№1 5×25', n2: '№2 5×25', n2s: '№2 5×25', n3: '№3 5×50', s650: '6×50', d6: 'Ø6 (5×7)', vm: '5×65' };
    const holeTitle = (h) => `${h.el}: ${HOLE_KIND[h.kind] || ''} — ${h.where}; ${HOLE_SIDE[h.face] || ''}`
      + (h.from != null ? `; ${h.from} мм от ${h.kind === 'vm' ? 'торца' : 'угла'}` : '');
    /** Подпись «от угла»: у низа — под пазом, у верха — над ним, у вертикального импоста — сбоку. */
    const holeTag = (h) => {
      const [w, hh] = holeSize(h), k = labelK.value;
      if (h.side === 'v') return { x: mx(h.x) + w / 2 + 6 * k, y: h.y + 8 * k, 'text-anchor': 'start' };
      if (h.side === 't') return { x: mx(h.x), y: h.y - hh / 2 - 6 * k };
      return { x: mx(h.x), y: h.y + hh / 2 + 22 * k };
    };
    /** Подкладка — полоска по кромке стеклопакета внутрь (у вида снаружи — зеркально). */
    function packerRect(p) {
      const t = 10, L = p.len || 90, o = outside.value;
      if (p.side === 'b') return { x: mx(p.pos) - L / 2, y: p.y - t, width: L, height: t };
      if (p.side === 't') return { x: mx(p.pos) - L / 2, y: p.y, width: L, height: t };
      const X = mx(p.x), inward = (p.side === 'l') !== o;
      return { x: inward ? X : X - t, y: p.pos - L / 2, width: t, height: L };
    }
    const connLabelPos = (j) => (j.dir === 'v' ? { x: j.x + j.w / 2, y: j.y + 56 } : { x: j.x - 30, y: j.y + j.h / 2 });

    /** Видимая часть створки: изнутри — целиком (с нахлёстом на раму), снаружи — без нахлёста, профиль уже. */
    const ov = (c) => (lipView(c) ? 0 : +(g.value.overlap ?? 8));
    /**
     * Видна сторона створки с губкой: обычно изнутри, у двери наружу — с улицы (створка стоит снаружи рамы,
     * изнутри утоплена в проём).
     */
    const lipView = (c) => outside.value === String(c?.type || '').startsWith('door_out');
    /**
     * Рама двери наружу развёрнута: уступ под створку смотрит на улицу, со стороны комнаты — ровное лицо до проёма.
     * Светотень рамы меняется местами, когда все створки изделия — двери наружу.
     */
    const frameTurned = computed(() => {
      const sashes = (g.value.cells || []).filter((c) => c.sash);
      return sashes.length > 0 && sashes.every((c) => String(c.type || '').startsWith('door_out'));
    });
    /**
     * Изнутри створка выглядит шире расчётного размера: накладная губка профиля закрывает раму / импост
     * (по фото ≈ 25 мм от светового проёма; нахлёст для расчёта — 8 мм, размеры створки не меняются).
     * У стороны, где вплотную другая створка (штульп, раздвижные), губки нет.
     */
    const LIP = 16;
    const lipSides = (c) => {
      const s = c.sash, near = LIP + 12;
      // Створка задана по наружной кромке (у системы вычет до фальца) — губка уже в размере, не дорисовывается
      if (+s.fz > 0) return { l: false, r: false, t: false, b: false };
      const others = (g.value.cells || []).filter((o) => o !== c && o.sash).map((o) => o.sash);
      const overlapY = (o) => o.y < s.y + s.h && o.y + o.h > s.y, overlapX = (o) => o.x < s.x + s.w && o.x + o.w > s.x;
      return {
        l: !others.some((o) => overlapY(o) && Math.abs(o.x + o.w - s.x) < near || (overlapY(o) && o.x < s.x && o.x + o.w > s.x)),
        r: !others.some((o) => overlapY(o) && Math.abs(o.x - (s.x + s.w)) < near || (overlapY(o) && o.x < s.x + s.w && o.x + o.w > s.x + s.w)),
        t: !others.some((o) => overlapX(o) && Math.abs(o.y + o.h - s.y) < near),
        b: !others.some((o) => overlapX(o) && Math.abs(o.y - (s.y + s.h)) < near),
      };
    };
    /** Видимый контур створки (изнутри — с губкой, снаружи — расчётный). */
    const visSash = (c) => {
      const s = c.sash;
      if (!lipView(c)) return s;
      const k = lipSides(c);
      const x = s.x - (k.l ? LIP : 0), y = s.y - (k.t ? LIP : 0);
      return { ...s, x, y, w: s.x + s.w + (k.r ? LIP : 0) - x, h: s.y + s.h + (k.b ? LIP : 0) - y };
    };
    const reverseBand = (c) => {
      const {inset:d,left,right,bottom} = c.reverse;
      return bandSides(c.light,[c.reverse.topInset??d,bottom?d:0,left?d:0,right?d:0],!bottom).sides
        .filter(s => (left || s.side!=='l') && (right || s.side!=='r'));
    };
    /** Стороны створки, где вплотную другая створка на штульпе: рамы там нет — профиль виден до своей кромки. */
    const meetSides = (c) => {
      const s = c.sash, js = (g.value.joins || []).filter((j) => j.kind === 'shtulp' && j.dir === 'v');
      const at = (x) => js.some((j) => Math.abs(j.x1 - x) < 30 && j.y1 < s.y + s.h && j.y2 > s.y);
      return js.length ? { l: at(s.x), r: at(s.x + s.w) } : {};
    };
    const sashOuter = (c) => {
      const o = ov(c), s = visSash(c), m = o ? meetSides(c) : {};
      const l = m.l ? 0 : o, r = m.r ? 0 : o;
      return { x: s.x + l, y: s.y + o, width: s.w - l - r, height: s.h - 2 * o };
    };
    /** Ключ выбора штульпа: sh:путь деления (пара створок). */
    const shKey = (c) => 'sh:' + (String(c.path).includes('.') ? String(c.path).slice(0, String(c.path).lastIndexOf('.')) : '');
    /**
     * Полоса штульпа. Широкая сторона (флажок) — со стороны проёма: её закрывает рама, видна от света до света.
     * Со стороны наплыва створки сходятся вплотную — между ними узкая полоска (10 мм на чертеже, не расчётный размер).
     */
    const shtulpRect = (c) => {
      const t = c.shtulp, s = c.sash;
      if ((t.face !== 'narrow') !== outside.value) {
        const axis = t.x + t.w / 2 + (t.side === 'r' ? -8 : 8), v = visSash(c);
        return { x: axis - 5, y: v.y + 3, width: 10, height: v.h - 6 };
      }
      const y0 = Math.max(s.y, c.light?.y ?? s.y), y1 = Math.min(s.y + s.h, c.light ? c.light.y + c.light.h : s.y + s.h);
      return { x: t.x, y: y0, width: t.w, height: Math.max(0, y1 - y0) };
    };
    const shtulpHit = (c) => { const r = shtulpRect(c), d = r.width < 30 ? 18 : 6; return { x: r.x - d, y: r.y, width: r.width + 2 * d, height: r.height }; };
    const beadBand = glazingBand;
    const sashBand = (c) => {
      // Стекло на месте: внутренняя кромка профиля — расчётная, внешняя — видимая (с губкой там, где она есть)
      const r = sashOuter(c), s = c.sash, sh = c.sash_h ?? g.value.sash_h;
      if (!lipView(c)) { const o = ov(c), m = meetSides(c); return bandSides({ x: r.x, y: r.y, w: r.width, h: r.height }, [sh - o, sh - o, sh - (m.l ? 0 : o), sh - (m.r ? 0 : o)]); }
      return bandSides({ x: r.x, y: r.y, w: r.width, h: r.height },
        [s.y + sh - r.y, r.y + r.height - (s.y + s.h - sh), s.x + sh - r.x, r.x + r.width - (s.x + s.w - sh)]);
    };
    /** Щель между створкой и рамой; снаружи — глубже (тень от рамы на створке). */
    const gapRect = (c) => {
      const r = sashOuter(c), d = lipView(c) ? 1 : 5, m = lipView(c) ? {} : meetSides(c);
      const l = m.l ? 0 : d, rr = m.r ? 0 : d;
      return { x: r.x - l, y: r.y - d, width: r.width + l + rr, height: r.height + 2 * d };
    };

    const LOOK_FILL = { clear: 'glass', lowe: 'g-lowe', mf: 'g-mf', bronze: 'g-bronze', graphite: 'g-graphite', blue: 'g-blue', green: 'g-green', mirror: 'g-mirror',
      triplex: 'g-triplex', single: 'g-single', frost: 'g-frost', pattern: 'g-pattern', panel: 'panel' };
    /** Сэндвич-панель — в цвет профиля своей стороны (или белая), стекло — по виду. */
    const panelColor = () => (outside.value ? g.value.panel_out : g.value.panel_in) || null;
    /** Подсказка цапфы: деталь, расстояние от углов (считает сервер — по положению цапф на детали из каталога) и ответная планка. */
    function lockTitle(p) {
      const i = p[2];
      if (!i) return 'Точка прижима (запорная цапфа)';
      return 'Цапфа' + (i.sku ? ' ' + i.sku : '') + ': ' + i.d + ' мм ' + i.at + ' (' + i.d2 + ' мм ' + i.at2 + ') — по фальцу створки'
        + (i.k ? '\nОтветная планка на раме: ' + i.k + ' — ' + i.kn : '');
    }
    /** Подсказка ответной планки на раме (видна за открытой створкой). */
    function keeperTitle(p) {
      const i = p[2];
      return i?.k ? 'Ответная планка ' + i.k + ' — ' + i.kn + '\nпротив цапфы ' + (i.sku || '') + ', ' + i.d + ' мм ' + i.at : 'Ответная планка (зацеп) на раме';
    }
    const ARROW = { 'от верха': '↑', 'от низа': '↓', 'от левого края': '←', 'от правого края': '→' };
    /** Подписи у цапф: «↑344» — мм от верхнего угла по фальцу (артикул ответной планки — только в подсказке); внутрь створки от кромки. */
    function lockLabels(c) {
      const out = [];
      if (c.no_hw || !props.lockDist) return out;
      const sx = c.sash.x + c.sash.w / 2, sy = c.sash.y + c.sash.h / 2;
      // Размер — как у подписей отверстий: крупнее на больших изделиях, чтобы читалось при любом масштабе
      const fs = 32 * labelK.value, gap = 22 * labelK.value;
      for (const p of c.sash.locks || []) {
        const i = p[2];
        if (!i || !(i.d >= 0)) continue;
        const vert = i.at in ARROW && /низа|верха/.test(i.at);
        const left = p[0] < sx, top = p[1] < sy;
        out.push({
          x: vert ? p[0] + (left ? gap : -gap) : p[0],
          y: vert ? p[1] + fs * 0.35 : p[1] + (top ? gap + fs * 0.6 : -gap - fs * 0.4),
          a: vert ? (left ? 'start' : 'end') : 'middle', fs,
          t: (ARROW[i.at] || '') + i.d, title: lockTitle(p),
        });
      }
      return out;
    }
    /** Подписи деталей фурнитуры (артикул) — по одной на деталь, у длинных отрезков, внутрь створки. */
    function partLabels(c) {
      if (!props.showArticles) return [];
      const out = [], seen = new Set();
      const sx = c.sash.x + c.sash.w / 2, sy = c.sash.y + c.sash.h / 2;
      for (const p of c.sash.parts || []) {
        const len = Math.hypot(p[2] - p[0], p[3] - p[1]);
        if (len < 180 || seen.has(p[4])) continue;
        seen.add(p[4]);
        const vert = Math.abs(p[2] - p[0]) < Math.abs(p[3] - p[1]);
        // у вертикальных деталей — ближе к низу (по центру стороны ручки — ручка); место — подальше от цапф и их подписей
        const near = (c.sash.locks || []).filter((l) => (vert ? Math.abs(l[0] - p[0]) : Math.abs(l[1] - p[1])) < 40).map((l) => (vert ? l[1] : l[0]));
        const at = (k) => (vert ? p[1] + (p[3] - p[1]) * k : p[0] + (p[2] - p[0]) * k);
        const room = (k) => Math.min(Infinity, ...near.map((v) => Math.abs(v - at(k))));
        const t = (vert ? [0.22, 0.35, 0.65, 0.5, 0.8] : [0.5, 0.35, 0.65, 0.25, 0.75]).reduce((best, k) => (room(best) >= 160 || room(k) <= room(best) ? best : k));
        const mx = p[0] + (p[2] - p[0]) * t, my = p[1] + (p[3] - p[1]) * t;
        // смещение внутрь створки, чтобы подпись не легла на цапфы
        const x = vert ? mx + (mx < sx ? 42 : -30) : mx, y = vert ? my : my + (my < sy ? 48 : -30);
        out.push({ x, y, t: p[4], rot: vert });
      }
      return out;
    }
    function slatSeams(p){
      const a=p.glass.slats,r=p.rect;
      const paths=[];
      for(let i=1;i<a.count;i++){
        const pos=i*100-a.offset;
        if(pos>0 && pos<(a.h?r.h:r.w))paths.push(a.h?'M'+r.x+' '+(r.y+pos)+'h'+r.w:'M'+(r.x+pos)+' '+r.y+'v'+r.h);
      }
      return paths;
    }
    const glassFill = (gl) => gl?.slats && gl.formula!=='LB24-L' ? gl.tint : (glassLook(gl) === 'panel' && panelColor() ? panelColor() : glassColor(gl) || `url(#${uid}${LOOK_FILL[glassLook(gl)]})`);

    // ---------- Открывание створок (анимация) ----------
    const openNow = ref({}); // path → { mode, k }
    let raf = 0;
    function animateOpen() {
      cancelAnimationFrame(raf);
      const step = () => {
        let busy = false;
        const next = { ...openNow.value };
        const paths = new Set([...Object.keys(next), ...Object.keys(props.open || {})]);
        for (const p of paths) {
          const want = props.open?.[p];
          const cur = next[p] || { mode: want, k: 0 };
          if (want && cur.mode !== want && cur.k > 0) { cur.k = Math.max(0, cur.k - 0.08); busy = true; } // сначала закрыть, потом открыть по-другому
          else {
            if (want) cur.mode = want;
            const target = want ? 1 : 0;
            if (Math.abs(cur.k - target) > 0.001) { cur.k += Math.sign(target - cur.k) * Math.min(0.06, Math.abs(target - cur.k)); busy = true; }
          }
          if (!want && cur.k <= 0) delete next[p]; else next[p] = { ...cur };
        }
        openNow.value = next;
        if (busy) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    watch(() => props.open, animateOpen, { deep: true });
    onBeforeUnmount(() => cancelAnimationFrame(raf));
    const openK = (c) => (c.sash ? openNow.value[c.path]?.k || 0 : 0);
    /** Поворот — вокруг стороны петель (сжатие по ширине + лёгкий перекос как в перспективе), откид — вокруг низа. */
    function sashTf(c) {
      const st = openNow.value[c.path];
      if (!c.sash || !st || st.k <= 0) return null;
      const e = st.k < 0.5 ? 2 * st.k * st.k : 1 - Math.pow(-2 * st.k + 2, 2) / 2;
      const s = c.sash;
      if (c.type.startsWith('slide')) return `translate(${(c.type.endsWith('_l') ? -1 : 1) * e * s.w * 0.6} 0)`;
      if (st.mode === 'tilt' || c.type === 'tilt') {
        const a = e * 0.42, by = c.awning?s.y:s.y+s.h, cx = s.x + s.w / 2;
        return `translate(${cx} ${by}) matrix(1 0 ${(-Math.sin(a) * 0.12).toFixed(4)} ${Math.cos(a).toFixed(4)} 0 0) translate(${-cx} ${-by})`;
      }
      const a = e * 1.15; // ≈ 66°
      const hingeLeft = c.type.endsWith('_l');
      const hx = hingeLeft ? s.x : s.x + s.w, cy = s.y + s.h / 2;
      const skew = Math.sin(a) * 0.16 * (hingeLeft ? -1 : 1) * (c.type.startsWith('door_out') ? -1 : 1);
      return `translate(${hx} ${cy}) matrix(${Math.cos(a).toFixed(4)} ${skew.toFixed(4)} 0 1 0 0) translate(${-hx} ${-cy})`;
    }
    // Все размеры в координатах SVG. Узким полям отводим больше строк.
    function sheetTags(c){
      const limit=dimK.value*34;
      const parts=c.parts?.length?c.parts:[{rect:c.glazing,glass:c.glass}];
      return parts.map(({rect,glass},i)=>{
        const r=rect||c.glazing, g0=glass||{};
        const size=c.void?c.light:g0;
        const lines=[];
        if(!i && c.sash)lines.push((c.type.startsWith('door')?'Д':'С')+c.sash.n+(c.type.startsWith('door')||c.awning?(c.type.startsWith('door_out')||c.awning?' наружу':' внутрь'):'')+(c.mosquito?' · сетка':''));
        if(!i && c.reverse)lines.push((c.reverse.leaf||'K24')+' + '+c.reverse.sku);
        if(c.void)lines.push('Проём');
        if(size?.w && size.h){
          if(r.w<limit*5.9&&r.h>r.w*1.28)lines.push(String(size.w),'× '+size.h);
          else lines.push(size.w+'×'+size.h);
        }
        if(!c.void){
          const tempered=(g0.opts||[]).some(o=>String(o).startsWith('tempered'));
          const title=g0.slats?'Ламбри 24':g0.kind==='panel'?'Панель':g0.thickness?'СП '+g0.thickness:g0.formula;
          if(title)lines.push(title+(tempered?' зак.':''));
        }
        const chars=Math.max(1,...lines.map(t=>String(t).length));
        const fs=Math.min(limit,r.w/(chars*.65+.7),r.h/(1.35*lines.length+1));
        return {lines,fs,x:r.x+r.w/2,y:r.y+r.h/2};
      });
    }
    const partsOf = (c) => c.parts || [{ rect: c.glazing, glass: c.glass || {} }];
    const opening = (c) => (c.sash ? c.awning ? openingLines('tilt',c.glazing).map(([x,y,u,v])=>[x,v,u,y]) : openingLines(c.type, c.glazing) : []);
    /** Импост; over — на сколько мм заходит в раму/створку, чтобы стык был без шва. */
    const mullionRect = (m, over = 0, ends = null) => {
      const t = m.t ?? g.value.mullion_h;
      const [o1, o2] = ends || [over, over];
      return m.dir === 'v'
        ? { x: m.x1 - t / 2, y: m.y1 - o1, width: t, height: m.y2 - m.y1 + o1 + o2 }
        : { x: m.x1 - o1, y: m.y1 - t / 2, width: m.x2 - m.x1 + o1 + o2, height: t };
    };
    /**
     * Заход торцов импоста изделия: изнутри торец, упирающийся в раму, доходит до кромки штапика соседнего стекла —
     * стык импоста с рамой на одной линии со штапиком (без «ступеньки» рамы над торцом). У стыка с другим импостом и снаружи — 1,5 мм.
     */
    const mullionEnds = (m) => {
      // Низ импоста на полу (стойка у двери с порогом под створкой): в раму не заходит — без напуска, вровень с низом рамы
      const floor = m.dir === 'v' && (g.value.frames?.length ? g.value.frames : [{ y: 0, h: g.value.height }]).some((f) => Math.abs(f.y + f.h - m.y2) < 1);
      if (outside.value) return [1.5, floor ? 0 : 1.5];
      const half = (g.value.mullion_h || 0) / 2 + 2;
      const v = m.dir === 'v';
      // Торец на другом импосте: его ось — на расстоянии ½ импоста от конца, и он перекрывает точку стыка
      const onMullion = (px, py) => g.value.mullions.some((o) => o !== m && o.dir !== m.dir && (v
        ? Math.abs(o.y1 - py) <= half && px >= o.x1 - 1 && px <= o.x2 + 1
        : Math.abs(o.x1 - px) <= half && py >= o.y1 - 1 && py <= o.y2 + 1));
      const end = (sgn) => (v ? onMullion(m.x1, sgn < 0 ? m.y1 : m.y2) : onMullion(sgn < 0 ? m.x1 : m.x2, m.y1)) ? 1.5 : BEAD;
      return [end(-1), floor ? 0 : end(1)];
    };
    /**
     * Лицо импоста как у реального профиля: плоская полка, по краям — скосы (светлый со стороны света, тёмный — с теневой),
     * у кромок — тень от штапика/створки. Изнутри полка шире видна, снаружи скосы мягче.
     */
    const mullionFace = (m, over, ends = null) => {
      const r = mullionRect(m, over, ends);
      const v = m.dir === 'v';
      const t = v ? r.width : r.height;
      const ch = Math.max(1.5, t * 0.04), sh = Math.max(2, t * 0.06);
      const band = (from, size, cls) => ({ r: v ? { x: r.x + from, y: r.y, width: size, height: r.height } : { x: r.x, y: r.y + from, width: r.width, height: size }, cls });
      // Вид снаружи зеркальный: свет всё равно сверху-слева, поэтому светлый скос — слева экрана
      const lightFirst = !(v && outside.value);
      if (!outside.value) {
        // Изнутри импост — узкая полка (≈ 55 %), по бокам пазы, в которые заходит штапик соседнего стекла
        const a = t * 0.22, ch2 = Math.max(1.5, t * 0.035);
        return [
          band(0, a, 'mf-rebate'), band(t - a, a, 'mf-rebate'),
          band(a - 1, 2, 'mf-line'), band(t - a - 1, 2, 'mf-line'),
          band(a, ch2, 'mf-light'), band(t - a - ch2, ch2, 'mf-dark'),
          { ...band(a + ch2, t - 2 * (a + ch2), 'mf-face'), fill: `url(#${uid}mface${v ? 'v' : 'h'})` },
        ];
      }
      return [
        band(0, sh, 'mf-shadow'), band(t - sh, sh, 'mf-shadow'),
        band(sh, ch, lightFirst ? 'mf-light' : 'mf-dark'), band(t - sh - ch, ch, lightFirst ? 'mf-dark' : 'mf-light'),
        { ...band(sh + ch, t - 2 * (sh + ch), 'mf-face'), fill: `url(#${uid}mface${v ? 'v' : 'h'})` },
        band(sh + ch - 0.6, 1.2, 'mf-line'), band(t - sh - ch - 0.6, 1.2, 'mf-line'),
      ];
    };
    /** Две длинные кромки импоста (торцы не обводятся — сливаются с рамой). */
    const mullionEdges = (m, over = 1.5, ends = null) => {
      const r = mullionRect(m, over, ends);
      return m.dir === 'v'
        ? [{ x1: r.x, y1: r.y, x2: r.x, y2: r.y + r.height }, { x1: r.x + r.width, y1: r.y, x2: r.x + r.width, y2: r.y + r.height }]
        : [{ x1: r.x, y1: r.y, x2: r.x + r.width, y2: r.y }, { x1: r.x, y1: r.y + r.height, x2: r.x + r.width, y2: r.y + r.height }];
    };
    const hitRect = (m) => {
      const t = Math.max(m.t ?? g.value.mullion_h, 70);
      return m.dir === 'v'
        ? { x: m.x1 - t / 2, y: m.y1, width: t, height: m.y2 - m.y1 }
        : { x: m.x1, y: m.y1 - t / 2, width: m.x2 - m.x1, height: t };
    };
    const mkey = (m) => m.key || `m:${m.path}:${m.i}`;
    /** Импост в створке как перетаскиваемый: границы — соседние импосты или край заполнения, части не меньше 100 мм. */
    const innerM = (c, k) => {
      const ms = c.inner_mullions, m = ms[k], v = m.dir === 'v', gz = c.glazing;
      const axes = ms.map((x) => (v ? x.x1 : x.y1));
      const a = k === 0 ? (v ? gz.x : gz.y) : axes[k - 1];
      const b = k === ms.length - 1 ? (v ? gz.x + gz.w : gz.y + gz.h) : axes[k + 1];
      return { ...m, key: `im:${c.path}:${k}`, inner: { cell: c.path, i: k }, lim: { a, b }, minPart: 100 };
    };

    /** Импосты во всех створках — как перетаскиваемые; вместе с импостами рамы — для выбора протяжкой и общего сдвига. */
    const innerBars = computed(() => (g.value.cells || []).flatMap((c) => (c.inner_mullions || []).map((_, i) => innerM(c, i))));
    const allBars = computed(() => [...(g.value.mullions || []), ...innerBars.value]);
    // ---------- Перетаскивание импоста ----------
    const svg = ref(null);
    const activeEdge=ref(null);
    watch(()=>props.selected,sel=>{if(sel!=='*' && !String(sel).startsWith('u:'))activeEdge.value=null});
    const drag = ref(null);     // { m, x, y, delta, lim, moved }
    const pending = ref(null);  // смещение после отпускания — держим, пока не придёт новый расчёт
    watch(() => props.geometry, () => { pending.value = null; });
    const mSelected = (m) => (drag.value?.sweeping ? drag.value.sweepKeys : [props.selected,...props.multi]).includes(mkey(m));
    const inDrag = (m) => !!drag.value && !drag.value.sweeping && (mkey(drag.value.m) === mkey(m) || (drag.value.group.includes(mkey(m)) && m.dir === drag.value.m.dir));
    const isDragged = (m) => inDrag(m) || (pending.value && (pending.value.key === mkey(m) || (pending.value.group || []).includes(mkey(m))));
    const offsetOf = (m) => {
      const d = inDrag(m) ? drag.value.delta : pending.value && (pending.value.key === mkey(m) || (pending.value.group || []).includes(mkey(m))) ? pending.value.delta : 0;
      return d ? (m.dir === 'v' ? `translate(${d} 0)` : `translate(0 ${d})`) : null;
    };
    /**
     * Линии уровня: импосты одного направления на одной оси (± 1 мм) — с перетаскиваемым (с учётом сдвига)
     * или с выбранными. Линия — от первого до последнего такого импоста.
     */
    const levelLines = computed(() => {
      const ms = [...(g.value.mullions || []).filter((m) => m.path !== undefined), ...innerBars.value];
      const d = drag.value;
      const axisOf = (m) => (m.dir === 'v' ? m.x1 : m.y1) + (d && d.moved && inDrag(m) ? d.delta : 0);
      const src = d && d.moved ? ms.filter(inDrag) : ms.filter((m) => props.selected === mkey(m) || props.multi.includes(mkey(m)));
      const out = [], seen = new Set();
      for (const s of src) {
        const a = axisOf(s), k = s.dir + Math.round(a);
        if (seen.has(k)) continue;
        seen.add(k);
        const same = ms.filter((m) => m.dir === s.dir && Math.abs(axisOf(m) - a) < 1);
        if (same.length < 2) continue;
        const lo = Math.min(...same.map((m) => (m.dir === 'v' ? m.y1 : m.x1))), hi = Math.max(...same.map((m) => (m.dir === 'v' ? m.y2 : m.x2)));
        out.push(s.dir === 'v' ? { x1: a, y1: lo - 30, x2: a, y2: hi + 30 } : { x1: lo - 30, y1: a, x2: hi + 30, y2: a });
      }
      return out;
    });
    const svgPoint = (ev) => {
      const p = svg.value.createSVGPoint();
      p.x = ev.clientX; p.y = ev.clientY;
      return p.matrixTransform(svg.value.getScreenCTM().inverse());
    };
    // ---------- Изменение габарита перетаскиванием края рамы ----------
    const rz = ref(null); // { side, x, y, base: rect, cur: rect, unit }
    /** Выбранный блок составного изделия (u:путь) — его рама. */
    const selUnit = computed(() => {
      const sel = String(props.selected ?? '');
      const frames = g.value.frames || [];
      if (sel.startsWith('u:')) return frames.find((f) => 'u:' + f.path === sel) || null;
      // Выбрана ячейка (или импост) составного изделия — ручки по краям тянут её блок, а не всё изделие
      if (frames.length < 2 || sel === '' || sel === '*' || sel.startsWith('j:')) return null;
      const p = sel.startsWith('m:') ? sel.split(':')[1] : sel;
      const own = frames.filter((f) => f.path !== undefined && (p === f.path || p.startsWith(f.path + '.') || f.path === ''));
      return own.sort((x, y) => y.path.length - x.path.length)[0] || null;
    });
    /** Ручки по краям: у выбранного блока — его рама, иначе — всё изделие. В координатах изделия (вид снаружи — зеркально). */
    const edgeHandles = computed(() => {
      const u = selUnit.value;
      const R = u ? { x: outside.value ? g.value.width - u.x - u.w : u.x, y: u.y, w: u.w, h: u.h } : { x: 0, y: 0, w: g.value.width, h: g.value.height };
      const t = 34, o = 6;
      return [
        { side: 'right', r: { x: R.x + R.w - o, y: R.y, width: t, height: R.h } },
        { side: 'left', r: { x: R.x - t + o, y: R.y, width: t, height: R.h } },
        { side: 'bottom', r: { x: R.x, y: R.y + R.h - o, width: R.w, height: t } },
        { side: 'top', r: { x: R.x, y: R.y - t + o, width: R.w, height: t } },
      ].map((e) => ({ ...e, R }));
    });
    function startResize(ev, side) {
      if (props.lockFrame || props.lockBars || ev.pointerType==='pen' || ev.pointerType==='touch') return;
      if (ev.button > 0) return;
      ev.preventDefault();
      const pt = svgPoint(ev);
      const R = edgeHandles.value.find((e) => e.side === side).R;
      rz.value = { side, x: pt.x, y: pt.y, base: { ...R }, cur: { ...R }, unit: selUnit.value ? selUnit.value.path : null };
      window.addEventListener('pointermove', moveResize);
      window.addEventListener('pointerup', endResize, { once: true });
    }
    function moveResize(ev) {
      const r = rz.value;
      if (!r) return;
      const pt = svgPoint(ev), b = r.base;
      const snap = (v) => Math.min(6000, Math.max(300, Math.round(v / 10) * 10));
      const c = { ...b };
      if (r.side === 'right') c.w = snap(b.w + pt.x - r.x);
      if (r.side === 'left') { c.w = snap(b.w + r.x - pt.x); c.x = b.x + b.w - c.w; }
      if (r.side === 'bottom') c.h = snap(b.h + pt.y - r.y);
      if (r.side === 'top') { c.h = snap(b.h + r.y - pt.y); c.y = b.y + b.h - c.h; }
      r.cur = c;
    }
    function endResize() {
      window.removeEventListener('pointermove', moveResize);
      const r = rz.value;
      rz.value = null;
      if (!r) return;
      const ch = r.cur.w !== r.base.w || r.cur.h !== r.base.h;
      if (!ch) return;
      if (r.unit !== null) {
        // Вид снаружи — сторона зеркальная
        const side = outside.value ? ({ left: 'right', right: 'left' }[r.side] || r.side) : r.side;
        emit('resize-unit', { path: r.unit, side, w: r.cur.w, h: r.cur.h, dw: r.cur.w - r.base.w, dh: r.cur.h - r.base.h });
      } else {
        const axis = r.side === 'left' || r.side === 'right' ? 'x' : 'y';
        emit('resize', { axis, value: axis === 'x' ? r.cur.w : r.cur.h, side: r.side });
      }
    }
    onBeforeUnmount(() => window.removeEventListener('pointermove', moveResize));
    const rzPreview = computed(() => {
      const c = rz.value?.cur;
      return c ? { x: c.x, y: c.y, width: c.w, height: c.h } : {};
    });
    const rzLabelPos = computed(() => {
      const p = rzPreview.value;
      return { x: (p.x || 0) + (p.width || 0) / 2, y: (p.y || 0) + (p.height || 0) / 2 };
    });

    /** Правая кнопка: точка в координатах изделия (вид снаружи — обратно зеркалим). */
    function hitEdge(ev){
      if(skipClick){ev.stopPropagation();ev.preventDefault();return;}
      if(!props.editable||props.compact||props.bare)return;
      if(props.cutting){ev.stopPropagation();ev.preventDefault()}
      const p=svgPoint(ev);
      emit('edge-hit',{x:outside.value?g.value.width-p.x:p.x,y:p.y});
    }
    function onContext(ev) {
      if (!props.editable || props.compact || props.bare) return;
      ev.preventDefault();
      const pt = svgPoint(ev);
      const x = outside.value ? g.value.width - pt.x : pt.x;
      if (x < 0 || x > g.value.width || pt.y < 0 || pt.y > g.value.height) return;
      emit('context', { x: Math.round(x), y: Math.round(pt.y), clientX: ev.clientX, clientY: ev.clientY });
    }
    // ----- Перетаскивание углов фигурного изделия -----
    const shapeDrag = ref(null);
    function startShapeDrag(ev, h, i) {
      if (!props.editable || ev.button > 0) return;
      ev.preventDefault();
      const pt = svgPoint(ev);
      shapeDrag.value = { h, i, sx: pt.x, sy: pt.y, x: h.x, y: h.y };
      window.addEventListener('pointermove', onShapeMove);
      window.addEventListener('pointerup', onShapeUp, { once: true });
    }
    function onShapeMove(ev) {
      const d = shapeDrag.value;
      if (!d) return;
      const pt = svgPoint(ev), W = g.value.width, H = g.value.height;
      const r10 = (v) => Math.round(v / 10) * 10;
      let x = d.h.x + pt.x - d.sx, y = d.h.y + pt.y - d.sy;
      if (d.h.key === 'tl') { x = Math.min(W * 0.45, Math.max(0, x)); y = Math.min(H - 150, Math.max(0, y)); }
      else if (d.h.key === 'tr') { x = Math.min(W, Math.max(W * 0.55, x)); y = Math.min(H - 150, Math.max(0, y)); }
      else if (d.h.key === 'apex') { x = Math.min(W, Math.max(0, x)); y = Math.min(H - 300, Math.max(-H, y)); }
      else if (d.h.key === 'spring') { x = d.h.x; y = Math.min(Math.min(W / 2, H - 150), Math.max(50, y)); }
      d.x = r10(x); d.y = r10(y);
    }
    function onShapeUp() {
      window.removeEventListener('pointermove', onShapeMove);
      const d = shapeDrag.value;
      shapeDrag.value = null;
      if (d && (d.x !== d.h.x || d.y !== d.h.y)) emit('shape-drag', { key: d.h.key, x: d.x, y: d.y, dx: d.x - d.h.x, dy: d.y - d.h.y });
    }
    onBeforeUnmount(() => window.removeEventListener('pointermove', onShapeMove));
    /** Пунктир новой формы во время перетаскивания (прямые стороны). */
    const shapePreview = computed(() => {
      const d = shapeDrag.value, sides = g.value.shape?.frame_sides;
      if (!d || !sides || sides.some((s) => s.arc)) return '';
      const pts = sides.map((s) => [...s.a]);
      const k = pts.findIndex((p) => Math.abs(p[0] - d.h.x) < 0.6 && Math.abs(p[1] - d.h.y) < 0.6);
      if (k >= 0) pts[k] = [d.x, d.y];
      return [...pts, pts[0]].map((p) => p.join(',')).join(' ');
    });
    const shapeDragLabel = computed(() => {
      const d = shapeDrag.value;
      if (!d) return '';
      const H = g.value.height;
      if (d.h.key === 'spring') return `подъём ${Math.round(d.y)} мм`;
      if (d.h.key === 'apex') return `вершина ${Math.round(d.x)} мм · высота ${Math.round(H - d.y)} мм`;
      return `${Math.round(d.x)} мм от края · высота ${Math.round(H - d.y)} мм`;
    });

    function startDrag(ev, m) {
      if (!props.editable || ev.button > 0) return;
      ev.preventDefault();
      const pt = svgPoint(ev);
      const axis = m.dir === 'v' ? m.x1 : m.y1;
      const lim = m.lim || props.limits?.(m) || { a: axis - 1e6, b: axis + 1e6 };
      const key = mkey(m), add = ev.shiftKey || ev.ctrlKey || ev.metaKey;
      // Выбранные вместе импосты того же направления двигаются вместе
      const group = props.multi.includes(key) ? allBars.value.filter(x=>x.dir===m.dir && props.multi.includes(mkey(x))).map(mkey) : [key];
      if (drag.value || ev.isPrimary===false) return;
      const canSweep=props.sweepSelect && ev.pointerType==='mouse' && (key.startsWith('im:') || (!m.inner && m.path!==undefined)) && !props.cutting;
      const alreadySelected=props.selected===key || props.multi.includes(key);
      const p={x:outside.value?W()-pt.x:pt.x,y:pt.y};
      drag.value = { m, pointer:ev.pointerId, locked:props.lockBars || ev.pointerType==='pen' || ev.pointerType==='touch',
        sx:ev.clientX,sy:ev.clientY,x:pt.x,y:pt.y,delta:0,lim,axis,moved:false,add,group,canSweep,alreadySelected,sweeping:false,last:p,
        sweepKeys:[...new Set([...(add||group.length>1?[...props.multi,props.selected].filter(k=>/^i?m:/.test(String(k))):[]),key])] };
      if(ev.pointerType==='mouse'){try{ev.currentTarget?.setPointerCapture?.(ev.pointerId)}catch{}}
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      window.addEventListener('blur',clearDrag);
    }
    function onMove(ev) {
      const d = drag.value;
      if (!d || d.pointer!==ev.pointerId) return;
      const dx=Math.abs(ev.clientX-d.sx),dy=Math.abs(ev.clientY-d.sy),along=d.m.dir==='v'?dy:dx,across=d.m.dir==='v'?dx:dy;
      if(!d.moved&&!d.sweeping&&Math.max(along,across)<7)return;
      const pt=svgPoint(ev),now={x:outside.value?W()-pt.x:pt.x,y:pt.y};
      if(d.canSweep&&!d.moved&&(d.sweeping||d.add||d.locked||!d.alreadySelected)){
        d.sweeping=true;skipClick=true;
        d.sweepKeys=sweepMullions(allBars.value,d.m.dir,d.last,now,hitRect,d.sweepKeys);
        d.last=now;return;
      }
      if(d.locked)return;
      const raw = d.m.dir === 'v' ? (pt.x - d.x) * (outside.value ? -1 : 1) : pt.y - d.y;
      d.moved = true;
      const mp = d.m.minPart ?? 150, min = d.lim.a + mp, max = d.lim.b - mp;
      if(min>max || Math.abs(raw)<2.5){d.delta=0;return;}
      // Шаг 5 мм по размеру первой части
      const pos = Math.min(max, Math.max(min, d.lim.a + Math.round((d.axis + raw - d.lim.a) / 5) * 5));
      d.delta = pos - d.axis;
    }
    function clearDrag(){
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup',onUp);
      window.removeEventListener('pointercancel',onUp);
      window.removeEventListener('blur',clearDrag);
      drag.value=null;
    }
    function onUp(ev) {
      const d=drag.value;
      if(!d || d.pointer!==ev.pointerId)return;
      clearDrag();
      if(ev.type==='pointercancel')return;
      if(d.sweeping){emit('select-mullions',d.sweepKeys);return;}
      if(d.locked && Math.hypot(ev.clientX-d.sx,ev.clientY-d.sy)>14)return;
      if(d.moved && !d.delta)return;
      if (d.moved && d.delta) {
        pending.value = d.group.length>1 ? null : { key: mkey(d.m), delta:d.delta, group:[] };
        if (d.m.inner) emit('move-inner', { path: d.m.inner.cell, i: d.m.inner.i, delta: Math.round(d.delta) });
        else emit('move-mullion', { path: d.m.path, i: d.m.i, delta: Math.round(d.delta) });
      } else {
        const bar=d.m.fac && g.value.facade_bars?.find(r=>r.dir===d.m.dir && Math.abs(r.axis-d.axis)<0.5 &&
          (r.dir==='v'? d.y>=r.y && d.y<=r.y+r.h : d.x>=r.x && d.x<=r.x+r.w));
        emit('inspect',bar || (d.m.fac && d.m.dir==='v' ? 'frame' : 'mullion'));
        emit('select', mkey(d.m), { add: d.add });
      }
    }
    onBeforeUnmount(clearDrag);
    /** Подписи частей во время перетаскивания. */
    const dragInfo = computed(() => {
      const d = drag.value;
      if (!d || !d.moved) return null;
      const pos = d.axis + d.delta;
      const m = d.m;
      return { dir: m.dir, a: d.lim.a, b: d.lim.b, pos, s1: Math.round(pos - d.lim.a), s2: Math.round(d.lim.b - pos),
        y: m.dir === 'v' ? Math.min(m.y2, m.y1 + (m.y2 - m.y1) * 0.25) : 0, x: m.dir === 'h' ? mx(Math.min(m.x2, m.x1 + (m.x2 - m.x1) * 0.25)) : 0 };
    });
    const dripPoints = computed(() => {
      const y = g.value.height + ext.value.b;
      return `-40,${y} ${g.value.width + 40},${y} ${g.value.width + 60},${y + 46} -60,${y + 46}`;
    });

    /** Накладная дверная петля ПВХ (doorHinge.js): в цвет накладок; в 3D она объёмная — на лице не рисуется. */
    const doorHinge = (c, h) => isDoorHinge(g.value, c, h);
    const windowHingeHtml = (c, h) => props.hinges3d ? '' : windowHingeSvg(
      windowHingeShape(visSash(c), h), coverFill(c), props.compact ? '' : uid + 'hcylv'
    );
    const doorHingeHtml = (c, h) => (props.hinges3d ? '' : doorHingeSvg(doorHingeShape(visSash(c), h), coverFill(c), props.compact ? '' : uid + 'hcylv'));
    /** Накладка петли — на стыке створки и рамы. */
    function hingeRect(c, h) {
      const s = visSash(c);
      // Дверные петли по позициям: двухсекционная — короче, трёхсекционная — длиннее, накладная («бабочка») — широкая карта
      if (h.k && h.o !== 'h') {
        const left = h.x < s.x + s.w / 2, ex = left ? s.x : s.x + s.w;
        if (h.k === 's') return { x: ex - 34, y: h.y - 50, width: 68, height: 100 };
        // В паз (рама и створка заподлицо, ABH53): тонкая колонка по стыку, длиннее двухсекционной
        if (h.k === 'g') return { x: ex - 9, y: h.y - 82, width: 18, height: 164 };
        const hh = h.k === 3 ? 150 : 100;
        return { x: ex - 13, y: h.y - hh / 2, width: 26, height: hh };
      }
      if (h.o === 'h') return { x: h.x - 40, y: s.y + s.h - 6, width: 80, height: 22 };
      const left = h.x < s.x + s.w / 2;
      return { x: (left ? s.x : s.x + s.w) - 11, y: h.y - 45, width: 22, height: 90 };
    }

    /** Стык рамной и створочной частей петли — поперёк накладки. */
    /** Стыки секций дверной петли (2 секции — один стык, 3 — два); у накладной — ось по середине карты. */
    function hingeJoints(c, h) {
      const r = hingeRect(c, h);
      if (h.k === 's') return [{ x1: r.x + r.width / 2, y1: r.y + 3, x2: r.x + r.width / 2, y2: r.y + r.height - 3 }];
      // В паз: две секции колонки — стык посередине
      if (h.k === 'g') return [{ x1: r.x + 1, y1: r.y + r.height / 2, x2: r.x + r.width - 1, y2: r.y + r.height / 2 }];
      const n = h.k === 3 ? 3 : 2;
      return Array.from({ length: n - 1 }, (_, i) => ({ x1: r.x + 2, y1: r.y + r.height * (i + 1) / n, x2: r.x + r.width - 2, y2: r.y + r.height * (i + 1) / n }));
    }
    function hingeSplit(c, h) {
      const r = hingeRect(c, h);
      return h.o === 'h'
        ? { x1: r.x + r.width * 0.42, y1: r.y + 2, x2: r.x + r.width * 0.42, y2: r.y + r.height - 2 }
        : { x1: r.x + 2, y1: r.y + r.height * 0.42, x2: r.x + r.width - 2, y2: r.y + r.height * 0.42 };
    }
    /** Ручка: старые снимки без данных фурнитуры — по типу створки. */
    /**
     * Ручка — по центру видимого профиля створки: между кромкой створки и штапиком стекла
     * (половина высоты профиля даёт ручку ближе к штапику: штапик перекрывает часть профиля).
     */
    /** Сколько доборов снизу у блока (подоконник — под ними). */
    const unitBottomAddon = (u) => (g.value.addons || []).filter((a) => a.unit === u.unit && a.side === 'bottom').reduce((s, a) => s + (a.h || 0), 0);
    /** Отлив под блоком (вид снаружи — зеркально). */
    function unitDrip(u) {
      const W = g.value.width, x0 = outside.value ? W - (u.x + u.w) : u.x, y = u.y + u.h + unitBottomAddon(u), d = Math.min(60, (u.drip_depth || 100) / 4);
      return [[x0 - 40, y], [x0 + u.w + 40, y], [x0 + u.w + 50, y + d], [x0 - 50, y + d]].map((p) => p.join(',')).join(' ');
    }
    function handleOf(c) {
      return centerHandle(handleBase(c), visSash(c), (c.parts || []).map((p) => p.rect).filter(Boolean), BEAD);
    }
    function handleBase(c) {
      if (c.sash.handle) return c.sash.handle;
      const s = c.sash, sh = c.sash_h ?? g.value.sash_h;
      if (c.type === 'tilt') return { x: s.x + s.w / 2, y: s.y + sh / 2, o: 'h' };
      const left = c.type.endsWith('_l');
      return { x: left ? s.x + s.w - sh / 2 : s.x + sh / 2, y: s.y + s.h / 2, o: 'v', door: c.type.startsWith('door') };
    }

    /**
     * Доводчик: корпус 250 × 55 мм на верхнем брусе створки, в 60 мм от петель, и тяга в два колена к раме над створкой.
     * Сторона петель — по петлям створки (иначе по типу открывания: _l — петли справа).
     */
    function closerSvg(c) {
      const s = c.sash, top = s.y + 18;
      const hx = s.hinges?.length ? s.hinges[0].x : (String(c.type).endsWith('_l') ? s.x + s.w : s.x);
      const dir = hx < s.x + s.w / 2 ? 1 : -1;
      const L = Math.min(250, s.w * 0.4), x0 = dir > 0 ? s.x + 60 : s.x + s.w - 60 - L;
      const end = dir > 0 ? x0 + L : x0;              // ось вала — у дальнего от петель конца корпуса
      const ax = end + dir * Math.min(180, s.w * 0.25), ay = s.y - 35;
      const st = 'stroke="#3b434c" stroke-width="1" vector-effect="non-scaling-stroke"';
      const col = '#c7ccd2';
      return `<rect x="${x0}" y="${top}" width="${L}" height="55" rx="10" fill="${col}" ${st}/>`
        + `<rect x="${x0 + 8}" y="${top + 8}" width="${L - 16}" height="12" rx="6" fill="#fff" fill-opacity=".45"/>`
        + `<polyline points="${end},${top + 27} ${(end + ax) / 2 + dir * 30},${top - 10} ${ax},${ay}" fill="none" stroke="#3b434c" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`
        + `<polyline points="${end},${top + 27} ${(end + ax) / 2 + dir * 30},${top - 10} ${ax},${ay}" fill="none" stroke="${col}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>`
        + `<circle cx="${end}" cy="${top + 27}" r="13" fill="#3b434c"/><rect x="${ax - 45}" y="${ay - 14}" width="90" height="28" rx="6" fill="${col}" ${st}/>`
        + '<title>Доводчик</title>';
    }

    /** Накладки петель створки: как в её комплекте фурнитуры (код накладок — как на схеме сборки), иначе — накладки изделия. */
    function coverFill(c) {
      if (g.value.material==='alu' && acc.value.hinge_cover) return acc.value.hinge_cover;
      return coverHex(c, acc.value) || '#f4f5f7';
    }

    /** Ручка: розетка + рычаг (вниз — закрыто), металлический блеск. Дверь — нажимной гарнитур с цилиндром. */
    function handleSvg(c) {
      const h = handleOf(c);
      // Цвет попадает в разметку SVG — пропускаем только #RRGGBB
      // С улицы у двери — «Ручки снаружи» (второй гарнитур своего цвета), если выбраны
      const own = (outside.value && String(c.type || '').startsWith('door') && acc.value.handle_out) || c.handle_hex || acc.value.handle || '';
      const col = /^#[0-9a-f]{6}$/i.test(own) ? own : '#f4f5f7';
      const metal = `url(#${uid}metal)`, metalv = `url(#${uid}metalv)`;
      const stroke = 'stroke="#5b6673" stroke-width="1" vector-effect="non-scaling-stroke"';
      if (h.door && h.pull) {
        // Ручка-скоба: штанга по высоте (прямая или дугой) на двух стойках, цилиндр замка ниже
        const L = Math.min(h.pull, c.sash.h - 240), top = Math.max(c.sash.y + 120, Math.min(h.y - L / 2, c.sash.y + c.sash.h - 120 - L));
        const dir = h.x < c.sash.x + c.sash.w / 2 ? 1 : -1, bx = h.x + dir * 34;
        const post = (y) => `<rect x="${Math.min(h.x, bx) - 2}" y="${y - 9}" width="${Math.abs(bx - h.x) + 4}" height="18" rx="6" fill="${col}" ${stroke}/>`;
        // Цилиндр замка — только у рабочей створки (у пассивной распашной двери скоба без замка)
        const cyl = h.passive ? '' : `<circle cx="${h.x}" cy="${top + L + 70}" r="11" fill="#c9a646" ${stroke}/><rect x="${h.x - 2.5}" y="${top + L + 62}" width="5" height="16" fill="#5b4a1c"/>`;
        if (h.arc) {
          const d = `M${h.x} ${top} C${h.x + dir * 95} ${top + L * 0.12} ${h.x + dir * 95} ${top + L * 0.88} ${h.x} ${top + L}`;
          return `<path d="${d}" fill="none" stroke="#5b6673" stroke-width="30" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="27" stroke-linecap="round"/>`
            + `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="7" stroke-linecap="round" transform="translate(${-dir * 4} 0)"/>` + cyl;
        }
        return post(top + Math.min(90, L * 0.15)) + post(top + L - Math.min(90, L * 0.15))
          + `<rect x="${bx - 14}" y="${top}" width="28" height="${L}" rx="14" fill="${col}" ${stroke}/><rect x="${bx - 14}" y="${top}" width="28" height="${L}" rx="14" fill="${metal}"/>` + cyl;
      }
      if (h.door) {
        // Длинная планка с цилиндром и горизонтальный нажимной рычаг к центру створки
        const dir = h.x < c.sash.x + c.sash.w / 2 ? 1 : -1;
        const px = h.x - 20, py = h.y - 110;
        return `<rect x="${px}" y="${py}" width="40" height="290" rx="20" fill="${col}" ${stroke}/>`
          + `<rect x="${px}" y="${py}" width="40" height="290" rx="20" fill="${metal}"/>`
          + (h.passive ? '' : `<circle cx="${h.x}" cy="${h.y + 120}" r="11" fill="#c9a646" ${stroke}/><rect x="${h.x - 2.5}" y="${h.y + 112}" width="5" height="16" fill="#5b4a1c"/>`)
          + `<rect x="${dir > 0 ? h.x : h.x - 170}" y="${h.y - 13}" width="170" height="26" rx="13" fill="${col}" ${stroke}/>`
          + `<rect x="${dir > 0 ? h.x : h.x - 170}" y="${h.y - 13}" width="170" height="26" rx="13" fill="${metalv}"/>`
          + `<circle cx="${h.x}" cy="${h.y}" r="18" fill="${col}" ${stroke}/><circle cx="${h.x}" cy="${h.y}" r="18" fill="${metal}"/>`;
      }
      // Окно и фрамуга — одна ручка (тот же рисунок, что в 3D); у фрамуги рычаг лежит вбок
      return handleSvg2d(h.x, h.y, h.o === 'h' ? -90 : 0, col, uid, c.hw_codes || []);
    }

    // Цепочки размеров: по осям импостов + общий габарит (в виде снаружи — зеркально).
    const chain = (axes, total) => {
      const pts = [0, ...[...new Set(axes.map((v) => g.value.frames?.length>1 ? Math.round(v*10)/10 : Math.round(v)))].sort((a, b) => a - b), total];
      return pts.slice(1).map((b, i) => ({ a: pts[i], b }));
    };
    /** Границы блоков составного изделия — тоже в цепочку размеров. */
    const edges = (p, d) => (g.value.frames?.length > 1 ? g.value.frames.flatMap((fr) => [fr[p], fr[p] + fr[d]]) : [])
      .filter((v) => v > 1 && v < (p === 'x' ? g.value.width : g.value.height) - 1);
    /** Мелкий отрезок добора — цифра снаружи, чтобы не налезала на соседнюю. */
    const outTx = (d, k) => (d.b - d.a < 90 * k ? (d.a < 0 ? d.a - 30 * k : d.b + 30 * k) : undefined);
    const sides=computed(()=>sideFrames(g.value,props.tree,outside.value));
    function annotateX(d){
      if(d.total || d.addon || d.more || !sides.value)return d;
      const a=outside.value?W()-d.b:d.a, b=outside.value?W()-d.a:d.b;
      const f=g.value.frames.find(f=>a>=f.x-.5 && b<=f.x+f.w+.5);
      if(!f)return {...d,ro:true,conn:true,title:'Соединитель между рамами · выбирается по артикулу (щелчок — выбрать)'};
      const left=mx(f.x+f.w/2)<W()/2;
      const name=(g.value.frames.length===2?(left?'Левый':'Правый')+' блок':'Блок '+(+f.path+1));
      const cell=g.value.cells.find(c=>c.light && c.light.x+c.light.w/2>a && c.light.x+c.light.w/2<b);
      const whole=Math.abs(f.w-(d.b-d.a))<.05;
      const label=whole?'ширина рамы':cell?.sash?'секция со створкой до оси импоста':'секция до оси импоста';
      return {...d,mark:{x:d.a,y:f.y,width:d.b-d.a,height:f.h},title:name+' · '+label};
    }
    /** Дополнительные размеры (проп more-dims): ряды под изделием и слева, столбцы справа — между цепочкой и габаритом. */
    const md = computed(() => {if(!props.moreDims||props.compact||props.bare)return null;const m=moreDims(g.value);return props.hideEdgeAxes?{...m,edgeX:[],edgeY:[]}:m;});
    const mdN = computed(() => { const m = md.value; return m ? { b: m.edgeX.length + m.partX.length + m.sashW.length, l: m.edgeY.length, r: m.partY.length + m.sashH.length } : { b: 0, l: 0, r: 0 }; });
    const dimsX = computed(() => {
      const H = g.value.height, w = W(), e = extDim.value, k = dimK.value;
      const yb = ext.value.b + extra.value;
      // и стыки створок без импоста (штульп, раздвижные) — иначе у двустворчатой двери не видно ширины каждой створки
      const axes = [...g.value.mullions.filter((m) => m.dir === 'v').map((m) => m.x1), ...(g.value.joins || []).filter((j) => j.dir === 'v').map((j) => j.x1),
        ...edges('x', 'w')].map((v) => mx(v));
      const mb = 60 * mdN.value.b;
      const out = [{ a: 0, b: w, y: H + (120 + mb) * k + yb, total: true }];
      const add = e.l > 0.5 || e.r > 0.5;
      if (axes.length || add) {
        const row = axes.length ? chain(axes, w) : [{ a: 0, b: w, total: true }];
        if (e.l > 0.5) row.unshift({ a: -Math.round(e.l), b: 0, ro: true, addon: true });
        if (e.r > 0.5) row.push({ a: w, b: w + Math.round(e.r), ro: true, addon: true });
        out.push(...row.map((d) => ({ ...d, tx: d.addon ? outTx(d, k) : undefined, y: H + 60 * k + yb })));
      }
      // Габарит с доборами — отдельным рядом снизу (только просмотр)
      if (add) out.push({ a: -Math.round(e.l), b: w + Math.round(e.r), y: H + (180 + mb) * k + yb, total: true, outer: true });
      if (md.value) {
        const flip = (d) => (outside.value ? { ...d, a: w - d.b, b: w - d.a } : d);
        [...md.value.edgeX, ...md.value.partX, ...md.value.sashW].forEach((row, i) => out.push(...row.map((d) => ({ ...flip(d), y: H + (120 + 60 * i) * k + yb, more: true }))));
      }
      return out.map(annotateX);
    });
    const dimsY = computed(() => {
      const H = g.value.height, e = extDim.value, k = dimK.value;
      const axes = [...g.value.mullions.filter((m) => m.dir === 'h').map((m) => m.y1), ...edges('y', 'h')];
      const x0 = -ext.value.l - (slopes.value?.l || 0);
      const ml = 60 * mdN.value.l;
      const out = [{ a: 0, b: H, x: -(120 + ml) * k + x0, total: true }];
      const add = e.t > 0.5 || e.b > 0.5;
      if (sides.value || axes.length || add) {
        const row = sides.value ? sides.value.left : axes.length ? chain(axes, H) : [{ a: 0, b: H, total: true }];
        if (e.t > 0.5) row.unshift({ a: -Math.round(e.t), b: 0, ro: true, addon: true });
        if (e.b > 0.5) row.push({ a: H, b: H + Math.round(e.b), ro: true, addon: true });
        out.push(...row.map((d) => ({ ...d, ty: d.addon ? outTx(d, k) : undefined, x: -60 * k + x0 })));
      }
      if (add) out.push({ a: -Math.round(e.t), b: H + Math.round(e.b), x: -(180 + ml) * k + x0, total: true, outer: true });
      if (md.value) md.value.edgeY.forEach((row, i) => out.push(...row.map((d) => ({ ...d, x: -(120 + 60 * i) * k + x0, more: true }))));
      return out;
    });
    /**
     * Высота импостов в створках (горизонтальных, делят заполнение) — цепочкой справа от изделия: от верха до оси импоста
     * и дальше до низа; в цепочке и импосты рамы в той же колонке. Отрезок у оси импоста створки правится двойным щелчком.
     */
    const dimsRBase = computed(() => {
      const H = g.value.height, k = dimK.value, pts = new Map([[0, null], [H, null]]);
      const cols = [];
      for (const c of g.value.cells || []) {
        (c.inner_mullions || []).forEach((m, i) => {
          if (m.dir !== 'h') return;
          // Импосты разных створок на одной высоте — один размер на чертеже, правятся вместе
          const y = Math.round(m.y1), was = pts.get(y);
          if (was) (was.same ||= []).push({ path: c.path, i }); else pts.set(y, { path: c.path, i });
          cols.push([c.light?.x ?? c.x, (c.light?.x ?? c.x) + (c.light?.w ?? c.w)]);
        });
      }
      const right=sides.value?.right.map(d=>({...d,x:W()+ext.value.r+(slopes.value?.r||0)+60*k}))||[];
      if (!cols.length) return right;
      if(sides.value && cols.length===1){
        const path=[...pts.values()].find(Boolean)?.path;
        const f=g.value.frames.find(f=>path===f.path || path?.startsWith(f.path+'.'));
        if(f){pts.delete(0);pts.delete(H);pts.set(f.y,null);pts.set(f.y+f.h,null);}
      }
      for (const m of g.value.mullions || []) {
        const y = Math.round(m.y1);
        if (m.dir === 'h' && !pts.has(y) && cols.some(([a, b]) => Math.min(b, m.x2) - Math.max(a, m.x1) > 1)) pts.set(y, null);
      }
      const ys = [...pts.keys()].sort((a, b) => a - b);
      const x = W() + ext.value.r + (slopes.value?.r || 0) + (right.length?135:60) * k;
      return right.concat(ys.slice(1).map((b, n) => {
        const a = ys[n], ib = pts.get(b), ia = pts.get(a);
        const inner = ib ? { ...ib, end: 'b' } : ia ? { ...ia, end: 'a' } : null;
        return { a, b, x, inner };
      }));
    });
    /** Справа после цепочки импостов в створках — части створки до оси импоста и высота створок (проп more-dims). */
    const dimsR = computed(() => {
      const base = dimsRBase.value, m = md.value;
      if (!m || !mdN.value.r) return base;
      const k = dimK.value;
      const x0 = base.length ? Math.max(...base.map((d) => d.x)) : W() + ext.value.r + (slopes.value?.r || 0) - 15 * k;
      return base.concat([...m.partY, ...m.sashH].flatMap((col, i) => col.map((d) => ({ ...d, x: x0 + 75 * k * (i + 1), more: true }))));
    });

    // Редактирование размера: поле ввода в точке щелчка. В виде снаружи отрезок пересчитывается обратно.
    const wrap = ref(null);
    const input = ref(null);
    const edit = ref(null);
    function dimName(d,axis){
      if(d.title)return d.title;
      if(d.addon)return 'Добор';
      if(d.inner && axis==='y')return d.b===g.value.height?'От низа рамы до оси импоста':d.a===0?'От верха рамы до оси импоста':'Между отметками на чертеже';
      if(d.inner)return 'Створка · '+(d.inner.end==='b'?'до оси импоста':'от оси импоста');
      return (d.total?'Общая ':'')+(axis==='x'?'ширина':'высота')+(d.total?' изделия':' секции');
    }
    function markOf(d,axis){
      if(d.mark)return d.mark;
      const f=d.frame || (d.inner && g.value.cells.find(c=>c.path===d.inner.path)?.sash);
      return axis==='x'?{x:d.a,y:0,width:d.b-d.a,height:g.value.height}:
        {x:f?Math.min(mx(f.x),mx(f.x+f.w)):0,y:d.a,width:f?.w||W(),height:d.b-d.a};
    }
    async function startEdit(ev, axis, d) {
      if (!props.editable) return;
      const box = wrap.value.getBoundingClientRect();
      const [a, b] = axis === 'x' && outside.value && !d.total ? [W() - d.b, W() - d.a] : [d.a, d.b];
      // Добор и соединитель числом не задаются — щелчок открывает их выбор
      if (d.addon) { emit('edit-addon'); return; }
      if (d.conn) { const j = (g.value.connectors || []).find((j) => j.dir === 'v' && j.x + j.w / 2 > a - 1 && j.x + j.w / 2 < b + 1); if (j) emit('edit-connector', jkey(j)); return; }
      if (d.ro) return;
      const group=groupDimMove(g.value.mullions||[],props.multi,{d,axis,a,b,total:!!d.total,inner:d.inner,value:b-a});
      const label=dimName(d,axis)+(group&&!group.error?' · сдвиг группы':'');
      edit.value = { d, label,mark:markOf(d,axis), axis, a, b, total: !!d.total, inner: d.inner || null, value: Math.round(d.b - d.a),
        left: Math.max(0,Math.min(box.width-228,ev.clientX-box.left-104)), top: Math.max(0,Math.min(box.height-157,ev.clientY-box.top-44)) };
      await nextTick();
      input.value?.focus({ preventScroll:true });
      input.value?.select();
    }
    function commit() {
      const e = edit.value;
      if (!e) return;
      if(e.total && props.sizeMax && (!Number.isInteger(e.value) || e.value<300 || e.value>props.sizeMax)){
        e.error='Допустимо 300–'+props.sizeMax+' мм, целое число. Оставлено '+Math.round(e.b-e.a)+' мм.';
        input.value?.select();
        return;
      }
      edit.value = null;
      if (e.value==='' || !Number.isFinite(+e.value) || (e.value<=0 && !(e.d.frame && e.value===0)) || Math.round(e.value) === Math.round(e.b - e.a)) return;
      const v = Math.round(e.value), old = Math.round(e.b - e.a);
      // Габарит с доборами: доборы остаются, меняется размер изделия
      if (e.d.outer) { emit('edit-dim', { ...e, value: v - (old - Math.round(e.axis === 'x' ? W() : g.value.height)) }); return; }
      // Импост в створке: отрезок до его оси — сдвинуть импост (другая сторона отрезка стоит на месте)
      if(e.d.frame){
        const size=resizeSide(e.d,Math.round(e.value),g.value.height);
        if(size)emit('resize-unit',size);
        else emit('edit-dim',{invalidBlock:true});
        return;
      }
      if (e.inner) {
        const v = Math.round(e.value), delta = e.inner.end === 'b' ? e.a + v - e.b : e.b - v - e.a;
        // Тот же размер у нескольких створок (импосты на одной высоте) — двигаются все
        const all = [e.inner, ...(e.inner.same || []), ...(e.d.same || []).map((x) => x.inner).filter(Boolean)];
        if (all.length > 1) emit('move-bars', { inner: all.map((n) => ({ path: n.path, i: n.i, delta: Math.round(delta) })) });
        else emit('move-inner', { path: e.inner.path, i: e.inner.i, delta: Math.round(delta) });
        return;
      }
      // Дополнительные размеры: от края до оси импоста рамы — сдвиг импостов на этой оси; размер створки — размер её секции
      const act = e.d.act;
      if (act?.k === 'mull') { emit('move-bars', { axis: { dir: act.dir, at: act.at, delta: act.end === 'b' ? v - old : old - v } }); return; }
      if (act?.k === 'sash') { emit('resize-sash', { dir: act.dir, delta: v - old, paths: [act.path, ...(e.d.same || []).map((x) => x.act?.path).filter((p) => p !== undefined)] }); return; }
      emit('edit-dim', { ...e, value: Math.round(e.value) });
    }

    watch(outside, () => { zoomBox.value = null; });
    watch(baseBox, (next, prev) => {
      if (!zoomBox.value) return;
      const [x,y,w,h] = zoomBox.value.split(' ').map(Number);
      const [a,b,c,d] = prev.split(' ').map(Number);
      const [l,t,r,s] = next.split(' ').map(Number);
      zoomBox.value = c && d ? [l+(x-a)*r/c, t+(y-b)*s/d, w*r/c, h*s/d].join(' ') : null;
    });
    return { startPan,movePan,endPan,panning,resetCamera,sheetTags, pinchStart,pinchMove,pinchEnd,openProfile,tapZoom, zoomBox, zoomWheel, itemFont, itemLine, itemSpacer, itemMesh, itemCross, meshStep, itemBox, woodTex, colored, PROFILE, profileStrips, dimK, labelK, subSize, tagSize, levelLines, shapeDrag, startShapeDrag, shapePreview, shapeDragLabel, meshMounts, meshTabs, uid, g, outside, slopes, holeSize, packerRect,
      drillHoles, holeRect, holeSeen, holeCls, holeTitle, holeTag, pilRect, pilAxis, mx, acc, color, wood, ext, extDim, addonVert, addonLines, addonTitle, addonTags, viewBox, frame, reverseBand, sashBand, partsOf, opening, mullionRect, mullionEdges, hitRect, mkey, shKey, shtulpRect, shtulpHit, dripPoints,
      hingeRect, hingeSplit, hingeJoints, isTiltTurnHinge, windowHingeHtml, doorHinge, doorHingeHtml, coverFill, handleOf, handleSvg, lipView, frameTurned, glare, dimsX, dimsY, dimsR, dimName, wrap, input, edit, startEdit, commit, BEAD, SEAL, BEAD_OVER: BEAD, unitBottomAddon, unitDrip,
      activeEdge, svg, drag, mSelected, isDragged, offsetOf, startDrag, dragInfo, hitEdge, onContext, rz, selUnit, edgeHandles, startResize, rzPreview, rzLabelPos,
      coverTitle, slatSeams, frames, thresholds, closerSvg, layerCells, jkey, innerM, panelColor, connFace, connRect, connBands, connHalf, connAxis, connLabelPos, mullionFace, mullionEnds, beadBand, sashOuter, gapRect, glassLook, glassFill, openK, sashTf, partLabels, lockTitle, keeperTitle, lockLabels };
  },
};
