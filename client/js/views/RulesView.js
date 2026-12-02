import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import EditableTable from '../components/EditableTable.js';
import SettingsForm from '../components/SettingsForm.js';
import KitRulesEditor from '../components/KitRulesEditor.js';
import JointIcon from '../components/JointIcon.js';
import { lookups, loadLookups, opt, SASH_KINDS } from '../lookups.js';

const TABS = {
  geometry: { title: 'Геометрия', icon: '📐' },
  joints: { title: 'Стыковки', icon: '🔗' },
  glass: { title: 'Стеклопакеты', icon: '▦' },
  opening: { title: 'Проём', icon: '⬚' },
  limits: { title: 'Размеры створок', icon: '⛶' },
  beads: { title: 'Штапик', icon: '▭' },
  glazing: { title: 'Прилегания', icon: '🧩' },
  kit: { title: 'Комплектация и крепёж', icon: '🔩' },
  labor: { title: 'Работы и монтаж', icon: '🛠' },
  stages: { title: 'Этапы производства', icon: '⚒' },
  calc: { title: 'Параметры расчёта', icon: '∑' },
  defaults: { title: 'По умолчанию', icon: '★' },
};

const TAB_GROUPS = [
  { t: 'Размеры', k: ['geometry', 'joints', 'glass', 'opening', 'limits', 'beads', 'glazing'] },
  { t: 'Комплектация и цена', k: ['kit', 'labor', 'calc'] },
  { t: 'Производство и начало расчёта', k: ['stages', 'defaults'] },
];

