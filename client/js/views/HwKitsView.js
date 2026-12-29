import { missingSlots } from '../quickFlow.js';
import {paramSku} from '../hardwareChoice.js';
import FuturButton from '../components/FuturButton.js';
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { money } from '../format.js';
import { vals, valsObj, short, hint, evalCond, fitsOpening, parseCond, buildCond, condWords, estimateKg, OPENING_NAMES, WINDOW_OPENINGS, DOOR_OPENINGS } from '../hwkit/cond.js';
import { SLOT_INFO as WIN_SLOT_INFO, DOOR_SLOT_INFO } from '../hwkit/icons.js';
import SashMap from '../hwkit/SashMap.js';
import RuleSheet from '../hwkit/RuleSheet.js';
import ParameterDesk from '../hwkit/ParameterDesk.js';
import { referencesParam } from '../hwkit/parameterRules.js';
import ParamTiles from '../hwkit/ParamTiles.js';

const TABS = [
  { k:'sheet', name:'Настройка', about:'Группы и детали по видам открывания' },
  { k: 'vars', name: 'Параметры', about: 'Значения, условия и детали' },
  { k: 'build', icon: '🧩', name: 'Собрать', about: 'Окно и варианты → детали, цапфы, цена' },
  { k: 'nodes', icon: '🔧', name: 'Узлы и детали', about: 'Что ставится в каждом месте створки' },
  { k: 'catalog', icon: '📚', name: 'Номенклатура', about: 'Товары бренда по группам и цены' },
  { k: 'check', icon: '✓', name: 'Проверка', about: 'Все ли размеры собираются' },
];
const WIN_SLOTS = ['drive', 'corner', 'ext', 'bolt', 'scissors', 'scissors_drive', 'aux_drive', 'mid_lock', 'mid_press', 'v_lock', 'microlift',
  'hinge_top', 'hinge_bottom', 'hinge_mid', 'cover', 'striker', 'handle', 'extra'];
// Дверь: замок (привод), цилиндр, гарнитур, петли, ответные планки, доводчик, прочее (порог, доборы)
const DOOR_SLOTS = ['drive', 'cylinder', 'handle', 'door_hinge', 'striker', 'closer', 'extra'];
/** Узлы обоих видов — для чужих деталей (оконный узел в дверном наборе и наоборот) названия тоже есть. */
const ALL_SLOT_INFO = { ...WIN_SLOT_INFO };
const SIDES = { handle: 'сторона ручки', hinge: 'сторона петель', top: 'верх', bottom: 'низ', corner_th: 'угол: верх, у ручки', corner_bh: 'угол: низ, у ручки', corner_tp: 'угол: верх, у петель', corner_bp: 'угол: низ, у петель' };
// Места на маленькой створке для выбора стороны (петли слева): код, x, y, w, h
const SIDE_SPOTS = [
  ['top', 34, 8, 52, 14], ['bottom', 34, 118, 52, 14], ['hinge', 8, 34, 14, 72], ['handle', 98, 34, 14, 72],
  ['corner_tp', 6, 6, 22, 22], ['corner_th', 92, 6, 22, 22], ['corner_bp', 6, 112, 22, 22], ['corner_bh', 92, 112, 22, 22],
];
const SLOT_SAMPLE = { drive: 'PO', corner: 'XU', scissors: 'NO', hinge_top: 'RV', hinge_bottom: 'RN', cover: 'N.', striker: 'Z.', ext: 'XU', bolt: 'USP', microlift: 'MBU', mid_press: 'PN' };
const DOOR_SAMPLE = { drive: 'XPD', striker: 'OD' };
const EMPTY_RULE = { opening: 'any', slot: 'drive', lock_side: 'handle', mount_on: 'sash', qty: 1, per: 'item', unit: 'шт', price: 0, screws: 0, locks: 0,
  strike_own: 0, active: 1, sort: 100, sku: '', name: '', article_id: null, w_from: null, w_to: null, h_from: null, h_to: null, kg_from: null, kg_to: null,
  part_len: null, part_len2: null, part_from: null, cam_pos: '', opt: '', color_by: '', note: '' };
const slotOf = (s) => (ALL_SLOT_INFO[s] ? s : 'extra');
const range = (a, b) => (a == null && b == null ? 'любой' : a != null && b != null ? a + '–' + b : a != null ? 'от ' + a : 'до ' + b);
const hasRange = (a, b) => a != null || b != null;

/**
 * «Комплектации фурнитуры» — конфигуратор наборов любых брендов.
 * Всё крутится вокруг одной «комплектации» (окно + выбранные варианты): по ней собирается состав,
 * в «Узлах» показываются детали, подходящие ей, по ней же проверяются размеры.
 */
