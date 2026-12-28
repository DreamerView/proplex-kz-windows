import FuturButton from '../components/FuturButton.js';
import PriceTree from '../components/PriceTree.js';
import SettingsNav, { CatalogTABS as TABS, CatalogTAB_GROUPS as TAB_GROUPS } from '../components/SettingsNav.js';
import { parseFormula, formulaName } from '../glassFormula.js';
import { ref, computed, watch, onMounted, reactive, nextTick } from 'vue';
import { api } from '../api.js';
import { useRoute } from 'vue-router';
import EditableTable from '../components/EditableTable.js';
import SystemTree, { sysMatch } from '../components/SystemTree.js';
import { SHAPES, fits, reinfSvg, profileSvg, catLabel, inertia, stiffness } from '../section.js';
import ReinfMatrix from '../components/ReinfMatrix.js';
import SettingsForm from '../components/SettingsForm.js';
import PriceImport from '../components/PriceImport.js';
import { lookups, loadLookups, opt, ROLES } from '../lookups.js';
import { money } from '../format.js';
import { ADDON_ICONS, connElementIcon } from '../profileIcons.js';
import { SLOPE_PLAN, SILL_SECTION } from '../nodeFigs.js';

/** Разделы: заголовок и одна строка — что здесь. Подробности «как считается» — в свёрнутом блоке раздела. */
const ico = (d) => '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const ICONS = {
  prices: ico('<path d="M2 4h5l1 2h6v7H2zM5 9h6M5 11h4"/>'),
  systems: ico('<rect x="2.5" y="3.5" width="11" height="9" rx="1"/><path d="M6 3.5v9M10 3.5v9"/>'),
  articles: ico('<path d="M8.5 2.5h5v5L7 14 2 9z"/><circle cx="11" cy="5" r="1"/>'),
  reinf: ico('<path d="M3 4v8h10V4M5.5 4v5.5h5V4"/>'),
  addons: ico('<rect x="3" y="2.5" width="10" height="8" rx="1"/><path d="M2 13.5h12M5 10.5v3M11 10.5v3"/>'),
  colors: ico('<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" stroke="none" opacity=".35"/>'),
  acc_colors: ico('<path d="M5.5 2.5v11M5.5 6.5h7"/><circle cx="5.5" cy="6.5" r="1.7"/>'),
  hw_kits: ico('<rect x="3" y="2.5" width="10" height="11" rx="1"/><path d="M10.5 7v3"/><circle cx="10.5" cy="6.5" r=".6"/>'),
  coatings: ico('<rect x="2.5" y="3" width="11" height="4" rx="1"/><path d="M8 7v2.5M6.5 9.5h3v4h-3z"/>'),
  glass: ico('<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M5.5 9.5l4-4M7.5 11l3-3"/>'),
  hardware: ico('<circle cx="8" cy="8" r="2.2"/><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6 5 5M11 11l1.4 1.4M3.6 12.4 5 11M11 5l1.4-1.4"/>'),
  sills: ico('<path d="M3.5 12V3h9v9"/><path d="M1.5 12.5h13"/><path d="M5.5 5h5v5h-5z"/>'),
  mosquito: ico('<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M2.5 6.2h11M2.5 9.8h11M6.2 2.5v11M9.8 2.5v11" opacity=".55"/>'),
  mount: ico('<path d="M2.5 13.5h11M4 13.5V4.5h8v9"/><path d="M6 6.5h4v4H6z"/><path d="M12 2.5l1.5 1.5"/>'),
  suppliers: ico('<path d="M1.5 4.5h8v6h-8zM9.5 7h3l2 2v1.5h-5"/><circle cx="4.5" cy="11.5" r="1.3"/><circle cx="11.5" cy="11.5" r="1.3"/>'),
};
/** Подоконники, отливы, откосы: роли и номер на рисунке узла. */
const SILL_ROLES = [
  { v: 'sill', t: 'Подоконник', n: 1, unit: 'м²' }, { v: 'drip', t: 'Отлив', n: 2, unit: 'м' }, { v: 'flashing', t: 'Отлив и нащельник по размерам: металл', n: null, unit: 'м²' },
  { v: 'slope', t: 'Откос: панель', n: 3, unit: 'м²' }, { v: 'slope_start', t: 'Откос: стартовый профиль', n: 4, unit: 'м' },
  { v: 'slope_f', t: 'Откос: F-профиль', n: 5, unit: 'м' }, { v: 'slope_insul', t: 'Откос: утеплитель', n: 6, unit: 'м²' },
];
/** Виды доборов — карточками над таблицей (рисунок сечения, щелчок — показать только их). */
const ADDON_KINDS = [
  { k: 'addon', t: 'Подставочные и расширители', ico: 'exp', kinds: [null, '', undefined] },
  { k: 'conn', t: 'Соединители блоков', ico: 'h', kinds: ['strip', 'h', 'plate', 'pipe', 'bay', 'corner', 'adapter'] },
  { k: 'pilaster', t: 'Пилястры', ico: 'pilaster', kinds: ['pilaster', 'pilaster_metal'] },
  { k: 'shtulp', t: 'Штульп', ico: 'other', kinds: ['shtulp', 'shtulp_lock'] },
  { k: 'slide', t: 'Раздвижные', ico: 'other', kinds: ['slide_rail', 'slide_frame_top', 'slide_frame_bottom', 'slide_interlock', 'slide_roller', 'slide_handle', 'slide_brush', 'slide_frame_cap', 'slide_sash_cap'] },
];

const CATEGORIES = ['Профиль', 'Доборные элементы', 'Армирование (металл)', 'Уплотнители', 'Фурнитура', 'Комплектующие и крепёж',
  'Подоконники, отливы, сетки', 'Прочее'].map((c) => ({ v: c, t: c }));
const GLASS_GROUPS = ['Стандартные', 'Энергосберегающие', 'Шумозащитные', 'Безопасность (триплекс, закалка)', 'Матовые и узорчатые (рифлёные)',
  'Цветные, тонированные, зеркальные', 'Одинарное стекло', 'Сэндвич-панели','Ламбри'];
/** Внутри группы: по виду стекла, затем по толщине. */
const glassSort = (a, b) => String(a.subgroup || '').localeCompare(String(b.subgroup || ''), 'ru') || a.thickness - b.thickness || a.chambers - b.chambers;
const SYSTEM_BRANDS = ['ПРОПЛЕКС', 'Funke', 'REHAU', 'VEKA', 'Exprof', 'ARtec'];
/** Где стоит деталь фурнитуры: стороны створки и углы (от стороны ручки / петель). */
const HW_SIDES = [
  { v: 'handle', t: 'сторона ручки' }, { v: 'hinge', t: 'сторона петель' }, { v: 'top', t: 'верх' }, { v: 'bottom', t: 'низ' },
  { v: 'corner_th', t: 'угол верх · ручка' }, { v: 'corner_bh', t: 'угол низ · ручка' }, { v: 'corner_tp', t: 'угол верх · петли' }, { v: 'corner_bp', t: 'угол низ · петли' },
];
/** Узлы фурнитуры (как в server/Calc/HwKit.php). */
const SLOT_LABELS = {
  drive: 'Привод (запор с ручкой)', corner: 'Угловой переключатель', scissors: 'Ножницы', mid_lock: 'Промежуточное запирание', v_lock: 'Вертикальный замок',
  microlift: 'Микролифт', hinge_top: 'Верхние петли', hinge_bottom: 'Нижние петли', hinge_mid: 'Средняя петля', cover: 'Декоры петель',
  striker: 'Ответные планки', handle: 'Ручка', extra: 'Дополнительно',
  cylinder: 'Цилиндр (дверь)', door_hinge: 'Дверные петли', closer: 'Доводчик',
};
const REINF_ROLES = [{ v: 'reinf_frame', t: 'Рама' }, { v: 'reinf_sash', t: 'Створка' }, { v: 'reinf_mullion', t: 'Импост' }];

/**
 * Сечение стеклопакета по формуле: «4-16-4i» — стекло, рамка, стекло с напылением; «3.3.1» — триплекс; Ar — аргон.
 * Панель (сэндвич) — две пластины и сердцевина.
 */
function glassSvg(r) {
  const H = 30, W = 46;
  const parts = String(r.formula || '').toLowerCase().replace(/\s+/g, '').split('-').filter(Boolean);
  const layers = [];
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i];
    const lam = /^(\d+)\.(\d+)\.(\d+)/.exec(t);
    const n = lam ? +lam[1] + +lam[2] + 0.8 : parseFloat(t.replace(',', '.'));
    if (!(n > 0)) return '';
    layers.push(i % 2 === 0 ? { glass: true, n, low: /i/.test(t.replace(/\d/g, '')), lam: !!lam, tint: /бронз|голуб|зел|сер|тон/.test(t), mat: /сат|мат|криз/.test(t) }
      : { glass: false, n, ar: /ar|арг/.test(t) });
  }
  const panel = r.kind === 'panel' || !layers.length;
  const total = panel ? +r.thickness || 24 : layers.reduce((a, l) => a + l.n, 0);
  const k = (W - 4) / Math.max(total, 10);
  let x = 2, svg = '';
  if (panel) {
    const w = total * k;
    svg = '<rect x="2" y="2" width="' + w + '" height="' + (H - 4) + '" fill="#f3efe6" stroke="#9a9184" stroke-width=".8"/><rect x="3.5" y="2" width="' + (w - 3) + '" height="' + (H - 4) + '" fill="#e9e1cf"/>'
      + '<rect x="2" y="2" width="1.6" height="' + (H - 4) + '" fill="#fff" stroke="#9a9184" stroke-width=".5"/><rect x="' + (w + 0.4) + '" y="2" width="1.6" height="' + (H - 4) + '" fill="#fff" stroke="#9a9184" stroke-width=".5"/>';
  } else {
    for (const l of layers) {
      const w = Math.max(l.glass ? 1.6 : 2, l.n * k);
      if (l.glass) {
        const fill = l.tint ? '#b9c7b4' : l.mat ? '#dfe7ec' : '#bfe0f2';
        svg += '<rect x="' + x.toFixed(1) + '" y="2" width="' + w.toFixed(1) + '" height="' + (H - 4) + '" fill="' + fill + '" stroke="#6f9cbb" stroke-width=".6"/>';
        if (l.lam) svg += '<path d="M' + (x + w / 2).toFixed(1) + ' 2v' + (H - 4) + '" stroke="#fff" stroke-width=".7"/>';
        if (l.low) svg += '<path d="M' + x.toFixed(1) + ' 2v' + (H - 4) + '" stroke="#d99b2b" stroke-width=".9"/>';
      } else {
        svg += '<rect x="' + x.toFixed(1) + '" y="2" width="' + w.toFixed(1) + '" height="' + (H - 4) + '" fill="' + (l.ar ? '#eef3fb' : '#fbfcfd') + '"/>'
          + '<rect x="' + x.toFixed(1) + '" y="' + (H - 7) + '" width="' + w.toFixed(1) + '" height="5" fill="#b8bfc6" stroke="#8d949b" stroke-width=".5"/>'
          + '<rect x="' + x.toFixed(1) + '" y="2" width="' + w.toFixed(1) + '" height="2.5" fill="#cfd4d9"/>';
      }
      x += w;
    }
  }
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" class="glass-sec" aria-hidden="true">' + svg + '</svg>';
}

