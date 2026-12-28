import {catalogPhotoUrl,displayMaterialSku} from '../specMaterial.js';
import FuturButton from './FuturButton.js';
import GripPanel from './GripPanel.js';
import TransomPanel from './TransomPanel.js';
import MaterialPhoto from './MaterialPhoto.js';
/**
 * Схема сборки фурнитуры створки — как в каталоге: детали разнесены вокруг створки, ответные планки — на раме,
 * у каждой детали номер, в середине створки — список комплекта (артикул, название, количество). По створкам — вкладки.
 * Данные — из расчёта: ячейки geometry.cells (отрезки деталей, цапфы с ответными планками, петли, ручка, состав hw_kit).
 *
 * Правка (editable): клик — выбрать деталь, Delete — убрать её из створки, двойной клик — заменить на подходящую
 * (мелкие ячейки), у ручки и накладок — цвет; «+ деталь» — добавить из состава на выбранную сторону с проверкой места.
 * Правки уходят событием edit — их применяет конструктор (node.hw_edit, acc_handle, hw_params.cover).
 */
import { computed, ref, reactive, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import {canAddPart,pinLabel,vhsBottom} from '../hwkit/cond.js';
import { sashKit, assemblyScheme } from '../hwkit/assembly.js';
import { COVER_HEX, coverHex } from '../hwkit/colors.js';

const OPEN = { tilt_turn: 'поворотно-откидная', turn: 'поворотная', tilt: 'откидная', slide: 'раздвижная' };
const kindOf = (type) => Object.keys(OPEN).find((k) => String(type || '').startsWith(k)) || '';
const kindName = (type) => {
  const t = String(type || '');
  const base = kindOf(t);
  const hand = t.endsWith('_l') ? ', петли слева' : t.endsWith('_r') ? ', петли справа' : '';
  return (base ? OPEN[base] : '') + hand;
};
const SIDE_NAMES = { handle: 'Сторона ручки', hinge: 'Сзади (петли)', top: 'Верх', bottom: 'Низ' };
const CORNER_NAMES = { corner_th: 'Угол: верх у ручки', corner_bh: 'Угол: низ у ручки', corner_tp: 'Угол: верх у петель', corner_bp: 'Угол: низ у петель' };
/** Узлы, которых на створке бывает только по одному. */
const ONE = { drive: 'привод', scissors: 'ножницы', handle: 'ручка', bolt: 'шпингалет / низ створки' };
/** Детали без места на стороне (ставятся как в составе). */
const NO_GEO = ['striker', 'cover', 'handle', 'hinge_top', 'hinge_bottom', 'hinge_mid', 'microlift', 'extra'];
/** Угловые узлы: занимают угол створки (деталь вдоль стороны от угла — нет). */
const CORNER_SLOTS = ['corner', 'bolt', 'scissors_drive'];
const SLOT_LABEL = { drive: 'Привод', corner: 'Угловые передачи', bolt: 'Шпингалет / низ', scissors: 'Ножницы', scissors_drive: 'Привод ножниц (прижим)',
  ext: 'Удлинители', aux_drive: 'Вспом. привод', mid_lock: 'Средний запор', mid_press: 'Средний прижим', v_lock: 'Верт. замок', microlift: 'Микролифт',
  hinge_top: 'Петли верх', hinge_bottom: 'Петли низ', hinge_mid: 'Ср. петля', cover: 'Накладки', striker: 'Ответные планки', handle: 'Ручка', extra: 'Дополнительно' };
/** Условие строки — только по параметрам створки keys (как HwKit::condOn): петли, ось паза, профиль, цапфы. */
function condOn(expr, params, keys = ['hand', 'axis', 'prof', 'cam']) {
  for (const term of String(expr || '').trim().split(/\s+/)) {
    if (!term) continue;
    const atoms = term.split('|').map((a) => a.match(/^([A-Za-z_]\w*)(!?=)(.*)$/));
    if (atoms.some((m) => !m || !keys.includes(m[1]) || !params[m[1]])) continue;
    const ok = atoms.some((m) => { const inn = m[3].split(',').map((x) => x.trim()).includes(String(params[m[1]])); return m[2] === '=' ? inn : !inn; });
    if (!ok) return false;
  }
  return true;
}
const openingOk = (o, kind) => !o || o === 'any' || String(o).split(',').map((x) => x.trim()).includes(kind);

/**
 * Короткое понятное название детали для списков «добавить» и «заменить»: артикулы (особенно AGB) мало что говорят,
 * поэтому — название с размерами, длинные слова сокращены.
 */
const SHORT = [
  [/Поворотно-откидной привод/i, 'П/О привод'], [/,?\s*ручка по центру/i, ', ручка в центре'], [/Угловая передача/i, 'Угловая'],
  [/стандартная/i, 'станд.'], [/\(двойная цапфа для ПВХ\)/i, '(2 цапфы, ПВХ)'], [/Удлинитель привода/i, 'Удлинитель'],
  [/с соединением/i, 'с соедин.'], [/,?\s*с верхней петлёй створки\s*\([^)]*\)/i, ' + верх. петля'], [/Ответная планка/i, 'Ответная'],
  [/противовзломная/i, 'противовзл.'], [/Комплект накладок петель/i, 'Накладки'], [/Блокиратор ошибочного действия/i, 'Блокиратор DSS'],
  [/\(створка, DSS с приподнимателем\)/i, '(с приподнимателем)'], [/Микровентиляция/i, 'Микропроветр.'],
];
const shortName = (name) => {
  let t = String(name || '');
  for (const [re, to] of SHORT) t = t.replace(re, to);
  t = t.replace(/\s{2,}/g, ' ').trim();
  return t.length > 56 ? t.slice(0, 54).trimEnd() + '…' : t;
};

