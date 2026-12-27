import LiveIcon from './LiveIcon.js';
import { makeCover } from '../livePack.js';
import { liveCells, placeLabels, dimensionRuns, projectRuns } from '../liveMeasures.js';
import {glazingBars} from '../glazingBars.js';
import {jointProfile,adapterProfile,jointMesh} from '../connectorSections.js';
import { proplex, extrudeSection } from '../proplex.js';
import { bindPinch } from '../viewZoom.js';
import { glassLook, swatch, glassColor } from '../glassKind.js';
import { defineAsyncComponent, ref, shallowRef, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { woodTexture } from '../woodTexture.js';
import { bayLayout } from '../bayTurn.js';
import { BACKDROPS, windowBackdrop, outdoorSky, leafCookie, oakMaps, vaseWithBranch } from '../interiorDecor.js';
import { finishRoom, finishSill, finishProfile, finishPane, profileBand } from '../interiorLight.js';
import { curtainMaps } from '../interiorDecor.js';
import { keeperLook } from '../hwkit/parts.js';
import { coverHex } from '../hwkit/colors.js';
import { isTiltTurnHinge, windowHingeShape } from '../windowHinge.js';
import { isDoorHinge, doorHingeShape, DOOR_HINGE } from '../doorHinge.js';
import { openingBands, atFloor } from '../roomOpening.js';
/**
 * «Живой вид» — фотореалистичный 3D (WebGL, three.js): объёмные профили со скруглёнными кромками и усами 45°,
 * материалы с физическим освещением (пластик с глянцем, ламинация с текстурой и рельефом волокон, стекло с преломлением
 * и отражением, металл ручек и петель), свет окружения, мягкие тени, окно в стене с откосом и подоконником.
 * Плоское изделие — в стене дома: из комнаты — «в интерьере», как на фото (светлая комната, угол стены, дубовый
 * подоконник с вазой, берёзы за окном, солнце и пятна света сквозь листву, размеры поверх), с улицы — фасад, небо,
 * отлив. Камера обходит окно кругом одним движением: обстановка, фон и свет — по стороне стены, где камера.
 * Эркер и угол — как раньше (кусок стены, вращение кругом).
 * Рисуется только когда что-то меняется (камера, сборка, размер): в простое — ни одного кадра, не видно — пауза.
 * Библиотека грузится только при открытии режима. Вращение — мышью / пальцем, колесо — приближение.
 * Створки открываются двойным щелчком (как в «3D», состояние общее): сначала ручка, затем створка на петлях
 * (поворот — вокруг стороны петель, откид — вокруг низа); за открытой створкой видны ответные планки на раме,
 * на кромке створки — планка привода и цапфы.
 */
const LIP = 16;      // губка створки изнутри, мм (как на чертеже)
const BEAD = 22;     // штапик, мм
const SEAL = 5;
const CLR = 120;     // камера не ближе к плоскостям стены, мм (в толще стены не стоит)
const OPEN_TURN = (65 * Math.PI) / 180;   // поворотная створка открыта на 65°
const OPEN_MS = 1100;                      // открыть / закрыть створку (ручка, затем створка), мс

/**
 * Модели деталей фурнитуры из Blender (bin/blender/hw_parts.py → client/models/hw/<деталь>.glb), мм; оси модели:
 * X — вдоль детали, Y — поперёк, Z — высота (от места крепления). Грузятся один раз, по первой нужной детали;
 * геометрия — по середине детали по X и Y, низ — на Z = 0. Не загрузилась — null (рисуется как раньше).
 */
const hwModels = new Map();
function hwModel(name) {
  if (!hwModels.has(name)) {
    hwModels.set(name, import('three/addons/loaders/GLTFLoader.js')
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(new URL('../../models/hw/' + name + '.glb', import.meta.url).href))
      .then((gl) => {
        let geo = null;
        gl.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry; });
        if (!geo) return null;
        geo.computeBoundingBox();
        const b = geo.boundingBox;
        geo.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -b.min.z);
        return geo;
      })
      .catch(() => null));
  }
  return hwModels.get(name);
}

/** Выступы доборов (расширитель, подставочный…) за раму, мм: проём в стене — по раме с доборами. */
function addonExt(g) {
  const e = { l: 0, r: 0, t: 0, b: 0 };
  for (const a of g?.addons || []) {
    e.l = Math.max(e.l, -a.x); e.t = Math.max(e.t, -a.y);
    e.r = Math.max(e.r, a.x + a.w - g.width); e.b = Math.max(e.b, a.y + a.h - g.height);
  }
  return e;
}

/** UV в долях плитки текстуры по миллиметрам граней коробки: волокна дерева вдоль X (на торцах — вдоль Z). */
function mmUV(geo, tw, th) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / tw, p.getZ(i) / th);
    else if (az >= ax) uv.setXY(i, p.getX(i) / tw, p.getY(i) / th);
    else uv.setXY(i, p.getZ(i) / tw, p.getY(i) / th);
  }
  uv.needsUpdate = true;
  return geo;
}

/** Фасады с улицы в «Живом» виде. */
const FACADES = [{ id: 'auto', name: 'Фасад: авто' }, { id: 'house', name: 'Дом (кирпич)' }, { id: 'flat', name: 'Квартира (панельный дом)' },
  { id: 'shop', name: 'Магазин / офис' }, { id: 'garden', name: 'Зимний сад' }, { id: 'plain', name: 'Штукатурка' }];