export default {
  name: 'CatalogView',
  components:{FuturButton, PriceTree, SettingsNav, EditableTable, SettingsForm, SystemTree, ReinfMatrix, PriceImport },
  template: `
    <!-- Разделы — колонкой слева по группам (сначала профиль), как в «Правилах»; содержимое — справа -->
    <div class="rules-l cat-l">
    <SettingsNav root="catalog" :groups="TAB_GROUPS" :tabs="TABS" :current="table" :icons="ICONS" />
    <div class="rules-main">
    <section class="card cat-card">
      <header class="cat-head">
        <span class="cat-head__i" v-html="ICONS[table]"></span>
        <div class="cat-head__t"><h2 :title="TABS[table].lead">{{ reviewMode ? 'Сверка комплектации' : TABS[table].title }}</h2></div>
        <template v-if="!reviewMode && ['prices','systems','articles'].includes(table)">
         <button class="btn btn--ghost btn--xs" type="button" @click="$refs.thresholds.showModal()">Остатки ПВХ</button>
         <dialog class="pvc-thresholds" ref="thresholds" @keydown.stop>
          <div class="price-head"><b>Полезный остаток ПВХ, мм</b><button type="button" class="btn btn--sm" @click="$refs.thresholds.close()">Готово</button></div>
          <p>Для всех систем ПВХ. Остаток короче указанной длины списывается в отходы. Значение сохраняется при выходе из поля.</p>
          <settings-form grp="pvc_cut"/>
         </dialog>
        </template>
      </header>
      <!-- Система — строкой сверху: бренды, под ними системы выбранного бренда -->
      <system-tree v-if="(!reviewMode && table === 'articles') || table === 'addons'" bar v-model="sysFilter" :systems="lookups.systems" :items="sysItems"
                   :all-label="table === 'addons' ? 'Все доборы' : 'Все'"/>
        <div v-if="reviewMode" class="material-check">
          <div class="review-note">
            <strong>{{reviewCodes.size}} поз. из расчёта</strong>
            <span>Оранжевый — сверить с поставщиком. Красный — заполнить или уточнить.</span>
            <router-link to="/catalog/articles">Весь справочник</router-link>
          </div>
          <p v-if="$route.query.pad" class="small">Лист 4-2 · проверьте тип, толщину и расположение подкладок. Эта таблица не подтверждает схему установки.</p>
          <p class="small">Если код верный, оставьте его. Сверьте единицу, цену и применимость. Для фурнитуры проверьте нагрузку. После сверки измените «Данные». Правки сохраняются в общем справочнике при выходе из поля. Вернитесь в расчёт и пересчитайте изделие.</p>
          <section v-for="group in reviewGroups" :key="group.table">
            <h3>{{group.title}} · {{group.ids.size}}</h3>
            <editable-table edit-only :table="group.table" :cols="group.cols" :filter="group.filter" :review-count="group.ids.size" @changed="group.table==='articles' && patchLookup('articles',$event)"/>
          </section>
        </div>
        <price-tree v-else-if="table==='prices'"/>
      <template v-else-if="table === 'articles'">
        <div class="cat-tools">
          <select v-model="roleFilter"><option value="">Все роли</option><option v-for="r in ROLES.filter((x) => !x.v.startsWith('reinf_'))" :key="r.v" :value="r.v">{{ r.t }}</option></select>
          <input class="search" v-model.trim="q" placeholder="Поиск по артикулу или названию">
          <span class="cat-tools__sp"></span>
          <span class="muted small">Показано: <b>{{ shownArticles.length }}</b></span>
          <a class="btn btn--ghost btn--xs" :href="'/api/prices/export' + (shownArticles.length < artTotal ? '?ids=' + shownArticles.map((a) => a.id).join(',') : '')"
             title="Excel с ценами показанных позиций: поменяйте цены, валюту, поставщика, код 1С и загрузите обратно">⬇ Прайс Excel</a>
          <label class="btn btn--ghost btn--xs price-bar__file" title="Загрузить прайс, выгруженный из программы: строки находятся по ID">⬆ Загрузить прайс
            <input type="file" accept=".xlsx" @change="importPrices"></label>
          <button class="btn btn--xs" title="Прайс поставщика в любом виде (Excel или CSV): цены находятся по артикулу в номенклатуре и каталогах фурнитуры" @click="supImport = true">⬆ Прайс поставщика</button>
          <price-import v-if="supImport" @close="supImport = false" @done="loadLookups('articles')"/>
        </div>
        <div class="role-chips">
          <button v-for="r in roleChips" :key="r.v" type="button" class="chip" :class="{ 'is-active': roleFilter === r.v }" @click="roleFilter = roleFilter === r.v ? '' : r.v">{{ r.t }}</button>
        </div>
        <details class="fold cat-how"><summary>Как считается</summary>
          <p>Цена — себестоимость за единицу. Поставщик позиции выбирается в «Едином прайсе» — колонка «Поставщик», там же его можно создать.
          Кратность — упаковка или хлыст: закупка округляется вверх до неё (у профиля — до целых хлыстов по раскрою).
          Армирование — в разделе <router-link to="/catalog/reinf">«Армирование»</router-link>, доборы — в <router-link to="/catalog/addons">«Доборах»</router-link>,
          подоконники и откосы — в <router-link to="/catalog/sills">«Подоконниках, отливах, откосах»</router-link>.</p>
          <p>Стеклопакеты своего производства: спейсер (хлыст — длина в «Хлыст, мм»), уголки и прямые соединители рамки, бутил, тиокол, молекулярное сито — роли «Стеклопакет: …».
          По ним считаются раскрой рамок и расход для цеха и закупки, а у стеклопакетов с галочкой «Своя сборка» («Заполнения») — и цена: стёкла за м² + эти материалы
          (спейсер — за метр; цена за хлыст делится на его длину). Ширина рамки, вид и бутил видны при выборе роли.</p></details>
        <editable-table table="articles" :cols="articleColsAll" :filter="articleFilter" :defaults="{ role: roleFilter || 'kit', system_id: sysIdFilter, ...DEALER_DEF, ...(roleFilter === 'spacer' ? { spacer_butyl: 0 } : {}) }" @changed="patchLookup('articles', $event)"/>
      </template>
      <template v-else-if="table === 'reinf'">
        <reinf-matrix/>
      </template>
      <template v-else-if="table === 'addons'">
        <details class="fold"><summary>Чертежи производителей · проверка стыков</summary>
          <p>До включения справочных артикулов проверьте серию, заход профиля, крепёж, армирование, длину хлыста и цену.</p>
          <a target="_blank" rel="noopener noreferrer" href="https://fk-kunststoffe.kz/ks-helios/">Funke Helios · уплотнение</a> ·
          <a target="_blank" rel="noopener noreferrer" href="https://www.veka.ru/upload/iblock/831/Обзор_систем_VEKA.pdf#page=154">VEKA · раздел 9</a> ·
          <a target="_blank" rel="noopener noreferrer" href="https://www.rehau.com/downloads/478948/70мм-допълнителни-профили-de.pdf#page=21">REHAU · 70 мм</a>
        </details>
        <!-- Виды доборов карточками: рисунок сечения, сколько позиций; щелчок — только этот вид -->
        <div class="addon-kinds">
          <button v-for="k in ADDON_KINDS" :key="k.k" type="button" class="addon-kind" :class="{ 'is-on': addonKind === k.k, 'is-empty': !addonKindCount(k) }"
                  @click="addonKind = addonKind === k.k ? '' : k.k">
            <span class="addon-kind__pic" v-html="kindIcon(k)"></span>
            <span class="addon-kind__t"><b>{{ k.t }}</b><small>{{ addonKindCount(k) }} поз.</small></span>
          </button>
        </div>
        <details class="fold cat-how"><summary>Как считается</summary>
          <p>Доборы добавляются в конструкторе по сторонам изделия. «Добавка к габариту» — на сколько мм элемент увеличивает размер с этой стороны
            (в режиме «по проёму» изделие уменьшается на эту величину; у нащельника — 0). Соединители (труба с адаптером, угловой квадрат, H-профиль, «лапша») ставятся между блоками составного изделия:
            «Лицо изнутри / снаружи» — видимая ширина, «Разница глубины» — блоки разной монтажной глубины. Пилястра — снаружи на импост.
            «Армирование» — металл внутри добора: выбран — считается и режется (длина = добор − 2 × «Отступ арм.»), пусто — добор без металла.
            «Бренд» и «Глубина» — добор только для систем этого бренда и монтажной глубины (например, ПРОПЛЕКС 58 мм); пусто — подходит ко всем.</p></details>
        <editable-table table="articles" :cols="addonCols" :filter="addonFilter" @changed="patchLookup('articles', $event)"
          :defaults="{ role: 'addon', unit: 'м', waste_pct: 5, pack_qty: 6, addon_size: 20, ...addonFitDefaults, ...addonKindDefaults }"/>
      </template>
      <template v-else-if="table === 'glass'">
        <div class="cat-tools">
          <span class="fill-stats"><b>{{ glassStats.on }}</b> из {{ glassStats.all }} включено</span>
          <details class="fold cat-how cat-how--inline"><summary>Как устроено</summary>
            <p>Дерево: <b>группа → вид стекла → толщины</b> — так же в подборе конструктора. Щёлкните по группе, чтобы раскрыть.
              Позиции одного вида (например, «Бронза» 24 / 32 / 40 мм) — с одинаковым «Видом». <b>Закалка — не отдельная позиция</b>, а опция ниже:
              любой стеклопакет можно сделать калёным в ячейке конструктора. «Сечение» рисуется по формуле: 4-16-4i — два стекла и рамка.</p>
            <p><b>Своя сборка</b> — стеклопакет собираем сами: «Цена м²» — только стёкла, а рамка (спейсер с запасом на раскрой, уголки или
              соединители), бутил, тиокол и молекулярное сито считаются по размеру стеклопакета отдельными строками спецификации (раздел
              «Стеклопакеты», та же наценка). Материалы и нормы — «Номенклатура и цены» (роли «Стеклопакет: …») и «Правила → Стеклопакеты».
              Без галочки — заказной: цена м² — готовый стеклопакет, в раскрой спейсера он не идёт.</p></details>
        </div>
        <!-- Стекло по формуле: набрать формулу — толщина, камеры и масса считаются сами; видно, в какие алюминиевые серии встаёт -->
        <details class="fold gform" @toggle="$event.target.open && loadGfSystems()">
          <summary>Собрать стеклопакет по формуле <small>толщина, камеры и масса — сами; подходит ли к алюминиевым сериям</small></summary>
          <div class="gform__row">
            <input v-model="gf.text" class="gform__in" placeholder="6зак-14Ar-4-14-4.4.1" @keydown.enter.prevent="gfAdd">
            <input v-model.number="gf.price" type="number" min="0" class="gform__price" placeholder="цена м²" title="Цена за м², ₸ (можно внести позже)">
            <button type="button" class="btn" :disabled="!gfRes || gfRes.errors.length > 0 || gf.busy" @click="gfAdd">Добавить в заполнения</button>
          </div>
          <p class="muted small">Снаружи внутрь, через дефис: стекло — рамка — стекло. Стекло: 4, 6, 4i, 6зак, триплекс 3.3.1 / 4.4.1. Рамка: 10, 14, 16Ar (с аргоном).</p>
          <div v-if="gfRes" class="gform__res">
            <p v-for="e in gfRes.errors" :key="e" class="gform__err">{{ e }}</p>
            <template v-if="!gfRes.errors.length">
              <p><b>{{ gfName }}</b> · толщина <b>{{ gfRes.thickness }} мм</b> · камер: {{ gfRes.chambers }} · масса ≈ <b>{{ gfRes.weight }} кг/м²</b></p>
              <p class="muted small">{{ gfRes.panes.map((x) => x.label).join(' + ') }}<span v-if="gfRes.frames.length"> · рамки: {{ gfRes.frames.map((x) => x.mm + ' мм' + (x.gas ? ' ' + x.gas : '')).join(', ') }}</span></p>
              <p v-if="gfFit.yes.length || gfFit.no.length" class="small">Алюминий: <span v-if="gfFit.yes.length" class="gform__ok">встаёт — {{ gfFit.yes.join(', ') }}</span>
                <span v-if="gfFit.no.length" class="gform__no"><template v-if="gfFit.yes.length"> · </template>не встаёт — {{ gfFit.no.join(', ') }}</span></p>
              <p v-if="gf.done" class="gform__ok small">{{ gf.done }}</p>
            </template>
          </div>
        </details>
        <p v-if="$route.query.group==='lambri'" class="muted">Ламбри 100 × 24 мм · укажите массу в кг/м² по паспорту. В едином прайсе цена за метр, здесь за м² (10 погонных метров). <router-link to="/catalog/glass">Все заполнения</router-link></p>
        <editable-table :key="'glass' + gf.n" table="glass" :cols="glassCols" group-by="category" :groups="GLASS_GROUPS" :collapsible="$route.query.group!=='lambri'" :filter="$route.query.group==='lambri'?r=>r.category==='Ламбри':null" :row-sort="glassSort"
          :defaults="{ kind: 'glass', thickness: 24, chambers: 1, min_area: 0.3, sort: 100, subgroup: null, tint: '#bcdcf0', igu_own: 0 }" @changed="loadGlassStats"/>
        <details class="fold" style="margin-top: 10px">
          <summary>Опции стекла: закалка (калёное), плёнки, аргон, раскладка <small>для любого стеклопакета, выбираются в ячейке</small></summary>
          <editable-table table="glass_options" :cols="glassOptCols" :defaults="{ min_area: 0.3, sort: 100 }"/>
        </details>
        <details class="fold" style="margin-top: 10px">
          <summary>Раскладка и фальш-переплёт <small>цвет, ширина, цена за метр и за крестовину — выбираются у стекла в изделии</small></summary>
          <p class="muted small">Длина шпроса в стеклопакете = сторона стекла − 2 × (рамка от края + высота рамки + зазор у торца) — настройки
            «Сборка стеклопакетов» (раскладка). Фальш-переплёт — по световому проёму, «Сторон» — клеится с одной или с двух сторон стекла.</p>
          <editable-table table="glass_bars" :cols="glassBarCols" :defaults="{ kind: 'inside', width_mm: 18, hex: '#c9a54a', sides: 2, sort: 100 }"/>
        </details>
      </template>
      <template v-else-if="table === 'hardware'">
        <!-- Главное — переход в конструктор комплектаций; остальное — по подвкладкам, без длинной ленты -->
        <div class="hw-go">
          <div class="hw-go__txt">
            <b>🔩 Комплектации фурнитуры — что ставится на створку</b>
            <span>Приводы, ножницы, петли, цапфы, варианты (11 / 8 мм, грибок…), цена на створку — с картинками, по брендам.</span>
          </div>
          <router-link to="/hw-kits" class="btn">Открыть настройку →</router-link>
        </div>
        <div class="hw-go__kits">
          <span class="muted small">Сразу к набору:</span>
          <router-link v-for="h in kitHw" :key="h.id" :to="'/hw-kits/' + h.id" class="chip">{{ h.kind === 'door' ? '🚪' : '⚙' }} {{ h.name }}</router-link>
        </div>
        <div class="seg hw-part">
          <button v-for="(t, k) in HW_PARTS" :key="k" type="button" :class="{ 'is-active': hwPart === k }" @click="hwPart = k">{{ t }}</button>
        </div>
        <template v-if="hwPart === 'nom'">
        <div class="hw-nom">
          <p class="muted small">Перечень товаров по каталогам (бренд или отдел: VHS, Roto, ручки, прочая фурнитура…): артикул, наименование, цена, упаковка,
            саморезы (сколько и каким артикулом), цапфы, ось 9/13, диапазоны по фальцу (FFB — ширина, FFH — высота), масса створки.
            Состав наборов и опции створки ссылаются на эти товары — цену и наименование меняете здесь, расчёт и закупка берут их отсюда.</p>
          <div v-if="['Winkhaus activPilot Concept PVC','Roto NX PVC · группа P'].includes(lookups.hw_catalogs.find(a=>a.id===hwCat)?.name)" class="muted small">Справочные позиции отключены до сверки цен, размеров и правил подбора. <a target="_blank" rel="noopener noreferrer" :href="lookups.hw_catalogs.find(a=>a.id===hwCat)?.brand==='Roto'?'https://doc.roto.ru/Files/NX/Roto_NX_montage_PVC_gruppe-P_up.pdf#page=15':'https://www.winkhaus.com/medias/FBT_activPilot_Concept_PVC_KT_106_163_072019_en.pdf?attachment=true&amp;context=bWFzdGVyfHJvb3R8MzY4NjQwOTB8YXBwbGljYXRpb24vcGRmfGFHSTRMMmhtTVM4NU9USXpNemd4TkRZeE1ESXlMbkJrWmd8ZGY2MTNkZTcxMmUyOTBjODhiM2ExYTU3OTQzMjg2YmI0ZTA5YTM0NTRmODMwYWNlM2MxNTA0N2FiNjBmNzczMA'">Открыть документацию</a></div>
        <div class="hw-cats">
            <button v-for="cat in lookups.hw_catalogs" :key="cat.id" type="button" class="hw-cat" :class="{ 'is-active': hwCat === cat.id, 'is-off': cat.active == 0 }" @click="hwCat = cat.id">
              <b>{{ cat.name }}</b><small>{{ HW_CAT_KINDS[cat.kind] || cat.kind }} · {{ hwArtCount(cat.id) }} поз.{{ cat.currency === 'RUB' ? ' · ₽' : '' }}</small>
            </button>
          </div>
          <details class="fold">
            <summary>Каталоги: добавить, поставщик, валюта <small>{{ lookups.hw_catalogs.length }}</small></summary>
            <editable-table table="hw_catalogs" :cols="hwCatCols" :defaults="{ kind: 'accessory', currency: 'KZT', sort: 100 }" @changed="loadLookups('hw_catalogs')"/>
          </details>
          <p v-if="hwNotice" role="status">{{hwNotice}}</p>
          <div class="hw-nom__search"><futur-button v-if="/футурус|futur/i.test(lookups.hw_catalogs.find(a=>a.id===hwCat)?.name||'')" :gallery="true" label="ФУТУРУСС · 3D"/><input v-model.trim="hwSearch" placeholder="Поиск: артикул или наименование"><span class="muted small">цены — за единицу в валюте каталога</span></div>
          <editable-table v-if="hwCat" :key="'hc' + hwCat" table="hw_articles" :query="'catalog_id=' + hwCat" :cols="hwArtCols" :filter="hwArtFilter"
                          group-by="grp" :collapsible="!hwSearch" :defaults="{ catalog_id: hwCat, grp: 'Прочее', unit: 'шт', mount_on: 'sash', sort: 100 }" @changed="patchLookup('hw_articles', $event)"/>
        </div>
        </template>
        <template v-else-if="hwPart === 'sets'">
          <p class="muted small">Наборы фурнитуры и бренд. Оконная — цена комплекта на створку по типу открывания (когда у набора нет состава по деталям).
            Дверная — замок, цилиндр, гарнитур (поле «Ручка»), петли и доводчик. Состав по деталям настраивается в «Комплектациях фурнитуры».</p>
          <button v-if="focusSet" type="button" class="btn btn--sm" @click="focusSet=0">Показать все наборы</button>
          <editable-table table="hardware" :edit-only="!!focusSet" :filter="focusSet ? r=>+r.id===focusSet : null" :limit-field="focusSet?'max_sash_kg':''" :cols="hardwareCols" @changed="loadLookups('hardware')"/>
        </template>
        <template v-else-if="hwPart === 'opts'">
          <p class="muted small">Что можно выбрать для створки: петли, прижимы, ручку, замок, сердцевину, доп. функции. Описание — простыми словами, его видит менеджер и клиент.
            «Выбор»: одно — одна опция в группе (как переключатель), несколько — галочки. «Для»: window — все окна, door — двери или виды открывания через запятую (turn, tilt_turn, tilt).
            Цена — полная цена товара: на створку, на каждый прижим или на каждую петлю. Выбранные петли, замок и цилиндр ставятся в спецификацию вместо обычных. «По умолч.» — что стоит, пока не выбрали другое.</p>
          <editable-table table="hw_options" :cols="hwOptCols" group-by="grp" :defaults="{ choice: 'many', applies: 'window', per: 'sash', place: 'any', icon: '•', sort: 100 }" @changed="loadLookups('hw_options')"/>
          <h3 class="card__title" style="margin-top: 12px">Состав опций — какие товары ставятся</h3>
          <p class="muted small">Прочая фурнитура (защёлки, ограничители, микропроветривание, детские замки, подъёмники…): у опции — товары из номенклатуры и сколько:
            на створку, на каждую цапфу или на каждую петлю. Цена опции тогда = сумма товаров (поле «Цена» опции складывается с ними, обычно 0).
            Свою фурнитуру: добавьте товар в каталог «Прочая фурнитура», создайте опцию (где ставится, для каких створок, размеры) и привяжите товар здесь.</p>
          <editable-table table="hw_option_items" :cols="hwOptItemCols" group-by="option_id" :group-labels="hwOptLabels" :defaults="{ option_id: lookups.hw_options[0]?.id, qty: 1, per: 'sash', sort: 100 }" @changed="loadHwOptItems"/>
        </template>
        <template v-else>
          <p class="muted small">Состав набора можно получить от поставщика в Excel: скачайте шаблон, отправьте поставщику, загрузите заполненный файл.
            Детали появятся в «Комплектациях фурнитуры» — там их и проверяйте (сборка, узлы, проверка размеров).</p>
          <div class="hw-items__head">
            <select v-model.number="hwId" class="hw-items__pick">
              <option v-for="h in kitHw" :key="h.id" :value="h.id">{{ h.kind === 'door' ? '🚪 ' : '' }}{{ h.name }}</option>
            </select>
            <router-link v-if="hwId" :to="'/hw-kits/' + hwId" class="btn btn--sm btn--ghost">⚙ Открыть набор</router-link>
          </div>
          <ol class="hw-steps">
            <li><a class="btn btn--sm" :href="'/api/hardware/' + hwId + '/template'" :class="{ 'is-disabled': !hwId }">⬇ Шаблон Excel для поставщика</a>
              <span class="muted small">— в файле лист с колонками и лист «Как заполнять».</span></li>
            <li><label class="btn btn--sm btn--ghost">⬆ Загрузить заполненный файл<input type="file" accept=".xlsx,.csv" hidden @change="importHw"></label>
              <span class="muted small">— .xlsx или .csv; состав этого набора будет заменён.</span></li>
          </ol>
          <p v-if="hwMsg" class="alert" :class="hwOk ? 'alert--ok' : 'alert--error'" style="white-space: pre-line">{{ hwMsg }}</p>
        </template>
      </template>
      <template v-else-if="table === 'colors'">
        <!-- Палитра: как цвета выглядят, что стоят -->
        <div class="pal">
          <div v-for="c in palette" :key="c.id" class="pal__c" :class="{ 'is-off': c.active == 0 }" :title="c.name + (c.code ? ' · ' + c.code : '')">
            <span class="pal__sw" :class="{ 'pal__sw--wood': c.texture === 'wood' }" :style="{ '--sw': c.hex || '#ffffff' }"></span>
            <b>{{ c.name }}</b>
            <small>{{ c.mass == 1 ? 'в массе' + (+c.mass_pct ? ' +' + c.mass_pct + ' %' : '') : (+c.price_per_m ? money(c.price_per_m) + '/м' + (+c.lam_pct ? ' +' + c.lam_pct + ' %' : '') : 'без плёнки') }}</small>
          </div>
        </div>
        <details class="fold cat-how"><summary>Как считается ламинация</summary>
          <div class="formula">
            <div><b>Ламинация стороны</b> = (рама + створки + импосты [+ доборы]) [+ штапик — только внутри] × (1 + запас %) × цена за п.м.</div>
            <div class="muted small">Если сумма меньше минимальной — берётся минимальная стоимость за сторону. Белый (цена 0) — без ламинации.
              «Текстура под дерево» рисуется на чертеже. Основа — цвет профиля в массе (для заметок производства).</div>
          </div>
          <settings-form grp="lamination"/>
        </details>
        <h3 class="cat-h3">Цвета профиля</h3>
        <editable-table table="colors" :cols="colorCols" @changed="loadColors"/>
        <!-- Ламинация по позициям: у каждого профиля своя цена (разная ширина плёнки) -->
        <h3 class="cat-h3">Ламинация по профилям <small>цена одной стороны за метр</small></h3>
        <system-tree bar v-model="sysFilter" :systems="lookups.systems" :items="lookups.articles.filter(lamFilter)"/>
        <p class="muted small">Рама, створка, импост, штапик, порог и каждый добор — отдельно (у них разная ширина). Ламинация изделия = Σ по профилям: метры × цена профиля × (1 + надбавка плёнки %).
          Пусто — цена плёнки из таблицы цветов. Начальные цены — 15 ₸ за мм видимой ширины (рама 63 мм → 950 ₸).</p>
        <editable-table table="articles" edit-only :cols="lamCols" :filter="lamFilterSys" group-by="system_id" :group-labels="lamGroupLabels" collapsible :row-sort="lamSort" @changed="patchLookup('articles', $event)"/>
      </template>
      <template v-else-if="table === 'hw_kits'">
        <p class="muted small">На алюминиевой системе каждая створка получает один комплект фурнитуры — одной строкой, без подетального состава. Комплект подбирается по виду открывания
          и массе створки. Для поворотных, откидных и поворотно-откидных окон автоматически подбирается комплект HOPO. Если предел массы не указан, нужна проверка по каталогу. На створке комплект можно выбрать вручную; цвет (серебро или чёрный) — в строке параметров изделия.
          «Цена, чёрный» — если чёрный стоит иначе (0 — как серебро). Наборы ПВХ к алюминию не применяются. «Ориентир» — цена или нагрузка не подтверждены поставщиком.<br>
          <b>Дверные позиции</b> (вид «дверь: …») — петли (двух- и трёхсекционные, накладные), ручки и ручки-скобы разной длины, замки, цилиндры, ответные планки, доводчики любых марок: каждая позиция — своей строкой с ценой за штуку.
          Выбираются в окне дверной створки, количество петель и ручек задаётся там же. Дверь можно считать комплектом, комплектом с добавками (например, доводчик) или целиком по позициям — «без комплекта».</p>
        <details class="small"><summary>Как настроить подбор ручки, замка и планки</summary>
          <p>Укажите артикул, подтверждённую цену, форму и длину ручки. Для поштучной продажи добавьте «1 шт» в название ручки. На дверь пойдут две штуки. Для пары укажите цену пары.</p>
          <p>Для замка и ответной планки выберите «роликовый замок / планка» в поле «На чертеже». Для деталей ПВХ укажите «для ПВХ» в примечании каждой позиции. По умолчанию позиции относятся к алюминию.</p>
          <p>Если вариантов несколько, добавьте в примечание ручки и планки «Замок: артикул замка», в карточку замка — «Планка: артикул планки». Для привязки к профилю добавьте «Система: код системы». Разделяйте записи точкой с запятой.</p>
        </details>
        <button v-if="kitFocus" type="button" class="btn btn--sm" @click="kitFocus=0">Комплект № {{kitFocus}} · показать все</button>
        <editable-table table="hw_kits" :limit-field="kitFocus && $route.query.limit==='kg_to'?'kg_to':''" :filter="kitFocus ? row=>+row.id===kitFocus : null" :cols="kitCols" :defaults="{ opening: 'tilt_turn', price: 0, price_black: 0, data_status: 'est', sort: 100, active: 1 }"/>
      </template>
      <template v-else-if="table === 'coatings'">
        <p class="muted small">Покрытие выбирается в изделии на алюминиевой системе (окошко «Цвет»). Покраска идёт в спецификацию отдельной строкой «Покрытие профиля»:
          за кг окрашиваемого профиля, за погонный метр или процентом от стоимости профиля. Красятся рама, створка, импост, штапик, порог, крышка фасада и свои доборы системы.
          «Образец» — цвет на чертеже для покрытий с постоянным цветом; пусто — цвет задаётся номером RAL в изделии. Доплата за разное покрытие снаружи и изнутри — «Правила конструктора → Параметры расчёта».</p>
        <editable-table table="coatings" :cols="coatCols" :defaults="{ kind: 'ral', price_mode: 'kg', price: 0, sort: 100, active: 1 }"/>
      </template>
      <template v-else-if="table === 'acc_colors'">
        <div class="pal-g">
          <div v-for="g in accPalette" :key="g.v" class="pal-g__row">
            <b class="pal-g__t">{{ g.t }} <small>{{ g.per }}</small></b>
            <span v-for="c in g.list" :key="c.id" class="pal-chip" :class="{ 'is-base': c.is_default == 1, 'is-off': c.active == 0 }" :title="c.is_default == 1 ? 'Базовый — без доплаты' : 'Доплата ' + money(c.price_add)">
              <i :style="{ background: c.hex || '#ccc' }"></i>{{ c.name }}<small>{{ c.is_default == 1 ? 'базовый' : '+' + money(c.price_add) }}</small></span>
            <span v-if="!g.list.length" class="muted small">нет цветов</span>
          </div>
        </div>
        <p class="muted small">Один цвет в каждой группе — базовый (без доплаты). Доплата — за единицу: ручка — шт, накладки — комплект на створку, уплотнитель — п.м., подоконник — м², отлив — п.м.</p>
        <editable-table table="acc_colors" :cols="accCols" :defaults="{ element: 'handle', hex: '#cccccc', price_add: 0, is_default: 0, sort: 90 }" @changed="loadAccColors"/>
      </template>
      <template v-else-if="table === 'mount'">
        <details class="fold cat-how"><summary>Как считается</summary>
          <p>Монтаж включают в расчёте галочкой «Монтаж»; кнопка рядом открывает окно «Монтаж»: тип стены, четверть, слои шва и услуги.
          <b>Работа</b> — «Монтаж окна за м²» из <router-link to="/settings">«Параметров расчёта»</router-link>, плюс надбавка типа стены (%).
          <b>Крепёж</b> — анкерная пластина или шуруп через раму (шуруп по бетону, турбошуруп): по умолчанию — у типа стены, в расчёте можно сменить; длина шурупа подбирается сама. Зазоры проёма у стены — если пусто, из «Параметров расчёта».
          <b>Шов</b> — по слою на выбор: снаружи, середина, внутри; на метр рамы или на м² изделия.
          <b>Услуги</b> — доставка, кран, манипулятор и т. п.: на изделие, на м², на метр рамы или % от работы «монтаж»; в расчёте у каждой услуги можно поменять количество и цену.</p>
          <p>Пока в расчёте окно «Монтаж» не открывали, монтажные материалы считаются по-старому — правилами комплектации «при монтаже».
          Когда окно открыто, крепёж и слои шва берутся отсюда, а правила с теми же товарами не дублируются. Наценка на монтаж применяется сверху.</p>
        </details>
        <h3 class="cat-h3">Типы стены</h3>
        <editable-table table="wall_types" :cols="wallCols" :defaults="{ rate_pct: 0, fix_qty: 1.45, fix2_qty: 0, sort: 100 }"/>
        <h3 class="cat-h3">Крепёж <small>анкерные пластины, шурупы по бетону, турбошурупы — по длинам</small></h3>
        <p class="muted small">Шуруп через раму: нужная длина = глубина рамы системы + монтажный зазор + заход в стену (у типа стены); берётся ближайшая длина не короче. Количество — по сторонам рамы: у углов на отступе, между ними не реже шага.</p>
        <editable-table table="mount_fixings" :cols="fixCols" group-by="grp" :group-labels="fixGrpLabels" :defaults="{ kind: 'screw', step_mm: 700, offset_mm: 150, add_qty: 0, sort: 100 }" @changed="loadFix"/>
        <h3 class="cat-h3">Слои монтажного шва</h3>
        <editable-table table="seam_layers" :cols="seamCols" group-by="layer" :group-labels="SEAM_LABELS" :defaults="{ layer: 'out', per: 'frame_m', qty: 1, sort: 100 }"/>
        <p class="muted small">Ширина ленты пишется в её названии в спецификации («Лента диффузионная 100 мм»). В расчёте в окне «Монтаж» можно выбрать другую: если в справочнике есть та же лента этой ширины (ширина в названии товара), берётся она со своей ценой, иначе — та же лента по своей цене.</p>
        <settings-form grp="mount"/>
        <h3 class="cat-h3">Услуги <small>доставка, кран, манипулятор, демонтаж…</small></h3>
        <editable-table table="install_services" :cols="svcCols" :defaults="{ unit: 'шт', per: 'item', qty: 1, sort: 100 }"/>
        <h3 class="cat-h3">Монтажные материалы <small>цены крепежа, лент, пены</small></h3>
        <editable-table table="articles" :cols="mountArtCols" :filter="mountFilter"
                        :defaults="{ role: 'kit', unit: 'шт', category: 'Монтаж', system_id: null, ...DEALER_DEF }" @changed="patchLookup('articles', $event)"/>
      </template>
      <template v-else-if="table === 'mosquito'">
        <details class="fold cat-how"><summary>Как считается</summary>
          <p>Москитная сетка считается из системы: рамка из профиля, 4 уголка, шнур (резинка) по периметру,
          крепления и ручки, сборка. Размер сетки = световой проём + «запас» с каждой стороны. Полотно — за м² с отходом. Систему и полотно выбирают в конструкторе (для изделия или створки).
          Цвета сеток и доплата за цвет — в <router-link to="/catalog/acc_colors">«Цветах комплектующих»</router-link>.</p>
          <p><b>Раскрой.</b> Профиль рамки режется в раскрое отдельной группой «Москитная система», каждый цвет — из своих хлыстов: отрезок = сторона рамки − 2 × «вычет на уголок»,
          рез всегда прямой (90°): рамку собирают на уголках, поэтому задайте у системы «вычет на уголок» (0 — отрезок равен стороне рамки).
          Высокой рамке ставится поперечина (с высоты «поперечина с высоты»): отрезок = ширина − 2 × «вычет на соединитель», 2 соединителя. Хлыст — у артикула, иначе длина хлыста москитного профиля из <router-link to="/rules/calc">«Параметров расчёта»</router-link> (6000 мм).
          Полотно режется из рулона поперёк, рядами: кусок = рамка + «припуск полотна» с каждой стороны (пусто — из «Параметров расчёта», 30 мм);
          ширина и длина рулона — у полотна (пусто — из «Параметров расчёта»: 1400 мм и 30 м). Цена полотна от раскроя не меняется — по-прежнему за м² с отходом.</p></details>
        <h3 class="cat-h3">Системы</h3>
        <editable-table table="mosq_systems" :cols="mosqSysCols" :defaults="{ cut_angle: 90, mount_qty: 4, handle_qty: 2, size_add: 20, sort: 100 }" @changed="loadMosqSys"/>
        <h3 class="cat-h3">Комплект системы <small>что ещё ставится на каждую сетку — сверх уголков, шнура, креплений и ручек</small></h3>
        <p class="muted small">Фиксаторы, плунжеры, щётка, ручки-язычки, пружины и т. п.: товар из «Комплектующих» и сколько — на сетку, на угол (×4), на метр периметра рамки или на поперечину.
          Всё попадает в цену сетки, в заказ поставщику и в документ цеха «Москитные сетки: раскрой и комплектация».</p>
        <editable-table table="mosq_kit" :cols="mosqKitCols" group-by="system_id" :group-labels="mosqSysLabels"
                        :defaults="{ system_id: mosqSys[0]?.id, qty: 1, per: 'net', sort: 100 }"/>
        <h3 class="cat-h3">Полотна</h3>
        <editable-table table="mosq_meshes" :cols="mosqMeshCols" :defaults="{ waste_pct: 10, sort: 100 }"/>
        <h3 class="cat-h3">Комплектующие <small>профиль, уголки, шнур, крепления, ручки</small></h3>
        <editable-table table="articles" :cols="mosqArtCols" :filter="mosqFilter"
                        :defaults="{ role: 'mosq_kit', unit: 'шт', category: 'Москитные сетки', system_id: null, ...DEALER_DEF }" @changed="patchLookup('articles', $event)"/>
      </template>
      <template v-else-if="table === 'sills'">
        <!-- Узел примыкания: где что стоит; номера — как в таблице -->
        <div class="sill-fig">
          <figure>
            <div v-html="SILL_SVG_PLAN"></div>
            <figcaption>Откос — разрез сбоку окна (вид сверху)</figcaption>
          </figure>
          <figure>
            <div v-html="SILL_SVG_SECT"></div>
            <figcaption>Подоконник и отлив — разрез по низу окна</figcaption>
          </figure>
          <ol class="sill-leg">
            <li v-for="r in SILL_ROLES" :key="r.v"><span class="cat-num">{{ r.n || '—' }}</span><span><b>{{ r.t }}</b>
              <small>{{ sillPrice(r.v) }}</small></span></li>
          </ol>
        </div>
        <details class="fold cat-how"><summary>Как считается</summary>
          <p><b>Подоконник</b> — длина × глубина, м² (+ отход); <b>отлив</b> — по длине, м;
            <b>отлив и нащельник по размерам</b> — развёртка (сумма сторон) × длина, м². Глубину выбирают в конструкторе («Подоконник, отлив, откосы»).
            <b>Откосы</b> — по сторонам (слева, справа, сверху): панель = длина сторон × глубина откоса, м²; стартовый профиль — у рамы по длине сторон;
            F-профиль — по наружному краю (у верхних углов длиннее на глубину откоса); утеплитель — под панель, м².
            Работа «Монтаж откосов» — за погонный метр, в <router-link to="/rules/labor">«Правилах → Работы и монтаж»</router-link>.
            Цвет подоконника и отлива с доплатой — в <router-link to="/catalog/acc_colors">«Цветах комплектующих»</router-link>.</p></details>
        <editable-table table="articles" :cols="sillCols" :filter="sillFilter" :row-sort="sillSort"
                        :defaults="{ role: 'slope', unit: 'м²', waste_pct: 10, category: 'Подоконники, отливы, сетки', system_id: null, ...DEALER_DEF }" @changed="patchLookup('articles', $event)"/>
      </template>
      <template v-else-if="table === 'suppliers'">
        <editable-table table="suppliers" :cols="supplierCols" @changed="loadLookups('suppliers')"/>
      </template>
      <template v-else>
        <div class="cat-go">
          <span>Все параметры одной системы — профили, вычеты, заполнение, порог, фурнитура — на одной странице.</span>
          <router-link to="/bases" class="btn btn--sm">Открыть систему →</router-link>
        </div>
        <details class="fold cat-how"><summary>Как добавить</summary>
          <p>Дерево: <b>бренд → его системы</b>. Щёлкните по бренду, чтобы раскрыть. Новую систему добавляйте кнопкой «+ добавить» в строке бренда;
          новый бренд — «+ Добавить строку» и название бренда в колонке «Бренд» (галочка «все колонки»). «Проверка» — всё ли настроено у системы.</p></details>
        <editable-table table="systems" :cols="systemCols" group-by="brand" :groups="SYSTEM_BRANDS" collapsible
          :defaults="{ kind: 'window', depth_mm: 70, chambers: 5, glass_min: 24, glass_max: 42, frame_h: 63, sash_h: 77, mullion_h: 82, sash_overlap: 28, mullion_add: 22.5, bead_add: 20, falz_deduct: 40, threshold_overlap: 8, reinf_inset_sash: 67, glass_bite: 14, sort: 200 }"
          @changed="loadLookups('systems')"/>
      </template>
        <!-- Проверка системы: всё ли настроено -->
        <div v-if="sysCheck" class="modal-back" @click.self="sysCheck = null">
          <div class="modal fit-modal chk-modal">
            <div class="modal__head"><b>Проверка системы «{{ sysCheck.name }}»</b>
              <button type="button" class="icon-btn" @click="sysCheck = null">✕</button></div>
            <div class="fit-modal__sec" v-if="sysCheck.res">
              <span class="chk-sum chk-sum--error" v-if="sysCheck.res.summary.error">✕ {{ sysCheck.res.summary.error }} ошиб.</span>
              <span class="chk-sum chk-sum--warn" v-if="sysCheck.res.summary.warn">! {{ sysCheck.res.summary.warn }} замеч.</span>
              <span class="chk-sum chk-sum--ok">✓ {{ sysCheck.res.summary.ok }} в порядке</span>
              <button type="button" class="link-btn small" style="margin-left:auto" @click="runCheck(sysCheck.id)">↻ проверить снова</button>
            </div>
            <div class="fit-modal__list">
              <p v-if="!sysCheck.res" class="muted small">Проверяю…</p>
              <div v-else v-for="(it, k) in sysCheck.res.items" :key="k" class="chk-row" :class="'chk-row--' + it.level">
                <span class="chk-row__ico">{{ it.level === 'ok' ? '✓' : it.level === 'warn' ? '!' : '✕' }}</span>
                <span class="chk-row__area">{{ it.area }}</span>
                <span class="chk-row__text">{{ it.text }}</span>
                <router-link v-if="it.link && it.level !== 'ok'" :to="it.link" class="link-btn small" @click="sysCheck = null">исправить →</router-link>
              </div>
            </div>
          </div>
        </div>
    </section>
    </div>
    </div>
  `,
  setup() {
    const route = useRoute();
    const table = computed(() => (TABS[route.params.table] ? route.params.table : route.query.sys ? 'articles' : 'prices'));
    const sysFilter = ref(route.query.sys ? String(route.query.sys) : '');
    watch(() => route.query.sys, (id) => { sysFilter.value = id ? String(id) : ''; });
    const roleFilter = ref('');
    const supFilter = ref('');
    const q = ref(table.value==='articles'?String(route.query.sku||''):'');
    let initiated=false;
    const hwOptItems = ref([]);
    const loadHwOptItems = () => api.adminList('hw_option_items').then((r) => (hwOptItems.value = r.data)).catch(() => {});
    // Номенклатура фурнитуры (~0,4 МБ) и состав опций нужны только на вкладке «Фурнитура» — грузим при первом заходе на неё
    let hwLoaded = false;
    watch(table, (t) => {
      if (t !== 'hardware' || hwLoaded) return;
      hwLoaded = true;
      loadLookups('hw_articles').catch(() => (hwLoaded = false));
      loadHwOptItems();
    }, { immediate: true });
    // Сохранили строку в таблице — поправить справочник на месте, без перезагрузки всего списка (/admin/articles ~0,5 МБ).
    // Добавление, отмена и правка полей, по которым сервер сортирует список, — полная перезагрузка (порядок как раньше).
    const RELOAD_FIELDS = { articles: ['system_id', 'role', 'thickness_mm', 'reinf_cat_id'], hw_articles: ['catalog_id', 'sort', 'grp', 'sku'] };
    function patchLookup(t, ev) {
      const list = lookups[t];
      if (ev?.op === 'update' && ev.row && !RELOAD_FIELDS[t].includes(ev.field)) {
        const i = list.findIndex((a) => a.id === ev.row.id);
        if (i >= 0) { list[i] = { ...list[i], ...ev.row }; return; }
      } else if (ev?.op === 'delete') {
        lookups[t] = list.filter((a) => a.id !== ev.id);
        return;
      }
      return loadLookups(t);
    }
    // Фильтры таблиц — одни и те же функции (новая стрелка в шаблоне на каждой отрисовке заставляла таблицу пересчитываться)
    const mosqFilter = (a) => a.role === 'mosq_profile' || a.role === 'mosq_kit';
    const sillFilter = (a) => SILL_ROLES.some((r) => r.v === a.role);
    const systemsOpt = opt.systems();
    const suppliersOpt = () => lookups.suppliers.map((s) => ({ v: s.id, t: s.name }));
    const sup = { f: 'supplier_id', label: 'Поставщик', type: 'select', options: suppliersOpt, empty: '— не указан —', w: 170 };

    /** Подходит ли позиция под выбранный узел дерева (все / общие / бренд / система). */
    const sysOk = (a, sf) => {
      if (sf === '') return true;
      if (sf === 'general') return a.system_id === null || a.system_id === '' || a.system_id === undefined;
      if (sf.startsWith('brand:')) {
        const sy = lookups.systems.find((x) => String(x.id) === String(a.system_id));
        return !!sy && (sy.brand || 'Прочие') === sf.slice(6);
      }
      return String(a.system_id) === sf;
    };
    // Значения фильтров читаются здесь (а не внутри функции) — иначе таблица не узнает, что фильтр сменился
    // ----- Прайс Excel и поставщик для показанных строк -----
    const shownArticles = computed(() => lookups.articles.filter(articleFilter.value));
    const artTotal = computed(() => lookups.articles.filter((a) => !String(a.role).startsWith('reinf_')).length);
    const bulkSup = ref('');
    async function assignSup() {
      const list = shownArticles.value;
      const name = bulkSup.value === 'none' ? 'без поставщика' : (suppliersOpt().find((o) => String(o.v) === String(bulkSup.value))?.t || '');
      if (!confirm(`Назначить «${name}» для ${list.length} позиций?`)) return;
      try {
        const r = await api.assignSupplier(list.map((a) => a.id), bulkSup.value === 'none' ? null : +bulkSup.value);
        await loadLookups('articles');
        alert('Обновлено позиций: ' + r.data.updated);
      } catch (e) { alert(e.message); }
    }
    const supImport = ref(false);
    async function importPrices(ev) {
      const file = ev.target.files?.[0];
      ev.target.value = '';
      if (!file) return;
      if (!confirm(`Загрузить цены из «${file.name}»? Меняются цена, валюта, поставщик, код 1С и учёт по ID строк.`)) return;
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        const r = await api.pricesImport({ file: btoa(bin) });
        await loadLookups('articles');
        alert('Обновлено позиций: ' + r.data.updated + (r.data.notes.length ? '. Замечания: ' + r.data.notes.join('; ') : ''));
      } catch (e) { alert(e.message); }
    }
    const articleFilter = computed(() => {
      const sf = sysFilter.value, rf = roleFilter.value, sup = supFilter.value, qq = q.value.toLowerCase();
      // Армирование систем заполняется по таблице «Армирование» — здесь его не показываем
      return (a) => !String(a.role).startsWith('reinf_') && sysOk(a, sf) && (!rf || a.role === rf) && (!sup || String(a.supplier_id) === String(sup))
        && (!qq || `${a.sku} ${a.name}`.toLowerCase().includes(qq));
    });
    /** Новая строка — в выбранную систему (если выбрана конкретная система). */
    const sysIdFilter = computed(() => (lookups.systems.some((x) => String(x.id) === sysFilter.value) ? +sysFilter.value : null));
    const artCount = (sf) => lookups.articles.filter((a) => sysOk(a, sf)).length;
    /** Бренды и их системы — для дерева номенклатуры. */
    const brandTree = computed(() => {
      const m = new Map();
      for (const sy of lookups.systems) {
        const b = sy.brand || 'Прочие';
        if (!m.has(b)) m.set(b, { name: b, systems: [] });
        m.get(b).systems.push(sy);
      }
      return [...m.values()];
    });
    const brandOpen = reactive({});
    const toggleBrand = (b) => (brandOpen[b] = !brandOpen[b]);
    const pickBrand = (b) => { sysFilter.value = 'brand:' + b; brandOpen[b] = true; };
    /** Быстрые роли (главное в профиле) — кнопками над таблицей. */
    const roleChips = ROLES.filter((r) => ['frame', 'sash', 'mullion', 'bead', 'seal_contour', 'seal_glass', 'addon', 'kit'].includes(r.v));

    /** Комплектация к заказам дилеров (пена, ленты, анкеры, ручки, откосы): продаётся ли дилерам и по какой цене (тенге). */
    const DEALER_COLS = [
      { f: 'dealer_sale', label: 'Дилерам', type: 'bool',
        hint: 'Продаётся дилерам в комплектацию к заказу (пена, ленты, анкеры, ручки, откосы…). Дилер видит товар, только если указана и цена дилерам' },
      { f: 'dealer_price', label: 'Цена дилерам, ₸', type: 'num', w: 90, placeholder: '—',
        hint: 'Цена продажи в комплектацию, в тенге за единицу — её видят дилер и накладная. Закупочная цена дилеру не показывается. Пусто — дилерам не предлагается' },
    ];
    /** Новая строка — не дилерам (иначе товар без цены продажи сразу попал бы в комплектацию). */
    const DEALER_DEF = { dealer_sale: 0, dealer_price: null };
    const articleColsBase = [
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, empty: '— общая —', w: 150 },
      { f: 'role', label: 'Роль', type: 'select', options: ROLES, w: 160, confirm: 'Сменить роль материала? Роль определяет, как он считается: рама, створка, штапик, армирование, комплектующее…' },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 },
      { f: 'name', label: 'Наименование', type: 'text', w: 230 },
      { f: 'unit', label: 'Ед.', type: 'text', w: 55 },
      { f: 'price', label: 'Цена', type: 'num', w: 85 }, { f: 'currency', label: 'Вал.', type: 'select', w: 62, options: [{ v: 'KZT', t: '₸' }, { v: 'USD', t: '$' }, { v: 'RUB', t: '₽' }], hint: 'Валюта цены: доллары и рубли переводятся в тенге по курсу («Правила конструктора → Параметры расчёта»)' },
      { f: 'waste_pct', label: 'Отход прочих, %', type: 'num', w: 85, more: true, hint:'Для рам, створок и импостов ПВХ действуют нормы длины остатка выше' },
      { f: 'category', label: 'Группа закупки', type: 'select', options: CATEGORIES, empty: 'по роли', w: 170 },
      { f: 'count_mode', label: 'Учёт', type: 'select', w: 110, options: [{ v: 'item', t: 'на изделие' }, { v: 'order', t: 'на заказ' }, { v: 'none', t: 'не учитывать' }],
        hint: 'Комплектовочная ведомость и закупка: на изделие — по каждому; на заказ — один раз на заказ (доставка, упаковка); не учитывать — только в цене' },
      { f: 'ext_code', label: 'Код 1С', type: 'text', w: 90, more: true, hint: 'Код во внешней программе (1С и др.)' },
      { f: 'pack_qty', label: 'Кратность', type: 'num', w: 75, placeholder: '—', hint: 'Упаковка / хлыст: закупка округляется вверх до кратного' },
      { f: 'weight_kg_m', label: 'кг/м', type: 'num', w: 65, placeholder: '—', hint: 'Масса погонного метра — для массы изделия' },
      { f: 'conn_kind', label: 'Крепление импоста', type: 'select', w: 130, more: true, empty: '—',
        // Только у импоста; у доборов и соединителей conn_kind — их вид (правится в доборах), здесь не трогается
        options: (r) => (r.role === 'mullion' ? [{ v: 'screw', t: 'винтами через раму' }] : []),
        get: (r) => (r.role === 'mullion' ? r.conn_kind || '' : ''), set: (r, v, save) => { if (r.role === 'mullion') save(r, 'conn_kind', v || null); },
        hint: 'Импост алюминия: «—» — на соединителях (правила «на Т-стык импоста на соединителях» считают их, напр. LJ1/LJ2); «винтами через раму» — импост с винтовыми каналами, соединители не нужны' },
      { f: 'j_cm4', label: 'J, см⁴', type: 'num', w: 65, placeholder: '—', more: true,
        hint: 'Алюминий: момент инерции профиля поперёк окна (Jx из каталога поставщика) — для оценки прогиба импоста и стойки от ветра. Пусто — прикидка по габариту' },
      { f: 'whip_len', label: 'Хлыст, мм', type: 'int', w: 80, placeholder: 'общий' },
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'chamber_w', label: 'Камера арм., ширина', type: 'num', w: 70, more: true, hint: 'Профиль (рама, створка, импост): внутренний размер армирующей камеры, мм' },
      { f: 'chamber_h', label: 'Камера арм., высота', type: 'num', w: 70, more: true },
      { f: 'data_status', label: 'Данные', type: 'select', options: [{ v: 'ok', t: 'подтверждены' }, { v: 'est', t: 'ориентир' }], w: 120, more: true,
        hint: 'Ориентир — артикула нет в каталоге поставщика (условная позиция): в расчёте изделия будет предупреждение' },
      { f: 'data_source', label: 'Источник данных', type: 'text', w: 180, more: true, placeholder: 'каталог, страница' },
    ];
    // Уплотнители и штапики: геометрия резины и под какой стеклопакет — видны сразу при фильтре по этим ролям, иначе — в «ещё»
    const SEAL_COLS = [
      { f: 'dims', label: 'Геометрия', type: 'text', w: 90, placeholder: '4 мм', hint: 'Уплотнитель: высота / профиль резины (например «4 мм», «2 мм») — видно в окне выбора уплотнителя в конструкторе' },
      { f: 'glass_from', label: 'СП от, мм', type: 'int', w: 70, placeholder: '—', hint: 'Уплотнитель остекления и штапик: под стеклопакет от … мм. Пусто — под любой' },
      { f: 'glass_to', label: 'СП до, мм', type: 'int', w: 70, placeholder: '—', hint: 'Уплотнитель остекления и штапик: под стеклопакет до … мм' },
    ];
    // Стеклопакеты своего производства: у спейсера — ширина рамки, вид, бутил, сборка; у уголков и прямых соединителей — ширина рамки.
    // Видны только при фильтре по этим ролям
    const SPACER_COLS = [
      { f: 'spacer_w', label: 'Рамка, мм', type: 'num', w: 65, placeholder: '16', hint: 'Ширина дистанционной рамки (камеры стеклопакета), мм: «4-16-4» → 16. У уголков и прямых соединителей — к какой рамке (пусто — к любой)' },
      { f: 'spacer_kind', label: 'Вид', type: 'select', w: 110, empty: '—', options: [{ v: 'alu', t: 'алюминиевый' }, { v: 'warm', t: 'тёплый' }],
        hint: 'Тёплая рамка берётся, если у стеклопакета опция «Тёплая дистанционная рамка» или в формуле TGI, Swisspacer, Chromatech…; пусто — алюминиевый', roles: ['spacer'] },
      { f: 'spacer_butyl', label: 'С бутилом', type: 'bool', hint: 'Бутил на спейсере уже нанесён (обычно хлысты 3 м) — бутил на такие рамки не считается', roles: ['spacer'] },
      { f: 'spacer_build', label: 'Сборка рамки', type: 'select', w: 120, empty: 'по настройке', options: [{ v: 'cut', t: 'резка, уголки' }, { v: 'bend', t: 'гибка' }],
        hint: 'Резка — 4 отрезка, углы на уголках; гибка — рамка из одного отрезка, стык — прямым соединителем. Пусто — как в «Сборке стеклопакетов»', roles: ['spacer'] },
    ];
    const articleColsAll = computed(() => {
      // Комплектация дилерам — сразу видна у комплектующих (и без отбора по роли), у профиля и прочего — в «ещё»
      const dl = ['', 'kit', 'mosq_kit', 'slope'].includes(roleFilter.value || '') ? DEALER_COLS : DEALER_COLS.map((c) => ({ ...c, more: true }));
      const on = ['seal_contour', 'seal_glass', 'bead'].includes(roleFilter.value);
      const i = articleColsBase.findIndex((c) => c.f === 'unit');
      const extra = SEAL_COLS.map((c) => (on ? c : { ...c, more: true }));
      const rf = roleFilter.value;
      const igu = ['spacer', 'igu_key', 'igu_joint'].includes(rf) ? SPACER_COLS.filter((c) => !c.roles || c.roles.includes(rf)) : [];
      return [...articleColsBase.slice(0, i + 1), ...igu, ...extra, ...articleColsBase.slice(i + 1), ...dl];
    });
    const shapeName = (v) => SHAPES.find((x) => x.v === v)?.t || '';
    const catRows = computed(() => lookups.reinf_catalog || []);
    /** Список каталога для выбора в системе: «207 · П 23×31,5×25 · 2,0 мм». */
    const catOpts = () => catRows.value.map((c) => ({ v: c.id, t: catLabel(c) + (c.active == 0 ? ' (откл.)' : '') }));
    /** Профили той же системы и роли, к которым подходит армирование — подпись для таблицы. */
    const fitInfo = (r) => {
      const profs = lookups.articles.filter((p) => String(p.system_id) === String(r.system_id) && p.role === String(r.role).slice(6));
      if (!profs.length) return { html: '<span class="fitlbl">нет профиля</span>', title: '' };
      const res = profs.map((p) => [p, fits(r, p)]);
      const ok = res.filter((x) => x[1][0]).length;
      const cls = ok === profs.length ? 'ok' : ok ? 'part' : 'bad';
      const txt = profs.length === 1 ? (ok ? '✓ подходит' : '✗ не подходит') : `${ok ? '✓' : '✗'} ${ok} из ${profs.length}`;
      return { html: `<span class="fitlbl fitlbl--${cls}">${txt}</span>`, title: res.map(([p, x]) => `${p.sku}: ${x[0] ? 'да' : 'нет'} — ${x[1]}`).join('; ') };
    };
    /** Где используется строка каталога: системы и роли. */
    const usedIn = (c) => {
      const arts = lookups.articles.filter((a) => String(a.reinf_cat_id) === String(c.id));
      if (!arts.length) return { html: '<span class="fitlbl">не используется</span>', title: '' };
      const names = arts.map((a) => (lookups.systems.find((sy) => String(sy.id) === String(a.system_id))?.name || '—') + ' — ' + ({ reinf_frame: 'рама', reinf_sash: 'створка', reinf_mullion: 'импост' }[a.role] || a.role));
      return { html: `<span class="fitlbl fitlbl--ok">${arts.length} в системах</span>`, title: names.join('; ') };
    };
    const catCols = [
      { f: '_pic', label: 'Сечение', type: 'render', w: 46, render: (r) => reinfSvg(r, 30), title: (r) => catLabel(r) },
      { f: 'code', label: 'Артикул', type: 'text', w: 80, hint: 'Короткий номер сечения: 207, 604, АР-58Р' },
      { f: 'sku', label: 'Код поставщика', type: 'text', w: 100 },
      { f: 'shape', label: 'Форма', type: 'select', options: SHAPES.map((x) => ({ v: x.v, t: x.t })), empty: '—', w: 120 },
      { f: 'dims', label: 'Стороны, мм', type: 'text', w: 110, placeholder: '38×20×38×20' },
      { f: 'thickness_mm', label: 'Стенка, мм', type: 'num', w: 60 },
      { f: 'weight_kg_m', label: 'кг/м', type: 'num', w: 60 },
      { f: 'j_cm4', label: 'J, см⁴', type: 'num', w: 60, placeholder: (r) => { const j = inertia(r.shape, r.dims, +r.thickness_mm || 1.5); return j ? '≈ ' + String(j[0]).replace('.', ',') : '—'; },
        hint: 'Жёсткость (момент инерции) поперёк окна. Пусто — считается по сечению (серым). Из каталога поставщика — впишите. По ней подбирается армирование для длинных брусков' },
      { f: 'price', label: 'Цена за м', type: 'num', w: 80 },
      { f: '_fitp', label: 'Подходит к', type: 'render', w: 130, render: (r) => fitProfilesHtml(r), title: () => 'Нажмите — отметить профили (рама, створка, импост систем)', click: (r) => openFit(r) },
      { f: '_used', label: 'В системах', type: 'render', w: 80, render: (r) => usedIn(r).html, title: (r) => usedIn(r).title },
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'whip_len', label: 'Хлыст, мм', type: 'int', w: 70, more: true },
      { f: 'note', label: 'Примечание', type: 'text', w: 150, more: true },
    ];
    const reinfCols = [
      { f: '_pic', label: 'Сечение', type: 'render', w: 46, render: (r) => reinfSvg(r, 30), title: (r) => r.name },
      { f: 'role', label: 'Для', type: 'select', options: REINF_ROLES, w: 80 },
      // Артикул (сечение) и толщина стенки — отдельно; при смене артикула толщина берётся та же (если есть) или первая
      { f: '_code', label: 'Артикул · сечение', type: 'select', w: 210, empty: '— выберите —',
        options: () => catCodes.value.map((g) => ({ v: g.code, t: g.label })),
        get: (r) => catRows.value.find((c) => String(c.id) === String(r.reinf_cat_id))?.code ?? '',
        set: (r, code, save) => {
          const cur = catRows.value.find((c) => String(c.id) === String(r.reinf_cat_id));
          const list = catRows.value.filter((c) => c.code === code).sort((x, y) => +x.thickness_mm - +y.thickness_mm);
          const pick = list.find((c) => cur && +c.thickness_mm === +cur.thickness_mm) || list[0];
          if (pick) save(r, 'reinf_cat_id', pick.id);
        } },
      { f: '_th', label: 'Стенка', type: 'select', w: 70,
        options: (r) => { const cur = r && catRows.value.find((c) => String(c.id) === String(r.reinf_cat_id));
          return cur ? catRows.value.filter((c) => c.code === cur.code).sort((x, y) => +x.thickness_mm - +y.thickness_mm)
            .map((c) => ({ v: c.id, t: (+c.thickness_mm).toFixed(1).replace('.', ',') + ' мм' })) : []; },
        get: (r) => r.reinf_cat_id ?? '',
        set: (r, id, save) => save(r, 'reinf_cat_id', +id) },
      { f: 'sku', label: 'Код', type: 'label', w: 85 },
      { f: '_fit', label: 'К профилю', type: 'render', w: 85, render: (r) => fitInfo(r).html, title: (r) => fitInfo(r).title },
      { f: 'weight_kg_m', label: 'кг/м', type: 'label', w: 50 },
      { f: '_j', label: 'J, см⁴', type: 'render', w: 55, render: (r) => { const j = stiffness(r); return j ? String(j).replace('.', ',') : '—'; }, title: () => 'Жёсткость поперёк окна: из каталога армирования или расчётная по сечению' },
      { f: 'price', label: 'Цена за м', type: 'label', w: 70 },
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, w: 150, more: true },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 60, more: true },
      { f: 'pack_qty', label: 'Кратность, м', type: 'num', w: 70, more: true },
    ];
    // ----- Армирование: режим, дерево, сопоставление -----
    const MATCH_ROLES = [{ v: 'frame', t: 'Рама' }, { v: 'sash', t: 'Створка' }, { v: 'mullion', t: 'Импост' }];
    const reinfMode = ref('systems');
    const reinfSys = ref('');
    const matchRole = ref('frame');
    const matchPreview = ref(null);
    const matchAll = ref(false);
    const reinfTable = ref(null);
    const catTable = ref(null);
    const reinfItems = computed(() => lookups.articles.filter((a) => String(a.role).startsWith('reinf_')));
    const reinfFilter = computed(() => { const sf = reinfSys.value; return (a) => String(a.role).startsWith('reinf_') && sysMatch(a, sf, lookups.systems); });
    const reinfSystem = computed(() => lookups.systems.find((x) => String(x.id) === reinfSys.value) || null);
    const matchProfile = computed(() => reinfSystem.value && lookups.articles.find((a) => String(a.system_id) === String(reinfSystem.value.id) && a.role === matchRole.value) || null);
    const fitIdsOf = (c) => String(c.fit_profiles || '').split(',').map((v) => +v).filter(Boolean);
    /** Сечения (артикулы) для роли: отмечены ли в каталоге к профилю, стоят ли в системе. Только подходящие — или все. */
    const matchFull = computed(() => {
      if (!reinfSystem.value) return [];
      const sysArts = lookups.articles.filter((a) => String(a.system_id) === String(reinfSystem.value.id) && a.role === 'reinf_' + matchRole.value && a.active != 0);
      const groups = new Map();
      for (const c of catRows.value) {
        if (c.active == 0 && !sysArts.some((a) => String(a.reinf_cat_id) === String(c.id))) continue;
        if (!groups.has(c.code)) groups.set(c.code, { code: c.code, rows: [] });
        groups.get(c.code).rows.push(c);
      }
      const pid = matchProfile.value ? +matchProfile.value.id : 0;
      return [...groups.values()].map((g) => {
        g.rows.sort((x, y) => +x.thickness_mm - +y.thickness_mm);
        const arts = sysArts.filter((a) => g.rows.some((c) => String(c.id) === String(a.reinf_cat_id)));
        return { ...g, arts, inSys: arts.length > 0, linked: !!pid && fitIdsOf(g.rows[0]).includes(pid) };
      }).sort((x, y) => (y.inSys - x.inSys) || (y.linked - x.linked) || String(x.code).localeCompare(String(y.code), 'ru'));
    });
    const matchList = computed(() => (matchAll.value ? matchFull.value : matchFull.value.filter((g) => g.inSys || g.linked)));
    const matchHidden = computed(() => matchFull.value.length);
    const previewCode = computed(() => matchPreview.value ?? (matchList.value.find((g) => g.inSys) || matchList.value[0])?.code ?? null);
    const matchSvg = computed(() => {
      const sy = reinfSystem.value, p = matchProfile.value;
      if (!sy) return '';
      const g = matchFull.value.find((x) => x.code === previewCode.value);
      const height = +({ frame: sy.frame_h, sash: sy.sash_h, mullion: sy.mullion_h }[matchRole.value]) || 63;
      return profileSvg({ depth: +sy.depth_mm || 70, height, chambers: +sy.chambers || 3, chamberW: +(p?.chamber_w || 0), chamberH: +(p?.chamber_h || 0), reinf: g?.rows[0] || null, ok: g ? g.linked : true });
    });
    const SHAPE_NAME = { U: 'П', box: 'труба', C: 'С', L: 'уголок', hat: 'омега', strip: 'штрипс' };
    const secName = (c) => [SHAPE_NAME[c.shape] || '', c.dims || ''].join(' ').trim();
    const reloadReinf = () => reinfTable.value?.load?.();
    async function saveChamber(field, v) {
      const p = matchProfile.value;
      if (!p) return;
      const { data } = await api.adminUpdate('articles', p.id, { [field]: v === '' ? null : v });
      Object.assign(p, data);
      reloadReinf();
    }
    /** Сечение в систему — со всеми толщинами; профиль заодно отмечается в каталоге как подходящий. Или убрать из системы. */
    async function toggleInSystem(g, on) {
      try {
        if (on) {
          for (const c of g.rows) {
            if (g.arts.some((a) => String(a.reinf_cat_id) === String(c.id))) continue;
            await api.adminCreate('articles', { system_id: reinfSystem.value.id, role: 'reinf_' + matchRole.value, reinf_cat_id: c.id, sku: c.sku, name: catLabel(c),
              unit: 'м', price: +c.price || 0, waste_pct: 5, pack_qty: 6, category: 'Армирование (металл)', active: 1 });
          }
          const pid = matchProfile.value ? +matchProfile.value.id : 0;
          if (pid && !g.linked) await api.adminUpdate('reinf_catalog', g.rows[0].id, { fit_profiles: [...fitIdsOf(g.rows[0]), pid].join(',') });
        } else if (g.arts.length) {
          if (!confirm(`Убрать артикул ${g.code} (${g.arts.length} толщ.) из системы?`)) { reloadReinf(); return; }
          for (const a of g.arts) await api.adminDelete('articles', a.id);
        }
      } catch (e) { alert(e.message); }
      await loadLookups('articles', 'reinf_catalog');
      reloadReinf();
    }
    /** Отметить в каталоге: сечение (все толщины) подходит к текущему профилю. */
    async function linkFit(g) {
      const pid = matchProfile.value ? +matchProfile.value.id : 0;
      if (!pid) return;
      await api.adminUpdate('reinf_catalog', g.rows[0].id, { fit_profiles: [...fitIdsOf(g.rows[0]), pid].join(',') });
      await loadLookups('reinf_catalog', 'articles');
      reloadReinf();
    }
    /** Сечение не подходит к профилю: убрать профиль из «Подходит к» (для всех толщин). */
    async function unlinkFit(g) {
      const pid = matchProfile.value ? +matchProfile.value.id : 0;
      if (!pid) return;
      await api.adminUpdate('reinf_catalog', g.rows[0].id, { fit_profiles: fitIdsOf(g.rows[0]).filter((v) => v !== pid).join(',') || null });
      await loadLookups('reinf_catalog', 'articles');
      reloadReinf();
    }
    // ----- Каталог: «подходит к профилям» вручную -----
    const ROLE_SHORT = { frame: 'рама', sash: 'створка', mullion: 'импост' };
    const fitEdit = ref(null);
    /** Профили по брендам и системам — для окна отметок. */
    const fitTree = computed(() => {
      const out = new Map();
      for (const sy of lookups.systems) {
        const profiles = lookups.articles.filter((a) => String(a.system_id) === String(sy.id) && ['frame', 'sash', 'mullion'].includes(a.role))
          .sort((x, y) => ['frame', 'sash', 'mullion'].indexOf(x.role) - ['frame', 'sash', 'mullion'].indexOf(y.role));
        if (!profiles.length) continue;
        const b = sy.brand || 'Прочие';
        if (!out.has(b)) out.set(b, { name: b, systems: [] });
        out.get(b).systems.push({ id: sy.id, name: sy.name, profiles });
      }
      return [...out.values()];
    });
    const fitProfilesHtml = (r) => {
      const ids = fitIdsOf(r);
      if (!ids.length) return '<span class="fitlbl fitlbl--bad">не отмечено ✎</span>';
      const names = ids.map((id) => {
        const p = lookups.articles.find((a) => +a.id === id);
        const sy = p && lookups.systems.find((x) => String(x.id) === String(p.system_id));
        return p ? `${sy ? sy.name : ''} — ${ROLE_SHORT[p.role] || p.role}` : '';
      }).filter(Boolean);
      return `<span class="fitlbl fitlbl--ok" title="${names.join('; ')}">${ids.length} проф. ✎</span>`;
    };
    const openFit = (row) => (fitEdit.value = { row, code: row.code, ids: new Set(fitIdsOf(row)) });
    const toggleFitId = (id, on) => { const n = new Set(fitEdit.value.ids); on ? n.add(id) : n.delete(id); fitEdit.value.ids = n; };
    /** Подсказка по размеру: false — по камере профиля не проходит, null — камера не задана. */
    const sizeHint = (c, p) => { if (!(+p.chamber_w > 0)) return null; return fits({ ...c, fit_ids: '' }, p)[0]; };
    async function saveFit() {
      const fe = fitEdit.value;
      await api.adminUpdate('reinf_catalog', fe.row.id, { fit_profiles: [...fe.ids].join(',') || null });
      fitEdit.value = null;
      await loadLookups('reinf_catalog', 'articles');
      catTable.value?.load?.();
      reloadReinf();
    }
    // ----- Каталог: новый артикул по образцу -----
    const clone = reactive({ code: '', from: '', supplier: '' });
    const catCodes = computed(() => {
      const m = new Map();
      for (const c of catRows.value) if (!m.has(c.code)) m.set(c.code, { code: c.code, label: `${c.code} · ${secName(c)}` });
      return [...m.values()].sort((x, y) => String(x.code).localeCompare(String(y.code), 'ru'));
    });
    async function cloneCode() {
      const rows = catRows.value.filter((c) => c.code === clone.from);
      try {
        for (const c of rows) {
          const th = String(c.thickness_mm || '').replace('.', '').replace(/0+$/, '');
          await api.adminCreate('reinf_catalog', {
            code: clone.code, sku: rows.length > 1 ? `${clone.code}-${th}` : clone.code, shape: c.shape, dims: c.dims, thickness_mm: c.thickness_mm,
            weight_kg_m: c.weight_kg_m, j_cm4: c.j_cm4, price: c.price, supplier_id: clone.supplier || c.supplier_id, whip_len: c.whip_len, active: 1, // к каким профилям подходит — отмечается заново для нового артикула
          });
        }
        Object.assign(clone, { code: '', from: '' });
        await loadLookups('reinf_catalog');
        catTable.value?.load?.();
      } catch (e) { alert(e.message); }
    }
    // ----- Проверка системы -----
    const sysCheck = ref(null);
    async function runCheck(id, name) {
      sysCheck.value = { id, name: name || sysCheck.value?.name || '', res: null };
      try { sysCheck.value.res = (await api.systemCheck(id)).data; } catch (e) { alert(e.message); sysCheck.value = null; }
    }
    // ----- Доборы: дерево -----
    const addonSys = sysFilter;
    const addonItems = computed(() => lookups.articles.filter((a) => a.role === 'addon'));
    const addonKind = ref('');
    const kindOf = (k) => ADDON_KINDS.find((x) => x.k === k);
    const inKind = (a, k) => k.kinds.includes(a.conn_kind);
    const addonKindCount = (k) => addonItems.value.filter((a) => inKind(a, k) && sysMatch(a, addonSys.value, lookups.systems)).length;
    const kindIcon = (k) => (k.k === 'conn' ? connElementIcon('h') : ADDON_ICONS[k.ico] || ADDON_ICONS.other);
    /** Новая строка в выбранном виде — сразу с этим видом. */
    const addonKindDefaults = computed(() => {
      const k = kindOf(addonKind.value);
      if (!k || k.k === 'addon') return {};
      return { conn_kind: k.kinds[0], ...(k.k === 'conn' ? { addon_size: 0 } : {}) };
    });
    const addonFilter = computed(() => {
      const sf = addonSys.value, k = kindOf(addonKind.value);
      return (a) => a.role === 'addon' && sysMatch(a, sf, lookups.systems) && (!k || inKind(a, k));
    });
    /** Позиции для счётчиков строки систем — по разделу. */
    const sysItems = computed(() => (table.value === 'addons' ? addonItems.value : lookups.articles.filter((a) => !String(a.role).startsWith('reinf_'))));
    const addonSysId = computed(() => (lookups.systems.some((x) => String(x.id) === addonSys.value) ? +addonSys.value : null));
    /** Новый добор в выбранном бренде / системе — под этот бренд (и глубину системы). */
    const addonFitDefaults = computed(() => {
      const v = addonSys.value || '';
      if (v.startsWith('brand:')) return { fit_brand: v.slice(6) };
      const sy = lookups.systems.find((x) => String(x.id) === v);
      return sy ? { fit_brand: sy.brand || null, fit_depth: +sy.depth_mm || null } : {};
    });
    /** Колонки доборов — по выбранному виду: у соединителей — лицо и разница глубины, у подставочных — добавка к габариту. */
    const CONN_ONLY = ['conn_face_in', 'conn_face_out', 'conn_depth_diff', 'conn_width', 'conn_engage', 'conn_axis', 'conn_axis_out', 'conn_axis_in'];
    const addonCols = computed(() => {
      const k = addonKind.value;
      return addonColsAll.filter((c) => !(k === 'addon' && (CONN_ONLY.includes(c.f) || c.f === 'conn_kind')) && !(k === 'pilaster' && CONN_ONLY.includes(c.f))
        && !(k === 'slide' || k === 'shtulp' ? CONN_ONLY.includes(c.f) || c.f === 'addon_size' : false) && !(k === 'slide' && (c.f === 'reinf_id' || c.f === 'reinf_off')))
        .map((c) => (!k && CONN_ONLY.includes(c.f) ? { ...c, more: true } : c));
    });
    const addonColsAll = [
      { f: 'fit_brand', label: 'Бренд', type: 'select', w: 110, empty: '— любой —', options: () => [...new Set(lookups.systems.map((s) => s.brand).filter(Boolean))].map((b) => ({ v: b, t: b })),
        hint: 'Добор своего бренда: в конструкторе виден только для систем этого бренда' },
      { f: 'fit_depth', label: 'Глубина', type: 'select', w: 80, empty: 'любая', options: () => [...new Set(lookups.systems.map((s) => +s.depth_mm).filter(Boolean))].sort((a, b) => a - b).map((d) => ({ v: d, t: d + ' мм' })),
        hint: 'Монтажная глубина профиля, к которой подходит добор (58, 70…)' },
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, empty: '— общий —', w: 130, more: true },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 },
      { f: 'name', label: 'Наименование', type: 'text', w: 260 },
      { f: 'addon_size', label: 'Добавка к габариту, мм', type: 'int', w: 100 },
      { f: 'lam_price', label: 'Ламинация ₸/м', type: 'num', w: 90, placeholder: 'как плёнка', hint: 'Ламинация одной стороны за метр этого добора (по его ширине). Пусто — цена плёнки' },
      { f: 'reinf_id', label: 'Армирование', type: 'select', w: 190, empty: '— без металла —',
        // Одно и то же сечение заведено у каждой системы — в списке по одному разу (артикул + название)
        options: () => { const seen = new Set(); return lookups.articles.filter((a) => +a.active && (String(a.role).startsWith('reinf_') || a.conn_kind === 'pilaster_metal'))
          .map((a) => ({ v: a.id, t: (a.sku ? a.sku + ' · ' : '') + a.name })).filter((o) => !seen.has(o.t) && seen.add(o.t)); },
        hint: 'Металл внутри этого добора (H-профиль, труба, угловой квадрат, расширитель, пилястра, штульп). Выбран — считается в спецификации и режется в карте раскроя; пусто — не армируется' },
      { f: 'reinf_off', label: 'Отступ арм., мм', type: 'int', w: 80, placeholder: '20',
        hint: 'Армирование короче добора на столько мм с каждого торца: длина металла = длина добора − 2 × отступ. Пусто — 20 мм' },
      { f: 'conn_kind', label: 'Вид', type: 'select', w: 170, empty: '— добор —',
        confirm: 'Сменить вид элемента? От вида зависит, где он ставится и как считается (соединитель, пилястра, металл, добор).',
        options: [{ v: 'strip', t: 'Соединительный профиль' }, { v: 'h', t: 'H-профиль' }, { v: 'plate', t: 'Накладная планка' },
          { v: 'pipe', t: 'Соединительная труба' }, { v: 'bay', t: 'Труба с адаптером' }, { v: 'corner', t: 'Угловой квадрат 90°' }, { v: 'adapter', t: 'Адаптер' },
          { v: 'pilaster', t: 'Пилястра (на импост)' }, { v: 'pilaster_metal', t: 'Металл пилястры' },
          { v: 'shtulp', t: 'Штульп (профиль)' }, { v: 'shtulp_lock', t: 'Задвижка штульповая' },
          { v: 'slide_rail', t: 'Раздвижная: направляющая' }, { v: 'slide_interlock', t: 'Раздвижная: зацеп' },
          { v: 'slide_roller', t: 'Раздвижная: ролик' }, { v: 'slide_handle', t: 'Раздвижная: ручка' }, { v: 'slide_brush', t: 'Раздвижная: щётка' },
          { v: 'slide_frame_top', t: 'Раздвижная: рама верх (направляющая)' }, { v: 'slide_frame_bottom', t: 'Раздвижная: рама низ (направляющая)' }, { v: 'slide_frame_cap', t: 'Раздвижная: крышка боковой рамы' }, { v: 'slide_sash_cap', t: 'Раздвижная: боковая крышка створки' }, { v: 'conn_cap', t: 'Крышка соединителя' }],
        hint: 'Соединитель — ставится между блоками составного изделия (вид определяет рисунок). Пилястра — снаружи на импост: «Добавка к габариту» = вынос наружу, «Размеры» = лицо×вынос, металл — в «Подходит к». Пусто — добор по краю рамы' },
      { f: 'conn_face_in', label: 'Лицо изнутри, мм', type: 'int', w: 80, placeholder: '= зазору', hint: 'Видимая ширина соединителя изнутри (насколько «одевается» на рамы). 0 — изнутри не виден' },
      { f: 'conn_face_out', label: 'Лицо снаружи, мм', type: 'int', w: 80, placeholder: '= зазору', hint: 'То же снаружи' },
      { f: 'conn_width', label: 'Ширина соед., мм', type: 'num', w: 80, placeholder: '—',
        hint: 'Полная ширина соединителя в плоскости окна (вместе с частью, что уходит в пазы рам). Задана — зазор между рамами = ширина − 2 × заход, «Добавка к габариту» не нужна' },
      { f: 'conn_engage', label: 'Заход рамы, мм', type: 'num', w: 75, placeholder: '0',
        hint: 'На сколько мм каждая рама заходит в соединитель (в паз H-профиля, на косточку скрытого соединителя). Рамы блоков считаются с учётом захода' },
      { f: 'conn_axis', label: 'Ось → торец рамы, мм', type: 'num', w: 85, placeholder: '—',
        hint: 'Эркерная труба / угол по каталогу: от оси соединителя до торца рамы (a), вместе с переходником. Задано — зазор считается от угла: по наружному контуру 2·(a + q·ctg(Z/2)), по внутреннему 2·(a − p·ctg(Z/2))' },
      { f: 'conn_axis_out', label: 'Ось → улица, мм', type: 'num', w: 75, placeholder: '= a', hint: 'От оси соединителя до наружной плоскости рам (q)' },
      { f: 'conn_axis_in', label: 'Ось → комната, мм', type: 'num', w: 75, placeholder: '= a', hint: 'От оси соединителя до внутренней плоскости рам (p). q + p = глубина рамы' },
      { f: 'conn_depth_diff', label: 'Разница глубины, мм', type: 'int', w: 80, placeholder: '0', hint: 'Можно соединять блоки систем с разной монтажной глубиной не больше чем на столько мм (например, дверь 70 мм и окно 58 мм через H-профиль)' },
      { f: 'price', label: 'Цена за м', type: 'num', w: 85 }, { f: 'currency', label: 'Вал.', type: 'select', w: 62, options: [{ v: 'KZT', t: '₸' }, { v: 'USD', t: '$' }, { v: 'RUB', t: '₽' }], hint: 'Валюта цены: доллары и рубли переводятся в тенге по курсу («Правила конструктора → Параметры расчёта»)' },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 65 },
      { f: 'pack_qty', label: 'Кратность, м', type: 'num', w: 80 },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const glassCols = [
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'tint', label: 'Цвет', type: 'color', w: 44, hint: 'Образец цвета в подборе' },
      { f: '_sec', label: 'Сечение', type: 'render', w: 56, render: (r) => glassSvg(r), title: (r) => (r.formula || '') + (r.thickness ? ' · ' + r.thickness + ' мм' : '') },
      { f: 'subgroup', label: 'Вид', type: 'text', w: 150, hint: 'Вид стекла: Прозрачное, Бронза, Кризет… Одинаковый вид — одна строка в подборе, толщины кнопками' },
      { f: 'formula', label: 'Формула', type: 'text', w: 150, hint: 'Для стекольщика: 4-16-4i (i — энергосберегающее), 3.3.1 — триплекс, 4сат — матовое, 4бронза / 4голуб / 4зел — цветное, 4кризет — узорчатое, Ar — аргон' },
      { f: 'thickness', label: 'Толщ.', type: 'int', w: 55 }, { f: 'chambers', label: 'Камер', type: 'int', w: 55 },
      { f: 'price_m2', label: 'Цена м²', type: 'num', w: 85, hint: 'Заказной стеклопакет — цена готового за м². Со «Своей сборкой» — только стёкла (без рамки и герметиков)' },
      { f: 'igu_own', label: 'Своя сборка', type: 'bool', w: 70,
        hint: 'Галочка — стеклопакет собираем сами: «Цена м²» — только стёкла, а спейсер (с запасом на раскрой), бутил, тиокол, молекулярное сито, уголки и соединители считаются в цене изделия отдельными строками по нормам «Правила → Стеклопакеты». Такие стеклопакеты идут в раскрой спейсера и на участок сборки. Без галочки — заказной: «Цена м²» — готовый стеклопакет. В изделии можно отметить иначе («Армирование» → «Своя сборка»). У панелей и одинарного стекла не действует' },
      { f: 'name', label: 'Название', type: 'text', w: 230 },
      { f: 'category', label: 'Группа', type: 'select', options: GLASS_GROUPS.map((g) => ({ v: g, t: g })), w: 180, more: true },
      { f: 'kind', label: 'Тип', type: 'select', options: [{ v: 'glass', t: 'Стекло / СП' }, { v: 'panel', t: 'Панель' }], w: 110, more: true },
      { f: 'weight_m2', label: 'кг/м²', type: 'num', w: 65, more: true },
      { f: 'r_value', label: 'R₀', type: 'num', w: 60, more: true, hint: 'Сопротивление теплопередаче, м²·°С/Вт — для оценки теплозащиты изделия' },
      { f: 'min_area', label: 'Мин. м²', type: 'num', w: 65, more: true },
      { f: 'note', label: 'Примечание', type: 'text', w: 200, more: true }, { f: 'sort', label: '№', type: 'int', w: 55, more: true },
    ];
    const hwOptCols = [
      { f: 'icon', label: 'Значок', type: 'text', w: 55 }, { f: 'name', label: 'Опция', type: 'text', w: 200 },
      { f: 'descr', label: 'Описание простыми словами', type: 'text', w: 320 },
      { f: 'grp', label: 'Группа', type: 'text', w: 130 },
      { f: 'choice', label: 'Выбор', type: 'select', options: [{ v: 'one', t: 'одно' }, { v: 'many', t: 'несколько' }], w: 100 },
      { f: 'applies', label: 'Для', type: 'text', w: 120 },
      { f: 'per', label: 'Цена за', type: 'select', options: [{ v: 'sash', t: 'створку' }, { v: 'lock', t: 'прижим' }, { v: 'hinge', t: 'петлю' }], w: 100 },
      { f: 'price', label: 'Цена', type: 'num', w: 80, hint: 'Полная цена товара — она и стоит в спецификации. Если в «Составе» есть товары, складывается с их ценами (обычно 0)' },
      { f: '_items', label: 'Состав', type: 'render', w: 150, render: (o) => {
        const ids = (hwOptItems.value || []).filter((x) => x.option_id === o.id);
        return ids.length ? ids.map((x) => lookups.hw_articles.find((a) => a.id === x.article_id)?.sku || '?').join(', ') : '<span class="muted">—</span>';
      }, title: () => 'Товары опции — таблица «Состав опций» ниже' },
      { f: 'place', label: 'Где ставится', type: 'select', w: 130, options: [{ v: 'any', t: '—' }, { v: 'handle', t: 'сторона ручки' }, { v: 'hinge', t: 'сторона петель' },
        { v: 'top', t: 'верх' }, { v: 'bottom', t: 'низ' }, { v: 'frame', t: 'на раму' }], hint: 'Место установки — для цеха и монтажа' },
      { f: 'w_from', label: 'Шир. от', type: 'int', w: 60, placeholder: '—', more: true, hint: 'Ставится только на створки шириной от…до, мм. Пусто — любая' },
      { f: 'w_to', label: 'до', type: 'int', w: 60, placeholder: '—', more: true },
      { f: 'h_from', label: 'Выс. от', type: 'int', w: 60, placeholder: '—', more: true, hint: 'Высота створки от…до, мм' },
      { f: 'h_to', label: 'до', type: 'int', w: 60, placeholder: '—', more: true },
      { f: 'code', label: 'Рисунок', type: 'select', w: 140, empty: '—', hint: 'Как опция показывается на чертеже',
        options: ['hidden_hinge', 'strong_hinge', 'burglar', 'hidden_lock', 'handle_key', 'handle_button', 'handle_double', 'micro', 'limiter', 'child_lock', 'latch', 'shell', 'transom_drive'].map((v) => ({ v, t: v })) },
      { f: 'is_default', label: 'По умолч.', type: 'bool' }, { f: 'sort', label: '№', type: 'int', w: 55 }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const glassBarCols = [
      { f: 'name', label: 'Раскладка', type: 'text', w: 230 },
      { f: 'kind', label: 'Вид', type: 'select', w: 130, options: [{ v: 'inside', t: 'в стеклопакете' }, { v: 'glued', t: 'фальш-переплёт' }] },
      { f: 'width_mm', label: 'Ширина, мм', type: 'num', w: 70 }, { f: 'color', label: 'Цвет', type: 'text', w: 110 }, { f: 'hex', label: 'Цвет на рисунке', type: 'color' },
      { f: 'sides', label: 'Сторон', type: 'int', w: 50 }, { f: 'sku', label: 'Артикул', type: 'text', w: 90 },
      { f: 'price_m', label: 'Цена за м', type: 'num', w: 80 }, { f: 'cross_price', label: 'Крестовина, шт', type: 'num', w: 80 },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const glassOptCols = [
      { f: 'icon', label: 'Значок', type: 'text', w: 55 }, { f: 'name', label: 'Опция', type: 'text', w: 200 },
      { f: 'price_m2', label: 'Цена м²', type: 'num', w: 80 }, { f: 'price_pcs', label: 'За стеклопакет', type: 'num', w: 90 },
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'descr', label: 'Описание', type: 'text', w: 300, more: true },
      { f: 'min_area', label: 'Мин. м²', type: 'num', w: 65, more: true },
      { f: 'code', label: 'Код', type: 'text', w: 90, more: true, hint: 'tempered / tempered2 — закалка (на чертеже подпись «зак.»)' },
      { f: 'panel', label: 'И для панелей', type: 'bool', more: true }, { f: 'sort', label: '№', type: 'int', w: 55, more: true },
    ];
    // ----- Номенклатура фурнитуры -----
    const HW_CAT_KINDS = { window: 'оконная', door: 'дверная', handles: 'ручки', accessory: 'прочая фурнитура', fasteners: 'крепёж', other: 'другое' };
    const hwCat = ref(null);
    const hwSearch = ref('');
    watch(() => lookups.hw_catalogs, (list) => { if (!list.some((x) => x.id === hwCat.value)) hwCat.value = list[0]?.id ?? null; }, { immediate: true });
    const hwArtCount = (id) => lookups.hw_articles.filter((a) => a.catalog_id === id).length;
    const hwNotice=ref(''), exact=ref(null);
    watch([hwSearch,hwCat],()=>{exact.value=null;hwNotice.value=''}, {flush:'sync'});
    let pending=table.value==='hardware' && String(route.query.sku||'');
    watch(()=>[lookups.hw_articles,lookups.hw_catalogs],([rows,cats])=>{
      if(!pending || !rows?.length || !cats?.length)return;
      const sku=pending;
      pending='';
      const matches=rows.filter(x=>x.sku===sku && (!route.query.article || +x.id===+route.query.article));
      hwSearch.value=sku;
      if(matches.length===1){
        hwCat.value=matches[0].catalog_id;
        exact.value=matches[0].id;
      }else if(matches.length){
        hwCat.value=matches[0].catalog_id;
        hwNotice.value='Несколько совпадений. Проверьте каталог: '+cats.filter(c=>matches.some(m=>m.catalog_id===c.id)).map(c=>c.name).join(', ');
      }else hwNotice.value='Артикул '+sku+' не найден. Проверьте название и каталог.';
      nextTick(()=>document.querySelector('.hw-nom__search')?.scrollIntoView({block:'center'}));
    },{immediate:true});
    const hwArtFilter = computed(() => {
      const id=exact.value;
      if(id)return a=>+a.id===+id;
      const q = hwSearch.value.toLowerCase();
      return q ? (a) => String(a.sku).toLowerCase().includes(q) || String(a.name).toLowerCase().includes(q) : null;
    });
    const hwArtLabel = (a) => {
      const cat = lookups.hw_catalogs.find((x) => x.id === a.catalog_id);
      return `${a.sku} — ${a.name}${+a.price ? ' · ' + money(a.price) : ''}${cat ? ' [' + (cat.brand || cat.name) + ']' : ''}${a.active == 0 ? ' (откл.)' : ''}`;
    };
    const hwArtOpts = () => lookups.hw_articles.map((a) => ({ v: a.id, t: hwArtLabel(a) }));
    const hwOptLabels = computed(() => Object.fromEntries(lookups.hw_options.map((o) => [o.id, `${o.icon || ''} ${o.name} (${o.grp})`])));
    const HW_GRPS = ['Запоры (приводы)', 'Угловые переключатели', 'Ножницы', 'Средние запоры', 'Вертикальные запоры', 'Микролифт', 'Петли', 'Декоративные накладки',
      'Ответные планки', 'Ручки', 'Защёлки', 'Ограничители', 'Микропроветривание', 'Детские замки', 'Подъёмники', 'Фрамужные приводы', 'Противовзлом', 'Крепёж', 'Прочее',
      'Дверные многозапорные приводы', 'Дверные ответные части', 'Дверные цилиндры', 'Дверные петли', 'Дверные ручки', 'Доводчики'];
    const hwBrandOpts = () => (lookups.brands || []).filter((b) => b.kind === 'hardware').map((b) => ({ v: b.id, t: b.name }));
    const hwCatCols = [
      { f: 'name', label: 'Каталог', type: 'text', w: 220 },
      { f: 'brand_id', label: 'Бренд', type: 'select', w: 120, empty: '—', options: hwBrandOpts, hint: 'Фурнитурный бренд (Профильные базы → Фурнитурные базы)' },
      { f: 'kind', label: 'Вид', type: 'select', w: 140, options: Object.entries(HW_CAT_KINDS).map(([v, t]) => ({ v, t })) },
      { f: 'supplier_id', label: 'Поставщик', type: 'select', w: 170, empty: '—', options: () => lookups.suppliers.map((s) => ({ v: s.id, t: s.name })), hint: 'Кому уходит заказ товаров этого каталога' },
      { f: 'currency', label: 'Валюта', type: 'select', w: 80, options: [{ v: 'KZT', t: '₸' }, { v: 'RUB', t: '₽' }], hint: 'Цены в рублях пересчитываются по курсу из «Параметров расчёта»' },
      { f: 'note', label: 'Примечание', type: 'text', w: 260 }, { f: 'sort', label: '№', type: 'int', w: 55 }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const hwArtCols = [
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 }, { f: 'name', label: 'Наименование', type: 'text', w: 260 },
      { f: 'grp', label: 'Тип', type: 'select', w: 150, options: HW_GRPS.map((v) => ({ v, t: v })), hint: 'Группа товара в каталоге' },
      { f: 'price', label: 'Цена', type: 'num', w: 80 }, { f: 'unit', label: 'Ед.', type: 'text', w: 50 },
      { f: 'screws', label: 'Саморезов', type: 'int', w: 70, hint: 'Саморезов на 1 шт — идут в комплектацию' },
      { f: 'screw_id', label: 'Саморез', type: 'select', w: 150, empty: 'общий (правило)',
        options: () => lookups.articles.filter((a) => a.role === 'kit' && a.active != 0).map((a) => ({ v: a.id, t: (a.sku ? a.sku + ' · ' : '') + a.name })),
        hint: 'Артикул самореза — пойдёт в закупку. Пусто — общее правило «саморезы по составу комплекта»' },
      { f: 'locks', label: 'Цапф', type: 'int', w: 55, hint: 'Запорных цапф на 1 шт' },
      { f: 'mount_on', label: 'Крепить', type: 'select', w: 95, options: [{ v: 'sash', t: 'на створку' }, { v: 'frame', t: 'на раму' }] },
      { f: 'pack_qty', label: 'В упак.', type: 'num', w: 65, placeholder: '—', hint: 'Штук в упаковке — заказ поставщику округляется до упаковки' },
      { f: 'supplier_id', label: 'Поставщик', type: 'select', w: 150, empty: 'как у каталога', options: () => lookups.suppliers.map((s) => ({ v: s.id, t: s.name })),
        hint: 'Свой поставщик товара — заказ уйдёт ему. Пусто — поставщик каталога (петли, ручки, цилиндры одного набора могут идти от разных поставщиков)' },
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'slot', label: 'Узел', type: 'select', w: 120, empty: '—', more: true, options: Object.entries(SLOT_LABELS).map(([v, t]) => ({ v, t })) },
      { f: 'axis', label: 'Ось', type: 'text', w: 55, more: true, hint: 'Ось / паз: 9, 13, 9/13' },
      { f: 'ffb_from', label: 'FFB от', type: 'int', w: 60, placeholder: '—', more: true, hint: 'Ширина по фальцу, мм (справочно; подбор — в составе набора)' },
      { f: 'ffb_to', label: 'до', type: 'int', w: 60, placeholder: '—', more: true },
      { f: 'ffh_from', label: 'FFH от', type: 'int', w: 60, placeholder: '—', more: true, hint: 'Высота по фальцу, мм' },
      { f: 'ffh_to', label: 'до', type: 'int', w: 60, placeholder: '—', more: true },
      { f: 'part_len', label: 'Длина L', type: 'int', w: 60, placeholder: '—', more: true },
      { f: 'max_kg', label: 'До, кг', type: 'int', w: 55, placeholder: '—', more: true, hint: 'Масса створки до, кг' },
      { f: 'color', label: 'Цвет', type: 'text', w: 90, more: true }, { f: 'note', label: 'Примечание', type: 'text', w: 220, more: true },
      { f: 'sort', label: '№', type: 'int', w: 55, more: true },
    ];
    const hwOptItemCols = [
      { f: 'option_id', label: 'Опция', type: 'select', w: 200, options: () => lookups.hw_options.map((o) => ({ v: o.id, t: `${o.name} (${o.grp})` })) },
      { f: 'article_id', label: 'Товар из номенклатуры', type: 'select', w: 340, options: hwArtOpts },
      { f: 'qty', label: 'Кол-во', type: 'num', w: 65 },
      { f: 'per', label: 'Считать', type: 'select', w: 120, options: [{ v: 'sash', t: 'на створку' }, { v: 'lock', t: 'на цапфу' }, { v: 'hinge', t: 'на петлю' }] },
      { f: 'note', label: 'Примечание', type: 'text', w: 200 },
    ];
    const hwItemCols = [
      { f: 'article_id', label: 'Товар', type: 'select', w: 220, empty: '— свой —', options: hwArtOpts,
        hint: 'Товар из номенклатуры: артикул, наименование, цена и саморезы берутся из каталога. «Свой» — как вписано в строке' },
      { f: 'slot', label: 'Узел', type: 'select', w: 120, options: Object.entries(SLOT_LABELS).map(([v, t]) => ({ v, t })), hint: 'Узел фурнитуры: по нему группируется состав и подбирается замена детали в створке' },
      { f: 'opening', label: 'Открывание', type: 'select', w: 150,
        options: [{ v: 'tilt_turn', t: 'Пов.-откидная' }, { v: 'turn', t: 'Поворотная' }, { v: 'tilt', t: 'Откидная' }, { v: 'any', t: 'Любая' }] },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 }, { f: 'name', label: 'Деталь', type: 'text', w: 230 },
      { f: 'qty', label: 'Кол-во', type: 'num', w: 60 }, { f: 'unit', label: 'Ед.', type: 'text', w: 50 },
      { f: 'price', label: 'Цена', type: 'num', w: 80, hint: '0 — цена товара из номенклатуры; другое число — своя цена для этого набора' },
      { f: 'w_from', label: 'Шир. от', type: 'int', w: 65, placeholder: '—', hint: 'Ширина створки по фальцу, мм. Пусто — любая' },
      { f: 'w_to', label: 'до', type: 'int', w: 65, placeholder: '—' },
      { f: 'h_from', label: 'Выс. от', type: 'int', w: 65, placeholder: '—', hint: 'Высота створки по фальцу, мм. Пусто — любая' },
      { f: 'h_to', label: 'до', type: 'int', w: 65, placeholder: '—' },
      { f: 'screws', label: 'Саморезов', type: 'int', w: 70, hint: 'На одну деталь — идут в комплектацию' },
      { f: 'screw_id', label: 'Саморез', type: 'select', w: 150, empty: 'общий (правило)', more: true,
        options: () => lookups.articles.filter((a) => a.role === 'kit' && a.active != 0).map((a) => ({ v: a.id, t: (a.sku ? a.sku + ' · ' : '') + a.name })),
        hint: 'Артикул самореза этой детали — пойдёт в закупку как есть. Пусто — общее правило «саморезы по составу комплекта»' },
      { f: 'mount_on', label: 'Крепить', type: 'select', w: 95, options: [{ v: 'sash', t: 'на створку' }, { v: 'frame', t: 'на раму' }],
        hint: 'Куда ставится деталь: ответные планки и рамные петли — на раму. Цех получает раздельные списки' },
      { f: 'color_by', label: 'Цвет', type: 'select', w: 120, empty: 'без цвета', options: [{ v: 'hinge_cover', t: 'как накладки' }, { v: 'handle', t: 'как ручка' }],
        hint: 'Декоры, накладки и т.п. — в цвет накладок петель или ручки изделия; цвет попадёт в наименование и в заказ поставщику' },
      { f: 'locks', label: 'Цапф', type: 'int', w: 55, hint: 'Запорных цапф (точек прижима) на одну деталь' },
      { f: 'lock_side', label: 'Где стоит', type: 'select', w: 130, hint: 'Сторона створки (или угол), на которой стоит деталь и её цапфы',
        options: HW_SIDES },
      { f: 'opt', label: 'Опция', type: 'select', w: 130, empty: 'всегда', options: () => hwOptCodes.value.flatMap((o) => [{ v: o.code, t: 'с «' + o.name + '»' }, { v: '!' + o.code, t: 'без «' + o.name + '»' }]),
        hint: 'Деталь только когда на створке выбрана опция («Фурнитура: что умеет створка») — или только когда не выбрана' },
      { f: 'kg_from', label: 'Масса от', type: 'int', w: 55, placeholder: '—', more: true, hint: 'Масса створки, кг: деталь только для створок тяжелее' },
      { f: 'kg_to', label: 'до', type: 'int', w: 55, placeholder: '—', more: true },
      { f: 'part_len', label: 'Длина L', type: 'int', w: 60, placeholder: '—', hint: 'Длина детали, мм (у угла — плечо по вертикали). Пусто — деталь не рисуется, цапфы равномерно по стороне' },
      { f: 'cam_pos', label: 'Цапфы, мм', type: 'text', w: 100, placeholder: 'равномерно', hint: 'Где на детали цапфы — мм от начала детали через запятую. У угла: v:100 — на вертикальном плече, h:60 — на горизонтальном. У привода — как в каталоге: g:400 — ручка по центру створки, привод рубится с обоих концов (400 — G2 из каталога, для справки), +118 / -349 — цапфа выше / ниже оси ручки. Знак после числа: 129~ — цапфа заходит в ту же ответную планку, что предыдущая, 66* — своей планки нет (работает по детали на раме). Пусто — равномерно' },
      { f: 'per', label: 'Считать', type: 'select', w: 95, options: [{ v: 'item', t: 'шт' }, { v: 'lock', t: 'на цапфу' }],
        hint: '«на цапфу» — количество × число цапф комплекта (ответные планки)' },
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'part_len2', label: 'Плечо 2', type: 'int', w: 60, placeholder: '—', more: true, hint: 'Угловой переключатель: плечо по горизонтали, мм. У детали вдоль стороны — наименьшая длина после рубки: деталь рубится по месту до плеча угловой' },
      { f: 'part_from', label: 'Отступ', type: 'int', w: 60, placeholder: 'авто', more: true, hint: 'Отступ начала детали от угла стороны, мм. Пусто у привода — по центру ручки' },
      { f: 'strike_own', label: 'Своя планка', type: 'bool', more: true, hint: 'У цапф детали своя ответная планка — не считать в «на цапфу»' },
      { f: 'note', label: 'Примечание', type: 'text', w: 160, more: true },
    ];
    // ----- Примерка состава фурнитуры -----
    // Опции фурнитуры уже есть в справочнике (lookups.hw_options) — второй запрос того же списка не нужен
    const hwOptCodes = computed(() => lookups.hw_options.filter((o) => o.code).map((o) => ({ code: o.code, name: o.name })));
    const tryF = reactive({ opening: 'tilt_turn', w: 700, h: 1300, kg: 30, codes: [] });
    const tryRes = ref(null);
    async function runTry() {
      try { tryRes.value = (await api.hwPreview(hwId.value, { ...tryF })).data; } catch (e) { alert(e.message); }
    }
    // Состав фурнитуры
    // Наборы для конфигуратора и состава из Excel — оконные, затем дверные
    const kitHw = computed(() => [...lookups.hardware.filter((h) => h.kind !== 'door'), ...lookups.hardware.filter((h) => h.kind === 'door')]);
    const hwId = ref(null);
    const HW_PARTS = { nom: 'Номенклатура и цены', sets: 'Наборы', opts: 'Опции створки', excel: 'Состав из Excel' };
    const focusSet=ref(Number(route.query.setId)||0);
    const hwPart = ref(focusSet.value?'sets':'nom');
    const hwVer = ref(0);
    const hwMsg = ref('');
    const hwOk = ref(false);
    watch(kitHw, (list) => { if (!list.some((h) => h.id === hwId.value)) hwId.value = list[0]?.id ?? null; }, { immediate: true });
    async function importHw(ev) {
      const file = ev.target.files?.[0];
      ev.target.value = '';
      if (!file) return;
      const name = kitHw.value.find((h) => h.id === hwId.value)?.name;
      if (!confirm(`Заменить состав фурнитуры «${name}» данными из файла «${file.name}»?`)) return;
      hwMsg.value = 'Загрузка…'; hwOk.value = true;
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        const r = await api.hardwareImport(hwId.value, { file: btoa(bin), name: file.name });
        hwMsg.value = `Загружено деталей: ${r.data.imported}`;
        hwVer.value++;
      } catch (e) {
        hwOk.value = false;
        hwMsg.value = e.message + (e.errors?.rows ? '\n' + e.errors.rows : '');
      }
    }
    // Заполнения: счётчик включённых
    // Стекло по формуле
    const gf = reactive({ text: '', price: null, busy: false, done: '', n: 0, systems: [] });
    const gfRes = computed(() => parseFormula(gf.text));
    const gfName = computed(() => (gfRes.value && !gfRes.value.errors.length ? formulaName(gfRes.value) : ''));
    const loadGfSystems = () => { if (!gf.systems.length) api.catalog().then((r) => (gf.systems = ((r.data || r).systems || []).filter((x) => x.glass_spans?.length))).catch(() => {}); };
    /** В какие алюминиевые серии встаёт толщина — по карманам штапиков; двери той же серии не повторяются. */
    const gfFit = computed(() => {
      const out = { yes: [], no: [] }, t = gfRes.value?.thickness;
      if (!t) return out;
      for (const x of gf.systems) {
        const nm = x.name.replace(/^AL HAUSE\s+/, '');
        (x.glass_spans.some((r) => t >= r[0] && t <= r[1]) ? out.yes : out.no).push(nm);
      }
      return out;
    });
    async function gfAdd() {
      const r = gfRes.value;
      if (!r || r.errors.length || gf.busy) return;
      gf.busy = true; gf.done = '';
      try {
        await api.adminCreate('glass', { name: gfName.value, kind: 'glass', formula: r.formula, thickness: r.thickness, chambers: r.chambers, weight_m2: r.weight,
          price_m2: +gf.price || 0, category: r.chambers === 0 ? 'Одинарное стекло' : r.triplex || r.tempered ? 'Безопасность (триплекс, закалка)' : 'Стандартные',
          subgroup: r.triplex ? 'Триплекс' : r.tempered ? 'Закалённое' : 'Прозрачное', tint: '#bcdcf0', min_area: 0.3, sort: 100, igu_own: 0, active: 1 });
        gf.done = `Добавлено: ${gfName.value} (${r.formula})` + (+gf.price ? '' : ' — без цены, внесите её в таблице ниже');
        gf.n++; gf.text = ''; gf.price = null;
        loadGlassStats();
      } catch (e) { gf.done = ''; alert(e.message || 'Не удалось добавить'); } finally { gf.busy = false; }
    }
    const glassStats = ref({ on: 0, all: 0 });
    async function loadGlassStats() {
      try {
        const rows = (await api.adminList('glass')).data;
        glassStats.value = { on: rows.filter((r) => +r.active).length, all: rows.length };
      } catch { /* не критично */ }
    }
    watch(table, (t) => { if (t === 'glass') loadGlassStats(); }, { immediate: true });
    const hardwareCols = [
      { f: 'name', label: 'Название', type: 'text', w: 200 },
      { f: 'brand_id', label: 'Бренд', type: 'select', w: 120, empty: '—', options: hwBrandOpts, hint: 'Фурнитурный бренд; к каким системам подключён набор — в «Профильных системах»' },
      { f: 'kind', label: 'Тип', type: 'select', options: [{ v: 'window', t: 'Оконная' }, { v: 'door', t: 'Дверная' }], w: 110 },
      { f: 'price_turn', label: 'Поворотная', type: 'num' }, { f: 'price_tilt_turn', label: 'Пов.-откидная', type: 'num' }, { f: 'price_tilt', label: 'Откидная', type: 'num' },
      { f: 'price_handle', label: 'Ручка', type: 'num' }, { f: 'price_mid_lock', label: 'Доп. прижим', type: 'num' },
      { f: 'mid_lock_from', label: 'Прижим от, мм', type: 'int' }, { f: 'mid_lock_step', label: 'Шаг, мм', type: 'int' }, { f: 'max_sash_kg', label: 'Макс. кг', type: 'int' },
      { f: 'falz_deduct', label: 'Вычет до фальца, мм', type: 'int', hint: 'Размер по фальцу для подбора деталей = размер створки − это значение. 0 — по размеру створки' },
      { f: 'price_lock', label: 'Дверь: замок', type: 'num' }, { f: 'price_cylinder', label: 'Цилиндр', type: 'num' },
      { f: 'price_hinge', label: 'Петля', type: 'num' }, { f: 'price_closer', label: 'Доводчик', type: 'num' },
      { f: 'hinge_4_from', label: '4 петли от, мм', type: 'int' }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    // ----- Ламинация по профилям -----
    const LAM_ROLES = { frame: 'Рама', sash: 'Створка', mullion: 'Импост', bead: 'Штапик', threshold: 'Порог', addon: 'Добор / пилястра' };
    const lamFilter = (a) => LAM_ROLES[a.role] && !['adapter', 'pilaster_metal'].includes(a.conn_kind);
    const lamFilterSys = computed(() => { const sf = sysFilter.value; return (a) => lamFilter(a) && sysMatch(a, sf, lookups.systems); });
    // ----- Палитры -----
    const palette = ref([]);
    const loadColors = () => api.adminList('colors').then((r) => (palette.value = r.data)).catch(() => {});
    const accList = ref([]);
    const loadAccColors = () => api.adminList('acc_colors').then((r) => (accList.value = r.data)).catch(() => {});
    watch(table, (t) => { if (t === 'colors') loadColors(); if (t === 'acc_colors') loadAccColors(); }, { immediate: true });
    const ACC_EL = [{ v: 'handle', t: 'Ручки', per: 'за шт' }, { v: 'hinge_cover', t: 'Накладки на петли', per: 'за комплект на створку' }, { v: 'seal', t: 'Уплотнитель', per: 'за п.м.' },
      { v: 'sill', t: 'Подоконник', per: 'за м²' }, { v: 'drip', t: 'Отлив', per: 'за п.м.' }, { v: 'slope', t: 'Откосы', per: 'за м² панели' }, { v: 'mosquito', t: 'Москитная сетка', per: 'за м²' }];
    const accPalette = computed(() => ACC_EL.map((g) => ({ ...g, list: accList.value.filter((c) => c.element === g.v).sort((a, b) => (b.is_default - a.is_default) || (a.sort - b.sort)) })));
    // ----- Подоконники, отливы, откосы -----
    const sillNo = (role) => SILL_ROLES.find((r) => r.v === role)?.n || (role === 'flashing' ? 2.5 : 9);
    const sillSort = (a, b) => sillNo(a.role) - sillNo(b.role) || String(a.sku).localeCompare(String(b.sku), 'ru');
    const sillPrice = (role) => {
      const l = lookups.articles.filter((a) => a.role === role && a.active != 0);
      if (!l.length) return 'нет позиции — добавьте строку';
      const u = SILL_ROLES.find((r) => r.v === role)?.unit || '';
      return l.length === 1 ? money(l[0].price) + ' за ' + (l[0].unit || u) : l.length + ' вида, от ' + money(Math.min(...l.map((a) => +a.price))) + ' за ' + u;
    };
    const sillCols = [
      { f: '_n', label: '№', type: 'render', w: 40, render: (a) => '<span class="cat-num">' + (a.role === 'flashing' ? '—' : sillNo(a.role)) + '</span>', title: () => 'Номер на рисунке узла' },
      { f: 'role', label: 'Что это', type: 'select', w: 200, options: SILL_ROLES.map((r) => ({ v: r.v, t: r.t })) },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 }, { f: 'name', label: 'Наименование', type: 'text', w: 280 },
      { f: 'unit', label: 'Ед.', type: 'text', w: 50 }, { f: 'price', label: 'Цена', type: 'num', w: 85 },
      { f: 'currency', label: 'Вал.', type: 'select', w: 62, options: [{ v: 'KZT', t: '₸' }, { v: 'USD', t: '$' }, { v: 'RUB', t: '₽' }] },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 65 }, { f: 'pack_qty', label: 'Кратность', type: 'num', w: 75, placeholder: '—' },
      { f: 'active', label: 'Вкл', type: 'bool' }, ...DEALER_COLS,
      { f: 'ext_code', label: 'Код 1С', type: 'text', w: 90, more: true }, { f: 'weight_kg_m', label: 'кг/м', type: 'num', w: 65, more: true },
    ];
    const lamSort = (a, b) => Object.keys(LAM_ROLES).indexOf(a.role) - Object.keys(LAM_ROLES).indexOf(b.role) || String(a.sku).localeCompare(String(b.sku), 'ru');
    const lamGroupLabels = computed(() => ({ ...Object.fromEntries(lookups.systems.map((s) => [s.id, s.name])), null: 'Общие (доборы, соединители, пилястры)', '': 'Общие (доборы, соединители, пилястры)' }));
    const lamCols = [
      { f: 'role', label: 'Позиция', type: 'label', w: 110, get: (a) => LAM_ROLES[a.role] },
      { f: '_role', label: 'Позиция', type: 'render', w: 120, render: (a) => LAM_ROLES[a.role] || a.role },
      { f: 'sku', label: 'Артикул', type: 'label', w: 100 }, { f: 'name', label: 'Профиль', type: 'label', w: 260 },
      { f: '_w', label: 'Ширина, мм', type: 'render', w: 75, render: (a) => { const sy = lookups.systems.find((x) => x.id === a.system_id); const w = { frame: sy?.frame_h, sash: sy?.sash_h, mullion: sy?.mullion_h, threshold: sy?.threshold_h }[a.role] ?? (+a.addon_size || null); return w ? String(w) : '<span class="muted">—</span>'; } },
      { f: 'lam_price', label: 'Ламинация, ₸/м (сторона)', type: 'num', w: 120, placeholder: 'как плёнка' },
    ].filter((c) => c.f !== 'role');
    const colorCols = [
      { f: 'name', label: 'Название', type: 'text', w: 180 }, { f: 'code', label: 'Код / RAL', type: 'text', w: 110 },
      { f: 'hex', label: 'Цвет', type: 'color', w: 60 },
      { f: 'texture', label: 'Текстура', type: 'select', options: [{ v: 'plain', t: 'Гладкая' }, { v: 'wood', t: 'Под дерево' }], w: 120 },
      { f: 'base', label: 'Основа', type: 'select', options: [{ v: 'white', t: 'Белая' }, { v: 'brown', t: 'Коричневая' }, { v: 'caramel', t: 'Карамельная' }], w: 120 },
      { f: 'price_per_m', label: 'Плёнка: цена за п.м. (сторона)', type: 'num', w: 110, hint: 'Цена ламинации одной стороны за метр для профилей без своей цены. 0 — цвет без плёнки (белый, в массе)' },
      { f: 'lam_pct', label: 'Надбавка плёнки, %', type: 'num', w: 90, hint: 'Насколько эта плёнка дороже: цена ламинации профиля × (1 + %). Антрацит, металлик — обычно 10–30 %' },
      { f: 'mass', label: 'В массе', type: 'bool', confirm: (r, v) => (v ? `«${r.name}» — профиль, окрашенный в массе (не плёнка)? Цвет пропадёт из списка ламинации и появится в «Профиль».` : `«${r.name}» — плёнка (не в массе)?`), hint: 'Профиль, окрашенный в массе (не плёнка): коричневый, антрацит, чёрный — выбирается в конструкторе как «Профиль»' },
      { f: 'mass_pct', label: 'Доплата за массу, %', type: 'num', w: 90, hint: 'На сколько % дороже профиль (рама, створка, импост, штапик, доборы), окрашенный в массе' },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const kitFocus=ref(Number(route.query.kit)||0);
    const kitCols = [
      { f: 'name', label: 'Комплект', type: 'text', w: 300 }, { f: 'brand', label: 'Марка', type: 'text', w: 80 }, { f: 'sku', label: 'Артикул', type: 'text', w: 110 },
      { f: 'opening', label: 'Вид', type: 'select', w: 200, options: [{ v: 'turn', t: 'поворотное' }, { v: 'tilt_turn', t: 'поворотно-откидное' }, { v: 'tilt', t: 'откидное' }, { v: 'slide', t: 'раздвижное' }, { v: 'door', t: 'дверное' },
        { v: 'door_hinge', t: 'дверь: петля' }, { v: 'door_handle', t: 'дверь: ручка' }, { v: 'door_lock', t: 'дверь: замок' }, { v: 'door_cyl', t: 'дверь: цилиндр' },
        { v: 'door_strike', t: 'дверь: ответная планка / накладка' }, { v: 'door_closer', t: 'дверь: доводчик' }, { v: 'slide_handle', t: 'раздвижка: длинная ручка' }] },
      { f: 'kg_to', label: 'До кг', type: 'int', w: 65, hint: 'Масса створки, которую держит комплект. Пусто — без ограничения' },
      { f: 'kg_2', label: '2 петли до кг', type: 'int', w: 75, hint: 'Петли: две держат створку до этой массы — легче ставится 2 петли, тяжелее 3 (если менеджер не задал своё число). Пусто — 3 петли' },
      { f: 'shape', label: 'На чертеже', type: 'select', w: 170, hint: 'Как рисовать дверную петлю или ручку на чертеже. Пусто — как обычно', options: [{ v: '', t: '—' }, { v: 'hinge2', t: 'петля двухсекционная' }, { v: 'hinge3', t: 'петля трёхсекционная' }, { v: 'hinge_s', t: 'петля накладная' }, { v: 'hinge_g', t: 'петля в паз (заподлицо)' },
        { v: 'lever', t: 'ручка нажимная' }, { v: 'pull', t: 'ручка-скоба прямая' }, { v: 'pull_arc', t: 'ручка-скоба дугой' }, { v:'roller', t:'роликовый замок / планка' }] },
      { f: 'size_mm', label: 'Длина, мм', type: 'int', w: 80, hint: 'Длина ручки-скобы — для чертежа' },
      { f: 'price', label: 'Цена, серебро', type: 'num', w: 100 }, { f: 'price_black', label: 'Цена, чёрный', type: 'num', w: 100, hint: '0 — как серебро' },
      { f: 'data_status', label: 'Данные', type: 'select', w: 110, options: [{ v: 'ok', t: 'подтверждено' }, { v: 'est', t: 'ориентир' }] },
      { f: 'note', label: 'Примечание', type: 'text', w: 200, more: true }, { f: 'data_source', label: 'Источник', type: 'text', w: 200, more: true },
      { f: 'sort', label: '№', type: 'int', w: 55 }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const coatCols = [
      { f: 'name', label: 'Покрытие', type: 'text', w: 260 },
      { f: 'kind', label: 'Вид', type: 'select', w: 140, options: [{ v: 'ral', t: 'окраска RAL' }, { v: 'muar', t: 'муар' }, { v: 'anod', t: 'анодирование' }, { v: 'wood', t: 'декор' }] },
      { f: 'hex', label: 'Цвет на чертеже', type: 'text', w: 110, placeholder: 'по RAL', hint: 'Постоянный цвет покрытия в виде #c9ccd0 (анодирование, декор). Пусто — цвет задаётся номером RAL в изделии' },
      { f: 'price_mode', label: 'Считать', type: 'select', w: 150, options: [{ v: 'kg', t: 'за кг профиля' }, { v: 'm', t: 'за пог. метр' }, { v: 'pct', t: '% от профиля' }, { v: 'none', t: 'в цене профиля' }] },
      { f: 'price', label: 'Цена / %', type: 'num', w: 90 },
      { f: 'note', label: 'Примечание', type: 'text', w: 200 },
      { f: 'sort', label: '№', type: 'int', w: 55 }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const accCols = [
      { f: 'element', label: 'Элемент', type: 'select', w: 160,
        options: [{ v: 'handle', t: 'Ручка' }, { v: 'hinge_cover', t: 'Накладки на петли' }, { v: 'seal', t: 'Уплотнитель' }, { v: 'sill', t: 'Подоконник' }, { v: 'drip', t: 'Отлив' }, { v: 'slope', t: 'Откосы' }, { v: 'mosquito', t: 'Москитная сетка' }] },
      { f: 'name', label: 'Цвет', type: 'text', w: 180 }, { f: 'hex', label: 'Образец', type: 'color', w: 60 },
      { f: 'price_add', label: 'Доплата за ед.', type: 'num', w: 100 },
      { f: 'is_default', label: 'Базовый', type: 'bool', hint: 'Базовый цвет группы — без доплаты, выбран по умолчанию' },
      { f: 'material', label: 'Для', type: 'select', w: 110, empty: 'всех систем', options: [{ v: 'alu', t: 'алюминия' }], hint: 'Алюминия — цвет виден и подбирается только у алюминиевых систем' },
      { f: 'sort', label: '№', type: 'int', w: 55 }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const systemCols = [
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: '_chk', label: 'Проверка', type: 'render', w: 80, render: () => '<span class="link-btn small">проверить</span>', title: () => 'Всё ли настроено: профили, армирование и жёсткость, штапики, уплотнители, ограничения, доборы, цены', click: (r) => runCheck(r.id, r.name) },
      { f: 'name', label: 'Система', type: 'text', w: 200 },
      { f: 'seal_pulled', label: 'Протянутый уплотн.', type: 'bool', hint: 'Профиль с протянутым уплотнителем по умолчанию (в изделии можно снять): отдельный уплотнитель не считается' },
      { f: 'seal_pulled_pct', label: 'Доплата, %', type: 'num', w: 65, hint: 'На сколько % дороже рама, створка, импост и штапик с протянутым уплотнителем' },
      { f: 'kind', label: 'Тип', type: 'select', options: [{ v: 'window', t: 'Оконная' }, { v: 'door', t: 'Дверная' }], w: 90 },
      { f: 'depth_mm', label: 'Глубина', type: 'int', w: 60 }, { f: 'chambers', label: 'Камер', type: 'int', w: 55 },
      { f: 'glass_min', label: 'СП от', type: 'int', w: 55, more: true }, { f: 'glass_max', label: 'СП до', type: 'int', w: 55, more: true },
      { f: 'hw_axis', label: 'Паз фурн.', type: 'int', w: 60, hint: 'Ось фурнитурного паза, мм: 9 или 13 — по ней подбираются ответные планки и зацепы; пусто — по набору фурнитуры', more: true },
      { f: 'door_backset', label: 'Дорнмасс', type: 'int', w: 65, hint: 'Дверь: дорнмасс замка, мм (25 / 30 / 35) — по нему подбирается замок (привод); пусто — по набору дверной фурнитуры', more: true },
      { f: 'frame_h', label: 'Рама', type: 'int', w: 55, hint: 'Высота профиля рамы, мм', more: true },
      { f: 'sash_h', label: 'Створка', type: 'int', w: 60, hint: 'Высота профиля створки, мм (видимая часть = створка − нахлёст)', more: true },
      { f: 'mullion_h', label: 'Импост', type: 'int', w: 60, hint: 'Высота импоста, мм', more: true },
      { f: 'r_value', label: 'R₀', type: 'num', w: 55, hint: 'Приведённое сопротивление теплопередаче профиля, м²·°С/Вт' },
      { f: 'brand', label: 'Бренд', type: 'text', w: 110, more: true },
      { f: 'code', label: 'Код', type: 'text', w: 120, more: true },
      { f: 'sash_overlap', label: 'Нахлёст', type: 'int', w: 60, more: true },
      { f: 'max_sash_w', label: 'Макс. ширина створки', type: 'int', w: 75, more: true },
      { f: 'max_sash_h', label: 'Макс. высота створки', type: 'int', w: 75, more: true },
      { f: 'max_sash_kg', label: 'Макс. кг', type: 'int', w: 60, more: true },
      { f: 'sort', label: '№', type: 'int', w: 50, more: true },
    ];
    const mosqArt = (role) => () => lookups.articles.filter((a) => a.role === role).map((a) => ({ v: a.id, t: `${a.sku} — ${a.name}` }));
    const mosqSysCols = [
      { f: 'name', label: 'Система', type: 'text', w: 220 },
      { f: 'placement', label: 'Где стоит', type: 'select', w: 120, options: [{ v: 'out', t: 'Снаружи' }, { v: 'in', t: 'Внутри' }], hint: 'Снаружи — на раму с улицы (Z-крепления, флажки). Внутри — вставляется изнутри в проём рамы при открытой створке, стоит перед створкой и смотрит наружу; фиксаторы — внутри профиля' },
      { f: 'frame_w', label: 'Профиль, мм', type: 'int', w: 70, hint: 'Ширина профиля рамки — для рисунка и 3D' },
      // Рез москитного профиля всегда прямой (90°, рамка на уголках) — выбора «на ус» больше нет
      { f: 'corner_deduct', label: 'Вычет на уголок, мм', type: 'int', w: 80, hint: 'Профиль режется прямо, под 90°; уголок занимает длину с каждого конца отрезка: отрезок = сторона рамки − 2 × вычет' },
      { more: true, f: 'cross_from', label: 'Поперечина с высоты, мм', type: 'int', w: 90, placeholder: 'нет',
        hint: 'Рамка выше этой высоты получает поперечину (импост сетки) из того же профиля, рез 90°. Пусто — без поперечины' },
      { more: true, f: 'cross_deduct', label: 'Вычет на соединитель, мм', type: 'int', w: 90,
        hint: 'Отрезок поперечины = ширина рамки − 2 × вычет (сколько занимают соединители / боковые профили с каждого конца)' },
      { more: true, f: 'cross_conn_id', label: 'Соединитель поперечины (2 шт)', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 200 },
      { f: 'profile_id', label: 'Профиль рамки', type: 'select', options: mosqArt('mosq_profile'), empty: '—', w: 220 },
      { f: 'corner_id', label: 'Уголок (4 шт)', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 200 },
      { f: 'cord_id', label: 'Шнур (по периметру)', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 200 },
      { f: 'mount_id', label: 'Крепление', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 200 },
      { f: 'mount_qty', label: 'шт', type: 'int', w: 50 },
      { f: 'handle_id', label: 'Ручка', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 180 },
      { f: 'handle_qty', label: 'шт', type: 'int', w: 50 },
      { f: 'size_add', label: 'Запас, мм', type: 'int', w: 70, hint: 'Сетка больше светового проёма на столько мм с каждой стороны' },
      { f: 'cloth_add', label: 'Припуск полотна, мм', type: 'int', w: 80, placeholder: '30',
        hint: 'Полотно больше рамки на столько мм с каждой стороны (заправка шнуром, обрезка). Пусто — из «Параметров расчёта» (30 мм)' },
      { f: 'labor', label: 'Сборка, ₸', type: 'num', w: 80 },
      { f: 'is_default', label: 'По умолч.', type: 'bool' }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    // Комплект системы сетки: товар и на что считать
    const mosqSys = ref([]);
    const loadMosqSys = () => api.adminList('mosq_systems').then((r) => (mosqSys.value = r.data || [])).catch(() => {});
    const mosqSysLabels = computed(() => Object.fromEntries(mosqSys.value.map((x) => [x.id, x.name])));
    const MOSQ_PER = [{ v: 'net', t: 'на сетку' }, { v: 'corner', t: 'на угол (×4)' }, { v: 'perim', t: 'на метр периметра' }, { v: 'cross', t: 'на поперечину' }];
    // ----- Монтаж: типы стены, слои шва, услуги -----
    const kitArts = () => [{ v: null, t: '— нет —' }, ...lookups.articles.filter((a) => a.role === 'kit' && !a.system_id).map((a) => ({ v: a.id, t: `${a.sku} — ${a.name}` }))];
    const wallCols = [
      { f: 'name', label: 'Стена', type: 'text', w: 170 },
      { f: 'rate_pct', label: 'Надбавка, %', type: 'num', w: 80, hint: 'Надбавка к работе «монтаж» для этой стены' },
      { f: 'fix_grp', label: 'Крепёж по умолчанию', type: 'select', w: 210, options: () => [{ v: null, t: '— первый в списке —' }, ...fixGrps.value.map((g) => ({ v: g, t: g }))] },
      { f: 'embed_mm', label: 'В стену, мм', type: 'int', w: 80, hint: 'Заход шурупа в стену: бетон ≈ 40, кирпич ≈ 60, газоблок ≈ 80 мм. Длина шурупа = глубина рамы + зазор + заход' },
      { f: 'gap_side', label: 'Зазор бок', type: 'int', w: 70, placeholder: 'общий', more: true, hint: 'Монтажный зазор проёма слева и справа, мм; пусто — из «Параметров расчёта»' },
      { f: 'gap_top', label: 'Зазор верх', type: 'int', w: 70, placeholder: 'общий', more: true },
      { f: 'gap_bottom', label: 'Зазор низ', type: 'int', w: 70, placeholder: 'общий', more: true },
      { f: 'note', label: 'Примечание', type: 'text', w: 180, more: true },
      { f: 'is_default', label: 'По умолч.', type: 'bool' },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const fixRows = ref([]);
    const fixGrps = computed(() => [...new Set(fixRows.value.map((x) => x.grp))]);
    const fixGrpLabels = computed(() => Object.fromEntries(fixGrps.value.map((g) => [g, g])));
    async function loadFix() { try { fixRows.value = (await api.adminList('mount_fixings')).data || []; } catch { fixRows.value = []; } }
    const fixCols = [
      { f: 'grp', label: 'Линейка', type: 'text', w: 180, hint: 'Одна линейка — один вид крепежа: в расчёте выбирают линейку, длина шурупа подбирается' },
      { f: 'kind', label: 'Вид', type: 'select', w: 150, options: [{ v: 'screw', t: 'Шуруп через раму' }, { v: 'plate', t: 'Анкерная пластина' }] },
      { f: 'article_id', label: 'Товар', type: 'select', w: 250, options: kitArts },
      { f: 'length_mm', label: 'Длина, мм', type: 'int', w: 80, placeholder: '—' },
      { f: 'step_mm', label: 'Шаг, мм', type: 'int', w: 70, hint: 'Между креплениями — не больше' },
      { f: 'offset_mm', label: 'От угла, мм', type: 'int', w: 75 },
      { f: 'add_article_id', label: 'К каждому', type: 'select', w: 200, options: kitArts, more: true, hint: 'Дюбели к пластине и т. п.' },
      { f: 'add_qty', label: 'шт', type: 'num', w: 60, more: true },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const SEAM_LABELS = { out: 'Снаружи', mid: 'Середина', in: 'Внутри' };
    const seamCols = [
      { f: 'layer', label: 'Слой', type: 'select', w: 110, options: [{ v: 'out', t: 'Снаружи' }, { v: 'mid', t: 'Середина' }, { v: 'in', t: 'Внутри' }] },
      { f: 'name', label: 'Название', type: 'text', w: 220 },
      { f: 'article_id', label: 'Товар', type: 'select', w: 260, options: kitArts },
      { f: 'qty', label: 'Кол-во', type: 'num', w: 70 },
      { f: 'per', label: 'Считать', type: 'select', w: 150, options: [{ v: 'frame_m', t: 'на метр рамы' }, { v: 'area_m2', t: 'на м² изделия' }] },
      { f: 'is_default', label: 'По умолч.', type: 'bool', hint: 'Этот слой ставится, пока в расчёте не выбран другой' },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const svcCols = [
      { f: 'name', label: 'Услуга', type: 'text', w: 230 },
      { f: 'unit', label: 'Ед.', type: 'text', w: 60 },
      { f: 'price', label: 'Цена', type: 'num', w: 90, hint: 'Для «% от монтажа» — процент' },
      { f: 'per', label: 'Считать', type: 'select', w: 170, options: [{ v: 'item', t: 'на изделие' }, { v: 'm2', t: 'на м² изделия' }, { v: 'frame_m', t: 'на метр рамы' }, { v: 'pct', t: '% от работы «монтаж»' }] },
      { f: 'qty', label: 'Кол-во', type: 'num', w: 70, hint: 'Сколько по умолчанию: часов крана, рейсов… (в расчёте можно поменять)' },
      { f: 'note', label: 'Примечание', type: 'text', w: 180 },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const mountFilter = (a) => a.role === 'kit' && !a.system_id && (a.category === 'Монтаж' || /^(АП|ДГ|ПСУЛ|ЛПИ|ЛДИ|ЛБ|ПМ|ГС)/.test(a.sku || ''));
    const mountArtCols = [
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 }, { f: 'name', label: 'Наименование', type: 'text', w: 300 },
      { f: 'unit', label: 'Ед.', type: 'text', w: 50 }, { f: 'price', label: 'Цена', type: 'num', w: 80 },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 65 }, { f: 'pack_qty', label: 'В упак.', type: 'num', w: 65, placeholder: '—' },
      { f: 'active', label: 'Вкл', type: 'bool' }, ...DEALER_COLS,
    ];
    const mosqKitCols = [
      { f: 'system_id', label: 'Система', type: 'select', w: 220, options: () => mosqSys.value.map((x) => ({ v: x.id, t: x.name })) },
      { f: 'article_id', label: 'Товар', type: 'select', w: 300, options: () => lookups.articles.filter((a) => ['mosq_kit', 'mosq_profile'].includes(a.role)).map((a) => ({ v: a.id, t: `${a.sku} — ${a.name}` })) },
      { f: 'qty', label: 'Кол-во', type: 'num', w: 70 },
      { f: 'per', label: 'Считать', type: 'select', w: 150, options: MOSQ_PER },
      { f: 'note', label: 'Примечание', type: 'text', w: 200 },
    ];
    const mosqMeshCols = [
      { f: 'name', label: 'Полотно', type: 'text', w: 260 }, { f: 'price_m2', label: 'Цена м²', type: 'num', w: 90 },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 70 },
      { f: 'roll_w', label: 'Рулон, мм', type: 'int', w: 75, placeholder: '1400', hint: 'Ширина рулона — по ней раскраивается полотно. Пусто — из «Параметров расчёта» (1400 мм)' },
      { f: 'roll_len', label: 'Длина рулона, мм', type: 'int', w: 85, placeholder: '30000', hint: 'Длина рулона: ряд раскроя не переходит на следующий рулон. Пусто — из «Параметров расчёта» (30000 мм)' },
      { f: 'note', label: 'Примечание', type: 'text', w: 220 },
      { f: 'is_default', label: 'По умолч.', type: 'bool' }, { f: 'active', label: 'Вкл', type: 'bool' }, { f: 'sort', label: '№', type: 'int', w: 55 },
    ];
    const mosqArtCols = [
      { f: 'role', label: 'Что это', type: 'select', options: [{ v: 'mosq_profile', t: 'Профиль рамки' }, { v: 'mosq_kit', t: 'Комплектующее' }], w: 150 },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 }, { f: 'name', label: 'Наименование', type: 'text', w: 260 },
      { f: 'unit', label: 'Ед.', type: 'text', w: 50 }, { f: 'price', label: 'Цена', type: 'num', w: 80 }, { f: 'currency', label: 'Вал.', type: 'select', w: 62, options: [{ v: 'KZT', t: '₸' }, { v: 'RUB', t: '₽' }], hint: 'Валюта цены: рубли переводятся в тенге по курсу («Правила конструктора → Параметры расчёта»)' },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 65 }, { f: 'whip_len', label: 'Хлыст, мм', type: 'int', w: 80, placeholder: '—' },
      { f: 'active', label: 'Вкл', type: 'bool' }, ...DEALER_COLS,
    ];
    const supplierCols = [
      { f: 'name', label: 'Поставщик', type: 'text', w: 260 }, { f: 'contact', label: 'Контактное лицо', type: 'text', w: 180 },
      { f: 'phone', label: 'Телефон', type: 'text', w: 150 }, { f: 'email', label: 'E-mail', type: 'text', w: 180 },
      { f: 'notes', label: 'Что поставляет', type: 'text', w: 260 }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];

    watch(table,t=>{ if(t==='prices'||initiated)return;initiated=true; loadLookups('systems', 'brands', 'suppliers', 'hardware', 'articles', 'reinf_catalog', 'hw_catalogs', 'hw_options'); loadMosqSys(); loadFix(); },{immediate:true});
    const reviewMode=computed(()=>table.value==='articles' && !!route.query.review);
    const reviewCodes=computed(()=>new Set(String(route.query.review||'').split(',').filter(k=>/^[ak][1-9]\d*$/.test(k))));
    const reviewGroups=computed(()=>[
      ['articles','Материалы','a',articleColsBase,['sku','name','unit','price','currency','data_status','data_source']],
      ['hw_kits','Фурнитура AL','k',kitCols,['sku','brand','name','kg_to','price','price_black','data_status','data_source']]
    ].map(([table,title,prefix,base,fields])=>{
      const ids=new Set([...reviewCodes.value].filter(k=>k.startsWith(prefix)).map(k=>+k.slice(1)));
      const cols=fields.map(f=>({...base.find(c=>c.f===f),more:false}));
      return {table,title,ids,cols,filter:row=>ids.has(+row.id)};
    }).filter(g=>g.ids.size));
    return { reviewMode, reviewGroups, reviewCodes, DEALER_DEF, TAB_GROUPS, ICONS, SILL_ROLES, ADDON_KINDS, SILL_SVG_PLAN: SLOPE_PLAN, SILL_SVG_SECT: SILL_SECTION, sysItems, addonKind, addonKindCount, kindIcon, addonKindDefaults,
      lamFilterSys, palette, loadColors, accPalette, loadAccColors, sillCols, sillSort, sillPrice,
      HW_PARTS, hwPart, supImport, shownArticles, artTotal, bulkSup, assignSup, importPrices, TABS, table, sysFilter, roleFilter, supFilter, q, systemsOpt, suppliersOpt, articleFilter, ROLES, artCount, sysIdFilter, brandTree, brandOpen, toggleBrand, pickBrand, roleChips, lookups, loadLookups, SLOT_LABELS, hwOptCodes, tryF, tryRes, runTry,
      reinfMode, reinfSys, matchRole, matchPreview, matchAll, matchHidden, previewCode, secName,
      ROLE_SHORT, linkFit, unlinkFit, stiffness, sysCheck, runCheck, fitEdit, fitTree, openFit, toggleFitId, sizeHint, saveFit, clone, catCodes, cloneCode, reinfTable, catTable, reinfItems, reinfFilter, reinfSystem, matchProfile, matchList, matchSvg, saveChamber, toggleInSystem,
      catRows, catCols, catLabel, money,
      MATCH_ROLES, shapeName, reinfSvg, addonSys, addonItems, addonFilter, addonSysId, addonFitDefaults,
      lamCols, lamFilter, lamSort, lamGroupLabels,
      wallCols, fixCols, fixGrpLabels, loadFix, SEAM_LABELS, seamCols, svcCols, mountFilter, mountArtCols,
      mosqSysCols, mosqMeshCols, mosqKitCols, mosqSys, mosqSysLabels, loadMosqSys, mosqArtCols, hwOptCols, glassOptCols, glassBarCols,
      articleColsAll, reinfCols, addonCols, glassCols, hardwareCols, colorCols, accCols, coatCols, focusSet, kitFocus, kitCols, systemCols, supplierCols,
      GLASS_GROUPS, SYSTEM_BRANDS, glassSort, glassStats, loadGlassStats, gf, gfRes, gfName, gfFit, gfAdd, loadGfSystems, hwItemCols, kitHw, hwId, HW_CAT_KINDS, hwCat, hwNotice, hwSearch, hwArtCount, hwArtFilter, hwCatCols, hwArtCols, hwOptItemCols, hwOptLabels, loadHwOptItems, hwVer, hwMsg, hwOk, importHw,
      patchLookup, mosqFilter, sillFilter };
  },
};