export default {
  name: 'RulesView',
  components: { EditableTable, SettingsForm, KitRulesEditor, JointIcon },
  template: `
    <!-- 12 вкладок — тремя группами по смыслу: размеры, комплектация и цена, производство -->
    <div class="rtabs">
      <div v-for="g in TAB_GROUPS" :key="g.t" class="rtabs__grp">
        <span class="rtabs__t">{{ g.t }}</span>
        <div class="tabs tabs--big">
          <router-link v-for="key in g.k" :key="key" :to="'/rules/' + key" :class="{ 'is-active': key === tab }">{{ TABS[key].icon }} {{ TABS[key].title }}</router-link>
        </div>
      </div>
    </div>
    <p v-if="['geometry', 'glass', 'joints'].includes(tab)" class="muted small rtabs__note">Здесь — все системы рядом, для сравнения. Одна система целиком (профили, армирование, штапики, фурнитура, цвета) —
      в <router-link to="/bases">«Профильных базах»</router-link>.</p>

    <section class="card">
      <template v-if="tab === 'geometry'">
        <div class="explain">
          <h3>Как считаются размеры</h3>
          <div class="formula">
            <div><b>Световой проём</b> = пролёт − <i>рама</i> (у рамы) − ½ <i>импоста</i> (у импоста)</div>
            <div><b>Створка</b> = световой проём + 2 × <i>нахлёст</i></div>
            <div><b>Стеклопакет</b> = световой проём (глухой ячейки или створки) + 2 × <i>заход СП</i></div>
            <div><b>Импост</b> = между внутренними кромками + 2 × <i>прибавка импоста</i></div>
            <div><b>Брус рамы/створки</b> = наружный размер + 2 × <i>припуск на сварку</i>; армирование = брус − 2 × <i>недолив</i></div>
          </div>
          <p class="muted small">Значения берите из технического каталога профильной системы. Изменения применяются к новым расчётам сразу.</p>
        </div>
        <editable-table table="systems" :cols="geometryCols" readonly/>
      </template>

      <template v-else-if="tab === 'glass'">
        <div class="explain">
          <h3>Размер стеклопакета (и сэндвич-панели)</h3>
          <div class="formula">
            <div><b>Стеклопакет</b> = световой проём + 2 × (<i>заход до дна фальца</i> − <i>зазор</i>), затем округление вниз</div>
            <div class="muted small">Пример: проём 626 мм, заход 15, зазор 2 → 626 + 2×13 = 652 → при округлении до 5 мм — 650 мм.</div>
          </div>
          <p class="muted small">Заход — на сколько кромка заполнения заходит под профиль до дна фальца (у Proplex «заглубление 15 мм, не менее 14»). Зазор — технологический зазор между кромкой стеклопакета и дном фальца (под подкладки). Размеры уходят в заказ стеклопакетов.</p>
        </div>
        <editable-table table="systems" :cols="glassGapCols" readonly/>
        <h3 class="card__title" style="margin-top: 8px">Общие правила для стеклопакетов</h3>
        <settings-form grp="glass"/>
      </template>

      <template v-else-if="tab === 'opening'">
        <div class="explain">
          <h3>Расчёт изделия от размера проёма</h3>
          <div class="formula">
            <div><b>Ширина изделия</b> = ширина проёма − 2 × <i>зазор сбоку</i> − доборы слева и справа</div>
            <div><b>Высота изделия</b> = высота проёма − <i>зазор сверху</i> − <i>зазор снизу</i> − доборы сверху и снизу (подставочный профиль, расширители)</div>
          </div>
          <p class="muted small">В конструкторе переключите «Размер проёма» — изделие пересчитается автоматически. «Добавка к габариту» у каждого добора задаётся в «Материалы и цены → Доборы и соединители».</p>
        </div>
        <settings-form grp="opening"/>
      </template>

      <template v-else-if="tab === 'limits'">
        <div class="explain"><h3>Ограничения створок по типу открывания</h3>
          <p class="muted small">Если размер створки выходит за пределы — конструктор покажет предупреждение. Строка без системы действует для всех систем; строка с системой — уточняет правило для неё. Также действуют общие пределы системы (вкладка «Геометрия») и макс. масса фурнитуры.</p></div>
        <editable-table table="sash_limits" :cols="limitCols" :defaults="{ sash_type: 'turn', min_w: 300, max_w: 1100, min_h: 300, max_h: 2200, max_ratio: 0 }"/>
      </template>

      <template v-else-if="tab === 'beads'">
        <div class="explain"><h3>Подбор штапика по толщине стеклопакета</h3>
          <p class="muted small">Для каждой системы задайте штапики и диапазон толщины стеклопакета, под который они подходят. Конструктор сам выберет нужный штапик для каждой ячейки.</p></div>
        <editable-table table="articles" :cols="beadCols" :filter="(a) => a.role === 'bead'" :defaults="{ role: 'bead', unit: 'м', waste_pct: 10 }"/>
      </template>

      <template v-else-if="tab === 'glazing'">
        <div class="explain"><h3>Прилегания заполнений</h3>
          <p class="muted small">Что ставится вместе с заполнением на каждом профиле: штапик, уплотнитель остекления, подкладки, ленты.
            Строка — система (или все), профиль, к которому прилегает заполнение (рама, створка, импост или любой), толщина заполнения от–до и материал.
            «Считать»: <b>по длине</b> прилегания (длина стороны − «размер, мм», × коэф.), <b>шт на сторону</b> или <b>шт на заполнение</b>.
            Штапик отсюда заменяет штапик по умолчанию, уплотнитель остекления — уплотнитель по умолчанию.
            Если у системы есть хоть одна строка, а для толщины и профиля строки нет — расчёт предупредит «не настроено прилегание» и подсветит ячейку красным.
            Нет строк у системы — считается как раньше (штапик по толщине, уплотнитель системы).</p></div>
        <editable-table table="glazing_rules" :cols="glazingCols" group-by="system_id" :group-labels="sysLabels" collapsible
          :defaults="{ profile: 'any', basis: 'length', qty: 1, size_mm: 0, glass_from: 24, glass_to: 32, sort: 100 }"/>
      </template>

      <template v-else-if="tab === 'kit'">
        <div class="explain"><h3>Комплектация и крепёж</h3>
          <p class="muted small">Каждое правило читается как фраза: <i>«сколько — чего — на что — при каком условии»</i>. Справа — сколько получится на типовом окне, входной двери и балконном блоке. Артикулы (саморезы, соединители, расходники) заводятся в «Материалах и ценах» с ролью «Комплектующее».</p></div>
        <kit-rules-editor/>
      </template>

      <template v-else-if="tab === 'joints'">
        <div class="explain"><h3>Стыковки профилей</h3>
          <p class="muted small">Как программа соединяет брусья и что из этого следует для раскроя и комплектации. Крепёж на каждую стыковку настраивается во вкладке «Комплектация и крепёж».</p></div>
        <div class="joint-cards">
          <div v-for="j in JOINT_INFO" :key="j.code" class="joint-card joint-card--wide">
            <joint-icon :code="j.code"/>
            <div><b>{{ j.name }}</b><br><small class="muted">{{ j.text }}</small></div>
          </div>
        </div>
        <h3 class="card__title" style="margin-top: 8px">Параметры стыковок по системам</h3>
        <editable-table table="systems" :cols="jointCols" readonly/>
      </template>
      <template v-else-if="tab === 'labor'">
        <div class="explain">
          <h3>Стоимость работ по квадратуре</h3>
          <div class="formula">
            <div><b>Сборка</b> = площадь изделия × ставка за м² + створки × ставка за створку (+ фикс. за изделие)</div>
            <div><b>Остекление</b> = площадь стеклопакетов и панелей × ставка за м²</div>
            <div><b>Монтаж</b> = площадь изделия × ставка (окно или дверь), но не меньше минимума + доборы, подоконник и отлив за п.м.</div>
          </div>
          <p class="muted small">В конструкторе, заказе и КП цена раскладывается на: изделие, стеклопакеты и остекление, сборку и монтаж. Материалы монтажа (пена, ленты, анкеры) — в «Комплектация и крепёж», группа «Монтаж».</p>
        </div>
        <settings-form grp="labor"/>
      </template>

      <template v-else-if="tab === 'stages'">
        <div class="explain">
          <h3>Этапы производства (участки цеха)</h3>
          <p class="muted small">Столбцы доски выполнения в «Заданиях в цех». Порядок — по полю «№». Выключенный этап пропадает с доски, отметки по нему сохраняются. Код — латиницей, не меняйте его у этапов, где уже есть отметки.</p>
        </div>
        <editable-table table="stages" :cols="stageCols" :defaults="{ code: 'stage' + Date.now().toString().slice(-4), name: 'Новый этап', sort: 90 }"/>
      </template>

      <template v-else-if="tab === 'calc'">
        <div class="explain"><h3>Параметры расчёта</h3><p class="muted small">Наценка, стоимость работ, раскрой, армирование.</p></div>
        <settings-form grp="calc"/>
      </template>

      <template v-else-if="tab === 'defaults'">
        <div class="explain"><h3>Значения по умолчанию для нового изделия</h3></div>
        <settings-form grp="defaults"/>
      </template>
    </section>
  `,
  setup() {
    const route = useRoute();
    const tab = computed(() => (TABS[route.params.tab] ? route.params.tab : 'geometry'));
    onMounted(() => loadLookups('systems', 'articles'));

    const geometryCols = [
      { f: 'name', label: 'Система', type: 'label', w: 160 },
      { f: 'frame_h', label: 'Рама', type: 'int', hint: 'Видимая высота рамы, мм' },
      { f: 'sash_h', label: 'Створка', type: 'int', hint: 'Видимая высота створки, мм' },
      { f: 'mullion_h', label: 'Импост', type: 'int', hint: 'Видимая высота импоста, мм' },
      { f: 'sash_overlap', label: 'Нахлёст', type: 'int', hint: 'Нахлёст створки на раму/импост, мм' },
      { f: 'glass_bite', label: 'Заход СП', type: 'int', hint: 'На сколько стеклопакет заходит за световой проём с каждой стороны' },
      { f: 'mullion_add', label: '+ импост', type: 'int', hint: 'Прибавка к длине импоста с каждой стороны' },
      { f: 'weld_allow', label: 'Сварка', type: 'int', hint: 'Припуск на сварку на каждый торец' },
      { f: 'reinf_inset', label: 'Недолив арм.', type: 'int', hint: 'Армирование короче бруса с каждого торца' },
      { f: 'glass_min', label: 'СП от', type: 'int' },
      { f: 'glass_max', label: 'СП до', type: 'int' },
      { f: 'max_sash_w', label: 'Макс. Ш', type: 'int', hint: 'Общий предел ширины створки' },
      { f: 'max_sash_h', label: 'Макс. В', type: 'int', hint: 'Общий предел высоты створки' },
      { f: 'max_sash_kg', label: 'Макс. кг', type: 'int', hint: 'Макс. масса створки' },
    ];
    const systemsOpt = opt.systems();
    const sysLabels = computed(() => Object.fromEntries([['', 'Все системы'], ['null', 'Все системы'], ...lookups.systems.map((x) => [String(x.id), x.name])]));
    const glazingCols = [
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, empty: 'все системы', w: 170 },
      { f: 'name', label: 'Название', type: 'text', w: 170, placeholder: 'Штапик 32 мм / рама' },
      { f: 'profile', label: 'Профиль', type: 'select', w: 100, options: [{ v: 'frame', t: 'Рама' }, { v: 'sash', t: 'Створка' }, { v: 'mullion', t: 'Импост' }, { v: 'any', t: 'Любой' }] },
      { f: 'glass_from', label: 'Толщина от', type: 'num', w: 65 }, { f: 'glass_to', label: 'до', type: 'num', w: 65 },
      { f: 'article_id', label: 'Материал', type: 'select', w: 240, options: () => lookups.articles.filter((a) => a.active != 0 && !String(a.role).startsWith('reinf_'))
          .map((a) => ({ v: a.id, t: (a.sku ? a.sku + ' · ' : '') + a.name })) },
      { f: 'basis', label: 'Считать', type: 'select', w: 150, options: [{ v: 'length', t: 'по длине прилегания' }, { v: 'piece', t: 'шт на сторону' }, { v: 'fill', t: 'шт на заполнение' }] },
      { f: 'qty', label: 'Кол-во / коэф.', type: 'num', w: 75 },
      { f: 'size_mm', label: 'Размер, мм', type: 'num', w: 70, hint: 'На сколько мм короче стороны (для «по длине»)' },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const limitCols = [
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, empty: 'все системы', w: 170 },
      { f: 'sash_type', label: 'Тип створки', type: 'select', options: SASH_KINDS, w: 170 },
      { f: 'min_w', label: 'Ширина от', type: 'int' }, { f: 'max_w', label: 'Ширина до', type: 'int' },
      { f: 'min_h', label: 'Высота от', type: 'int' }, { f: 'max_h', label: 'Высота до', type: 'int' },
      { f: 'max_ratio', label: 'Ш/В не более', type: 'num', hint: '0 — без ограничения' },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const beadCols = [
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, w: 170 },
      { f: 'sku', label: 'Артикул', type: 'text', w: 100 }, { f: 'name', label: 'Наименование', type: 'text', w: 220 },
      { f: 'glass_from', label: 'СП от, мм', type: 'int' }, { f: 'glass_to', label: 'СП до, мм', type: 'int' },
      { f: 'price', label: 'Цена за м', type: 'num' }, { f: 'waste_pct', label: 'Отход %', type: 'num' },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const stageCols = [
      { f: 'sort', label: '№', type: 'int', w: 60 },
      { f: 'name', label: 'Этап', type: 'text', w: 220 },
      { f: 'hint', label: 'Что делается на участке', type: 'text', w: 420 },
      { f: 'code', label: 'Код', type: 'text', w: 100 },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const glassGapCols = [
      { f: 'name', label: 'Система', type: 'label', w: 240 },
      { f: 'glass_bite', label: 'Заход до дна фальца, мм', type: 'int', w: 120 },
      { f: 'glass_gap', label: 'Зазор, мм', type: 'int', w: 90 },
      { f: 'glass_min', label: 'Толщина СП от', type: 'int' },
      { f: 'glass_max', label: 'Толщина СП до', type: 'int' },
    ];
    const jointCols = [
      { f: 'name', label: 'Система', type: 'label', w: 220 },
      { f: 'kind', label: 'Тип', type: 'select', options: [{ v: 'window', t: 'Оконная' }, { v: 'door', t: 'Дверная' }], w: 110 },
      { f: 'mullion_joint', label: 'Стыковка импоста', type: 'select', options: [{ v: 'mech', t: 'Механическая (соединитель, 90°)' }, { v: 'weld', t: 'Сварная (V-рез)' }], w: 240,
        hint: 'Механическая: импост режется под 90° с прибавкой «+ импост», ставится соединитель. Сварная: V-рез и припуск на сварку.' },
      { f: 'mullion_add', label: '+ импост, мм', type: 'int', hint: 'Прибавка к длине импоста на каждый торец (механическая стыковка)' },
      { f: 'weld_allow', label: 'Сварка, мм', type: 'int', hint: 'Припуск на сварку на каждый торец' },
      { f: 'threshold_h', label: 'Порог, мм', type: 'int', hint: 'Видимая высота порога — уменьшает световой проём снизу' },
      { f: 'threshold_add', label: '+ порог, мм', type: 'int', hint: 'Прибавка к длине порога на сторону (порог = ширина − 2 × рама + 2 × прибавка)' },
    ];
    const JOINT_INFO = [
      { code: 'corner_frame', name: 'Угол рамы', text: 'Сварка на ус 45°. Брус = наружный размер + 2 × припуск на сварку.' },
      { code: 'corner_sash', name: 'Угол створки', text: 'Сварка на ус 45°, так же как рама.' },
      { code: 't_mech', name: 'Т-стык импоста (механический)', text: 'Импост режется под 90°, крепится импостным соединителем и саморезами, торец герметизируется прокладкой.' },
      { code: 't_weld', name: 'Т-стык импоста (сварной)', text: 'V-образный рез, импост приваривается к раме. Соединитель не нужен.' },
      { code: 'cross', name: 'Крестовой стык', text: 'Когда два импоста упираются в один импост с разных сторон в одной точке — вместо двух Т-стыков ставится крестовой соединитель.' },
      { code: 'threshold', name: 'Порог — стойка рамы', text: 'Дверь с алюминиевым порогом: стойки рамы режутся 45° сверху и 90° снизу, порог крепится к ним соединителем порога.' },
      { code: 'sash_mullion', name: 'Импост в створке', text: 'Делит заполнение створки (стекло + панель у двери или балконной двери). Крепится соединителями к створке.' },
    ];

    return { glazingCols, sysLabels, TABS, TAB_GROUPS, tab, geometryCols, limitCols, beadCols, jointCols, glassGapCols, stageCols, JOINT_INFO, lookups };
  },
};
