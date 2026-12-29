import { assemblySections, sectionTarget, matchesMaterial } from '../assemblySections.js';
import { can } from '../auth.js';
import AluSources from '../components/AluSources.js';
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router';
import { api } from '../api.js';
import { money } from '../format.js';
import ProfileSection from '../components/ProfileSection.js';
import SettingsForm from '../components/SettingsForm.js';
import FacadeWorkshop from '../components/FacadeWorkshop.js';

import JointSettings from '../components/JointSettings.js';
const TABS = { facade: 'Узлы и 3D', params: 'Параметры', joints:'Стыки и прилегания', profiles: 'Профили', reinf: 'Армирование', glass: 'Штапики и заполнения', openings: 'Открывания', hardware: 'Доступные наборы', addons: 'Доборы', colors: 'Цвета' };
/** Все параметры системы — в одном месте, по смыслу (раньше часть была только в «Правилах конструктора» и «Материалах»). */
const PARAM_GROUPS = [
  { t: 'Профили', hint: 'Высоты профилей из технического каталога системы. Створка — полная высота профиля, вместе с наплавом (у ПВХ обычно 77, а не 57)', f: [
    ['frame_h', 'Рама, мм'], ['sash_h', 'Створка, мм', 1, 'Полная высота профиля створки, вместе с наплавом: у ПВХ обычно 77, а не 57'], ['mullion_h', 'Импост, мм'],
    ['sash_overlap', 'Нахлёст створки, мм', 1, 'На сколько створка заходит за кромку рамы и импоста. Если створка считается по наружной кромке (вместе с наплавом): нахлёст = рама − видимая часть рамы, и ниже задаётся «Вычет до фальца»'],
    ['shtulp_gap', 'Зазор на штульпе, мм', 1, 'Между кромками створок на штульпе. Пусто — общая настройка программы'],
    ['shtulp_add', 'Прибавка штульпа, мм', 0.5, 'Штульп = высота створки + 2 × прибавка. Минус — штульп короче створки (у XJ-65K по раскрою RasKon −13,5). Пусто — по высоте створки']] },
  { t: 'Резка и сварка', hint: 'Рама и створка = наружный размер + 2 × припуск; импост = между кромками + 2 × прибавка', f: [
    ['weld_allow', 'Припуск на сварку, мм', 1, 'Сколько профиля уходит в сварной шов с каждого торца рамы и створки'],
    ['mullion_add', 'Прибавка импоста, мм', 0.5, 'Импост длиннее расстояния между кромками рамы на столько мм с каждого торца'],
    ['sash_mullion_add', 'Прибавка импоста в створке, мм', 0.5, 'Импост внутри створки длиннее её светового проёма на столько мм с каждого торца. Пусто — как импост в раме'],
    ['bead_add', 'Прибавка штапика, мм', 0.5, 'Штапик режется по дну фальца: длиннее светового проёма на столько мм с каждого торца. Пусто — по световому проёму'],
    ['bead_butt', 'Штапик встык 90°: вычет, мм', 0.5, 'Алюминий: штапик режется под 90° — горизонтальные во всю длину, вертикальные короче на столько мм с каждого торца (высота штапика). Пусто — рез 45°']] },
  { t: 'Алюминий', hint: 'Профиль без своей цены считается по массе: кг/м × цена за кг', f: [
    ['price_kg', 'Цена профиля за кг', 0.01, 'У артикула этой системы без цены, но с массой погонного метра, цена = масса × цена за кг. Пусто — только цена артикула']] },
  { t: 'Армирование', hint: 'Металл короче профиля: армирование = длина рамы (створки, импоста) − 2 × отступ — отступ с каждого торца', f: [
    ['reinf_inset', 'Отступ от торца: рама и створка, мм', 1, 'Армирование короче рамы и створки на столько мм с каждого конца — чтобы металл не попал под сварку'],
    ['reinf_inset_sash', 'Отступ от торца: створка, мм', 1, 'Армирование створки короче её на столько мм с каждого конца. Пусто — как у рамы'],
    ['reinf_inset_mullion', 'Отступ от торца: импост, мм', 1, 'Армирование короче импоста на столько мм с каждого конца'],
    ['reinf_inset_sq', 'Отступ у порога (торец 90°), мм', 1, 'Стойка дверной рамы на пороге: отступ армирования у нижнего торца 90°. Пусто — как у реза 45°', null, true],
    ['screw_step_frame', 'Шаг саморезов: рама, мм', 1, 'Саморезы армирования рамы: по одному у каждого края, между ними — не реже этого шага (количество округляется вверх). Пусто — шаг общего правила «Крепёж»', 'frame'],
    ['screw_step_sash', 'Шаг саморезов: створка, мм', 1, 'Саморезы армирования створки: у краёв и через шаг, вверх. Пусто — по общему правилу', 'sash'],
    ['screw_step_mullion', 'Шаг саморезов: импост, мм', 1, 'Саморезы армирования импоста: у краёв и через шаг, вверх. Пусто — по общему правилу', 'mullion']] },
  { t: 'Заполнение', hint: 'Стеклопакет = световой проём + 2 × (заход − зазор)', f: [
    ['glass_min', 'Толщина от, мм'], ['glass_max', 'Толщина до, мм'], ['glass_bite', 'Заход СП, мм', 0.5], ['glass_gap', 'Зазор до дна фальца, мм', 0.5]] },
  { t: 'Фурнитура', hint: 'Ось фурнитурного паза: 9 или 13 мм — по ней набор подбирает ответные планки и зацепы. У двери — дорнмасс замка: по нему подбирается замок (привод). Пусто — по набору', f: [
    ['hw_axis', 'Ось фурнитурного паза, мм (9 / 13)', 1, 'Пусто — ось берётся из набора фурнитуры (параметр «Ось паза»)'],
    ['falz_deduct', 'Вычет до фальца створки, мм', 1, 'Размер по фальцу для подбора фурнитуры = размер створки − вычет (два наплава). Нужен, когда створка считается по наружной кромке. Пусто — вычет набора фурнитуры'],
    // 6-й элемент — только у дверных систем
    ['door_backset', 'Дорнмасс замка, мм (25 / 30 / 35)', 5, 'От лицевой планки замка до оси цилиндра — по профилю створки двери. Пусто — по набору дверной фурнитуры (вариант «Дорнмасс»); выбор на створке важнее', null, true]] },
  { t: 'Створки', hint: 'Больше — программа предупредит в расчёте', f: [
    ['max_sash_w', 'Макс. ширина, мм'], ['max_sash_h', 'Макс. высота, мм'], ['max_sash_kg', 'Макс. масса, кг']] },
  { t: 'Порог (дверные системы)', door: true, f: [
    ['threshold_h', 'Высота порога, мм'], ['threshold_add', 'Прибавка к длине порога, мм'],
    ['threshold_overlap', 'Нахлёст створки на порог, мм', 1, 'На сколько дверная створка заходит на порог. Пусто — как общий нахлёст створки']] },
  { t: 'Тепло и уплотнитель', f: [
    ['depth_mm', 'Монтажная глубина, мм'], ['chambers', 'Камер'], ['r_value', 'R₀ профиля, м²·°С/Вт', 0.01], ['seal_pulled_pct', 'Доплата за протянутый уплотнитель, %', 0.1]] },
];
/** Общие правила для всех систем (миграция 117): поле → [материалы, встроенное значение]. Пустое поле системы берёт общее значение своего материала. */
const SHARED = { weld_allow: ['pvc alu', 3], mullion_add: ['pvc alu', 3], glass_gap: ['pvc alu', 0], bead_add: ['pvc alu', null], bead_butt: ['alu', null],
  reinf_inset: ['pvc', 60], reinf_inset_sash: ['pvc', null], reinf_inset_mullion: ['pvc', 20], reinf_inset_sq: ['pvc', null], threshold_add: ['pvc alu', 0], threshold_overlap: ['pvc alu', null] };
const NULLABLE = new Set([...Object.keys(SHARED), 'screw_step_frame', 'screw_step_sash', 'screw_step_mullion', 'hw_axis', 'door_backset',
  'shtulp_gap', 'bead_add', 'falz_deduct', 'threshold_overlap', 'reinf_inset_sash', 'reinf_inset_sq', 'bead_butt', 'price_kg', 'sash_mullion_add', 'shtulp_add']);
const CONN = { shtulp: 'Штульп', shtulp_lock: 'Задвижка штульп.', pilaster: 'Пилястра', pilaster_metal: 'Металл пилястры', strip: 'Соединитель', h: 'H-профиль', plate: 'Планка',
  pipe: 'Соединительная труба', bay: 'Труба с адаптером', corner: 'Угловой квадрат 90°', adapter: 'Адаптер', slide_rail: 'Раздв.: направляющая', slide_interlock: 'Раздв.: зацеп', slide_roller: 'Раздв.: ролик',
  slide_handle: 'Раздв.: ручка', slide_brush: 'Раздв.: щётка', slide_frame_cap: 'Раздв.: крышка рамы', slide_frame_top: 'Раздв.: рама верх', slide_frame_bottom: 'Раздв.: рама низ', slide_sash_cap: 'Раздв.: крышка створки', conn_cap: 'Крышка соединителя' };

/**
 * Профильные и фурнитурные базы: Бренд → Система → всё, что от неё зависит.
 * Галочки системы — что разрешено в конструкторе: открывания, фурнитура, заполнения, цвета.
 */
