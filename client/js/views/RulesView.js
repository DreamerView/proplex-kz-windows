import { ref, computed, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import EditableTable from '../components/EditableTable.js';
import SettingsForm from '../components/SettingsForm.js';
import KitRulesEditor from '../components/KitRulesEditor.js';
import FastenersEditor from '../components/FastenersEditor.js';
import { lookups, loadLookups, opt, SASH_KINDS } from '../lookups.js';
import { api } from '../api.js';
import { money } from '../format.js';
import { JOINT_DETAIL, JOINT_MAP, beadSvg } from '../jointFigs.js';

const TABS = {
  geometry: { title: 'Геометрия', icon: '📐' },
  joints: { title: 'Стыковки', icon: '🔗' },
  glass: { title: 'Стеклопакеты', icon: '▦' },
  opening: { title: 'Проём', icon: '⬚' },
  limits: { title: 'Размеры створок', icon: '⛶' },
  beads: { title: 'Штапики и прилегания', icon: '▭' },
  glazing: { title: 'Прилегания', icon: '🧩' },
  kit: { title: 'Комплектация', icon: '📦' },
  fasteners: { title: 'Крепёж (саморезы)', icon: '🔩' },
  labor: { title: 'Работы и монтаж', icon: '🛠' },
  stages: { title: 'Этапы производства', icon: '⚒' },
  calc: { title: 'Параметры расчёта', icon: '∑' },
  defaults: { title: 'По умолчанию', icon: '★' },
};

const TAB_GROUPS = [
  { t: 'Размеры', k: ['geometry', 'joints', 'glass', 'opening', 'limits', 'beads'] },
  { t: 'Комплектация и цена', k: ['kit', 'fasteners', 'labor', 'calc'] },
  { t: 'Производство и старт', k: ['stages', 'defaults'] },
];

export default {
  name: 'RulesView',
  components: { EditableTable, SettingsForm, KitRulesEditor, FastenersEditor },
  template: `
    <!-- Разделы — колонкой слева, по группам: всё видно сразу, содержимое начинается сверху -->
    <div class="rules-l">
    <nav class="card rules-nav" aria-label="Разделы правил">
      <div v-for="g in TAB_GROUPS" :key="g.t" class="rules-nav__grp">
        <span class="rules-nav__t">{{ g.t }}</span>
        <router-link v-for="key in g.k" :key="key" :to="'/rules/' + key" class="rules-nav__a" :class="{ 'is-active': key === tab }">
          <span class="rules-nav__i">{{ TABS[key].icon }}</span>{{ TABS[key].title }}</router-link>
      </div>
    </nav>
    <div class="rules-main">
    <p v-if="['geometry', 'glass', 'joints'].includes(tab)" class="muted small rtabs__note">Здесь — все системы рядом, для сравнения. Одна система целиком (профили, армирование, штапики, фурнитура, цвета) —
      в <router-link to="/bases">«Профильных системах»</router-link>.</p>

    <section class="card">
      <template v-if="tab === 'geometry'">
        <div class="explain">
          <h3>Как считаются размеры</h3>
          <div class="formula">
            <div><b>Световой проём</b> = пролёт − <i>рама</i> (у рамы) − ½ <i>импоста</i> (у импоста)</div>
            <div><b>Створка</b> = световой проём + 2 × <i>нахлёст</i></div>
            <div><b>Стеклопакет</b> = световой проём (глухой ячейки или створки) + 2 × <i>заход СП</i></div>
            <div><b>Импост</b> = между внутренними кромками + 2 × <i>прибавка импоста</i></div>
            <div><b>Рама и створка</b> = наружный размер + 2 × <i>припуск на сварку</i>; армирование = длина рамы (створки) − 2 × <i>отступ от торца</i>, у импоста — свой отступ</div>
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
        <!-- Стеклопакеты своего производства: раскрой спейсера, расход и (v110) цена своей сборки в расчёте -->
        <h3 class="card__title" style="margin-top: 8px">Сборка стеклопакетов: рамки, герметики, раскрой спейсера</h3>
        <p class="muted small">Для стеклопакетов своего производства — с галочкой «Своя сборка» в <router-link to="/catalog/glass">«Материалах и ценах → Заполнения»</router-link>
          (или в изделии: «Армирование» → «Своя сборка стеклопакетов»): раскрой спейсера пачками, рамки для сборки, расход бутила, тиокола, сита, уголков и соединителей —
          для цеха и закупки, и те же материалы — в цене изделия (цена м² у такого стеклопакета — только стёкла). Заказные стеклопакеты — как раньше: цена м² готового.
          Спейсер и материалы заводятся в <router-link to="/catalog/articles">«Материалах и ценах → Номенклатура»</router-link> (роли «Стеклопакет: …»).</p>
        <settings-form grp="igu"/>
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
        <!-- Штапики и прилегания: система → шкала толщин → штапики карточками → что ставится с заполнением -->
        <div class="bd-sys">
          <span class="bd-sys__t">Система</span>
          <button v-for="sy in beadSystems" :key="sy.id" type="button" class="sys-chip" :class="{ 'is-on': String(sy.id) === beadSys, 'is-empty': !sy.n }"
                  @click="beadSys = String(sy.id)">{{ sy.name }} <small>{{ sy.n }}</small></button>
        </div>
        <template v-if="curSys">
          <!-- Шкала: какие толщины заполнения закрыты штапиками -->
          <div class="bd-scale">
            <div class="bd-scale__head"><b>Толщина заполнения, мм</b>
              <span v-if="gaps.length" class="bd-warn">Нет штапика для: {{ gaps.join(', ') }} мм</span>
              <span v-else-if="sysBeads.length" class="bd-ok">✓ все толщины системы {{ curSys.glass_min }}–{{ curSys.glass_max }} мм закрыты</span></div>
            <div class="bd-scale__track">
              <span class="bd-scale__sys" :style="span(+curSys.glass_min, +curSys.glass_max)" :title="'Система принимает ' + curSys.glass_min + '–' + curSys.glass_max + ' мм'"></span>
              <span v-for="(b, i) in sysBeads" :key="b.id" class="bd-scale__bar" :class="{ 'is-off': b.active == 0 }" :style="{ ...span(+b.glass_from, +b.glass_to), top: (18 + i * 14) + 'px' }"
                    :title="b.sku + ' — ' + b.name">{{ b.sku }} · {{ b.glass_from }}–{{ b.glass_to }}</span>
              <span v-for="t in fillTicks" :key="'t' + t" class="bd-scale__tick" :class="{ 'is-gap': gaps.includes(t) }" :style="{ left: pos(t) + '%' }"><i></i>{{ t }}</span>
            </div>
            <div :style="{ height: (sysBeads.length * 14 + 10) + 'px' }"></div>
            <small class="muted">Риски — толщины заполнений из «Материалов → Заполнения»; красным — нет штапика. Полоса — диапазон системы.</small>
          </div>
          <!-- Штапики карточками: разрез фальца с заполнением -->
          <div class="bd-cards">
            <div v-for="b in sysBeads" :key="b.id" class="bd-card" :class="{ 'is-off': b.active == 0 }">
              <div class="bd-card__pic" v-html="beadSvg(Math.round((+b.glass_from + +b.glass_to) / 2), +curSys.depth_mm || 70)"></div>
              <b>{{ b.sku }} <small>{{ b.name }}</small></b>
              <span>заполнение <b>{{ b.glass_from }}–{{ b.glass_to }} мм</b> · {{ money(b.price) }}/м</span>
            </div>
            <p v-if="!sysBeads.length" class="muted small">У системы нет штапиков — добавьте строку в таблице ниже.</p>
          </div>
          <!-- Штапик × уплотнитель → толщина заполнения (таблица техкаталога) -->
          <h3 class="cat-h3">Штапик и уплотнитель по толщине <small>как в техкаталоге: с каким уплотнителем какой стеклопакет встаёт</small></h3>
          <div class="bf">
            <label class="check check--sm bf__on" :title="'Включено — расчёт берёт штапик и уплотнитель остекления парой из этой таблицы (уплотнитель выбран в изделии — штапик под него). Выключено — штапик по «СП от–до», уплотнитель системы'">
              <input type="checkbox" :checked="!!+curSys.bead_table" :disabled="!fitRows.length" @change="setBeadTable($event.target.checked)">
              считать по таблице<small v-if="!fitRows.length" class="muted"> — у системы нет строк таблицы</small></label>
            <table v-if="fitRows.length" class="bf__t" :class="{ 'is-off': !+curSys.bead_table }">
              <thead><tr><th>Штапик</th><th v-for="sl in fitSeals" :key="sl.id" class="c" :title="sl.name">с уплотнителем <b>{{ sl.sku }}</b><small>{{ sl.name }}</small></th></tr></thead>
              <tbody><tr v-for="bd in fitBeads" :key="bd.id" :class="{ 'is-off': bd.active == 0 }">
                <td><b>{{ bd.sku }}</b> <small class="muted">{{ bd.name }}</small></td>
                <td v-for="sl in fitSeals" :key="sl.id" class="c">
                  <template v-for="r in [fitCell(bd.id, sl.id)]" :key="'c' + sl.id"><b v-if="r" class="bf__mm" :class="{ 'is-off': r.active == 0 }">{{ fitText(r) }}</b><span v-else class="muted">—</span></template></td>
              </tr></tbody>
            </table>
            <small v-if="fitRows.length" class="muted">Толщина стеклопакета, мм. Одна толщина у нескольких пар — берётся верхняя строка по порядку (поле «Порядок»).</small>
          </div>
          <details class="fold cat-how"><summary>Таблица «штапик × уплотнитель» — все поля</summary>
            <editable-table :key="'bf' + beadSys" table="bead_fit" :cols="fitCols" :filter="fitFilter" @changed="loadFit"
              :defaults="{ system_id: +beadSys, glass_from: 24, glass_to: 24, sort: 100, active: 1 }"/>
          </details>
          <!-- Прилегания фразами -->
          <h3 class="cat-h3">Что ставится с заполнением <small>штапик, уплотнитель, подкладки — по профилю и толщине</small></h3>
          <ul v-if="sysRules.length" class="bd-rules">
            <li v-for="r in sysRules" :key="r.id" :class="{ 'is-off': r.active == 0 }">
              <span class="bd-rules__p">{{ PROFILE_T[r.profile] || r.profile }}</span>
              <span>заполнение <b>{{ +r.glass_from }}–{{ +r.glass_to }} мм</b> → <b>{{ artName(r.article_id) }}</b> {{ basisText(r) }}<small v-if="!r.system_id" class="muted"> · для всех систем</small></span>
            </li>
          </ul>
          <p v-else class="muted small">Своих правил нет — считается по умолчанию: штапик по толщине (карточки выше) и уплотнитель остекления системы.
            Добавьте строку ниже, если нужно другое (подкладки, ленты, свой штапик на импосте).</p>
          <details class="fold cat-how"><summary>Таблица штапиков системы — все поля</summary>
            <editable-table :key="'bd' + beadSys" table="articles" :cols="beadCols" :filter="beadFilter" :defaults="{ role: 'bead', unit: 'м', waste_pct: 10, system_id: +beadSys }" @changed="loadLookups('articles')"/>
          </details>
          <details class="fold cat-how"><summary>Таблица прилеганий — все поля</summary>
            <p>Строка — система (или все), профиль, к которому прилегает заполнение, толщина от–до и материал. «Считать»: <b>по длине</b> прилегания (длина стороны − «размер, мм», × коэф.),
              <b>шт на сторону</b> или <b>шт на заполнение</b>. Штапик отсюда заменяет штапик по толщине, уплотнитель — уплотнитель системы.
              Если у системы есть хоть одна строка, а для толщины и профиля строки нет — расчёт предупредит «не настроено прилегание».</p>
            <editable-table :key="'gz' + beadSys" table="glazing_rules" :cols="glazingCols" :filter="gzFilter" @changed="loadGlazing"
              :defaults="{ system_id: +beadSys, profile: 'any', basis: 'length', qty: 1, size_mm: 0, glass_from: 24, glass_to: 32, sort: 100 }"/>
          </details>
        </template>
      </template>

      <template v-else-if="tab === 'kit'">
        <div class="explain"><h3>Комплектация и крепёж</h3>
          <p class="muted small">Каждое правило читается как фраза: <i>«сколько — чего — на что — при каком условии»</i>. Справа — сколько получится на типовом окне, входной двери и балконном блоке. Артикулы (саморезы, соединители, расходники) заводятся в «Материалах и ценах» с ролью «Комплектующее».</p></div>
        <kit-rules-editor/>
      </template>

      <template v-else-if="tab === 'fasteners'">
        <div class="explain"><h3>Крепёж: сколько и куда идут саморезы</h3>
          <p class="muted small">Все саморезы, шурупы, дюбели и анкеры по местам: армирование, импосты и стыки, доборы, фурнитура, отлив, монтаж.
            Кнопками − / + меняйте количество и шаг, «+ Саморез» — добавить. Правило «все системы» — общее; «только …» — для одной системы.
            Это те же правила, что в «Комплектации», — здесь только крепёж.</p></div>
        <fasteners-editor/>
      </template>

      <template v-else-if="tab === 'joints'">
        <!-- Схема окна: где какие стыки; ниже — каждый стык в разрезе и что на него идёт -->
        <div class="jt">
          <figure class="jt-map">
            <div v-html="JOINT_MAP"></div>
            <figcaption>Окно с импостом, фрамугой и створкой: <b>1</b> угол рамы ×4, <b>2</b> угол створки ×4, <b>3</b> Т-стык ×4 (импост к раме, фрамуга к раме и к импосту)</figcaption>
          </figure>
          <div class="jt-how">
            <h3>Как читать</h3>
            <ul>
              <li><b>Сварные углы</b> (1, 2) — брусья режутся на ус 45° с припуском на сварку; крепёж не нужен.</li>
              <li><b>Т-стык</b> (3) — импост упирается в раму или другой импост: механический (рез 90°, соединитель, прокладка, саморезы) или сварной (V-рез) — выбирается у системы в таблице ниже.</li>
              <li><b>Крест</b> (4) — два импоста встречаются в одной точке: один сквозной, два с боков, крестовой соединитель.</li>
              <li>Пунктир на рисунках — соединитель внутри профиля. Что ставится на каждый стык — берётся из <router-link to="/rules/kit">«Комплектации»</router-link> и <router-link to="/rules/fasteners">«Крепежа»</router-link> (правила «на каждый стык…»).</li>
            </ul>
          </div>
        </div>
        <div class="jt-cards">
          <article v-for="(j, i) in JOINT_INFO" :key="j.code" class="jt-card">
            <div class="jt-card__pic" v-html="JOINT_DETAIL[j.code]"></div>
            <div class="jt-card__body">
              <b><span class="cat-num">{{ j.n }}</span> {{ j.name }}</b>
              <p>{{ j.text }}</p>
              <ul v-if="jointKit(j.code).length" class="jt-kit">
                <li v-for="r in jointKit(j.code)" :key="r.id"><b>{{ +r.qty }} {{ unitOf(r.article_id) }}</b> {{ artName(r.article_id) }}<small v-if="r.system_id" class="muted"> · {{ sysName(r.system_id) }}</small></li>
              </ul>
              <p v-else-if="j.kit" class="jt-kit jt-kit--none">Крепёж не задан — <router-link to="/rules/kit">добавить правило «{{ j.kitText }}»</router-link></p>
            </div>
          </article>
        </div>
        <h3 class="cat-h3">Параметры стыковок по системам</h3>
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
    </div>
    </div>
  `,
  setup() {
    const route = useRoute();
    // «Прилегания» — теперь внутри «Штапиков и прилеганий»
    const tab = computed(() => (route.params.tab === 'glazing' ? 'beads' : TABS[route.params.tab] ? route.params.tab : 'geometry'));
    onMounted(() => loadLookups('systems', 'articles', 'glass'));
    // ----- Стыки: крепёж из правил комплектации -----
    const kitRules = ref([]);
    onMounted(() => api.adminList('kit_rules').then((r) => (kitRules.value = r.data)).catch(() => {}));
    const art = (id) => lookups.articles.find((a) => +a.id === +id);
    const artName = (id) => { const a = art(id); return a ? (a.sku ? a.sku + ' · ' : '') + a.name : '—'; };
    const unitOf = (id) => art(id)?.unit || 'шт';
    const sysName = (id) => lookups.systems.find((x) => +x.id === +id)?.name || '';
    const jointKit = (code) => kitRules.value.filter((r) => r.per === 'joint_' + code && r.active != 0);
    // ----- Штапики и прилегания -----
    const beadSys = ref('');
    const beadSystems = computed(() => lookups.systems.filter((x) => x.active != 0 || lookups.articles.some((a) => a.role === 'bead' && +a.system_id === +x.id))
      .map((x) => ({ id: x.id, name: x.name, n: lookups.articles.filter((a) => a.role === 'bead' && +a.system_id === +x.id).length })));
    watch(beadSystems, (l) => { if (!l.some((x) => String(x.id) === beadSys.value)) beadSys.value = String((l.find((x) => x.n) || l[0])?.id ?? ''); }, { immediate: true });
    const curSys = computed(() => lookups.systems.find((x) => String(x.id) === beadSys.value) || null);
    const sysBeads = computed(() => lookups.articles.filter((a) => a.role === 'bead' && String(a.system_id) === beadSys.value)
      .sort((x, y) => +x.glass_from - +y.glass_from || +x.glass_to - +y.glass_to));
    const beadFilter = computed(() => { const v = beadSys.value; return (a) => a.role === 'bead' && String(a.system_id) === v; });
    /** Толщины заполнений, которые есть в справочнике и подходят системе. */
    const fillTicks = computed(() => {
      const sy = curSys.value;
      if (!sy) return [];
      const lo = +sy.glass_min || 0, hi = +sy.glass_max || 99;
      return [...new Set(lookups.glass.filter((g) => g.active != 0).map((g) => +g.thickness).filter((t) => t >= lo && t <= hi))].sort((a, b) => a - b);
    });
    const gaps = computed(() => fillTicks.value.filter((t) => !sysBeads.value.some((b) => b.active != 0 && t >= +b.glass_from && t <= +b.glass_to)));
    const scale = computed(() => {
      const sy = curSys.value || {};
      const vals = [+sy.glass_min || 20, +sy.glass_max || 40, ...sysBeads.value.flatMap((b) => [+b.glass_from, +b.glass_to])].filter((v) => v > 0);
      return [Math.max(0, Math.min(...vals) - 4), Math.max(...vals) + 4];
    });
    const pos = (t) => ((t - scale.value[0]) / (scale.value[1] - scale.value[0])) * 100;
    const span = (a, b) => ({ left: pos(a) + '%', width: Math.max(1.5, pos(b) - pos(a)) + '%' });
    const glazing = ref([]);
    const loadGlazing = () => api.adminList('glazing_rules').then((r) => (glazing.value = r.data)).catch(() => {});
    onMounted(loadGlazing);
    const sysRules = computed(() => glazing.value.filter((r) => !r.system_id || String(r.system_id) === beadSys.value)
      .sort((x, y) => String(x.profile).localeCompare(String(y.profile)) || +x.glass_from - +y.glass_from));
    const gzFilter = computed(() => { const v = beadSys.value; return (r) => !r.system_id || String(r.system_id) === v; });
    // ----- Штапик × уплотнитель → толщина заполнения -----
    const fit = ref([]);
    const loadFit = () => api.adminList('bead_fit').then((r) => (fit.value = r.data)).catch(() => {});
    onMounted(loadFit);
    const fitRows = computed(() => fit.value.filter((r) => String(r.system_id) === beadSys.value).sort((x, y) => +x.sort - +y.sort || +x.id - +y.id));
    const fitFilter = computed(() => { const v = beadSys.value; return (r) => String(r.system_id) === v; });
    const uniq = (ids) => [...new Set(ids)].map(art).filter(Boolean);
    const fitBeads = computed(() => uniq(fitRows.value.map((r) => +r.bead_id)));
    const fitSeals = computed(() => uniq(fitRows.value.map((r) => +r.seal_id)));
    const fitCell = (b, sl) => fitRows.value.find((r) => +r.bead_id === b && +r.seal_id === sl) || null;
    const fitText = (r) => (+r.glass_from === +r.glass_to ? String(+r.glass_from) : +r.glass_from + '–' + +r.glass_to);
    async function setBeadTable(on) {
      if (!curSys.value) return;
      try { await api.adminUpdate('systems', curSys.value.id, { bead_table: on ? 1 : 0 }); await loadLookups('systems'); } catch (e) { alert(e.message); }
    }
    const fitCols = [
      { f: 'bead_id', label: 'Штапик', type: 'select', w: 220, options: () => lookups.articles.filter((a) => a.role === 'bead' && String(a.system_id) === beadSys.value)
          .map((a) => ({ v: a.id, t: a.sku + ' · ' + a.name + (a.active == 0 ? ' (выкл.)' : '') })) },
      { f: 'seal_id', label: 'Уплотнитель остекления', type: 'select', w: 220, options: () => lookups.articles.filter((a) => a.role === 'seal_glass' && (a.system_id === null || String(a.system_id) === beadSys.value))
          .map((a) => ({ v: a.id, t: a.sku + ' · ' + a.name + (a.active == 0 ? ' (выкл.)' : '') })) },
      { f: 'glass_from', label: 'Толщина от', type: 'num', w: 70 }, { f: 'glass_to', label: 'до', type: 'num', w: 70 },
      { f: 'sort', label: 'Порядок', type: 'int', w: 60, hint: 'При одной толщине у нескольких пар берётся пара с меньшим порядком' },
      { f: 'note', label: 'Заметка', type: 'text', w: 200 },
      { f: 'active', label: 'Вкл', type: 'bool' },
    ];
    const PROFILE_T = { frame: 'Рама', sash: 'Створка', mullion: 'Импост', any: 'Любой профиль' };
    const basisText = (r) => (r.basis === 'piece' ? '— ' + +r.qty + ' шт на сторону' : r.basis === 'fill' ? '— ' + +r.qty + ' шт на заполнение'
      : '— по длине прилегания' + (+r.size_mm ? ' минус ' + +r.size_mm + ' мм' : '') + (+r.qty !== 1 ? ' × ' + +r.qty : ''));

    const geometryCols = [
      { f: 'name', label: 'Система', type: 'label', w: 160 },
      { f: 'frame_h', label: 'Рама', type: 'int', hint: 'Видимая высота рамы, мм' },
      { f: 'sash_h', label: 'Створка', type: 'int', hint: 'Видимая высота створки, мм' },
      { f: 'mullion_h', label: 'Импост', type: 'int', hint: 'Видимая высота импоста, мм' },
      { f: 'sash_overlap', label: 'Нахлёст', type: 'int', hint: 'Нахлёст створки на раму/импост, мм' },
      { f: 'glass_bite', label: 'Заход СП', type: 'num', hint: 'На сколько стеклопакет заходит за световой проём с каждой стороны' },
      { f: 'mullion_add', label: '+ импост', type: 'int', hint: 'Прибавка к длине импоста с каждой стороны' },
      { f: 'weld_allow', label: 'Сварка', type: 'int', hint: 'Припуск на сварку на каждый торец' },
      { f: 'reinf_inset', label: 'Отступ арм.', type: 'int', hint: 'Армирование короче рамы и створки на столько мм с каждого торца' },
      { f: 'reinf_inset_mullion', label: 'Отступ арм. имп.', type: 'int', hint: 'Армирование короче импоста на столько мм с каждого торца' },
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
      { f: 'system_id', label: 'Система', type: 'select', options: systemsOpt, w: 170, more: true },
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
      { f: 'glass_bite', label: 'Заход до дна фальца, мм', type: 'num', w: 120 },
      { f: 'glass_gap', label: 'Зазор, мм', type: 'num', w: 90 },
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
      { code: 'corner_frame', n: 1, name: 'Угол рамы', text: 'Сварка на ус 45°. Брус = наружный размер + 2 × припуск на сварку. Шов зачищается.' },
      { code: 'corner_sash', n: 2, name: 'Угол створки', text: 'Сварка на ус 45°, как у рамы. Уплотнитель притвора идёт по периметру без разрыва.' },
      { code: 't_mech', n: 3, kit: true, kitText: 'на каждый Т-стык импоста (механический)', name: 'Т-стык импоста — механический', text: 'Импост режется под 90° с прибавкой «+ импост», в торец — соединитель, на торец — прокладка; саморезы через раму в соединитель.' },
      { code: 't_weld', n: 3, name: 'Т-стык импоста — сварной', text: 'V-образный рез торца, импост приваривается к раме. Соединитель и саморезы не нужны.' },
      { code: 'cross', n: 4, kit: true, kitText: 'на каждый крестовой стык импостов', name: 'Крестовой стык', text: 'Два импоста упираются в один с разных сторон в одной точке: вместо двух Т-стыков — крестовой соединитель.' },
      { code: 'threshold', n: 5, kit: true, kitText: 'на каждый стык порога со стойкой рамы', name: 'Порог — стойка рамы', text: 'Дверь с алюминиевым порогом: стойки режутся 45° сверху и 90° снизу, порог крепится соединителем порога и саморезами снизу.' },
      { code: 'sash_mullion', n: 6, kit: true, kitText: 'на каждый стык импоста в створке', name: 'Импост в створке', text: 'Делит заполнение створки (стекло и панель у двери). Соединители с обоих концов, саморезы через створку.' },
    ];

    return { glazingCols, sysLabels, TABS, TAB_GROUPS, tab, geometryCols, limitCols, beadCols, jointCols, glassGapCols, stageCols, JOINT_INFO, lookups, loadLookups,
      JOINT_DETAIL, JOINT_MAP, beadSvg, money, artName, unitOf, sysName, jointKit,
      beadSys, beadSystems, curSys, sysBeads, beadFilter, fitRows, fitFilter, fitBeads, fitSeals, fitCell, fitText, setBeadTable, fitCols, loadFit, fillTicks, gaps, pos, span, sysRules, gzFilter, loadGlazing, PROFILE_T, basisText };
  },
};