export default {
  name: 'HwKitsView',
  components:{FuturButton, SashMap, ParamTiles, ParameterDesk, RuleSheet },
  template: `
    <div class="hwk hwk--desk" :class="{ 'hwk--noside': !treeVisible && kit, 'hwk--parameters': tab === 'vars', 'hwk--sheet': tab === 'sheet' }">
      <!-- ===== Бренды и наборы ===== -->
      <aside v-if="treeVisible || !kit" class="card hwk__side">
        <div v-if="tab==='sheet'" class="rs-tree-head"><b>Фурнитура</b><button v-if="kit" @click="toggleTree" aria-label="Скрыть наборы">Скрыть</button></div>
        <input v-model="listQ" type="search" class="hwk__side-q" placeholder="Найти набор…" aria-label="Найти набор фурнитуры">
        <div v-if="!brands.length && listQ" class="muted">Наборы не найдены</div>
        <div v-for="b in brands" :key="b.brand" class="hwk__folder">
          <button class="hwk__folder-hd" :aria-expanded="isOpen(b)" @click="openBrand[b.brand] = !isOpen(b)">
            <span class="hwk__caret" aria-hidden="true">{{ isOpen(b) ? '−' : '+' }}</span> <b>{{ b.brand }}</b> <small>{{ b.sets.length }}</small></button>
          <template v-if="isOpen(b)">
            <template v-for="h in b.sets" :key="h.id">
              <button class="hwk__set" :class="{ 'is-active': +h.id === id, 'is-off': !+h.active }" @click="go(h.id)">
                <span>{{ h.name }}</span><small>{{ +h.rules || 0 }}</small></button>
              <div v-if="tab==='sheet' && +h.id===id && kit" class="rs-openings">
                <button v-for="k in openings" :key="k" :aria-pressed="cfg.opening===k" @click="cfg.opening=k">{{ OPENING_NAMES[k] }}</button>
              </div>
            </template>
          </template>
        </div>
        <div v-if="tab!=='sheet'" class="hwk__help">
          <b>Как устроено</b>
          <ol><li><b>Бренд</b> → <b>набор</b> фурнитуры.</li><li>В наборе — <b>узлы</b> створки: привод, углы, ножницы, петли…</li>
            <li>В узле — <b>детали</b>: какая ставится при каком размере и выборе.</li><li><b>Параметры</b> — что можно выбрать: цапфы, петли, низ створки…</li></ol>
          Своя комплектация — «Копия набора», потом правка.
        </div>
      </aside>

      <section class="hwk__main">
        <p v-if="error || tryError" class="alert alert--error">{{ error || tryError }}</p>
        <template v-if="!kit"><div v-if="!(id && error)" class="card muted">{{ id ? 'Загружаем набор…' : 'Выберите набор слева.' }}</div></template>
        <template v-else>
          <div class="hwk__top">
            <div class="hwk__crumbs"><button v-if="tab!=='sheet' || !treeVisible" class="btn btn--ghost btn--sm" @click="toggleTree">{{ treeVisible ? 'Скрыть наборы' : 'Наборы' }}</button>
              <span class="muted">{{ kit.hardware.brand || 'Без бренда' }} ›</span> <b>{{ kit.hardware.name }}</b>
              <small class="muted">· деталей {{ kit.items.length }} · параметров {{ kit.params.length }}<template v-if="+kit.hardware.max_sash_kg"> · створка до {{ kit.hardware.max_sash_kg }} кг</template></small></div>
            <div class="btn-row"><button class="btn btn--ghost btn--sm" @click="copyKit" title="Своя комплектация на основе этой">Копия набора</button>
              <router-link to="/bases" class="btn btn--ghost btn--sm" title="К каким системам подключён набор">Системы →</router-link></div>
          </div>
          <nav class="hwk__tabs">
            <button v-for="t in TABS" :key="t.k" :title="t.about" :class="{ 'is-active': tab === t.k }" @click="tab = t.k"><span><b>{{ t.name }}</b><small>{{ t.about }}</small></span></button>
          </nav>

          <RuleSheet v-if="tab==='sheet'" :key="kit.hardware.id" :kit="kit" :order="SLOT_ORDER" :slots="SLOT_INFO" :sides="SIDES"
            :cfg="cfg" :result="res" :selected="sheetRow" :missing="missing" :error="tryError"
            @select="sheetRow=$event" @edit="editRule" @remove="removeFromSheet" @add="addToSheet" @paste="copyPart"
            @parameters="showParameters" @node="openNode" @build="tab='build'" @retry="runTry" />
          <!-- ===== Строка комплектации ===== -->
          <div v-if="tab === 'nodes' || tab === 'check'" class="hwk__cfgbar">
            
            <span><b>Комплектация:</b> {{ OPENING_NAMES[cfg.opening] }}<template v-if="cfg.opening !== 'tilt'">, петли {{ cfg.hand === 'R' ? 'справа' : 'слева' }}</template><template v-if="isDoor">, {{ cfg.dir === 'out' ? 'наружу' : 'внутрь' }}</template>, {{ cfg.w }} × {{ cfg.h }} мм, {{ kgNow }} кг
              <span v-for="c in cfgChips" :key="c" class="hwk__chip">{{ c }}</span></span>
            <button class="btn btn--ghost btn--xs" @click="tab = 'build'">изменить</button>
          </div>

          <!-- ================= СОБРАТЬ ================= -->
          <div v-if="tab === 'build'" class="hwk__build">
            <div class="hwk__steps">
              <div class="card hwk__step"><h3><span class="hwk__n">1</span> {{ isDoor ? 'Какая дверь' : 'Какое окно' }}</h3>
                <div class="hwt">
                  <button v-for="k in openings" :key="k" class="hwt__tile" :class="{ 'is-on': cfg.opening === k }" @click="cfg.opening = k">
                    <span class="hwt__l">{{ OPENING_NAMES[k] }}</span></button>
                </div>
                <div v-if="isDoor" class="hwk__row"><span class="muted small">Открывается:</span>
                  <div class="seg seg--sm"><button :class="{ 'is-active': cfg.dir !== 'out' }" @click="cfg.dir = 'in'">внутрь</button><button :class="{ 'is-active': cfg.dir === 'out' }" @click="cfg.dir = 'out'">наружу</button></div>
                  <small class="muted">условие у деталей: «dir=in» / «dir=out»</small></div>
                <div v-if="cfg.opening !== 'tilt'" class="hwk__row"><span class="muted small">Петли (вид из комнаты):</span>
                  <div class="hwt hwt--compact">
                    <button v-for="hd in ['L', 'R']" :key="hd" class="hwt__tile" :class="{ 'is-on': cfg.hand === hd }" @click="cfg.hand = hd">
                      <span class="hwt__l">{{ hd === 'L' ? 'слева' : 'справа' }}</span></button>
                  </div></div>
              </div>
              <div class="card hwk__step"><h3><span class="hwk__n">2</span> Размер створки</h3>
                <div class="hwk__dims">
                  <label class="field"><span>Ширина FFB, мм</span><input type="number" v-model.number="cfg.w" min="200" step="10"></label>
                  <label class="field"><span>Высота FFH, мм</span><input type="number" v-model.number="cfg.h" min="200" step="10"></label>
                  <label class="field"><span>Масса, кг</span><input type="number" :value="cfg.kg ?? ''" :placeholder="'≈ ' + estimateKg(cfg.w, cfg.h)" @input="cfg.kg = $event.target.value === '' ? null : +$event.target.value"></label>
                </div>
                <p class="muted small">FFB и FFH — размер створки по фальцу, там где стоит фурнитура{{ isDoor ? ' (у двери по нему выбирается длина замка-привода)' : '' }}. Массу можно не вводить: для стеклопакета 4-16-4 это примерно {{ estimateKg(cfg.w, cfg.h) }} кг.</p>
              </div>
              <div v-if="kit.params.length" class="card hwk__step"><h3><span class="hwk__n">3</span> Варианты комплектации</h3>
                <p class="muted small">«Авто» — как будет у створки, если ничего не выбирать (по умолчанию или по опции клиента).</p>
                <div v-for="p in sashParams" :key="p.code" class="hwk__var">
                  <div class="hwk__var-hd"><b>{{ short(p.name) }}</b> <small class="muted">{{ hint(p.name) }}</small></div>
                  <ParamTiles :param="p" v-model="cfg.params[p.code]" auto compact :auto-text="autoText(p)" :sku="paramSku(p.code,res?.items||[])" />
                </div>
                <details v-if="kitParams.length" class="hwk__more">
                  <summary>{{ isDoor ? 'Общие для набора' : 'Профиль, ось паза, цвет накладок' }} <small class="muted">— одни на весь набор</small></summary>
                  <div v-for="p in kitParams" :key="p.code" class="hwk__var">
                    <div class="hwk__var-hd"><b>{{ short(p.name) }}</b></div>
                    <ParamTiles :param="p" v-model="cfg.params[p.code]" auto compact :auto-text="autoText(p)" :sku="paramSku(p.code,res?.items||[])" />
                  </div>
                </details>
              </div>
              <div v-if="winOptions.length" class="card hwk__step"><h3><span class="hwk__n">{{ kit.params.length ? 4 : 3 }}</span> Что заказал клиент</h3>
                <p v-if="isDoor" class="muted small">Опции двери: доводчик — галочка «Доводчик» у изделия (код «closer»).</p>
                <div class="hwk__opts">
                  <label v-for="o in winOptions" :key="o.code" class="hwk__opt" :class="{ 'is-on': cfg.codes.includes(o.code) }">
                    <input type="checkbox" :value="o.code" v-model="cfg.codes"> {{ o.name }}</label>
                </div>
              </div>
            </div>

            <div class="hwk__result">
              <div class="card hwk__res-card">
                <div class="hwk__res-map">
                  <SashMap :w="cfg.w" :h="cfg.h" :hand="cfg.opening === 'tilt' ? 'L' : cfg.hand" :opening="cfg.opening" :parts="res?.items || []" :hover="hov" @hover="hov = $event" @pick="openNode" />
                  <p class="muted small hwk__legend">
                    <svg viewBox="0 0 12 12" class="hwk__lg"><circle cx="6" cy="6" r="4" fill="url(#hwCam)" stroke="#66707b" stroke-width=".7"/><circle cx="6" cy="6" r="1.3" fill="#9aa3ad"/></svg> цапфа
                    <svg viewBox="0 0 24 12" class="hwk__lg hwk__lg--w"><rect x="1" y="3.5" width="22" height="5" rx="2.5" fill="url(#hwSV)" stroke="#717b86" stroke-width=".6"/><rect x="8" y="1" width="8" height="10" rx="1.6" fill="url(#hwD)"/></svg> привод и тяги
                    <svg viewBox="0 0 24 12" class="hwk__lg hwk__lg--w"><rect x="1" y="1" width="22" height="4" rx="2" fill="url(#hwSV)" stroke="#717b86" stroke-width=".6"/><path d="M5 3l11 7" stroke="#8a94a0" stroke-width="2.4" stroke-linecap="round"/></svg> ножницы
                    <svg viewBox="0 0 24 12" class="hwk__lg hwk__lg--w"><rect x="1" y="2" width="22" height="8" rx="4" fill="url(#hwKn)" stroke="#66707b" stroke-width=".6"/></svg> петли</p>
                  <!-- итоги одной строкой под картой -->
                  <p class="statline hwk__sum">
                    <span title="цапф на створке; в скобках — зацепов на раме">цапф <b>{{ res?.cams ?? '—' }}</b> (зацепов {{ res?.cams_strike ?? 0 }})</span>
                    <span title="деталей всего; в скобках — саморезов">деталей <b>{{ res ? res.items.reduce((s, r) => s + +r.qty, 0) : '—' }}</b> (саморезов {{ res?.screws ?? 0 }})</span>
                    <span v-if="canCost">на створку <b :class="missing.length ? 'qc-incomplete' : 'is-ok'" role="status">{{ res ? money(res.total) : '—' }}{{ missing.length ? ' · Цена неполная' : '' }}</b></span>
                  </p>
                </div>
              </div>
              <p v-if="res?.warn" class="alert alert--error">{{ res.warn }}</p>
              <p v-for="m in missing" :key="m" class="alert alert--error">⚠ Для такого размера нет детали «{{ SLOT_INFO[m].name }}». <button class="btn btn--ghost btn--xs" @click="openNode(m)">открыть узел</button></p>
              <div class="card hwk__parts">
                <p class="muted small">Щелчок по детали — изменить её; по узлу — все его детали.</p>
                <div v-for="g in resGroups" :key="g.slot" class="hwk__pg" :class="{ 'is-hl': hov === g.slot }" @mouseenter="hov = g.slot" @mouseleave="hov = ''">
                  <div class="hwk__pg-hd" @click="openNode(g.slot)"><b>{{ SLOT_INFO[g.slot].name }}</b>
                    <small class="muted">{{ g.cams ? g.cams + ' цапф' : '' }}</small><span v-if="canCost" class="hwk__pg-sum">{{ money(g.sum) }}</span></div>
                  <div v-for="r in g.rows" :key="r.id" class="hwk__pr" @click="editById(r.id)">
                    <span class="hwk__sku">{{ r.sku || '—' }}</span><span class="hwk__pr-n">{{ r.name }}</span>
                    <span class="muted small nowrap">{{ +r.qty }} {{ r.unit || 'шт' }}{{ r.locks ? ' · ' + r.locks + ' ц.' : '' }}{{ r.mount === 'frame' ? ' · рама' : '' }}</span>
                    <span v-if="canCost" class="hwk__pr-p">{{ money(r.sum) }}</span></div>
                </div>
                <p v-if="res && !res.items.length" class="muted">Для такой комплектации деталей не подобрано.</p>
                <p v-if="!res" class="muted">Считаем…</p>
              </div>
            </div>
          </div>

          <!-- ================= УЗЛЫ ================= -->
          <div v-if="tab === 'nodes'" class="hwk__nodes">
            <div class="card hwk__nodemap">
              <SashMap :w="cfg.w" :h="cfg.h" :hand="cfg.opening === 'tilt' ? 'L' : cfg.hand" :opening="cfg.opening" :counts="nodeCounts" :selected="node" :hover="hov" :max-w="170" :max-h="210" @hover="hov = $event" @pick="node = $event" />
              <p class="muted small">Щёлкните место на створке или узел ниже. Число — сколько деталей {{ showAll ? 'в узле' : 'подходит комплектации' }}.</p>
              <div class="hwk__nodelist">
                <button v-for="s in SLOT_ORDER" :key="s" class="hwk__nl" :class="{ 'is-active': node === s, 'is-hl': hov === s, 'is-empty': !allCounts[s] }" @click="node = s" @mouseenter="hov = s" @mouseleave="hov = ''">
                  <span>{{ SLOT_INFO[s].name }}</span><small>{{ nodeCounts[s] || '' }}</small></button>
              </div>
            </div>
            <div class="card hwk__node">
              <div class="hwk__node-hd">
                
                <div><h2 class="card__title">{{ SLOT_INFO[node].name }}</h2><p class="muted small">{{ SLOT_INFO[node].about }}</p></div>
              </div>
              <div class="hwk__node-bar">
                <div class="seg seg--sm"><button :class="{ 'is-active': !showAll }" @click="showAll = false">Для этой комплектации ({{ nodeCountFit }})</button><button :class="{ 'is-active': showAll }" @click="showAll = true">Все варианты ({{ allCounts[node] || 0 }})</button></div>
                <button class="btn btn--sm" @click="newRule()">＋ Добавить деталь</button>
              </div>
              <div v-if="showAll && nodeFilters.length" class="hwk__nf">
                <span class="muted small">Показать для:</span>
                <label v-for="f in nodeFilters" :key="f.code" class="hwk__nf-s"><span>{{ f.name }}</span>
                  <select v-model="nf[f.code]"><option value="">все</option><option v-for="[k, l] in f.vals" :key="k" :value="k">{{ short(l) }}</option></select></label>
              </div>
              <p v-if="!showAll && nodeRules.length" class="muted small">Детали узла для выбранной комплектации — по порядку размеров. Зелёным — что стоит для {{ cfg.w }} × {{ cfg.h }}.</p>
              <div class="hwk__rl">
                <div v-for="it in nodeRules" :key="it.id" class="hwk__r" :class="{ 'is-now': nowIds.has(+it.id), 'is-off': !+it.active }" @click="editRule(it)">
                  <div class="hwk__r-main">
                    <small v-if="it.a_cam" class="hwk-cam">Цапфа · {{ CAMS[it.a_cam] || it.a_cam }}</small>
                    <span class="hwk__sku">{{ it.sku || '—' }}</span><span class="hwk__r-n">{{ it.name }}</span>
                    <span v-if="nowIds.has(+it.id)" class="pill pill--green">сейчас</span><span v-if="!+it.active" class="pill pill--gray">выключена</span>
                    <span v-if="canCost" class="hwk__r-p">{{ priceOf(it) }}</span>
                  </div>
                  <div class="hwk__r-meta">
                    <span v-if="SLOT_INFO[node].dim" class="hwk__bar" :title="dimName(node) + ' ' + range(rf(it), rt(it))">
                      <span class="hwk__bar-t"><i :style="barStyle(it)"></i><b v-if="cfgDim(node)" :style="{ left: Math.min(100, cfgDim(node) / dimMax * 100) + '%' }"></b></span>
                      <small>{{ dimName(node) }} {{ range(rf(it), rt(it)) }}</small></span>
                    <small v-else-if="hasRange(it.w_from, it.w_to) || hasRange(it.h_from, it.h_to)" class="muted">ширина {{ range(it.w_from, it.w_to) }} · высота {{ range(it.h_from, it.h_to) }}</small>
                    <small v-if="SLOT_INFO[node].dim === 'w' && hasRange(it.h_from, it.h_to)">высота {{ range(it.h_from, it.h_to) }} мм</small>
                    <small v-if="SLOT_INFO[node].dim === 'h' && hasRange(it.w_from, it.w_to)">ширина {{ range(it.w_from, it.w_to) }} мм</small>
                    <small v-if="hasRange(it.kg_from, it.kg_to)" class="muted">масса {{ range(it.kg_from, it.kg_to) }} кг</small>
                    <small v-if="+it.screws || +it.a_screws">саморезов на деталь {{ +it.screws || +it.a_screws }}</small>
                    <small class="muted">{{ +it.qty }} {{ it.per === 'lock' ? 'на цапфу' : 'шт' }}{{ +it.locks ? ' · цапф ' + it.locks : '' }} · {{ SIDES[it.lock_side] || it.lock_side }}{{ it.mount_on === 'frame' ? ', на раму' : '' }}</small>
                  </div>
                  <div v-if="it.opt || (it.opening && it.opening !== 'any')" class="hwk__r-cond">
                    <span v-if="it.opening && it.opening !== 'any'" class="hwk__cw">{{ it.opening.split(',').map((x) => OPENING_NAMES[x] || x).join(' / ') }}</span>
                    <span v-for="(w, i) in condWords(it.opt, kit.params, kit.options)" :key="i" class="hwk__cw" :class="{ 'is-neg': w.neg }">{{ w.text }}</span>
                  </div>
                </div>
                <p v-if="!nodeRules.length" class="muted">{{ showAll ? 'В этом узле деталей нет.' : 'Для этой комплектации в узле ничего не ставится.' }}</p>
              </div>
            </div>
          </div>

        <ParameterDesk v-if="tab === 'vars'" v-model:selection="selection" :key="kit.hardware.id" :kit="kit" :cfg="cfg" :kg="kgNow"
          :result="res" :openings="openings" :slots="SLOT_INFO" :sides="SIDES" :missing="missing" :error="tryError" :options="winOptions"
          @edit="editParam" @scope="editScope" @node="openNode" @add="addForValue" @part="editRule" @copy="copyPart" @retry="runTry" />

          <!-- ================= НОМЕНКЛАТУРА ================= -->
          <div v-if="tab === 'catalog'" class="hwk__cat">
            <div class="card hwk__groups">
              <select v-if="brandCatalogs.length > 1" v-model="cat.id">
                <option v-for="c in brandCatalogs" :key="c.id" :value="c.id">{{ c.name }}</option></select>
              <p v-else-if="brandCatalogs.length" class="small"><b>{{ brandCatalogs[0].name }}</b></p>
              <button class="hwk__grp" :class="{ 'is-active': !cat.grp }" @click="cat.grp = ''">Все товары <small>{{ catList.length }}</small></button>
              <button v-for="g in catGroups" :key="g[0]" class="hwk__grp" :class="{ 'is-active': cat.grp === g[0] }" @click="cat.grp = g[0]">{{ g[0] || 'Без группы' }} <small>{{ g[1] }}</small></button>
            </div>
            <div class="card hwk__cat-main">
              <div class="hwk__nf">
                <futur-button :gallery="true" label="ФУТУРУСС · 3D"/><input v-model="cat.q" type="search" placeholder="Артикул или название" class="hwk__cat-q">
                <div class="seg seg--sm"><button v-for="c in ['', '11', '8', 'v']" :key="c" :class="{ 'is-active': cat.cam === c }" @click="cat.cam = c">{{ CAMS[c] }}</button></div>
                <div class="seg seg--sm"><button v-for="c in ['', 'L', 'R']" :key="'h' + c" :class="{ 'is-active': cat.hand === c }" @click="cat.hand = c">{{ c || 'L и R' }}</button></div>
                <label class="check check--sm"><input type="checkbox" v-model="cat.unused"> не в наборе</label>
              </div>
              <p class="muted small">Номенклатура — все товары каталога бренда. В комплектацию товар попадает, когда его добавили деталью в узел («＋ в узел»).{{ canCost ? ' Цену можно поправить прямо в таблице.' : '' }}</p>
              <table class="table table--dense hwk__ct">
                <thead><tr><th>Товар</th><th>Для размеров</th><th class="r">Цапф</th><th v-if="canCost" class="r">Цена, ₸</th><th class="r" title="Сколько деталей набора используют товар">В наборе</th><th></th></tr></thead>
                <tbody>
                  <tr v-for="a in catRows" :key="a.id">
                    <td><div class="hwk__ct-art"><small v-if="a.cam" class="hwk-cam">Цапфа · {{ CAMS[a.cam] || a.cam }}</small>
                      <div><futur-button :sku="a.sku"/> <b>{{ a.sku }}</b><span v-if="a.hand" class="pill pill--gray hwk__tag">{{ a.hand }}</span><br><span class="small">{{ a.name }}</span><small v-if="a.grp && !cat.grp" class="muted"> · {{ a.grp }}</small></div></div></td>
                    <td class="small nowrap"><div v-if="hasRange(a.ffb_from, a.ffb_to)">ширина {{ range(a.ffb_from, a.ffb_to) }}</div><div v-if="hasRange(a.ffh_from, a.ffh_to)">высота {{ range(a.ffh_from, a.ffh_to) }}</div></td>
                    <td class="r">{{ +a.locks || '' }}</td>
                    <td v-if="canCost" class="r"><input type="number" class="hwk__price" :value="+a.price" min="0" @change="savePrice(a, $event.target.value)"></td>
                    <td class="r">{{ artUse[a.id] || '' }}</td>
                    <td><button class="btn btn--ghost btn--xs nowrap" @click="newRule(a)">＋ в узел</button></td>
                  </tr>
                </tbody>
              </table>
              <p v-if="catRows.length >= 300" class="muted small">Показаны первые 300 — уточните поиск или группу.</p>
              <p v-if="!brandCatalogs.length" class="muted">У бренда нет каталога номенклатуры.</p>
            </div>
          </div>

          <!-- ================= ПРОВЕРКА ================= -->
          <div v-if="tab === 'check'" class="card hwk__check">
            <p class="small">Проверяем все размеры створки для этой комплектации: в каждой клетке должен быть {{ isDoor ? (cfg.opening === 'door_passive' ? 'набор без обязательных узлов — пассивная створка' : 'замок (привод)') : 'привод' + (cfg.opening === 'tilt_turn' ? ' и ножницы' : '') }} — ровно по одному.</p>
            <div class="hwk__nf">
              <label class="small">Ширина от <input type="number" v-model.number="cv.w_from" class="hwk__num"> до <input type="number" v-model.number="cv.w_to" class="hwk__num"></label>
              <label class="small">Высота от <input type="number" v-model.number="cv.h_from" class="hwk__num"> до <input type="number" v-model.number="cv.h_to" class="hwk__num"></label>
              <label class="small">шаг <input type="number" v-model.number="cv.step" class="hwk__num" step="25"></label>
              <button class="btn btn--sm" :disabled="cvBusy" @click="runCoverage">{{ cvBusy ? 'Проверяем…' : 'Проверить' }}</button>
            </div>
            <template v-if="cvRes">
              <p class="small hwk__legend"><span class="hwk__sw hwk__c--ok"></span> всё на месте <span class="hwk__sw hwk__c--gap"></span> нет детали ({{ cvRes.gaps }})
                <span class="hwk__sw hwk__c--overlap"></span> две детали сразу ({{ cvRes.overlaps }})</p>
              <div class="hwk__grid-wrap">
                <table class="hwk__grid">
                  <thead><tr><th>высота ↓ ширина →</th><th v-for="w in cvRes.ws" :key="w">{{ w }}</th></tr></thead>
                  <tbody><tr v-for="h in cvRes.hs.slice().reverse()" :key="h"><th>{{ h }}</th>
                    <td v-for="w in cvRes.ws" :key="w" :class="'hwk__c--' + cell(w, h)[2]" :title="w + ' × ' + h + ': ' + cell(w, h)[3]" @click="tryCell(w, h)"></td></tr></tbody>
                </table>
              </div>
              <p class="muted small">Щелчок по клетке — собрать комплектацию этого размера. Пробелы бывают и у производителя: например, ножницы выпускаются только для определённой ширины.</p>
            </template>
          </div>
        </template>
      </section>

      <!-- ===== Редактор детали ===== -->
      <div v-if="rule" class="hwk-drawer-back" @click.self="rule = null">
        <aside class="hwk-drawer">
          <div class="hwk-drawer__hd">
            
            <div><h3 class="card__title">{{ rule.id ? 'Деталь' : 'Новая деталь' }} · {{ SLOT_INFO[slotOf(rule.slot)].name }}</h3>
              <p v-if="tab==='sheet'">Набор «{{ kit.hardware.name }}» · изменения после сохранения</p>
              <p class="muted small">{{ condSummary }}</p></div>
            <button class="doc-chip__x" @click="rule = null">✕</button>
          </div>
          <div class="hwk-drawer__body">
            <p v-if="ruleErr" class="alert alert--error">{{ ruleErr }}</p>

            <section class="hwk-st"><h4><span class="hwk__n">1</span> Что ставим</h4>
              <div v-if="rule.sku || rule.name" class="hwk-art">
                <small v-if="artNow?.cam" class="hwk-cam">Цапфа · {{ CAMS[artNow?.cam] || artNow?.cam }}</small>
                <div><b>{{ rule.sku || '—' }}</b> {{ rule.name }}
                  <small v-if="artNow" class="muted"><br>из каталога{{ hasRange(artNow.ffh_from, artNow.ffh_to) ? ' · высота ' + range(artNow.ffh_from, artNow.ffh_to) : '' }}{{ hasRange(artNow.ffb_from, artNow.ffb_to) ? ' · ширина ' + range(artNow.ffb_from, artNow.ffb_to) : '' }}{{ +artNow.locks ? ' · цапф ' + artNow.locks : '' }}{{ canCost ? ' · ' + money(artNow.price) : '' }}</small>
                  <small v-else-if="!rule.article_id" class="muted"><br>своя деталь, не из каталога</small></div>
                <button class="btn btn--ghost btn--xs" @click="pick.open = !pick.open">{{ pick.open ? 'скрыть' : 'другой товар' }}</button>
              </div>
              <div v-if="pick.open || !(rule.sku || rule.name)" class="hwk-pick">
                <div class="hwk-pick__in">
                  <select v-model="pick.catalog" @change="loadArticles(pick.catalog)"><option v-for="c in kit.catalogs" :key="c.id" :value="c.id">{{ c.name }}</option></select>
                  <input v-model="pick.q" type="search" placeholder="Найти: артикул или название">
                </div>
                <div class="hwk-pick__list">
                  <button v-for="a in pickList" :key="a.id" class="hwk-pick__row" @click="takeArticle(a)">
                    <small v-if="a.cam" class="hwk-cam">Цапфа · {{ CAMS[a.cam] || a.cam }}</small>
                    <span><b>{{ a.sku }}</b> {{ a.name }}<br><small class="muted">{{ a.grp }}{{ hasRange(a.ffh_from, a.ffh_to) ? ' · высота ' + range(a.ffh_from, a.ffh_to) : '' }}{{ hasRange(a.ffb_from, a.ffb_to) ? ' · ширина ' + range(a.ffb_from, a.ffb_to) : '' }}{{ +a.locks ? ' · цапф ' + a.locks : '' }}{{ canCost ? ' · ' + money(a.price) : '' }}</small></span></button>
                  <p v-if="pick.q && !pickList.length" class="muted small">Не найдено.</p>
                  <p v-if="!pick.q" class="muted small">Начните вводить артикул — например «{{ SLOT_SAMPLE[rule.slot] || 'PO' }}».</p>
                </div>
                <details class="hwk__more"><summary>Своя деталь без каталога</summary>
                  <div class="hwk-f2"><label class="field"><span>Артикул</span><input v-model="rule.sku"></label><label class="field"><span>Название</span><input v-model="rule.name"></label></div></details>
              </div>
            </section>

            <section class="hwk-st"><h4><span class="hwk__n">2</span> Где на створке</h4>
              <div class="hwk-where">
                <svg viewBox="0 0 120 140" class="hwk-side">
                  <rect x="2" y="2" width="116" height="136" rx="4" class="hwk-side__frame" /><rect x="14" y="14" width="92" height="112" rx="2" class="hwk-side__sash" />
                  <text x="30" y="74" class="hwk-side__t" transform="rotate(-90 30 74)">петли</text><text x="90" y="66" class="hwk-side__t" transform="rotate(90 90 66)">ручка</text>
                  <rect v-for="s in SIDE_SPOTS" :key="s[0]" :x="s[1]" :y="s[2]" :width="s[3]" :height="s[4]" rx="4" class="hwk-side__spot" :class="{ 'is-on': rule.lock_side === s[0] }" @click="rule.lock_side = s[0]"><title>{{ SIDES[s[0]] }}</title></rect>
                </svg>
                <div class="hwk-where__r">
                  <p class="small">Сторона: <b>{{ SIDES[rule.lock_side] }}</b><br><span class="muted">щёлкните место на рисунке</span></p>
                  <div class="hwt hwt--compact">
                    <button v-for="m in ['sash', 'frame']" :key="m" class="hwt__tile" :class="{ 'is-on': rule.mount_on === m }" @click="rule.mount_on = m">
                      <span class="hwt__l">{{ m === 'frame' ? 'на раму' : 'на створку' }}</span></button>
                  </div>
                  <label class="field"><span>Узел</span><select v-model="rule.slot"><option v-for="s in SLOT_ORDER" :key="s" :value="s">{{ SLOT_INFO[s].name }}</option></select></label>
                </div>
              </div>
            </section>

            <section class="hwk-st"><h4><span class="hwk__n">3</span> {{ isDoor ? 'Для какой створки двери' : 'Для какого окна' }}</h4>
              <div class="hwt hwt--compact">
                <button v-for="k in openings" :key="k" class="hwt__tile" :class="{ 'is-on': ruleOpenings.includes(k) }" @click="toggleOpening(k)">
                  <span class="hwt__l">{{ OPENING_NAMES[k] }}</span></button>
              </div>
              <p v-if="isDoor && ['drive', 'cylinder', 'handle'].includes(rule.slot)" class="muted small">Замок, цилиндр и гарнитур на пассивную створку ставятся, только если она отмечена.</p>
              <div class="hwk__row"><span class="muted small">Петли:</span>
                <div class="seg seg--sm"><button v-for="hd in ['', 'L', 'R']" :key="'hd' + hd" :class="{ 'is-active': cst.hand === hd }" @click="setHand(hd)">{{ HANDS[hd] }}</button></div></div>
            </section>

            <section class="hwk-st"><h4><span class="hwk__n">4</span> Для каких размеров <small class="muted">пусто — для любых</small></h4>
              <div class="hwk-f3">
                <span class="small">Ширина FFB</span><input type="number" v-model.number="rule.w_from" placeholder="от"><input type="number" v-model.number="rule.w_to" placeholder="до">
                <span class="small">Высота FFH</span><input type="number" v-model.number="rule.h_from" placeholder="от"><input type="number" v-model.number="rule.h_to" placeholder="до">
                <span class="small">Масса, кг</span><input type="number" v-model.number="rule.kg_from" placeholder="от"><input type="number" v-model.number="rule.kg_to" placeholder="до">
              </div>
              <button v-if="artNow" class="btn btn--ghost btn--xs" @click="takeRanges(artNow)">⇣ взять размеры и цапфы из каталога</button>
            </section>

            <section class="hwk-st"><h4><span class="hwk__n">5</span> При каком выборе <small class="muted">ничего не отмечено — всегда</small></h4>
              <div v-for="p in shownParams" :key="p.code" class="hwk__var">
                <div class="hwk__var-hd"><b>{{ short(p.name) }}</b> <small class="muted">{{ (cst.params[p.code] || []).length ? 'только при отмеченных' : 'отметьте значения' }}</small>
                  <button class="doc-chip__x" title="Убрать условие" @click="dropParam(p.code)">✕</button></div>
                <ParamTiles :param="p" multi compact :model-value="cst.params[p.code] || []" @update:model-value="setParamCond(p.code, $event)" />
              </div>
              <div v-for="(v, code) in cst.opts" :key="'o' + code" class="hwk__row hwk-optc">
                <span class="small">Опция «{{ optName(code) }}»</span>
                <div class="seg seg--sm"><button :class="{ 'is-active': v === 'yes' }" @click="setOpt(code, 'yes')">заказана</button><button :class="{ 'is-active': v === 'no' }" @click="setOpt(code, 'no')">не заказана</button></div>
                <button class="doc-chip__x" @click="setOpt(code, '')">✕</button>
              </div>
              <div v-if="cst.extra.length" class="hwk__row"><span class="small muted">Ещё:</span>
                <span v-for="(t, i) in cst.extra" :key="t" class="hwk__cw">{{ condWords(t, kit.params, kit.options)[0]?.text }} <button class="doc-chip__x" @click="dropExtra(i)">✕</button></span></div>
              <div class="hwk-add">
                <span class="muted small">Добавить условие:</span>
                <button v-for="p in hiddenParams" :key="p.code" class="hwk__chip hwk__chip--btn" @click="extraShown.push(p.code)">＋ {{ short(p.name) }}</button>
                <select v-if="freeOptions.length" class="hwk-add__opt" @change="setOpt($event.target.value, 'yes'); $event.target.value = ''">
                  <option value="">＋ опция клиента…</option><option v-for="o in freeOptions" :key="o.code" :value="o.code">{{ o.name }}</option></select>
              </div>
            </section>

            <section class="hwk-st"><h4><span class="hwk__n">6</span> Сколько</h4>
              <div class="hwk-f4">
                <label class="field"><span>Количество</span><span class="hwk-qty"><button class="btn btn--ghost btn--xs" @click="rule.qty = Math.max(0, (+rule.qty || 0) - 1)">−</button><input type="number" v-model.number="rule.qty" min="0" step="0.5"><button class="btn btn--ghost btn--xs" @click="rule.qty = (+rule.qty || 0) + 1">＋</button></span></label>
                <label class="field"><span>Считать</span><select v-model="rule.per"><option value="item">штук на створку</option><option value="lock">по одной на цапфу</option></select></label>
                <label class="field"><span>Цапф на детали</span><input type="number" v-model.number="rule.locks" min="0"></label>
                <label class="field"><span>Саморезов на шт.</span><input type="number" v-model.number="rule.screws" min="0"></label>
                <label v-if="canCost" class="field"><span>Цена, ₸ <small class="muted">0 — из каталога</small></span><input type="number" v-model.number="rule.price" min="0"></label>
              </div>
              <p v-if="rule.per === 'lock'" class="muted small">«По одной на цапфу» — для зацепов на раме: их столько, сколько цапф у привода, углов и удлинителей.</p>
              <label class="check check--sm"><input type="checkbox" v-model="rule.strike_own" :true-value="1" :false-value="0"> у цапф этой детали свой зацеп — планки на раме под них не нужны</label>
              <p v-if="canCost && !+rule.price && artNow" class="muted small">Цена берётся из каталога: {{ money(artNow.price) }}.</p>
            </section>

            <details class="hwk-st hwk__more"><summary>Ещё: длина, положение, текст условия</summary>
              <div class="hwk-f4">
                <label class="field"><span>Длина детали, мм</span><input type="number" v-model.number="rule.part_len"></label>
                <label class="field"><span>Отступ от угла, мм</span><input type="number" v-model.number="rule.part_from" title="Меньше 0 — от дальнего конца стороны. Удлинитель встаёт сцепкой к концу предыдущей детали этой стороны (привода, привода ножниц) — отступ ему нужен, только если деталей перед ним нет"></label>
                <label class="field"><span>Порядок</span><input type="number" v-model.number="rule.sort"></label>
                <label class="field"><span>Примечание</span><input v-model="rule.note"></label>
              </div>
              <p v-if="rule.slot === 'ext'" class="muted small">Удлинитель цепляется к концу предыдущей детали стороны (по «Порядку»), «2 шт» — два подряд.</p>
              <p v-if="rule.slot === 'mid_press'" class="muted small">Средний прижим ставится на стороне петель ниже ручки — посередине между ней и нижней петлёй, чтобы низ не продувало.</p>
              <label class="field"><span>Условие текстом <small class="muted">пробел — «и», «|» — «или», «!» — «нет»</small></span>
                <input v-model="rule.opt" class="hwk__mono" @input="reparse"></label>
            </details>
          </div>
          <div class="hwk-drawer__ft">
            <button class="btn" :disabled="saving" @click="saveRule">{{ saving ? 'Сохраняем…' : 'Сохранить' }}</button>
            <button class="btn btn--ghost" @click="rule = null">Отмена</button>
            <label class="check check--sm"><input type="checkbox" v-model="rule.active" :true-value="1" :false-value="0"> включена</label>
            <button v-if="rule.id" class="btn btn--ghost btn--xs" title="Копия детали — например, для другого размера" @click="dupRule">⧉ копия</button>
            <button v-if="rule.id" class="btn btn--ghost btn--xs hwk__del" @click="deleteRule">Удалить</button>
          </div>
        </aside>
      </div>

      <!-- ===== Редактор варианта ===== -->
      <div v-if="param" class="hwk-drawer-back" @click.self="param = null">
        <aside class="hwk-drawer">
          <div class="hwk-drawer__hd"><div><h3 class="card__title">{{ param.id ? 'Параметр «' + param.name + '»' : 'Новый параметр' }}</h3>
            <p>Изменения применятся ко всему набору «{{ kit.hardware.name }}» после сохранения.</p></div>
            <button class="doc-chip__x" @click="param = null">✕</button></div>
          <div class="hwk-drawer__body">
            <p v-if="ruleErr" class="alert alert--error">{{ ruleErr }}</p>
            <section v-if="param.scopeOnly" class="hwk-st">
              <label class="check"><input type="checkbox" v-model="param.per_sash" :true-value="0" :false-value="1"> Скрыть на створке в конструкторе</label>
              <p>{{ +param.per_sash ? 'Оператор сможет выбирать значение для каждой створки.' : 'Значение станет общим для набора. Условия подбора сохранятся.' }}</p>
            </section>
            <template v-else>
            <section class="hwk-st"><h4><span class="hwk__n">1</span> Название</h4>
              <input v-model="param.name" placeholder="Например: Цапфы"></section>
            <section class="hwk-st"><h4><span class="hwk__n">2</span> Значения <small class="muted">★ — по умолчанию, ⚡ — включается опцией клиента</small></h4>
              <div v-for="(v, i) in param.list" :key="i" class="hwk-val">
                
                <input v-model="v.l" placeholder="Название значения">
                <input v-model="v.k" class="hwk__num" placeholder="код" title="Короткий код латиницей или цифрами — по нему детали узнают значение">
                <button class="hwk-val__def" :class="{ 'is-on': param.def === v.k }" title="По умолчанию" @click="param.def = v.k">★</button>
                <select v-model="v.opt" title="Включать это значение, если клиент заказал опцию"><option value="">⚡ —</option>
                  <option v-for="o in optionsWithCode" :key="o.code" :value="o.code">⚡ {{ o.name }}</option></select>
                <button class="doc-chip__x" @click="param.list.splice(i, 1)">✕</button>
              </div>
              <button class="btn btn--ghost btn--xs" @click="param.list.push({ k: '', l: '', opt: '' })">＋ значение</button>
              <label class="check check--sm"><input type="checkbox" v-model="param.byCover"> выбирать по цвету накладок изделия (названия значений — как цвета)</label>
            </section>
            <section class="hwk-st"><h4><span class="hwk__n">3</span> Где выбирается</h4>
              <div class="seg"><button :class="{ 'is-active': +param.per_sash }" @click="param.per_sash = 1">на каждой створке</button><button :class="{ 'is-active': !+param.per_sash }" @click="param.per_sash = 0">один на весь набор</button></div>
              <p class="muted small">{{ +param.per_sash ? 'В конструкторе у створки появится этот выбор (или «авто»).' : 'Меняется только здесь — например, ось паза или профиль, одинаковые для всей системы.' }}</p>
            </section>
            <details class="hwk-st hwk__more" :open="!param.id"><summary>Код для условий</summary>
              <label class="field"><span>Код латиницей <small class="muted">у деталей: «код=значение»</small></span><input v-model="param.code" :disabled="!!param.id && usedBy(param.code) > 0" placeholder="например cam"></label>
              <label class="field"><span>Примечание</span><input v-model="param.note"></label>
              <label class="field"><span>Порядок</span><input type="number" v-model.number="param.sort"></label>
            </details>
            </template>
          </div>
          <div class="hwk-drawer__ft">
            <button class="btn" :disabled="saving" @click="saveParam">{{ saving ? 'Сохраняем…' : 'Сохранить' }}</button>
            <button class="btn btn--ghost" @click="param = null">Отмена</button>
            <button v-if="param.id && !param.scopeOnly" class="btn btn--ghost btn--xs hwk__del" @click="deleteParam">Удалить</button>
          </div>
        </aside>
      </div>
    </div>`,

  setup() {
    const route = useRoute();
    const router = useRouter();
    const canCost = computed(() => can('cost'));
    const CAMS = { '': 'все цапфы', 11: '11 мм', 8: '8 мм', v: 'Грибовидная' };
    const HANDS = { '': 'любые', L: 'слева', R: 'справа' };
    const list = ref([]);
    const listQ = ref('');
    const openBrand = reactive({});
    const kit = ref(null);
    const error = ref('');
    const id = computed(() => +route.params.id || 0);
    const selection = ref('');
    const sheetRow = ref(null), sheetTree = ref(window.innerWidth >= 850);
    const treeVisible = computed(() => tab.value === 'sheet' ? sheetTree.value : sideOpen.value);
    function toggleTree() {
      if (tab.value === 'sheet') sheetTree.value = !sheetTree.value;
      else toggleSide();
    }
    function showParameters(code) { selection.value = code || ''; tab.value = 'vars'; }
    function addToSheet(key) {
      node.value = slotOf(key);
      newRule();
      rule.value.opening = cfg.opening;
    }
    async function removeFromSheet(it) {
      if (saving.value || !it?.id || !confirm('Удалить правило «' + (it.sku || it.name) + '» из набора «' + kit.value.hardware.name + '»? Это затронет весь набор.')) return;
      saving.value = true;
      const before = id.value;
      try {
        await api.adminDelete('hw_items', it.id);
        if (id.value === before) await reloadKit();
      } catch (e) { error.value = e.message; }
      finally { saving.value = false; }
    }
    const tab = ref(TABS.some((t) => t.k === route.query.tab) ? route.query.tab : 'sheet');
    const node = ref(ALL_SLOT_INFO[route.query.node] ? route.query.node : 'drive');
    const hov = ref('');
    // Список наборов: открыт на широком экране, на узком — по кнопке «📁 Наборы» (запоминаем выбор)
    const sideOpen = ref((() => { try { const v = localStorage.getItem('pw.hwk.side'); return v === null ? window.innerWidth >= 1500 : v === '1'; } catch { return window.innerWidth >= 1500; } })());
    function toggleSide() { sideOpen.value = !sideOpen.value; try { localStorage.setItem('pw.hwk.side', sideOpen.value ? '1' : '0'); } catch { /* без хранилища */ } }

    // ---------- бренды и наборы ----------
    const brands = computed(() => {
      const q = listQ.value.trim().toLowerCase();
      const m = new Map();
      for (const h of list.value) {
        if (q && !(h.name + ' ' + (h.brand || '')).toLowerCase().includes(q)) continue;
        const b = h.brand || 'Без бренда';
        if (!m.has(b)) m.set(b, []);
        m.get(b).push(h);
      }
      return [...m].map(([brand, sets]) => ({ brand, sets }));
    });
    const isOpen = b => listQ.value.trim() !== '' || (openBrand[b.brand] ?? b.sets.some(h => +h.id === id.value));
    async function loadList() {
      try { list.value = (await api.hwKits()).data; } catch (e) { error.value = e.message; }
      if (!id.value && list.value.length) router.replace({ path: '/hw-kits/' + (list.value.find((h) => +h.active && +h.params) || list.value.find((h) => +h.rules) || list.value[0]).id, query: route.query });
    }
    const go = (hid) => router.push({ path: '/hw-kits/' + hid, query: { tab: tab.value } });
    watch([tab, node], () => router.replace({ query: { tab: tab.value, ...(tab.value === 'nodes' ? { node: node.value } : {}) } }));

    // ---------- комплектация (общая для всех вкладок) ----------
    const cfg = reactive({ opening: 'tilt_turn', hand: 'L', dir: 'in', w: 700, h: 1400, kg: null, params: {}, codes: [] });
    // Дверной набор: свои открывания (активная / пассивная створка), узлы и их названия
    const isDoor = computed(() => kit.value?.hardware?.kind === 'door');
    const openings = computed(() => (isDoor.value ? DOOR_OPENINGS : WINDOW_OPENINGS));
    const SLOT_INFO = computed(() => (isDoor.value ? { ...ALL_SLOT_INFO, ...DOOR_SLOT_INFO } : ALL_SLOT_INFO));
    const SLOT_ORDER = computed(() => (isDoor.value ? DOOR_SLOTS : WIN_SLOTS));
    const SLOT_SAMPLE_NOW = computed(() => (isDoor.value ? DOOR_SAMPLE : SLOT_SAMPLE));
    const kgNow = computed(() => cfg.kg ?? estimateKg(cfg.w, cfg.h));
    const sashParams = computed(() => (kit.value?.params || []).filter((p) => +p.per_sash));
    const kitParams = computed(() => (kit.value?.params || []).filter((p) => !+p.per_sash));
    const optionsWithCode = computed(() => {
      const list = (kit.value?.options || []).filter((o, i, a) => o.code && a.findIndex((x) => x.code === o.code) === i);
      return isDoor.value && !list.some((o) => o.code === 'closer') ? [...list, { code: 'closer', name: 'Доводчик', applies: 'door' }] : list;
    });
    const winOptions = computed(() => {
      const door = isDoor.value;
      // как Engine::pickOptions: «Для» — список через запятую (door, window, turn…); дверному набору — где есть door
      const fit = (o) => {
        if (!o.code) return false;
        const ap = String(o.applies ?? '').split(',').map((x) => x.trim());
        return door ? ap.includes('door') : ap.some((x) => x !== 'door');
      };
      const list = (kit.value?.options || []).filter((o, i, a) => fit(o) && a.findIndex((x) => x.code === o.code && fit(x)) === i);
      return door && !list.some((o) => o.code === 'closer') ? [...list, { code: 'closer', name: 'Доводчик (галочка у изделия)', applies: 'door' }] : list;
    });
    const res = ref(null), tryError = ref('');
    let timer = 0, seq = 0;
    async function runTry() {
      if (!kit.value || id.value !== +kit.value.hardware.id) return;
      const my = ++seq;
      tryError.value = '';
      const params = Object.fromEntries(Object.entries(cfg.params).filter(([, v]) => v));
      try {
        const r = (await api.hwKitTry(kit.value.hardware.id, { opening: cfg.opening, hand: cfg.hand, dir: cfg.dir, w: cfg.w, h: cfg.h, kg: kgNow.value, params, codes: cfg.codes })).data;
        if (my === seq) res.value = r;
      } catch (e) { if (my === seq) tryError.value = e.message; }
    }
    watch(cfg, () => { seq++;res.value=null;clearTimeout(timer); timer = setTimeout(runTry, 200); }, { deep: true });
    /** Значения вариантов, как их понял сервер (с «авто»), + открывание и петли. */
    const resolved = computed(() => ({ ...(res.value?.params || {}), opening: cfg.opening, hand: cfg.opening === 'tilt' ? '' : cfg.hand, ...(isDoor.value ? { dir: cfg.dir } : {}) }));
    function autoText(p) {
      const v = res.value?.params?.[p.code];
      return v ? short(valsObj(p.vals)[v] || v) : '';
    }
    const cfgChips = computed(() => sashParams.value.map((p) => {
      const v = resolved.value[p.code];
      return v ? short(p.name) + ': ' + short(valsObj(p.vals)[v] || v) : '';
    }).filter(Boolean));
    const nowIds = computed(() => new Set((res.value?.items || []).map((r) => +r.id)));
    const resGroups = computed(() => {
      const m = new Map();
      for (const r of res.value?.items || []) {
        const s = slotOf(r.slot);
        if (!m.has(s)) m.set(s, { slot: s, rows: [], sum: 0, cams: 0 });
        const g = m.get(s); g.rows.push(r); g.sum += +r.sum || 0; g.cams += (r.locks || 0) * (+r.qty || 0);
      }
      // сначала узлы этого вида набора, потом чужие (если такие детали в наборе есть)
      return [...SLOT_ORDER.value, ...Object.keys(ALL_SLOT_INFO).filter((s) => !SLOT_ORDER.value.includes(s))].filter((s) => m.has(s)).map((s) => m.get(s));
    });
    const missing = computed(() => {
      if (!res.value || !kit.value?.items.length) return [];
      return missingSlots(cfg.opening,kit.value.items,res.value.items);
    });

    // ---------- узлы ----------
    const showAll = ref(false);
    const nf = reactive({});
    // Как в расчёте: на пассивную створку двери замок, цилиндр, ручка и доводчик — только явно; кода «closer» у неё нет
    const fitCodes = computed(() => (cfg.opening === 'door_passive' ? cfg.codes.filter((c) => c !== 'closer') : cfg.codes));
    const fits = (it) => fitsOpening(it, cfg.opening) && evalCond(it.opt, fitCodes.value, resolved.value);
    const allCounts = computed(() => {
      const c = {};
      for (const it of kit.value?.items || []) { const s = slotOf(it.slot); c[s] = (c[s] || 0) + 1; }
      return c;
    });
    const nodeCounts = computed(() => {
      if (showAll.value) return allCounts.value;
      const c = {};
      for (const it of kit.value?.items || []) if (+it.active && fits(it)) { const s = slotOf(it.slot); c[s] = (c[s] || 0) + 1; }
      return c;
    });
    const nodeCountFit = computed(() => (kit.value?.items || []).filter((it) => slotOf(it.slot) === node.value && +it.active && fits(it)).length);
    /** Фильтры узла — варианты, которые встречаются в условиях его деталей. */
    const nodeFilters = computed(() => {
      const used = new Set();
      for (const it of kit.value?.items || []) if (slotOf(it.slot) === node.value) for (const m of String(it.opt || '').matchAll(/(?:^|[\s|])(\w+)!?=/g)) used.add(m[1]);
      return (kit.value?.params || []).filter((p) => used.has(p.code)).map((p) => ({ code: p.code, name: short(p.name), vals: vals(p.vals) }));
    });
    watch(node, () => { for (const k of Object.keys(nf)) nf[k] = ''; });
    const dimOf = (s) => SLOT_INFO.value[s]?.dim || '';
    const dimName = (s) => (dimOf(s) === 'w' ? 'ширина' : 'высота');
    const rf = (it) => (dimOf(node.value) === 'w' ? it.w_from : it.h_from);
    const rt = (it) => (dimOf(node.value) === 'w' ? it.w_to : it.h_to);
    const cfgDim = (s) => (dimOf(s) === 'w' ? cfg.w : dimOf(s) === 'h' ? cfg.h : 0);
    const nodeRules = computed(() => {
      const items = (kit.value?.items || []).filter((it) => slotOf(it.slot) === node.value).filter((it) => {
        if (!showAll.value) return +it.active && fits(it);
        for (const [code, v] of Object.entries(nf)) {
          if (!v) continue;
          // проверяем только термы с этим вариантом
          const terms = String(it.opt || '').split(/\s+/).filter((t) => new RegExp('(^|\\|)' + code + '!?=').test(t));
          if (terms.length && !evalCond(terms.join(' '), fitCodes.value, { ...resolved.value, [code]: v })) return false;
        }
        return true;
      });
      const key = (it) => +(rf(it) ?? rt(it) ?? 0);
      return items.sort((a, b) => key(a) - key(b) || String(a.sku).localeCompare(String(b.sku)) || a.id - b.id);
    });
    const dimMax = computed(() => Math.max(cfgDim(node.value) * 1.1, ...nodeRules.value.map((it) => +(rt(it) ?? rf(it) ?? 0)), 1000));
    function barStyle(it) {
      const a = +(rf(it) ?? 0), b = rt(it) == null ? dimMax.value : +rt(it);
      return { left: (a / dimMax.value * 100) + '%', width: Math.max(2, (b - a) / dimMax.value * 100) + '%' };
    }
    function openNode(s) { node.value = slotOf(s); showAll.value = false; tab.value = 'nodes'; }
    const priceOf = (it) => (+it.price ? money(it.price) : it.a_price != null ? money(it.a_price) : '');

    // ---------- товары каталогов ----------
    const artCache = reactive({}); // catalog_id → [товары]
    const artById = computed(() => { const m = {}; for (const l of Object.values(artCache)) for (const a of l) m[a.id] = a; return m; });
    async function loadArticles(cid) {
      if (!cid || artCache[cid]) return;
      try { artCache[cid] = (await api.adminList('hw_articles?catalog_id=' + cid)).data; } catch (e) { error.value = e.message; }
    }

    // ---------- редактор детали ----------
    const rule = ref(null);
    const ruleErr = ref('');
    const saving = ref(false);
    const cst = ref(parseCond('', []));
    const extraShown = ref([]);
    const pick = reactive({ open: false, catalog: 0, q: '' });
    const artNow = computed(() => (rule.value?.article_id ? artById.value[rule.value.article_id] || null : null));
    const ruleOpenings = computed(() => { const o = rule.value?.opening || ''; return !o || o === 'any' ? [...openings.value] : o.split(','); });
    const shownParams = computed(() => (kit.value?.params || []).filter((p) => (cst.value.params[p.code] || []).length || extraShown.value.includes(p.code)));
    const hiddenParams = computed(() => (kit.value?.params || []).filter((p) => !shownParams.value.includes(p)));
    const freeOptions = computed(() => optionsWithCode.value.filter((o) => !(o.code in cst.value.opts)));
    const optName = (code) => optionsWithCode.value.find((o) => o.code === code)?.name || code;
    const condSummary = computed(() => {
      if (!rule.value) return '';
      const w = condWords(rule.value.opt, kit.value.params, kit.value.options).map((x) => x.text);
      return 'Ставится ' + (w.length ? 'когда: ' + w.join('; ') : 'всегда') + '.';
    });
    function openEditor(row, catalogId = 0) {
      ruleErr.value = '';
      for (const k of Object.keys(row)) if (k.startsWith('a_')) delete row[k];
      row.hardware_id = kit.value.hardware.id;
      rule.value = row;
      cst.value = parseCond(row.opt, kit.value.params);
      extraShown.value = [];
      pick.q = ''; pick.open = false;
      const a = row.article_id ? artById.value[row.article_id] : null;
      pick.catalog = +catalogId || a?.catalog_id || brandCatalogs.value[0]?.id || kit.value.catalogs[0]?.id || 0;
      loadArticles(pick.catalog);
    }
    const editRule = (it) => openEditor({ ...it }, it.a_catalog);
    function editById(rid) { const it = kit.value.items.find((i) => +i.id === +rid); if (it) editRule(it); }
    /** Новая деталь: узел и сторона — по текущему узлу (или по товару), открывание и фильтры — по комплектации. */
    function newRule(article = null) {
      const s = article?.slot && SLOT_INFO.value[article.slot] ? article.slot : ['nodes','sheet'].includes(tab.value) ? node.value : 'drive';
      const info = SLOT_INFO.value[s];
      // дверь: замок, цилиндр, гарнитур и доводчик — на активную створку, остальное — на обе
      const opening = isDoor.value ? (['drive', 'cylinder', 'handle', 'closer'].includes(s) ? 'door' : 'door,door_passive') : cfg.opening === 'tilt' ? 'tilt' : 'any';
      const row = { ...EMPTY_RULE, slot: s, lock_side: info.side, mount_on: info.mount || 'sash', opening };
      const st = { params: {}, hand: '', opts: {}, extra: [] };
      if (tab.value === 'nodes' && showAll.value) for (const [code, v] of Object.entries(nf)) if (v) st.params[code] = [v];
      row.opt = buildCond(st, kit.value.params);
      openEditor(row, article?.catalog_id);
      if (article) takeArticle(article, true); else pick.open = true;
    }
    function dupRule() { const r = { ...rule.value }; delete r.id; r.note = ((r.note || '') + ' (копия)').trim(); openEditor(r, pick.catalog); }
    function toggleOpening(k) {
      const all = openings.value;
      let cur = ruleOpenings.value.includes(k) ? ruleOpenings.value.filter((x) => x !== k) : [...ruleOpenings.value, k];
      cur = all.filter((x) => cur.includes(x));
      if (!cur.length) return;
      // у двери «любая» не пишем: замок с «any» на пассивную створку не ставится — пусть видно явно
      rule.value.opening = cur.length === all.length && !isDoor.value ? 'any' : cur.join(',');
    }
    function syncCond() { rule.value.opt = buildCond(cst.value, kit.value.params); }
    function reparse() { cst.value = parseCond(rule.value.opt, kit.value.params); }
    function setHand(hd) { cst.value.hand = hd; syncCond(); }
    function setParamCond(code, v) { cst.value.params[code] = v; syncCond(); }
    function setOpt(code, v) { if (!code) return; if (v) cst.value.opts[code] = v; else delete cst.value.opts[code]; syncCond(); }
    function dropParam(code) { delete cst.value.params[code]; extraShown.value = extraShown.value.filter((c) => c !== code); syncCond(); }
    function dropExtra(i) { cst.value.extra.splice(i, 1); syncCond(); }
    const pickList = computed(() => {
      const q = pick.q.trim().toLowerCase();
      if (!q) return [];
      return (artCache[pick.catalog] || []).filter((a) => (a.sku + ' ' + a.name).toLowerCase().includes(q)).slice(0, 40);
    });
    function takeArticle(a, fresh = false) {
      Object.assign(rule.value, { article_id: +a.id, sku: a.sku, name: a.name, unit: a.unit || 'шт' });
      if (!rule.value.id || fresh) takeRanges(a);
      if (!rule.value.id && a.slot && SLOT_INFO.value[a.slot]) rule.value.slot = a.slot;
      if (!artCache[a.catalog_id]) artCache[a.catalog_id] = [a];
      pick.open = false; pick.q = '';
    }
    function takeRanges(a) {
      const n = (v) => (v === null || v === '' || v === undefined ? null : +v);
      Object.assign(rule.value, { w_from: n(a.ffb_from), w_to: n(a.ffb_to), h_from: n(a.ffh_from), h_to: n(a.ffh_to), locks: +a.locks || 0, screws: +a.screws || 0 });
      if (a.part_len) rule.value.part_len = +a.part_len;
      if (a.mount_on) rule.value.mount_on = a.mount_on;
      if (+a.max_kg) rule.value.kg_to = +a.max_kg;
    }
    async function reloadKit() { await Promise.all([loadKit(false), loadList()]); }
    async function saveRule() {
      if (!rule.value.sku && !rule.value.name) { ruleErr.value = 'Выберите товар или впишите название детали'; return; }
      saving.value = true; ruleErr.value = '';
      const row = { ...rule.value };
      for (const k of ['w_from', 'w_to', 'h_from', 'h_to', 'kg_from', 'kg_to', 'part_len', 'part_len2', 'part_from']) if (row[k] === '' || row[k] === undefined) row[k] = null;
      if (!row.name) row.name = row.sku;
      try {
        if (row.id) await api.adminUpdate('hw_items', row.id, row); else await api.adminCreate('hw_items', row);
        rule.value = null; saving.value = false;
      } catch (e) { saving.value = false; ruleErr.value = e.message + (e.errors && Object.keys(e.errors).length ? ': ' + Object.values(e.errors).join('; ') : ''); return; }
      await reloadKit();
    }
    async function deleteRule() {
      if (!confirm('Удалить деталь «' + (rule.value.sku || rule.value.name) + '» из набора? Можно вместо этого снять галочку «включена».')) return;
      try { await api.adminDelete('hw_items', rule.value.id); rule.value = null; await reloadKit(); } catch (e) { ruleErr.value = e.message; }
    }

    // ---------- варианты ----------
    const param = ref(null);
    const usedBy = code => (kit.value?.items || []).filter(i => referencesParam(i, code)).length;
    function autoLines(p) {
      const out = [];
      const o = valsObj(p.vals);
      for (const t of String(p.from_opt || '').split(/\s+/).filter(Boolean)) {
        const m = t.match(/^(\w+)=(.+)$/);
        if (m) out.push('Клиент заказал «' + optName(m[1]) + '» → ' + short(o[m[2]] || m[2]));
        else if (t === '@hinge_cover') out.push('Значение выбирается по цвету накладок изделия');
      }
      return out;
    }
    function addForValue(code, value) {
      newRule();
      rule.value.opening = cfg.opening;
      rule.value.opt = code + '=' + value;
      reparse();
    }
    function copyPart(item) { editRule(item); dupRule(); }
    function editScope(p) {
      ruleErr.value = '';
      param.value = { ...p, scopeOnly: true, per_sash: +p.per_sash ? 0 : 1 };
    }
    function editParam(p, append = false) {
      ruleErr.value = '';
      if (!p) { param.value = { hardware_id: kit.value.hardware.id, code: '', name: '', list: [{ k: '', l: '', opt: '' }], def: '', per_sash: 1, byCover: false, note: '', sort: (kit.value.params.length + 1) * 10 }; return; }
      const opt = {};
      for (const t of String(p.from_opt || '').split(/\s+/)) { const m = t.match(/^(\w+)=(.+)$/); if (m && !opt[m[2]]) opt[m[2]] = m[1]; }
      param.value = { ...p, list: vals(p.vals).map(([k, l]) => ({ k, l, opt: opt[k] || '' })), byCover: String(p.from_opt || '').includes('@hinge_cover') };
      if (append) param.value.list.push({ k: '', l: '', opt: '' });
    }
    async function saveParam() {
      const p = param.value;
      if (p.scopeOnly) {
        saving.value = true; ruleErr.value = '';
        try {
          const { hardware_id, code, name, vals, def, from_opt, per_sash, note, sort } = p;
          await api.adminUpdate('hw_params', p.id, { hardware_id, code, name, vals, def, from_opt, per_sash, note, sort });
          param.value = null;
          await reloadKit();
        } catch (e) { ruleErr.value = e.message; } finally { saving.value = false; }
        return;
      }
      const list2 = p.list.map((v) => ({ ...v, k: String(v.k).trim(), l: String(v.l).trim() })).filter((v) => v.k);
      if (!String(p.name).trim()) { ruleErr.value = 'Впишите название'; return; }
      if (new Set(list2.map(v => v.k)).size !== list2.length) { ruleErr.value = 'У каждого значения должен быть свой код'; return; }
      if (!list2.length) { ruleErr.value = 'Нужно хотя бы одно значение с кодом'; return; }
      const from = [...list2.filter((v) => v.opt).map((v) => v.opt + '=' + v.k), ...(p.byCover ? ['@hinge_cover'] : [])].join(' ');
      const row = { hardware_id: p.hardware_id, code: String(p.code).trim(), name: String(p.name).trim(), vals: list2.map((v) => v.k + '=' + (v.l || v.k)).join('|'),
        def: list2.some((v) => v.k === p.def) ? p.def : list2[0].k, from_opt: from, per_sash: +p.per_sash ? 1 : 0, note: p.note || '', sort: +p.sort || 0 };
      saving.value = true; ruleErr.value = '';
      try {
        if (p.id) await api.adminUpdate('hw_params', p.id, row); else await api.adminCreate('hw_params', row);
        selection.value = row.code;
        param.value = null; saving.value = false;
      } catch (e) { saving.value = false; ruleErr.value = e.message + (e.errors && Object.keys(e.errors).length ? ': ' + Object.values(e.errors).join('; ') : ''); return; }
      await reloadKit();
    }
    async function deleteParam() {
      const n = usedBy(param.value.code);
      if (!confirm('Удалить вариант «' + param.value.name + '»?' + (n ? ' Он указан у ' + n + ' деталей — их условия перестанут выполняться.' : ''))) return;
      try { await api.adminDelete('hw_params', param.value.id); param.value = null; await reloadKit(); } catch (e) { ruleErr.value = e.message; }
    }

    // ---------- номенклатура ----------
    const cat = reactive({ id: 0, grp: '', q: '', cam: '', hand: '', unused: false });
    const brandCatalogs = computed(() => (kit.value?.catalogs || []).filter((c) => +c.brand_id === +kit.value.hardware.brand_id));
    const catList = computed(() => artCache[cat.id] || []);
    const catGroups = computed(() => {
      const m = new Map();
      for (const a of catList.value) m.set(a.grp || '', (m.get(a.grp || '') || 0) + 1);
      return [...m].sort((a, b) => a[0].localeCompare(b[0], 'ru'));
    });
    const artUse = computed(() => { const m = {}; for (const i of kit.value?.items || []) if (i.article_id) m[i.article_id] = (m[i.article_id] || 0) + 1; return m; });
    const catRows = computed(() => {
      const q = cat.q.trim().toLowerCase();
      return catList.value.filter((a) => (!cat.grp || (a.grp || '') === cat.grp) && (!cat.cam || a.cam === cat.cam) && (!cat.hand || a.hand === cat.hand)
        && (!cat.unused || !artUse.value[a.id]) && (!q || (a.sku + ' ' + a.name).toLowerCase().includes(q))).slice(0, 300);
    });
    watch(() => cat.id, (v) => { cat.grp = ''; loadArticles(v); });
    const initCat = () => { if (tab.value === 'catalog' && !cat.id && brandCatalogs.value.length) cat.id = brandCatalogs.value[0].id; };
    watch(tab, initCat);
    async function savePrice(a, v) {
      try { await api.adminUpdate('hw_articles', a.id, { price: +v || 0 }); a.price = +v || 0; runTry(); } catch (e) { error.value = e.message; }
    }

    // ---------- проверка ----------
    const cv = reactive({ w_from: 300, w_to: 1600, h_from: 300, h_to: 2400, step: 100 });
    const cvRes = ref(null);
    const cvBusy = ref(false);
    async function runCoverage() {
      cvBusy.value = true;
      const params = Object.fromEntries(Object.entries(cfg.params).filter(([, v]) => v));
      try { cvRes.value = (await api.hwKitCoverage(kit.value.hardware.id, { ...cv, opening: cfg.opening, hand: cfg.hand, dir: cfg.dir, kg: kgNow.value, params, codes: cfg.codes })).data; }
      catch (e) { error.value = e.message; } finally { cvBusy.value = false; }
    }
    const cellMap = computed(() => new Map((cvRes.value?.cells || []).map((c) => [c[0] + 'x' + c[1], c])));
    const cell = (w, h) => cellMap.value.get(w + 'x' + h) || [w, h, 'ok', ''];
    function tryCell(w, h) { Object.assign(cfg, { w, h, kg: null }); tab.value = 'build'; }

    // ---------- загрузка ----------
    async function loadKit(resetCfg = true) {
      if (!id.value) { kit.value = null; return; }
      error.value = '';
      try {
        const my = id.value, k = (await api.hwKit(my)).data;
        if (id.value !== my) return; // уже открыт другой набор
        kit.value = k;
        if (resetCfg) {
          cfg.params = Object.fromEntries(k.params.map((p) => [p.code, ''])); cfg.codes = []; cvRes.value = null; cat.id = 0;
          // дверь — своё открывание и размер по умолчанию; окно — прежние
          const door = k.hardware.kind === 'door';
          if (door !== DOOR_OPENINGS.includes(cfg.opening)) Object.assign(cfg, door ? { opening: 'door', w: 900, h: 2000, kg: null } : { opening: 'tilt_turn', w: 700, h: 1400, kg: null });
          if (door) Object.assign(cv, { w_from: 600, w_to: 1200, h_from: 1400, h_to: 2400 }); else Object.assign(cv, { w_from: 300, w_to: 1600, h_from: 300, h_to: 2400 });
          if (!SLOT_ORDER.value.includes(node.value)) node.value = 'drive';
        }
      else cfg.params = Object.fromEntries(k.params.map(p => [p.code, vals(p.vals).some(([v]) => v === cfg.params[p.code]) ? cfg.params[p.code] : '']));
        initCat();
      res.value = null; // the deep cfg watcher schedules a single preview
      } catch (e) { error.value = e.message; kit.value = null; }
    }
    async function copyKit() {
      const name = prompt('Название новой комплектации (копия «' + kit.value.hardware.name + '»)', kit.value.hardware.name + ' — моя');
      if (!name) return;
      try { const r = await api.hwKitCopy(kit.value.hardware.id, { name }); await loadList(); go(r.data.id); } catch (e) { error.value = e.message; }
    }
    watch(id, () => { sheetRow.value = null; selection.value = ''; ++seq; tryError.value = ''; clearTimeout(timer); kit.value = res.value = rule.value = param.value = null; loadKit(); });
    onMounted(async () => { await loadList(); loadKit(); });

    return {
      TABS, SLOT_ORDER, SLOT_INFO, SIDES, SIDE_SPOTS, SLOT_SAMPLE: SLOT_SAMPLE_NOW, OPENING_NAMES, CAMS, paramSku, HANDS, canCost, money, short, hint, vals, range, hasRange, slotOf,
      isDoor, openings,
      condWords, estimateKg,
      list, listQ, openBrand, brands, isOpen, kit, error, tryError, id, tab, selection, node, hov, go, sideOpen, toggleSide,
      treeVisible, toggleTree, sheetRow, showParameters, addToSheet, removeFromSheet,
      cfg, kgNow, sashParams, kitParams, winOptions, optionsWithCode, res, autoText, cfgChips, nowIds, resGroups, missing,
      showAll, nf, nodeCounts, allCounts, nodeCountFit, nodeFilters, nodeRules, dimName, rf, rt, cfgDim, dimMax, barStyle, openNode, priceOf,
      rule, ruleErr, saving, cst, extraShown, pick, artNow, ruleOpenings, shownParams, hiddenParams, freeOptions, optName, condSummary,
      editRule, editById, newRule, dupRule, toggleOpening, syncCond, reparse, setHand, setParamCond, setOpt, dropParam, dropExtra,
      pickList, takeArticle, takeRanges, loadArticles, saveRule, deleteRule,
      param, usedBy, autoLines, editParam, saveParam, deleteParam, editScope, addForValue, copyPart, runTry,
      cat, catList, brandCatalogs, catGroups, catRows, artUse, savePrice,
      cv, cvRes, cvBusy, runCoverage, cell, tryCell, copyKit,
    };
  },
};
