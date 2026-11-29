import { ref, computed, watch, onMounted, reactive } from 'vue';
import { api } from '../api.js';
import { useRoute } from 'vue-router';
import EditableTable from '../components/EditableTable.js';
import SystemTree, { sysMatch } from '../components/SystemTree.js';
import { SHAPES, fits, reinfSvg, profileSvg, catLabel, inertia, stiffness } from '../section.js';
import SettingsForm from '../components/SettingsForm.js';
import { lookups, loadLookups, opt, ROLES } from '../lookups.js';
import { money } from '../format.js';

const TABS = {
  articles: 'Номенклатура и цены',
  reinf: 'Армирование',
  addons: 'Доборы и соединители',
  glass: 'Заполнения',
  hardware: 'Фурнитура',
  colors: 'Цвета и ламинация',
  acc_colors: 'Цвета комплектующих',
  mosquito: 'Москитные сетки',
  systems: 'Профильные системы',
  suppliers: 'Поставщики',
};

const CATEGORIES = ['Профиль', 'Доборные элементы', 'Армирование (металл)', 'Уплотнители', 'Фурнитура', 'Комплектующие и крепёж',
  'Подоконники, отливы, сетки', 'Прочее'].map((c) => ({ v: c, t: c }));
const GLASS_GROUPS = ['Стандартные', 'Энергосберегающие', 'Шумозащитные', 'Безопасность (триплекс, закалка)', 'Матовые и узорчатые (рифлёные)',
  'Цветные, тонированные, зеркальные', 'Одинарное стекло', 'Сэндвич-панели'];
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
};
const REINF_ROLES = [{ v: 'reinf_frame', t: 'Рама' }, { v: 'reinf_sash', t: 'Створка' }, { v: 'reinf_mullion', t: 'Импост' }];

