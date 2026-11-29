import { ref, reactive, computed } from 'vue';
import { api } from '../api.js';
import { lookups } from '../lookups.js';
import { money } from '../format.js';

const ROLES = { '': '—', sku: 'Артикул', price: 'Цена', name: 'Наименование', currency: 'Валюта' };

/**
 * Прайс поставщика в любом виде (Excel .xlsx или CSV): выбрать колонки «Артикул» и «Цена»,
 * проверить «было → станет», записать отмеченные. Ищет по артикулу в номенклатуре и в каталогах фурнитуры.
 */
export default {
  name: 'PriceImport',
  emits: ['close', 'done'],
  template: `
    <div class="modal-back" @click.self="$emit('close')">
      <div class="pw-modal pim">
        <div class="pim__head"><h3 class="card__title">Прайс поставщика — загрузка цен</h3><button class="doc-chip__x" title="Закрыть" @click="$emit('close')">✕</button></div>
        <p v-if="error" class="alert alert--error">{{ error }}</p>

        <!-- 1. Файл -->
        <div v-if="!rows" class="pim__drop">
          <p>Excel (.xlsx) или CSV — как прислал поставщик. Нужны колонки с <b>артикулом</b> и <b>ценой</b>; шапку и колонки программа найдёт сама, их можно поправить.</p>
          <label class="btn">{{ busy ? 'Читаем…' : 'Выбрать файл' }}<input type="file" accept=".xlsx,.csv,.txt" hidden @change="pick" :disabled="busy"></label>
        </div>

        <template v-else-if="!res">
          <!-- 2. Колонки -->
          <p class="muted small">Файл «{{ fileName }}»: {{ rows.length }} строк. Над колонками выберите, что в них. Строка шапки — <b>{{ header + 1 }}</b>
            <button class="link-btn" @click="header = Math.max(-1, header - 1)">↑</button> <button class="link-btn" @click="header = Math.min(rows.length - 1, header + 1)">↓</button>
            (данные — со следующей).</p>
          <div class="pim__table">
            <table class="table table--dense">
              <thead><tr><th class="pim__n">#</th><th v-for="(x, j) in width" :key="j">
                <select :value="colRole(j)" @change="setRole(j, $event.target.value)" :class="{ 'is-set': colRole(j) }">
                  <option v-for="(t, k) in ROLES" :key="k" :value="k">{{ t }}</option></select></th></tr></thead>
              <tbody><tr v-for="(r, i) in rows.slice(0, 14)" :key="i" :class="{ 'pim__hdr': i === header, 'muted': i < header }">
                <td class="pim__n">{{ i + 1 }}</td><td v-for="(x, j) in width" :key="j" :class="{ 'is-set': colRole(j) }">{{ r[j] }}</td></tr></tbody>
            </table>
          </div>
          <div class="pim__opts">
            <label>Где искать<select v-model="o.where"><option value="all">номенклатура и фурнитура</option><option value="articles">только номенклатура</option><option value="hw">только каталоги фурнитуры</option></select></label>
            <label>Только позиции поставщика<select v-model="o.supplier_id"><option value="">— любые —</option><option v-for="s in lookups.suppliers" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
            <label title="Цена из прайса × коэффициент: скидка 10% — 0.9; курс ₽→₸ — 5.3">Коэффициент<input type="number" step="any" min="0" v-model.number="o.factor"></label>
            <label title="Округлить новую цену до">Округлить до<select v-model.number="o.round"><option :value="0">копеек</option><option :value="1">1 ₸</option><option :value="10">10 ₸</option><option :value="100">100 ₸</option></select></label>
          </div>
          <div class="btn-row">
            <button class="btn" :disabled="!cols.sku && cols.sku !== 0 || !cols.price && cols.price !== 0 || busy" @click="check">{{ busy ? 'Проверяем…' : 'Проверить — что изменится' }}</button>
            <button class="btn btn--ghost" @click="reset">Другой файл</button>
            <span v-if="cols.sku === undefined || cols.price === undefined" class="muted small">Выберите колонки «Артикул» и «Цена».</span>
          </div>
        </template>

        <!-- 3. Предпросмотр -->
        <template v-else-if="!done">
          <div class="kpis kpis--inline pim__kpis">
            <div class="kpi"><span>Изменится</span><b>{{ res.changes.length }}</b><small>отмечено {{ picked.size }}</small></div>
            <div class="kpi"><span>Без изменений</span><b>{{ res.same }}</b><small>цена та же</small></div>
            <div class="kpi" :class="{ 'kpi--warn': res.missing_total }"><span>Не найдено</span><b>{{ res.missing_total }}</b><small>артикулов нет в программе</small></div>
            <div v-if="res.bad.length" class="kpi kpi--warn"><span>Нет цены</span><b>{{ res.bad.length }}</b><small>строки пропущены</small></div>
          </div>
          <div class="pim__filter">
            <label class="check check--sm"><input type="checkbox" :checked="picked.size === res.changes.length" @change="all($event.target.checked)"> все</label>
            <label class="check check--sm" title="Изменение больше 30% — проверьте, нет ли ошибки (другая единица, упаковка, валюта)"><input type="checkbox" v-model="onlyBig"> только резкие (±30% и больше)</label>
            <label class="check check--sm" title="Артикул совпал не буквально (без пробелов, точек, дефисов)"><input type="checkbox" v-model="onlyLoose"> только «похожие» артикулы</label>
          </div>
          <div class="pim__table pim__table--res">
            <table class="table table--dense">
              <thead><tr><th></th><th>Артикул</th><th>Наименование</th><th>Где</th><th class="r">Было</th><th class="r">Станет</th><th class="r">±</th></tr></thead>
              <tbody><tr v-for="c in shown" :key="c.table + c.id" :class="{ 'pim__big': big(c) }">
                <td><input type="checkbox" :checked="picked.has(key(c))" @change="toggle(c)"></td>
                <td><b>{{ c.sku }}</b><small v-if="c.match === 'loose'" class="pim__loose" :title="'В прайсе: ' + c.src_sku">≈ {{ c.src_sku }}</small></td>
                <td>{{ c.name }}<small v-if="c.src_name && c.src_name !== c.name" class="muted"> · в прайсе: {{ c.src_name }}</small></td>
                <td class="small muted">{{ c.kind }}</td>
                <td class="r nowrap">{{ money(c.old) }}{{ c.old_currency === 'RUB' ? ' ₽' : '' }}</td>
                <td class="r nowrap"><b>{{ money(c.new) }}{{ c.currency === 'RUB' ? ' ₽' : '' }}</b></td>
                <td class="r nowrap" :class="pct(c) > 0 ? 'text-danger' : 'text-ok'">{{ c.old ? (pct(c) > 0 ? '+' : '') + pct(c).toFixed(0) + '%' : 'новая' }}</td></tr></tbody>
            </table>
          </div>
          <details v-if="res.missing_total" class="pim__missing"><summary>Не найдено в программе: {{ res.missing_total }}</summary>
            <p class="muted small">Таких артикулов нет в «Номенклатуре» и каталогах фурнитуры{{ o.supplier_id ? ' этого поставщика' : '' }}. Добавьте их в справочник, если нужны.</p>
            <table class="table table--dense"><tbody><tr v-for="m in res.missing.slice(0, 200)" :key="m.row + m.sku"><td class="muted">{{ m.row }}</td><td><b>{{ m.sku }}</b></td><td>{{ m.name }}</td><td class="r">{{ money(m.price) }}</td></tr></tbody></table>
          </details>
          <div class="btn-row">
            <button class="btn" :disabled="!picked.size || busy" @click="apply">{{ busy ? 'Записываем…' : 'Обновить цены (' + picked.size + ')' }}</button>
            <button class="btn btn--ghost" @click="res = null">← Колонки</button>
          </div>
        </template>

        <!-- 4. Готово -->
        <div v-else class="pim__done">
          <p>✓ Обновлено цен: <b>{{ done.updated }}</b>. Это одна запись в «Истории изменений» — там же её можно отменить целиком.</p>
          <div class="btn-row">
            <button v-if="done.audit_id && !undone" class="btn btn--ghost" @click="undoIt">↶ Отменить загрузку</button>
            <span v-if="undone" class="muted">Цены возвращены.</span>
            <button class="btn" @click="$emit('close')">Готово</button>
          </div>
        </div>
      </div>
    </div>
  `,
  setup(props, { emit }) {
    const rows = ref(null), fileName = ref(''), header = ref(-1), cols = reactive({}), error = ref(''), busy = ref(false);
    const o = reactive({ where: 'all', supplier_id: '', factor: 1, round: 0 });
    const res = ref(null), picked = ref(new Set()), onlyBig = ref(false), onlyLoose = ref(false), done = ref(null), undone = ref(false);
    const width = computed(() => Math.min(30, Math.max(0, ...(rows.value || []).slice(0, 50).map((r) => r.length))));
    const colRole = (j) => Object.keys(cols).find((k) => cols[k] === j) || '';
    function setRole(j, role) {
      for (const k of Object.keys(cols)) if (cols[k] === j) delete cols[k];
      if (role) cols[role] = j;
    }
    async function pick(ev) {
      const file = ev.target.files?.[0];
      ev.target.value = '';
      if (!file) return;
      error.value = ''; busy.value = true;
      try {
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = '';
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        const r = (await api.pricesParse({ file: btoa(bin), name: file.name })).data;
        rows.value = r.rows; fileName.value = file.name; header.value = r.header;
        for (const k of Object.keys(cols)) delete cols[k];
        Object.assign(cols, r.cols || {});
      } catch (e) { error.value = e.message; } finally { busy.value = false; }
    }
    const reset = () => { rows.value = null; res.value = null; error.value = ''; };
    const lines = () => rows.value.slice(header.value + 1).map((r, i) => ({
      row: header.value + i + 2, sku: r[cols.sku] ?? '', price: r[cols.price] ?? '',
      name: cols.name !== undefined ? r[cols.name] ?? '' : '', currency: cols.currency !== undefined ? r[cols.currency] ?? '' : '',
    })).filter((l) => String(l.sku).trim() !== '');
    const body = (extra = {}) => ({ lines: lines(), ...o, file: fileName.value, ...extra });
    async function check() {
      error.value = ''; busy.value = true;
      try {
        res.value = (await api.pricesSupplier(body())).data;
        picked.value = new Set(res.value.changes.map(key));
        onlyBig.value = false; onlyLoose.value = false;
      } catch (e) { error.value = e.message; } finally { busy.value = false; }
    }
    const key = (c) => c.table + ':' + c.id;
    const pct = (c) => (c.old ? (c.new - c.old) / c.old * 100 : 0);
    const big = (c) => c.old > 0 && Math.abs(pct(c)) >= 30;
    const shown = computed(() => (res.value?.changes || []).filter((c) => (!onlyBig.value || big(c)) && (!onlyLoose.value || c.match === 'loose')));
    const toggle = (c) => { const s = new Set(picked.value); s.has(key(c)) ? s.delete(key(c)) : s.add(key(c)); picked.value = s; };
    const all = (on) => { picked.value = new Set(on ? res.value.changes.map(key) : []); };
    async function apply() {
      if (!confirm(`Обновить цены у ${picked.value.size} позиций? Отменить можно целиком — в «Истории изменений».`)) return;
      error.value = ''; busy.value = true;
      try {
        done.value = (await api.pricesSupplier(body({ apply: true, only: [...picked.value] }))).data;
        emit('done');
      } catch (e) { error.value = e.message; } finally { busy.value = false; }
    }
    async function undoIt() {
      try { await api.undo(done.value.audit_id); undone.value = true; emit('done'); } catch (e) { error.value = e.message; }
    }
    return { ROLES, lookups, rows, fileName, header, cols, error, busy, o, res, picked, onlyBig, onlyLoose, done, undone, width, colRole, setRole, pick, reset,
      check, key, pct, big, shown, toggle, all, apply, undoIt, money };
  },
};
