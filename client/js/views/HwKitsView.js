import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { money } from '../format.js';

const TABS = { rules: 'Правила состава', params: 'Параметры набора', try: 'Примерка', coverage: 'Покрытие размеров' };
const SIDE_SHORT = { handle: 'ручка', hinge: 'петли', top: 'верх', bottom: 'низ', corner_th: '⌜ верх·ручка', corner_bh: '⌞ низ·ручка', corner_tp: '⌝ верх·петли', corner_bp: '⌟ низ·петли' };
const CAM_NAMES = { 11: '11 мм', 8: '8 мм', v: 'грибок' };

/** «k=Метка|k2=Метка2» → [[k, Метка], …] */
function parseVals(s) {
  return String(s || '').split('|').map((x) => x.trim()).filter(Boolean).map((x) => { const i = x.indexOf('='); return i > 0 ? [x.slice(0, i).trim(), x.slice(i + 1).trim()] : [x, x]; });
}
const valsObj = (s) => Object.fromEntries(parseVals(s));
/** Короткая метка значения: без пояснения в скобках / после двоеточия. */
const short = (l) => String(l || '').split(/ \(|: /)[0];

/**
 * Условие правила ↔ конструктор. Термы через пробел — «И»; «|» внутри терма — «ИЛИ».
 * В конструктор разбираются: «p=a,b» (параметр), «hand=L», «code» / «!code» (опции). Остальное — «прочие термы», сохраняются как есть.
 */
function parseCond(text, paramCodes) {
  const st = { params: {}, hand: '', opts: {}, extra: [] };
  for (const t of String(text || '').trim().split(/\s+/).filter(Boolean)) {
    let m;
    if (t.includes('|')) st.extra.push(t);
    else if ((m = t.match(/^hand=([LR])$/))) st.hand = m[1];
    else if ((m = t.match(/^(\w+)=([\w.,-]+)$/)) && paramCodes.includes(m[1]) && !st.params[m[1]]) st.params[m[1]] = m[2].split(',').filter(Boolean);
    else if ((m = t.match(/^(!?)([A-Za-z_]\w*)$/)) && !paramCodes.includes(m[2])) st.opts[m[2]] = m[1] ? 'no' : 'yes';
    else st.extra.push(t);
  }
  return st;
}
function buildCond(st) {
  const out = [];
  for (const [p, v] of Object.entries(st.params)) if (v?.length) out.push(p + '=' + v.join(','));
  if (st.hand) out.push('hand=' + st.hand);
  for (const [c, v] of Object.entries(st.opts)) if (v === 'yes') out.push(c); else if (v === 'no') out.push('!' + c);
  return [...out, ...st.extra].join(' ');
}

const EMPTY_RULE = { opening: 'tilt_turn,turn', slot: 'drive', lock_side: 'handle', mount_on: 'sash', qty: 1, per: 'item', unit: 'шт', price: 0, screws: 0, locks: 0,
  strike_own: 0, active: 1, sort: 100, sku: '', name: '', article_id: null, w_from: null, w_to: null, h_from: null, h_to: null, kg_from: null, kg_to: null,
  part_len: null, part_len2: null, part_from: null, cam_pos: '', opt: '', color_by: '', note: '' };

/**
 * «Комплектации фурнитуры» — общий конфигуратор наборов любых брендов (VHS, ФУТУРУСС…):
 * параметры набора (цапфы, петли, низ створки…), правила состава по узлам и сторонам, примерка с ценой и схемой, проверка покрытия размеров.
 */
export default {
  name: 'HwKitsView',
  template: `
    <div class="hwk">
      <aside class="card hwk__list">
        <div class="bases__hd"><b>Наборы оконной фурнитуры</b></div>
        <template v-for="g in groups" :key="g.brand">
          <div class="muted small hwk__brand">🔩 {{ g.brand }}</div>
          <button v-for="h in g.sets" :key="h.id" class="bt-sys" :class="{ 'is-active': h.id === id, 'is-off': !+h.active }" @click="go(h.id)">
            {{ h.name }} <small class="muted">{{ h.rules }} пр. · {{ h.params }} пар.</small></button>
        </template>
        <p class="muted small">Набор — это правила «какая деталь, на какую сторону, в каком диапазоне размеров, при каких параметрах». Создать новый проще всего копией готового.</p>
      </aside>

      <section class="hwk__main">
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <div v-if="!kit" class="card muted">{{ id ? 'Загружаем…' : 'Выберите набор слева.' }}</div>
        <template v-else>
          <div class="card hwk__head">
            <div>
              <h2 class="card__title">{{ kit.hardware.name }} <span class="muted small">· {{ kit.hardware.brand || 'без бренда' }}</span></h2>
              <p class="muted small">Правил: {{ kit.items.length }} (вкл. {{ kit.items.filter((i) => +i.active).length }}) · параметров: {{ kit.params.length }}
                <template v-if="+kit.hardware.max_sash_kg"> · до {{ kit.hardware.max_sash_kg }} кг</template>
                <template v-if="kit.hardware.note"> · {{ kit.hardware.note }}</template></p>
            </div>
            <div class="btn-row">
              <button class="btn btn--sm" @click="copyKit">⧉ Копия набора</button>
              <router-link to="/bases" class="btn btn--ghost btn--sm">Системы →</router-link>
            </div>
          </div>
          <div class="tabs">
            <button v-for="(l, k) in TABS" :key="k" :class="{ 'is-active': tab === k }" @click="tab = k">{{ l }}</button>
          </div>

          <!-- ======== Правила ======== -->
          <div v-if="tab === 'rules'" class="card">
            <div class="hwk__filters">
              <select v-model="f.opening"><option value="">все открывания</option><option v-for="(l, k) in kit.openings" :key="k" :value="k">{{ l }}</option></select>
              <select v-model="f.slot"><option value="">все узлы</option><option v-for="(l, k) in kit.slots" :key="k" :value="k">{{ l }}</option></select>
              <select v-model="f.param"><option value="">любые параметры</option>
                <optgroup v-for="p in kit.params" :key="p.code" :label="p.name"><option v-for="[k, l] in parseVals(p.vals)" :key="k" :value="p.code + '=' + k">{{ p.name }}: {{ l }}</option></optgroup></select>
              <input v-model="f.q" type="search" placeholder="Артикул, название, условие…">
              <label class="check check--sm"><input type="checkbox" v-model="f.off"> выключенные</label>
              <button class="btn btn--sm" @click="editRule(null)">＋ Правило</button>
            </div>
            <div v-for="g in ruleGroups" :key="g.slot" class="hwk__grp">
              <div class="hwk__grp-hd"><b>{{ kit.slots[g.slot] || 'Без узла' }}</b> <span class="muted small">{{ g.items.length }}</span>
                <button class="btn btn--ghost btn--xs" @click="editRule(null, g.slot)">＋</button></div>
              <table class="table table--dense hwk__rules">
                <thead><tr><th>Артикул</th><th>Деталь</th><th>Открывание</th><th>Сторона</th><th class="r">Кол.</th><th>Ш (FFB)</th><th>В (FFH)</th><th>Масса</th><th>Условие</th><th class="r">Цапф</th><th v-if="canCost" class="r">Цена</th><th></th></tr></thead>
                <tbody>
                  <tr v-for="it in g.items" :key="it.id" class="is-link" :class="{ 'hwk__off': !+it.active }" @click="editRule(it)">
                    <td class="nowrap"><b>{{ it.sku || '—' }}</b><span v-if="it.a_hand" class="pill pill--gray hwk__tag">{{ it.a_hand }}</span><span v-if="it.a_cam" class="pill pill--violet hwk__tag">{{ CAM_NAMES[it.a_cam] }}</span></td>
                    <td>{{ it.name }}<small v-if="it.note" class="muted"> · {{ it.note }}</small></td>
                    <td class="small">{{ openingText(it.opening) }}</td>
                    <td class="small nowrap">{{ SIDE_SHORT[it.lock_side] || it.lock_side }}<span v-if="it.mount_on === 'frame'" class="muted"> · рама</span></td>
                    <td class="r nowrap">{{ +it.qty }}{{ it.per === 'lock' ? ' / цапф.' : '' }}</td>
                    <td class="small nowrap">{{ range(it.w_from, it.w_to) }}</td>
                    <td class="small nowrap">{{ range(it.h_from, it.h_to) }}</td>
                    <td class="small nowrap">{{ range(it.kg_from, it.kg_to) }}</td>
                    <td><code v-if="it.opt" class="hwk__cond">{{ it.opt }}</code></td>
                    <td class="r">{{ +it.locks || '' }}<span v-if="+it.strike_own" class="muted" title="Свой зацеп — ответная планка не нужна">*</span></td>
                    <td v-if="canCost" class="r nowrap">{{ +it.price ? money(it.price) : (it.a_price != null ? money(it.a_price) : '') }}<small v-if="!+it.price && it.a_price != null" class="muted"> кат.</small></td>
                    <td class="nowrap" @click.stop><button class="btn btn--ghost btn--xs" title="Копия правила" @click="editRule(it, null, true)">⧉</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="!ruleGroups.length" class="muted">Ничего не найдено.</p>
          </div>

          <!-- ======== Параметры ======== -->
          <div v-if="tab === 'params'" class="card">
            <p class="muted small">Параметры — выбор комплектации: цапфы, петли, низ створки, тип привода… На створке в конструкторе выбирается значение «на створку» (или «авто» — по опции клиента / по умолчанию).
              В правилах условие пишется как <code>код=значение</code>. «Из опции»: <code>burglar=v</code> — опция клиента с кодом burglar включает значение v; <code>@hinge_cover</code> — по цвету накладок изделия.</p>
            <table class="table table--dense">
              <thead><tr><th>Код</th><th>Название</th><th>Значения</th><th>По умолч.</th><th>Из опции</th><th>На створку</th><th>Правил</th><th></th></tr></thead>
              <tbody>
                <tr v-for="p in kit.params" :key="p.id" class="is-link" @click="editParam(p)">
                  <td><code>{{ p.code }}</code></td><td><b>{{ p.name }}</b><small v-if="p.note" class="muted"> · {{ p.note }}</small></td>
                  <td class="small"><span v-for="[k, l] in parseVals(p.vals)" :key="k" class="pill pill--gray hwk__tag">{{ k }} — {{ l }}</span></td>
                  <td><code>{{ p.def }}</code></td><td class="small"><code v-if="p.from_opt">{{ p.from_opt }}</code></td>
                  <td>{{ +p.per_sash ? 'да' : 'нет (на набор)' }}</td>
                  <td class="r">{{ usedBy(p.code) }}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
            <div class="btn-row"><button class="btn btn--sm" @click="editParam(null)">＋ Параметр</button></div>
          </div>

          <!-- ======== Примерка ======== -->
          <div v-if="tab === 'try'" class="hwk__try">
            <div class="card hwk__try-in">
              <label class="field"><span>Открывание</span><select v-model="tr.opening"><option v-for="(l, k) in kit.openings" :key="k" :value="k">{{ l }}</option></select></label>
              <label v-if="tr.opening !== 'tilt'" class="field"><span>Петли (вид изнутри)</span><select v-model="tr.hand"><option value="L">слева (L)</option><option value="R">справа (R)</option></select></label>
              <div class="hwk__dims">
                <label class="field"><span>FFB, мм</span><input type="number" v-model.number="tr.w" min="100" step="10"></label>
                <label class="field"><span>FFH, мм</span><input type="number" v-model.number="tr.h" min="100" step="10"></label>
                <label class="field"><span>Масса, кг</span><input type="number" v-model.number="tr.kg" min="0" step="1"></label>
              </div>
              <label v-for="p in kit.params" :key="p.code" class="field"><span>{{ p.name }}</span>
                <select v-model="tr.params[p.code]"><option value="">авто ({{ short(valsObj(p.vals)[p.def] || p.def) }})</option><option v-for="[k, l] in parseVals(p.vals)" :key="k" :value="k">{{ l }}</option></select></label>
              <div v-if="kit.options.length" class="field"><span>Опции клиента</span>
                <label v-for="o in kit.options" :key="o.id" class="check check--sm"><input type="checkbox" :value="o.code" v-model="tr.codes"> {{ o.name }} <code class="muted">{{ o.code }}</code></label></div>
            </div>
            <div class="card hwk__try-out">
              <p v-if="trRes?.warn" class="alert alert--error">{{ trRes.warn }}</p>
              <div v-if="trRes" class="hwk__try-top">
                <svg :viewBox="scheme.vb" class="hwk__svg">
                  <rect :x="scheme.x0" :y="scheme.y0" :width="scheme.w" :height="scheme.h" class="hwk__sash" />
                  <line v-if="tr.opening !== 'tilt'" :x1="scheme.hingeX" :y1="scheme.y0" :x2="scheme.hingeX" :y2="scheme.y0 + scheme.h" class="hwk__hingeline" />
                  <g v-for="(p, i) in scheme.parts" :key="i">
                    <line :x1="p.x1" :y1="p.y1" :x2="p.x2" :y2="p.y2" class="hwk__part" :class="'hwk__part--' + p.cls"><title>{{ p.title }}</title></line>
                    <circle v-for="(c, j) in p.cams" :key="j" :cx="c[0]" :cy="c[1]" r="5" class="hwk__cam"><title>{{ p.title }}</title></circle>
                  </g>
                  <text :x="scheme.x0 + scheme.w / 2" :y="scheme.y0 + scheme.h / 2" class="hwk__svg-t">{{ tr.w }} × {{ tr.h }}</text>
                  <text :x="scheme.handleX" :y="scheme.y0 + scheme.h / 2 + 4" class="hwk__svg-h">⊸</text>
                </svg>
                <div class="hwk__sum">
                  <div><span class="muted small">Цапф</span><b>{{ trRes.cams }}</b><small class="muted"> (зацепов {{ trRes.cams_strike }})</small></div>
                  <div><span class="muted small">Саморезов</span><b>{{ trRes.screws }}</b></div>
                  <div v-if="trRes.total != null"><span class="muted small">Итого на створку</span><b>{{ money(trRes.total) }}</b></div>
                  <div class="small muted">Параметры: <span v-for="(v, k) in trRes.params" :key="k" class="pill pill--gray hwk__tag">{{ paramLabel(k, v) }}</span></div>
                </div>
              </div>
              <table v-if="trRes" class="table table--dense">
                <thead><tr><th>Узел</th><th>Артикул</th><th>Деталь</th><th>Сторона</th><th class="r">Кол.</th><th class="r">Цапф</th><th class="r">Саморезов</th><th v-if="canCost" class="r">Цена</th><th v-if="canCost" class="r">Сумма</th></tr></thead>
                <tbody>
                  <tr v-for="r in trRes.items" :key="r.id" class="is-link" @click="editRule(kit.items.find((i) => +i.id === r.id))">
                    <td class="small">{{ kit.slots[r.slot] || r.slot }}</td><td class="nowrap"><b>{{ r.sku }}</b></td><td>{{ r.name }}</td>
                    <td class="small nowrap">{{ SIDE_SHORT[r.side] }}{{ r.mount === 'frame' ? ' · рама' : '' }}</td><td class="r">{{ +r.qty }}</td>
                    <td class="r">{{ r.locks || '' }}</td><td class="r">{{ r.screws ? r.screws * r.qty : '' }}</td>
                    <td v-if="canCost" class="r">{{ money(r.price) }}</td><td v-if="canCost" class="r">{{ money(r.sum) }}</td></tr>
                </tbody>
              </table>
              <details v-if="trRes" class="hwk__why">
                <summary>Почему не вошли правила этого открывания ({{ whyRows.length }})</summary>
                <input v-model="whyQ" type="search" placeholder="Фильтр по артикулу / узлу" class="hwk__why-q">
                <table class="table table--dense">
                  <tbody><tr v-for="w in whyRows" :key="w.id" class="is-link" @click="editRule(w.it)">
                    <td class="small">{{ kit.slots[w.it.slot] || w.it.slot }}</td><td class="nowrap"><b>{{ w.it.sku }}</b></td><td class="small">{{ w.it.name }}</td><td class="small muted">{{ w.text }}</td></tr></tbody>
                </table>
              </details>
              <p v-if="!trRes" class="muted">Считаем…</p>
            </div>
          </div>

          <!-- ======== Покрытие ======== -->
          <div v-if="tab === 'coverage'" class="card">
            <p class="muted small">Сетка размеров по фальцу: в каждой клетке должен быть ровно один привод (и одни ножницы для поворотно-откидной). Красное — ничего не подобрано, жёлтое — два правила перекрываются.</p>
            <div class="hwk__filters">
              <select v-model="cv.opening"><option v-for="(l, k) in kit.openings" :key="k" :value="k">{{ l }}</option></select>
              <label class="small">FFB <input type="number" v-model.number="cv.w_from" class="hwk__num"> – <input type="number" v-model.number="cv.w_to" class="hwk__num"></label>
              <label class="small">FFH <input type="number" v-model.number="cv.h_from" class="hwk__num"> – <input type="number" v-model.number="cv.h_to" class="hwk__num"></label>
              <label class="small">шаг <input type="number" v-model.number="cv.step" class="hwk__num" step="25"></label>
              <label class="small">кг <input type="number" v-model.number="cv.kg" class="hwk__num"></label>
              <select v-for="p in kit.params.filter((x) => +x.per_sash)" :key="p.code" v-model="cv.params[p.code]" :title="p.name">
                <option value="">{{ p.name }}: авто</option><option v-for="[k, l] in parseVals(p.vals)" :key="k" :value="k">{{ p.name }}: {{ l }}</option></select>
              <button class="btn btn--sm" :disabled="cvBusy" @click="runCoverage">Проверить</button>
            </div>
            <template v-if="cvRes">
              <p class="small"><span class="pill" :class="cvRes.gaps ? 'pill--red' : 'pill--green'">пробелов: {{ cvRes.gaps }}</span>
                <span class="pill" :class="cvRes.overlaps ? 'pill--amber' : 'pill--green'">перекрытий: {{ cvRes.overlaps }}</span></p>
              <div class="hwk__grid-wrap">
                <table class="hwk__grid">
                  <thead><tr><th>FFH \\ FFB</th><th v-for="w in cvRes.ws" :key="w">{{ w }}</th></tr></thead>
                  <tbody><tr v-for="h in cvRes.hs.slice().reverse()" :key="h"><th>{{ h }}</th>
                    <td v-for="w in cvRes.ws" :key="w" :class="'hwk__c--' + cell(w, h)[2]" :title="w + '×' + h + ': ' + cell(w, h)[3]" @click="tryCell(w, h)"></td></tr></tbody>
                </table>
              </div>
              <p class="muted small">Клик по клетке — открыть её в «Примерке».</p>
            </template>
          </div>
        </template>
      </section>

      <!-- ======== Редактор правила ======== -->
      <div v-if="rule" class="modal-back" @click.self="rule = null">
        <div class="pw-modal hwk__modal">
          <div class="pim__head"><h3 class="card__title">{{ rule.id ? 'Правило #' + rule.id : 'Новое правило' }}</h3><button class="doc-chip__x" @click="rule = null">✕</button></div>
          <p v-if="ruleErr" class="alert alert--error">{{ ruleErr }}</p>

          <fieldset class="hwk__fs"><legend>Деталь</legend>
            <div class="hwk__pick">
              <select v-model="pick.catalog" @change="loadArticles"><option v-for="c in kit.catalogs" :key="c.id" :value="c.id">{{ c.name }}</option></select>
              <input v-model="pick.q" type="search" placeholder="Найти товар в каталоге: артикул или название">
            </div>
            <div v-if="pick.q && pickList.length" class="hwk__pick-list">
              <button v-for="a in pickList" :key="a.id" type="button" class="hwk__pick-row" @click="takeArticle(a)">
                <b>{{ a.sku }}</b> {{ a.name }} <small class="muted">{{ a.grp }} · FFB {{ range(a.ffb_from, a.ffb_to) }} · FFH {{ range(a.ffh_from, a.ffh_to) }}<template v-if="+a.locks"> · цапф {{ a.locks }}</template><template v-if="canCost"> · {{ money(a.price) }}</template></small></button>
            </div>
            <div class="hwk__fgrid">
              <label class="field"><span>Артикул</span><input v-model="rule.sku"></label>
              <label class="field field--wide"><span>Название</span><input v-model="rule.name"></label>
              <label class="field"><span>Товар каталога</span><span class="small">{{ rule.article_id ? '#' + rule.article_id : 'нет — цена из правила' }}
                <button v-if="rule.article_id" type="button" class="btn btn--ghost btn--xs" @click="rule.article_id = null">отвязать</button></span></label>
              <button v-if="pickedArticle" type="button" class="btn btn--ghost btn--xs" @click="takeRanges(pickedArticle)">⇣ взять диапазоны и цапфы из товара</button>
            </div>
          </fieldset>

          <fieldset class="hwk__fs"><legend>Где и сколько</legend>
            <div class="hwk__fgrid">
              <label class="field"><span>Узел</span><select v-model="rule.slot"><option v-for="(l, k) in kit.slots" :key="k" :value="k">{{ l }}</option></select></label>
              <div class="field"><span>Открывания</span>
                <div class="check-line"><label v-for="(l, k) in kit.openings" :key="k" class="check check--sm"><input type="checkbox" :checked="ruleOpenings.includes(k)" @change="toggleOpening(k, $event.target.checked)"> {{ l }}</label></div></div>
              <label class="field"><span>Сторона створки</span><select v-model="rule.lock_side"><option v-for="(l, k) in kit.sides" :key="k" :value="k">{{ l }}</option></select></label>
              <label class="field"><span>Ставится на</span><select v-model="rule.mount_on"><option value="sash">створку</option><option value="frame">раму</option></select></label>
              <label class="field"><span>Количество</span><input type="number" v-model.number="rule.qty" step="0.5" min="0"></label>
              <label class="field"><span>Считать</span><select v-model="rule.per"><option value="item">штук на створку</option><option value="lock">на каждую цапфу (зацепы)</option></select></label>
              <label class="field"><span>Цапф на детали</span><input type="number" v-model.number="rule.locks" min="0"></label>
              <label class="field"><span>Саморезов на шт.</span><input type="number" v-model.number="rule.screws" min="0"></label>
              <label class="check check--sm"><input type="checkbox" v-model="rule.strike_own" :true-value="1" :false-value="0"> цапфы со своим зацепом (не нужны ответные)</label>
              <label class="field"><span>Цена, ₸ <small class="muted">0 — из каталога</small></span><input type="number" v-model.number="rule.price" min="0"></label>
            </div>
          </fieldset>

          <fieldset class="hwk__fs"><legend>Диапазоны (пусто — без ограничения)</legend>
            <div class="hwk__fgrid hwk__fgrid--4">
              <label class="field"><span>FFB от</span><input type="number" v-model.number="rule.w_from"></label><label class="field"><span>FFB до</span><input type="number" v-model.number="rule.w_to"></label>
              <label class="field"><span>FFH от</span><input type="number" v-model.number="rule.h_from"></label><label class="field"><span>FFH до</span><input type="number" v-model.number="rule.h_to"></label>
              <label class="field"><span>Масса от, кг</span><input type="number" v-model.number="rule.kg_from"></label><label class="field"><span>Масса до, кг</span><input type="number" v-model.number="rule.kg_to"></label>
            </div>
          </fieldset>

          <fieldset class="hwk__fs"><legend>Условие</legend>
            <div class="hwk__cond-b">
              <div v-for="p in kit.params" :key="p.code" class="hwk__cond-row"><span class="small"><b>{{ p.name }}</b></span>
                <label v-for="[k, l] in parseVals(p.vals)" :key="k" class="check check--sm"><input type="checkbox" :checked="(cst.params[p.code] || []).includes(k)" @change="toggleCondParam(p.code, k, $event.target.checked)"> {{ l }}</label></div>
              <div class="hwk__cond-row"><span class="small"><b>Сторона петель</b></span>
                <select v-model="cst.hand" @change="syncCond"><option value="">любая</option><option value="L">L — петли слева</option><option value="R">R — петли справа</option></select></div>
              <div v-if="kit.options.length" class="hwk__cond-row"><span class="small"><b>Опции клиента</b></span>
                <label v-for="o in kit.options" :key="o.id" class="hwk__opt3 small">{{ o.name }}
                  <select :value="cst.opts[o.code] || ''" @change="cst.opts[o.code] = $event.target.value; syncCond()"><option value="">—</option><option value="yes">есть</option><option value="no">нет</option></select></label></div>
            </div>
            <label class="field"><span>Текст условия <small class="muted">пробел — «и», «|» — «или», «!» — «нет»: <code>cam=11,8 hinges!=hidden burglar|strong</code></small></span>
              <input v-model="rule.opt" @input="cst = parseCond(rule.opt, paramCodes)" class="hwk__cond-in"></label>
          </fieldset>

          <details class="hwk__fs"><summary>Геометрия для схемы и раскроя</summary>
            <div class="hwk__fgrid hwk__fgrid--4">
              <label class="field"><span>Длина детали, мм</span><input type="number" v-model.number="rule.part_len"></label>
              <label class="field"><span>Длина 2-го плеча</span><input type="number" v-model.number="rule.part_len2"></label>
              <label class="field"><span>Отступ от угла, мм <small class="muted">&lt; 0 — от дальнего конца</small></span><input type="number" v-model.number="rule.part_from"></label>
              <label class="field"><span>Положение цапф</span><input v-model="rule.cam_pos" placeholder="h:90 или 120,560"></label>
            </div>
          </details>
          <div class="hwk__fgrid">
            <label class="field field--wide"><span>Примечание</span><input v-model="rule.note"></label>
            <label class="field"><span>Порядок</span><input type="number" v-model.number="rule.sort"></label>
            <label class="check"><input type="checkbox" v-model="rule.active" :true-value="1" :false-value="0"> правило включено</label>
          </div>
          <div class="btn-row">
            <button class="btn" :disabled="saving" @click="saveRule">{{ saving ? 'Сохраняем…' : 'Сохранить' }}</button>
            <button class="btn btn--ghost" @click="rule = null">Отмена</button>
            <button v-if="rule.id" class="btn btn--ghost btn--danger hwk__del" @click="deleteRule">Удалить</button>
          </div>
        </div>
      </div>

      <!-- ======== Редактор параметра ======== -->
      <div v-if="param" class="modal-back" @click.self="param = null">
        <div class="pw-modal hwk__modal hwk__modal--sm">
          <div class="pim__head"><h3 class="card__title">{{ param.id ? 'Параметр «' + param.name + '»' : 'Новый параметр' }}</h3><button class="doc-chip__x" @click="param = null">✕</button></div>
          <p v-if="ruleErr" class="alert alert--error">{{ ruleErr }}</p>
          <div class="hwk__fgrid">
            <label class="field"><span>Код <small class="muted">латиница; в условиях</small></span><input v-model="param.code" :disabled="!!param.id && usedBy(param.code) > 0"></label>
            <label class="field field--wide"><span>Название</span><input v-model="param.name"></label>
          </div>
          <div class="field"><span>Значения</span>
            <div v-for="(v, i) in param.list" :key="i" class="hwk__val">
              <input v-model="v[0]" placeholder="код" class="hwk__num"><input v-model="v[1]" placeholder="название">
              <label class="check check--sm"><input type="radio" :value="v[0]" v-model="param.def"> по умолч.</label>
              <button class="btn btn--ghost btn--xs" @click="param.list.splice(i, 1)">✕</button></div>
            <button class="btn btn--ghost btn--xs" @click="param.list.push(['', ''])">＋ значение</button>
          </div>
          <label class="field"><span>Из опции клиента <small class="muted">«код_опции=значение …» или «@hinge_cover» (по цвету накладок)</small></span><input v-model="param.from_opt"></label>
          <label class="check"><input type="checkbox" v-model="param.per_sash" :true-value="1" :false-value="0"> выбирается на каждой створке (иначе — общий для набора, меняется только здесь)</label>
          <div class="hwk__fgrid">
            <label class="field field--wide"><span>Примечание</span><input v-model="param.note"></label>
            <label class="field"><span>Порядок</span><input type="number" v-model.number="param.sort"></label>
          </div>
          <div class="btn-row">
            <button class="btn" :disabled="saving" @click="saveParam">{{ saving ? 'Сохраняем…' : 'Сохранить' }}</button>
            <button class="btn btn--ghost" @click="param = null">Отмена</button>
            <button v-if="param.id" class="btn btn--ghost btn--danger hwk__del" :title="usedBy(param.code) ? 'Используется в правилах: ' + usedBy(param.code) : ''" @click="deleteParam">Удалить</button>
          </div>
        </div>
      </div>
    </div>`,

  setup() {
    const route = useRoute();
    const router = useRouter();
    const list = ref([]);
    const kit = ref(null);
    const error = ref('');
    const tab = ref('rules');
    const id = computed(() => +route.params.id || 0);
    const canCost = computed(() => can('cost'));

    const groups = computed(() => {
      const m = new Map();
      for (const h of list.value) { const b = h.brand || 'Без бренда'; if (!m.has(b)) m.set(b, []); m.get(b).push(h); }
      return [...m].map(([brand, sets]) => ({ brand, sets }));
    });
    const paramCodes = computed(() => (kit.value?.params || []).map((p) => p.code));

    async function loadList() {
      try { list.value = (await api.hwKits()).data; } catch (e) { error.value = e.message; }
      if (!id.value && list.value.length) router.replace('/hw-kits/' + (list.value.find((h) => +h.active && +h.rules) || list.value[0]).id);
    }
    async function loadKit() {
      if (!id.value) { kit.value = null; return; }
      error.value = '';
      try {
        kit.value = (await api.hwKit(id.value)).data;
        for (const p of kit.value.params) if (!(p.code in tr.params)) tr.params[p.code] = '';
        for (const p of kit.value.params) if (!(p.code in cv.params)) cv.params[p.code] = '';
        if (!pick.catalog || !kit.value.catalogs.some((c) => c.id === pick.catalog)) { pick.catalog = kit.value.catalogs[0]?.id || 0; articles.value = []; }
        if (tab.value === 'try') runTry();
      } catch (e) { error.value = e.message; kit.value = null; }
    }
    const go = (hid) => router.push('/hw-kits/' + hid);

    // ----- правила -----
    const f = reactive({ opening: '', slot: '', param: '', q: '', off: true });
    const openingText = (o) => (!o || o === 'any' ? 'любое' : o.split(',').map((x) => ({ tilt_turn: 'ПО', turn: 'П', tilt: 'О' })[x.trim()] || x).join(' + '));
    const range = (a, b) => (a == null && b == null ? '' : (a ?? '…') + '–' + (b ?? '…'));
    const ruleGroups = computed(() => {
      if (!kit.value) return [];
      const q = f.q.trim().toLowerCase();
      const [fp, fv] = f.param ? f.param.split('=') : [];
      const rows = kit.value.items.filter((i) => {
        if (!f.off && !+i.active) return false;
        if (f.slot && (i.slot || 'extra') !== f.slot) return false;
        if (f.opening && !(i.opening === 'any' || !i.opening || i.opening.split(',').includes(f.opening))) return false;
        if (fp) { const st = parseCond(i.opt, paramCodes.value); if (st.params[fp] && !st.params[fp].includes(fv)) return false; }
        if (q && !((i.sku || '') + ' ' + i.name + ' ' + (i.opt || '') + ' ' + (i.note || '')).toLowerCase().includes(q)) return false;
        return true;
      });
      const order = Object.keys(kit.value.slots);
      const m = new Map(order.map((s) => [s, []]));
      for (const r of rows) { const s = m.has(r.slot) ? r.slot : 'extra'; m.get(s).push(r); }
      return [...m].filter(([, items]) => items.length).map(([slot, items]) => ({ slot, items }));
    });

    const rule = ref(null);
    const ruleErr = ref('');
    const saving = ref(false);
    const cst = ref(parseCond('', []));
    const ruleOpenings = computed(() => { const o = rule.value?.opening || ''; return !o || o === 'any' ? Object.keys(kit.value.openings) : o.split(','); });
    function editRule(it, slot = null, dup = false) {
      if (!it && !kit.value) return;
      ruleErr.value = '';
      const base = it ? { ...it } : { ...EMPTY_RULE, slot: slot || f.slot || 'drive', opening: f.opening || EMPTY_RULE.opening };
      for (const k of Object.keys(base)) if (k.startsWith('a_')) delete base[k];
      if (dup) { delete base.id; base.note = (base.note ? base.note + ' ' : '') + '(копия)'; }
      base.hardware_id = kit.value.hardware.id;
      rule.value = base;
      cst.value = parseCond(base.opt, paramCodes.value);
      pick.q = '';
      if (base.article_id && it?.a_catalog) pick.catalog = +it.a_catalog;
      if (pick.catalog) loadArticles();
    }
    function toggleOpening(k, on) {
      const all = Object.keys(kit.value.openings);
      let cur = ruleOpenings.value.filter((x) => x !== k);
      if (on) cur.push(k);
      cur = all.filter((x) => cur.includes(x));
      rule.value.opening = cur.length === all.length ? 'any' : cur.join(',');
    }
    function syncCond() { rule.value.opt = buildCond(cst.value); }
    function toggleCondParam(code, v, on) {
      const cur = (cst.value.params[code] || []).filter((x) => x !== v);
      if (on) cur.push(v);
      const p = kit.value.params.find((x) => x.code === code);
      const all = parseVals(p.vals).map((x) => x[0]);
      cst.value.params[code] = all.filter((x) => cur.includes(x));
      if (cst.value.params[code].length === all.length) cst.value.params[code] = [];
      syncCond();
    }
    async function saveRule() {
      if (!rule.value.opening) { ruleErr.value = 'Отметьте хотя бы одно открывание'; return; }
      saving.value = true; ruleErr.value = '';
      const row = { ...rule.value };
      for (const k of ['w_from', 'w_to', 'h_from', 'h_to', 'kg_from', 'kg_to', 'part_len', 'part_len2', 'part_from']) if (row[k] === '' || row[k] === undefined) row[k] = null;
      try {
        if (row.id) await api.adminUpdate('hw_items', row.id, row); else await api.adminCreate('hw_items', row);
        rule.value = null;
        await Promise.all([loadKit(), loadList()]);
      } catch (e) { ruleErr.value = e.message; } finally { saving.value = false; }
    }
    async function deleteRule() {
      if (!confirm('Удалить правило «' + (rule.value.sku || rule.value.name) + '»? Можно вместо этого выключить его.')) return;
      try { await api.adminDelete('hw_items', rule.value.id); rule.value = null; await Promise.all([loadKit(), loadList()]); } catch (e) { ruleErr.value = e.message; }
    }

    // ----- подбор товара из каталога -----
    const pick = reactive({ catalog: 0, q: '' });
    const articles = ref([]);
    let loadedCat = 0;
    async function loadArticles() {
      if (!pick.catalog || loadedCat === pick.catalog) return;
      try { articles.value = (await api.adminList('hw_articles?catalog_id=' + pick.catalog)).data; loadedCat = pick.catalog; } catch (e) { ruleErr.value = e.message; }
    }
    const pickList = computed(() => {
      const q = pick.q.trim().toLowerCase();
      if (!q) return [];
      return articles.value.filter((a) => (a.sku + ' ' + a.name).toLowerCase().includes(q)).slice(0, 40);
    });
    const pickedArticle = computed(() => (rule.value?.article_id ? articles.value.find((a) => +a.id === +rule.value.article_id) : null));
    function takeArticle(a) {
      Object.assign(rule.value, { article_id: +a.id, sku: a.sku, name: a.name, unit: a.unit || 'шт' });
      if (!rule.value.id) takeRanges(a);
      pick.q = '';
    }
    function takeRanges(a) {
      const n = (v) => (v === null || v === '' || v === undefined ? null : +v);
      Object.assign(rule.value, { w_from: n(a.ffb_from), w_to: n(a.ffb_to), h_from: n(a.ffh_from), h_to: n(a.ffh_to), locks: +a.locks || 0, screws: +a.screws || 0 });
      if (a.part_len) rule.value.part_len = +a.part_len;
      if (a.mount_on) rule.value.mount_on = a.mount_on;
      if (+a.max_kg && !rule.value.kg_to) rule.value.kg_to = +a.max_kg;
    }

    // ----- параметры -----
    const param = ref(null);
    const usedBy = (code) => (kit.value?.items || []).filter((i) => new RegExp('(^|[\\s|])!?' + code + '!?=').test(i.opt || '')).length;
    function editParam(p) {
      ruleErr.value = '';
      param.value = p ? { ...p, list: parseVals(p.vals) } : { hardware_id: kit.value.hardware.id, code: '', name: '', list: [['', '']], def: '', from_opt: '', per_sash: 1, note: '', sort: (kit.value.params.length + 1) * 10 };
    }
    async function saveParam() {
      const p = param.value;
      const list2 = p.list.map(([k, l]) => [String(k).trim(), String(l).trim()]).filter(([k]) => k);
      if (!list2.length) { ruleErr.value = 'Нужно хотя бы одно значение'; return; }
      const row = { hardware_id: p.hardware_id, code: p.code.trim(), name: p.name.trim(), vals: list2.map(([k, l]) => k + '=' + (l || k)).join('|'),
        def: list2.some(([k]) => k === p.def) ? p.def : list2[0][0], from_opt: p.from_opt || '', per_sash: p.per_sash ? 1 : 0, note: p.note || '', sort: +p.sort || 0 };
      saving.value = true; ruleErr.value = '';
      try {
        if (p.id) await api.adminUpdate('hw_params', p.id, row); else await api.adminCreate('hw_params', row);
        param.value = null;
        await Promise.all([loadKit(), loadList()]);
      } catch (e) { ruleErr.value = e.message; } finally { saving.value = false; }
    }
    async function deleteParam() {
      const n = usedBy(param.value.code);
      if (!confirm('Удалить параметр «' + param.value.name + '»?' + (n ? ' Он используется в ' + n + ' правилах — их условия перестанут выполняться.' : ''))) return;
      try { await api.adminDelete('hw_params', param.value.id); param.value = null; await Promise.all([loadKit(), loadList()]); } catch (e) { ruleErr.value = e.message; }
    }

    // ----- примерка -----
    const tr = reactive({ opening: 'tilt_turn', hand: 'L', w: 700, h: 1400, kg: 40, params: {}, codes: [] });
    const trRes = ref(null);
    const whyQ = ref('');
    let trTimer = 0;
    async function runTry() {
      if (!kit.value) return;
      const params = Object.fromEntries(Object.entries(tr.params).filter(([, v]) => v));
      try { trRes.value = (await api.hwKitTry(kit.value.hardware.id, { opening: tr.opening, hand: tr.hand, w: tr.w, h: tr.h, kg: tr.kg, params, codes: tr.codes })).data; }
      catch (e) { error.value = e.message; }
    }
    watch(tr, () => { clearTimeout(trTimer); trTimer = setTimeout(runTry, 250); }, { deep: true });
    watch(tab, (t) => { if (t === 'try' && !trRes.value) runTry(); });
    const WHY = { off: 'выключено', opening: 'другое открывание', w: 'ширина вне диапазона', h: 'высота вне диапазона', kg: 'масса вне диапазона', cond: 'условие не выполнено', removed: 'убрано вручную' };
    const whyRows = computed(() => {
      if (!trRes.value || !kit.value) return [];
      const q = whyQ.value.trim().toLowerCase();
      const byId = new Map(kit.value.items.map((i) => [+i.id, i]));
      return Object.entries(trRes.value.why || {}).map(([k, v]) => {
        const it = byId.get(+k);
        const why = typeof v === 'string' ? v : (v?.reason || v?.[0] || '');
        return it && why && why !== 'off' && why !== 'opening' ? { id: +k, it, text: (WHY[why] || why) + (why === 'cond' && it.opt ? ': ' + it.opt : '') } : null;
      }).filter((x) => x && (!q || ((x.it.sku || '') + ' ' + x.it.name + ' ' + (kit.value.slots[x.it.slot] || '')).toLowerCase().includes(q)));
    });
    function paramLabel(k, v) {
      if (k === 'hand') return v ? 'петли ' + v : 'фрамуга';
      if (k === 'opening') return kit.value.openings[v] || v;
      const p = kit.value.params.find((x) => x.code === k);
      return p ? p.name.split(' (')[0] + ': ' + short(valsObj(p.vals)[v] || v) : k + '=' + v;
    }
    /** Схема створки изнутри: детали по сторонам с длиной и отступом, цапфы — точками. */
    const scheme = computed(() => {
      const W = Math.max(100, +tr.w || 0), H = Math.max(100, +tr.h || 0);
      const k = 300 / Math.max(W, H);
      const w = W * k, h = H * k, x0 = 30, y0 = 20;
      const hingeLeft = tr.hand !== 'R';
      const parts = [];
      const per = { handle: 0, hinge: 0, top: 0, bottom: 0 };
      const sideOf = (s) => (s.startsWith('corner_') ? (s[7] === 't' ? 'top' : 'bottom') : s);
      for (const r of trRes.value?.items || []) {
        if (r.slot === 'handle' || r.slot === 'cover' || r.slot === 'striker' || r.mount === 'frame') continue;
        const side = sideOf(r.side);
        if (!(side in per)) continue;
        const vert = side === 'handle' || side === 'hinge';
        const sideLen = vert ? H : W;
        let len = Math.min(sideLen, +r.part_len || (r.slot.startsWith('hinge') ? 60 : 120));
        let from = r.part_from == null ? null : +r.part_from;
        if (from == null) {
          if (r.side.startsWith('corner_')) from = 0;
          else if (r.slot === 'drive' || r.slot === 'aux_drive') from = Math.max(0, (sideLen - len) / 2);
          else if (r.slot === 'hinge_top') from = sideLen - len;
          else if (r.slot === 'hinge_bottom') from = 0;
          else { from = per[side]; }
        } else if (from < 0) from = sideLen - len + from;
        per[side] = Math.min(sideLen, Math.max(per[side], from + len));
        const off = 7 + (parts.filter((p) => p.side === side).length % 3) * 5;
        const isLeft = (side === 'hinge') === hingeLeft;
        let x1, y1, x2, y2;
        if (vert) { const x = isLeft ? x0 + off : x0 + w - off; y1 = y0 + h - from * k; y2 = y0 + h - (from + len) * k; x1 = x2 = x; }
        else { const y = side === 'top' ? y0 + off : y0 + h - off; const dir = hingeLeft ? 1 : -1; const start = hingeLeft ? x0 : x0 + w;
          x1 = start + dir * from * k; x2 = start + dir * (from + len) * k; y1 = y2 = y; }
        const cams = [];
        const qty = Math.max(1, Math.round(+r.qty || 1));
        if (r.locks) for (let q = 0; q < qty; q++) for (let i = 0; i < r.locks; i++) { const t = (i + 0.5) / r.locks; cams.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]); }
        const cls = r.slot.startsWith('hinge') || r.slot === 'mid_press' ? 'hinge' : r.slot === 'scissors' || r.slot === 'scissors_drive' ? 'sc' : r.slot === 'drive' ? 'drive' : 'other';
        parts.push({ side, x1, y1, x2, y2, cams, cls, title: r.sku + ' — ' + r.name + (r.locks ? ' · цапф ' + r.locks : '') });
      }
      return { vb: '0 0 ' + (w + 60) + ' ' + (h + 40), x0, y0, w, h, parts, hingeX: hingeLeft ? x0 : x0 + w, handleX: hingeLeft ? x0 + w - 22 : x0 + 10 };
    });

    // ----- покрытие -----
    const cv = reactive({ opening: 'tilt_turn', w_from: 300, w_to: 1600, h_from: 300, h_to: 2400, step: 100, kg: 40, params: {} });
    const cvRes = ref(null);
    const cvBusy = ref(false);
    async function runCoverage() {
      cvBusy.value = true;
      const params = Object.fromEntries(Object.entries(cv.params).filter(([, v]) => v));
      try { cvRes.value = (await api.hwKitCoverage(kit.value.hardware.id, { ...cv, params, hand: 'L' })).data; } catch (e) { error.value = e.message; } finally { cvBusy.value = false; }
    }
    const cellMap = computed(() => new Map((cvRes.value?.cells || []).map((c) => [c[0] + 'x' + c[1], c])));
    const cell = (w, h) => cellMap.value.get(w + 'x' + h) || [w, h, 'ok', ''];
    function tryCell(w, h) {
      Object.assign(tr, { opening: cv.opening, w, h, kg: cv.kg });
      for (const [k, v] of Object.entries(cv.params)) tr.params[k] = v;
      tab.value = 'try';
    }

    async function copyKit() {
      const name = prompt('Название копии набора', kit.value.hardware.name + ' (копия)');
      if (!name) return;
      try { const r = await api.hwKitCopy(kit.value.hardware.id, { name }); await loadList(); go(r.data.id); } catch (e) { error.value = e.message; }
    }

    watch(id, () => { trRes.value = null; cvRes.value = null; loadKit(); });
    onMounted(async () => { await loadList(); loadKit(); });

    return { TABS, SIDE_SHORT, CAM_NAMES, list, groups, kit, error, tab, id, canCost, go, money, parseVals, valsObj, short, parseCond, paramCodes,
      f, openingText, range, ruleGroups, rule, ruleErr, saving, cst, ruleOpenings, editRule, toggleOpening, syncCond, toggleCondParam, saveRule, deleteRule,
      pick, pickList, pickedArticle, loadArticles, takeArticle, takeRanges,
      param, usedBy, editParam, saveParam, deleteParam,
      tr, trRes, whyQ, whyRows, paramLabel, scheme, cv, cvRes, cvBusy, runCoverage, cell, tryCell, copyKit };
  },
};
