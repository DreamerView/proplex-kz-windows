import { ref, reactive, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { reinfSvg, inertia, fits, SHAPES } from '../section.js';

/** Толщины стенки, которые можно включить у сечения. */
const STD_T = [1.0, 1.1, 1.2, 1.4, 1.5, 1.8, 2.0];
const ROLES = [{ v: 'frame', t: 'Р', name: 'рама' }, { v: 'sash', t: 'С', name: 'створка' }, { v: 'mullion', t: 'И', name: 'импост' }];
const SHAPE_SHORT = { U: 'П', box: 'Тр', C: 'С', L: 'Уг', hat: 'Ω', strip: 'Пл' };
const tKey = (t) => (+t).toFixed(2);
const tTxt = (t) => (+t).toFixed(1).replace('.', ',');

/**
 * Армирование одной таблицей: строки — сечения по размеру (форма + стороны), столбцы — профили всех систем
 * (бренд → система → рама / створка / импост). Галочка — сечение подходит к профилю; армирование в системах
 * заполняется само (сервер, ReinfCatalog::syncSystems). У сечения — толщины 1,0…2,0 мм со своими ценами.
 */
export default {
  name: 'ReinfMatrix',
  template: `
    <div class="rm">
      <p class="muted small rm__hint">
        Строка — сечение армирования по размеру, столбцы — профили систем: <b>Р</b> рама, <b>С</b> створка, <b>И</b> импост.
        Галочка — сечение подходит к профилю: оно само появится в системе со всеми включёнными толщинами.
        Толщина по умолчанию — рама и створка {{ tTxt(defT.frame) }}, импост {{ tTxt(defT.mullion) }} мм
        (<router-link to="/rules/calc">Параметры расчёта</router-link>), в конструкторе её можно поменять.
        <span class="rm__bad" title="Сечение по размерам больше камеры профиля — проверьте, войдёт ли">!</span> — сечение по размерам больше камеры профиля (размеры камеры — в «Номенклатуре», колонки «Камера»): проверьте, войдёт ли.
        <span class="rm__cnt">2</span> над столбцом — у профиля несколько сечений.
      </p>
      <div class="rm__bar">
        <span class="muted small">Бренды:</span>
        <button v-for="b in brands" :key="b" type="button" class="chip" :class="{ 'is-on': shownBrands.has(b) }" @click="toggleBrand(b)">{{ b }}</button>
        <label class="check check--sm"><input type="checkbox" v-model="showOff"> выключенные системы</label>
        <input class="rm__search" v-model="q" placeholder="поиск: 23×31 или 207">
      </div>
      <p v-if="error" class="text-danger small">{{ error }}</p>
      <div v-if="notice" class="rm__notice">
        <span>ℹ {{ notice }}</span><button type="button" class="icon-btn icon-btn--xs" @click="notice = ''">✕</button>
      </div>
      <div class="rm__wrap">
        <table class="rm__table">
          <thead>
            <tr>
              <th class="rm__sticky rm__sec" rowspan="3">Сечение</th>
              <th class="rm__sticky2 rm__th-t" rowspan="3">Толщины стенки, мм</th>
              <th v-for="b in colBrands" :key="b.name" :colspan="b.systems.length * 3" class="rm__brand">{{ b.name }}</th>
            </tr>
            <tr>
              <template v-for="b in colBrands" :key="b.name">
                <th v-for="sy in b.systems" :key="sy.id" colspan="3" class="rm__sys" :class="{ 'is-off': sy.active == 0 }" :title="sy.name">{{ short(sy) }}</th>
              </template>
            </tr>
            <tr>
              <template v-for="b in colBrands" :key="b.name">
                <template v-for="sy in b.systems" :key="sy.id">
                  <th v-for="r in ROLES" :key="r.v" class="rm__role" :class="{ 'rm__first': r.v === 'frame' }" :title="sy.name + ' — ' + r.name + (prof(sy.id, r.v) ? ': ' + prof(sy.id, r.v).sku : ' (нет профиля)') + (fitCount(prof(sy.id, r.v)) > 1 ? ' · сечений: ' + fitCount(prof(sy.id, r.v)) : '')">{{ r.t }}<i v-if="fitCount(prof(sy.id, r.v)) > 1" class="rm__cnt">{{ fitCount(prof(sy.id, r.v)) }}</i></th>
                </template>
              </template>
            </tr>
          </thead>
          <tbody>
            <template v-for="g in shownSizes" :key="g.key">
              <tr :class="{ 'is-open': open === g.key }">
                <td class="rm__sticky rm__sec" @click="open = open === g.key ? null : g.key" title="Цены и данные толщин">
                  <span class="rm__pic" v-html="reinfSvg(g.rows[0], 30)"></span>
                  <span class="rm__name"><b>{{ g.label }}</b><small v-if="g.code !== g.label">{{ g.code }}</small></span>
                  <span class="rm__arr">{{ open === g.key ? '▾' : '▸' }}</span>
                </td>
                <td class="rm__sticky2 rm__ts">
                  <button v-for="t in tList(g)" :key="t" type="button" class="rm__t" :class="tClass(g, t)" :title="tTitle(g, t)" @click="toggleT(g, t)">{{ tTxt(t) }}</button>
                </td>
                <template v-for="b in colBrands" :key="b.name">
                  <template v-for="sy in b.systems" :key="sy.id">
                    <td v-for="r in ROLES" :key="r.v" class="rm__cell" :class="cellClass(g, sy, r.v)" :title="cellTitle(g, sy, r)">
                      <input v-if="prof(sy.id, r.v)" type="checkbox" :checked="g.fit.has(prof(sy.id, r.v).id)" @change="toggleFit(g, prof(sy.id, r.v).id, $event.target.checked)">
                      <button v-if="prof(sy.id, r.v) && g.fit.has(prof(sy.id, r.v).id) && !chamberOk(g, prof(sy.id, r.v))" type="button" class="rm__bad rm__bad--btn"
                              :title="cellTitle(g, sy, r) + ' — нажмите, чтобы подтвердить: этот металл подходит'" @click="confirmFit(g, prof(sy.id, r.v), sy, true)">!</button>
                      <button v-else-if="prof(sy.id, r.v) && g.fit.has(prof(sy.id, r.v).id) && g.ok.has(+prof(sy.id, r.v).id) && !sizeFits(g, prof(sy.id, r.v))" type="button" class="rm__ok"
                              title="Подтверждено вручную: металл подходит к профилю, хотя по размерам камеры не проходит. Нажмите, чтобы снять подтверждение" @click="confirmFit(g, prof(sy.id, r.v), sy, false)">✓</button>
                    </td>
                  </template>
                </template>
              </tr>
              <tr v-if="open === g.key" class="rm__detail">
                <td :colspan="2 + colCount" class="rm__detail-td">
                  <div class="rm__det">
                    <div class="rm__det-head">
                      <label>Артикул <input :value="g.code" @change="renameCode(g, $event.target.value)" placeholder="207, 604…"></label>
                      <span class="muted small">Форма и стороны: {{ shapeName(g.shape) }} {{ g.dims }}</span>
                      <button type="button" class="btn btn--ghost btn--xs rm__del" @click="removeSize(g)">Удалить сечение</button>
                    </div>
                    <table class="rm__tt">
                      <thead><tr><th>Стенка</th><th>Вкл</th><th>Цена за м</th><th>Валюта</th><th>кг/м</th><th>J, см⁴</th><th>Код поставщика</th><th>Хлыст, мм</th></tr></thead>
                      <tbody>
                        <tr v-for="c in g.rows" :key="c.id" :class="{ 'is-off': c.active == 0 }">
                          <td><b>{{ tTxt(c.thickness_mm) }} мм</b></td>
                          <td><input type="checkbox" :checked="c.active == 1" @change="save(c, { active: $event.target.checked ? 1 : 0 })"></td>
                          <td><input type="number" step="10" :value="c.price" :class="{ 'is-bad': !(+c.price > 0) }" @change="save(c, { price: $event.target.value })"></td>
                          <td><select :value="c.currency || 'KZT'" @change="save(c, { currency: $event.target.value })" class="rm__cur">
                            <option value="KZT">₸ тенге</option><option value="RUB">₽ рубли</option></select>
                            <span v-if="c.currency === 'RUB' && rate > 0" class="muted small"> ≈ {{ Math.round(c.price * rate) }} ₸</span></td>
                          <td><input type="number" step="0.01" :value="c.weight_kg_m" @change="save(c, { weight_kg_m: $event.target.value || null })"></td>
                          <td><input type="number" step="0.01" :value="c.j_cm4" :placeholder="jCalc(c)" @change="save(c, { j_cm4: $event.target.value || null })" title="Пусто — по сечению (серым). Из каталога поставщика — впишите"></td>
                          <td><input :value="c.sku" @change="save(c, { sku: $event.target.value })"></td>
                          <td><input type="number" step="100" :value="c.whip_len" @change="save(c, { whip_len: $event.target.value || null })"></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>
            </template>
            <tr v-if="!shownSizes.length"><td :colspan="2 + colCount" class="muted empty">Нет сечений</td></tr>
          </tbody>
        </table>
      </div>
      <div class="rm__add">
        <b>+ Сечение</b>
        <select v-model="add.shape"><option v-for="s in SHAPES" :key="s.v" :value="s.v">{{ s.t }}</option></select>
        <input v-model="add.dims" :placeholder="shapeHint(add.shape)" class="rm__add-dims">
        <input v-model="add.code" placeholder="артикул (не обязательно)" class="rm__add-code">
        <select v-model.number="add.t"><option v-for="t in STD_T" :key="t" :value="t">{{ tTxt(t) }} мм</option></select>
        <input type="number" v-model.number="add.price" placeholder="цена за м" class="rm__add-price">
        <button type="button" class="btn btn--sm" :disabled="!add.dims" @click="addSize">Добавить</button>
        <span v-if="dup" class="text-danger small">такое сечение уже есть: {{ dup.label }}</span>
      </div>
    </div>
  `,
  setup() {
    const rows = ref([]);
    const articles = ref([]);
    const systems = ref([]);
    const suppliers = ref([]);
    const defT = reactive({ frame: 1.5, sash: 1.5, mullion: 2.0 });
    const error = ref('');
    const rate = ref(0);
    const open = ref(null);
    const q = ref('');
    const showOff = ref(false);
    const shownBrands = ref(new Set());
    const add = reactive({ shape: 'U', dims: '', code: '', t: 1.5, price: null });

    async function load() {
      try {
        const [c, a, s, sup, set] = await Promise.all([api.adminList('reinf_catalog'), api.adminList('articles'), api.adminList('systems'),
          api.adminList('suppliers'), api.adminList('settings')]);
        rows.value = c.data;
        articles.value = a.data;
        systems.value = s.data;
        suppliers.value = sup.data;
        for (const r of set.data) {
          if (r.skey === 'rate_rub') rate.value = +String(r.value).replace(',', '.') || 0;
          const k = { reinf_t_frame: 'frame', reinf_t_sash: 'sash', reinf_t_mullion: 'mullion' }[r.skey];
          if (k) defT[k] = +r.value || defT[k];
        }
        if (!shownBrands.value.size) shownBrands.value = new Set(systems.value.filter((x) => x.active == 1).map((x) => x.brand || 'Прочие'));
      } catch (e) { error.value = e.message; }
    }
    onMounted(load);

    const normDims = (d) => String(d || '').replace(/\s/g, '').replace(/[xх*]/g, '×').replace(/\./g, ',');
    const labelOf = (shape, dims) => `${SHAPE_SHORT[shape] || shape} ${dims}`;
    /** Сечения: строки каталога, сгруппированные по форме и сторонам. */
    const sizes = computed(() => {
      const m = new Map();
      for (const c of rows.value) {
        const key = c.shape + '|' + normDims(c.dims);
        if (!m.has(key)) m.set(key, { key, shape: c.shape, dims: normDims(c.dims), label: labelOf(c.shape, normDims(c.dims)), code: c.code, rows: [] });
        m.get(key).rows.push(c);
      }
      return [...m.values()].map((g) => {
        g.rows.sort((x, y) => +x.thickness_mm - +y.thickness_mm);
        const head = g.rows.find((r) => r.fit_profiles) || g.rows[0];
        g.fit = new Set(String(head.fit_profiles || '').split(',').map((v) => +v).filter(Boolean));
        // Профили, к которым металл подтверждён вручную (размер камеры не проходит, но металл ставится)
        g.ok = new Set(g.rows.flatMap((r) => String(r.fit_ok || '').split(',')).map((v) => +v).filter(Boolean));
        return g;
      }).sort((x, y) => (y.fit.size > 0) - (x.fit.size > 0) || x.label.localeCompare(y.label, 'ru', { numeric: true }));
    });
    const shownSizes = computed(() => {
      const s = q.value.trim().toLowerCase().replace(/[xх*]/g, '×');
      return s ? sizes.value.filter((g) => (g.label + ' ' + g.code + ' ' + g.rows.map((r) => r.sku).join(' ')).toLowerCase().includes(s)) : sizes.value;
    });

    const brands = computed(() => [...new Set(systems.value.map((x) => x.brand || 'Прочие'))]);
    const colBrands = computed(() => {
      const out = new Map();
      for (const sy of systems.value) {
        const b = sy.brand || 'Прочие';
        if (!shownBrands.value.has(b) || (!showOff.value && sy.active != 1)) continue;
        if (!out.has(b)) out.set(b, { name: b, systems: [] });
        out.get(b).systems.push(sy);
      }
      return [...out.values()];
    });
    const colCount = computed(() => colBrands.value.reduce((n, b) => n + b.systems.length * 3, 0));
    function toggleBrand(b) {
      const s = new Set(shownBrands.value);
      s.has(b) ? s.delete(b) : s.add(b);
      shownBrands.value = s;
    }
    const short = (sy) => sy.name.replace(sy.brand || '', '').replace(/^[\s-]+/, '').trim() || sy.name;
    /** Профиль роли в системе — первый включённый (как в расчёте). */
    const profMap = computed(() => {
      const m = {};
      for (const a of articles.value) {
        if (a.system_id == null || a.active != 1 || !['frame', 'sash', 'mullion'].includes(a.role)) continue;
        (m[a.system_id] ??= {})[a.role] ??= a;
      }
      return m;
    });
    const prof = (sysId, role) => profMap.value[sysId]?.[role] || null;
    const sizeFits = (g, p) => fits({ shape: g.shape, dims: g.dims, thickness_mm: g.rows[0].thickness_mm }, p)[0];
    const chamberOk = (g, p) => sizeFits(g, p) || g.ok.has(+p.id);
    /** «!» → подтвердить вручную, что металл подходит к профилю (или снять подтверждение). Хранится у всех толщин сечения. */
    function confirmFit(g, p, sy, on) {
      const [, why] = fits({ shape: g.shape, dims: g.dims, thickness_mm: g.rows[0].thickness_mm }, p);
      if (on && !confirm(`${g.label} → ${sy.name}, профиль ${p.sku}: ${why}.` + '\n' + 'Подтвердить, что этот металл подходит и должен стоять? Знак «!» уберётся.')) return;
      const ids = new Set(g.ok);
      on ? ids.add(+p.id) : ids.delete(+p.id);
      g.ok = ids;
      const v = [...ids].join(',') || null;
      run(async () => { for (const c of g.rows) await api.adminUpdate('reinf_catalog', c.id, { fit_ok: v }); });
    }
    const cellClass = (g, sy, role) => {
      const p = prof(sy.id, role);
      return { 'rm__first': role === 'frame', 'is-none': !p, 'is-on': p && g.fit.has(p.id), 'is-warn': p && g.fit.has(p.id) && !chamberOk(g, p) };
    };
    const cellTitle = (g, sy, r) => {
      const p = prof(sy.id, r.v);
      if (!p) return `${sy.name}: нет профиля «${r.name}»`;
      const [ok, why] = fits({ shape: g.shape, dims: g.dims, thickness_mm: g.rows[0].thickness_mm }, p);
      return `${g.label} → ${sy.name}, ${r.name} ${p.sku}` + (ok ? '' : ` · ${why}`);
    };

    // ----- Толщины -----
    const tList = (g) => [...new Set([...STD_T.map(tKey), ...g.rows.map((r) => tKey(r.thickness_mm))])].map(Number).sort((a, b) => a - b);
    const rowOf = (g, t) => g.rows.find((r) => tKey(r.thickness_mm) === tKey(t));
    const tClass = (g, t) => {
      const r = rowOf(g, t);
      return { 'is-on': r && r.active == 1, 'is-nop': r && r.active == 1 && !(+r.price > 0), 'is-def': Object.values(defT).some((d) => tKey(d) === tKey(t)) };
    };
    const tTitle = (g, t) => {
      const r = rowOf(g, t);
      if (!r || r.active != 1) return `Включить стенку ${tTxt(t)} мм`;
      return `${tTxt(t)} мм · ${+r.price > 0 ? r.price + (r.currency === 'RUB' ? ' ₽' : ' ₸') + ' за м' : 'нет цены'} · J ${String(jOf(r)).replace('.', ',')} см⁴ — нажмите, чтобы выключить`;
    };
    const jOf = (c) => (+c.j_cm4 > 0 ? +c.j_cm4 : (inertia(c.shape, c.dims, +c.thickness_mm || 1.5)?.[0] ?? '—'));
    const jCalc = (c) => { const j = inertia(c.shape, c.dims, +c.thickness_mm || 1.5); return j ? '≈ ' + String(j[0]).replace('.', ',') : '—'; };

    async function run(fn) {
      error.value = '';
      try { await fn(); } catch (e) { error.value = e.message; }
      await load();
    }
    function toggleT(g, t) {
      const r = rowOf(g, t);
      if (r) return run(() => api.adminUpdate('reinf_catalog', r.id, { active: r.active == 1 ? 0 : 1 }));
      // Новая толщина: цена и масса — пропорционально ближайшей толщине (проверьте цену)
      const near = [...g.rows].sort((x, y) => Math.abs(+x.thickness_mm - t) - Math.abs(+y.thickness_mm - t))[0];
      const k = t / (+near.thickness_mm || t);
      const base = String(near.sku || g.code).replace(/-\d+$/, '');
      return run(() => api.adminCreate('reinf_catalog', {
        code: g.code, sku: `${base}-${String(t.toFixed(1)).replace('.', '')}`, shape: g.shape, dims: g.dims, thickness_mm: t,
        weight_kg_m: near.weight_kg_m ? +(near.weight_kg_m * k).toFixed(3) : null, price: near.price ? Math.round(near.price * k) : 0,
        supplier_id: near.supplier_id, whip_len: near.whip_len, currency: near.currency || 'KZT', fit_profiles: [...g.fit].join(',') || null, active: 1,
      }));
    }

    // ----- Галочки «подходит» -----
    /** Сколько сечений отмечено у профиля. */
    const fitCount = (p) => (p ? sizes.value.filter((x) => x.fit.has(+p.id)).length : 0);
    const notice = ref('');
    function toggleFit(g, pid, on) {
      const ids = new Set(g.fit);
      on ? ids.add(pid) : ids.delete(pid);
      g.fit = ids; // сразу на экране
      if (on) {
        const p = articles.value.find((a) => +a.id === +pid);
        const list = sizes.value.filter((x) => x.fit.has(+pid));
        if (p && list.length > 1) {
          const sy = systems.value.find((x) => +x.id === +p.system_id);
          notice.value = `У профиля «${p.name}» (${sy?.name || ''}) теперь ${list.length} сечения армирования: ${list.map((x) => x.code).join(', ')}. ` +
            'В расчёте по умолчанию берётся подходящее по толщине и жёсткости; в конструкторе можно выбрать нужное. Если одно лишнее — снимите галочку.';
        }
      }
      return run(() => api.adminUpdate('reinf_catalog', g.rows[0].id, { fit_profiles: [...ids].join(',') || null }));
    }

    // ----- Данные толщин, артикул, удаление -----
    const save = (c, patch) => run(() => api.adminUpdate('reinf_catalog', c.id, patch));
    const renameCode = (g, code) => run(async () => { for (const c of g.rows) await api.adminUpdate('reinf_catalog', c.id, { code: code.trim() || g.label }); });
    async function removeSize(g) {
      if (!confirm(`Удалить сечение ${g.label} со всеми толщинами? Из систем оно тоже уберётся.`)) return;
      await run(async () => { for (const c of g.rows) await api.adminDelete('reinf_catalog', c.id); });
    }
    const dup = computed(() => (add.dims ? sizes.value.find((g) => g.shape === add.shape && g.dims === normDims(add.dims)) : null));
    function addSize() {
      if (dup.value) return;
      const dims = normDims(add.dims);
      const code = add.code.trim() || labelOf(add.shape, dims);
      return run(async () => {
        await api.adminCreate('reinf_catalog', { code, sku: add.code.trim() || code, shape: add.shape, dims, thickness_mm: add.t, price: add.price || 0, whip_len: 6000, active: 1 });
        Object.assign(add, { dims: '', code: '', price: null });
      });
    }
    const shapeName = (s) => SHAPES.find((x) => x.v === s)?.t || s;
    const shapeHint = (s) => SHAPES.find((x) => x.v === s)?.hint || 'стороны через ×';

    return {
      fitCount, notice, STD_T, ROLES, SHAPES, rows, error, open, q, showOff, shownBrands, brands, colBrands, colCount, toggleBrand, short, prof, defT,
      shownSizes, sizes, chamberOk, sizeFits, confirmFit, cellClass, cellTitle, tList, tClass, tTitle, tTxt, toggleT, toggleFit, save, renameCode, removeSize,
      add, addSize, dup, rate, shapeName, shapeHint, suppliers, jCalc, reinfSvg,
    };
  },
};