export default {
  name: 'BasesView',
  components: { JointSettings, AluSources, ProfileSection, SettingsForm, FacadeWorkshop },
  template: `
    <div class="bases wb-bases ab-work" :class="{'wb-dense':dense}">
      <dialog ref="files" class="ab-files" aria-labelledby="base-file-title">
        <form method="dialog" class="ab-file-title"><h2 id="base-file-title">Файл базы</h2><button class="btn btn--ghost btn--sm">Закрыть</button></form>
        <section>
          <b>Загрузка</b>
          <p>Выберите файл .pwbase.json. Сначала откроется список изменений для проверки.</p>
          <button type="button" class="btn btn--sm" @click="$refs.sourceFile.click()">Загрузить базу из файла</button>
        </section>
        <section>
          <b>Выгрузка бренда</b>
          <label>База<select v-model="fileId">
            <option value="">Выберите бренд</option>
            <optgroup v-for="kind in ['profile','hardware']" :key="kind" :label="kind==='profile'?'Профили':'Фурнитура'">
              <option v-for="b in tree[kind]" :key="b.id" :value="b.id">{{ b.name }}</option>
            </optgroup>
          </select></label>
          <p v-if="fileBrand">{{ fileBrand.kind==='hardware'?'Все каталоги и наборы фурнитуры':'Все профильные системы и их состав' }} · {{ fileBrand.name }}</p>
          <label class="check"><input type="checkbox" v-model="exportPrices">Включить цены</label>
          <p v-if="unsaved() || Object.keys(live).length" class="ab-attention">В файл попадут только сохранённые данные.</p>
          <a v-if="fileBrand" class="btn btn--sm" :href="'/api/bases/' + fileBrand.id + '/export?prices=' + (exportPrices ? 1 : 0)">Выгрузить {{ fileBrand.name }} {{ exportPrices ? 'с ценами' : 'без цен' }}</a>
        </section>
      </dialog>
      <input ref="sourceFile" type="file" accept=".json" hidden @change="pickBaseFile">
      <aside class="card bases__tree" :class="{'ab-folded': !treeOpen && (sel.sys || brand || hwBrand)}">
        <button type="button" class="ab-tree-toggle" v-if="sel.sys || brand || hwBrand" :aria-expanded="treeOpen" @click="treeOpen=!treeOpen">{{treeOpen?'Свернуть список':'Сменить систему'}}</button>
        <button type="button" class="ab-tree-toggle" v-if="!treeOpen && (sel.sys || brand || hwBrand)" @click="openFiles">Файл</button>
        <div class="wb-search">
          <div class="ab-head"><button type="button" class="ab-file" @click="openFiles" aria-haspopup="dialog">Файл</button>
            <button type="button" v-if="sel.sys || brand || hwBrand" @click="showList">К списку</button>
            <button type="button" @click="switchDensity" :aria-pressed="dense" title="Плотность строк">{{dense?'Компактно':'Обычно'}}</button></div>
          <input type="search" v-model="needle" placeholder="Бренд, система, код…" aria-label="Поиск системы или фурнитуры" @keydown.enter.prevent="openMatch" @keydown.esc="needle=''">
          <div class="ab-material" aria-label="Фильтр профилей" role="group">
            <button type="button" v-for="[id,name] in [['','Все'],['pvc','ПВХ'],['alu','Алюминий']]" :key="id" :aria-pressed="material===id" @click="material=id">{{name}}</button>
          </div>
          <div v-if="found.profile.length"><button type="button" @click="unfold(true)">Развернуть</button><button type="button" @click="unfold(false)">Свернуть</button></div>
        </div>
        <div class="bases__hd"><b>Бренды профиля</b><button class="btn btn--ghost btn--xs" title="Новый профильный бренд" @click="addBrand('profile')">＋ бренд</button></div>
        <div v-for="b in found.profile" :key="'p' + b.id" class="bt-brand">
          <div class="wb-branch"><button type="button" :aria-label="'Ветка '+b.name" :aria-expanded="!!open[b.id] || !!needle" @click="needle='';open[b.id]=!open[b.id]">{{ open[b.id] || needle ? '▾' : '▸' }}</button>
          <button class="bt-brand__name" :class="{ 'is-active': sel.brand === b.id }" @click="pickBrand(b)">
            {{ b.name }} <small class="muted">{{ b.systems.length }}</small></button></div>
          <template v-if="open[b.id] || needle">
            <button v-for="s in b.systems" :key="s.id" class="bt-sys" :class="{ 'is-active': sel.sys === s.id, 'is-off': !+s.active }" @click="pickSys(s.id)">
              {{ s.kind === 'door' ? '▯' : s.kind === 'facade' ? '▦' : '▢' }} {{ shortName(s.name, b.name) }}<span v-if="s.data_status === 'est'" class="bt-est" title="Данные не подтверждены">?</span></button>
          </template>
        </div>
        <div v-if="found.no_brand?.systems.length" class="bt-brand"><span class="muted small">Без бренда</span>
          <button v-for="s in found.no_brand.systems" :key="s.id" class="bt-sys" :class="{ 'is-active': sel.sys === s.id }" @click="pickSys(s.id)">{{ s.name }}</button></div>

        <details class="ab-bindings" :open="sel.hw!==null || !!needle">
          <summary>Подключение фурнитуры</summary>
          <div class="bases__hd bases__hd--hw"><b>Бренды</b><button class="btn btn--ghost btn--xs" title="Новый фурнитурный бренд" @click="addBrand('hardware')">＋ бренд</button></div>
        <div v-for="b in found.hardware" :key="'h' + b.id" class="bt-brand">
          <button class="bt-brand__name" :class="{ 'is-active': sel.hw === b.id }" @click="pickHw(b.id)">{{ b.name }} <small class="muted">{{ b.sets.length }} наб.</small></button>
        </div>
        <div v-if="found.no_brand?.sets.length" class="bt-brand"><button class="bt-brand__name" :class="{ 'is-active': sel.hw === 0 }" @click="pickHw(0)">Без бренда <small class="muted">{{ found.no_brand.sets.length }}</small></button></div>
        </details>
        <p v-if="needle && !found.profile.length && !found.hardware.length && !found.no_brand.systems.length && !found.no_brand.sets.length" role="status">Ничего не найдено</p>
      </aside>

      <!-- Общие правила всех систем: одно значение на программу (ПВХ / алюминий); пустое поле системы берёт его -->
      <div v-if="sharedOpen" class="modal-back" @click.self="closeShared" @keydown.esc="closeShared">
        <div class="modal shared-dlg" role="dialog" aria-modal="true" aria-label="Общие правила всех систем">
          <div class="modal__head"><b>Общие правила всех систем — {{ sharedOpen === 'alu' ? 'алюминий' : 'ПВХ' }}</b>
            <button type="button" class="btn btn--sm btn--ghost" @click="closeShared">✕</button></div>
          <div class="shared-dlg__body">
            <div class="seg"><button type="button" :class="{ 'is-active': sharedOpen === 'pvc' }" @click="sharedOpen = 'pvc'">ПВХ</button><button type="button" :class="{ 'is-active': sharedOpen === 'alu' }" @click="sharedOpen = 'alu'">Алюминий</button></div>
            <p class="muted small">Одно значение для всех систем этого материала. Где у системы поле пустое — расчёт берёт значение отсюда; своё значение системы важнее.
              Пустое здесь — как раньше: встроенное значение программы (видно серым в поле системы).</p>
            <settings-form :key="sharedOpen" grp="sysdef" :skip="sharedSkip"/>
          </div>
          <div class="modal__foot"><button type="button" class="btn btn--primary" @click="closeShared">Готово</button></div>
        </div>
      </div>

      <!-- Мастер системы: шаги настройки по порядку, у каждого — что есть, чего нет и куда перейти -->
      <div v-if="wiz !== null && base" class="modal-back" @click.self="wiz = null" @keydown.esc="wiz = null">
        <div class="modal wiz" role="dialog" aria-modal="true" aria-label="Мастер системы">
          <div class="modal__head"><b>Мастер системы — {{ base.system.name }}</b>
            <button type="button" class="btn btn--sm btn--ghost" @click="wiz = null">✕</button></div>
          <div class="wiz__body">
            <ol class="wiz__steps">
              <li v-for="(st, i) in wizSteps" :key="st.k" :class="['is-' + st.state, { 'is-cur': i === wiz }]" @click="wiz = i">
                <span class="wiz__dot">{{ st.state === 'ok' ? '✓' : st.state === 'warn' ? '!' : st.state === 'skip' ? '–' : '✕' }}</span>{{ st.t }}</li>
            </ol>
            <div v-if="wizSteps[wiz]" class="wiz__page">
              <h3>{{ wiz + 1 }}. {{ wizSteps[wiz].t }}</h3>
              <p class="muted">{{ wizSteps[wiz].what }}</p>
              <ul class="wiz__facts">
                <li v-for="(f, j) in wizSteps[wiz].facts" :key="j" :class="'is-' + f[0]"><span class="wiz__dot">{{ f[0] === 'ok' ? '✓' : f[0] === 'warn' ? '!' : '✕' }}</span>{{ f[1] }}</li>
              </ul>
              <div class="btn-row">
                <button v-if="wizSteps[wiz].tab" type="button" class="btn btn--sm" @click="tab = wizSteps[wiz].tab; wiz = null">Перейти: «{{ TABS[wizSteps[wiz].tab] }}»</button>
                <router-link v-if="wizSteps[wiz].to" class="btn btn--sm btn--ghost" :to="wizSteps[wiz].to[0]" @click="wiz = null">{{ wizSteps[wiz].to[1] }} →</router-link>
              </div>
            </div>
          </div>
          <div class="modal__foot">
            <span class="muted small wiz__sum">Готово {{ wizSteps.filter((x) => x.state === 'ok' || x.state === 'skip').length }} из {{ wizSteps.length }}</span>
            <button type="button" class="btn btn--ghost" :disabled="wiz === 0" @click="wiz--">← Назад</button>
            <button v-if="wiz < wizSteps.length - 1" type="button" class="btn btn--primary" @click="wiz++">Дальше →</button>
            <button v-else type="button" class="btn btn--primary" @click="wiz = null">Готово</button>
          </div>
        </div>
      </div>
      <div v-if="imp" class="modal-back" @click.self="!imp.busy && (imp = null)">
        <div class="pw-modal bases__imp">
          <div class="pim__head"><h3 class="card__title">Загрузка базы «{{ imp.res?.brand || imp.name }}»</h3><button class="doc-chip__x" :disabled="imp.busy" @click="imp = null">✕</button></div>
          <p v-if="imp.error" class="alert alert--error">{{ imp.error }}</p>
          <template v-if="imp.res && !imp.done">
            <p class="small">{{ imp.res.kind === 'hardware' ? 'Фурнитурная' : 'Профильная' }} база{{ imp.res.brand_new ? ' — новый бренд' : ' — бренд уже есть, данные обновятся' }}.
              Сопоставление — по названиям систем и наборов, по артикулам.</p>
            <table class="table table--dense">
              <tbody>
                <tr v-for="s in imp.res.systems" :key="'s' + s.name"><td><span class="pill" :class="s.new ? 'pill--green' : 'pill--blue'">{{ s.new ? 'новая' : 'обновится' }}</span></td>
                  <td><b>{{ s.name }}</b></td><td class="small muted">артикулов: новых {{ s.articles_new }}, обновится {{ s.articles_upd }}</td></tr>
                <tr v-for="c in imp.res.catalogs" :key="'c' + c.name"><td><span class="pill" :class="c.new ? 'pill--green' : 'pill--blue'">{{ c.new ? 'новый' : 'обновится' }}</span></td>
                  <td>Каталог <b>{{ c.name }}</b></td><td class="small muted">товаров: новых {{ c.articles_new }}, обновится {{ c.articles_upd }}</td></tr>
                <tr v-for="h in imp.res.sets" :key="'h' + h.name"><td><span class="pill" :class="h.new ? 'pill--green' : 'pill--blue'">{{ h.new ? 'новый' : 'обновится' }}</span></td>
                  <td>Набор <b>{{ h.name }}</b></td><td class="small muted">деталей в составе {{ h.items }} (состав заменится)</td></tr>
                <tr v-if="imp.res.general"><td></td><td>Общие доборы бренда</td><td class="small muted">новых {{ imp.res.general.new }}, обновится {{ imp.res.general.upd }}</td></tr>
              </tbody>
            </table>
            <ul v-if="imp.res.notes.length" class="warnings"><li v-for="n in imp.res.notes.slice(0, 20)" :key="n">⚠ {{ n }}</li></ul>
            <label v-if="imp.res.with_prices" class="check"><input type="checkbox" v-model="imp.prices"> взять цены из файла (иначе — цены остаются ваши, у новых позиций — 0)</label>
            <p v-else class="muted small">Файл без цен: цены остаются ваши, у новых позиций — 0.</p>
            <p class="muted small">Перед загрузкой автоматически создаётся резервная копия базы («Обновления и копии»).</p>
            <div class="btn-row"><button class="btn" :disabled="imp.busy" @click="applyImport">{{ imp.busy ? 'Загружаем…' : 'Загрузить' }}</button><button class="btn btn--ghost" :disabled="imp.busy" @click="imp = null">Отмена</button></div>
          </template>
          <template v-else-if="imp.done">
            <p>✓ База загружена. Резервная копия до загрузки: <b>{{ imp.done.backup }}</b>.</p>
            <ul v-if="imp.done.notes.length" class="warnings"><li v-for="n in imp.done.notes.slice(0, 20)" :key="n">⚠ {{ n }}</li></ul>
            <div class="btn-row"><button class="btn" @click="imp = null">Готово</button></div>
          </template>
          <p v-else-if="!imp.error" class="muted" role="status">Читаем файл…</p>
        </div>
      </div>

      <section class="bases__main">
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <p v-if="msg" class="alert alert--ok">{{ msg }}</p>

        <!-- Бренд -->
        <div v-if="brand && !sel.sys" class="card">
          <div class="card__head"><h2 class="card__title">{{ brand.kind === 'hardware' ? 'Фурнитурный бренд' : 'Профильный бренд' }}: {{ brand.name }}</h2></div>
          <div class="mini-form bases__brand">
            <label>Название<input :value="brand.name" @change="saveBrand({ name: $event.target.value })"></label>
            <label>Страна<input :value="brand.country" @change="saveBrand({ country: $event.target.value })"></label>
            <label>Сайт<input :value="brand.site" @change="saveBrand({ site: $event.target.value })"></label>
            <label>Примечание<input :value="brand.note" @change="saveBrand({ note: $event.target.value })"></label>
          </div>
            <button type="button" class="btn btn--sm btn--ghost" @click="openFiles">Файл базы «{{ brand.name }}»</button>
          <template v-if="brand.kind === 'profile'">
            <h3 class="cx-h">Системы бренда</h3>
            <table class="table table--dense"><thead><tr><th>Система</th><th>Вид</th><th class="r">Глубина</th><th class="r">Профилей</th><th class="r">Штапиков</th><th class="r">Армирование</th><th class="r">Фурнитура</th><th></th></tr></thead>
              <tbody><tr v-for="s in brand.systems" :key="s.id" class="is-link" @click="pickSys(s.id)" :class="{ muted: !+s.active }">
                <td><b>{{ s.name }}</b><small v-if="!+s.active" class="muted"> · выключена</small></td><td>{{ s.kind === 'door' ? 'дверная' : s.kind === 'facade' ? 'фасад' : 'оконная' }}</td><td class="r">{{ s.depth_mm }}</td>
                <td class="r">{{ s.profiles }}</td><td class="r">{{ s.beads }}</td><td class="r">{{ s.reinf }}</td><td class="r">{{ s.hardware }} наб.</td><td>›</td></tr></tbody></table>
          </template>
        </div>

        <!-- Фурнитурный бренд: наборы и к каким системам подключены -->
        <div v-if="sel.hw !== null && hwBrand" class="card">
            <div class="card__head"><h2 class="card__title">{{ hwBrand.name }} · подключение к системам</h2>
              <button v-if="hwBrand.id" class="btn btn--sm btn--ghost" @click="openFiles">Файл базы</button>
              <router-link v-if="can('catalog')" to="/catalog/hardware" class="btn btn--ghost btn--xs">Каталог и цены</router-link></div>
            <p class="ab-note">Галочки сразу меняют доступность набора в отмеченных системах. Состав деталей открывается отдельно.</p>
          <div v-for="h in hwBrand.sets" :key="h.id" class="hw-set">
            <div class="hw-set__head"><b>{{ h.name }}</b> <span class="muted small">{{ h.kind === 'door' ? 'дверной' : 'оконный' }} · деталей в составе {{ h.items }}</span>
              <router-link v-if="can('catalog')" :to="'/hw-kits/' + h.id" class="btn btn--ghost btn--xs">Настроить состав</router-link>
              <span class="pill" :class="+h.systems ? 'pill--green' : 'pill--gray'">систем: {{ hwSys[h.id]?.length ?? h.systems }}</span></div>
            <div class="hw-set__systems">
              <template v-for="b in tree.profile.filter((x) => x.systems.some((s) => (s.kind === 'door') === (h.kind === 'door')))" :key="h.id + 'b' + b.id">
                <span class="muted small hw-set__brand">{{ b.name }}:</span>
                <label v-for="s in b.systems.filter((x) => (x.kind === 'door') === (h.kind === 'door'))" :key="s.id" class="check check--sm">
                  <input type="checkbox" :disabled="!hwSys[h.id] || hwBusy[h.id]" :checked="(hwSys[h.id] || []).includes(s.id)" @change="toggleHwSys(h, s.id, $event.target.checked)"> {{ shortName(s.name, b.name) }}</label>
              </template>
            </div>
          </div>
          <template v-if="hwBrand.catalogs?.length">
            <h3 class="cx-h">Каталоги номенклатуры</h3>
            <p v-for="c in hwBrand.catalogs" :key="c.id" class="small">{{ c.name }} <span class="muted">— {{ c.articles }} товаров</span></p>
          </template>
        </div>

        <!-- Система -->
        <template v-if="sel.sys && base && +sel.sys === +base.system.id">
          <div class="card bases__syshead">
            <div>
              <span class="muted small">{{ base.system.brand || 'без бренда' }} ›</span>
              <h2 class="card__title">{{ base.system.name }} <small class="muted">{{ base.system.kind === 'door' ? 'дверная' : base.system.kind === 'facade' ? 'фасад (стойки и ригели)' : 'оконная' }}{{ base.system.material === 'alu' ? ' · алюминий' + (base.system.thermal === 'warm' ? ', тёплая серия' : base.system.thermal === 'cold' ? ', холодная серия' : '') : ' · ПВХ' }} · {{ base.system.depth_mm }} мм</small>
                <span v-if="base.system.data_status === 'est'" class="pill pill--amber" title="Данные системы не подтверждены поставщиком — расчёт ориентировочный. Отметка — на вкладке «Параметры»">данные не подтверждены</span></h2>
            </div>
              <div class="btn-row btn-row--tight">
              <button class="btn btn--xs" title="Пройти настройку системы по шагам: что заполнено, чего не хватает и где это поправить" @click="wiz = 0">Мастер системы<small v-if="wizBad" class="ab-warn"> · {{ wizBad }}</small></button>
              <button class="btn btn--ghost btn--xs" title="Новая система — копия этой: профили, армирование, штапики, правила, доступы" @click="copySys">Копия системы</button>
              </div>
            </div>
            <nav class="ab-nav" aria-label="Разделы профильной системы">
              <div class="ab-major">
                <button v-for="g in sections" :key="g.id" type="button" :aria-pressed="group.id===g.id"
                  :title="g.keys.map(k=>systemTabs[k]).join(' · ')" @click="selectGroup(g)">{{ g.title }}
                  <span v-if="g.pending.length" class="ab-mark" :title="'Не сохранено — '+g.pending.map(k=>systemTabs[k]).join(', ')">{{g.pending.length}}</span>
                </button>
              </div>
              <div class="ab-minor">
                <button v-for="k in group.keys" :key="k" type="button" :aria-pressed="tab===k" @click="tab=k">
                  {{systemTabs[k]}} <small v-if="badge(k)">{{badge(k)}}</small><span v-if="dirty[k]" class="ab-mark">Не сохранено</span>
                </button>
              </div>
            </nav>
            <div v-if="outstanding.length" class="ab-pending" role="status">
              Не сохранено
              <button type="button" v-for="k in outstanding" :key="k" @click="tab=k">{{systemTabs[k]}}</button>
            </div>

          <section class="card">
            <template v-if="tab === 'facade' && facade">
              <facade-workshop :key="base.system.id" :code="base.system.code" :name="base.system.name" :cuts="facadeParts" reference/>
              <div class="fac-step-strip">
                <button class="btn btn--sm" @click="tab='profiles'">Профили</button>
                <button class="btn btn--sm" @click="tab='glass'">Заполнения</button>
                <button class="btn btn--sm" @click="tab='addons'">Соединители</button>
                <button class="btn btn--sm" @click="tab='params'">Параметры и источники</button>
              </div>
            </template>
            <!-- Параметры -->
            <joint-settings v-if="tab==='joints'" :key="base.system.id" :base="base" :sys="effSys" :labels="CONN" :live="live" :hint="sharedPh" @edit="editParam" @flush="flushParams" @save="saveSys"/>
            <template v-if="tab === 'params'">
              <details class="ab-info" :key="base.system.id" :open="!!+base.system.needs_source">
                <summary>Карточка системы и источник данных <span v-if="!+base.system.active" class="ab-attention"> · система выключена</span></summary>
              <div class="bases__namerow">
                <label class="bases__name">Бренд
              <select :value="base.system.brand_id || ''" title="Бренд системы" @change="saveSys({ brand_id: $event.target.value ? +$event.target.value : null })">
                <option value="">— без бренда —</option><option v-for="b in tree.profile" :key="b.id" :value="b.id">{{ b.name }}</option></select></label>
              <label class="check check--sm"><input type="checkbox" :checked="!!+base.system.active" @change="saveSys({ active: $event.target.checked })"> включена</label>
                <label class="bases__name">Название системы<input :value="base.system.name" @change="saveSys({ name: $event.target.value.trim() || base.system.name })"></label>
                <label class="bases__name">Вид системы<select :value="base.system.kind" @change="saveSys({ kind: $event.target.value })"><option value="window">оконная</option><option value="door">дверная</option><option value="facade">фасад (стойки и ригели)</option></select></label>
                <label class="bases__name" title="Алюминий: углы на закладных уголках (без сварки), без армирования, профиль можно считать по массе">Материал<select :value="base.system.material || 'pvc'" @change="saveSys({ material: $event.target.value })"><option value="pvc">ПВХ</option><option value="alu">алюминий</option></select></label>
                <label v-if="base.system.material === 'alu'" class="bases__name" title="Холодная серия — без термомоста; тёплая — с термомостом. Подписывается в названии системы, описании изделия, КП и чертеже">Серия<select :value="base.system.thermal || ''" @change="saveSys({ thermal: $event.target.value || null })"><option value="">не указано</option><option value="cold">холодная</option><option value="warm">тёплая (с термомостом)</option></select></label>
                <label class="check check--sm bases__chk" title="Профиль с протянутым уплотнителем по умолчанию (в изделии можно снять): отдельный уплотнитель не считается">
                  <input type="checkbox" :checked="!!+base.system.seal_pulled" @change="saveSys({ seal_pulled: $event.target.checked ? 1 : 0 })"> протянутый уплотнитель</label>
                <label class="check check--sm bases__chk" title="Уплотнители считаются только правилами комплекта (по раме, створкам, стеклопакетам — вкладка правил комплекта); общие уплотнители притвора и остекления не добавляются">
                  <input type="checkbox" :checked="!!+base.system.seal_rules" @change="saveSys({ seal_rules: $event.target.checked ? 1 : 0 })"> уплотнители по правилам</label>
                <label v-if="!facade" class="check check--sm bases__chk" title="Штапик и уплотнитель остекления — парой по таблице «штапик × уплотнитель → толщина» (Правила конструктора → Штапики)">
                  <input type="checkbox" :checked="!!+base.system.bead_table" @change="saveSys({ bead_table: $event.target.checked ? 1 : 0 })"> штапик по таблице</label>
              </div>
              <p v-if="base.system.needs_source" class="alert">Высоты 63 / 77 / 82 мм взяты из стартовой базы. Сверьте их с каталогом серии 70 мм и укажите источник ниже.</p>
              <alu-sources v-if="base.system.material==='alu'" :key="base.system.id" :base="base" :groups="PARAM_GROUPS" :save="saveSys"/>
              <div class="bases__dstat" :class="{ 'is-est': base.system.data_status === 'est' }">
                <label class="bases__name" title="Ориентир — значения поставлены типовыми, а не из каталога или расчёта поставщика: в расчёте изделия будет предупреждение">Данные системы
                  <select :value="base.system.data_status || 'ok'" @change="saveSys({ data_status: $event.target.value })"><option value="ok">подтверждены</option><option value="est">ориентир — не подтверждены</option></select></label>
                <label class="bases__name">Источник данных<input :value="base.system.data_source || ''" placeholder="каталог, редакция, дата" @change="saveSys({ data_source: $event.target.value.trim() || null })"></label>
                <label v-if="base.system.data_status === 'est'" class="bases__name">Что не подтверждено<input :value="base.system.data_note || ''" placeholder="нахлёсты, вычеты, цены…" @change="saveSys({ data_note: $event.target.value.trim() || null })"></label>
              </div>
              </details>
              <div class="bases__ptools">
                <select v-if="!term" v-model="section" aria-label="Группа параметров">
                  <option value="">Все параметры</option>
                  <option v-for="name in paramSections" :key="name" :value="name">{{name}}</option>
                </select>
                <input type="search" v-model="term" placeholder="Найти параметр или размер" aria-label="Поиск параметра системы">
                <span v-if="!groups.length" role="status">Совпадений нет</span>
                <button v-if="term" type="button" class="link-btn" @click="term = ''">Очистить поиск</button>
                <button type="button" class="btn btn--xs" title="Общие значения для всех систем — одним местом" @click="sharedOpen = base.system.material === 'alu' ? 'alu' : 'pvc'">Общие правила</button>
                <router-link to="/history">История правок</router-link>
              </div>
              <p class="ab-note">Параметры сохраняются автоматически для этой системы. Серым показаны общие значения.</p>
              <div class="bases__pwrap">
              <div class="bases__pform">
              <div v-for="g in shownGroups" :key="g.t" class="bases__pgrp">
                <h4 class="cx-h" :title="g.hint">{{ g.t }}</h4>
                <p v-if="g.hint" class="bases__phint">{{ g.hint }}</p>
                    <p v-if="limitField && g.t==='Створки'" class="review-note">Пределы системы. Правки сохраняются автоматически. Сверьте значения с паспортом профиля.</p>
                <div class="bases__params">
                  <div class="wb-pair" v-if="dense"><span>Параметр</span><span>Значение</span></div>
                  <label v-for="[f, l, st, tip, bar] in g.f.filter((x) => !x[5] || base.system.kind === 'door')" :key="f" :class="{ 'is-hl': hl === f, 'limit-focus': limitField===f || (limitField==='all' && f.startsWith('max_sash_')) }" :title="tip || null">{{ l }}<input type="number" :step="st || 1" :value="f in live ? live[f] : base.system[f]"
                    :placeholder="bar ? (ruleStep[bar] ? ruleStep[bar] + ' (общ.)' : 'общее') : sharedPh(f)"
                    @focus="hl = f" @blur="hl = ''; flushParams()" @input="editParam(f, $event.target.value)" @keydown.enter="flushParams()"></label>
                  <label v-if="g.t === 'Алюминий'" title="В какой валюте задана цена за кг. Доллар и рубль пересчитываются в тенге по курсу из «Правил конструктора → Параметры расчёта»">Валюта цены за кг
                    <select :value="base.system.price_kg_cur || 'KZT'" @change="saveSys({ price_kg_cur: $event.target.value })"><option value="KZT">₸ тенге</option><option value="USD">$ доллар</option><option value="RUB">₽ рубль</option></select></label>
                  <template v-if="g.t === 'Резка и сварка' && !facade">
                    <label>Стыковка импоста<select :value="base.system.mullion_joint" @change="saveSys({ mullion_joint: $event.target.value })"><option value="mech">механическая</option><option value="weld">сварная</option></select></label>
                  </template>
                </div>
              </div>
              </div>
              <!-- Разрез профиля: размеры на рисунке меняются вместе с полями -->
              <aside class="bases__psec">
                <profile-section :sys="effSys" :hl="hl" :rule-step="ruleStep" :parts="sectionParts"/>
                <p class="muted small">Щёлкните в поле — размер подсветится на рисунке. Значения — из технического каталога системы.</p>
              </aside>
              </div>
              <p v-if="can('rules')" class="muted small">Сравнить и поправить сразу все системы — таблицей в <router-link to="/rules/geometry">«Правила конструктора → Геометрия»</router-link>.</p>
            </template>

            <!-- Профили -->
            <template v-if="tab === 'profiles'">
              <!-- Одна плотная таблица: роль профиля — в первой колонке; роли без профилей — одной строкой под таблицей -->
              <div class="table-wrap"><table class="table table--dense bases__ptab">
                <thead><tr><th>Профиль</th><th>Артикул</th><th>Наименование</th><th class="c">Цена</th><th class="c">Хлыст</th></tr></thead>
                <tbody><template v-for="g in base.profiles" :key="g.role"><tr v-for="(a, i) in g.items" :key="a.id" :class="{ muted: !+a.active, 'is-first': i === 0 }">
                  <td class="bases__prole">{{ i ? '' : facade ? ({frame:'Стойка',mullion:'Ригель',fac_press:'Прижим',fac_cap:'Крышка'}[g.role]||g.label) : g.label }}</td>
                  <td class="bases__psku"><b>{{ a.sku }}</b></td><td>{{ a.name }} <span v-if="a.data_status === 'est'" class="pill pill--amber" :title="'Артикул-ориентир: нет в каталоге поставщика'">ориентир</span><small v-if="a.data_source" class="muted"> · {{ a.data_source }}</small></td><td class="c nowrap">{{ money(a.price) }}/{{ a.unit }}</td><td class="c nowrap muted small">{{ a.whip_len ? a.whip_len / 1000 + ' м' : '' }}</td></tr></template></tbody></table></div>
              <p v-if="base.profiles.some((g) => !g.items.length)" class="muted small bases__pnone">Нет профилей: {{ base.profiles.filter((g) => !g.items.length).map((g) => g.label).join(' · ') }}</p>
              <p class="bases__pnone"><router-link :to="'/catalog/articles?sys=' + base.system.id" class="btn btn--ghost btn--xs">Править цены и артикулы → «Материалы и цены»</router-link></p>
            </template>

            <!-- Армирование -->
            <template v-if="tab === 'reinf'">
              <table class="table table--dense"><thead><tr><th>Куда</th><th>Артикул</th><th>Наименование</th><th class="r">Стенка</th><th class="r">Цена</th></tr></thead>
                <tbody><tr v-for="a in base.reinf" :key="a.id" :class="{ muted: !+a.active }"><td class="small">{{ { reinf_frame: 'рама', reinf_sash: 'створка', reinf_mullion: 'импост' }[a.role] }}</td>
                  <td><b>{{ a.sku }}</b></td><td>{{ a.name }}</td><td class="r">{{ a.thickness_mm ? a.thickness_mm + ' мм' : '' }}</td><td class="r nowrap">{{ money(a.price) }}/{{ a.unit }}</td></tr></tbody></table>
              <router-link to="/catalog/reinf" class="btn btn--ghost btn--xs">Таблица армирования → «Материалы и цены»</router-link>
            </template>

            <!-- Штапики и заполнения -->
            <template v-if="tab === 'glass'">
              <h4 v-if="!facade || base.beads.length" class="cx-h">{{facade?'Элементы остекления':'Штапики'}}</h4>
              <table class="table table--dense"><tbody><tr v-for="a in base.beads" :key="a.id" :class="{ muted: !+a.active }"><td class="w-sku"><b>{{ a.sku }}</b></td><td>{{ a.name }}</td>
                <td class="r">{{ a.glass_from !== null ? 'под ' + a.glass_from + '–' + a.glass_to + ' мм' : '' }}</td><td class="r nowrap">{{ money(a.price) }}/{{ a.unit }}</td></tr></tbody></table>
              <h4 class="cx-h">Заполнения <small class="muted">{{facade?'Допустимые по настройкам системы; опоры и прижим сверить по каталогу':'подходит по толщине штапиков — можно; снимите галочку, чтобы запретить в этой системе'}}</small></h4>
              <div class="bases__checks">
                <label v-for="g in base.glass" :key="g.id" class="check check--sm" :class="{ 'is-dim': !g.fits || !+g.active }" :title="g.fits ? '' : (facade?'Не подходит по текущим настройкам системы: ':'Не держат штапики системы: ') + g.thickness + ' мм'">
                  <input type="checkbox" :checked="g.on && g.fits" :disabled="!g.fits" @change="g.on = $event.target.checked; dirty.glass = true"> {{ g.name }} <small class="muted">{{ g.thickness }} мм</small></label>
              </div>
              <button v-if="dirty.glass" class="btn btn--sm" @click="saveAccess({ glass_off: base.glass.filter((g) => !g.on).map((g) => g.id) })">Сохранить заполнения</button>
            </template>

            <!-- Открывания -->
            <template v-if="tab === 'openings'">
              <p class="muted small">Что можно выбрать в конструкторе для этой системы. Пределы размеров створок — в «Правилах конструктора» (ограничения створок).</p>
              <div class="bases__checks bases__checks--big">
                <label v-for="o in base.openings" :key="o.code" class="check"><input type="checkbox" :checked="o.on" @change="o.on = $event.target.checked; dirty.openings = true"> {{ o.label }}</label>
              </div>
              <button v-if="dirty.openings" class="btn btn--sm" @click="saveAccess({ openings: base.openings.filter((o) => o.on).map((o) => o.code) })">Сохранить открывания</button>
            </template>

            <!-- Фурнитура -->
            <template v-if="tab === 'hardware'">
              <p class="ab-note">Выберите наборы для этой системы и отметьте один по умолчанию. Изменения применятся после сохранения.</p>
              <table class="table table--dense ab-sets"><thead><tr><th>Доступен</th><th>По умолчанию</th><th>Набор</th><th>Бренд</th><th v-if="can('catalog')">Детали</th></tr></thead>
                <tbody><tr v-for="h in hwForSys" :key="h.id" :class="{ muted: !+h.active }">
                  <td><input type="checkbox" :aria-label="'Доступен — '+h.name" :checked="h.on" @change="h.on = $event.target.checked; if (!h.on) h.is_default = 0; dirty.hardware = true"></td>
                  <td><input type="radio" :aria-label="'По умолчанию — '+h.name" name="hwdef" :checked="!!h.is_default" :disabled="!h.on" @change="setDefaultHw(h)"></td>
                  <td>{{ h.name }}</td><td class="small muted">{{ h.brand || '—' }}</td><td v-if="can('catalog')"><router-link :to="'/hw-kits/'+h.id">Состав</router-link></td></tr></tbody></table>
              <button v-if="dirty.hardware" class="btn btn--sm" @click="saveAccess({ hardware: base.hardware.map((h) => ({ id: h.id, on: h.on, default: !!h.is_default })) })">Сохранить фурнитуру</button>
            </template>

            <!-- Доборы -->
            <template v-if="tab === 'addons'">
              <p class="muted small">Доборы, соединители, пилястры, штульп и раздвижные комплектующие: свои у системы и общие для бренда «{{ base.system.brand }}» (или для всех).</p>
              <table class="table table--dense"><tbody><tr v-for="a in base.addons" :key="a.id" :class="{ muted: !+a.active }"><td class="small">{{ CONN[a.conn_kind] || 'добор' }}</td>
                <td class="w-sku"><b>{{ a.sku }}</b></td><td>{{ a.name }} <span v-if="a.data_status === 'est'" class="pill pill--amber" title="Артикул-ориентир: нет в каталоге поставщика">ориентир</span></td><td class="small muted">{{ a.system_id ? 'своя система' : a.fit_brand ? 'бренд ' + a.fit_brand : 'общий' }}</td><td class="r nowrap">{{ money(a.price) }}/{{ a.unit }}</td></tr></tbody></table>
              <router-link to="/catalog/addons" class="btn btn--ghost btn--xs">Доборы и соединители → «Материалы и цены»</router-link>
            </template>

            <!-- Цвета -->
            <template v-if="tab === 'colors'">
              <p class="muted small">Цвета и ламинация, доступные в этой системе.</p>
              <div class="bases__checks">
                <label v-for="c in base.colors" :key="c.id" class="check check--sm" :class="{ 'is-dim': !+c.active }"><input type="checkbox" :checked="c.on" @change="c.on = $event.target.checked; dirty.colors = true">
                  <i class="swatch" :style="{ background: c.hex }"></i> {{ c.name }}</label>
              </div>
              <button v-if="dirty.colors" class="btn btn--sm" @click="saveAccess({ color_off: base.colors.filter((c) => !c.on).map((c) => c.id) })">Сохранить цвета</button>
            </template>
          </section>
        </template>
          <section v-if="!sel.sys && !brand && sel.hw===null" class="card ab-home">
            <h2 class="card__title">Выберите профильную систему</h2>
            <p v-if="loadingTree" role="status">Загружаем базы…</p>
            <template v-else-if="!error">
              <p v-if="!systemRows.length" class="muted">Системы не найдены. Попробуйте другой запрос или материал.</p>
              <div v-else class="table-wrap">
                <table class="table table--dense">
                  <thead><tr><th>Система</th><th>Материал</th><th>Тип</th><th>Глубина</th></tr></thead>
                  <tbody><tr v-for="s in systemRows" :key="s.id" @click="pickSys(s.id)">
                    <td><button type="button" class="link-btn" @click.stop="pickSys(s.id)">{{s.name}}</button>
                      <small v-if="!+s.active"> · выключена</small><small v-if="s.data_status==='est'" class="ab-attention"> · не подтверждена</small></td>
                    <td>{{s.material==='alu'?'Алюминий':s.material==='pvc'?'ПВХ':'—'}}</td>
                    <td>{{s.kind==='door'?'Дверь':s.kind==='facade'?'Фасад':'Окно'}}</td>
                    <td>{{s.depth_mm ? s.depth_mm+' мм' : '—'}}</td>
                  </tr></tbody>
                </table>
              </div>
              <div v-if="needle && found.hardware.length" class="ab-links">
                Подключение фурнитуры
                <button class="link-btn" type="button" v-for="b in found.hardware" :key="b.id" @click="pickHw(b.id)">{{b.name}}</button>
              </div>
            </template>
          </section>
          <p v-if="sel.sys && !base && !error" class="card" role="status">Загружаем систему…</p>
      </section>
    </div>
  `,
  setup() {
    const route = useRoute(), router = useRouter();
    const tree = ref({ profile: [], hardware: [], no_brand: null });
    const open = reactive({});
    const sel = reactive({ brand: null, sys: null, hw: null });
    const base = ref(null);
    const tab = ref('params');
    const term = ref('');
    const needle=ref(''), dense=ref(true), section=ref('');
    const treeOpen = ref(false);
    async function showList() {
      if (!await switchBase()) return;
      Object.assign(sel, { brand:null, sys:null, hw:null });
      treeOpen.value = false;
      router.replace({ query:{} });
    }
    watch(() => [sel.sys,sel.brand,sel.hw], () => { treeOpen.value = false; });
    const files = ref(null), fileId = ref(''), material = ref(''), loadingTree = ref(true);
    try{dense.value=localStorage.getItem('bases.compact')!=='no'}catch{}
    function switchDensity(){dense.value=!dense.value;try{localStorage.setItem('bases.compact',dense.value?'yes':'no')}catch{}}
    const normalizeSearch=value=>value.toLowerCase().replace(/ё/g,'е')
      .replace(/проплекс/g,'proplex').replace(/века/g,'veka').replace(/рехау/g,'rehau').replace(/функе/g,'funke')
      .replace(/оптима/g,'optima').replace(/комфорт/g,'comfort').replace(/премиум/g,'premium').replace(/базис/g,'basis')
      .replace(/ал[ -]?хаус|al[ -]?hause?/g,'alhause').replace(/д['’ ]?оро|d['’ ]?oro/g,'doro')
      .replace(/агб/g,'agb').replace(/футурусс?|futuruss?/g,'futurus').replace(/рото/g,'roto')
      .replace(/пвх/g,'pvc').replace(/алюминий/g,'alu').replace(/[-–—/]+/g,' ').trim();
    const found=computed(()=>{
      const words=normalizeSearch(needle.value).split(/\s+/);
      const fits=(brand,s={})=>{const text=normalizeSearch([brand,s.name,s.code,s.depth_mm,s.kind==='door'?'дверь':s.kind==='facade'?'фасад':'',s.material==='alu'?'алюминий':s.material==='pvc'?'пвх':''].join(' '));return words.every(w=>text.includes(w))};
      const profile=tree.value.profile.map(b=>({...b,systems:b.systems.filter(s=>matchesMaterial(s,material.value)&&fits(b.name,s))})).filter(b=>b.systems.length||(!material.value&&fits(b.name)));
      const hardware=tree.value.hardware.filter(b=>fits(b.name)||(b.sets||[]).some(h=>fits(b.name,h)));
      const bare=tree.value.no_brand||{};
      return {profile,hardware,no_brand:{systems:(bare.systems||[]).filter(s=>matchesMaterial(s,material.value)&&fits('без бренда',s)),sets:(bare.sets||[]).filter(s=>fits('без бренда',s))}};
    });
    const systemRows = computed(() => [...found.value.profile.flatMap(b=>b.systems),...found.value.no_brand.systems]);
    function unfold(on){if(!on)needle.value='';for(const b of tree.value.profile)open[b.id]=on}
    function openMatch(){const r=found.value,s=r.profile.find(b=>b.systems.length)?.systems[0]||r.no_brand.systems[0];if(s)pickSys(s.id);else if(r.hardware.length)pickHw(r.hardware[0].id);else if(r.no_brand.sets.length)pickHw(0)}
    const aluminum = computed(() => base.value?.system?.material === 'alu');
    const facade = computed(()=>aluminum.value&&base.value?.system?.kind==='facade');
    const facadeParts = computed(()=>(base.value?.profiles||[]).flatMap(g=>g.items.filter(a=>+a.active).map(a=>({sku:a.sku,role:g.role,dims:a.dims}))));
    const systemTabs = computed(() => Object.fromEntries(Object.entries(TABS)
      .filter(([k]) => k==='facade'?facade.value:k==='reinf'?!aluminum.value:!facade.value||!['openings','hardware'].includes(k))
      .map(([k,v])=>[k,facade.value?({profiles:'Стойки и ригели',glass:'Заполнения и остекление',addons:'Соединители и доборы'}[k]||v):v])));
    const groups = computed(() => {
      const words = term.value.trim().toLowerCase().replaceAll('ё','е').split(/\s+/);
      const filtered=PARAM_GROUPS.filter(g => (!g.door || base.value?.system.kind === 'door') &&
        (aluminum.value ? g.t !== 'Армирование' : g.t !== 'Алюминий'));
      const visible=facade.value?filtered.filter(g=>!['Фурнитура','Створки'].includes(g.t)).map(g=>{
        if(g.t==='Профили')return {...g,t:'Каркас',hint:'Видимая ширина стоек и ригелей — из каталога серии.',f:g.f.filter(x=>['frame_h','mullion_h'].includes(x[0])).map(x=>[x[0],x[0]==='frame_h'?'Стойка, мм':'Ригель, мм',...x.slice(2)])};
        if(g.t==='Резка и сварка')return {...g,t:'Обработка ригеля',hint:'Прибавку к резу сверяйте по конкретному узлу.',f:g.f.filter(x=>x[0]==='mullion_add').map(x=>[x[0],'Прибавка ригеля, мм',x[2]])};
        return g;
      }):filtered;
      return visible.filter(g =>
        words.every(word => [g.t, g.hint, ...g.f.flat()].join(' ').toLowerCase().replaceAll('ё','е').includes(word)));
    });
    watch(() => base.value?.system?.id, () => { term.value = ''; section.value=''; });
    const paramSections=computed(()=>groups.value.map(g=>g.t));
    const shownGroups=computed(()=>term.value||!paramSections.value.includes(section.value)?groups.value:groups.value.filter(g=>g.t===section.value));
    watch([systemTabs,tab],()=>{if(base.value&&!systemTabs.value[tab.value])tab.value='params'});
    const error = ref(''), msg = ref('');
    const dirty = reactive({});
    const sections = computed(() => assemblySections(systemTabs.value,dirty));
    const group = computed(() => sections.value.find(g => g.keys.includes(tab.value)) || sections.value[0]);
    const outstanding = computed(() => sections.value.flatMap(g => g.pending));
    const remembered = {};
    watch([tab,group], ([k,g]) => { if (g.keys.includes(k)) remembered[g.id] = k; }, { immediate:true });
    function selectGroup(g) { tab.value = sectionTarget(g,remembered[g.id]); }
    const hwSys = ref({});
    const hwBusy = reactive({});
    const exportPrices = ref(true);
    // ----- Загрузка базы из файла: предпросмотр → загрузить -----
    const imp = ref(null);
    const fileBrand = computed(() => brands.value.find(b => b.id === fileId.value));
    function openFiles() {
      fileId.value = sel.sys ? (base.value?.system.brand_id || '') : (sel.hw || sel.brand || '');
      files.value.showModal();
    }
    async function pickBaseFile(ev) {
      const file = ev.target.files?.[0];
      ev.target.value = '';
      if (!file) return;
      files.value.close();
      imp.value = { name:file.name, text:'', prices:true, res:null, done:null, error:'', busy:false };
      const preview = imp.value;
      try {
        preview.text = await file.text();
        if (imp.value !== preview) return;
        preview.res = (await api.importBase({ file: preview.text })).data;
        preview.prices = !!preview.res.with_prices;
      } catch (e) { preview.error = e.message; }
    }
    async function applyImport() {
      const m = imp.value;
      if (m.busy || !m.res) return;
      if (unsaved() || writing || Object.keys(live).length) {
        m.error = 'Сначала сохраните изменения системы и повторите загрузку.';
        return;
      }
      if (!confirm('Загрузить базу «' + m.res.brand + '»? Перед загрузкой будет создана резервная копия.')) return;
      m.busy = true; m.error = '';
      try { m.done = (await api.importBase({ file: m.text, prices: m.prices, apply: true })).data; await loadTree(); } catch (e) { m.error = e.message; } finally { m.busy = false; }
    }
    const brands = computed(() => [...tree.value.profile, ...tree.value.hardware]);
    const brand = computed(() => brands.value.find((b) => b.id === sel.brand) || null);
    const hwBrand = computed(() => (sel.hw === 0 ? { name: 'Без бренда', ...tree.value.no_brand } : tree.value.hardware.find((b) => b.id === sel.hw)) || null);
    const shortName = (n, b) => String(n).replace(new RegExp('^' + String(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s-]*', 'i'), '') || n;
    const hwForSys = computed(() => (base.value?.hardware || []).filter((h) => (h.kind === 'door') === (base.value.system.kind === 'door')));
    const flash = (t) => { msg.value = t; setTimeout(() => (msg.value = ''), 2500); };
    const fail = (e) => { error.value = e.message; };

    let treeSeq = 0;
    async function loadTree() {
      const seq = ++treeSeq;
      try {
        const next = (await api.profileBase()).data;
        if (seq !== treeSeq) return;
        tree.value = next;
        // К каким системам подключён каждый набор — для вкладки фурнитурного бренда
        const map = {};
        for (const b of tree.value.profile) for (const s of b.systems) map[s.id] = s;
        hwSys.value = hwSys.value || {};
      } catch (e) { fail(e); } finally { if (seq === treeSeq) loadingTree.value = false; }
    }
    let generation = 0;
    let writes = Promise.resolve(true);
    let writing = 0;
    function enqueue(task) {
      writing++;
      writes = writes.then(task).catch((e) => { fail(e); return false; }).finally(() => { writing--; });
      return writes;
    }
    const unsaved = () => Object.keys(dirty).some((k) => dirty[k]);
    async function mayLeave() {
      if (writing && !await writes) return false;
      if (!await flushParams() || writing) return false;
      return !unsaved() || confirm('Есть несохранённые изменения во вкладках системы. Выйти и потерять их?');
    }
    onBeforeRouteLeave(mayLeave);
    function warnExit(e) {
      if (!unsaved() && !writing && !Object.keys(live).length) return;
      e.preventDefault();
      e.returnValue = '';
    }
    onMounted(() => window.addEventListener('beforeunload', warnExit));
    onUnmounted(() => {
      generation++;
      clearTimeout(paramTimer);
      window.removeEventListener('beforeunload', warnExit);
    });
    async function switchBase() {
      const prev = generation;
      if (!await mayLeave() || prev !== generation) return false;
      generation++;
      base.value = null;
      error.value = '';
      for (const k of Object.keys(dirty)) delete dirty[k];
      return true;
    }
    async function loadSys(id) {
      const request = generation;
      try {
        const next = (await api.systemBase(id)).data;
        if (request === generation && +sel.sys === +id) base.value = next;
      } catch (e) { if (request === generation) fail(e); }
    }
    async function pickBrand(b) {
      if (!await switchBase()) return;
      open[b.id] = !open[b.id] || sel.brand !== b.id;
      Object.assign(sel, { brand: b.id, sys: null, hw: null });
      router.replace({ query: { brand: b.id } });
    }
    async function pickSys(id) {
      if ((sel.sys === id && base.value) || !await switchBase()) return;
      const b = tree.value.profile.find((x) => x.systems.some((s) => s.id === id));
      if (b) open[b.id] = true;
      Object.assign(sel, { brand: b?.id ?? null, sys: id, hw: null });
      router.replace({ query: { sys: id, tab: tab.value, ...(+id===requestedSys && requestedField?{limit:requestedField}:{}) } });
      loadSys(id);
    }
    async function pickHw(id) {
      if (!await switchBase()) return;
      const request = generation;
      hwSys.value = {};
      Object.assign(sel, { brand: null, sys: null, hw: id });
      router.replace({ query: { hw: id } });
      // Подключения наборов: соберём из карточек систем (одним запросом на систему нет смысла — берём карту)
      try {
        const sets = id === 0 ? tree.value.no_brand.sets : tree.value.hardware.find((b) => b.id === id)?.sets || [];
        const m = (await api.systemsAccess()).data;
        if (request !== generation) return;
        hwSys.value = Object.fromEntries(sets.map((h) => [h.id, Object.entries(m).filter(([, a]) => a.hardware.includes(h.id)).map(([sid]) => +sid)]));
      } catch (e) { if (request === generation) fail(e); }
    }
    function toggleHwSys(h, sid, on) {
      const previous = hwSys.value[h.id];
      if (!previous || hwBusy[h.id]) return;
      const list = new Set(previous);
      on ? list.add(sid) : list.delete(sid);
      hwBusy[h.id] = true;
      hwSys.value[h.id] = [...list];
      return enqueue(async () => {
        try {
          await api.hardwareSystems(h.id, [...list]);
          flash('Сохранено');
          return true;
        } catch (e) {
          hwSys.value[h.id] = previous;
          throw e;
        } finally {
          delete hwBusy[h.id];
        }
      });
    }
    function saveSys(data) {
      const card = base.value;
      return enqueue(async () => {
        if (base.value !== card || !await flushParams()) return false;
        error.value = '';
        await api.adminUpdate('systems', card.system.id, data);
        const next = (await api.systemBase(card.system.id)).data;
        // Не заменяем карточку целиком. В других вкладках могут быть правки.
        Object.assign(card.system, next.system);
        for (const k of Object.keys(next)) {
          if (k !== 'system' && !dirty[k]) card[k] = next[k];
        }
        if (['brand_id', 'active', 'name', 'kind', 'material', 'data_status'].some((k) => k in data)) await loadTree();
        flash('Сохранено');
        return true;
      });
    }
    function saveAccess(data) {
      const card = base.value;
      const field = Object.keys(data)[0];
      const key = ({ glass_off: 'glass', color_off: 'colors' })[field] || field;
      const snapshot = JSON.stringify(card[key]);
      return enqueue(async () => {
        if (base.value !== card) return false;
        error.value = '';
        const next = (await api.systemAccess(card.system.id, data)).data;
        if (JSON.stringify(card[key]) === snapshot) {
          card[key] = next[key];
          delete dirty[key];
          flash('Сохранено');
        }
        loadTree();
        return true;
      });
    }
    function setDefaultHw(h) {
      for (const x of base.value.hardware) if ((x.kind === 'door') === (h.kind === 'door')) x.is_default = x.id === h.id ? 1 : 0;
      dirty.hardware = true;
    }
    async function saveBrand(data) {
      try { await api.adminUpdate('brands', brand.value.id, data); await loadTree(); flash('Сохранено'); } catch (e) { fail(e); }
    }
    async function addBrand(kind) {
      const name = prompt(kind === 'hardware' ? 'Новый фурнитурный бренд (например, Winkhaus):' : 'Новый профильный бренд (например, KBE):');
      if (!name?.trim()) return;
      try {
        const r = await api.adminCreate('brands', { kind, name: name.trim(), sort: 0, active: true });
        await loadTree();
        kind === 'hardware' ? pickHw(r.data.id) : pickBrand(tree.value.profile.find((b) => b.id === r.data.id) || { id: r.data.id });
      } catch (e) { fail(e); }
    }
    // ----- Мастер системы: проверка настройки по шагам (данные — те же, что во вкладках) -----
    const wiz = ref(null);
    const wizSteps = computed(() => {
      const b = base.value;
      if (!b) return [];
      const S = b.system, alu = S.material === 'alu', door = S.kind === 'door', fac = S.kind === 'facade';
      const prof = (role) => (b.profiles.find((g) => g.role === role)?.items || []).filter((a) => +a.active);
      const n = (v) => +v > 0;
      const step = (k, t, what, facts, extra = {}) => {
        const st = facts.some((f) => f[0] === 'bad') ? 'bad' : facts.some((f) => f[0] === 'warn') ? 'warn' : 'ok';
        return { k, t, what, facts, state: extra.skip ? 'skip' : st, ...extra };
      };
      const has = (ok, yes, no, lvl = 'bad') => [ok ? 'ok' : lvl, ok ? yes : no];
      const priced = (list) => list.filter((a) => !(+a.price > 0) && !(alu && +a.weight_kg_m > 0 && +S.price_kg > 0));
      if(fac){
        const gl=b.glass.filter(g=>g.on&&g.fits&&+g.active), pf=['frame','mullion','fac_press','fac_cap'].map(r=>{
          const label={frame:'Стойки',mullion:'Ригели',fac_press:'Прижимы',fac_cap:'Крышки'}[r];
          return has(prof(r).length,label+': '+prof(r).length,'Не заданы: '+label,r==='fac_cap'?'warn':'bad');
        });
        const np=priced(b.profiles.flatMap(g=>g.items).filter(a=>+a.active));
        return [
          step('params','Геометрия и источник','Проверьте данные конкретной серии.',[
            has(n(S.frame_h)&&n(S.mullion_h),'Стойка '+S.frame_h+' · ригель '+S.mullion_h+' мм','Не задана видимая ширина профилей'),
            has(!S.needs_source&&S.data_status!=='est','Источник отмечен в карточке; сверить рабочие узлы','Данные предварительные','warn')
          ],{tab:'params'}),
          step('profiles','Каркас и прижим','Выберите артикулы стойки, ригеля, прижима и крышки.',pf,{tab:'profiles'}),
          step('facade','Узлы и крепления','Сверьте в атласе стык ригеля, стык стойки и примыкания.',[['warn','Наличие моделей не подтверждает крепёж, статику и опирание.']],{tab:'facade'}),
          step('glass','Заполнения','Проверьте толщину, уплотнители, термовставки и опоры.',[has(gl.length,'Допущено настройками: '+gl.length,'Нет допустимого заполнения'),['warn','Опоры и прижим сверяются по каталогу серии.']],{tab:'glass'}),
          step('prices','Цены','Проверка заполненности цен, не технологической готовности.',[has(!np.length,'Цены профилей указаны','Позиции без цены: '+np.length,'warn')],{to:['/catalog/articles?sys='+S.id,'Артикулы и цены']})
        ];
      }
      const out = [];
      out.push(step('params', 'Параметры', 'Вид системы, материал и видимые высоты профилей из техкаталога — по ним считаются размеры, раскрой и стекло.', [
        has(!!S.kind && !!S.material, 'вид: ' + ({ window: 'оконная', door: 'дверная', facade: 'фасад' }[S.kind] || S.kind) + ', ' + (alu ? 'алюминий' : 'ПВХ'), 'не задан вид или материал'),
        has(n(S.frame_h), 'рама ' + S.frame_h + ' мм', 'не задана видимая высота рамы'),
        fac ? ['ok', 'фасад: створок нет'] : has(n(S.sash_h), 'створка ' + S.sash_h + ' мм', 'не задана видимая высота створки'),
        has(n(S.mullion_h), 'импост ' + S.mullion_h + ' мм', 'не задана видимая высота импоста', 'warn'),
        inherited.value.length ? ['ok', 'общие правила всех систем: ' + inherited.value.map((x) => x.label + ' = ' + (x.v ?? 'как в программе')).join('; ')] : ['ok', 'все размеры — свои'],
        has(!S.needs_source && S.data_status !== 'est', 'данные подтверждены', 'данные — ориентир, не подтверждены поставщиком' + (S.data_note ? ': ' + S.data_note : ''), 'warn'),
      ], { tab: 'params' }));
      const pf = [has(prof('frame').length, 'рама: ' + prof('frame').map((a) => a.sku).join(', '), fac ? 'нет стойки (роль «рама»)' : 'нет профиля рамы')];
      if (!fac) pf.push(has(prof('sash').length, 'створка: ' + prof('sash').map((a) => a.sku).join(', '), 'нет профиля створки'));
      pf.push(has(prof('mullion').length, (fac ? 'ригель: ' : 'импост: ') + prof('mullion').map((a) => a.sku).join(', '), fac ? 'нет ригеля' : 'нет импоста', 'warn'));
      if (door) pf.push(has(prof('threshold').length, 'порог: ' + prof('threshold').map((a) => a.sku).join(', '), 'нет порога — дверь посчитается без него', 'warn'));
      if (door && !prof('sash_out').length) pf.push(['warn', 'нет створки наружного открывания — дверь наружу возьмёт обычную створку']);
      if (fac) pf.push(has(prof('fac_press').length, 'прижимная планка: ' + prof('fac_press').map((a) => a.sku).join(', '), 'нет прижимной планки'));
      out.push(step('profiles', 'Профили', 'Профили по ролям: рама, створка, импост' + (door ? ', порог' : '') + '. Без рамы и створки система не считается.', pf, { tab: 'profiles', to: ['/catalog/articles?sys=' + S.id, 'Артикулы и цены'] }));
      if (!alu) out.push(step('reinf', 'Армирование', 'Стальное армирование ПВХ-профиля: рама, створка, импост.', ['reinf_frame', 'reinf_sash', 'reinf_mullion'].map((r) =>
        has(b.reinf.some((a) => a.role === r && +a.active), { reinf_frame: 'рама', reinf_sash: 'створка', reinf_mullion: 'импост' }[r] + ': есть', { reinf_frame: 'рама', reinf_sash: 'створка', reinf_mullion: 'импост' }[r] + ': нет армирования', 'warn')), { tab: 'reinf' }));
      const conns = b.addons.filter((a) => +a.active && a.conn_kind && a.conn_kind !== 'adapter');
      out.push(step('joints', 'Соединения', (alu ? 'Углы на закладных уголках, стыковка импоста, ' : 'Сварка и стыковка импоста, ') + 'соединители блоков (составные изделия, двери с глухарями).', [
        ['ok', 'стыковка импоста: ' + (S.mullion_joint === 'weld' ? 'сварная' : 'механическая')],
        has(conns.length, 'соединителей: ' + conns.length, 'своих соединителей нет — составные изделия возьмут общий H-профиль', 'warn'),
      ], { tab: 'addons', to: ['/rules/joints', 'Стыковки всех систем'] }));
      const beads = b.beads.filter((a) => +a.active), gl = b.glass.filter((g) => g.on && g.fits && +g.active);
      out.push(step('glass', 'Штапики и стекло', 'Штапики под толщины заполнений; какие стеклопакеты и панели разрешены в системе.', fac ? [
        has(gl.length, 'заполнений можно ставить: ' + gl.length, 'ни одно заполнение не подходит — проверьте толщины') ] : [
        has(beads.length, 'штапиков: ' + beads.length + (beads.length ? ' (' + beads.map((a) => a.glass_from != null ? a.glass_from + '–' + a.glass_to : a.sku).join(', ') + ' мм)' : ''), 'нет штапиков'),
        has(gl.length, 'заполнений можно ставить: ' + gl.length, 'ни одно заполнение не подходит по штапикам'),
      ], { tab: 'glass' }));
      const sc = prof('seal_contour'), sg = prof('seal_glass');
      out.push(step('seals', 'Уплотнители', 'Уплотнитель притвора и остекления: протянутый в профиль или отдельной резиной. Данные поставщика — правятся в «Материалах».', [
        +S.seal_rules ? ['ok', 'уплотнители — по правилам комплекта'] : +S.seal_pulled ? ['ok', 'протянутый уплотнитель (по умолчанию)'] : has(sc.length, 'притвор: ' + sc.map((a) => a.sku).join(', '), 'нет уплотнителя притвора', fac ? 'warn' : 'bad'),
        +S.seal_rules ? ['ok', 'остекление — по правилам комплекта'] : +S.seal_pulled ? ['ok', 'остекление — протянутый'] : has(sg.length, 'остекление: ' + sg.map((a) => a.sku).join(', '), 'нет уплотнителя остекления'),
      ], { tab: 'profiles', to: ['/catalog/articles?sys=' + S.id, 'Уплотнители — в артикулах'] }));
      const op = b.openings.filter((o) => o.on);
      out.push(step('openings', 'Открывания', 'Какие створки можно ставить в конструкторе.', fac ? [['ok', 'фасад: створок нет, проём — под дверь или окно']] :
        [has(op.length, op.map((o) => o.label).join(', '), 'не выбрано ни одного открывания')], { tab: 'openings', skip: fac }));
      const lim = b.limits.filter((l) => +l.active !== 0);
      out.push(step('limits', 'Ограничения створок', 'Минимальные и максимальные размеры створок по виду открывания — расчёт предупредит, если створка выходит за них.', fac ? [['ok', 'фасад: створок нет']] : [
        has(lim.some((l) => +l.system_id === +S.id), 'своих ограничений: ' + lim.filter((l) => +l.system_id === +S.id).length,
          lim.length ? 'своих нет — действуют общие (' + lim.length + ')' : 'ограничений нет — размеры створок не проверяются', 'warn')],
        { to: ['/rules/limits', 'Пределы створок'], skip: fac }));
      const hw = b.hardware.filter((h) => h.on);
      out.push(step('hardware', 'Фурнитура', alu ? 'У алюминия — комплекты фурнитуры на створку (справочник «Комплекты фурнитуры»); наборы ПВХ не нужны.' : 'Наборы фурнитуры, доступные системе, и набор по умолчанию.',
        alu ? [['ok', 'комплекты на створку и позиции дверей — общие для алюминия']] : fac ? [['ok', 'фасад: фурнитуры нет']] : [
          has(hw.length, 'подключено наборов: ' + hw.length, 'не подключено ни одного набора'),
          has(hw.some((h) => h.is_default), 'по умолчанию: ' + (hw.find((h) => h.is_default)?.name || ''), 'не выбран набор по умолчанию', 'warn')],
        { tab: alu || fac ? null : 'hardware', to: alu ? ['/catalog/hw_kits', 'Комплекты фурнитуры'] : null }));
      const all = [...b.profiles.flatMap((g) => g.items), ...b.beads, ...b.reinf].filter((a) => +a.active);
      const np = priced(all);
      out.push(step('prices', 'Цены', 'Профиль, штапики, уплотнители и армирование без цены считаются по 0 — себестоимость занижена.' + (alu ? ' Алюминий без цены за метр — по массе × цена за кг (Параметры).' : ''), [
        has(!np.length, 'у всех артикулов есть цена', 'без цены: ' + np.length + ' (' + np.slice(0, 6).map((a) => a.sku).join(', ') + (np.length > 6 ? '…' : '') + ')', 'warn')],
        { to: ['/catalog/articles?sys=' + S.id, 'Вписать цены'] }));
      return out;
    });
    const wizBad = computed(() => { const n = wizSteps.value.filter((x) => x.state === 'bad').length; return n ? n + ' не готово' : ''; });

    async function copySys() {
      const s = base.value.system;
      const name = prompt('Новая система — копия «' + s.name + '» (профили, армирование, штапики, правила, доступы). Название:', s.name + ' (копия)');
      if (!name?.trim()) return;
      try {
        const r = await api.copySystem(s.id, { name: name.trim(), brand_id: s.brand_id });
        await loadTree();
        pickSys(r.data.id);
        flash('Создана система, артикулов: ' + r.data.articles);
      } catch (e) { fail(e); }
    }
    const badge = (k) => {
      const b = base.value;
      if (!b) return '';
      return ({
        profiles: b.profiles.reduce((n, g) => n + g.items.length, 0), reinf: b.reinf.length, glass: b.glass.filter((g) => g.on && g.fits).length,
        openings: b.openings.filter((o) => o.on).length, hardware: b.hardware.filter((h) => h.on).length, addons: b.addons.length, colors: b.colors.filter((c) => c.on).length,
      })[k] || '';
    };
    watch(tab, (t) => sel.sys && router.replace({ query: { sys: sel.sys, tab: t } }));
    onMounted(async () => {
      await loadTree();
      if (route.query.tab && TABS[route.query.tab]) tab.value = route.query.tab;
      if (route.query.sys) pickSys(+route.query.sys);
      else if (route.query.hw !== undefined) pickHw(+route.query.hw);
      else if (route.query.brand) { const b = brands.value.find((x) => x.id === +route.query.brand); if (b) pickBrand(b); }
    });
    const hl = ref('');
    const requestedSys=Number(route.query.sys), requestedField=String(route.query.limit||'');
    const limitField=computed(()=>+base.value?.system?.id===requestedSys && ['max_sash_w','max_sash_h','max_sash_kg','all'].includes(requestedField)?requestedField:'');
    watch(limitField,f=>{if(f)document.querySelector('.bases__params .limit-focus')?.scrollIntoView({block:'center',inline:'nearest'});},{flush:'post'});
    // Числа параметров: правка видна сразу (и на рисунке), сохраняется через 0,6 с после последнего изменения или при выходе из поля —
    // без перезагрузки карточки (раньше каждый щелчок стрелки сохранял и перезагружал всё, и поле «прыгало» на старое значение)
    const live = reactive({});
    let paramTimer = null;
    function editParam(f, v) {
      live[f] = v;
      clearTimeout(paramTimer);
      paramTimer = setTimeout(flushParams, 600);
    }
    let pending = null;
    function flushParams() {
      clearTimeout(paramTimer);
      if (!pending && !Object.keys(live).length) return Promise.resolve(true);
      if (!pending) pending = drainParams().finally(() => { pending = null; });
      return pending;
    }
    async function drainParams() {
      while (Object.keys(live).length) {
        const sys = base.value?.system;
        if (!sys) return false;
        const input = { ...live };
        const data = {};
        for (const [f, v] of Object.entries(input)) {
          if (v === '' && NULLABLE.has(f)) {
            if (sys[f] != null) data[f] = null;
          } else if (v === '' || !Number.isFinite(+v)) {
            error.value = 'Введите число в параметрах системы. Изменения пока не сохранены.';
            return false;
          } else if (sys[f] == null || +v !== +sys[f]) data[f] = +v;
        }
        error.value = '';
        if (Object.keys(data).length) {
          try { await api.adminUpdate('systems', sys.id, data); }
          catch (e) { fail(e); return false; }
          if (base.value?.system !== sys) return false;
          Object.assign(sys, data);
          flash('Сохранено');
        }
        for (const [f, v] of Object.entries(input)) if (live[f] === v) delete live[f];
      }
      return true;
    }
    // Шаг саморезов армирования из общих правил «на брус» — подсказка в пустом поле системы
    const ruleStep = reactive({});
    /** Артикулы системы для сечений по каталогу (алюминий): профили, штапики, доборы и комплектующие. */
    const sectionParts = computed(() => {
      const b = base.value;
      if (!b) return [];
      const out = [];
      for (const g of b.profiles || []) for (const a of g.items) out.push({ sku: a.sku, name: a.name, label: g.label });
      for (const a of b.beads || []) out.push({ sku: a.sku, name: a.name, label: 'Штапик' });
      for (const a of b.addons || []) out.push({ sku: a.sku, name: a.name, label: 'Доборы и соединители' });
      return out;
    });
    api.adminList('kit_rules').then((r) => {
      for (const bar of ['frame', 'sash', 'mullion']) {
        const k = r.data.find((x) => x.per === 'bar_' + bar && +x.active && x.cond !== 'install' && +x.step_mm > 0 && x.system_id === null);
        if (k) ruleStep[bar] = +k.step_mm;
      }
    }).catch(() => { /* подсказка — не критично */ });
    // ----- Общие правила всех систем -----
    const sharedOpen = ref(null);
    const sysdef = ref({});
    const loadSysdef = () => api.adminList('settings?grp=sysdef').then((r) => { sysdef.value = Object.fromEntries(r.data.map((x) => [x.skey, x.value])); }).catch(() => { /* подсказка — не критично */ });
    loadSysdef();
    function closeShared() { sharedOpen.value = null; loadSysdef(); }
    const sharedSkip = computed(() => Object.keys(sysdef.value).filter((k) => !k.startsWith('sysdef_' + sharedOpen.value + '_')));
    const matOf = () => (base.value?.system?.material === 'alu' ? 'alu' : 'pvc');
    /** Действующее общее значение поля для материала системы: из «Общих правил», иначе встроенное (null — правила нет). */
    function sharedVal(f) {
      const d = SHARED[f];
      if (!d || !d[0].split(' ').includes(matOf())) return undefined;
      const v = String(sysdef.value['sysdef_' + matOf() + '_' + f] ?? '').trim();
      return v !== '' ? { v: +v, own: true } : { v: d[1], own: false };
    }
    function sharedPh(f) {
      if (f === 'shtulp_gap') return 'общая';
      const x = sharedVal(f);
      if (!x) return null;
      return x.v === null ? 'общее' : x.v + (x.own ? ' (общ.)' : ' (по умолч.)');
    }
    const fieldLabel = Object.fromEntries(PARAM_GROUPS.flatMap((g) => g.f.map((x) => [x[0], x[1].replace(/, мм.*$/, '')])));
    /** Поля системы, которые сейчас берутся из общих правил. */
    const inherited = computed(() => {
      const S = base.value?.system;
      if (!S) return [];
      const doorOnly = ['threshold_add', 'threshold_overlap', 'reinf_inset_sq'];
      return Object.keys(SHARED).filter((f) => (S[f] === null || S[f] === '' || S[f] === undefined) && sharedVal(f) && (S.kind === 'door' || !doorOnly.includes(f)))
        .map((f) => ({ f, label: fieldLabel[f] || f, v: sharedVal(f).v }));
    });
    /** Система с действующими значениями — для рисунка сечения. */
    const effSys = computed(() => {
      const o = { ...base.value.system, ...live };
      for (const f of Object.keys(SHARED)) if ((o[f] === null || o[f] === '' || o[f] === undefined) && sharedVal(f)?.v != null) o[f] = sharedVal(f).v;
      return o;
    });
    return { treeOpen,showList,files,fileId,fileBrand,openFiles,unsaved,sections,group,outstanding,selectGroup,systemRows,material,loadingTree,can,
      needle,dense,switchDensity,section,found,unfold,openMatch,paramSections,shownGroups,facade, facadeParts, limitField, groups, term, systemTabs, sharedOpen, sharedSkip, closeShared, sharedPh, inherited, effSys, ruleStep, sectionParts, hl, live, editParam, flushParams, exportPrices, imp, pickBaseFile, applyImport, TABS, CONN, tree, open, sel, base, tab, error, msg, dirty, hwBusy, hwSys, brand, hwBrand, hwForSys, shortName, pickBrand, pickSys, pickHw, toggleHwSys,
      PARAM_GROUPS, saveSys, saveAccess, setDefaultHw, saveBrand, addBrand, copySys, badge, money, wiz, wizSteps, wizBad };
  },
};