export default {
  name: 'CatalogView',
  components: { EditableTable, SettingsForm, SystemTree },
  template: `
    <div class="tabs tabs--big">
      <router-link v-for="(title, key) in TABS" :key="key" :to="'/catalog/' + key" :class="{ 'is-active': key === table }">{{ title }}</router-link>
    </div>
    <section class="card">
      <template v-if="table === 'articles'">
        <div class="nom">
        <!-- Дерево: бренд → системы; щелчок — фильтр -->
        <system-tree v-model="sysFilter" :systems="lookups.systems" :items="lookups.articles"/>
        <div class="nom-main">
        <div class="toolbar toolbar--inline">
          <select v-model="roleFilter"><option value="">Все роли</option><option v-for="r in ROLES" :key="r.v" :value="r.v">{{ r.t }}</option></select>
          <select v-model="supFilter"><option value="">Все поставщики</option><option v-for="o in suppliersOpt()" :key="o.v" :value="o.v">{{ o.t }}</option></select>
          <input class="search" v-model.trim="q" placeholder="Поиск по артикулу или названию">
        </div>
        <p class="muted small">Цена — себестоимость за единицу. Поставщик и группа определяют, в какой заказ поставщику попадёт позиция.
          Кратность — упаковка/хлыст: закупка округляется вверх до неё (у профиля — до целых хлыстов по раскрою).</p>
        <div class="role-chips">
          <button v-for="r in roleChips" :key="r.v" type="button" class="chip" :class="{ 'is-active': roleFilter === r.v }" @click="roleFilter = roleFilter === r.v ? '' : r.v">{{ r.t }}</button>
        </div>
        <editable-table table="articles" :cols="articleCols" :filter="articleFilter" :defaults="{ role: roleFilter || 'kit', system_id: sysIdFilter }" @changed="loadLookups('articles')"/>
        </div>
        </div>
      </template>
      <template v-else-if="table === 'reinf'">
        <div class="reinf-mode">
          <div class="seg">
            <button type="button" :class="{ 'is-active': reinfMode === 'systems' }" @click="reinfMode = 'systems'">По системам</button>
            <button type="button" :class="{ 'is-active': reinfMode === 'catalog' }" @click="reinfMode = 'catalog'">Каталог армирования <small>{{ catRows.length }}</small></button>
          </div>
          <span class="muted small" v-if="reinfMode === 'catalog'">Сечения и толщины. Правка строки сразу обновляет армирование во всех системах, где оно выбрано.</span>
          <span class="muted small" v-else>В системе армирование выбирается из каталога по наименованию — форма, сечение, толщина и цена подтягиваются сами.</span>
        </div>

        <!-- Каталог: артикул (сечение) → толщины -->
        <template v-if="reinfMode === 'catalog'">
          <p class="muted small">Артикул — короткий номер сечения (у Funke — последние три цифры кода: 81804207 → <b>207</b>), код поставщика — полный. Одно сечение — несколько строк по толщине стенки.
            Стороны — по порядку обхода, как в каталоге: П — полка×спинка×полка, труба — все четыре стороны a×b×a×b (30×20×30×20), С — загиб×полка×спинка×полка×загиб, штрипс — ширина. Нет нужного — «+ Добавить строку» или «+ добавить» в строке артикула (новая толщина).</p>
          <form class="clone-line" @submit.prevent="cloneCode">
            <b>Новый артикул по образцу</b>
            <input v-model.trim="clone.code" placeholder="артикул, напр. 245">
            <select v-model="clone.from"><option value="">— сечение-образец —</option><option v-for="g in catCodes" :key="g.code" :value="g.code">{{ g.label }}</option></select>
            <select v-model="clone.supplier"><option value="">поставщик как у образца</option><option v-for="o in suppliersOpt()" :key="o.v" :value="o.v">{{ o.t }}</option></select>
            <button class="btn btn--sm" :disabled="!clone.code || !clone.from">Создать</button>
            <span class="muted small">форма, стороны, толщины, кг и цены копируются; затем поправьте код поставщика и цену и отметьте «Подходит к» — профили своего бренда</span>
          </form>
          <editable-table ref="catTable" table="reinf_catalog" :cols="catCols" group-by="code" collapsible @changed="loadLookups('reinf_catalog', 'articles')"
            :defaults="{ code: 'НОВЫЙ', sku: 'НОВЫЙ-' + Date.now().toString().slice(-5), shape: 'U', thickness_mm: 1.5, price: 0, whip_len: 6000 }"/>
        </template>

        <!-- К каким профилям подходит сечение — вручную, на все толщины артикула -->
        <div v-if="fitEdit" class="modal-back" @click.self="fitEdit = null">
          <div class="modal fit-modal">
            <div class="modal__head"><b>Артикул {{ fitEdit.code }} — к каким профилям подходит</b>
              <button type="button" class="icon-btn" @click="fitEdit = null">✕</button></div>
            <div class="fit-modal__sec"><span v-html="reinfSvg(fitEdit.row, 40)"></span>{{ catLabel(fitEdit.row) }}
              <span class="muted small">· список общий для всех толщин артикула</span></div>
            <div class="fit-modal__list">
              <template v-for="b in fitTree" :key="b.name">
                <div class="fit-modal__brand">{{ b.name }}</div>
                <div v-for="sy in b.systems" :key="sy.id" class="fit-modal__sys">
                  <span class="fit-modal__name">{{ sy.name }}</span>
                  <label v-for="p in sy.profiles" :key="p.id" class="check check--sm" :title="p.sku + ' · ' + p.name + (p.chamber_w ? ' · камера ' + p.chamber_w + '×' + p.chamber_h : '')">
                    <input type="checkbox" :checked="fitEdit.ids.has(+p.id)" @change="toggleFitId(+p.id, $event.target.checked)">
                    {{ ROLE_SHORT[p.role] }}<small v-if="sizeHint(fitEdit.row, p) === false" class="text-danger" title="По размеру камеры не проходит">!</small>
                  </label>
                </div>
              </template>
            </div>
            <div class="modal__foot">
              <span class="muted small">Отмечено: {{ fitEdit.ids.size }}. «!» — по размеру камеры профиля сечение не проходит (если камера задана).</span>
              <button type="button" class="btn btn--ghost btn--sm" @click="fitEdit = null">Отмена</button>
              <button type="button" class="btn btn--sm" @click="saveFit">Сохранить</button>
            </div>
          </div>
        </div>

        <!-- По системам: дерево, сопоставление с профилем, артикулы системы -->
        <div v-else class="nom">
          <system-tree v-model="reinfSys" :systems="lookups.systems" :items="reinfItems" :general="false" all-label="Всё армирование"/>
          <div class="nom-main">
            <div v-if="reinfSystem" class="match">
              <div class="match__head">
                <b>{{ reinfSystem.name }}</b>
                <div class="seg seg--xs">
                  <button v-for="r in MATCH_ROLES" :key="r.v" type="button" :class="{ 'is-active': matchRole === r.v }" @click="matchRole = r.v; matchPreview = null">{{ r.t }}</button>
                </div>
              </div>
              <div class="match__body">
                <div class="match__profile">
                  <div v-html="matchSvg"></div>
                  <div v-if="matchProfile" class="match__ch">
                    <span class="muted small">{{ matchProfile.sku }} · {{ matchProfile.name }}</span>
                    <label>камера <input type="number" step="0.5" :value="matchProfile.chamber_w" @change="saveChamber('chamber_w', $event.target.value)"> ×
                      <input type="number" step="0.5" :value="matchProfile.chamber_h" @change="saveChamber('chamber_h', $event.target.value)"> мм</label>
                  </div>
                  <p v-else class="muted small">В системе нет профиля этой роли.</p>
                </div>
                <div class="match__list">
                  <div class="muted small match__hint">Только сечения, которые по каталогу подходят к этому профилю. «В системе» — добавить со всеми толщинами (выбор толщины — в конструкторе). «✕ не подходит» — убрать из списка.</div>
                  <div v-for="g in matchList" :key="g.code" class="match__row" :class="{ 'is-sel': previewCode === g.code, 'is-on': g.inSys, 'is-bad': !g.linked }" @mouseenter="matchPreview = g.code">
                    <span class="match__pic" v-html="reinfSvg(g.rows[0], 34)"></span>
                    <div class="match__txt"><b>{{ g.code }} · {{ secName(g.rows[0]) }}</b>
                      <small>стенка {{ g.rows.map((r) => (+r.thickness_mm).toFixed(1).replace('.', ',')).join(' / ') }} мм · J {{ g.rows.map((r) => String(stiffness(r) ?? '—').replace('.', ',')).join(' / ') }} см⁴ · {{ g.rows[0].sku }}
                        · <span :class="g.linked ? 'text-ok' : 'text-danger'">{{ g.linked ? '✓ подходит по каталогу' : '✗ не отмечено в каталоге' }}</span></small></div>
                    <span class="match__acts">
                      <button v-if="!g.linked && matchProfile" type="button" class="btn btn--ghost btn--xs" title="Отметить в каталоге: сечение подходит к этому профилю" @click="linkFit(g)">✓ подходит</button>
                      <button v-else-if="g.linked && !g.inSys && matchProfile" type="button" class="btn btn--ghost btn--xs" title="Снять отметку в каталоге: сечение не подходит к этому профилю — пропадёт из списка" @click="unlinkFit(g)">✕ не подходит</button>
                      <label class="check check--sm"><input type="checkbox" :checked="g.inSys" @change="toggleInSystem(g, $event.target.checked)"> в системе</label>
                    </span>
                  </div>
                  <p v-if="!matchList.length" class="muted small">К этому профилю в каталоге ничего не отмечено. Нажмите «показать все сечения» или отметьте в «Каталоге армирования» → «Подходит к».</p>
                  <button type="button" class="link-btn small" @click="matchAll = !matchAll">{{ matchAll ? 'только подходящие' : 'показать все сечения (' + matchHidden + ')' }}</button>
                </div>
              </div>
            </div>
            <p v-else class="hint-line">Выберите систему в дереве слева — появится схема профиля с камерой и подбор армирования из каталога.</p>
            <editable-table ref="reinfTable" table="articles" :cols="reinfCols" :filter="reinfFilter" @changed="loadLookups('articles')"
              :defaults="{ role: 'reinf_' + matchRole, unit: 'м', waste_pct: 5, pack_qty: 6, system_id: reinfSystem ? reinfSystem.id : (lookups.systems[0] && lookups.systems[0].id), reinf_cat_id: catRows[0] && catRows[0].id }"/>
          </div>
        </div>
      </template>
      <template v-else-if="table === 'addons'">
        <div class="nom">
          <system-tree v-model="addonSys" :systems="lookups.systems" :items="addonItems" all-label="Все доборы"/>
          <div class="nom-main">
            <p class="muted small">Доборы добавляются в конструкторе по сторонам изделия. «Добавка к габариту» — на сколько мм элемент увеличивает размер с этой стороны
              (в режиме «по проёму» изделие уменьшается на эту величину; у нащельника — 0). Здесь же соединители блоков: трубы, эркеры, H-профили. «Бренд» и «Глубина» — добор только для систем этого бренда и монтажной глубины (например, ПРОПЛЕКС 58 мм); пусто — подходит ко всем.</p>
            <editable-table table="articles" :cols="addonCols" :filter="addonFilter" @changed="loadLookups('articles')"
              :defaults="{ role: 'addon', unit: 'м', waste_pct: 5, pack_qty: 6, addon_size: 20, ...addonFitDefaults }"/>
          </div>
        </div>
      </template>
      <template v-else-if="table === 'glass'">
        <div class="fill-intro">
          <div>
            <h3 class="card__title">Стеклопакеты, стекло и панели</h3>
            <p class="muted small">Дерево: <b>группа → вид стекла → толщины</b>. Так же они показываются в подборе конструктора. Щёлкните по группе, чтобы раскрыть.
              Позиции одного вида (например, «Бронза» 24 / 32 / 40 мм) — с одинаковым «Видом». <b>Закалка — не отдельная позиция</b>, а опция ниже:
              любой стеклопакет можно сделать калёным в ячейке конструктора.</p>
          </div>
          <div class="fill-stats"><b>{{ glassStats.on }}</b> из {{ glassStats.all }} включено</div>
        </div>
        <editable-table table="glass" :cols="glassCols" group-by="category" :groups="GLASS_GROUPS" collapsible :row-sort="glassSort"
          :defaults="{ kind: 'glass', thickness: 24, chambers: 1, min_area: 0.3, sort: 100, subgroup: null, tint: '#bcdcf0' }" @changed="loadGlassStats"/>
        <details class="fold" style="margin-top: 10px">
          <summary>Опции стекла: закалка (калёное), плёнки, аргон, раскладка <small>для любого стеклопакета, выбираются в ячейке</small></summary>
          <editable-table table="glass_options" :cols="glassOptCols" :defaults="{ min_area: 0.3, sort: 100 }"/>
        </details>
      </template>
      <template v-else-if="table === 'hardware'">
        <p class="muted small">Оконная фурнитура — цена комплекта на створку по типу открывания (если состав не загружен). Дверная — замок, цилиндр, гарнитур (поле «Ручка»), петли и доводчик.</p>
        <editable-table table="hardware" :cols="hardwareCols" @changed="loadLookups('hardware')"/>
        <div class="hw-items">
          <h3 class="card__title">Опции фурнитуры (карточки в конструкторе)</h3>
          <p class="muted small">Что можно выбрать для створки: петли, прижимы, ручку, замок, сердцевину, доп. функции. Описание — простыми словами, его видит менеджер и клиент.
            «Выбор»: одно — одна опция в группе (как переключатель), несколько — галочки. «Для»: window — все окна, door — двери или виды открывания через запятую (turn, tilt_turn, tilt).
            Цена — за створку, за каждый прижим или за каждую петлю. «По умолч.» — что стоит, пока не выбрали другое.</p>
          <editable-table table="hw_options" :cols="hwOptCols" group-by="grp" :defaults="{ choice: 'many', applies: 'window', per: 'sash', icon: '•', sort: 100 }"/>
        </div>
        <div class="hw-items">
          <div class="hw-items__head">
            <div>
              <h3 class="card__title">Состав фурнитуры (детали от поставщика)</h3>
              <p class="muted small">Если состав загружен, программа считает фурнитуру по деталям: подбирает их по типу открывания и размеру створки,
                считает саморезы и расставляет точки прижима на чертеже по количеству цапф. Без состава — по цене комплекта из таблицы выше.</p>
            </div>
            <select v-model.number="hwId" class="hw-items__pick">
              <option v-for="h in windowHw" :key="h.id" :value="h.id">{{ h.name }}</option>
            </select>
          </div>
          <ol class="hw-steps">
            <li><a class="btn btn--sm" :href="'/api/hardware/' + hwId + '/template'" :class="{ 'is-disabled': !hwId }">⬇ Шаблон Excel для поставщика</a>
              <span class="muted small">— отправьте поставщику: в файле лист с колонками и лист «Как заполнять».</span></li>
            <li><label class="btn btn--sm btn--ghost">⬆ Загрузить заполненный файл<input type="file" accept=".xlsx,.csv" hidden @change="importHw"></label>
              <span class="muted small">— .xlsx или .csv; состав этой фурнитуры будет заменён.</span></li>
            <li><span class="muted small">Проверьте и поправьте детали в таблице ниже — изменения сохраняются сразу.</span></li>
          </ol>
          <p v-if="hwMsg" class="alert" :class="hwOk ? 'alert--ok' : 'alert--error'" style="white-space: pre-line">{{ hwMsg }}</p>
          <!-- Примерка: какие детали подберутся на створку такого размера -->
          <div v-if="hwId" class="kit-try">
            <b>Примерка состава</b>
            <select v-model="tryF.opening"><option value="tilt_turn">пов.-откидная</option><option value="turn">поворотная</option><option value="tilt">откидная</option></select>
            <label>фальц <input type="number" v-model.number="tryF.w" step="10"> × <input type="number" v-model.number="tryF.h" step="10"> мм</label>
            <label>масса <input type="number" v-model.number="tryF.kg" step="5"> кг</label>
            <select v-model="tryF.codes" multiple class="kit-try__opts" title="Опции створки (Ctrl — несколько)">
              <option v-for="o in hwOptCodes" :key="o.code" :value="o.code">{{ o.name }}</option>
            </select>
            <button class="btn btn--sm" @click="runTry">Подобрать</button>
            <div v-if="tryRes" class="kit-try__res">
              <span v-for="(r, k) in tryRes.items" :key="k" class="kit-try__chip" :title="r.name">{{ r.sku }}<small v-if="+r.qty !== 1"> ×{{ +r.qty }}</small></span>
              <span class="muted small">· цапф {{ tryRes.cams }}</span>
              <span v-if="!tryRes.items.length" class="text-danger small">ничего не подобрано — проверьте диапазоны</span>
            </div>
          </div>
          <editable-table v-if="hwId" :key="hwId + '-' + hwVer" table="hw_items" :query="'hardware_id=' + hwId" :cols="hwItemCols"
                          group-by="slot" :group-labels="SLOT_LABELS" :groups="Object.keys(SLOT_LABELS)" collapsible
                          :defaults="{ hardware_id: hwId, opening: 'tilt_turn', unit: 'шт', qty: 1, lock_side: 'handle', slot: 'extra' }" @changed="tryRes = null"/>
        </div>
      </template>
      <template v-else-if="table === 'colors'">
        <div class="explain">
          <h3>Ламинация</h3>
          <div class="formula">
            <div><b>Ламинация стороны</b> = (рама + створки + импосты [+ доборы]) [+ штапик — только внутри] × (1 + запас %) × цена за п.м.</div>
            <div class="muted small">Если сумма меньше минимальной — берётся минимальная стоимость за сторону. Белый (цена 0) — без ламинации.</div>
          </div>
        </div>
        <settings-form grp="lamination"/>
        <h3 class="card__title" style="margin-top: 6px">Цвета профиля</h3>
        <p class="muted small">Цена — ламинация одной стороны за погонный метр. «Текстура под дерево» рисуется на чертеже. Основа — цвет профиля в массе (для заметок производства).</p>
        <editable-table table="colors" :cols="colorCols"/>
      </template>
      <template v-else-if="table === 'acc_colors'">
        <p class="muted small">Цвета ручек, накладок на петли, уплотнителя, подоконника и отлива. Один цвет в каждой группе — базовый (без доплаты).
          Доплата за единицу: ручка — шт, накладки — комплект на створку, уплотнитель — п.м., подоконник — м², отлив — п.м.</p>
        <editable-table table="acc_colors" :cols="accCols" :defaults="{ element: 'handle', hex: '#cccccc', price_add: 0, is_default: 0, sort: 90 }"/>
      </template>
      <template v-else-if="table === 'mosquito'">
        <p class="muted small">Москитная сетка считается из системы: рамка из профиля (режется в раскрое отдельной группой «Москитная система»), 4 уголка, шнур (резинка) по периметру,
          крепления и ручки, сборка. Размер сетки = световой проём + «запас» с каждой стороны. Полотно — за м² с отходом. Систему и полотно выбирают в конструкторе (для изделия или створки).</p>
        <h3 class="card__title">Системы</h3>
        <editable-table table="mosq_systems" :cols="mosqSysCols" :defaults="{ mount_qty: 4, handle_qty: 2, size_add: 20, sort: 100 }"/>
        <h3 class="card__title" style="margin-top: 8px">Полотна</h3>
        <editable-table table="mosq_meshes" :cols="mosqMeshCols" :defaults="{ waste_pct: 10, sort: 100 }"/>
        <h3 class="card__title" style="margin-top: 8px">Комплектующие (профиль, уголки, шнур, крепления, ручки)</h3>
        <editable-table table="articles" :cols="mosqArtCols" :filter="(a) => a.role === 'mosq_profile' || a.role === 'mosq_kit'"
                        :defaults="{ role: 'mosq_kit', unit: 'шт', category: 'Москитные сетки', system_id: null }" @changed="loadLookups('articles')"/>
        <p class="muted small">Цвета сеток (белая, коричневая, антрацит) и доплата за цвет — во вкладке «Цвета комплектующих», элемент «Москитная сетка».</p>
      </template>
      <template v-else-if="table === 'suppliers'">
        <p class="muted small">Поставщики для заказов: в «Заказах поставщикам» потребность разбивается по ним. Поставщика назначают в номенклатуре, стеклопакетах и фурнитуре.</p>
        <editable-table table="suppliers" :cols="supplierCols" @changed="loadLookups('suppliers')"/>
      </template>
      <template v-else>
        <p class="muted small">Дерево: <b>бренд → его системы</b>. Щёлкните по бренду, чтобы раскрыть. Новую систему добавляйте кнопкой «+ добавить» в строке бренда;
          новый бренд — «+ Добавить строку» и название бренда в колонке «Бренд» (галочка «все колонки»). Высоты рамы, створки и импоста и вычеты — в «Настройках конструктора».</p>
        <editable-table table="systems" :cols="systemCols" group-by="brand" :groups="SYSTEM_BRANDS" collapsible
          :defaults="{ kind: 'window', depth_mm: 70, chambers: 5, glass_min: 24, glass_max: 42, frame_h: 63, sash_h: 57, mullion_h: 82, sash_overlap: 8, glass_bite: 14, sort: 200 }"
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
  `,
  setup() {
    const route = useRoute();
    const table = computed(() => (TABS[route.params.table] ? route.params.table : 'articles'));
    const sysFilter = ref('');
    const roleFilter = ref('');
    const supFilter = ref('');
    const q = ref('');
    onMounted(() => loadLookups('systems', 'suppliers', 'hardware', 'articles', 'reinf_catalog'));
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
    const articleFilter = computed(() => {
      const sf = sysFilter.value, rf = roleFilter.value, sup = supFilter.value, qq = q.value.toLowerCase();
      return (a) => sysOk(a, sf) && (!rf || a.role === rf) && (!sup || String(a.supplier_id) === String(sup))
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
    const roleChips = ROLES.filter((r) => ['frame', 'sash', 'mullion', 'bead', 'reinf_frame', 'reinf_sash', 'reinf_mullion', 'seal_contour', 'seal_glass', 'addon', 'kit'].includes(r.v));

    const articleCols = [
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, empty: '— общая —', w: 150 },
      { f: 'role', label: 'Роль', type: 'select', options: ROLES, w: 160 },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 },
      { f: 'name', label: 'Наименование', type: 'text', w: 230 },
      { f: 'unit', label: 'Ед.', type: 'text', w: 55 },
      { f: 'price', label: 'Цена', type: 'num', w: 85 },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 65 },
      sup,
      { f: 'category', label: 'Группа закупки', type: 'select', options: CATEGORIES, empty: 'по роли', w: 170 },
      { f: 'pack_qty', label: 'Кратность', type: 'num', w: 75, placeholder: '—', hint: 'Упаковка / хлыст: закупка округляется вверх до кратного' },
      { f: 'weight_kg_m', label: 'кг/м', type: 'num', w: 65, placeholder: '—', hint: 'Масса погонного метра — для массы изделия' },
      { f: 'whip_len', label: 'Хлыст, мм', type: 'int', w: 80, placeholder: 'общий' },
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'chamber_w', label: 'Камера арм., ширина', type: 'num', w: 70, more: true, hint: 'Профиль (рама, створка, импост): внутренний размер армирующей камеры, мм' },
      { f: 'chamber_h', label: 'Камера арм., высота', type: 'num', w: 70, more: true },
    ];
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
      { ...sup, w: 140 },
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
    const addonSys = ref('');
    const addonItems = computed(() => lookups.articles.filter((a) => a.role === 'addon'));
    const addonFilter = computed(() => { const sf = addonSys.value; return (a) => a.role === 'addon' && sysMatch(a, sf, lookups.systems); });
    const addonSysId = computed(() => (lookups.systems.some((x) => String(x.id) === addonSys.value) ? +addonSys.value : null));
    /** Новый добор в выбранном бренде / системе — под этот бренд (и глубину системы). */
    const addonFitDefaults = computed(() => {
      const v = addonSys.value || '';
      if (v.startsWith('brand:')) return { fit_brand: v.slice(6) };
      const sy = lookups.systems.find((x) => String(x.id) === v);
      return sy ? { fit_brand: sy.brand || null, fit_depth: +sy.depth_mm || null } : {};
    });
    const addonCols = [
      { f: 'fit_brand', label: 'Бренд', type: 'select', w: 110, empty: '— любой —', options: () => [...new Set(lookups.systems.map((s) => s.brand).filter(Boolean))].map((b) => ({ v: b, t: b })),
        hint: 'Добор своего бренда: в конструкторе виден только для систем этого бренда' },
      { f: 'fit_depth', label: 'Глубина', type: 'select', w: 80, empty: 'любая', options: () => [...new Set(lookups.systems.map((s) => +s.depth_mm).filter(Boolean))].sort((a, b) => a - b).map((d) => ({ v: d, t: d + ' мм' })),
        hint: 'Монтажная глубина профиля, к которой подходит добор (58, 70…)' },
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, empty: '— общий —', w: 130, more: true },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 },
      { f: 'name', label: 'Наименование', type: 'text', w: 260 },
      { f: 'addon_size', label: 'Добавка к габариту, мм', type: 'int', w: 100 },
      { f: 'conn_kind', label: 'Соединитель блоков', type: 'select', w: 170, empty: '— добор —',
        options: [{ v: 'strip', t: 'Соединительный профиль' }, { v: 'h', t: 'H-профиль' }, { v: 'plate', t: 'Накладная планка' },
          { v: 'pipe', t: 'Труба' }, { v: 'bay', t: 'Эркер' }, { v: 'corner', t: 'Угол' }, { v: 'adapter', t: 'Адаптер' }],
        hint: 'Если указано — элемент можно ставить между блоками составного изделия; вид определяет рисунок' },
      { f: 'conn_face_in', label: 'Лицо изнутри, мм', type: 'int', w: 80, placeholder: '= зазору', hint: 'Видимая ширина соединителя изнутри (насколько «одевается» на рамы). 0 — изнутри не виден' },
      { f: 'conn_face_out', label: 'Лицо снаружи, мм', type: 'int', w: 80, placeholder: '= зазору', hint: 'То же снаружи' },
      { f: 'conn_depth_diff', label: 'Разница глубины, мм', type: 'int', w: 80, placeholder: '0', hint: 'Можно соединять блоки систем с разной монтажной глубиной не больше чем на столько мм (например, дверь 70 мм и окно 58 мм через H-профиль)' },
      { f: 'price', label: 'Цена за м', type: 'num', w: 85 },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 65 },
      sup,
      { f: 'pack_qty', label: 'Кратность, м', type: 'num', w: 80 },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const glassCols = [
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'tint', label: 'Цвет', type: 'color', w: 44, hint: 'Образец цвета в подборе' },
      { f: 'subgroup', label: 'Вид', type: 'text', w: 150, hint: 'Вид стекла: Прозрачное, Бронза, Кризет… Одинаковый вид — одна строка в подборе, толщины кнопками' },
      { f: 'formula', label: 'Формула', type: 'text', w: 150, hint: 'Для стекольщика: 4-16-4i (i — энергосберегающее), 3.3.1 — триплекс, 4сат — матовое, 4бронза / 4голуб / 4зел — цветное, 4кризет — узорчатое, Ar — аргон' },
      { f: 'thickness', label: 'Толщ.', type: 'int', w: 55 }, { f: 'chambers', label: 'Камер', type: 'int', w: 55 },
      { f: 'price_m2', label: 'Цена м²', type: 'num', w: 85 },
      { f: 'name', label: 'Название', type: 'text', w: 230 },
      { f: 'category', label: 'Группа', type: 'select', options: GLASS_GROUPS.map((g) => ({ v: g, t: g })), w: 180, more: true },
      { f: 'kind', label: 'Тип', type: 'select', options: [{ v: 'glass', t: 'Стекло / СП' }, { v: 'panel', t: 'Панель' }], w: 110, more: true },
      { f: 'weight_m2', label: 'кг/м²', type: 'num', w: 65, more: true },
      { f: 'r_value', label: 'R₀', type: 'num', w: 60, more: true, hint: 'Сопротивление теплопередаче, м²·°С/Вт — для оценки теплозащиты изделия' },
      { f: 'min_area', label: 'Мин. м²', type: 'num', w: 65, more: true },
      { ...sup, more: true }, { f: 'note', label: 'Примечание', type: 'text', w: 200, more: true }, { f: 'sort', label: '№', type: 'int', w: 55, more: true },
    ];
    const hwOptCols = [
      { f: 'icon', label: 'Значок', type: 'text', w: 55 }, { f: 'name', label: 'Опция', type: 'text', w: 200 },
      { f: 'descr', label: 'Описание простыми словами', type: 'text', w: 320 },
      { f: 'grp', label: 'Группа', type: 'text', w: 130 },
      { f: 'choice', label: 'Выбор', type: 'select', options: [{ v: 'one', t: 'одно' }, { v: 'many', t: 'несколько' }], w: 100 },
      { f: 'applies', label: 'Для', type: 'text', w: 120 },
      { f: 'per', label: 'Цена за', type: 'select', options: [{ v: 'sash', t: 'створку' }, { v: 'lock', t: 'прижим' }, { v: 'hinge', t: 'петлю' }], w: 100 },
      { f: 'price', label: 'Цена', type: 'num', w: 80 },
      { f: 'code', label: 'Рисунок', type: 'select', w: 140, empty: '—', hint: 'Как опция показывается на чертеже',
        options: ['hidden_hinge', 'strong_hinge', 'burglar', 'hidden_lock', 'handle_key', 'handle_button', 'handle_double', 'micro', 'limiter', 'child_lock', 'latch', 'shell', 'transom_drive'].map((v) => ({ v, t: v })) },
      { f: 'is_default', label: 'По умолч.', type: 'bool' }, { f: 'sort', label: '№', type: 'int', w: 55 }, { f: 'active', label: 'Вкл', type: 'bool' },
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
    const hwItemCols = [
      { f: 'slot', label: 'Узел', type: 'select', w: 120, options: Object.entries(SLOT_LABELS).map(([v, t]) => ({ v, t })), hint: 'Узел фурнитуры: по нему группируется состав и подбирается замена детали в створке' },
      { f: 'opening', label: 'Открывание', type: 'select', w: 150,
        options: [{ v: 'tilt_turn', t: 'Пов.-откидная' }, { v: 'turn', t: 'Поворотная' }, { v: 'tilt', t: 'Откидная' }, { v: 'any', t: 'Любая' }] },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 }, { f: 'name', label: 'Деталь', type: 'text', w: 230 },
      { f: 'qty', label: 'Кол-во', type: 'num', w: 60 }, { f: 'unit', label: 'Ед.', type: 'text', w: 50 }, { f: 'price', label: 'Цена', type: 'num', w: 80 },
      { f: 'w_from', label: 'Шир. от', type: 'int', w: 65, placeholder: '—', hint: 'Ширина створки по фальцу, мм. Пусто — любая' },
      { f: 'w_to', label: 'до', type: 'int', w: 65, placeholder: '—' },
      { f: 'h_from', label: 'Выс. от', type: 'int', w: 65, placeholder: '—', hint: 'Высота створки по фальцу, мм. Пусто — любая' },
      { f: 'h_to', label: 'до', type: 'int', w: 65, placeholder: '—' },
      { f: 'screws', label: 'Саморезов', type: 'int', w: 70, hint: 'На одну деталь — идут в комплектацию' },
      { f: 'locks', label: 'Цапф', type: 'int', w: 55, hint: 'Запорных цапф (точек прижима) на одну деталь' },
      { f: 'lock_side', label: 'Где стоит', type: 'select', w: 130, hint: 'Сторона створки (или угол), на которой стоит деталь и её цапфы',
        options: HW_SIDES },
      { f: 'opt', label: 'Опция', type: 'select', w: 130, empty: 'всегда', options: () => hwOptCodes.value.flatMap((o) => [{ v: o.code, t: 'с «' + o.name + '»' }, { v: '!' + o.code, t: 'без «' + o.name + '»' }]),
        hint: 'Деталь только когда на створке выбрана опция («Фурнитура: что умеет створка») — или только когда не выбрана' },
      { f: 'kg_from', label: 'Масса от', type: 'int', w: 55, placeholder: '—', more: true, hint: 'Масса створки, кг: деталь только для створок тяжелее' },
      { f: 'kg_to', label: 'до', type: 'int', w: 55, placeholder: '—', more: true },
      { f: 'part_len', label: 'Длина L', type: 'int', w: 60, placeholder: '—', hint: 'Длина детали, мм (у угла — плечо по вертикали). Пусто — деталь не рисуется, цапфы равномерно по стороне' },
      { f: 'cam_pos', label: 'Цапфы, мм', type: 'text', w: 100, placeholder: 'равномерно', hint: 'Где на детали цапфы — мм от начала детали через запятую. У угла: v:100 — на вертикальном плече, h:60 — на горизонтальном. Пусто — равномерно' },
      { f: 'per', label: 'Считать', type: 'select', w: 95, options: [{ v: 'item', t: 'шт' }, { v: 'lock', t: 'на цапфу' }],
        hint: '«на цапфу» — количество × число цапф комплекта (ответные планки)' },
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: 'part_len2', label: 'Плечо 2', type: 'int', w: 60, placeholder: '—', more: true, hint: 'Угловой переключатель: плечо по горизонтали, мм' },
      { f: 'part_from', label: 'Отступ', type: 'int', w: 60, placeholder: 'авто', more: true, hint: 'Отступ начала детали от угла стороны, мм. Пусто у привода — по центру ручки' },
      { f: 'strike_own', label: 'Своя планка', type: 'bool', more: true, hint: 'У цапф детали своя ответная планка — не считать в «на цапфу»' },
      { f: 'note', label: 'Примечание', type: 'text', w: 160, more: true },
    ];
    // ----- Примерка состава фурнитуры -----
    const hwOptCodes = ref([]);
    api.adminList('hw_options').then((r) => (hwOptCodes.value = r.data.filter((o) => o.code).map((o) => ({ code: o.code, name: o.name })))).catch(() => {});
    const tryF = reactive({ opening: 'tilt_turn', w: 700, h: 1300, kg: 30, codes: [] });
    const tryRes = ref(null);
    async function runTry() {
      try { tryRes.value = (await api.hwPreview(hwId.value, { ...tryF })).data; } catch (e) { alert(e.message); }
    }
    // Состав фурнитуры
    const windowHw = computed(() => lookups.hardware.filter((h) => h.kind !== 'door'));
    const hwId = ref(null);
    const hwVer = ref(0);
    const hwMsg = ref('');
    const hwOk = ref(false);
    watch(windowHw, (list) => { if (!list.some((h) => h.id === hwId.value)) hwId.value = list[0]?.id ?? null; }, { immediate: true });
    async function importHw(ev) {
      const file = ev.target.files?.[0];
      ev.target.value = '';
      if (!file) return;
      const name = windowHw.value.find((h) => h.id === hwId.value)?.name;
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
      { f: 'kind', label: 'Тип', type: 'select', options: [{ v: 'window', t: 'Оконная' }, { v: 'door', t: 'Дверная' }], w: 110 },
      sup,
      { f: 'price_turn', label: 'Поворотная', type: 'num' }, { f: 'price_tilt_turn', label: 'Пов.-откидная', type: 'num' }, { f: 'price_tilt', label: 'Откидная', type: 'num' },
      { f: 'price_handle', label: 'Ручка', type: 'num' }, { f: 'price_mid_lock', label: 'Доп. прижим', type: 'num' },
      { f: 'mid_lock_from', label: 'Прижим от, мм', type: 'int' }, { f: 'mid_lock_step', label: 'Шаг, мм', type: 'int' }, { f: 'max_sash_kg', label: 'Макс. кг', type: 'int' },
      { f: 'falz_deduct', label: 'Вычет до фальца, мм', type: 'int', hint: 'Размер по фальцу для подбора деталей = размер створки − это значение. 0 — по размеру створки' },
      { f: 'price_lock', label: 'Дверь: замок', type: 'num' }, { f: 'price_cylinder', label: 'Цилиндр', type: 'num' },
      { f: 'price_hinge', label: 'Петля', type: 'num' }, { f: 'price_closer', label: 'Доводчик', type: 'num' },
      { f: 'hinge_4_from', label: '4 петли от, мм', type: 'int' }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const colorCols = [
      { f: 'name', label: 'Название', type: 'text', w: 180 }, { f: 'code', label: 'Код / RAL', type: 'text', w: 110 },
      { f: 'hex', label: 'Цвет', type: 'color', w: 60 },
      { f: 'texture', label: 'Текстура', type: 'select', options: [{ v: 'plain', t: 'Гладкая' }, { v: 'wood', t: 'Под дерево' }], w: 120 },
      { f: 'base', label: 'Основа', type: 'select', options: [{ v: 'white', t: 'Белая' }, { v: 'brown', t: 'Коричневая' }, { v: 'caramel', t: 'Карамельная' }], w: 120 },
      { f: 'price_per_m', label: 'Цена за п.м. (сторона)', type: 'num', w: 110 },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const accCols = [
      { f: 'element', label: 'Элемент', type: 'select', w: 160,
        options: [{ v: 'handle', t: 'Ручка' }, { v: 'hinge_cover', t: 'Накладки на петли' }, { v: 'seal', t: 'Уплотнитель' }, { v: 'sill', t: 'Подоконник' }, { v: 'drip', t: 'Отлив' }, { v: 'mosquito', t: 'Москитная сетка' }] },
      { f: 'name', label: 'Цвет', type: 'text', w: 180 }, { f: 'hex', label: 'Образец', type: 'color', w: 60 },
      { f: 'price_add', label: 'Доплата за ед.', type: 'num', w: 100 },
      { f: 'is_default', label: 'Базовый', type: 'bool', hint: 'Базовый цвет группы — без доплаты, выбран по умолчанию' },
      { f: 'sort', label: '№', type: 'int', w: 55 }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const systemCols = [
      { f: 'active', label: 'Вкл', type: 'bool' },
      { f: '_chk', label: 'Проверка', type: 'render', w: 80, render: () => '<span class="link-btn small">проверить</span>', title: () => 'Всё ли настроено: профили, армирование и жёсткость, штапики, уплотнители, ограничения, доборы, цены', click: (r) => runCheck(r.id, r.name) },
      { f: 'name', label: 'Система', type: 'text', w: 200 },
      { f: 'kind', label: 'Тип', type: 'select', options: [{ v: 'window', t: 'Оконная' }, { v: 'door', t: 'Дверная' }], w: 90 },
      { f: 'depth_mm', label: 'Глубина', type: 'int', w: 60 }, { f: 'chambers', label: 'Камер', type: 'int', w: 55 },
      { f: 'glass_min', label: 'СП от', type: 'int', w: 55 }, { f: 'glass_max', label: 'СП до', type: 'int', w: 55 },
      { f: 'frame_h', label: 'Рама', type: 'int', w: 55, hint: 'Высота профиля рамы, мм' },
      { f: 'sash_h', label: 'Створка', type: 'int', w: 60, hint: 'Высота профиля створки, мм (видимая часть = створка − нахлёст)' },
      { f: 'mullion_h', label: 'Импост', type: 'int', w: 60, hint: 'Высота импоста, мм' },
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
      { f: 'profile_id', label: 'Профиль рамки', type: 'select', options: mosqArt('mosq_profile'), empty: '—', w: 220 },
      { f: 'corner_id', label: 'Уголок (4 шт)', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 200 },
      { f: 'cord_id', label: 'Шнур (по периметру)', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 200 },
      { f: 'mount_id', label: 'Крепление', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 200 },
      { f: 'mount_qty', label: 'шт', type: 'int', w: 50 },
      { f: 'handle_id', label: 'Ручка', type: 'select', options: mosqArt('mosq_kit'), empty: '—', w: 180 },
      { f: 'handle_qty', label: 'шт', type: 'int', w: 50 },
      { f: 'size_add', label: 'Запас, мм', type: 'int', w: 70, hint: 'Сетка больше светового проёма на столько мм с каждой стороны' },
      { f: 'labor', label: 'Сборка, ₸', type: 'num', w: 80 },
      { f: 'is_default', label: 'По умолч.', type: 'bool' }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const mosqMeshCols = [
      { f: 'name', label: 'Полотно', type: 'text', w: 260 }, { f: 'price_m2', label: 'Цена м²', type: 'num', w: 90 },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 70 }, { f: 'note', label: 'Примечание', type: 'text', w: 220 },
      { f: 'is_default', label: 'По умолч.', type: 'bool' }, { f: 'active', label: 'Вкл', type: 'bool' }, { f: 'sort', label: '№', type: 'int', w: 55 },
    ];
    const mosqArtCols = [
      { f: 'role', label: 'Что это', type: 'select', options: [{ v: 'mosq_profile', t: 'Профиль рамки' }, { v: 'mosq_kit', t: 'Комплектующее' }], w: 150 },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 }, { f: 'name', label: 'Наименование', type: 'text', w: 260 },
      { f: 'unit', label: 'Ед.', type: 'text', w: 50 }, { f: 'price', label: 'Цена', type: 'num', w: 80 },
      { f: 'waste_pct', label: 'Отход %', type: 'num', w: 65 }, { f: 'whip_len', label: 'Хлыст, мм', type: 'int', w: 80, placeholder: '—' },
      sup, { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const supplierCols = [
      { f: 'name', label: 'Поставщик', type: 'text', w: 260 }, { f: 'contact', label: 'Контактное лицо', type: 'text', w: 180 },
      { f: 'phone', label: 'Телефон', type: 'text', w: 150 }, { f: 'email', label: 'E-mail', type: 'text', w: 180 },
      { f: 'notes', label: 'Что поставляет', type: 'text', w: 260 }, { f: 'active', label: 'Вкл', type: 'bool' },
    ];

    return { TABS, table, sysFilter, roleFilter, supFilter, q, systemsOpt, suppliersOpt, articleFilter, ROLES, artCount, sysIdFilter, brandTree, brandOpen, toggleBrand, pickBrand, roleChips, lookups, loadLookups, SLOT_LABELS, hwOptCodes, tryF, tryRes, runTry,
      reinfMode, reinfSys, matchRole, matchPreview, matchAll, matchHidden, previewCode, secName,
      ROLE_SHORT, linkFit, unlinkFit, stiffness, sysCheck, runCheck, fitEdit, fitTree, openFit, toggleFitId, sizeHint, saveFit, clone, catCodes, cloneCode, reinfTable, catTable, reinfItems, reinfFilter, reinfSystem, matchProfile, matchList, matchSvg, saveChamber, toggleInSystem,
      catRows, catCols, catLabel, money,
      MATCH_ROLES, shapeName, reinfSvg, addonSys, addonItems, addonFilter, addonSysId, addonFitDefaults,
      mosqSysCols, mosqMeshCols, mosqArtCols, hwOptCols, glassOptCols,
      articleCols, reinfCols, addonCols, glassCols, hardwareCols, colorCols, accCols, systemCols, supplierCols,
      GLASS_GROUPS, SYSTEM_BRANDS, glassSort, glassStats, loadGlassStats, hwItemCols, windowHw, hwId, hwVer, hwMsg, hwOk, importHw };
  },
};