export default {
  name: 'SashAssembly',
  components:{FuturButton,MaterialPhoto,TransomPanel,GripPanel},
  props: {
    photos:Map, focusSku:String, catalogPhotos:Object, materialAliases:Object,
    cells: { type: Array, default: () => [] },
    /** Створка, открытая сначала (путь ячейки). */
    start: { type: String, default: '' },
    /** Можно менять детали (не под замком). */
    editable: { type: Boolean, default: false },
    /** hardware_id → все строки состава (для «+ деталь»). */
    kitRows: { type: Object, default: () => ({}) },
    /** Цвета ручек (acc_colors, element = handle). */
    handleColors: { type: Array, default: () => [] },
    /** hardware_id → параметры набора (для цветов накладок). */
    hwParams: { type: Object, default: () => ({}) },
    /** hardware_id → флаг страны бренда ({ title, style }) или null — у подписи створки. */
    hwFlag: { type: Function, default: null },
    /** Модели ручки для створки по пути: { list: опции группы «Ручка», on: выбранная }. */
    handleModels: { type: Function, default: null },
    /** Узел створки по пути — что выбрано на ней (цвет ручки, накладки). */
    nodeAt: { type: Function, default: null },
    /** Цвета комплектующих изделия по расчёту (geometry.acc: handle, hinge_cover → #RRGGBB) — ручка и накладки на схеме. */
    acc: { type: Object, default: () => ({}) },
  },
  emits: ['edit'],
  template: `
    <div class="asm-v">
      <p v-if="!sashes.length" class="muted">Нет створок с фурнитурой — схему собрать не из чего.</p>
      <template v-else>
        <button type="button" class="btn asm-fold" :aria-expanded="expanded" @click="expanded=!expanded">Створка {{now.n}} · {{now.dims}} · {{expanded?'Скрыть настройки':'Настройки сборки'}}</button>
        <div class="asm-v__head" :class="{'asm-expanded':expanded}" aria-label="Настройки сборки">
          <div v-if="sashes.length > 1" class="asm-v__tabs" role="tablist">
            <button v-for="s in sashes" :key="s.path" type="button" role="tab" class="asm-v__tab" :class="{ 'is-active': s.path === cur }"
                    :aria-selected="s.path === cur" @click="cur = s.path"><b>Створка {{ s.n }}</b><small>{{ s.dims }}</small></button>
          </div>
          <span class="asm-v__about"><b v-if="sashes.length === 1">Створка {{ now.n }} · </b>{{ now.dims }} мм по фальцу · {{ now.kind }}<i v-if="nowFlag" :style="{ ...nowFlag.style, marginLeft: '8px' }" :title="'Фурнитура: ' + nowFlag.title"></i></span>
          <label>Поиск <input type="search" placeholder="Артикул или деталь" style="width:145px" v-model.trim="lookup" @keydown.enter.prevent="findNext"></label>
          <button type="button" class="btn btn--xs" :disabled="!hits.length" @click="findNext">На схеме → {{hits.length}}</button>
          <label class="asm-v__chk" title="Деления в мм от угла створки по верхней и левой кромке"><input type="checkbox" v-model="rulers"> Линейки</label>
          <span v-if="editable" class="asm-v__tools">
            <button type="button" class="btn btn--ghost btn--xs" @click.stop="openAdd" title="Добавить деталь из состава фурнитуры на эту створку">＋ деталь</button>
            <button v-if="edited" type="button" class="btn btn--ghost btn--xs" @click="emit('reset')" title="Вернуть детали этой створки как в составе фурнитуры">↺ как в составе</button>
            <small class="muted">клик — выбрать · Delete — убрать · 2× клик — заменить</small>
          </span>
        <GripPanel :key="now.path" v-if="!full && kitNow?.grip" :kit="kitNow" :locked="!editable" @change="act('grip',{value:$event})"/>
        <TransomPanel v-if="!full" :kit="kitNow" :locked="!editable" @change="act('transom',{value:$event})"/>
        <small class="muted">Схема не в масштабе. Номера соответствуют списку. Для увеличения нажмите ⤢.</small>
        </div>
        <Teleport to="body" :disabled="!full">
        <div :class="full ? 'asm-full' : 'asm-frame'" @click.self="full = false">
        <div v-if="scheme" ref="box" class="asm-v__box" :class="{ 'is-edit': editable, 'is-full': full, 'is-rulers': rulers, 'is-zoomed': zm.k > 1 }" tabindex="0" :style="{ '--r': scheme.vb[2] / scheme.vb[3] }"
             @mouseover="hover" @mouseleave="hl = 0" @click="pick" @dblclick="openPop" @keydown="key" @wheel="zWheel" @pointerdown="zDown">
          <div class="asm-v__clip"><div class="asm-v__pan" :style="panStyle">
          <div class="asm-v__svg" v-html="scheme.svg"></div>
          <svg v-if="located" :viewBox="scheme.vb.join(' ')" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2" aria-hidden="true">
            <g v-for="p in scheme.points.filter(p=>p.no===located.no)" :transform="'translate('+p.x+' '+p.y+')'">
              <circle r="22" fill="#ffbd3833" stroke="#d64000" stroke-width="4"/>
              <title>{{located.sku}}</title>
            </g>
          </svg>
          <ol ref="list" class="asm-v__list" :style="listStyle">
            <li v-for="r in scheme.list" :key="r.no" :data-no="r.no" :class="{ 'is-hl': hl === r.no, 'is-sel': sel === r.no, 'is-off': !r.drawn, 'is-edited': r.edited }"
                :title="r.sku + ' — ' + r.name + (r.drawn ? '' : ' (нет на рисунке)') + (r.edited === 'swap' ? ' · заменено' : r.edited === 'add' ? ' · добавлено' : '')">
              <i>{{ r.no }}</i><span><b v-if="!r.sku?.startsWith('handle_')">{{ partSku(r) }}</b> {{ r.name }}</span><em>{{ +r.qty }} {{ r.unit }}</em>
            </li>
          </ol>
          </div></div>
          <output v-if="located" style="position:absolute;left:6px;bottom:6px;background:#133953;color:white;padding:3px 8px;border-radius:5px;pointer-events:none;z-index:3;max-width:82%">№{{located.no}} · {{partSku(located)||located.name}} · {{located.qty}} {{located.unit}} · {{located.drawn?'отмечено на схеме':'положение не задано'}}</output>
          <!-- раскрыть на весь экран; там — приблизить (колесо, щипок, кнопки) и двигать перетаскиванием -->
          <div class="asm-v__corner" @click.stop @dblclick.stop @pointerdown.stop>
            <template v-if="full">
              <span class="qc-gestures">Колесо — масштаб · Перетаскивание — перемещение</span>
              <button type="button" class="qc-fit" @click="zBtn(1/zm.k)" title="Вписать схему в окно">Вписать</button>
              <button type="button" title="Отдалить" @click="zBtn(1 / 1.5)" :disabled="zm.k <= 1">−</button>
              <span>{{ Math.round(zm.k * 100) }}%</span>
              <button type="button" title="Приблизить" @click="zBtn(1.5)" :disabled="zm.k >= 8">+</button>
            </template>
            <button type="button" :title="full ? 'Свернуть (Esc)' : 'Раскрыть схему на весь экран — там можно приблизить'" @click="full = !full">{{ full ? '✕' : '⤢' }}</button>
          </div>
          <!-- двойной клик: замена, цвет, убрать -->
          <div v-if="pop && popRow" ref="popEl" class="asm-pop" :style="popStyle" @click.stop @dblclick.stop @mouseover.stop>
            <div class="asm-pop__hd"><futur-button :sku="popRow.sku"/><material-photo v-if="photos" :photos="photos" :name="popRow.name" :sku="popRow.sku" :slot="popRow.slot" :catalog-photo="partPhoto(popRow)"/><b v-if="!popRow.sku?.startsWith('handle_')">{{ partSku(popRow) }}</b><span>{{ popRow.name }}</span>
              <button type="button" class="asm-pop__x" @click="pop = null" aria-label="Закрыть">×</button></div>
            <small class="asm-pop__lbl" v-if="focusSku===popRow.sku && /^VKK-/.test(focusSku)">Сверьте посадку с сечением рамы по листу 107 VHS. Нажмите на фото для увеличения. Заменяйте только на подтверждённый аналог.</small>
            <TransomPanel v-if="kitNow?.transom && ['drive','corner','ext'].includes(popRow.slot)" :kit="kitNow" :locked="!editable" @change="act('transom',{value:$event})"/>
            <template v-else-if="bottomModes.length && (popRow.side==='corner_bh'||/^(VAK$|VY-|VYK$|VM2035-)/.test(popRow.sku))"><small class="asm-pop__lbl">Низ у ручки · по фальцу {{kitNow.w}} мм</small>
              <div class="asm-pop__cells asm-pop__cells--list">
                <button v-for="[id,label] in bottomModes" type="button" :key="id" class="asm-cell" :class="{'is-on':kitNow.params.vhbottom===id}" @click="changeBottom(id)">{{label}}</button>
              </div>
              <small class="asm-pop__lbl">SK — обычная цапфа, GK — грибовидная. Планка меняется вместе с углом.</small></template>
            <template v-else-if="popRow.alts.length && popRow.slot !== 'cover'">
              <small class="asm-pop__lbl">Заменить на<span v-if="popRow.edited === 'swap'" class="muted"> · сейчас заменено</span></small>
              <div class="asm-pop__cells asm-pop__cells--list">
                <button v-for="a in popRow.alts" :key="a.id" type="button" class="asm-cell" :title="a.name" @click="swap(popRow,a.id)">
                  <img v-if="partPhoto(a)" :src="partPhoto(a)" alt="" style="width:32px;height:32px;object-fit:contain"><b>{{partSku(a)}}{{pinLabel(a)}}</b><small>{{shortName(a.name)}}</small>
                </button>
              </div>
            </template>
            <small v-else-if="popRow.slot !== 'handle' && popRow.slot !== 'cover'" class="asm-pop__lbl muted">Нет подходящей замены под эту систему: других деталей для этого места в составе фурнитуры нет.</small>
            <template v-if="popRow.canFlip">
              <small class="asm-pop__lbl">Положение<span v-if="popRow.flip" class="muted"> · сейчас развёрнут{{ popRow.slot === 'drive' ? '' : 'а' }}</span></small>
              <div class="asm-pop__cells">
                <button type="button" class="asm-cell" :class="{ 'is-on': !popRow.flip }" @click="popRow.flip && act('flip', { id: popRow.id })"
                        :title="popRow.slot === 'drive' ? 'Цапфы привода — как в составе' : 'Цапфы угловой — на плече, как в составе'">как в составе</button>
                <button type="button" class="asm-cell" :class="{ 'is-on': popRow.flip }" @click="!popRow.flip && act('flip', { id: popRow.id })"
                        :title="popRow.slot === 'drive' ? 'Привод перевёрнут: цапфы зеркально относительно ручки (верх ↔ низ)' : 'Угловая развёрнута: цапфа на другом плече (по стороне ↔ по верху или низу)'">⇅ развернуть</button>
              </div>
            </template>
            <template v-if="popRow.slot === 'handle' && models.list.length">
              <small class="asm-pop__lbl">Модель ручки</small>
              <div class="asm-pop__cells">
                <button v-for="m in models.list" :key="m.id" type="button" class="asm-cell" :class="{ 'is-on': models.on === m.id }"
                        :title="m.descr || m.name" @click="act('hmodel', { id: m.id })"><span v-if="m.icon">{{ m.icon }}</span>{{ m.name.replace(/^Ручка\s+/, '') }}</button>
              </div>
            </template>
            <template v-if="(popRow.slot === 'handle' || popRow.slot === 'cover') && handleColors.length">
              <small class="asm-pop__lbl">Цвет ручки<span class="muted"> · накладки — в тон</span></small>
              <div class="asm-pop__cells">
                <button type="button" class="asm-cell" :class="{ 'is-on': !nowNode.acc_handle }" @click="act('handle', { id: null })" title="Как у изделия">как у изделия</button>
                <button v-for="h in handleColors" :key="h.id" type="button" class="asm-cell" :class="{ 'is-on': nowNode.acc_handle === h.id }"
                        :title="h.name" @click="act('handle', { id: h.id })"><i class="asm-sw" :style="{ background: h.hex || '#fff' }"></i>{{ h.name }}</button>
              </div>
            </template>
            <template v-if="(popRow.slot === 'cover' || popRow.slot === 'handle') && coverVals.length">
              <small class="asm-pop__lbl">Накладки петель</small>
              <div class="asm-pop__cells">
                <button type="button" class="asm-cell" :class="{ 'is-on': !nowNode.cover }" @click="act('cover', { code: '' })" title="Авто: в тон ручке створки или по накладкам изделия">авто</button>
                <button v-for="v in coverVals" :key="v.k" type="button" class="asm-cell" :class="{ 'is-on': nowNode.cover === v.k }" :title="v.t"
                        @click="act('cover', { code: v.k })"><i class="asm-sw" :style="{ background: coverSw(v.k) || '#ddd' }"></i>{{ v.t }}</button>
              </div>
            </template>
            <div class="asm-pop__ft"><button type="button" class="btn btn--danger btn--xs" @click="remove(popRow)">Убрать из створки</button></div>
          </div>
          <!-- + деталь: что и на какую сторону, проверка места -->
          <div v-if="adding" ref="addEl" class="asm-pop asm-pop--add" :class="{ 'is-big': adding.big }" :style="adding.big ? null : { left: adding.x + 'px', top: adding.y + 'px' }" @click.stop @dblclick.stop @mouseover.stop>
            <div class="asm-pop__hd"><b>Добавить деталь</b><span>Створка {{ now.n }} · {{ now.dims }}</span>
              <button type="button" class="asm-pop__big" :title="adding.big ? 'Обычный размер' : 'Крупнее — удобнее читать'" @click="adding.big = !adding.big">{{ adding.big ? '⤡' : '⤢' }}</button>
              <button type="button" class="asm-pop__x" @click="adding = null" aria-label="Закрыть">×</button></div>
            <div class="asm-pop__scroll">
              <TransomPanel v-if="kitNow?.transom" :kit="kitNow" :locked="!editable" @change="act('transom',{value:$event});adding=null"/>
              <template v-if="bottomModes.length"><small class="asm-pop__lbl">Низ у ручки · по фальцу {{kitNow.w}} мм</small>
              <div class="asm-pop__cells asm-pop__cells--list">
                <button v-for="[id,label] in bottomModes" type="button" :key="id" class="asm-cell" :class="{'is-on':kitNow.params.vhbottom===id}" @click="changeBottom(id)">{{label}}</button>
              </div>
              <small class="asm-pop__lbl">SK — обычная цапфа, GK — грибовидная. Планка меняется вместе с углом.</small></template>
              <div v-for="g in addGroups"  :key="g.slot" class="asm-pop__grp">
                <small class="asm-pop__lbl">{{ g.label }}</small>
                <div class="asm-pop__cells asm-pop__cells--list">
                  <button v-for="x in g.list" :key="x.id" type="button" class="asm-cell" :class="{ 'is-on': adding.row?.id === x.id }"
                          :title="x.sku + ' — ' + x.name + (x.part_len ? ' · ' + x.part_len + ' мм' : '')" @click="addPick(x)"><span class="asm-cell__t">{{ shortName(x.name) }}</span><small>{{ x.sku }}{{pinLabel(x)}}</small></button>
                </div>
              </div>
              <p v-if="!addGroups.length && !bottomModes.length" class="muted small">{{ kitRows[kitNow?.hardware_id] ? 'В составе нет деталей для этой створки.' : 'Загружаю состав…' }}</p>
            </div>
            <template v-if="adding.row">
              <small class="asm-pop__lbl"><b>{{ adding.row.sku }}</b> {{ adding.row.name }}<span v-if="+adding.row.part_len"> · {{ +adding.row.part_len }} мм</span></small>
              <template v-if="sideList.length">
                <small class="asm-pop__lbl">Куда ставить</small>
                <div class="asm-pop__cells">
                  <button v-for="sd in sideList" :key="sd.k" type="button" class="asm-cell" :class="{ 'is-on': adding.side === sd.k, 'is-bad': !sd.ok }"
                          :title="sd.msg || sd.t" @click="adding.side = sd.k">{{ sd.t }}</button>
                </div>
              </template>
              <p class="asm-pop__chk" :class="addCheck.ok ? 'is-ok' : 'is-bad'">{{ addCheck.msg }}</p>
              <div class="asm-pop__ft"><button type="button" class="btn btn--primary btn--xs" :disabled="!addCheck.ok" @click="addGo">Добавить</button></div>
            </template>
          </div>
          <div v-if="undo" class="asm-v__undo" @click.stop>Убрано: <b>{{ undo.sku }}</b>
            <button type="button" class="link-btn" @click="restore">вернуть</button></div>
        </div>
        </div>
        </Teleport>

      </template>
    </div>`,
  setup(props, { emit: send }) {
    const sashes = computed(() => props.cells.filter((c) => c.sash && !c.no_hw && c.hw_kit?.items?.length).map((c) => ({
      path: c.path, n: c.sash.n, cell: c, kind: kindName(c.type),
      dims: Math.round(c.hw_kit.w || c.sash.w) + '×' + Math.round(c.hw_kit.h || c.sash.h),
    })));
    const cur = ref(props.start);
    const now = computed(() => sashes.value.find((s) => s.path === cur.value) || sashes.value[0] || {});
    const nowFlag = computed(() => (props.hwFlag && now.value.cell ? props.hwFlag(now.value.cell.hw_kit?.hardware_id) : null));
    watch(sashes, (l) => { if (!l.some((s) => s.path === cur.value)) cur.value = l[0]?.path || ''; }, { immediate: true });
    const nowNode = computed(() => {
      const n = props.nodeAt ? props.nodeAt(now.value.path) : null;
      return { acc_handle: n?.acc_handle ?? null, cover: n?.hw_params?.cover ?? null };
    });
    /**
     * Цвет ручки и накладок на схеме. Свой выбор створки (цвет ручки, код накладок) — сразу, до пересчёта;
     * накладки «авто» при своём цвете ручки — в тон ей, как подберёт расчёт (HwKit::resolve, «@hinge_cover»: первые 4 буквы
     * цвета ручки в названии цвета накладок); иначе — по расчёту: накладки — как в комплекте створки, ручка и накладки
     * без набора — цвета изделия (acc).
     */
    const norm = (s) => String(s || '').trim().toLowerCase().replace(/ё/g, 'е');
    // Цвета — строками: схема (сотни КБ SVG) перестраивается, только когда цвет сменился, а не при каждой отрисовке родителя
    // (список цветов ручек приходит новым массивом)
    const ownHandle = computed(() => {
      const id = props.nodeAt ? nowNode.value.acc_handle : null;
      const h = id ? props.handleColors.find((x) => +x.id === +id) : null;
      return h ? (h.hex || '') + '|' + (h.name || '') : id ? '|' : '';
    });
    const handleHex = computed(() => {
      const cell = now.value.cell;
      if (!cell) return '';
      const own = !props.nodeAt ? cell.handle_hex || '' : ownHandle.value ? ownHandle.value.split('|')[0] || cell.handle_hex || '' : '';
      return own || props.acc?.handle || '';
    });
    /** #RRGGBB накладок по коду параметра «cover»: цвет справочника из расчёта (hw_kit.cover_hexes), иначе — палитра схемы. */
    const coverSw = (k) => now.value.cell?.hw_kit?.cover_hexes?.[k] || COVER_HEX[k] || '';
    const coverHexNow = computed(() => {
      const cell = now.value.cell;
      if (!cell) return '';
      let code = props.nodeAt ? nowNode.value.cover || '' : '';
      const hName = ownHandle.value.split('|')[1] || '';
      if (!code && hName && cell.hw_kit?.items?.some((i) => i.slot === 'cover')) {
        const c = norm(hName).slice(0, 4);
        if (c.length >= 3) code = coverVals.value.find((v) => norm(v.t).includes(c))?.k || '';
      }
      return (code && coverSw(code)) || coverHex(cell, props.acc || {});
    });
    const scheme = computed(() => {
      const cell = now.value.cell;
      const kit = cell ? sashKit(cell, { handle: handleHex.value, cover: coverHexNow.value }) : null;
      return kit ? assemblyScheme(kit, { listInSvg: false }) : null;
    });
    /** Список — поверх створки схемы: проценты от рамки рисунка (у рамки те же пропорции, что у viewBox). */
    const listStyle = computed(() => {
      const s = scheme.value;
      if (!s) return {};
      // место симметрично — у левой (зеркальной) створки оно там же
      const [x0, y0, w, h] = s.vb, g = s.area || s.glass;
      return { left: ((g.x - x0) / w) * 100 + '%', top: ((g.y - y0) / h) * 100 + '%', width: (g.w / w) * 100 + '%', height: (g.h / h) * 100 + '%', '--fs': fs.value + 'px' };
    });
    // Кегль списка: самый крупный (до 11 px), при котором все строки с полными названиями помещаются в стекло без прокрутки
    const list = ref(null);
    const fs = ref(11);
    const fit = () => {
      const el = list.value;
      if (!el) return;
      let f = 11;
      el.style.setProperty('--fs', f + 'px');
      while (f > 8 && el.scrollHeight > el.clientHeight + 1) { f -= 0.5; el.style.setProperty('--fs', f + 'px'); }
      fs.value = f;
    };
    let ro = null;
    onMounted(() => {
      nextTick(fit);
      nextTick(()=>{
        if(!props.focusSku)return;
        const row=scheme.value?.list.find(r=>r.sku===props.focusSku);
        if(!row)return;
        sel.value=row.no;
        if(props.editable)pop.value={no:row.no,...place()};
      });
      if (window.ResizeObserver) { ro = new ResizeObserver(() => fit()); watch(box, (b) => { ro.disconnect(); if (b) ro.observe(b); }, { immediate: true }); }
    });
    onBeforeUnmount(() => ro?.disconnect());
    // подсветка: деталь, номер, выноска и строка списка с одним номером; выбранная (для Delete) — своим цветом
    const hl = ref(0);
    const sel = ref(0);
    const box = ref(null);
    /**
     * Схема на весь экран (⤢ в углу или 2× клик по пустому месту): там приближение — колесо мыши, щипок двумя пальцами,
     * кнопки − / +; при увеличении схему двигают перетаскиванием. Esc или ✕ — обратно.
     */
    const expanded = ref(false);
    const full = ref(false);
    const zm = reactive({ k: 1, x: 0, y: 0 });
    const panStyle = computed(() => (zm.k === 1 ? null : { transform: 'translate(' + zm.x + 'px,' + zm.y + 'px) scale(' + zm.k + ')' }));
    const boxRect = () => box.value?.getBoundingClientRect() || { left: 0, top: 0, width: 1, height: 1 };
    function clampPan() {
      const b = boxRect();
      if (zm.k <= 1) { zm.k = 1; zm.x = 0; zm.y = 0; return; }
      zm.x = Math.min(0, Math.max(b.width - b.width * zm.k, zm.x));
      zm.y = Math.min(0, Math.max(b.height - b.height * zm.k, zm.y));
    }
    function zoomAt(k, cx, cy) {
      k = Math.min(8, Math.max(1, k));
      const r = k / zm.k;
      zm.x = cx - (cx - zm.x) * r; zm.y = cy - (cy - zm.y) * r; zm.k = k;
      clampPan();
    }
    function zWheel(e) {
      if (!full.value) return;
      e.preventDefault();
      const b = boxRect();
      zoomAt(zm.k * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX - b.left, e.clientY - b.top);
    }
    const zBtn = (f) => { const b = boxRect(); zoomAt(zm.k * f, b.width / 2, b.height / 2); };
    // перетаскивание и щипок: указатели на схеме; сдвиг больше 4 px — не клик (выбор детали не срабатывает)
    const ptrs = new Map();
    let moved = false, z0 = null;
    const snap = () => { const pts = [...ptrs.values()]; z0 = { k: zm.k, x: zm.x, y: zm.y, pts }; };
    function zMove(e) {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      const pts = [...ptrs.values()], b = boxRect();
      if (pts.length >= 2 && z0.pts.length >= 2) {
        const d0 = Math.hypot(z0.pts[0][0] - z0.pts[1][0], z0.pts[0][1] - z0.pts[1][1]) || 1;
        const d1 = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
        const m0 = [(z0.pts[0][0] + z0.pts[1][0]) / 2 - b.left, (z0.pts[0][1] + z0.pts[1][1]) / 2 - b.top];
        const m1 = [(pts[0][0] + pts[1][0]) / 2 - b.left, (pts[0][1] + pts[1][1]) / 2 - b.top];
        const k = Math.min(8, Math.max(1, (z0.k * d1) / d0));
        // точка схемы под серединой пальцев остаётся под ними
        zm.x = m1[0] - ((m0[0] - z0.x) / z0.k) * k; zm.y = m1[1] - ((m0[1] - z0.y) / z0.k) * k; zm.k = k;
        moved = true;
        clampPan();
      } else if (pts.length === 1 && z0.pts.length === 1) {
        const dx = pts[0][0] - z0.pts[0][0], dy = pts[0][1] - z0.pts[0][1];
        if (Math.hypot(dx, dy) > 4) moved = true;
        if (moved && zm.k > 1) { zm.x = z0.x + dx; zm.y = z0.y + dy; clampPan(); }
      }
    }
    function zUp(e) {
      ptrs.delete(e.pointerId);
      if (ptrs.size) { snap(); return; }
      window.removeEventListener('pointermove', zMove); window.removeEventListener('pointerup', zUp); window.removeEventListener('pointercancel', zUp);
    }
    function zDown(e) {
      if (!full.value || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest?.('.asm-pop')) return;
      if (!ptrs.size) {
        moved = false;
        window.addEventListener('pointermove', zMove); window.addEventListener('pointerup', zUp); window.addEventListener('pointercancel', zUp);
      }
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      snap();
    }
    // Esc на весь экран — свернуть схему (не закрывая «Детали расчёта»): ловим раньше окна (capture) и гасим
    const escFull = (e) => { if (e.key === 'Escape' && full.value && !pop.value && !adding.value) { e.preventDefault(); full.value = false; } };
    watch(full, (on) => {
      zm.k = 1; zm.x = 0; zm.y = 0;
      if (on) window.addEventListener('keydown', escFull, true); else window.removeEventListener('keydown', escFull, true);
      nextTick(() => { box.value?.focus({ preventScroll: true }); fit(); });
    });
    onBeforeUnmount(() => { window.removeEventListener('keydown', escFull, true); zUp({ pointerId: -1 }); });
    // линейки — галочкой, выбор запоминается
    const rulers = ref(localStorage.getItem('pw.asmRulers') === '1');
    watch(rulers, (v) => { try { localStorage.setItem('pw.asmRulers', v ? '1' : '0'); } catch { /* приватный режим */ } });
    const noOf = (e) => +(e.target.closest?.('[data-no]')?.dataset.no || 0);
    const hover = (e) => { hl.value = noOf(e); };
    const paint = () => {
      const svg = box.value?.querySelector('svg.asm');
      if (!svg) return;
      if (hl.value) svg.setAttribute('data-hl', hl.value); else svg.removeAttribute('data-hl');
      for (const el of svg.querySelectorAll('[data-no]')) {
        el.classList.toggle('is-hl', +el.dataset.no === hl.value);
        el.classList.toggle('is-sel', !!sel.value && +el.dataset.no === sel.value);
      }
    };
    watch([hl, sel], paint);

    // ---------- правка ----------
    const rowOf = (no) => scheme.value?.list.find((r) => r.no === no) || null;
    const pop = ref(null);        // { no, x, y }
    const adding = ref(null);     // { row, side, x, y }
    const undo = ref(null);       // { sku, id }
    const popRow = computed(() => (pop.value ? rowOf(pop.value.no) : null));
    const models = computed(() => (props.handleModels && pop.value ? props.handleModels(now.value.path) : null) || { list: [], on: 0 });
    const place = (e, w = 300) => {
      const b = box.value?.getBoundingClientRect();
      if (!b) return { x: 8, y: 8 };
      const x = e?.clientX ? e.clientX - b.left + 8 : 8, y = e?.clientY ? e.clientY - b.top + 8 : 8;
      return { x: Math.max(4, Math.min(b.width - w - 4, x)), y: Math.max(4, Math.min(b.height - 80, y)) };
    };
    const popStyle = computed(() => (pop.value ? { left: pop.value.x + 'px', top: pop.value.y + 'px' } : {}));
    // окно у нижнего края схемы — поднять, чтобы влезло целиком (длинный список замен); выше схемы — прокрутка в окне
    const popEl = ref(null), addEl = ref(null);
    const lift = (st, el) => nextTick(() => {
      const b = box.value?.getBoundingClientRect(), h = el.value?.offsetHeight;
      if (!b || !h || !st.value || st.value.big) return;
      const y = Math.max(4, Math.min(st.value.y, b.height - h - 4));
      if (y !== st.value.y) st.value = { ...st.value, y };
    });
    watch(() => pop.value && popRow.value?.id, () => pop.value && lift(pop, popEl));
    watch(() => adding.value && adding.value.row?.id, () => adding.value && lift(adding, addEl));
    const edited = computed(() => !!(props.nodeAt?.(now.value.path)?.gripOffset || props.nodeAt?.(now.value.path)?.transom || now.value.cell?.hw_kit?.removed?.length || now.value.cell?.hw_kit?.items?.some((i) => i.edited || i.flip)));
    function pick(e) {
      if (moved) { moved = false; return; }
      if (!props.editable) return;
      const no = noOf(e);
      sel.value = no;
      pop.value = null;
      adding.value = null;
      box.value?.focus({ preventScroll: true });
    }
    function openPop(e) {
      const no = noOf(e);
      // 2× клик по пустому месту — схема на весь экран (и обратно)
      if (!no && !e.target.closest?.('.asm-pop, .asm-v__corner')) { full.value = !full.value; return; }
      if (!props.editable) return;
      if (!no || !rowOf(no)) return;
      adding.value = null;
      sel.value = no;
      pop.value = { no, ...place(e) };
    }
    const emit = (op, extra = {}) => send('edit', { path: now.value.path, op, ...extra });
    const act = (op, extra) => { emit(op, extra); pop.value = null; };
    const swap = (row, to) => act('swap', { it: row, to });
    let undoT = 0;
    onBeforeUnmount(() => clearTimeout(undoT));
    function remove(row) {
      if (!row) return;
      emit('remove', { it: row });
      undo.value = row.edited === 'add' ? null : { sku: row.sku, id: row.edited === 'swap' ? row.from : row.id };
      pop.value = null;
      sel.value = 0;
      clearTimeout(undoT);
      undoT = setTimeout(() => { undo.value = null; }, 8000);
    }
    function restore() { if (undo.value) emit('restore', { id: undo.value.id }); undo.value = null; }
    function key(e) {
      // Esc закрывает окно замены / добавления (а не всю «Детали расчёта»)
      if (e.key === 'Escape') { if (pop.value || adding.value) e.preventDefault(); pop.value = null; adding.value = null; sel.value = 0; return; }
      if (!props.editable || !sel.value || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
      if (e.target.closest?.('input, select, textarea')) return;
      e.preventDefault();
      remove(rowOf(sel.value));
    }
    // цвета накладок — параметр набора «cover» (если он приходит), иначе — коды «cover=…» из строк накладок состава
    const COVER_NAMES = { B: 'Белые', W: 'Белые', K: 'Коричневые', A: 'Антрацит', BLACK: 'Чёрные', S: 'Серебро', G: 'Золото' };
    const coverVals = computed(() => {
      const hw = now.value.cell?.hw_kit?.hardware_id;
      const p = (props.hwParams[hw] || []).find((x) => x.code === 'cover');
      if (p) return Object.entries(p.vals || {}).map(([k, t]) => ({ k, t: String(t).split(' (')[0] }));
      const codes = new Set();
      for (const x of props.kitRows[hw] || []) {
        if (x.slot !== 'cover' || !+x.active) continue;
        const m = String(x.opt || '').match(/(?:^|\s)cover=([\w,]+)/);
        if (m) for (const k of m[1].split(',')) codes.add(k);
      }
      return [...codes].map((k) => ({ k, t: COVER_NAMES[k] || k }));
    });

    // + деталь
    const kitNow = computed(() => now.value.cell?.hw_kit || null);
    const kindNow = computed(() => kindOf(now.value.cell?.type));
    const bottomModes=computed(()=>kindNow.value==='tilt_turn'&&kitNow.value?.params?.vhcorner?vhsBottom(kitNow.value.w):[]);
    function changeBottom(value){
      act('bottom',{value,hw:kitNow.value.hardware_id});
      adding.value=null;
    }
    const addGroups = computed(() => {
      const kit = kitNow.value;
      if (!kit) return [];
      const params = kit.params || {};
      const rows = (props.kitRows[kit.hardware_id] || []).filter((x) => openingOk(x.opening, kindNow.value) && condOn(x.opt, params))
        .sort((a, b) => (+b.active - +a.active) || (+a.sort - +b.sort));
      const seen = new Set();
      const out = new Map();
      for (const x of rows) {
        if (!canAddPart(x,kit,kindNow.value)||seen.has(x.sku)) continue;
        seen.add(x.sku);
        const slot = x.slot || 'extra';
        if (!out.has(slot)) out.set(slot, { slot, label: SLOT_LABEL[slot] || slot, list: [] });
        out.get(slot).list.push(x);
      }
      const order = Object.keys(SLOT_LABEL);
      return [...out.values()].sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
    });
    function openAdd(e) {
      pop.value = null;
      adding.value = adding.value ? null : { row: null, side: '', big: false, ...place(e, 380) };
    }
    const needsSide = (x) => !!x && !NO_GEO.includes(x.slot) && +x.part_len > 0 && kindNow.value !== 'tilt';
    function addPick(x) {
      adding.value = { ...adding.value, row: x, side: needsSide(x) ? x.lock_side || 'handle' : '' };
    }
    // Створка в мм: стороны, занятые деталями, свободное место (по отрезкам деталей расчёта)
    const geo = computed(() => {
      const c = now.value.cell;
      if (!c?.sash) return null;
      const s = c.sash, IN = 14, hingeLeft = /_l$/.test(c.type || '');
      const L = s.x + IN, R = s.x + s.w - IN, T = s.y + IN, B = s.y + s.h - IN;
      const hx = hingeLeft ? R : L, px = hingeLeft ? L : R;
      const edges = { handle: { v: true, at: hx, len: B - T }, hinge: { v: true, at: px, len: B - T }, top: { v: false, at: T, len: R - L }, bottom: { v: false, at: B, len: R - L } };
      const corners = { corner_th: [hx, T], corner_bh: [hx, B], corner_tp: [px, T], corner_bp: [px, B] };
      const parts = (s.parts || []).map(([x1, y1, x2, y2, sku]) => ({ x1, y1, x2, y2, sku }));
      const used = (e) => {
        const iv = parts.filter((p) => (e.v ? Math.abs(p.x1 - p.x2) < 1 && Math.abs(p.x1 - e.at) < 2 : Math.abs(p.y1 - p.y2) < 1 && Math.abs(p.y1 - e.at) < 2))
          .map((p) => (e.v ? [Math.min(p.y1, p.y2), Math.max(p.y1, p.y2)] : [Math.min(p.x1, p.x2), Math.max(p.x1, p.x2)])).sort((a, b) => a[0] - b[0]);
        let sum = 0, end = -Infinity;
        for (const [a, b] of iv) { if (b <= end) continue; sum += b - Math.max(a, end); end = b; }
        return sum;
      };
      return { edges, corners, parts, used };
    });
    function check(x, side) {
      const kit = kitNow.value, g = geo.value;
      if (!x || !kit) return { ok: false, msg: '' };
      if (ONE[x.slot]) {
        // ножницы на створке и на раме (AGB) — пара: одна другой не мешает
        const has = (kit.items || []).find((i) => i.slot === x.slot && (i.mount || 'sash') === ((x.mount_on || 'sash') === 'frame' ? 'frame' : 'sash'));
        if (has) return { ok: false, msg: 'Конфликт: на створке уже есть ' + ONE[x.slot] + ' ' + has.sku + ' — замените его (двойной клик) или уберите.' };
      }
      if (!needsSide(x) || !g) return { ok: true, msg: 'Подходит: ставится как в составе фурнитуры.' };
      const len = +x.part_len;
      if (g.corners[side]) {
        const [cx, cy] = g.corners[side];
        // угол занят угловой деталью (угловая, шпингалет, привод ножниц); деталь вдоль стороны, что начинается от угла
        // (ножницы на створке AGB — от угла петель), угол не занимает: привод ножниц встаёт под неё
        // артикул может стоять в составе дважды (ФУТУРУСС XPNB.400-1 — привод ножниц и вспом. привод): угловой считается любая его строка
        const cornerPart = (sku) => {
          const rows = (kit.items || []).filter((i) => i.sku === sku);
          return !rows.length || rows.some((r) => /^corner_/.test(r.side || '') || CORNER_SLOTS.includes(r.slot));
        };
        const busy = g.parts.find((p) => (Math.hypot(p.x1 - cx, p.y1 - cy) < 3 || Math.hypot(p.x2 - cx, p.y2 - cy) < 3) && cornerPart(p.sku));
        if (busy) return { ok: false, msg: 'Конфликт: в этом углу уже стоит ' + busy.sku + '.' };
        return { ok: true, msg: 'Подходит: угол свободен.' };
      }
      const e = g.edges[side];
      if (!e) return { ok: false, msg: 'Выберите, куда ставить.' };
      const free = Math.round(e.len - g.used(e));
      if (len > free) return { ok: false, msg: 'Конфликт: на стороне «' + SIDE_NAMES[side] + '» свободно ' + Math.max(0, free) + ' мм, а деталь — ' + len + ' мм.' };
      return { ok: true, msg: 'Подходит: на стороне «' + SIDE_NAMES[side] + '» свободно ' + free + ' мм, деталь — ' + len + ' мм.' };
    }
    const sideList = computed(() => {
      const x = adding.value?.row;
      if (!needsSide(x)) return [];
      const names = String(x.lock_side || '').startsWith('corner') ? CORNER_NAMES : SIDE_NAMES;
      return Object.entries(names).map(([k, t]) => ({ k, t, ...check(x, k) }));
    });
    const addCheck = computed(() => check(adding.value?.row, adding.value?.side));
    function addGo() {
      const a = adding.value;
      if (!a?.row || !addCheck.value.ok) return;
      emit('add', { id: +a.row.id, hw: kitNow.value.hardware_id, side: needsSide(a.row) ? a.side : '' });
      adding.value = null;
    }
    watch(scheme, () => { hl.value = 0; sel.value = 0; pop.value = null; nextTick(() => { paint(); fit(); }); });
    watch(cur, () => { adding.value = null; undo.value = null; });
    function partRef(r){
      const item=kitNow.value?.items?.find(x=>+x.id===+r.id&&x.sku===r.sku);
      const raw=r.material||item?.material;
      if(raw)return {...raw,sku:r.sku};
      const candidate=(props.kitRows?.[kitNow.value?.hardware_id]||[]).find(x=>+x.id===+r.id&&x.sku===r.sku);
      return candidate?{t:candidate.article_id?'hw_articles':'hw_items',id:candidate.article_id||candidate.id,sku:r.sku}:null;
    }
    const lookup=ref('');
    const hits=computed(()=>(scheme.value?.list||[]).filter(r=>norm([r.sku,partSku(r),r.name].join(' ')).includes(norm(lookup.value))));
    const located=computed(()=>rowOf(hl.value||sel.value));
    function findNext(){
      const rows=hits.value;
      if(!rows.length)return;
      sel.value=(rows.find(r=>r.no>sel.value)||rows[0]).no;
      hl.value=0;pop.value=null;adding.value=null;
      nextTick(()=>list.value?.querySelector('.is-sel')?.scrollIntoView({block:'nearest'}));
    }
    const partPhoto=r=>catalogPhotoUrl(partRef(r),props.catalogPhotos);
    const partSku=r=>displayMaterialSku(partRef(r)||r,props.materialAliases);
    return {
      located,lookup,hits,findNext,partPhoto,partSku,pinLabel, bottomModes, changeBottom, expanded, full, zm, panStyle, zWheel, zBtn, zDown, rulers, popEl, addEl,
      sashes, cur, now, nowFlag, scheme, listStyle, hl, sel, box, list, hover, pick, openPop, key, pop, popRow, popStyle, nowNode, act, swap, remove, restore, undo,
      shortName, coverVals, coverSw, models, adding, addGroups, openAdd, addPick, sideList, addCheck, addGo, emit, edited, kitNow,
    };
  },
};