export default {
  name: 'PhotoView',
  components: {LiveIcon,ShareWindow:defineAsyncComponent(()=>import('./ShareWindow.js'))},
  props: {
    geometry: { type: Object, required: true },
    tree: Object,
    initialGarden: Boolean,
    saved: Object,
    caption: String, loadViews:Function, expanded:Boolean, initialMode:Number,
    view: { type: String, default: 'in' },
    /** Открытые створки: { путь: 'turn' | 'tilt' } — те же, что в «3D». */
    open: { type: Object, default: () => ({}) },
  },
  emits: ['inspect','drawing', 'side', 'toggle', 'expand', 'measure'],
  template: `
    <div class="photo3d" ref="wrap">
      <div v-if="loading" class="photo3d__msg">Готовим живой вид…</div>
      <div v-if="error" class="photo3d__msg photo3d__msg--err">{{ error }}</div>
      <svg v-if="showMeasures && (dims || labels.length)" class="photo3d__dims" aria-hidden="true">
        <g v-if="dims">
        <path :d="dims.lines" fill="none" stroke="#3b3b3b" stroke-width="1.2"/>
        <path :d="dims.heads" fill="#3b3b3b"/>
        <text v-if="dims.wOn" :x="dims.wx" :y="dims.wy" text-anchor="middle">{{ dims.tw }}</text>
        <text v-if="dims.hOn" :x="dims.lx" :y="dims.ly" text-anchor="middle" :transform="'rotate(-90 ' + dims.lx + ' ' + dims.ly + ')'">{{ dims.th }}</text>
        </g>
        <g v-for="(run,i) in chains" :key="'run'+i" :transform="run.transform" class="lv-chain">
          <path :d="run.d" fill="none" stroke="currentColor" stroke-width="1"/>
          <text :x="run.x" :y="run.y" text-anchor="middle">{{run.label}}</text>
        </g>
        <g v-for="p in labels" :key="p.id" :transform="'translate('+p.x+' '+p.y+')'" class="lv-measure" :class="{'lv-index':p.marker}">
          <rect :x="-p.w/2" :y="-p.h/2" :width="p.w" :height="p.h" :rx="p.marker?11:6"/>
          <text v-for="(line,i) in p.lines" :key="i" :y="4+(i-(p.lines.length-1)/2)*15" text-anchor="middle">{{line}}</text>
        </g>
      </svg>
      <button v-if="!saved && !loading && !error" class="lv-share" type="button" aria-label="Поделиться окном" title="Сохранить вид и отправить ссылку" @click="shareView">
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65"><circle cx="5" cy="10" r="2.4"/><circle cx="15" cy="4.5" r="2.4"/><circle cx="15" cy="15.5" r="2.4"/><path d="M7 8.8l5.8-3.2M7 11.2l5.8 3.2"/></svg><span>Поделиться</span>
      </button>
      <share-window v-if="!saved && sharing" :load-views="loadViews" :cover="cover" :geometry="geometry" :tree="tree" :opened="open" :view="sharing" :caption="caption" @close="sharing=null"/>
      <div v-if="saved && !loading && !error" class="lv-dock" role="group" aria-label="Управление видом">
        <span class="lv-mode-choice">
          <button type="button" :class="{'is-active':showMeasures}" :aria-expanded="modeOpen" @click="modeOpen=!modeOpen" :aria-label="modeNames[mode]" title="Выбрать размеры"><live-icon name="ruler"/><span>{{modeNames[mode]}}</span><live-icon name="down"/></button>
          <div v-if="modeOpen" class="lv-options">
            <button v-for="(name,i) in modeNames" :key="i" type="button" @click="setMode(i)" :aria-pressed="mode===i">{{name}}<live-icon v-if="mode===i" name="check"/></button>
          </div>
        </span>
        <button v-if="flat" type="button" @click="switchSide" :title="side==='in'?'Посмотреть снаружи':'Посмотреть изнутри'"><live-icon name="flip"/><span>{{side==='in'?'Снаружи':'Изнутри'}}</span></button>
        <button type="button" aria-label="Отдалить" title="Отдалить" @click="zoomStep(1/1.18)"><live-icon name="minus"/></button>
        <button type="button" aria-label="Вписать изделие" title="Вписать изделие" @click="resetFrame"><live-icon name="fit"/></button>
        <button type="button" aria-label="Приблизить" title="Приблизить" @click="zoomStep(1.18)"><live-icon name="plus"/></button>
        <button type="button" :title="expanded?'Выйти из полноэкранного режима':'На весь экран'" :aria-label="expanded?'Свернуть':'На весь экран'" @click="$emit('expand')"><live-icon :name="expanded?'shrink':'expand'"/></button>
      </div>
      <div v-if="!saved && !loading && !error" class="wp-photo-tools">
        <button type="button" title="Отдалить" aria-label="Отдалить" @click="zoomStep(1/1.18)">−</button>
        <button type="button" title="Вернуть исходный ракурс" aria-label="Вписать окно" @click="resetFrame"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5"/><path d="M6 6h8v8H6z"/></svg></button>
        <button type="button" title="Приблизить" aria-label="Приблизить" @click="zoomStep(1.18)">+</button>
        <button type="button" :title="hint" aria-label="Управление обзором" :aria-expanded="helpOpen" @click="helpOpen=!helpOpen">?</button>
        <div v-if="helpOpen" role="status" class="wp-photo-help">{{hint}}</div>
      </div>
      <div v-if="!saved && geometry.holes?.length" class="photo3d__legend small"><span title="пазы снаружи, на лицевой стороне"><i class="lg-slot"></i>пазы снаружи</span><span title="в фальце и в профиле — видны насквозь"><i class="lg-xray"></i>в фальце и профиле — насквозь</span></div>
      <div v-if="!saved" class="photo3d__mode" role="group" aria-label="Вид">
        <button v-if="flat && !error" type="button" @click="switchSide()" :disabled="loading" :title="side==='in'?'Перейти на улицу':'Вернуться в комнату'">{{side==='in'?'Снаружи':'Изнутри'}}</button>
        <button v-if="!saved" type="button" aria-pressed="false" class="photo3d__drawing" title="Вернуться к чертежу" @click="$emit('drawing')"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M6 2.5v11M10 2.5v11M2.5 6h11M2.5 10h11"/></svg>Чертёж</button>
        <span class="lv-mode-choice">
          <button type="button" :class="{'is-active':showMeasures}" :aria-expanded="modeOpen" @click="modeOpen=!modeOpen" title="Выбрать размеры"><live-icon name="ruler"/>{{showMeasures?modeNames[mode]:'Размеры'}}</button>
          <div v-if="modeOpen" class="lv-options">
            <button v-for="(name,i) in modeNames" :key="i" type="button" @click="setMode(i)" :aria-pressed="mode===i">{{name}}<live-icon v-if="mode===i" name="check"/></button>
          </div>
        </span>
        <span v-if="flat && !error && !saved" class="photo3d__bg">
          <button type="button" class="photo3d__bg-btn" aria-haspopup="menu" :aria-expanded="bgMenu" :title="'Вид за окном: ' + bgName" :aria-label="'Вид за окном: ' + bgName" @click="bgMenu = !bgMenu"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 14.5v-3M8 1.8l3.4 4.6H9.7l2.8 3.9H3.5l2.8-3.9H4.6z"/></svg><span class="photo3d__bg-name">{{ bgName }}</span></button>
          <div v-if="bgMenu" class="photo3d__bg-menu" role="menu" aria-label="Вид за окном">
            <button v-for="b in backdrops" :key="b.id" type="button" role="menuitemradio" :aria-checked="b.id === scenery" :class="{ 'is-on': b.id === scenery }" @click="setBg(b.id)"><i :class="'bg-sw bg-sw--' + b.id"></i>{{ b.name }}</button>
          </div>
        </span>
        <span v-if="flat && !error && !saved" class="photo3d__bg">
          <button type="button" class="photo3d__bg-btn" aria-haspopup="menu" :aria-expanded="facMenu" :title="'Фасад с улицы: ' + facName" :aria-label="'Фасад с улицы: ' + facName" @click="facMenu = !facMenu; bgMenu = false"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 7.2 8 2.2l6 5M3.6 6.4v7.1h8.8V6.4M6.6 13.5V9.6h2.8v3.9"/></svg><span class="photo3d__bg-name">{{ facName }}</span></button>
          <div v-if="facMenu" class="photo3d__bg-menu" role="menu" aria-label="Фасад с улицы">
            <button v-for="f in facades" :key="f.id" type="button" role="menuitemradio" :aria-checked="f.id === facade" :class="{ 'is-on': f.id === facade }" @click="setFac(f.id)">{{ f.name }}</button>
          </div>
        </span>
      </div>
    </div>
  `,
  setup(props, { emit }) {
    const wrap = ref(null), loading = ref(true), error = ref(''), touched = ref(false);
    const side = ref(props.view === 'out' ? 'out' : 'in');   // сторона стены, где камера (у плоского изделия)
    let T, RBG, mergeGeos, renderer, scene, camera, controls, raf = 0, ro, io, disposed = false, built = null, swing = null;
    let focus = null;   // габарит изделия для камеры у эркера / угла: центр, ширина, ближний к комнате край
    let unbindPinch;
    let room = null;    // плоское изделие в стене дома: размеры, обстановка сторон, ваза (null — эркер / угол)
    let vw = 0, vh = 0; // размер холста, px
    let tmpA, tmpB, lastPos, lastQuat;   // для расчётов каждый кадр (без новых объектов)
    let envTex = null, prevTheta = null, ctlUpdate = null;
    // Створки: группы с осями открывания (путь → объект), показанное состояние { путь: { mode, k } }, идёт анимация
    let sashObjs = new Map(), openState = {}, openBusy = false, openT = 0, raycaster = null, ndc = null, vaseHidden = false;
    // Кадры по запросу: dirty — сколько кадров нарисовать; hidden / offscreen — пауза; inLoop — идёт кадр
    let dirty = 0, inLoop = false, dimsDue = true, hidden = false, offscreen = false;
    const disposables = [];
    const keep = (x) => (disposables.push(x), x);
    // Декор интерьера (вид за окном, узор листвы, дуб, ваза с веткой) от изделия не зависит — рисуется раз за открытие,
    // пересборка (размер, цвет, створки) его не перерисовывает; освобождается при закрытии
    let decor = null;
    const getDecor = () => (decor ||= {
      view: windowBackdrop(T, scenery.value, {redraw:invalidate}), sky: outdoorSky(T, scenery.value),
      cookie: leafCookie(T, { seed: 5 }), oak: oakMaps(T), vase: vaseWithBranch(T, { seed: 3 }),
    });
    // Вид за окном («Берёза у окна» или «Солнечный двор») — выбор запоминается; смена перерисовывает только картинку за окном
    // и небо с улицы (старые текстуры освобождаются), сцена не пересобирается
    const readBg = () => { try { return localStorage.getItem('pv.bg'); } catch { return null; } };
    const savedBg = props.saved?.scenery || (props.initialGarden ? 'garden' : readBg());
    const previousBg = savedBg === 'birch' ? 'birchPhoto' : savedBg;
    const scenery = ref(BACKDROPS.some((b) => b.id === previousBg) ? previousBg : 'garden');
    // Ссылки открываются с размерами даже у снимков, созданных с выключенной разметкой.
    const mode=ref(props.initialMode ?? (props.saved?2:0)), modeOpen=ref(false);
    const modeNames=['Без размеров','Габариты','Все размеры'];
    const showMeasures=computed(()=>mode.value>0);
    const setMode=i=>{mode.value=i;modeOpen.value=false;emit('measure',i);};
    watch(()=>props.initialMode,i=>{if(i!=null)mode.value=i;});
    const chains=shallowRef([]), cover=ref('');
    let runs={widths:[],heights:[]};
    const labels = shallowRef([]);
    let anchors = [];
    const bgMenu = ref(false);
    // Фасад с улицы: дом, квартира, магазин, зимний сад («Авто» — алюминию магазин, ПВХ — дом); выбор запоминается
    const readFac = () => { try { return localStorage.getItem('pv.fac'); } catch { return null; } };
    const wantedFacade = props.saved?.facade || readFac();
    const facade = ref(FACADES.some((f) => f.id === wantedFacade) ? wantedFacade : 'auto');
    const facMenu = ref(false);
    const facName = computed(() => FACADES.find((f) => f.id === facade.value)?.name || '');
    function setFac(id) {
      facMenu.value = false;
      if (id === facade.value) return;
      facade.value = id;
      try { localStorage.setItem('pv.fac', id); } catch { /* приватный режим — без запоминания */ }
      rebuild();
    }
    const bgName = computed(() => BACKDROPS.find((b) => b.id === scenery.value)?.name || '');
    function setBg(id) {
      bgMenu.value = false;
      if (id === scenery.value) return;
      scenery.value = id;
      try { localStorage.setItem('pv.bg', id); } catch { /* приватный режим — без запоминания */ }
      if (!decor || !room || disposed) return;            // ещё не открыт / эркер — возьмётся при сборке
      const oldView = decor.view, oldSky = decor.sky;
      decor.view = windowBackdrop(T, id, {redraw:invalidate});
      decor.sky = outdoorSky(T, id);
      room.backdrop.material.map = decor.view.texture;
      if (side.value === 'in') room.daylight(true);
      room.bgOut = decor.sky.texture;
      if (side.value === 'out') scene.background = room.bgOut;
      oldView.dispose(); oldSky.dispose();
      invalidate(2);
    }
    function onBgOutside(e) { if(!e.target.closest?.('.lv-mode-choice'))modeOpen.value=false; if ((bgMenu.value || facMenu.value) && !e.target.closest?.('.photo3d__bg')) bgMenu.value = facMenu.value = false; }
    function onBgKey(e) { if (e.key === 'Escape') modeOpen.value = bgMenu.value = facMenu.value = false; }
    watch(() => modeOpen.value || bgMenu.value || facMenu.value, (open) => {
      const fn = open ? 'addEventListener' : 'removeEventListener';
      document[fn]('pointerdown', onBgOutside, true);
      document[fn]('keydown', onBgKey);
    });
    let sharpRatio=1;
    const touchUI = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    // Плоское изделие — в стене дома с комнатой: изнутри «в интерьере», с улицы — фасад; эркер / угол — как раньше
    const flat = computed(() => !props.geometry?.shape && !bayLayout(props.geometry).any);
    const interior = computed(() => flat.value && side.value === 'in');
    // Подсказка — коротко (мелко внизу слева, не на размерах), до первого касания
    const hint = computed(() => (touchUI
      ? `проведите — ${flat.value ? 'обойти, и на улицу' : 'повернуть'} · два пальца — ближе · 2× по створке — открыть`
      : `тяните — ${flat.value ? 'обойти, и на улицу' : 'повернуть'} · колесо — ближе · 2× щелчок по створке — открыть, по фону — прямо`));
    // Размерные линии поверх фото: пути и подписи в пикселях холста (меняются только при движении камеры)
    const dims = shallowRef(null);

    async function init() {
      if (props.geometry?.shape) { loading.value = false; error.value = 'Живой вид пока строится для прямоугольных изделий — для фигурных (арка, трапеция) используйте «3D»'; return; }
      try {
        T = await import('three');
        const [{ OrbitControls }, { RoomEnvironment }, { RoundedBoxGeometry }, { mergeGeometries }] = await Promise.all([
          import('three/addons/controls/OrbitControls.js'),
          import('three/addons/environments/RoomEnvironment.js'),
          import('three/addons/geometries/RoundedBoxGeometry.js'),
          import('three/addons/utils/BufferGeometryUtils.js'),
        ]);
        if (disposed) return;
        RBG = RoundedBoxGeometry;
        mergeGeos = mergeGeometries;
        tmpA = new T.Vector3(); tmpB = new T.Vector3(); lastPos = new T.Vector3(); lastQuat = new T.Quaternion();
        raycaster = new T.Raycaster(); ndc = new T.Vector2();
        const el = wrap.value;
        renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
        const dpr = window.devicePixelRatio || 1;
        // Ограничиваем число пикселей на кадр при вращении.
        sharpRatio=Math.min(touchUI?1.5:2,Math.max(dpr,touchUI?1:1.6));
        renderer.setPixelRatio(sharpRatio);
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.92;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFSoftShadowMap;
        renderer.shadowMap.autoUpdate = false;    // сцена неподвижна: тени — после сборки, а не каждый кадр
        el.prepend(renderer.domElement);
        scene = new T.Scene();
        scene.background = new T.Color('#e9e6e1');
        const pm = new T.PMREMGenerator(renderer), envScene = new RoomEnvironment(renderer);
        envTex = pm.fromScene(envScene, 0.04).texture;   // живёт до закрытия (пересборка его не трогает)
        envScene.dispose?.();
        pm.dispose();
        scene.environment = envTex;
        camera = new T.PerspectiveCamera(28, 1, 80, 30000);
        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.15;
        controls.rotateSpeed = 1.12;
        controls.zoomSpeed = 1.55;
        unbindPinch = bindPinch(renderer.domElement, factor => {
          swing = null;
          touched.value = true;
          const target = controls.target;
          const radius = camera.position.distanceTo(target);
          const distance = Math.max(controls.minDistance, Math.min(controls.maxDistance, radius / factor));
          camera.position.sub(target).setLength(distance).add(target);
          controls.update();
          invalidate();
        }, () => !!built && !loading.value);
        controls.minPolarAngle = Math.PI * 0.12;
        controls.maxPolarAngle = Math.PI * 0.86;
        // Пределы и проход сквозь толщу стены — при каждом обновлении камеры (и от мыши, и в кадре)
        const upd = ctlUpdate = controls.update;
        controls.update = () => {
          if (room) roomLimits();
          const moved = upd.call(controls);
          if (room) {
            keepOutOfWall();
            // После панорамирования и приближения угол орбиты сам по себе не ограничивает высоту.
            const minY = room.floor + 300;
            if (camera.position.y < minY || controls.target.y < room.floor) {
              camera.position.y = Math.max(minY, camera.position.y);
              controls.target.y = Math.max(room.floor, controls.target.y);
              camera.lookAt(controls.target);
            }
          }
          return moved;
        };
        renderer.domElement.addEventListener('dblclick', onDbl);
        controls.addEventListener('start', () => { swing = null; touched.value = true; invalidate(); });
        controls.addEventListener('change', () => { dimsDue = true; if (!inLoop) invalidate(); });
        ro = new ResizeObserver(resize);
        ro.observe(el);
        // Холст не виден (прокручен, вкладка в фоне) — ни одного кадра
        io = new IntersectionObserver((es) => { offscreen = !es[es.length - 1].isIntersecting; if (offscreen) stop(); else invalidate(); });
        io.observe(el);
        document.addEventListener('visibilitychange', onVis);
        resize();               // до сборки: по пропорции холста — масштаб берёз за окном в интерьере
        // Створки, открытые в «3D», — сразу открыты
        for (const [path, mode] of Object.entries(props.open || {})) if (mode) openState[path] = { mode, k: 1 };
        await (queue = build());
        if (disposed) return;
        poseSashes();
        resize();
        frame(true);
        fitVase();
        loading.value = false;
        dimsDue = true;
        if (props.saved) restoreView(); else intro();
        invalidate(2);
      } catch (e) {
        loading.value = false;
        error.value = 'Живой вид не загрузился: ' + e.message;
      }
    }

    // ---------- Кадры по запросу ----------
    /** Нарисовать n кадров (сборка, размер, текстура); пока камера движется (мышь, затухание, облёт) — цикл идёт сам. */
    function invalidate(n = 1) {
      dirty = Math.max(dirty, n);
      if (!raf && renderer && !disposed && !hidden && !offscreen) raf = requestAnimationFrame(loop);
    }
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function onVis() {
      hidden = document.hidden;
      if (hidden) stop(); else invalidate();
    }
    const helpOpen=ref(false);
    function switchSide(){if(room && camera && controls && !loading.value)flipTo(side.value==='in'?'out':'in');}
    function zoomStep(factor){
      if(!camera || !controls || loading.value) return;
      swing=null; touched.value=true;
      const d=camera.position.distanceTo(controls.target);
      camera.position.sub(controls.target).setLength(Math.min(controls.maxDistance,Math.max(controls.minDistance,d/factor))).add(controls.target);
      controls.update();invalidate(2);
    }
    const sharing=shallowRef(null);
    // Смещение камеры в долях исходной дистанции: сохраняем угол и кратность на другом экране.
    const baseDistance=()=>room ? room.fit(camera.aspect) : controls.minDistance/.35;
    function shareView(){
      if (!controls || props.saved) return;
      const pose=camera.position.clone().sub(controls.target).divideScalar(baseDistance()).toArray();
      try { renderer.render(scene,camera); cover.value=makeCover(renderer.domElement); }
      catch { cover.value=''; }
      sharing.value={pose,side:side.value,scenery:scenery.value,facade:facade.value,measures:true};
    }
    function restoreView(){
      const a=props.saved.pose;
      if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))return;
      const offset=new T.Vector3().fromArray(a);
      if(offset.length()<.1 || offset.length()>4) return;
      camera.position.copy(controls.target).addScaledVector(offset,baseDistance());
      controls.update();
      fitVase();
    }
    function resetFrame(){ touched.value=false;helpOpen.value=false;onDbl(); }
    function onDbl(e) {
      const g=props.geometry;
      if(!props.saved && e && built && raycaster && flat.value && g.facade_bars?.length && g.frames?.length===1){
        const bounds=renderer.domElement.getBoundingClientRect(), E=addonExt(g);
        ndc.set(2*(e.clientX-bounds.left)/bounds.width-1,1-2*(e.clientY-bounds.top)/bounds.height);
        raycaster.setFromCamera(ndc,camera);
        const hit=raycaster.intersectObject(built,true)[0];
        if(hit){
          const pt=built.worldToLocal(hit.point.clone());
          const x=pt.x+(g.width+E.r-E.l)/2,y=(g.height+E.b-E.t)/2-pt.y;
          const bar=g.facade_bars.find(b=>x>=b.x-1 && x<=b.x+b.w+1 && y>=b.y-1 && y<=b.y+b.h+1);
          if(bar){emit('inspect',bar,true);return;}
          const cell=g.cells.find(c=>x>=c.x && x<=c.x+c.w && y>=c.y && y<=c.y+c.h);
          if(cell){emit('inspect',{field:cell.path},true);return;}
        }
      }
      // По створке — открыть / откинуть / закрыть (как в «3D»), по фону — исходный кадр
      const path = e && sashAt(e);
      // у одностворчатого окна путь створки — пустая строка: это тоже створка
      if (path != null) { touched.value = true; emit('toggle', path); return; }
      swing = null;
      frame(true);
      fitVase();
      dimsDue = true;
      invalidate();
    }
    function loop(now) {
      raf = 0;
      if (disposed || hidden || offscreen) return;
      const active = !!swing || openBusy;
      inLoop = true;
      if (swing) stepSwing(now);
      if (openBusy) stepOpen(now);
      controls.update();
      inLoop = false;
      // Сдвиг меньше ~0,1 px — камера встала (хвост затухания не рисуем)
      const r = camera.position.distanceTo(controls.target);
      const moved = camera.position.distanceToSquared(lastPos) > (r * 1e-4) ** 2 || 1 - Math.abs(camera.quaternion.dot(lastQuat)) > 1e-9;
      const ratio=moved||active?Math.min(sharpRatio,1):Math.min(sharpRatio,Math.max(1,Math.sqrt(2850000/Math.max(1,vw*vh))));
      const resized=renderer.getPixelRatio()!==ratio;
      if(resized)renderer.setPixelRatio(ratio);
      if (!moved && !active && dirty <= 0 && !resized) return;
      lastPos.copy(camera.position);
      lastQuat.copy(camera.quaternion);
      room?.shadeSill?.();
      renderer.render(scene, camera);
      // После отрисовки matrixWorld уже учитывает открывание створок и поворот эркера.
      if (moved || dimsDue) { dimsDue = false; updateDims(); }
      if (dirty > 0) dirty--;
      raf = requestAnimationFrame(loop);   // ещё кадр: проверить, не движется ли камера дальше
    }

    // ---------- Камера ----------
    /** Начало: наезд за секунду; у эркера / угла — камера плавно обходит изделие с другой стороны на выбранную. */
    function intro() {
      const s = new T.Spherical().setFromVector3(tmpA.subVectors(camera.position, controls.target));
      swing = { t0: performance.now(), dur: room ? 1000 : 2600, r0: s.radius * (room ? 1.12 : 1), r1: s.radius, p0: s.phi, p1: s.phi, h0: s.theta + (room ? 0 : Math.PI), h1: s.theta };
    }
    /** Шаг облёта / наезда (тронули мышью — стоп). Сквозь толщу стены — сразу на ту сторону, куда идёт облёт. */
    function stepSwing(now) {
      const w = swing, k = Math.min(1, (now - w.t0) / w.dur), e = 1 - Math.pow(1 - k, 3), L = (a, b) => a + (b - a) * e;
      const o = tmpA.setFromSphericalCoords(L(w.r0, w.r1), L(w.p0, w.p1), L(w.h0, w.h1));
      camera.position.copy(controls.target).add(o);
      camera.lookAt(controls.target);
      if (room && w.to && inWall()) toWallSide(o, w.to === 'out');
      if (k >= 1) {
        swing = null;
        if (w.to === 'in') fitVase();
      }
    }
    /** Остаток инерции мыши — сразу (иначе он сдвинет камеру после облёта или исходного кадра). */
    function settle() {
      if (camera.position.distanceToSquared(controls.target) < 1) return;   // камера ещё не поставлена
      inLoop = true;
      controls.enableDamping = false;
      ctlUpdate.call(controls);             // без смены стороны: камеру сразу ставят заново
      controls.enableDamping = true;
      inLoop = false;
    }
    /** «Изнутри / Снаружи» в конструкторе: облёт к исходному кадру той стороны — через открытую (правую) сторону комнаты. */
    function flipTo(s) {
      settle();
      const k = s === 'out' ? -1 : 1, dist = homeDist(k);
      const a = new T.Spherical().setFromVector3(tmpA.subVectors(camera.position, controls.target));
      const b = new T.Spherical().setFromVector3(tmpB.set(k * dist * 0.08, dist * 0.035, k * dist));
      // Азимут без скачка через −π: из комнаты (−π/2…π/2) на улицу (π/2…3π/2) и обратно — через +π/2
      const n = (t) => (t < -Math.PI / 2 ? t + 2 * Math.PI : t);
      swing = { t0: performance.now(), dur: 1050, r0: a.radius, r1: b.radius, p0: a.phi, p1: b.phi, h0: n(a.theta), h1: n(b.theta), to: s };
      invalidate();
    }

    function resize() {
      if (!renderer || !wrap.value) return;
      const w = wrap.value.clientWidth, h = Math.max(props.saved ? 1 : 320, wrap.value.clientHeight);
      if (w === vw && h === vh) return;
      // При повороте телефона сохраняем угол и относительное приближение.
      const orbit=props.saved && controls && vw && vh && !loading.value && !swing
        ? camera.position.clone().sub(controls.target).divideScalar(baseDistance()) : null;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = h + 'px';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      vw = w; vh = h;
      // Не трогали — исходный кадр под новый размер (идёт наезд — он продолжается к новому кадру)
      if (orbit) {
        frame(true);
        camera.position.copy(controls.target).addScaledVector(orbit,baseDistance());
        controls.update();
        fitVase();
      } else if (room && !touched.value && !swing?.to) {
        const w0 = swing;
        frame(true);
        fitVase();
        if (w0) {
          const s = new T.Spherical().setFromVector3(tmpA.subVectors(camera.position, controls.target));
          Object.assign(w0, { r0: s.radius * (w0.r0 / w0.r1), r1: s.radius, p0: s.phi, p1: s.phi, h0: s.theta, h1: s.theta });
        }
      }
      dimsDue = true;
      invalidate();
    }

    /**
     * Удаление исходного кадра плоского изделия со стороны k (1 — комната, −1 — улица): окно с запасом, а на низком
     * холсте — чуть дальше (до 30 %), чтобы подпись ширины над проёмом не срезал верх кадра. Камеру не двигает.
     */
    function homeDist(k) {
      const dist = room.fit(camera.aspect), t = controls.target;
      if (!vh || !showMeasures.value) return dist;
      const p0 = camera.position.clone(), q0 = camera.quaternion.clone(), need = 30;
      let d = dist;
      for (let i = 0; i < 3; i++) {
        camera.position.set(t.x + k * d * 0.08, t.y + d * 0.035, t.z + k * d);
        camera.lookAt(t);
        const {hy:top,vx:left} = dimsGeom(k);                 // линия ширины; подпись — на ~18 px выше
        if ((top >= need - 0.5 && left >= 24) || d >= dist * 1.3) break;
        d = Math.min(dist*1.3,d*Math.max((vh/2-top)/(vh/2-need),(vw/2-left)/Math.max(1,vw/2-25)));
      }
      camera.position.copy(p0);
      camera.quaternion.copy(q0);
      return d;
    }
    /** Камера — прямо на изделие (чуть сверху и сбоку), чтобы окно целиком помещалось. */
    function frame(reset) {
      const g = props.geometry, E = flat.value ? addonExt(g) : { l: 0, r: 0, t: 0, b: 0 };
      const W = g.width + E.l + E.r, H = g.height + E.t + E.b;
      if (room) {
        // Плоское изделие: почти прямо, чуть правее и выше середины окна — из комнаты или с улицы (где сейчас камера)
        const dist = room.fit(camera.aspect), ty = -H * 0.04, k = side.value === 'out' ? -1 : 1;
        if (reset) {
          settle();
          controls.target.set(0, ty, 0);
          const d = homeDist(k);
          if (k > 0 && !showMeasures.value) {
            const cy = -H*0.043;
            controls.target.set(0,cy,0);
            camera.position.set(0,cy,d);
          } else camera.position.set(k * d * 0.08, ty + d * 0.035, k * d);
          Object.assign(controls, { minDistance: dist * 0.45, maxDistance: dist * 1.6, enablePan: false });
          prevTheta = null;
          controls.update();
        }
        return;
      }
      const out = props.view === 'out';
      const f = focus || { x: 0, z: 0, w: W, near: 0, side: 0.18 };
      const fit = Math.max(f.w / camera.aspect, H) * 1.25 / (2 * Math.tan((camera.fov * Math.PI) / 360));
      const dist = Math.max(1300, fit * 0.86) + f.near;
      if (reset) {
        camera.position.set(f.x + (out ? 1 : -1) * dist * f.side, dist * 0.08, f.z + (out ? -1 : 1) * dist);
        controls.target.set(f.x, -H * 0.03, f.z);
        controls.minDistance = dist * 0.35;
        controls.maxDistance = dist * 2.5;
        // Крутится кругом: с улицы и из комнаты
        controls.minAzimuthAngle = -Infinity;
        controls.maxAzimuthAngle = Infinity;
        controls.minPolarAngle = Math.PI * 0.12;
        controls.maxPolarAngle = Math.PI * 0.86;
        controls.enablePan = true;
        controls.update();
      }
    }

    /**
     * Пределы камеры у плоского изделия (по текущему удалению): из комнаты — не за боковую стену (слева) и не под пол;
     * с улицы — свободно. Кругом — через открытую сторону комнаты (справа); слева с улицы — не до самой плоскости стены.
     */
    function roomLimits() {
      const t = controls.target, o = tmpA.subVectors(camera.position, t), r = Math.max(1, o.length()), hz = Math.max(1, Math.hypot(o.x, o.z));
      const kx = (room.xs + 220 - t.x) / hz, k0 = (room.wz0 - CLR - 1 - t.z) / hz;
      // Кругом в обе стороны — и справа, и слева: камера зашла за боковую или дальнюю стену комнаты — стена не рисуется
      controls.minAzimuthAngle = -Infinity;
      controls.maxAzimuthAngle = Infinity;
      if (room.sideWall) room.sideWall.visible = !(camera.position.z > room.wz1 && camera.position.x < room.xs + 60);
      if (room.farWall) room.farWall.visible = camera.position.z < room.zFar - 60;
      if (camera.position.z > room.zMid) {
        const c = Math.max(-1, Math.min(1, (room.floor + 300 - t.y) / r));
        controls.minPolarAngle = Math.PI * 0.32;
        controls.maxPolarAngle = Math.max(Math.PI / 2, Math.min(Math.PI * 0.62, Math.acos(c)));
      } else {
        // С улицы камера тоже не опускается ниже земли (иначе земля и тротуар пропадают из кадра)
        const cg = Math.max(-1, Math.min(1, (room.floor + 300 - t.y) / r));
        controls.minPolarAngle = Math.PI * 0.3;
        controls.maxPolarAngle = Math.max(Math.PI / 2, Math.min(Math.PI * 0.6, Math.acos(cg)));
      }
    }
    const inWall = () => camera.position.z > room.wz0 - CLR && camera.position.z < room.wz1 + CLR;
    /** Камера (смещение o от цели) — к плоскости стены с улицы (out) или из комнаты, тем же удалением по горизонтали. */
    function toWallSide(o, out) {
      const t = controls.target, hz = Math.hypot(o.x, o.z), nz = (out ? room.wz0 - CLR - 1 : room.wz1 + CLR + 1) - t.z;
      if (Math.abs(nz) >= hz) return;
      o.set((o.x < 0 ? -1 : 1) * Math.sqrt(hz * hz - nz * nz), o.y, nz);
      camera.position.copy(t).add(o);
      camera.lookAt(t);
    }
    /**
     * Камера не стоит в толще стены: поворотом — проходит на другую сторону, приближением / наклоном — остаётся на своей.
     * Сторона сменилась — обстановка, фон и свет той стороны.
     */
    function keepOutOfWall() {
      const t = controls.target, o = tmpA.subVectors(camera.position, t), th = Math.atan2(o.x, o.z);
      if (!swing && inWall()) {
        const turned = prevTheta !== null && Math.abs(th - prevTheta) > 1e-4;
        toWallSide(o, turned ? Math.abs(th) > Math.abs(prevTheta) : side.value === 'out');
      }
      prevTheta = Math.atan2(camera.position.x - t.x, camera.position.z - t.z);
      const s = camera.position.z > room.zMid ? 'in' : 'out';
      if (s !== side.value) setSide(s);
    }
    /** Сторона стены: из комнаты — интерьер (берёзы за окном, тёплый фон и свет), с улицы — фасад, небо, свет улицы. */
    function setSide(s) {
      side.value = s;
      emit('side', s);                         // «Изнутри / Снаружи» в конструкторе — по камере (обошли мышью — тоже)
      const inside = s === 'in';
      room.backdrop.visible = inside;          // с улицы плоскость берёз закрыла бы вид
      scene.background = inside ? room.bgIn : room.bgOut;
      room.daylight(inside);
      room.hemi.color.set(inside ? '#ffefdc' : '#eef3fb');
      room.hemi.groundColor.set(inside ? '#d6bf9c' : '#b7aa96');
      room.street.intensity = inside ? 0 : 0.6;
      renderer.shadowMap.needsUpdate = true;
      dimsDue = true;
    }

    /** Размерные линии: углы рамы и проёма на экране с той стороны стены, где камера (с улицы — зеркально). */
    function dimsGeom(k = side.value === 'out' ? -1 : 1) {
      camera.updateMatrixWorld();
      const v = tmpB;
      const P = (x, y, z) => { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * vw, ((1 - v.y) / 2) * vh]; };
      const { W, H, D, ox, oy, wz0, wz1 } = room, zf = (k * D) / 2, zo = k > 0 ? wz1 : wz0;
      const tl = P((-k * W) / 2, H / 2, zf), tr = P((k * W) / 2, H / 2, zf), bl = P((-k * W) / 2, -H / 2, zf);
      const otl = P(-k * ox, oy, zo), otr = P(k * ox, oy, zo), obl = P(-k * ox, -oy, zo);
      const r1 = (n) => Math.round(n * 10) / 10;
      return {
        x0: r1(tl[0]), x1: r1(tr[0]), hy: r1(Math.min(tl[1], tr[1], otl[1], otr[1]) - 22),
        vx: r1(Math.min(tl[0], bl[0], otl[0], obl[0]) - 22), y0: r1(tl[1]), y1: r1(bl[1]),
      };
    }
    /** Размерные линии поверх фото: ширина над проёмом, высота слева. Сбоку (круче 60°) — без размеров. */
    function updateDims() {
      if (!showMeasures.value || !camera || !vw || !vh || loading.value || error.value) {
        dims.value=null;
        if(chains.value.length)chains.value=[];
        if(labels.value.length)labels.value=[];
        return;
      }
      camera.updateMatrixWorld();
      chains.value=[];
      labels.value=mode.value===2 ? placeLabels(anchors,(c,dx,dy)=>{
        const p=tmpB.set(c.cx+dx*c.w,c.cy-dy*c.h,0);
        if(c.matrix)p.applyMatrix4(c.matrix);
        p.project(camera);
        if(p.z < -1 || p.z > 1 || !Number.isFinite(p.x+p.y))return null;
        return {x:(1+p.x)*vw/2,y:(1-p.y)*vh/2};
      },vw,vh) : [];
      if (!room) { dims.value = null; return; }
      const o = tmpB.subVectors(camera.position, controls.target);
      if (Math.abs(o.z) < 0.5 * o.length()) { if (dims.value) dims.value = null; return; }
      const { x0, x1, hy:rawTop, vx:rawLeft, y0, y1 } = dimsGeom(), r1 = (n) => Math.round(n * 10) / 10;
      // На узком экране оставляем подпись внутри холста при сохранённом приближении.
      const hy=Math.max(23,rawTop-(mode.value===2 && runs.widths.length?15:0)), vx=Math.max(23,rawLeft);
      if(mode.value===2 && (runs.widths.length || runs.heights.length)){
        const E=addonExt(props.geometry), {W,H,D}=room, k=side.value==='out'?-1:1;
        const project=(value,vertical)=>{
          const v=tmpB.set(vertical?k*W/2:value+E.l-W/2,vertical?H/2-E.t-value:H/2,k*D/2).project(camera);
          return vertical?(1-v.y)*vh/2:(1+v.x)*vw/2;
        };
        const bottomRight=(1+tmpB.set(k*W/2,-H/2,k*D/2).project(camera).x)*vw/2;
        chains.value=projectRuns(runs,project,rawTop>=hy+5?rawTop+10:0,Math.max(x1,bottomRight)+7,vw,vh);
      }
      const g = props.geometry, tw = g.outer?.w ?? g.width, th = g.outer?.h ?? g.height;
      const key = [x0, x1, hy, vx, y0, y1, tw, th].join();
      if (dims.value?.key === key) return;
      const t = 6, a = 7, b = 2.6;   // засечки, стрелки: длина и полуширина
      dims.value = {
        key,
        lines: `M${x0} ${hy}H${x1}M${x0} ${hy - t}V${hy + t}M${x1} ${hy - t}V${hy + t}`
          + `M${vx} ${y0}V${y1}M${vx - t} ${y0}H${vx + t}M${vx - t} ${y1}H${vx + t}`,
        heads: `M${x0} ${hy}l${a} ${-b}v${2 * b}zM${x1} ${hy}l${-a} ${-b}v${2 * b}z`
          + `M${vx} ${y0}l${-b} ${a}h${2 * b}zM${vx} ${y1}l${-b} ${-a}h${2 * b}z`,
        wx: r1((x0 + x1) / 2), wy: r1(hy - 7), wOn: x1 - x0 >= 40,
        lx: r1(vx - 7), ly: r1((y0 + y1) / 2), hOn: y1 - y0 >= 40,
        // габарит с доборами, как на чертеже (плоские доборы без «добавки к габариту» в размер не входят)
        tw, th,
      };
    }

    /**
     * Исходный кадр из комнаты: ваза с веткой на экране — не на размерных линиях, стрелках и подписях и не под плашками
     * (легенда отверстий, переключатель) — иначе меньше; совсем тесно — без вазы.
     */
    function fitVase() {
      const v = room?.vase;
      if (!v || side.value !== 'in' || !vw) return;
      if (vaseHidden) { v.group.visible = false; return; }   // открытая створка — ваза убрана с её пути
      v.group.visible = true;
      v.group.scale.setScalar(v.s);
      const d = dimsGeom(), p = 6;
      const busy = [
        [d.vx - 20 - p, Math.min(d.y0, d.y1) - 8, d.vx + 9 + p, Math.max(d.y0, d.y1) + 8],   // линия высоты с подписью
        [Math.min(d.x0, d.x1) - 8, d.hy - 24 - p, Math.max(d.x0, d.x1) + 8, d.hy + 9 + p],   // линия ширины с подписью
      ];
      const wr = wrap.value?.getBoundingClientRect();
      if (wr) for (const el of wrap.value.querySelectorAll('.photo3d__legend, .photo3d__mode')) {
        const r = el.getBoundingClientRect();
        if (r.width) busy.push([r.left - wr.left - p, r.top - wr.top - p, r.right - wr.left + p, r.bottom - wr.top + p]);
      }
      for (let i = 0; ; i++) {
        v.group.updateMatrixWorld(true);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const q of v.pts) {
          tmpB.copy(q).applyMatrix4(v.group.matrixWorld).project(camera);
          const x = ((tmpB.x + 1) / 2) * vw, y = ((1 - tmpB.y) / 2) * vh;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        if (!busy.some(([a, b, c, e]) => x0 < c && x1 > a && y0 < e && y1 > b)) break;
        if (i === 2) { v.group.visible = false; break; }
        v.group.scale.multiplyScalar(0.82);
      }
      renderer.shadowMap.needsUpdate = true;
    }

    /**
     * Детали с общим материалом — одним мешем: в разы меньше вызовов отрисовки (кадр, преломление в стекле, тени).
     * Створка (группа с userData.own) — отдельно, своим набором мешей: она двигается на петлях.
     */
    function mergeStatic(root) {
      root.updateMatrixWorld(true);
      const groups = new Map(), inv = new T.Matrix4().copy(root.matrixWorld).invert(), m = new T.Matrix4(), own = [];
      const walk = (o) => {
        for (const ch of o.children) {
          if (ch.userData.own) { own.push(ch); continue; }
          walk(ch);
          if (!ch.isMesh || ch.isInstancedMesh || Array.isArray(ch.material) || ch.material.transparent) continue;
          const key = [ch.material.uuid, ch.castShadow, ch.receiveShadow, ch.renderOrder, Object.keys(ch.geometry.attributes).sort()].join('|');
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(ch);
        }
      };
      walk(root);
      for (const g of own) mergeStatic(g);
      for (const list of groups.values()) {
        if (list.length < 2) continue;
        const geos = list.map((o) => {
          const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
          g.clearGroups();
          return g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
        });
        const geo = mergeGeos(geos, false);
        for (const g of geos) g.dispose();
        if (!geo) continue;
        const o0 = list[0], mesh = new T.Mesh(keep(geo), o0.material);
        mesh.castShadow = o0.castShadow;
        mesh.receiveShadow = o0.receiveShadow;
        mesh.renderOrder = o0.renderOrder;
        for (const o of list) { o.removeFromParent(); o.geometry.dispose(); }
        root.add(mesh);
      }
    }

    /** Точки вазы с веткой (мм, от центра дна, без поворота): контур вазы, стебли, листья — для места и поворота. */
    function vasePoints(vase) {
      const pts = [], m = new T.Matrix4();
      vase.group.updateMatrixWorld(true);
      vase.group.traverse((o) => {
        if (!o.isMesh) return;
        if (o.isInstancedMesh) {
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, m);
            for (const [x, y, z] of [[0, 0, 0], [0, 1, -0.11], [0.28, 0.45, 0.06], [-0.28, 0.45, 0.06]]) pts.push(new T.Vector3(x, y, z).applyMatrix4(m).applyMatrix4(o.matrixWorld));
          }
          return;
        }
        const a = o.geometry.attributes.position, step = Math.max(1, Math.floor(a.count / 60));
        for (let i = 0; i < a.count; i += step) pts.push(new T.Vector3().fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld));
      });
      const r = vase.radius || 76;
      for (let i = 0; i < 16; i++) pts.push(new T.Vector3(r * Math.cos((i * Math.PI) / 8), 79, r * Math.sin((i * Math.PI) / 8)));
      return pts;
    }

    // ---------- Материалы ----------
    const texLoader = () => new T.TextureLoader();
    function woodMaps(hex) {
      const w = woodTexture(hex);
      const mk = (url, rx, ry) => {
        const t = keep(texLoader().load(url, () => invalidate()));   // загрузилась — перерисовать
        t.colorSpace = T.SRGBColorSpace;
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.repeat.set(rx, ry);
        t.anisotropy = 8;
        return t;
      };
      const bump = (url, rx, ry) => { const t = mk(url, rx, ry); t.colorSpace = T.NoColorSpace; return t; };
      return { h: mk(w.h, 1 / w.w, 1 / w.hgt), v: mk(w.v, 1 / w.hgt, 1 / w.w), hb: bump(w.h, 1 / w.w, 1 / w.hgt), vb: bump(w.v, 1 / w.hgt, 1 / w.w) };
    }
    /** Лицевой материал стороны: цвет / плёнка с текстурой (рельеф волокон — по той же текстуре). */
    function faceMats(hex, wood) {
      if (wood) {
        const m = woodMaps(hex);
        const mat = (map, bump) => keep(new T.MeshPhysicalMaterial({ map, color: '#d9c8b4', bumpMap: bump, bumpScale: 0.07, roughness: 0.49, clearcoat: 0.34, clearcoatRoughness: 0.32 }));
        return { h: mat(m.h, m.hb), v: mat(m.v, m.vb) };
      }
      const light = new T.Color(hex).getHSL({}).l > 0.85;
      const mat = keep(new T.MeshPhysicalMaterial({ color: light ? '#f2f1ec' : hex, roughness: light ? 0.3 : 0.38, clearcoat: light ? 0.55 : 0.35, clearcoatRoughness: 0.25 }));
      return { h: mat, v: mat };
    }

    // ---------- Геометрия ----------
    async function build() {
      const g = props.geometry;
      // Плоское изделие с доборами: сцена — по габариту с доборами (проём в стене, подоконник, размеры), рама сдвинута внутри
      const E = flat.value ? addonExt(g) : { l: 0, r: 0, t: 0, b: 0 };
      const W = g.width + E.l + E.r, H = g.height + E.t + E.b, D = +g.depth || 58;
      // Ответные планки и грибовидные цапфы AGB — настоящие модели (Blender): загрузить до сборки, сборки идут по очереди
      const hasAgb = (g.cells || []).some((c) => c.sash?.locks?.some((p) => keeperLook(p[2]?.k) === 'agb'));
      const [agbSrc, camSrc, capSrc] = hasAgb ? await Promise.all([hwModel('keeper_agb'), hwModel('cam_agb'), hwModel('keeper_cap_agb')]) : [null, null, null];
      if (disposed) return;
      const X = (x) => x + E.l - W / 2, Y = (y) => H / 2 - E.t - y;
      const root = new T.Group();
      built = root;
      focus = null;
      let palmShade;
      let into = root;              // куда добавляются детали (у эркера — группа блока)
      const inMats = faceMats(g.color_in || '#f4f5f2', g.texture_in === 'wood');
      const outMats = faceMats(g.color_out || g.color_in || '#f4f5f2', g.texture_out === 'wood');
      const core = keep(new T.MeshPhysicalMaterial({ color: g.core_hex || '#f1f3f4', roughness: 0.45, clearcoat: 0.15 }));
      const coreMats = { h: core, v: core };
      /**
       * Стороны добора / соединителя по его ламинации (lam: both | out | in | null): неламинированная сторона там,
       * где у изделия плёнка, — цвет самого профиля. Без полей (старый расчёт) — изнутри и снаружи как у рамы.
       */
      const sideMats = (lamd, side) => (lamd || !g.film?.[side] ? (side === 'in' ? inMats : outMats) : coreMats);
      const lamMats = (o) => (!o || !('lam' in o) || !g.film ? [inMats, outMats]
        : [sideMats(o.lam === 'both' || o.lam === 'in', 'in'), sideMats(o.lam === 'both' || o.lam === 'out', 'out')]);

      /** Кольцо профиля: 4 трапеции на ус; t — толщина (или [верх, низ, лево, право]). */
      function ring(r, t, z0, z1, mats, bevel = 3.2) {
        const [tt, tb, tl, tr] = Array.isArray(t) ? t : [t, t, t, t];
        const x0 = X(r.x), x1 = X(r.x + r.w), yT = Y(r.y), yB = Y(r.y + r.h);
        const sides = {
          t: [[x0, yT], [x1, yT], [x1 - tr, yT - tt], [x0 + tl, yT - tt]],
          b: [[x0, yB], [x0 + tl, yB + tb], [x1 - tr, yB + tb], [x1, yB]],
          l: [[x0, yT], [x0 + tl, yT - tt], [x0 + tl, yB + tb], [x0, yB]],
          r: [[x1, yT], [x1, yB], [x1 - tr, yB + tb], [x1 - tr, yT - tt]],
        };
        for (const [k, pts] of Object.entries(sides)) {
          if ((k === 't' && tt <= 0) || (k === 'b' && tb <= 0) || (k === 'l' && tl <= 0) || (k === 'r' && tr <= 0)) continue;
          slab(pts, z0, z1, k === 't' || k === 'b' ? mats.h : mats.v, bevel);
        }
      }
      /** Плита: контур в плоскости XY, глубина по Z; кромки скруглены фаской. */
      function slab(pts, z0, z1, mat, bevel = 3.2) {
        const sh = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
        const depth = Math.max(0.5, z1 - z0 - 2 * bevel);
        const geo = keep(new T.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: 4, curveSegments: 2 }));
        if(flat.value && (mat===inMats.h || mat===inMats.v)) profileBand(T, geo, pts);
        const m = new T.Mesh(geo, mat); // видимые бока — тоже в плёнке (у ламинации) — без белой каймы у стекла
        m.position.z = z0 + bevel;
        m.castShadow = m.receiveShadow = true;
        into.add(m);
        return m;
      }
      const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      /** Профиль в две половины по глубине: изнутри — цвет изнутри, снаружи — снаружи. */
      function ring2(r, t, zIn, zOut) {
        ring(r, t, 0, zIn, inMats);
        ring(r, t, zOut, 0, outMats);
      }

      // Рамы и импосты (глубина системы, в комнату — +Z)
      // У рамы с порогом нижнего бруса нет: внизу — порог под створками и низ рамы под глухими частями (как на чертеже)
      const facadeBars = flat.value && g.frames?.length===1 && g.facade_bars?.length ? g.facade_bars : null;
      const paneDepth=Math.max(0,...(g.cells||[]).map(c=>Number(c.glass?.thickness)||0));
      const faceZ= -D/2+paneDepth/2;
      if(facadeBars){
        const spacer=keep(new T.MeshStandardMaterial({color:'#303c47',roughness:0.65}));
        for(const b of facadeBars){
          const depth=Number(String(b.dims||'').split(/[xх×]/i)[1])||D;
          const pts=rect(X(b.x),Y(b.y),X(b.x+b.w),Y(b.y+b.h));
          slab(pts,faceZ,faceZ+depth,inMats[b.dir],1);
          if(paneDepth)slab(pts,faceZ-paneDepth,faceZ,spacer,0);
          const cap=g.facade_cover_mm||0;
          if(cap>0)slab(pts,faceZ-paneDepth-cap,faceZ-paneDepth,outMats[b.dir],1);
        }
      }
      if(!facadeBars)for (const f of g.frames?.length ? g.frames : [{ x: 0, y: 0, w: W, h: H, frame_h: g.frame_h, threshold: !!g.threshold }]) {
        const fh = f.frame_h || g.frame_h;
        ring2(f, f.threshold ? [fh, 0, fh, fh] : fh, D / 2, -D / 2);
      }
      const thList = g.thresholds?.length ? g.thresholds : g.threshold ? [g.threshold] : [];
      if (thList.length) {
        const thAlu = keep(new T.MeshPhysicalMaterial({ color: '#c9ced4', metalness: 0.9, roughness: 0.3, clearcoat: 0.3 }));
        for (const t of thList) {
          if (!(t.w > 0 && t.h > 0)) continue;
          const r = rect(X(t.x), Y(t.y), X(t.x + t.w), Y(t.y + t.h));
          if (t.kind === 'pvc') { slab(r, 0, D / 2 - 2, inMats.h, 1.5); slab(r, -D / 2 + 2, 0, outMats.h, 1.5); }
          else slab(r, -D / 2 + 2, D / 2 - 2, thAlu, 1.5);
        }
      }
      for (const b of g.frame_bottoms || []) {
        if (!(b.w > 0 && b.h > 0)) continue;
        const r = rect(X(b.x), Y(b.y), X(b.x + b.w), Y(b.y + b.h));
        slab(r, 0, D / 2, inMats.h);
        slab(r, -D / 2, 0, outMats.h);
      }
      if(!facadeBars)for (const m of g.mullions || []) {
        const t = m.t ?? g.mullion_h;
        const r = m.dir === 'v' ? { x: m.x1 - t / 2, y: m.y1 - 1, w: t, h: m.y2 - m.y1 + 2 } : { x: m.x1 - 1, y: m.y1 - t / 2, w: m.x2 - m.x1 + 2, h: t };
        const mats = m.dir === 'v' ? { h: inMats.v, v: inMats.v } : { h: inMats.h, v: inMats.h };
        const matsO = m.dir === 'v' ? { h: outMats.v, v: outMats.v } : { h: outMats.h, v: outMats.h };
        slab(rect(X(r.x), Y(r.y), X(r.x + r.w), Y(r.y + r.h)), 0, D / 2 - 2, (m.dir === 'v' ? mats.v : mats.h));
        slab(rect(X(r.x), Y(r.y), X(r.x + r.w), Y(r.y + r.h)), -D / 2 + 2, 0, (m.dir === 'v' ? matsO.v : matsO.h));
      }

      // Доборы (расширитель, подставочный профиль…) — бруски по раме на всю её глубину, цвет изнутри / снаружи как у рамы
      if (flat.value) for (const a of g.addons || []) {
        if (!(a.w > 0 && a.h > 0)) continue;
        const r = rect(X(a.x), Y(a.y), X(a.x + a.w), Y(a.y + a.h)), k = a.w >= a.h ? 'h' : 'v', [mi, mo] = lamMats(a);
        const section = proplex(a.sku);
        if (section?.name === 'Расширитель' && (props.saved ? a.brandMatch : /про(плекс|plex)|proplex/i.test(a.name || ''))) {
          const vertical = k === 'v', size = vertical ? a.w : a.h;
          const depth = parseInt(section.dim, 10), turned = section.sku[0] === '147';
          const shape = keep(extrudeSection(T, section, vertical ? a.h : a.w,
            turned ? size : depth, turned ? depth : size));
          if (turned) shape.rotateZ(Math.PI / 2);
          shape.rotateY(-Math.PI / 2);
          shape.rotateZ(({left:Math.PI/2,right:-Math.PI/2,bottom:Math.PI})[a.side] || 0);
          // Keep exterior and interior finishes separate on the exposed profile faces.
          const pos = shape.attributes.position;
          shape.clearGroups();
          let last = -1;
          for (let i=0; i<pos.count; i+=3) {
            const side = pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2) < 0 ? 1 : 0;
            if (side !== last) shape.addGroup(i,3,side);
            else shape.groups[shape.groups.length-1].count += 3;
            last = side;
          }
          const mesh = new T.Mesh(shape,[mi[k],mo[k]]);
          mesh.position.set(X(a.x+a.w/2),Y(a.y+a.h/2),0);
          mesh.castShadow = mesh.receiveShadow = true;
          into.add(mesh);
          continue;
        }
        slab(r, 0, D / 2 - 2, mi[k], 1.5);
        slab(r, -D / 2 + 2, 0, mo[k], 1.5);
      }

      // Створки: губка изнутри шире расчётного размера (как на чертеже), стоят перед рамой
      const sashes = (g.cells || []).filter((c) => c.sash);
      const near = LIP + 12;
      const lip = (c) => {
        const s = c.sash, others = sashes.filter((o) => o !== c).map((o) => o.sash);
        // Створка задана по наружной кромке (у системы вычет до фальца) — губка уже в размере
        if (+s.fz > 0) return { l: false, r: false, t: false, b: false };
        const oy = (o) => o.y < s.y + s.h && o.y + o.h > s.y, ox = (o) => o.x < s.x + s.w && o.x + o.w > s.x;
        return {
          l: !others.some((o) => oy(o) && (Math.abs(o.x + o.w - s.x) < near || (o.x < s.x && o.x + o.w > s.x))),
          r: !others.some((o) => oy(o) && (Math.abs(o.x - (s.x + s.w)) < near || (o.x < s.x + s.w && o.x + o.w > s.x + s.w))),
          t: !others.some((o) => ox(o) && Math.abs(o.y + o.h - s.y) < near),
          b: !others.some((o) => ox(o) && Math.abs(o.y - (s.y + s.h)) < near),
        };
      };
      const sashFront = D / 2 + 12;
      const gapMat = keep(new T.MeshStandardMaterial({ color: '#2a2d31', roughness: 0.9 }));
      /**
       * Створка — своя группа с двумя осями (как у настоящей фурнитуры): откид — вокруг низа, поворот — вокруг стороны
       * петель (у двери наружу — у уличной плоскости), раздвижная — сдвиг вбок. Всё, что на створке (профиль, стекло,
       * штапик, импосты в ней, ручка, цапфы), — в её группе content.
       */
      sashObjs = new Map();
      const sashObj = (c) => {
        if (sashObjs.has(c.path)) return sashObjs.get(c.path);
        const s = c.sash, k = lip(c);
        const vx0 = s.x - (k.l ? LIP : 0), vx1 = s.x + s.w + (k.r ? LIP : 0), vy1 = s.y + s.h + (k.b ? LIP : 0);
        const vh = (s.hinges || []).filter((h) => h.o !== 'h');
        const hingeLeft = vh.length ? vh[0].x < s.x + s.w / 2 : c.type.endsWith('_l');
        const doorOut = c.type.startsWith('door_out');
        // Накладные дверные петли ПВХ: ось поворота — ось стакана петли над лицом створки
        const dHinge = !c.no_hw && vh.some((h) => isDoorHinge(g, c, h));
        const windowAxis = vh.some(h => isTiltTurnHinge(c,h));
        const zP = windowAxis ? sashFront + 9.5 : dHinge ? (doorOut ? -1 : 1) * (sashFront + DOOR_HINGE.R) : doorOut || c.awning ? -D / 2 - 2 : D / 2 + 9;            // ось петель по глубине
        const Ay = Y(c.awning?s.y:vy1), Bx = X(hingeLeft ? vx0 - (windowAxis ? 8 : 0) : vx1 + (windowAxis ? 8 : 0));
        const tilt = new T.Group(), turn = new T.Group(), content = new T.Group();
        tilt.position.set(0, Ay, zP);
        turn.position.set(Bx, 0, 0);
        content.position.set(-Bx, -Ay, -zP);
        content.userData.own = true;
        tilt.userData.path = c.path;
        tilt.add(turn); turn.add(content); root.add(tilt);
        // Откид: верх отходит ≈ на 150 мм (у низкой фрамуги — до 30°)
        const tiltA = (Math.min(30, Math.max(6, (Math.asin(Math.min(1, 150 / Math.max(1, s.h))) * 180) / Math.PI)) * Math.PI) / 180;
        const o = { path: c.path, tilt, turn, content, lever: null, hingeLeft, slide: c.type.startsWith('slide'),
          turnA: (hingeLeft ? -1 : 1) * (doorOut ? -1 : 1) * OPEN_TURN, tiltA, slideX: (hingeLeft ? -1 : 1) * s.w * 0.6 };
        if(c.awning && !c.no_hw){
          const steel=keep(new T.MeshStandardMaterial({color:'#a7b5c0',roughness:.36,metalness:.52}));
          const links=[];
          const reach=Math.min(s.h*.5,360);
          for(const x of [X(s.x+10),X(s.x+s.w-10)]){
            for(const [a,b] of [[.18,1],[.83,.35]]){
              const arm=new T.Mesh(keep(new T.BoxGeometry(6,1,14)),steel);
              root.add(arm);links.push({x,arm,a:a*reach,b:b*reach});
            }
          }
          o.poseStays=angle=>{
            for(const {x,arm,a,b} of links){
              arm.visible=angle>.005;
              const dy=a-b*Math.cos(angle),dz=-b*Math.sin(angle);
              arm.scale.y=Math.hypot(dy,dz);
              arm.position.set(x,Ay-a+dy/2,zP+dz/2);
              arm.rotation.x=Math.atan2(dz,dy);
            }
          };
          o.poseStays(0);
        }
        sashObjs.set(c.path, o);
        return o;
      };
      /** Детали ячейки — в группу её створки (у глухой — как были). */
      const onSash = (c, fn) => {
        const prev = into;
        if (c.sash) into = sashObj(c).content;
        try { fn(); } finally { into = prev; }
      };
      for (const c of sashes) {
        const s = c.sash, sh = c.sash_h ?? g.sash_h, k = lip(c);
        const v = { x: s.x - (k.l ? LIP : 0), y: s.y - (k.t ? LIP : 0) };
        v.w = s.x + s.w + (k.r ? LIP : 0) - v.x; v.h = s.y + s.h + (k.b ? LIP : 0) - v.y;
        const t = [s.y + sh - v.y, v.y + v.h - (s.y + s.h - sh), s.x + sh - v.x, v.x + v.w - (s.x + s.w - sh)];
        onSash(c, () => {
          if (c.type.startsWith('door_out')) {
            // Дверь наружу: створка стоит с улицы — губка и лицо на улице (цвет снаружи), тело в проёме — цвет изнутри
            ring(v, t, -sashFront, -sashFront + 24, outMats, 4);
            ring({ x: v.x - 2, y: v.y - 2, w: v.w + 4, h: v.h + 4 }, 3, -sashFront + 3, -D / 2 - 0.6, { h: gapMat, v: gapMat }, 0);
            ring(s, sh, -sashFront + 24, D / 2 - 6, inMats, 1.5);
            return;
          }
          ring(v, t, sashFront - 24, sashFront, inMats, 4);                 // губка и лицо створки
          ring({ x: v.x - 2, y: v.y - 2, w: v.w + 4, h: v.h + 4 }, 3, D / 2 + 0.6, sashFront - 3, { h: gapMat, v: gapMat }, 0);
          ring(s, sh, -D / 2 + 6, sashFront - 24, outMats, 1.5);            // тело створки в проёме
        });
      }

      // Импосты внутри ячейки (стекло сверху, панель снизу и т. п.) — в створке и в глухой части: сплошной профиль,
      // изнутри и снаружи в своём цвете
      for (const c of g.cells || []) {
        onSash(c, () => {
          for (const m of c.inner_mullions || []) {
            const t = m.t ?? g.mullion_h;
            const r = m.dir === 'v' ? { x: m.x1 - t / 2, y: m.y1 - 1, w: t, h: m.y2 - m.y1 + 2 } : { x: m.x1 - 1, y: m.y1 - t / 2, w: m.x2 - m.x1 + 2, h: t };
            const pts = rect(X(r.x), Y(r.y), X(r.x + r.w), Y(r.y + r.h));
            // Граница цветов — как у тела створки (за стеклом): с улицы до стекла всё в цвете снаружи
            const dOut = c.sash && (c.awning||c.type.startsWith('door_out'));
            const zs = dOut ? -sashFront + 24 : c.sash ? sashFront - 24 : 0;
            slab(pts, zs, dOut ? D / 2 - 8 : c.sash ? sashFront - 4 : D / 2 - 2, m.dir === 'v' ? inMats.v : inMats.h);
            slab(pts, dOut ? -sashFront + 4 : c.sash ? -D / 2 + 8 : -D / 2 + 2, zs, m.dir === 'v' ? outMats.v : outMats.h);
          }
        });
      }

      // Заполнения: стекло, уплотнитель, штапик, дистанционная рамка
      const sealMat = keep(new T.MeshPhysicalMaterial({ color: g.acc?.seal || '#1f2226', roughness: 0.74, clearcoat: .09, clearcoatRoughness: .56 }));
      const muntinMats = new Map();
      const glassMats = new Map();   // один материал на оттенок — стёкла сливаются в один меш
      const daylightPanes = new Map();
      const glassMat = (gl) => {
        const look = props.saved && gl?.look ? gl.look : glassLook(gl);
        const clear = !glassColor(gl) && ['clear','single'].includes(look);
        const tint = clear ? '#dfeeea' : (props.saved && gl?.shade || swatch(gl));
        const key = tint + (clear ? 'clear' : 'tinted') + look;
        if (!glassMats.has(key)) glassMats.set(key, keep(new T.MeshPhysicalMaterial({
          color: tint, metalness: 0, roughness: 0.02, transmission: clear ? 1 : 0.72, attenuationColor: new T.Color(tint), attenuationDistance: clear ? 500 : 16, thickness: 6, ior: 1.5,
          specularIntensity: 0.8, envMapIntensity: 0.45,
        })));
        const pane = glassMats.get(key);
        if (!pane.userData.wpFinish) { finishPane(pane); pane.userData.wpFinish = true; }
        if (['single','clear','triplex','lowe','mf'].includes(look) && !daylightPanes.has(pane)) {
          // Светлый цвет образца в каталоге есть и у прозрачного СПО 4-16-4.
          const {l,s} = pane.color.getHSL({});
          const strong = glassColor(gl) && (l < 0.32 || s > 0.82);
          const opacity = strong ? 0.29 : look === 'mf' ? 0.22 : ['single','clear'].includes(look) ? 0.085 : 0.15;
          daylightPanes.set(pane,{opacity, transmission:pane.transmission});
        }
        return pane;
      };
      // Сэндвич-панель: изнутри — цвет изнутри, снаружи — цвет снаружи (как в 3D); торцы — изнутри
      const panes = new Map();
      const panelIn = keep(new T.MeshPhysicalMaterial({ color: g.panel_in || '#f4f5f2', roughness: 0.4, clearcoat: 0.2 }));
      const panelOut = keep(new T.MeshPhysicalMaterial({ color: g.panel_out || g.panel_in || '#f4f5f2', roughness: 0.4, clearcoat: 0.2 }));
      const panelMat = [panelIn, panelIn, panelIn, panelIn, panelIn, panelOut];   // грани BoxGeometry: ±x, ±y, +z (комната), −z (улица)
      for (const c of g.cells || []) {
        // Дверь наружу: стекло ближе к улице, штапик — изнутри (как у Т-створки). Глухая часть рамы двери наружу
        // (bead_out): рама развёрнута — штапик и уплотнитель с улицы, в цвете снаружи
        const dOut = c.sash && (c.awning||c.type.startsWith('door_out')), bOut = !c.sash && !!c.bead_out;
        const front = dOut ? D / 2 - 6 : c.sash ? sashFront - 2 : D / 2 - 1;
        const zG = dOut ? -sashFront + 30 : c.sash ? sashFront - 30 : bOut ? -2 : 2;
        onSash(c, () => {
          for (const p of c.parts || []) {
            const r = p.rect;
            if (!r) continue;
            const panel = p.glass?.kind === 'panel';
            const strips=p.glass?.slats;
            const thick=strips?24:facadeBars ? (+p.glass?.thickness||22) : 22;
            const geo=keep(facadeBars ? new T.BoxGeometry(r.w,r.h,thick) : new T.BoxGeometry(r.w+2*SEAL-1,r.h+2*SEAL-1,thick));
            const finish=strips && p.glass.formula!=='LB24-L'?keep(new T.MeshStandardMaterial({color:p.glass.tint,roughness:.5})):panelMat;
            const pane = new T.Mesh(geo, panel ? finish : [sealMat,sealMat,sealMat,sealMat,glassMat(p.glass),glassMat(p.glass)]);
            pane.position.set(X(r.x + r.w / 2), Y(r.y + r.h / 2), facadeBars ? faceZ-thick/2 : zG);
            pane.receiveShadow = true;
            into.add(pane);
            panes.set(p, pane);
            if(strips){
              for(let i=1;i<strips.count;i++){
                const pos=i*100-strips.offset;
                if(pos<=0||pos>=(strips.h?r.h:r.w))continue;
                const joint=new T.Mesh(keep(new T.BoxGeometry(strips.h?r.w:1.6,strips.h?1.6:r.h,thick+.5)),gapMat);
                joint.position.set(X(r.x+(strips.h?r.w/2:pos)),Y(r.y+(strips.h?pos:r.h/2)),pane.position.z);
                into.add(joint);
              }
            }
            if (!panel && p.bars) {
              const color=p.bars.hex || '#f7f7f4';
              if(!muntinMats.has(color))muntinMats.set(color,keep(new T.MeshStandardMaterial({color,roughness:0.42,metalness:0.14})));
              const z=pane.position.z;
              const planes=!p.bars.glued?[z]:[z+thick/2+3,...(p.glass.bars?.sides===2?[z-thick/2-3]:[])];
              for(const bar of glazingBars(p))for(const mid of planes){
                const d=bar.vertical?3.1:3;
                slab(rect(X(bar.x),Y(bar.y),X(bar.x+bar.w),Y(bar.y+bar.h)),mid-d,mid+d,muntinMats.get(color),0.45);
              }
            }
            if(g.kind==='facade' || facadeBars)continue;
            const rs = { x: r.x - SEAL, y: r.y - SEAL, w: r.w + 2 * SEAL, h: r.h + 2 * SEAL }, rb = { x: r.x - BEAD, y: r.y - BEAD, w: r.w + 2 * BEAD, h: r.h + 2 * BEAD };
            // Скруглённая рабочая кромка уплотнителя у поверхности заполнения.
            const lipZ = zG + (bOut ? -1 : 1)*(thick/2 + 1.2);
            ring(rs, SEAL, lipZ-1.6, lipZ+1.6, {h:sealMat,v:sealMat}, 1.15);
            // Теневая линия по стыку штапика с профилем со стороны установки.
            const seamZ=(bOut ? -1 : 1)*(front+0.25);
            ring(rb,1.1,seamZ-0.3,seamZ+0.3,{h:sealMat,v:sealMat},0);
            if (bOut) {
              ring(rs, SEAL + 1, -front + 1.5, zG - 14, { h: sealMat, v: sealMat }, 0.8);
              ring(rb, BEAD - SEAL, -front, zG - 14, outMats, 2.5);
              continue;
            }
            ring(rs, SEAL + 1, zG + 14, front - 1.5, { h: sealMat, v: sealMat }, 0.8);
            ring(rb, BEAD - SEAL, zG + 14, front, inMats, 2.5);
          }
        });
      }

      // Фурнитура: ручки и петли
      const hHex = g.acc?.handle || '#f4f5f7';
      const metal = (hex) => {
        const { h, s: sat, l } = new T.Color(hex).getHSL({});
        if (h > 0.07 && h < 0.18 && sat > 0.3 && l > 0.35) return { color: '#e0b552', metalness: 1, roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.08 }; // золото / латунь
        if (h > 0.05 && h < 0.18 && sat > 0.12) return { color: hex, metalness: 0.85, roughness: 0.3, clearcoat: 0.4 };               // бронза, коричневая
        if (l > 0.85) return { color: hex, metalness: 0.05, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 };              // белая эмаль
        if (l > 0.6) return { color: '#d4d8dc', metalness: 1, roughness: 0.18, clearcoat: 0.5 };                                     // серебро / хром
        return { color: hex, metalness: 0.6, roughness: 0.35, clearcoat: 0.5 };                                                     // чёрная, тёмная
      };
      const handleMat = keep(new T.MeshPhysicalMaterial(metal(hHex)));
      const metalMats = new Map();
      const metalMat = (hex) => {
        if (!metalMats.has(hex)) metalMats.set(hex, keep(new T.MeshPhysicalMaterial(metal(hex))));
        return metalMats.get(hex);
      };
      const hingeMat = keep(new T.MeshPhysicalMaterial(metal(g.acc?.hinge_cover || '#eef0f2')));
      if (flat.value) {
        for (const m of new Set([inMats.h,inMats.v])) finishProfile(T,m,W/2,H/2);
        for (const m of [handleMat,hingeMat]) finishProfile(T,m,W/2,H/2,true);
      }
      for (const c of sashes) {
        if (c.no_hw || c.type === 'fixed') continue; // «без фурнитуры» — ни ручки, ни петель
        const s = c.sash, sh = c.sash_h ?? g.sash_h, k = lip(c);
        let h = s.handle;
        const isDoor = String(c.type).startsWith('door'), dOutC = String(c.type).startsWith('door_out');
        // Доводчик: корпус на верхнем брусе створки у петель, изнутри — открывается вместе со створкой
        if (s.closer || (c.hw_codes || []).includes('closer')) {
          const hxm = s.hinges?.length ? s.hinges[0].x : (String(c.type).endsWith('_l') ? s.x + s.w : s.x);
          const Lc = Math.min(250, s.w * 0.4), cx = hxm < s.x + s.w / 2 ? s.x + 60 + Lc / 2 : s.x + s.w - 60 - Lc / 2;
          const body = new T.Mesh(keep(new RBG(Lc, 55, 48, 3, 6)), metalMat('#c7ccd2'));
          body.position.set(X(cx), Y(s.y + 18 + 27.5), (dOutC ? D / 2 - 6 : sashFront) + 24);
          body.castShadow = true;
          sashObj(c).content.add(body);
        }
        // Ведомая створка: ручка только если она задана (скоба на обеих створках); петли — как у активной
        const noHandle = c.passive && !h?.passive;
        if (!noHandle && h?.pull) {
          // Ручка-скоба: штанга по высоте на выносе от полотна (прямая — на двух стойках, дугой — изогнута), с двух сторон двери
          const L = Math.min(h.pull, s.h - 240);
          const topMm = Math.max(s.y + 120, Math.min(h.y - h.pull / 2, s.y + s.h - 120 - L)) - h.y, cy = -(topMm + L / 2);
          const dir = h.x < s.x + s.w / 2 ? 1 : -1, OFF = 60;
          const inHex = /^#[0-9a-f]{6}$/i.test(c.handle_hex || '') ? c.handle_hex : hHex;
          const mk = (d, mat) => {
            const gr = new T.Group();
            if (h.arc) {
              const pts = [];
              for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new T.Vector3(d * 95 * 0.75 * 4 * t * (1 - t), cy + L / 2 - L * t, OFF * Math.max(0.12, Math.sin(Math.PI * t)))); }
              gr.add(new T.Mesh(keep(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 56, 13, 14, false)), mat));
            } else {
              const bar = new T.Mesh(keep(new T.CapsuleGeometry(13, L - 26, 6, 18)), mat);
              bar.position.set(d * 34, cy, OFF);
              gr.add(bar);
              for (const py of [cy + L / 2 - Math.min(90, L * 0.15), cy - L / 2 + Math.min(90, L * 0.15)]) {
                const post = new T.Mesh(keep(new T.CylinderGeometry(9, 9, OFF, 18)), mat);
                post.rotation.x = Math.PI / 2; post.position.set(d * 34, py, OFF / 2);
                gr.add(post);
              }
            }
            gr.traverse((m) => { if (m.isMesh) m.castShadow = true; });
            return gr;
          };
          const o = sashObj(c), zi = dOutC ? D / 2 - 6 : sashFront;
          const gi = mk(dir, metalMat(inHex));
          gi.position.set(X(h.x), Y(h.y), zi);
          o.content.add(gi);
          if (isDoor) {
            const go = mk(-dir, metalMat(g.acc?.handle_out || inHex));
            go.rotation.y = Math.PI;
            go.position.set(X(h.x), Y(h.y), dOutC ? -sashFront : -D / 2 + 6);
            o.content.add(go);
          }
        } else if (!noHandle) {
        if (!h) h = c.type === 'tilt' ? { x: s.x + s.w / 2, y: s.y + sh / 2, o: 'h' } : { x: c.type.endsWith('_l') ? s.x + s.w - sh / 2 : s.x + sh / 2, y: s.y + s.h / 2, o: 'v' };
        // По центру видимого профиля створки (с губкой)
        const vis = h.o === 'v' ? (h.x < s.x + s.w / 2 ? -(k.l ? LIP : 0) : (k.r ? LIP : 0)) / 2 : -(k.t ? LIP : 0) / 2;
        const hx = h.o === 'v' ? h.x + vis : h.x, hy = h.o === 'v' ? h.y : h.y + vis;
        const grp = new T.Group(), turnGrp = new T.Group();   // рычаг с шейкой поворачивается вокруг оси ручки
        const rose = new T.Mesh(keep(new RBG(31, 79, 11, 5, 5)), handleMat);
        rose.position.z = 5.5;
        const neck = new T.Mesh(keep(new T.CylinderGeometry(12, 13, 26, 24)), handleMat);
        neck.rotation.x = Math.PI / 2; neck.position.z = 22;
        const trim = new T.Mesh(keep(new RBG(32, 80, 2.5, 4, 1.1)), keep(new T.MeshStandardMaterial({color:'#89857f', roughness:.6})));
        trim.position.z=0.85;
        const collar=new T.Mesh(keep(new T.CylinderGeometry(13,13.5,3.2,32)),handleMat);
        collar.rotation.x=Math.PI/2;collar.position.z=12;
        if(!c.type.startsWith('door'))grp.add(trim);
        const lever = new T.Mesh(keep(new T.CapsuleGeometry(9, 104, 6, 20)), handleMat);
        // Сужение у шейки и плавный загиб торца рукоятки.
        const grip=lever.geometry.attributes.position;
        for(let j=0;j<grip.count;j++){
          const u=Math.max(0,Math.min(1,(52-grip.getY(j))/104));
          grip.setXYZ(j,grip.getX(j)*(.91+.17*Math.sin(Math.PI*u)),grip.getY(j),
            grip.getZ(j)+3.5*Math.sin(Math.PI*u)-3*u*u);
        }
        lever.geometry.computeVertexNormals();
        lever.position.set(0, -52, 36); lever.scale.set(1.18, 1, 0.86);
        for (const m of [rose, neck, lever]) m.castShadow = true;
        grp.add(rose); turnGrp.add(neck, lever); grp.add(turnGrp,collar);
        turnGrp.userData.own = true;                       // не сливать со створкой: рычаг поворачивается
        grp.position.set(X(hx), Y(hy), sashFront);
        if (h.o === 'h') grp.rotation.z = Math.PI / 2;
        if (!c.type.startsWith('door')) {
          // Мягкая контактная тень розетки и рукоятки остаётся на створке при её движении.
          if(!palmShade){
            const cv=document.createElement('canvas');cv.width=96;cv.height=232;
            const ctx=cv.getContext('2d');
            ctx.fillStyle='#181512';
            ctx.filter='blur(7px)';ctx.globalAlpha=.34;ctx.fillRect(29,22,38,81);
            ctx.filter='blur(10px)';ctx.globalAlpha=.32;ctx.fillRect(40,63,26,126);
            const map=keep(new T.CanvasTexture(cv));
            palmShade=keep(new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
          }
          const shade=new T.Mesh(keep(new T.PlaneGeometry(70,188)),palmShade);
          shade.position.set(1,-44,.35);
          grp.add(shade);
          const o = sashObj(c); o.content.add(grp); o.lever = turnGrp; o.roseShade=shade;
        }
        else {
          // Дверь: нажимная ручка с двух сторон, рычаг — к петлям. Изнутри — цвет ручки створки, снаружи —
          // «Ручки снаружи» (второй гарнитур), если выбраны
          const o = sashObj(c), dOut = c.type.startsWith('door_out'), toL = o.hingeLeft;
          const inHex = /^#[0-9a-f]{6}$/i.test(c.handle_hex || '') ? c.handle_hex : hHex;
          const paint = (gr, mat) => gr.traverse((m) => { if (m.isMesh) m.material = mat; });
          paint(grp, metalMat(inHex));
          turnGrp.rotation.z = toL ? -Math.PI / 2 : Math.PI / 2;
          grp.position.z = dOut ? D / 2 - 6 : sashFront;
          const out = grp.clone();
          paint(out, metalMat(g.acc?.handle_out || inHex));
          out.rotation.y = Math.PI;                          // смотрит на улицу: своя ось x — наоборот
          out.children[1].rotation.z = -turnGrp.rotation.z;
          out.position.z = dOut ? -sashFront : -D / 2 + 6;
          o.content.add(grp, out);
        }
        }
        const vx0 = s.x - (k.l ? LIP : 0), vx1 = s.x + s.w + (k.r ? LIP : 0), vy1 = s.y + s.h + (k.b ? LIP : 0);
        if ((c.hw_codes || []).includes('hidden_hinge')) continue;
        for (const hn of s.hinges || []) {
          if (isTiltTurnHinge(c, hn)) {
            const vy0 = s.y - (k.t ? LIP : 0);
            const sh = windowHingeShape({x:vx0, y:vy0, w:vx1-vx0, h:vy1-vy0}, hn);
            const color = (props.saved ? c.cover : coverHex(c, g.acc));
            const mat = /^#[0-9a-f]{6}$/i.test(color || '') ? metalMat(color) : hingeMat;
            const moving = sashObj(c).content;
            const add = (target, geo, part, z) => {
              const m = new T.Mesh(keep(geo), mat);
              m.position.set(X(part.x + part.w/2), Y(part.y + part.h/2), z);
              m.castShadow = m.receiveShadow = true;
              target.add(m);
            };
            const plateDepth = sashFront - D/2 + 5;
            add(root, new RBG(sh.plate.w, sh.plate.h, plateDepth, 3, 2), sh.plate, D/2 + plateDepth/2);
            add(sh.top ? root : moving, new RBG(sh.tab.w, sh.tab.h, 6, 2, 2), sh.tab, sashFront + 3);
            for (const part of sh.sections) add(part.moving ? moving : root,
              new T.CylinderGeometry(sh.r, sh.r, part.h, 28), part, sashFront + 9.5);
            continue;
          }
          if (isDoorHinge(g, c, hn)) {
            // Накладная дверная петля: планка и нижний стакан — на раме, верхний стакан с флажком — на створке
            const sh = doorHingeShape({ x: vx0, y: s.y, w: vx1 - vx0, h: s.h }, hn), sg = c.type.startsWith('door_out') ? -1 : 1;
            const mat = metalMat(/^#[0-9a-f]{6}$/i.test((props.saved ? c.cover : coverHex(c, g.acc)) || '') ? (props.saved ? c.cover : coverHex(c, g.acc)) : '#eef0f2');
            const zAx = sg * (sashFront + DOOR_HINGE.R), half = sh.h / 2, o = sashObj(c);
            const put = (into2, geo, x, y, z) => { const m = new T.Mesh(keep(geo), mat); m.position.set(X(x), Y(y), z); m.castShadow = m.receiveShadow = true; into2.add(m); };
            // Кольцо скольжения между половинами и две торцевые заглушки.
            const bearing = new T.Mesh(keep(new T.CylinderGeometry(DOOR_HINGE.R-.35,DOOR_HINGE.R-.35,1.8,28)),sealMat);
            bearing.position.set(X(sh.ax),Y(sh.y0+half),zAx);
            root.add(bearing);
            for (const end of [0,1]) {
              put(end?root:o.content,new T.CylinderGeometry(DOOR_HINGE.R-1.25,DOOR_HINGE.R-1.25,2,28),
                sh.ax,sh.y0+end*sh.h,zAx);
            }
            const pl = sh.plate, fl = sh.flag, tPl = sashFront - D / 2 + 4;
            put(root, new RBG(pl.w, pl.h, tPl, 3, 2), pl.x + pl.w / 2, pl.y + pl.h / 2, sg * (D / 2 + tPl / 2));
            put(root, new T.CylinderGeometry(DOOR_HINGE.R, DOOR_HINGE.R, half - 1, 28), sh.ax, sh.y0 + half * 1.5, zAx);
            put(o.content, new T.CylinderGeometry(DOOR_HINGE.R, DOOR_HINGE.R, half - 1, 28), sh.ax, sh.y0 + half * 0.5, zAx);
            put(o.content, new RBG(fl.w, fl.h, DOOR_HINGE.flagT, 3, 3), fl.x + fl.w / 2, fl.y + fl.h / 2, sg * (sashFront + DOOR_HINGE.flagT / 2));
            continue;
          }
          const vert = hn.o !== 'h';
          const ex = vert ? (hn.x < s.x + s.w / 2 ? vx0 : vx1) : hn.x;
          const ey = vert ? hn.y : vy1;
          // Дверные петли по виду (k): в паз — тонкая длинная колонка, трёхсекционная — длиннее, накладная — шире
          const hl = hn.k === 'g' ? 164 : hn.k === 3 ? 150 : 92, hw = hn.k === 'g' ? 16 : hn.k === 's' ? 40 : 20;
          const m = new T.Mesh(keep(new RBG(vert ? hw : hl, vert ? hl : hw, 18, 3, 6)), hingeMat);
          m.position.set(X(ex), Y(ey), c.type.startsWith('door_out') ? -D / 2 - 9 : D / 2 + 9);   // на стыке рамы и створки (у двери наружу — с улицы)
          m.castShadow = m.receiveShadow = true;
          root.add(m);
        }
      }

      // Ответные планки на раме — под губкой створки (видны, когда створка открыта): пластина на лице рамы у кромки
      // проёма и зацеп, свисающий в фальц; против каждой цапфы (откидной зацеп у нижнего угла — длиннее). На кромке
      // тела створки — планка привода по деталям фурнитуры и цапфы на ней (двигаются со створкой).
      const steelMat = keep(new T.MeshPhysicalMaterial({ color: '#c6cbd1', metalness: 0.9, roughness: 0.32, clearcoat: 0.25, clearcoatRoughness: 0.3 }));
      const camGeo = keep(new T.CylinderGeometry(5, 5, 8, 16));
      const agbGeo = agbSrc ? keep(agbSrc.clone()) : null;          // своя копия на сборку — освобождается с ней
      const mushGeo = camSrc ? keep(camSrc.clone()) : null;
      // заглушка винтов AGB (серебристый пластик) — надета на каждую противовзломную планку
      const capGeo = capSrc ? keep(capSrc.clone()) : null;
      const capMat = keep(new T.MeshPhysicalMaterial({ color: '#a7adb4', metalness: 0.45, roughness: 0.5 }));
      const groove = D / 2 - 20;                                       // ось паза фурнитуры по глубине
      for (const c of sashes) {
        const s = c.sash, Lt = c.light;
        if (c.no_hw || !Lt || !(s.locks?.length || s.parts?.length)) continue;
        const o = sashObj(c);
        // Сторона створки у точки (как у подписи цапфы): ближняя кромка
        const sideOf = (x, y) => {
          const L = s.x + 14, R = s.x + s.w - 14, Tp = s.y + 14, Bm = s.y + s.h - 14;
          const dx = Math.min(Math.abs(x - L), Math.abs(x - R)), dy = Math.min(Math.abs(y - Tp), Math.abs(y - Bm));
          return dx <= dy ? (Math.abs(x - L) < Math.abs(x - R) ? 'l' : 'r') : (Math.abs(y - Tp) < Math.abs(y - Bm) ? 't' : 'b');
        };
        const lightEdge = { l: Lt.x, r: Lt.x + Lt.w, t: Lt.y, b: Lt.y + Lt.h };
        const sashEdge = { l: s.x, r: s.x + s.w, t: s.y, b: s.y + s.h };
        const outOf = { l: -1, t: -1, r: 1, b: 1 };                // от проёма к раме, мм изделия
        const put = (parent, geo, u, along, z, vert) => {
          const m = new T.Mesh(geo, steelMat);
          m.position.set(X(vert ? u : along), Y(vert ? along : u), z);
          m.receiveShadow = true;
          parent.add(m);
          return m;
        };
        const zc=c.type.startsWith('door_out')?-groove:groove;
        const fixed=new T.Group(), moving=new T.Group();
        fixed.userData.own=moving.userData.own=true;
        fixed.visible=moving.visible=false;
        into.add(fixed);o.content.add(moving);o.lockGroups=[fixed,moving];
        for (const p of s.locks || []) {
          const [x, y, info] = p, sd = sideOf(x, y), vert = sd === 'l' || sd === 'r', out = outOf[sd], e = lightEdge[sd];
          const len = /зацеп\s+откидн|шпингалет/i.test(info?.kn || '') ? 64 : 46, along = vert ? y : x;
          const joint=vert && g.cells.some(q=>q.shtulp && Math.abs(e-q.shtulp.x-q.shtulp.w/2)<90);
          if (!joint && agbGeo && keeperLook(info?.k) === 'agb') {
            // AGB: литая противовзломная планка (модель) — на стенке рамы у проёма, пальцами к створке, пазом вдоль
            // кромки, по глубине — на оси цапф. Оси модели: X — вдоль кромки, Z — от рамы к створке, Y = Z × X.
            const ax = new T.Vector3(vert ? 0 : 1, vert ? 1 : 0, 0);
            const az = new T.Vector3(vert ? -out : 0, vert ? 0 : out, 0);   // к створке: −out по изделию (Y изделия — вниз)
            const ay = new T.Vector3().crossVectors(az, ax);
            const m = new T.Mesh(agbGeo, steelMat);
            m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(ax, ay, az));
            m.position.set(X(vert ? e : along), Y(vert ? along : e), zc);
            m.castShadow = m.receiveShadow = true;
            fixed.add(m);
            if (capGeo) {
              // заглушка: поперёк планки, в ложбине между пальцами (дно ложбины — 5,2 мм от основания), закрывает саморезы.
              // Оси модели заглушки: X — её длина (поперёк планки), Z — высота
              const cap = new T.Mesh(capGeo, capMat);
              cap.rotation.z = Math.PI / 2;
              cap.position.z = 5.2;
              cap.castShadow = cap.receiveShadow = true;
              m.add(cap);
            }
          } else if (!joint) {
            const length=c.type.startsWith('door')?80:len;
            put(fixed,keep(new RBG(vert?3:length,vert?length:3,17,2,1)),e-out*1.5,along,zc,vert);
            put(fixed,keep(new RBG(vert?6:14,vert?14:6,12,2,1.2)),e-out*5,along-6,zc,vert);
          }
          if (mushGeo && keeperLook(info?.k) === 'agb') {
            // AGB: грибовидная цапфа (модель) — ножкой из кромки створки к раме, шляпкой под пальцы ответной планки;
            // концом — там же, где у обычной цапфы. Ось модели Z — от кромки наружу (к раме).
            const m = new T.Mesh(mushGeo, steelMat);
            m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), vert ? new T.Vector3(out, 0, 0) : new T.Vector3(0, -out, 0));
            const u = sashEdge[sd] - out * 3;
            m.position.set(X(vert ? u : along), Y(vert ? along : u), zc);
            m.castShadow = m.receiveShadow = true;
            moving.add(m);
            continue;
          }
          const cam = put(moving, camGeo, sashEdge[sd] + out * 3, along, zc, vert);                                          // цапфа
          if (vert) cam.rotation.z = Math.PI / 2;
        }
        if(c.type.startsWith('door') && !c.passive && s.locks?.length && !s.parts?.length){
          const edge=o.hingeLeft?s.x+s.w+1:s.x-1;
          put(moving,keep(new T.BoxGeometry(2,s.h-30,16)),edge,s.y+s.h/2,zc,true);
        }
        for (const pt of s.parts || []) {
          const [x1, y1, x2, y2] = pt, vert = Math.abs(x2 - x1) < Math.abs(y2 - y1);
          const sd = vert ? (Math.abs(x1 - s.x) < Math.abs(x1 - s.x - s.w) ? 'l' : 'r') : (Math.abs(y1 - s.y) < Math.abs(y1 - s.y - s.h) ? 't' : 'b');
          const a = vert ? Math.max(s.y + 6, Math.min(y1, y2)) : Math.max(s.x + 6, Math.min(x1, x2));
          const b = vert ? Math.min(s.y + s.h - 6, Math.max(y1, y2)) : Math.min(s.x + s.w - 6, Math.max(x1, x2));
          if (b - a < 10) continue;
          put(moving, keep(new T.BoxGeometry(vert ? 2 : b - a, vert ? b - a : 2, 16)), sashEdge[sd] + outOf[sd], (a + b) / 2, zc, vert);
        }
      }

      // Отверстия для цеха (кнопка «Отверстия»). Наружные — на лицевой стороне рамы / импоста: настоящие тёмные пазы,
      // видны с улицы. В фальце, у створки и поперёк импоста пазы спрятаны профилем и стеклопакетом — показаны
      // «насквозь» оранжевым (видны с любой стороны), как пунктир на чертеже.
      if (g.holes?.length) {
        const slotMat = keep(new T.MeshStandardMaterial({ color: '#141619', roughness: 0.95, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
        const xrayMat = keep(new T.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide }));
        // «Насквозь» — только сквозь профиль и стекло: паз выдвигается к камере на 13 см по лучу зрения (на экране
        // стоит на месте), поэтому толщу рам видно насквозь, а стену (40 см) и соседний блок — нет
        xrayMat.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>',
            '#include <project_vertex>\n\tmvPosition.xyz *= max(0.05, 1.0 - 130.0 / length(mvPosition.xyz));\n\tgl_Position = projectionMatrix * mvPosition;');
        };
        /** Паз: «стадион» w×h мм (Ø — круг). */
        const slotGeo = (w, h, round) => {
          if (round) return keep(new T.CircleGeometry(w / 2, 20));
          const s = new T.Shape(), r = Math.min(w, h) / 2;
          if (w >= h) { const a = w / 2 - r; s.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false); s.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5, false); }
          else { const a = h / 2 - r; s.absarc(0, a, r, 0, Math.PI, false); s.absarc(0, -a, r, Math.PI, Math.PI * 2, false); }
          return keep(new T.ShapeGeometry(s, 8));
        };
        for (const h of g.holes) {
          const outer = h.face === 'out' && h.on !== 'sash';
          const m = new T.Mesh(slotGeo(+h.w || 25, +h.h || 5, h.kind === 'd6'), outer ? slotMat : xrayMat);
          if (outer) m.position.set(X(h.x), Y(h.y), (h.on === 'mull' ? -D / 2 + 2 : -D / 2) - 0.3);
          else { m.position.set(X(h.x), Y(h.y), h.on === 'sash' ? sashFront - 24 : 0); m.renderOrder = 20; }
          // Паз в створке — со створкой (открывается вместе с ней)
          const hc = h.on === 'sash' && sashes.find((c) => h.x >= c.sash.x - 1 && h.x <= c.sash.x + c.sash.w + 1 && h.y >= c.sash.y - 1 && h.y <= c.sash.y + c.sash.h + 1);
          (hc ? sashObj(hc).content : root).add(m);
        }
      }

      // Соединители блоков: эркер / угол — ось поворота (между блоками рядом и внутри рядов «друг над другом»,
      // см. bayTurn.js), остальные — вставка между рамами. Труба эркера и соединительный угол — по размерам каталога
      // (обновление 054): axis = [a, q, p] — от оси до торца рамы, до уличной и до комнатной плоскости;
      // width — диаметр трубы / сторона угла. Без размеров — как раньше.
      const B = bayLayout(g);
      const LX = B.lines.map((l) => {
        const j = l.j, ax = Array.isArray(j.axis) && +j.axis[0] > 0 ? j.axis.map(Number) : null;
        const ea = ax ? ax[0] : j.w / 2;                     // ось → торец рамы
        return {
          ax, l: j.x + ea, r: j.x + j.w - ea,                // ось в координатах левого / правого блока (по развёртке)
          z: ax ? -D / 2 + ax[1] : 0,                        // ось по глубине: q от уличной плоскости
          t: (l.t * Math.PI) / 180,                          // поворот блока справа: эркер выпуклый на улицу
        };
      });
      const insert = (j) => {
        const k = j.dir === 'v' ? 'v' : 'h', r = rect(X(j.x), Y(j.y), X(j.x + j.w), Y(j.y + j.h)), [mi, mo] = lamMats(j);
        const profile=jointProfile(j);
        if(profile){
          const mesh=jointMesh(T,keep,profile,k==='v',k==='v'?j.h:j.w,mi[k],mo[k]);
          mesh.position.set(X(j.x+j.w/2),Y(j.y+j.h/2),profile.offset);
          root.add(mesh);
          return;
        }
        slab(r, 0, D / 2 - 2, mi[k]);
        slab(r, -D / 2 + 2, 0, mo[k]);
      };
      for (const j of g.connectors || []) {
        if (B.isHinge(j) || j.w <= 0 || j.h <= 0) continue;
        // H-профиль между рядами с эркером — по кускам между осями (труба идёт сквозь него), каждый кусок — с блоком
        if (j.dir === 'h' && B.any) for (const p of B.pieces(j.x, j.x + j.w, j.y + j.h / 2)) insert({ ...j, x: p.a, w: p.b - p.a });
        else insert(j);
      }
      // Повороты: угол внутри помещения = angle, эркер выпуклый на улицу (дальние края — к комнате), всё изделие симметрично
      let blockOf = null;       // группа блока по осям, на которые он повёрнут
      if (B.any) {
        /** Поворот вокруг вертикальной оси, проходящей через (px, pz). */
        const Ry = (px, pz, t) => new T.Matrix4().makeTranslation(px, 0, pz)
          .multiply(new T.Matrix4().makeRotationY(t)).multiply(new T.Matrix4().makeTranslation(-px, 0, -pz));
        // Блок: повороты на осях своего ряда левее него. Правый блок сначала сдвинут так, чтобы его торец встал
        // в «a» от оси (на развёртке между рамами зазор по контуру, а в объёме рамы стоят в «a» от оси трубы)
        const chain = (list) => list.reduce((m, i) => m.multiply(Ry(X(LX[i].l), LX[i].z, LX[i].t))
          .multiply(new T.Matrix4().makeTranslation(LX[i].l - LX[i].r, 0, 0)), Ry(0, 0, (B.center * Math.PI) / 180));
        const group = (m) => { const o = new T.Group(); o.matrixAutoUpdate = false; o.matrix.copy(m); root.add(o); return o; };
        const groups = new Map();
        blockOf = (list) => {
          const key = B.keyOf(list);
          if (!groups.has(key)) groups.set(key, group(chain(list)));
          return groups.get(key);
        };
        // Каждая деталь — в блок по центру её габарита
        const parts = root.children.slice(), bb = new T.Box3(), c = new T.Vector3();
        for (const o of parts) {
          bb.setFromObject(o).getCenter(c);
          blockOf(B.chainAt(c.x + W / 2, H / 2 - c.y)).add(o);
        }
        const add = (o, m) => { m.castShadow = m.receiveShadow = true; o.add(m); return m; };
        // Оси — одним куском на высоту ряда (у одинаковых рядов — через все ряды)
        for (const h of B.hinges) {
          const L = LX[h.line.i], j = h.line.j, yc = Y((h.y0 + h.y1) / 2), len = h.y1 - h.y0, t = L.t;
          if (!L.ax) {
            // Соединитель без размеров по каталогу: полуцилиндры по оси закрывают стык повёрнутых рам
            const o = group(chain(h.chain).multiply(Ry(X(L.l), 0, t / 2)));
            const r = Math.hypot(Math.max(j.w, 20) / 2, D / 2) + 1;
            for (const [mat, th0] of [[inMats.v, -Math.PI / 2], [outMats.v, Math.PI / 2]])
              add(o, new T.Mesh(keep(new T.CylinderGeometry(r, r, len, 40, 1, false, th0, Math.PI)), mat)).position.set(X(L.l), yc, 0);
            continue;
          }
          const [, q, p] = L.ax, w = +j.width || +j.size || q + p;
          if (j.kind === 'corner') {
            // Соединительный угол 90°: стойка w×w на оси; рамы прилегают торцами к двум соседним граням (в «a» от оси)
            // Ламинирован снаружи двумя гранями (с улицы: +x и −z этой группы), остальные — как сторона изнутри
            const [mi, mo] = lamMats(j), cm = 'lam' in j && g.film ? [mo.v, mi.v, mi.v, mi.v, mi.v, mo.v] : outMats.v;
            add(blockOf(h.chain), new T.Mesh(keep(new RBG(w, len, w, 2, 2.5)), cm)).position.set(X(L.l), yc, L.z);
            continue;
          }
          // Труба эркера: круглая, Ø w, на оси (в группе, повёрнутой на половину угла). Цвет снаружи — по дуге с улицы
          // от одной рамы до другой, изнутри — по дуге в комнату. Направление на раму в этой группе: правая — t/2,
          // левая — π − t/2 (угол φ: x = cos φ, z = −sin φ; у CylinderGeometry θ = φ + π/2)
          const o = group(chain(h.chain).multiply(Ry(X(L.l), L.z, t / 2)));
          const rt = w / 2;
          const [pi, po] = lamMats(j);
          const pipe=jointProfile(j);
          if(pipe){
            add(o,jointMesh(T,keep,pipe,true,len,pi.v,po.v)).position.set(X(L.l),yc,L.z);
            continue;
          }
          for (const [mat, th0, thL] of [[po.v, t / 2 + Math.PI / 2, Math.PI - t], [pi.v, 1.5 * Math.PI - t / 2, Math.PI + t]])
            add(o, new T.Mesh(keep(new T.CylinderGeometry(rt, rt, len, 64, 1, false, th0, thL)), mat)).position.set(X(L.l), yc, L.z);
          // Пазы трубы под переходники — тонкие тёмные риски вдоль трубы, по две у каждой рамы
          const grooveMat = keep(new T.MeshStandardMaterial({ color: '#3b4046', roughness: 0.8 }));
          for (const base of [t / 2, Math.PI - t / 2]) for (const d of [-0.45, 0.45]) {
            const ang = base + d;
            const gm = new T.Mesh(keep(new T.BoxGeometry(1.6, len, 1.6)), grooveMat);
            gm.position.set(X(L.l) + Math.cos(ang) * (rt - 0.3), yc, L.z - Math.sin(ang) * (rt - 0.3));
            o.add(gm);
          }
        }
        // Переходники (PR 5.022 / 5.015.70): у каждого соединителя-оси (по рядам) от торца рамы до трубы по его высоте,
        // глубина — в пределах трубы
        for (const j of g.connectors || []) {
          if (!j.adapter || !B.isHinge(j)) continue;
          const l = B.lines.find((x) => x.js.includes(j)), L = LX[l.i];
          if (!L.ax || j.kind === 'corner') continue;
          const rt = (+j.width || +j.size || L.ax[1] + L.ax[2]) / 2;
          const t = L.ax[0] - rt + 3, half = Math.min(D / 2 - 3, rt - 5);
          const z0 = Math.max(-D / 2 + 2, L.z - half), z1 = Math.min(D / 2 - 2, L.z + half);
          const left = B.chainAt(j.x - 1, j.y + j.h / 2);
          for (const [o2, x0] of [[blockOf(left), X(j.x)], [blockOf([...left, l.i]), X(j.x + j.w) - t]]) {
            const right=o2!==blockOf(left), section=adapterProfile(j,right);
            if(section){
              const mesh=jointMesh(T,keep,section,true,j.h,inMats.v,outMats.v);
              mesh.position.set(right?X(j.x+j.w)-section.across/2:X(j.x)+section.across/2,Y(j.y+j.h/2),0);
              o2.add(mesh);
              continue;
            }
            const r = rect(x0, Y(j.y), x0 + t, Y(j.y + j.h));
            into = o2;
            slab(r, z0, Math.max(z0 + 1, Math.min(z1, 0)), outMats.v, 1);
            slab(r, Math.max(z0, 0), z1, inMats.v, 1);
            into = root;
          }
        }
        root.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(root), mid = box.getCenter(new T.Vector3());
        focus = { x: mid.x, z: mid.z, w: box.max.x - box.min.x, near: (box.max.z - box.min.z) / 2, side: 0.05 };
      }
      const byPath = new Map(g.cells.map(cell=>[cell.path,cell]));
      const fields=liveCells(g);
      runs=dimensionRuns(fields);
      anchors = fields.map(c=>{
        const cell = byPath.get(c.path);
        const part = cell?.parts?.[c.index], pane = panes.get(part);
        // Локальное начало меша находится в центре видимого заполнения.
        if (pane) return {...c, cx:0, cy:0, w:part.rect.w, h:part.rect.h, matrix:pane.matrixWorld};
        const x=c.x+c.w/2,y=c.y+c.h/2;
        return {...c,cx:X(x),cy:Y(y),matrix:blockOf ? blockOf(B.chainAt(x,y)).matrix : null};
      });
      // Габариты деталей — для места вазы у окна; затем детали с общим материалом — одним мешем
      root.updateMatrixWorld(true);
      const obst = B.any ? [] : root.children.map((o) => new T.Box3().setFromObject(o));
      mergeStatic(root);

      /**
       * Плоское изделие в стене дома. Из комнаты — как на фото: стена с глубокими откосами (тот же откос, что и обычно),
       * угол комнаты слева, дубовый пол, дубовый подоконник с вазой (если в заказе подоконник — он, ПВХ; у двери
       * подоконника нет, ваза на полу), берёзы за окном, солнце с улицы сквозь стекло и тёплые пятна света сквозь листву.
       * С улицы — фасад (во все стороны и до земли), отлив, небо; сквозь стекло видна комната.
       * Стены — с запасом на любой допустимый ракурс (см. frame, roomLimits).
       */
      function interiorRoom({ WALL, wz0, wz1, ox, oy, wallMat, facadeMat, sillMat, obst }) {
        const tan = Math.tan((camera.fov * Math.PI) / 360), tY = -H * 0.04;
        const cornerGap = Math.min(900, Math.max(450, 0.4 * W));
        const xs = -W / 2 - cornerGap;                       // лицо боковой стены (угол комнаты слева)
        const bands = openingBands(g);
        const floorStand = atFloor(g,props.tree);
        const yF = floorStand ? -H / 2 : -oy - 850;          // пол: по низу рамы, у окна — 85 см под проёмом
        // Камера: в кадре окно с углом комнаты и вазой, по высоте — с местом под размеры и подоконник
        const needW = W + Math.max(W*0.22,150), needH = H * 1.32 + Math.max(0,1000-H)*0.21;
        const fit = (a) => Math.max(needW / Math.max(0.23, a), needH) / (2 * tan) + wz1 * 0.78;
        const rMax = 1.6 * fit(0.6);                         // дальше камера не отъедет ни при какой пропорции экрана

        // Стена дома с проёмом: из комнаты — штукатурка, с улицы — фасад (во все стороны дальше камеры и до земли);
        // боковая стена (угол комнаты слева), дальняя стена напротив окна (видна с улицы сквозь стекло), пол
        const margin = Math.max(1500, 1.2 * Math.max(W, H), rMax + 300);
        const xL = -ox - margin, xR = ox + margin, yT = oy + margin, yB = yF - 40 - margin;
        const deep = Math.max(3000, rMax + 1500);            // боковая стена и пол — в комнату дальше камеры
        const box = (x0, y0, x1, y1, z0, z1, mat) => {
          const m = new T.Mesh(keep(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)), mat);
          m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
          m.castShadow = m.receiveShadow = true;
          root.add(m);
          return m;
        };
        // Стена — одним телом с проёмом (без стыков кусков: сбоку сквозь щели на стыках не видно неба): с улицы — фасад,
        // в комнату и откосы — штукатурка. Низ проёма у двери — под полом
        const yO = floorStand ? yF - 30 : -oy;
        const wsh = new T.Shape([new T.Vector2(xL, yB), new T.Vector2(xR, yB), new T.Vector2(xR, yT), new T.Vector2(xL, yT)]);
        const edgeX = x => x===0 ? -ox : x===g.width ? ox : X(x);
        const bottomY = b => b.bottom===g.height ? yO : Y(b.bottom);
        const contour = [];
        const edge = (x,y) => contour.push(new T.Vector2(edgeX(x),y));
        // Один замкнутый ступенчатый вырез. Доборы по периметру входят в проём.
        for (const b of bands) {
          const y = b.top===0 ? oy : Y(b.top);
          edge(b.l,y); edge(b.r,y);
        }
        for (const b of [...bands].reverse()) {
          edge(b.r,bottomY(b)); edge(b.l,bottomY(b));
        }
        wsh.holes.push(new T.Path(contour.length ? contour : [new T.Vector2(-ox, yO), new T.Vector2(-ox, oy), new T.Vector2(ox, oy), new T.Vector2(ox, yO)]));
        const wg = keep(new T.ExtrudeGeometry(wsh, { depth: wz1 - wz0, bevelEnabled: false, curveSegments: 1 }));
        const lid = wg.groups[0].count / 2;                 // крышки: сначала нижняя (улица), затем верхняя (комната)
        const sideStart = wg.groups[1].start;
        wg.clearGroups();
        wg.addGroup(0, lid, 0);
        wg.addGroup(lid, lid, 1);
        wg.addGroup(sideStart, wg.attributes.position.count - sideStart, 1);
        const reveal = keep(wallMat.clone());
        const patchLight = finishRoom(T,reveal,getDecor().cookie.texture,ox,oy,wz1,wz1-D/2,!floorStand && !bands.length);
        const wallBody = new T.Mesh(wg, [facadeMat, reveal]);
        wallBody.position.z = wz0;
        wallBody.castShadow = wallBody.receiveShadow = true;
        root.add(wallBody);
        // Боковая и дальняя стены — от комнатной плоскости стены дома (с фасадом не совпадают — без мерцания),
        // заходят друг в друга (без щели в углу)
        const sideWall = box(xs - 150, yF - 40, xs, yT, wz1 - 2, wz1 + deep + 100, wallMat);
        const farWall = box(xs - 150, yF - 40, xR, yT, wz1 + deep, wz1 + deep + 150, wallMat);
        sideWall.userData.own = farWall.userData.own = true;   // не сливать: прячутся, когда камера за ними
        // Улица у алюминиевого изделия — фасад магазина / офиса: кассеты, вывеска, цоколь, тротуар, кадки с зеленью
        const style = FACADES.some((f) => f.id === facade.value && f.id !== 'auto') ? facade.value : g.material === 'alu' ? 'shop' : 'house';
        {
          let seed = 7;
          const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          // Зелень — из множества мелких «комков» хвои / листвы (один InstancedMesh на дерево, у каждого комка свой тон):
          // туя — узкая колонна, плотная и чуть неровная; лиственное дерево — ствол и раскидистая крона
          const leafGeo = keep(new T.IcosahedronGeometry(1, 0));
          const leafMat = keep(new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }));
          const bark = keep(new T.MeshStandardMaterial({ color: '#5a4334', roughness: 1 }));
          const tint = new T.Color(), cDark = new T.Color(), cLight = new T.Color(), mtx = new T.Matrix4(), q4 = new T.Quaternion(), eul = new T.Euler(), v3 = new T.Vector3(), sc3 = new T.Vector3();
          const blobs = (n, place, c0, c1) => {
            const im = new T.InstancedMesh(leafGeo, leafMat, n);
            cDark.set(c0); cLight.set(c1);
            for (let k = 0; k < n; k++) {
              const b = place(k / n);                         // { x, y, z, r, sy, t } — центр, радиус, вытянутость, доля света 0…1
              eul.set(rnd() * 3, rnd() * 3, rnd() * 3);
              mtx.compose(v3.set(b.x, b.y, b.z), q4.setFromEuler(eul), sc3.set(b.r, b.r * (b.sy || 1), b.r));
              im.setMatrixAt(k, mtx);
              im.setColorAt(k, tint.copy(cDark).lerp(cLight, Math.max(0, Math.min(1, b.t + (rnd() - 0.5) * 0.35))));
            }
            im.instanceMatrix.needsUpdate = true;
            if (im.instanceColor) im.instanceColor.needsUpdate = true;
            im.castShadow = true;
            root.add(im);
          };
          const thuja = (x, z, y0, h) => {
            const R = h * 0.15;
            const trunk = new T.Mesh(keep(new T.CylinderGeometry(R * 0.14, R * 0.18, h * 0.1, 8)), bark);
            trunk.position.set(x, y0 + h * 0.05, z);
            root.add(trunk);
            // профиль колонны: у земли чуть уже, шире всего на четверти высоты, кверху сходит в острую макушку
            const prof = (t) => (t < 0.22 ? 0.62 + 0.38 * (t / 0.22) : Math.pow(1 - (t - 0.22) / 0.78, 0.75));
            blobs(520, () => {
              const t = Math.pow(rnd(), 0.8), a = rnd() * Math.PI * 2, rr = R * prof(t) * (0.45 + 0.55 * Math.sqrt(rnd()));
              return { x: x + Math.cos(a) * rr, y: y0 + h * (0.06 + 0.93 * t), z: z + Math.sin(a) * rr, r: h * (0.017 + 0.014 * rnd()) * (1 - 0.4 * t), sy: 2.1,
                t: 0.25 + 0.5 * t + 0.3 * (rr / (R || 1)) };
            }, '#12301a', '#3f7d3c');
          };
          const leafy = (x, z, y0, h) => {
            const trunk = new T.Mesh(keep(new T.CylinderGeometry(h * 0.022, h * 0.035, h * 0.5, 9)), bark);
            trunk.position.set(x, y0 + h * 0.25, z);
            trunk.castShadow = true;
            root.add(trunk);
            const R = h * 0.3, cy = y0 + h * 0.68;
            blobs(420, () => {
              // точки в приплюснутом шаре кроны, гуще к поверхности; нижняя половина темнее (тень)
              const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, k = Math.sqrt(1 - u * u), d = R * (0.55 + 0.45 * Math.cbrt(rnd()));
              return { x: x + Math.cos(a) * k * d, y: cy + u * d * 0.82, z: z + Math.sin(a) * k * d, r: h * (0.028 + 0.02 * rnd()), sy: 0.8, t: 0.35 + 0.4 * u + 0.2 * rnd() };
            }, '#1f4a24', '#6aa145');
          };
          const cv = (w, h, draw) => {
            const cn = document.createElement('canvas');
            cn.width = w; cn.height = h;
            draw(cn.getContext('2d'));
            const tx = keep(new T.CanvasTexture(cn));
            tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
            return tx;
          };
          if (style === 'shop') {
          const cas = cv(256, 128, (x) => { x.fillStyle = '#bfc5ca'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#6f777e'; x.lineWidth = 5; x.strokeRect(2.5, 2.5, 251, 123); });
          cas.wrapS = cas.wrapT = T.RepeatWrapping;
          cas.repeat.set(1 / 1200, 1 / 600);                  // кассеты 1200 × 600 мм (UV крышки стены — в мм)
          facadeMat.map = cas; facadeMat.color.set('#ffffff'); facadeMat.roughness = 0.55; facadeMat.metalness = 0.2; facadeMat.needsUpdate = true;
          }
          const dark = keep(new T.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.6, metalness: 0.3 }));
          if (style === 'shop') {
          const sw = Math.min(xR - xL - 200, W + 700), sh = Math.max(380, Math.min(600, H * 0.2)), sy = oy + 360;
          if (yT - sy > sh + 100) {
            box(-sw / 2, sy, sw / 2, sy + sh, wz0 - 110, wz0, dark);
            const hasDoor = (g.cells || []).some((c) => String(c.type || '').startsWith('door'));
            const txt = cv(1024, 256, (x) => {
              x.fillStyle = '#2b2f33'; x.fillRect(0, 0, 1024, 256);
              x.fillStyle = '#f4f1e8'; x.font = '600 150px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
              x.fillText(hasDoor ? 'МАГАЗИН' : 'ОФИС', 512, 134);
            });
            const tw = Math.min(sw - 200, sh * 3.6);
            const tm = new T.Mesh(keep(new T.PlaneGeometry(tw, tw / 4)), keep(new T.MeshBasicMaterial({ map: txt })));
            tm.rotation.y = Math.PI;
            tm.position.set(0, sy + sh / 2, wz0 - 111.5);
            root.add(tm);
          }
          }
          if (style === 'house' || style === 'flat' || style === 'garden') {
            let tex;
            if (style === 'house') {          // кирпич 250 × 75 мм со швом, перевязка в полкирпича
              tex = cv(1024, 600, (x) => {     // 1000 × 600 мм: 4 кирпича × 8 рядов, у каждого свой тон
                x.fillStyle = '#c4bdb0'; x.fillRect(0, 0, 1024, 600);
                const tones = ['#9a5a48', '#8f5242', '#a3604c', '#87493a', '#96553f', '#a86a55', '#7f4636', '#9c6450'];
                for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
                  const bx = c * 256 + (r % 2 ? 128 : 0) + 5, by = r * 75 + 5;
                  x.fillStyle = tones[Math.floor(rnd() * tones.length)]; x.fillRect(bx, by, 246, 65);
                  x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(bx, by, 246, 5);        // свет на верхней кромке
                  x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(bx, by + 60, 246, 5);          // тень у нижней
                  for (let k = 0; k < 26; k++) { x.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,235,215,.10)'; x.fillRect(bx + rnd() * 240, by + rnd() * 60, 2 + rnd() * 5, 2 + rnd() * 3); }
                }
              });
              tex.repeat.set(1 / 1000, 1 / 600);
              Object.assign(facadeMat, { roughness: 0.92, metalness: 0 });
            } else if (style === 'flat') {    // панельный дом: панели 3000 × 2800 мм, швы
              tex = cv(256, 256, (x) => { x.fillStyle = '#d9d6cf'; x.fillRect(0, 0, 256, 256); for (let k = 0; k < 900; k++) { x.fillStyle = rnd() < 0.5 ? 'rgba(90,85,78,.16)' : 'rgba(255,255,255,.22)'; x.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5); } x.strokeStyle = '#8e8b85'; x.lineWidth = 4; x.strokeRect(0, 0, 256, 256); x.strokeStyle = '#eeece7'; x.lineWidth = 2; x.strokeRect(5, 5, 246, 246); });
              tex.repeat.set(1 / 3000, 1 / 2800);
              Object.assign(facadeMat, { roughness: 0.9, metalness: 0 });
            } else {                          // зимний сад: остекление в тёмном переплёте, ячейка 900 × 1500 мм
              tex = cv(128, 256, (x) => {
                const gr = x.createLinearGradient(0, 0, 128, 256);
                gr.addColorStop(0, '#cfe6f2'); gr.addColorStop(0.5, '#9cc6dc'); gr.addColorStop(1, '#7fb0cb');
                x.fillStyle = gr; x.fillRect(0, 0, 128, 256);
                x.strokeStyle = '#2f3438'; x.lineWidth = 12; x.strokeRect(0, 0, 128, 256);
              });
              tex.repeat.set(1 / 900, 1 / 1500);
              Object.assign(facadeMat, { roughness: 0.18, metalness: 0.35 });
            }
            tex.wrapS = tex.wrapT = T.RepeatWrapping;
            facadeMat.map = tex; facadeMat.color.set('#ffffff'); facadeMat.needsUpdate = true;
            // Обрамление проёма: у дома — белый наличник, у квартиры — светлый откос, у зимнего сада — тёмная рама
            const trim = keep(new T.MeshStandardMaterial({ color: style === 'garden' ? '#2f3438' : style === 'house' ? '#f4f2ec' : '#e9e6df', roughness: 0.7 }));
            const tb = style === 'flat' ? 60 : 110, tz = wz0 - (style === 'flat' ? 12 : 28), yb = floorStand ? yF : -oy - tb;
            box(-ox - tb, yb, -ox, oy + tb, tz, wz0, trim);
            box(ox, yb, ox + tb, oy + tb, tz, wz0, trim);
            box(-ox, oy, ox, oy + tb, tz, wz0, trim);
            if (!floorStand) box(-ox, -oy - tb, ox, -oy, tz, wz0, trim);
            if (style !== 'flat') {
              const gy = floorStand ? yF - 2 : yF - 250;      // земля с улицы: у двери — у порога, у окна — ниже пола комнаты
              if (!floorStand) {
                const lawn = cv(256, 256, (x) => {
                  x.fillStyle = '#6f9a4a'; x.fillRect(0, 0, 256, 256);
                  for (let k = 0; k < 1400; k++) { x.fillStyle = ['#5f8a3c', '#7fab55', '#8fb863', '#587f37'][Math.floor(rnd() * 4)]; x.fillRect(rnd() * 256, rnd() * 256, 2, 5); }
                });
                lawn.wrapS = lawn.wrapT = T.RepeatWrapping;
                lawn.repeat.set((xR - xL) / 1500, 4);
                const gm = new T.Mesh(keep(new T.PlaneGeometry(xR - xL, 6000)), keep(new T.MeshStandardMaterial({ map: lawn, roughness: 1 })));
                gm.rotation.x = -Math.PI / 2;
                gm.position.set((xL + xR) / 2, gy, wz0 - 3000);
                gm.receiveShadow = true;
                root.add(gm);
              }
              for (const sx of [-1, 1]) {
                const px = sx * (ox + 780);
                if (Math.abs(px) + 350 > xR) continue;
                thuja(px, wz0 - 480, gy, Math.max(1500, Math.min(2300, (oy - gy) * 0.62)));
                if (Math.abs(px) + 1150 < xR) thuja(px + sx * 720, wz0 - 640, gy, 1250);
                if (sx > 0 && style === 'house' && Math.abs(px) + 1900 < xR) leafy(px + 1500, wz0 - 1500, gy, 4200);
              }
            }
            if (style === 'house' && floorStand && yT - oy > 500) {     // козырёк над дверью
              const roofM = keep(new T.MeshStandardMaterial({ color: '#4a3b33', roughness: 0.8 }));
              box(-ox - 260, oy + tb + 60, ox + 260, oy + tb + 110, wz0 - 900, wz0, roofM);
              for (const sx of [-1, 1]) box(sx * (ox + 200) - 25, oy + tb - 240, sx * (ox + 200) + 25, oy + tb + 60, wz0 - 60, wz0, roofM);
            }
            // Дом, окно: цветочный ящик под проёмом
            if (style === 'house' && !floorStand && !g.drip) {
              const wood = keep(new T.MeshStandardMaterial({ color: '#6b4a32', roughness: 0.85 }));
              const leaf = keep(new T.MeshStandardMaterial({ color: '#4f8a3c', roughness: 0.9 }));
              const bw = Math.min(W * 0.8, 1600);
              box(-bw / 2, -oy - tb - 190, bw / 2, -oy - tb - 10, wz0 - 210, wz0 - 20, wood);
              for (let n = Math.max(3, Math.round(bw / 260)), q = 0; q < n; q++) {
                const b = new T.Mesh(keep(new T.SphereGeometry(105, 14, 10)), leaf);
                b.position.set(-bw / 2 + (q + 0.5) * bw / n, -oy - tb + 40, wz0 - 115);
                b.castShadow = true;
                root.add(b);
              }
            }
          }
          if (floorStand && style !== 'plain') {
            const stone = keep(new T.MeshStandardMaterial({ color: '#5a5e62', roughness: 0.85 }));
            box(xL, yF - 40, -ox - 12, yF + 350, wz0 - 35, wz0, stone);
            box(ox + 12, yF - 40, xR, yF + 350, wz0 - 35, wz0, stone);
            const pav = cv(256, 256, (x) => {
              x.fillStyle = '#b9b6b0'; x.fillRect(0, 0, 256, 256);
              x.strokeStyle = '#8f8b84'; x.lineWidth = 3;
              for (let i = 0; i <= 2; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 256); x.moveTo(0, i * 128); x.lineTo(256, i * 128); x.stroke(); }
            });
            pav.wrapS = pav.wrapT = T.RepeatWrapping;
            const pd = 4500;
            pav.repeat.set((xR - xL) / 800, pd / 800);
            const pm = new T.Mesh(keep(new T.PlaneGeometry(xR - xL, pd)), keep(new T.MeshStandardMaterial({ map: pav, roughness: 0.95 })));
            pm.rotation.x = -Math.PI / 2;
            pm.position.set((xL + xR) / 2, yF - 2, wz0 - pd / 2);
            pm.receiveShadow = true;
            root.add(pm);
            const green = keep(new T.MeshStandardMaterial({ color: '#4f7a3a', roughness: 0.9 }));
            for (const sx of [-1, 1]) {
              const px = sx * (ox + 520);
              if (Math.abs(px) + 260 > xR) continue;
              if (style !== 'shop') continue;               // кадки — у магазина; у дома и сада туи растут в земле
              box(px - 220, yF, px + 220, yF + 480, wz0 - 620, wz0 - 180, dark);
              thuja(px, wz0 - 400, yF + 430, 1500);
            }
          }
        }
        // Монтажный шов 10 мм между рамой и откосом заделан — сквозь щель не видно улицу
        ring({ x: -E.l - 10, y: -E.t - 10, w: W + 20, h: H + 20 }, 10, -D / 2 + 1, D / 2 - 3, { h: wallMat, v: wallMat }, 0);

        // Дубовый пол; подоконник: ПВХ из заказа, иначе дубовый (у двери — нет). Текстуры дуба — одни на пол и подоконник
        const oakTex = getDecor().oak, tw = oakTex.tileW || 1000, th = oakTex.tileH || 250;
        oakTex.map.repeat.set(1, 1);                         // UV — уже в долях плитки (mmUV)
        oakTex.bumpMap?.repeat.set(1, 1);
        const oakMats = [];
        const oak = (roughness, clearcoat) => {
          const m = keep(new T.MeshPhysicalMaterial({
            map: oakTex.map, bumpMap: oakTex.bumpMap || null, bumpScale: 0.02, roughness, clearcoat, clearcoatRoughness: 0.35,
          }));
          oakMats.push(m);
          return m;
        };
        // Пол — от комнатной плоскости стены (у двери — сквозь проём, порогом; торец с улицы — чуть глубже фасада)
        const fz0 = floorStand ? wz0 + 0.5 : wz1 - 2, fx0 = xs - 50, fx1 = xR - 1, fz1 = wz1 + deep + 50;   // в стены — внахлёст
        const floor = new T.Mesh(mmUV(keep(new T.BoxGeometry(fx1 - fx0, 30, fz1 - fz0)), tw, th), oak(0.5, 0.15));
        floor.position.set((fx0 + fx1) / 2, yF - 15, (fz0 + fz1) / 2);
        floor.receiveShadow = true;
        root.add(floor);
        const vase = getDecor().vase;
        vase.group.removeFromParent();                       // с прошлой сборки — в исходное положение
        vase.group.position.set(0, 0, 0);
        vase.group.rotation.set(0, 0, 0);
        vase.group.scale.setScalar(1);
        vase.group.visible = true;
        const s0 = Math.min(1.15, Math.max(0.75, H / 1400), (H - 80) / (vase.height || 530)), rs = (vase.radius || 80) * s0;
        let x0 = -Infinity, front = wz1;                     // подоконник: левый край, передняя кромка (нет — ваза на полу)
        // Подоконник заканчивается у двери. Под короткой дверью остаётся основание до пола.
        for (const b of bands) {
          const y = bottomY(b);
          if (b.bottom===g.height || y-yF < 180 || b.r-b.l < 80) continue;
          const z = D/2 - 10, dep = Math.max(wz1-z+30, g.sill && +g.sill_depth || wz1-z+120);
          box(edgeX(b.l), y-24, edgeX(b.r), y, z, z+dep, sillMat);
        }
        if (!floorStand && g.sill && +g.sill_depth > 0) {
          const dep = Math.max(120, +g.sill_depth);
          x0 = -W / 2 - 80;
          const m = new T.Mesh(keep(new RBG(W + 160, 22, dep, 3, 4)), sillMat);
          m.position.set(0, -H / 2 - 11, D / 2 - 10 + dep / 2);
          m.castShadow = m.receiveShadow = true;
          root.add(m);
          front = D / 2 - 10 + dep;
        } else if (!floorStand) {
          // Белый демонстрационный подоконник. Для изделия с подоконником используем параметры заказа.
          const ahead = Math.max(48,Math.min(92,H*0.06)), x1 = ox + 53;
          x0 = Math.max(-ox - 53, xs);
          const dep = wz1 + ahead - (D / 2 - 10);
          const m = new T.Mesh(keep(new RBG(x1 - x0, 29, dep, 3, 4)), sillMat);
          m.position.set((x0 + x1) / 2, -H / 2 - 14.5, D / 2 - 10 + dep / 2);
          m.castShadow = m.receiveShadow = true;
          root.add(m);
          front = wz1 + ahead;
        }

        // Шторы — два полотна льна по бокам проёма на карнизе над ним: на стене, изделие и размеры не закрывают.
        // У окна — до пола перед подоконником, у двери / балконного блока — до пола у стены (ваза — перед шторой).
        // Складки — волной: у карниза мельче, книзу глубже и чуть шире. Ткань — раз за открытие (освобождается с декором)
        const cloth = (getDecor().curtain ||= curtainMaps(T));
        const cGap = Math.max(105, Math.min(365, W * 0.21));                       // от проёма до шторы
        const cW = Math.max(160, Math.min(cornerGap - 100 - cGap, Math.max(260, Math.min(560, 0.3 * W))));   // полотно в сборке
        const cA0 = 14, cA1 = 34;                                        // глубина складок: у карниза, у пола
        const cZ = Math.max(wz1 + 18, front) + 30 + cA1;                 // ось карниза: шторы не касаются подоконника и плинтуса
        // Ось карниза — выше подписи ширины (она ~45 px над проёмом): по масштабу исходного кадра; низ шторы — над полом
        const pxMm = (vh || 600) / (2 * tan * Math.max(500, 1.15 * fit(camera.aspect) - wz1));
        const cTop = oy + Math.max(310, 0.29*H, 56 / pxMm + 20), cBot = yF + 12;   // не выше полвысоты окна
        const cFront = cZ + cA1 * 1.25;                                  // передний край складок
        const cX = ox + cGap + cW * 1.12 + 80;                           // правее — комната свободна (свет, тень)
        {
          const nF = Math.max(2, Math.round(cW / 104)), nu = nF * 24, nv = 32, hang = cTop - 30 - cBot;
          const pos = [], uv = [], idx = [], tone = [];
          for (const sg of [-1, 1]) {
            const b0 = pos.length / 3, ph = sg > 0 ? 0.7 : 2.1;
            for (let j = 0; j <= nv; j++) {
              const v = j / nv, y = cTop - 30 - v * hang, amp = cA0 + (cA1 - cA0) * Math.pow(v, 0.8), spread = 1 + 0.12 * Math.pow(v, 1.5);
              for (let i = 0; i <= nu; i++) {
                const u = i / nu, th = 2 * Math.PI * nF * u + ph + 0.54*Math.sin(8*u+ph+v);
                const fall = 0.6*v*Math.sin(3.1*u+ph);
                const light = .68+.24*Math.sin(th+fall)+.08*Math.cos(2*th+fall)+.14*(1-u);
                tone.push(light,light*.99,light*.98);
                // Складки неровные: вторая гармоника и лёгкий сдвиг книзу
                const dz = amp * (Math.sin(th + 0.6 * v * Math.sin(3.1 * u + ph)) + 0.22 * Math.sin(2 * th + 1.7 + 2 * v));
                pos.push(sg * (ox + cGap + u * cW * spread + 13*Math.sin(v*4+ph)*v), y, cZ + dz);
                uv.push((u * cW * 1.7) / cloth.tile, (cTop - y) / cloth.tile);
              }
            }
            for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
              const a = b0 + j * (nu + 1) + i, c = a + nu + 1;
              idx.push(a, c, a + 1, a + 1, c, c + 1);
            }
          }
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
          geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
          geo.setIndex(idx);
          geo.setAttribute('color',new T.Float32BufferAttribute(tone,3));
          geo.computeVertexNormals();
          const linen = keep(new T.MeshPhysicalMaterial({
            map: cloth.map, vertexColors:true, side: T.DoubleSide, roughness: 0.92, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new T.Color('#efd9bb'),
            envMapIntensity: 0.3,                                        // как у стен: белое окружение не выбеливает лён
          }));
          const drape = new T.Mesh(keep(geo), linen);
          drape.castShadow = drape.receiveShadow = true;
          root.add(drape);
          // Лёгкая вуаль на внутренней дорожке, со своей частотой складок и подшитым краем.
          // Запас по краям оставляет видимыми раму и ручки. Один меш для обоих полотен.
          const gauze = new T.PlaneGeometry(1,1,64,28), panels=[];
          for (const sg of [-1,1]) {
            const panel=gauze.clone(), p=panel.attributes.position, colors=[];
            const width=Math.min(204,cGap*.47+32), ph=sg<0 ? .35 : 1.94;
            for(let i=0;i<p.count;i++){
              const u=p.getX(i)+.5, v=.5-p.getY(i);
              const ripple=12.8*u+ph+.42*Math.cos(6*u+ph+v*2)+.53*v;
              const offset=(.64+.36*v)*Math.sin(ripple);
              const hem=u<.07||v>.98;
              const x=ox+cGap+29-width*(1-u)*(.91+.09*v)+v*11*Math.sin(4*v+ph);
              p.setXYZ(i,sg*x,cTop-32-v*(hang-14),cZ-73+offset*17);
              const a=.84+.13*offset+.06*Math.sin(ripple*2.0);
              colors.push(a,a*.976,a*.932,hem ? .86:.65+.12*Math.cos(ripple));
            }
            panel.setAttribute('color', new T.Float32BufferAttribute(colors,4));
            panel.computeVertexNormals();
            panels.push(panel);
          }
          const voile=keep(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
            transparent:true,depthWrite:false,roughness:.94,envMapIntensity:.47,emissive:0x534f49}));
          voile.forceSinglePass=true;
          const sheer=new T.Mesh(keep(mergeGeos(panels,false)),voile);
          sheer.receiveShadow=true;
          root.add(sheer);
          gauze.dispose(); panels.forEach(p=>p.dispose());
          // Карниз: штанга, кольца, кронштейны с розетками, наконечники — одним мешем (матовая бронза)
          const parts = [], hx = ox + cGap + cW + 40;
          const put = (g0, x, y, z) => parts.push(g0.translate(x, y, z));
          // Два боковых карниза. У широкого окна в портретном кадре середина стены свободна.
          const inner=ox+cGap-32;
          for(const sg of [-1,1]){
            put(new T.CylinderGeometry(9,9,hx-inner,20).rotateZ(Math.PI/2),sg*(hx+inner)/2,cTop,cZ);
            put(new T.SphereGeometry(13,16,10),sg*(inner-7),cTop,cZ);
          }
          for (const sx of [-1,1]) for (const bx of [sx*(hx-25),sx*(inner+21)]) {
            put(new T.CylinderGeometry(6, 8, cZ - wz1, 12).rotateX(Math.PI / 2), bx, cTop, (wz1 + cZ) / 2);
            put(new T.CylinderGeometry(24, 24, 8, 20).rotateX(Math.PI / 2), bx, cTop, wz1 + 4);
          }
          for (const sx of [-1, 1]) {
            put(new T.SphereGeometry(17, 20, 12), sx * (hx + 14), cTop, cZ);
            for (let i = 0; i <= nF; i++) put(new T.TorusGeometry(15, 2.4, 8, 20).rotateY(Math.PI / 2), sx * (ox + cGap + (i / nF) * cW), cTop - 12, cZ);
          }
          const bronze = keep(new T.MeshStandardMaterial({ color: '#4d4034', metalness: 0.6, roughness: 0.42, envMapIntensity: 0.6 }));
          const hw = new T.Mesh(keep(mergeGeos(parts, false)), bronze);
          for (const p of parts) p.dispose();
          hw.castShadow = hw.receiveShadow = true;
          root.add(hw);
          // Плинтус — по стене с окном (у двери — по бокам проёма) и по боковой стене, одним мешем
          const sk = [], skH = 80, skT = 16;
          const run = (x0, x1) => sk.push(new T.BoxGeometry(x1 - x0, skH, skT).translate((x0 + x1) / 2, yF + skH / 2, wz1 + skT / 2));
          if (floorStand) { run(xs, -ox); run(ox, xR); } else run(xs, xR);
          sk.push(new T.BoxGeometry(skT, skH, deep).translate(xs + skT / 2, yF + skH / 2, wz1 + deep / 2));
          const skirt = new T.Mesh(keep(mergeGeos(sk, false)), keep(new T.MeshStandardMaterial({ color: '#f2eee7', roughness: 0.45 })));
          for (const p of sk) p.dispose();
          skirt.receiveShadow = true;
          root.add(skirt);
        }

        // Ваза с веткой — на подоконнике в проёме у левого откоса, перед нижним левым углом окна: правее линии высоты
        // и ниже линии ширины (что левее и выше проёма — закрывает стена). Поворот и размер — чтобы ветка не уходила
        // в стекло, створку, ручку и откосы; у двери — на полу справа от проёма. Не помещается — меньше, тесно — без вазы
        const pts = vasePoints(vase);
        const zNeed = (x, y) => {                            // ближе к комнате, чем изделие и откосы в этой точке
          if (x < -ox + 2 || x > ox - 2 || y > oy - 30) return wz1 + 6;
          let z = -Infinity;
          for (const b of obst) if (x > b.min.x - 4 && x < b.max.x + 4 && y > b.min.y - 4 && y < b.max.y + 4) z = Math.max(z, b.max.z + 6);
          return z;
        };
        let best = null;
        for (let k = 0; k < 8; k++) for (const s of [s0, s0 * 0.86, s0 * 0.74]) {
          if (s < 0.55) continue;
          const c = Math.cos((k * Math.PI) / 4), sn = Math.sin((k * Math.PI) / 4), r = (vase.radius || 80) * s;
          const q = pts.map((p) => [s * (p.x * c + p.z * sn), s * p.y, s * (p.z * c - p.x * sn)]);
          let minX = Infinity, maxX = -Infinity, maxZ = -Infinity;
          for (const [px, , pz] of q) { minX = Math.min(minX, px); maxX = Math.max(maxX, px); maxZ = Math.max(maxZ, pz); }
          let x, z, cost;
          if (!floorStand) {
            x = -ox + 9 - minX;
            z = D / 2 - 10 + r + 4;
            for (const [px, py, pz] of q) z = Math.max(z, zNeed(x + px, -H / 2 + py) - pz);
            if (z + r > front - 8) continue;                 // ваза — целиком на подоконнике
            cost = Math.max(0, z + maxZ - wz1) + 0.5 * (z - D / 2) + 0.1 * (maxX - minX) + 500 * (s0 - s);
          } else {
            x = ox + 40 - minX;
            z = wz1 + r + 40;
            for (const [, , pz] of q) z = Math.max(z, wz1 + 10 - pz, cFront + 15 - pz);   // перед шторой
            cost = z + maxZ - wz1 + 0.2 * (maxX - minX) + 500 * (s0 - s);
          }
          if (!best || cost < best.cost) best = { k, s, x, z, cost };
        }
        if (best) {
          vase.group.rotation.y = (best.k * Math.PI) / 4;
          vase.group.scale.setScalar(best.s);
          vase.group.position.set(best.x, floorStand ? yF : -H / 2, best.z);
          root.add(vase.group);
        }

        // Берёзы в 3 м за окном — видны только из комнаты (с улицы скрыты: закрыли бы вид). Плоскость — чтобы проём был
        // заполнен из любой точки комнаты; масштаб берёз — по тому, что видно сквозь окно из исходной точки. Картинка
        // натянута «по углу» от окна: сбоку сквозь стекло не сжимается в полосы; за краями — зеркально (у шва стволов
        // нет), выше и ниже — ровные небо и зелень (крайние строки картинки однотонны)
        const view = getDecor().view;
        const L = 3000, zB = wz0 - L, tube = [(2 * ox) / WALL, (2 * oy) / WALL];
        const reach = (half, c, dz, k) => Math.max(0, Math.min((half + c) / dz, k)) * L;
        const span = (C, acc) => {
          const dz = C.z - wz0;
          acc.l = Math.min(acc.l, -ox - reach(ox, C.x, dz, tube[0]));
          acc.r = Math.max(acc.r, ox + reach(ox, -C.x, dz, tube[0]));
          acc.b = Math.min(acc.b, -oy - reach(oy, C.y, dz, tube[1]));
          acc.t = Math.max(acc.t, oy + reach(oy, -C.y, dz, tube[1]));
          return acc;
        };
        const area = () => ({ l: Infinity, r: -Infinity, b: Infinity, t: -Infinity });
        const d0 = fit(camera.aspect), dLo = fit(100);
        const seen = span(new T.Vector3(0, tY, d0), area());
        const all = area(), C = new T.Vector3();
        for (const r of [0.45 * dLo, dLo, 1.6 * dLo, (0.45 * rMax) / 1.6, rMax])
          for (const azi of [-0.6, -0.3, 0, 0.3, 0.6, 0.9, 1.2, 1.45])
            for (const ph of [0.32, 0.47, 0.62]) {
              C.setFromSphericalCoords(r, ph * Math.PI, azi);
              C.y += tY;
              C.x = Math.max(C.x, xs + 220);                 // за боковую стену и под пол камера не заходит
              C.y = Math.max(C.y, yF + 300);
              C.z = Math.max(C.z, wz1 + CLR);                // и в толщу стены
              span(C, all);
            }
        const tex = view.texture, ta = view.aspect || tex.image.width / tex.image.height;   // все виды — одного размера
        const sw = seen.r - seen.l, sh = seen.t - seen.b;
        const TW = Math.max(2 * sw, 1.5 * sh * ta), TH = TW / ta;                 // размер картинки в мм (у окна)
        const tcx = (seen.l + seen.r) / 2, tcy = (seen.b + seen.t) / 2 + 0.1 * sh;   // центр картинки — чуть выше окна
        const PW = (all.r - all.l) * 1.08 + 200, PH = (all.t - all.b) * 1.08 + 200;
        const pcx = (all.l + all.r) / 2, pcy = (all.b + all.t) / 2;
        // UV «по углу» из проёма: у центра — как плоская картинка TW × TH, к краям — плотнее, как сжимает наклон
        const pg = keep(new T.PlaneGeometry(PW, PH, 48, 24)), pp = pg.attributes.position, puv = pg.attributes.uv;
        const ang = (v, c, size) => 0.5 + ((Math.atan(v / L) - Math.atan(c / L)) * L) / size;
        for (let i = 0; i < pp.count; i++) puv.setXY(i, ang(pp.getX(i) + pcx, tcx, TW), ang(pp.getY(i) + pcy, tcy, TH));
        const bg = new T.Mesh(pg, keep(new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: new T.Color(1.08, 1.08, 1.08) })));
        bg.position.set(pcx, pcy, zB);
        root.add(bg);

        // Отлив (если в заказе) — с улицы под рамой, с уклоном наружу и капельником
        let zOut = wz0;
        if (g.drip && !floorStand) {
          const dep = Math.max(60, +g.drip_depth || 150);
          const dm = keep(new T.MeshPhysicalMaterial({ color: g.acc?.drip || '#eef0f2', metalness: 0.3, roughness: 0.35, clearcoat: 0.4 }));
          const grp = new T.Group();
          const plate = new T.Mesh(keep(new RBG(2 * ox - 4, 2, dep, 1, 0.8)), dm);
          plate.position.z = -dep / 2;
          const lip = new T.Mesh(keep(new RBG(2 * ox - 4, 16, 2, 1, 0.8)), dm);
          lip.position.set(0, -7, -dep + 1);
          for (const m of [plate, lip]) { m.castShadow = m.receiveShadow = true; grp.add(m); }
          grp.rotation.x = -0.14;
          grp.position.set(0, -H / 2 - 1.5, -D / 2 + 14);
          root.add(grp);
          zOut = Math.min(wz0, -D / 2 + 14 - dep);
        }

        // Солнце с улицы сверху-справа: сквозь стекло на подоконник и левый откос. Тень — по комнате у окна
        // (боковая стена и пол повёрнуты к солнцу — без тени были бы залиты светом сквозь стену)
        const dir = new T.Vector3(-0.36, -0.6, 0.71).normalize(), aim = new T.Vector3(0, -H * 0.2, wz1);
        const sun = keep(new T.DirectionalLight('#ffe7c7', 3));
        sun.position.copy(aim).addScaledVector(dir, -16000);
        sun.target.position.copy(aim);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const ax = new T.Vector3(), ay = new T.Vector3(), az = new T.Vector3(), p = new T.Vector3();
        new T.Matrix4().lookAt(sun.position, aim, new T.Vector3(0, 1, 0)).extractBasis(ax, ay, az);
        const lb = area();
        let far = 0;
        for (const x of [xs - 20, Math.max(ox + 500, cX)]) for (const y of [yF - 20, oy + 600]) for (const z of [zOut - 40, wz1 + 3500]) {
          p.set(x, y, z).sub(sun.position);
          lb.l = Math.min(lb.l, p.dot(ax)); lb.r = Math.max(lb.r, p.dot(ax));
          lb.b = Math.min(lb.b, p.dot(ay)); lb.t = Math.max(lb.t, p.dot(ay));
          far = Math.max(far, -p.dot(az));
        }
        Object.assign(sun.shadow.camera, { left: lb.l, right: lb.r, top: lb.t, bottom: lb.b, near: 100, far: far + 500 });
        sun.shadow.camera.updateProjectionMatrix();
        sun.shadow.bias = -0.0001;
        sun.shadow.normalBias = 2.5;
        root.add(sun, sun.target);

        // Пятна света сквозь листву: прожектор с «узором листвы» спереди-справа — на боковую стену и левую часть стены
        // (тень вазы — на стену за ней). Карта прожектора работает только с тенью
        const cookie = getDecor().cookie;
        const spot = keep(new T.SpotLight('#ffd9a6', 5, 0, 0.3, 0.3, 0));
        spot.position.set(ox + 500, oy + 800, wz1 + Math.max(2600, 1.6 * W));
        spot.target.position.set((xs - ox) / 2 - 60, -H * 0.08, wz1 + 220);
        const sd = spot.position.distanceTo(spot.target.position);
        spot.angle = Math.min(0.6, Math.max(0.22, Math.atan((0.6 * (cornerGap + 700) + 0.45 * H) / sd)));   // маска гаснет к краю — конус с запасом
        spot.map = cookie.texture;
        spot.castShadow = true;
        spot.shadow.mapSize.set(1024, 1024);
        spot.shadow.camera.near = 300;
        spot.shadow.camera.far = sd + 6000;
        spot.shadow.bias = -0.0002;
        spot.shadow.normalBias = 2.5;
        root.add(spot, spot.target);

        // Рассеянный тёплый свет комнаты: стены — кремовые, не серые. Окружение (нейтрально-белое) у стен, дуба и вазы —
        // слабее (в three r160 нет scene.environmentIntensity), иначе всё выцветает в белый; изделие — как обычно, белое
        // Цвет и сила — по стороне стены, где камера (setSide)
        const hemi = new T.HemisphereLight('#ffefdc', '#d6bf9c', 1.7);
        root.add(hemi);
        const fill = new T.DirectionalLight('#fff2e2', 0.35);
        fill.position.set(W * 0.6 + 800, H * 0.6 + 800, wz1 + 5000);
        root.add(fill);
        // С улицы — мягкий дневной свет на фасад, сверху слева: блик от него в стекле уходит вниз вправо — камера
        // туда не опускается (свет почти по нормали давал яркое пятно на стекле прямо в кадре)
        const street = new T.DirectionalLight('#e9eefb', 0);
        street.position.set(-4000, 6800, wz0 - 4000);
        root.add(street);
        const dim = new Set([wallMat, reveal, ...oakMats]);
        vase.group.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => dim.add(m)); });
        for (const m of dim) m.envMapIntensity = 0.3;

        // Небо с улицы — фон-панорама под выбранный вид (зенит, дымка, у горизонта — горы / дома / зелень, ниже — земля)
        return {
          W, H, D, ox, oy, wz0, wz1, zMid: (wz0 + wz1) / 2, xs, floor: yF, fit, sideWall, farWall, zFar: wz1 + deep,
          daylight(inside) {
            const sunny = inside;
            patchLight.value = sunny ? 1 : 0;
            sillMat.envMapIntensity = sunny ? 0.47 : 1;
            spot.intensity = sunny ? 2.45 : 5;
            renderer.toneMappingExposure = inside ? (sunny ? 0.92 : 1.1) : 0.95;
            hemi.intensity = inside ? (sunny ? 1.2 : 1.7) : 1.05;
            // Убираем пересвет белой эмали на фоне рамы. Металлы и ламинацию не меняем.
            for (const m of [handleMat,hingeMat,...metalMats.values()]) {
              if (m.metalness < 0.1) m.envMapIntensity = sunny ? 0.23 : 1;
            }
            for (const m of [core,inMats.h,inMats.v]) {
              if (!m.map && m.color.getHSL({}).l > 0.68) m.envMapIntensity = sunny ? 0.46 : 1;
            }
            // Тонкая прозрачная поверхность сохраняет детализацию двора при прямом взгляде.
            // Матовые, зеркальные и цветные стёкла остаются на исходном материале.
            for (const [m,p] of daylightPanes) {
              if (m.transparent === sunny) continue;
              m.transmission = sunny ? 0 : p.transmission;
              m.opacity = sunny ? p.opacity : 1;
              m.transparent = sunny;
              m.depthWrite = !sunny;
              m.needsUpdate = true;
            }
          },
          shadeSill: finishSill(T,sillMat,D/2,best && !floorStand ? vase.group : null),
          backdrop: bg, hemi, street, bgIn: new T.Color('#efe7dc'), bgOut: getDecor().sky.texture,
          vase: best ? { group: vase.group, pts, s: best.s } : null,
        };
      }

      // Стена — кусок 40 см толщиной с запасом 40 см вокруг изделия: модель можно крутить и смотреть с улицы и из комнаты.
      // У эркера / угла стена и подоконник — по кускам в плоскости каждого блока. В интерьере — вся комната (ниже)
      const inRoom = flat.value;
      room = null;
      if (!inRoom) {
        scene.background = new T.Color('#e9e6e1');
        renderer.toneMappingExposure = 0.92;
      }
      const wallMat = keep(new T.MeshStandardMaterial(inRoom ? { color: '#ebe0cf', roughness: 0.95 } : { color: '#efe9e1', roughness: 0.92 })); // штукатурка в комнате и откосы
      const facadeMat = keep(new T.MeshStandardMaterial({ color: '#d9d1c4', roughness: 0.95 }));    // фасад
      const cutMat = keep(new T.MeshStandardMaterial({ color: '#c4ae94', roughness: 1 }));          // срез стены (кладка)
      const WALL = 400, M = 400;
      // Откос изнутри: у плоского окна 22 см (окно — в трети стены от улицы); у эркера / угла — мелкий, иначе ниша в углу закрывает створки
      const rv = B.any ? 60 : WALL - D - 120;
      const wz1 = D / 2 + rv, wz0 = wz1 - WALL;
      /** Кусок стены; cut — грани по краю куска (срез): px, nx, py, ny. */
      const wall = (x0, y0, x1, y1, cut = {}) => {
        const side = (k) => (cut[k] ? cutMat : wallMat);
        const m = new T.Mesh(keep(new T.BoxGeometry(x1 - x0, y1 - y0, wz1 - wz0)), [side('px'), side('nx'), side('py'), side('ny'), wallMat, facadeMat]);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (wz0 + wz1) / 2);
        m.receiveShadow = m.castShadow = true;
        into.add(m);
      };
      const ox = W / 2 + 10, oy = H / 2 + 10;
      const sillMat = keep(new T.MeshPhysicalMaterial({ color: g.acc?.sill || '#f7f7f5', roughness: 0.3, clearcoat: 0.5 }));
      if (inRoom) {
        room = interiorRoom({ WALL, wz0, wz1, ox, oy, wallMat, facadeMat, sillMat, obst });
        scene.add(root);
        setSide(side.value);
        renderer.shadowMap.needsUpdate = true;
        return;
      }
      // Снаружи у оси блоки расходятся клином — кусок стены продлеваем за ось на ус (изнутри куски перекрываются)
      const miter = (i) => (LX[i].z - wz0) * Math.tan(Math.abs(LX[i].t) / 2) + 0.5;
      // За окном — небо (видно из комнаты сквозь стекло), с улицы сквозь стекло — комната: плоскости чуть за проёмом
      // (15 см от стены), видимые только с одной стороны, — при повороте модели вокруг они не торчат из-за стены
      const sky = document.createElement('canvas');
      sky.width = 16; sky.height = 256;
      const sc = sky.getContext('2d'), gr = sc.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#7fb2e5'); gr.addColorStop(0.55, '#cfe3f2'); gr.addColorStop(0.62, '#b9c7b0'); gr.addColorStop(1, '#8e9a84');
      sc.fillStyle = gr; sc.fillRect(0, 0, 16, 256);
      const skyTex = keep(new T.CanvasTexture(sky)); skyTex.colorSpace = T.SRGBColorSpace;
      const skyMat = keep(new T.MeshBasicMaterial({ map: skyTex }));
      const roomMat = keep(new T.MeshStandardMaterial({ color: '#e8e2d9', roughness: 1 }));
      const BEHIND = 150;
      // По полосам (рядам) и блокам: верх стены — над верхним рядом, низ и подоконник — под нижним, бока — у крайних блоков ряда
      const topBand = B.bands[0], botBand = B.bands[B.bands.length - 1];
      for (const b of B.bands) {
        const segs = B.segments(b), isTop = b === topBand, isBot = b === botBand;
        const yt = isTop ? oy : Y(b.y0), yb = isBot ? -oy : Y(b.y1);
        segs.forEach((s, n) => {
          into = blockOf ? blockOf(s.chain) : root;
          const first = n === 0, last = n === segs.length - 1, dy = (n % 2) * 0.6; // сдвиг на доли мм — без мерцания на стыке кусков
          const li = first ? -1 : b.act[n - 1], ri = last ? -1 : b.act[n];
          const xa = first ? -ox - M : X(LX[li].r) - miter(li), xb = last ? ox + M : X(LX[ri].l) + miter(ri);
          if (isTop) wall(xa, oy + dy, xb, oy + M, { py: 1, nx: first, px: last });
          if (isBot) wall(xa, -oy - M, xb, -oy - dy, { ny: 1, nx: first, px: last });
          if (first) wall(-ox - M, yb, -ox, yt, { nx: 1 });
          if (last) wall(ox, yb, ox + M, yt, { px: 1 });
          // Подоконник (изнутри)
          if (isBot) {
            const sx0 = first ? -W / 2 - 80 : X(LX[li].r), sx1 = last ? W / 2 + 80 : X(LX[ri].l);
            const sill = new T.Mesh(keep(new RBG(sx1 - sx0, 22, rv + 40, 3, 4)), sillMat);
            sill.position.set((sx0 + sx1) / 2, -H / 2 - 11 - dy, D / 2 - 10 + (rv + 40) / 2);
            sill.castShadow = sill.receiveShadow = true;
            into.add(sill);
          }
          // Небо за проёмом (лицом в комнату) и комната (лицом на улицу)
          const px0 = first ? -ox - BEHIND : X(LX[li].r), px1 = last ? ox + BEHIND : X(LX[ri].l);
          const py1 = isTop ? oy + BEHIND : yt, py0 = isBot ? -oy - BEHIND : yb;
          for (const [mat, z, rot] of [[skyMat, wz0 - BEHIND, 0], [roomMat, wz1 + BEHIND, Math.PI]]) {
            const pl = new T.Mesh(keep(new T.PlaneGeometry(px1 - px0, py1 - py0)), mat);
            pl.position.set((px0 + px1) / 2, (py0 + py1) / 2, z);
            pl.rotation.y = rot;
            into.add(pl);
          }
        });
      }
      into = root;

      // Свет: окружение + солнце сверху-слева с мягкой тенью + рассеянный (карта тени освобождается при пересборке)
      const sun = keep(new T.DirectionalLight('#fff1dc', 2.8));
      const out = props.view === 'out';
      sun.position.set(-W * 1.5 - 800, H * 1.3 + 600, (out ? -1 : 1) * Math.max(W, H) * 0.9);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const sz = Math.max(W, H) * 0.9;
      Object.assign(sun.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 10, far: 12000 });
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 2.5;
      sun.shadow.radius = 4;
      const fill = new T.DirectionalLight('#dfe8ff', 0.35);
      fill.position.set(W * 1.2, H * 0.2, (out ? -1 : 1) * Math.max(W, H));
      root.add(fill);
      // Модель крутится кругом — другая сторона тоже освещена (мягче, без тени)
      const back2 = new T.DirectionalLight('#fff4e6', 1.4);
      back2.position.set(W * 1.1 + 600, H * 1.1 + 500, (out ? 1 : -1) * Math.max(W, H) * 0.9);
      root.add(back2);
      root.add(sun);
      root.add(new T.HemisphereLight('#f4f7ff', '#b9ab98', 0.16));
      scene.add(root);
      renderer.shadowMap.needsUpdate = true;
    }

    // ---------- Открывание створок ----------
    /** Положение створки по состоянию: k 0…1 — первая треть ручка (вниз → вбок / вверх), дальше створка на петлях. */
    function poseSash(o, st) {
      const k = st?.k || 0, mode = st?.mode, hk = Math.min(1, k / 0.3), e = Math.max(0, (k - 0.3) / 0.7), sk = e * e * (3 - 2 * e);
      const tilt = mode === 'tilt';
      if(o.roseShade)o.roseShade.visible=hk<0.05;
      if (o.lever) o.lever.rotation.z = (tilt ? Math.PI : mode ? (o.hingeLeft ? -Math.PI / 2 : Math.PI / 2) : 0) * hk;
      for (const group of o.lockGroups || []) group.visible=sk>0.01;
      o.tilt.rotation.x = tilt ? o.tiltA * sk : 0;
      o.poseStays?.(o.tilt.rotation.x);
      o.turn.rotation.y = !tilt && !o.slide ? o.turnA * sk : 0;
      o.tilt.position.x = o.slide && !tilt ? o.slideX * sk : 0;
    }
    function poseSashes() {
      dimsDue = true;
      for (const o of sashObjs.values()) poseSash(o, openState[o.path]);
      openBusy = Object.keys({ ...openState, ...props.open }).some((p) => sashObjs.has(p) && !settled(p));
      if (renderer) renderer.shadowMap.needsUpdate = true;
      vaseClear();
    }
    const settled = (p) => {
      const want = props.open?.[p] || null, st = openState[p];
      return want ? st?.mode === want && st.k >= 1 : !st || st.k <= 0;
    };
    /** Шаг анимации: из поворота в откид (и обратно) — через закрытие, как у настоящей фурнитуры. */
    function stepOpen(now) {
      const dt = openT ? Math.min(64, now - openT) : 16, dk = dt / OPEN_MS;
      openT = now;
      for (const p of new Set([...Object.keys(openState), ...Object.keys(props.open || {})])) {
        const want = props.open?.[p] || null, st = openState[p] || { mode: want, k: 0 };
        if (want && st.mode !== want && st.k > 0) st.k = Math.max(0, st.k - dk);
        else {
          if (want) st.mode = want;
          st.k = want ? Math.min(1, st.k + dk) : Math.max(0, st.k - dk);
        }
        if (!want && st.k <= 0) delete openState[p]; else openState[p] = st;
      }
      poseSashes();
      if (!openBusy) openT = 0;
    }
    /** Ваза на подоконнике — убрать, пока открытая створка проходит через неё; закрыли — вернуть. */
    function vaseClear() {
      const v = room?.vase;
      if (!v) return;
      const box = new T.Box3().setFromObject(v.group), sb = new T.Box3();
      const hit = [...sashObjs.values()].some((o) => (openState[o.path]?.k || 0) > 0.3 && sb.setFromObject(o.tilt).intersectsBox(box));
      if (hit === vaseHidden) return;
      vaseHidden = hit;
      if (hit) v.group.visible = false; else fitVase();
    }
    /** Створка под курсором (путь) или null. */
    function sashAt(e) {
      if (!raycaster || !sashObjs.size) return null;
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects([...sashObjs.values()].map((o) => o.tilt), true)[0];
      for (let o = hit?.object; o; o = o.parent) if (o.userData.path != null) return o.userData.path;
      return null;
    }
    watch(() => ({ ...props.open }), () => {
      if (!renderer || disposed) return;
      openBusy = true;
      invalidate();
    });

    // Сборки — строго по очереди: смена изделия или стороны во время загрузки не собирает две сцены разом
    let queue = Promise.resolve();
    const rebuild = () => (queue = queue.then(rebuildNow, rebuildNow));
    async function rebuildNow() {
      if (!scene || !renderer || disposed) return;
      // Сохраняем ручной ракурс и относительное приближение после правки размеров.
      const offset = room && touched.value && flat.value
        ? camera.position.clone().sub(controls.target).divideScalar(room.fit(camera.aspect)) : null;
      swing = null;
      if (!room) side.value = props.view === 'out' ? 'out' : 'in';   // плоское изделие после эркера — с выбранной стороны
      if (built) { scene.remove(built); built = null; }
      for (const d of disposables.splice(0)) d.dispose?.();   // и декор интерьера: текстуры, ваза, карты теней
      await build();
      if (disposed) return;
      poseSashes();
      frame(true);
      if (room && offset) {
        camera.position.copy(controls.target).addScaledVector(offset, room.fit(camera.aspect));
        controls.update();
      }
      fitVase();
      dimsDue = true;
      invalidate(2);
    }
    watch(mode, () => {
      if (!camera || !controls || disposed || loading.value) return;
      if (room && !props.saved && !touched.value) frame(true);
      dimsDue=true;
      invalidate(2);
    });
    watch(() => props.geometry, rebuild);
    // «Изнутри / Снаружи»: у плоского изделия — облёт камеры на ту сторону (камера уже там — кнопка лишь догнала её);
    // у эркера / угла — пересборка (как раньше)
    watch(() => props.view, (v) => {
      const s = v === 'out' ? 'out' : 'in';
      if (room && !loading.value) { if (s !== side.value || (swing?.to && swing.to !== s)) flipTo(s); }
      else { side.value = s; rebuild(); }
    });
    onMounted(init);
    onBeforeUnmount(() => {
      disposed = true;
      stop();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('pointerdown', onBgOutside, true);
      document.removeEventListener('keydown', onBgKey);
      renderer?.domElement?.removeEventListener('dblclick', onDbl);
      unbindPinch?.();
      controls?.dispose();
      if (built) scene.remove(built);
      for (const d of disposables.splice(0)) d.dispose?.();
      if (decor) for (const d of Object.values(decor)) d.dispose?.();
      decor = null;
      envTex?.dispose();
      renderer?.renderLists?.dispose();
      renderer?.dispose();
      renderer?.forceContextLoss();          // память видеокарты — сразу, не ждать сборщика
      renderer?.domElement?.remove();
      renderer = scene = camera = controls = built = room = null;
    });
    return { sharing,shareView,labels,chains,mode,modeOpen,modeNames,setMode,cover,wrap, loading, error, touched, interior, zoomStep, resetFrame, helpOpen, switchSide, side, dims, showMeasures, hint, flat, scenery, bgMenu, bgName, setBg, backdrops: BACKDROPS, facade, facMenu, facName, setFac, facades: FACADES };
  },
};
