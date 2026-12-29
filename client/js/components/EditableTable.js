import FuturButton from './FuturButton.js';
import { ref, nextTick, watch, computed } from 'vue';
import { api } from '../api.js';
import { val } from '../val.js';

/**
 * Редактируемая таблица справочника: каждое поле сохраняется при выходе из него.
 * cols: [{ f: 'поле', label, type: text|int|num|bool|color|select|label|textarea, w, options: [{v, t}] | () => [...] }]
 */
export default {
  components:{FuturButton},
  directives: { val },
  name: 'EditableTable',
  props: {
    table: { type: String, required: true },
    reviewCount: {type:Number,default:0},
    limitField: { type: String, default: '' },
    cols: { type: Array, required: true },
    filter: { type: Function, default: null },
    defaults: { type: Object, default: () => ({}) },
    readonly: { type: Boolean, default: false },
    /** Только правка значений: без добавления, удаления и групповых переключателей. */
    editOnly: { type: Boolean, default: false },
    query: { type: String, default: '' },
    /** Поле группировки: строки идут блоками с заголовком, в каждом — «включить/выключить все» и «+ добавить». */
    groupBy: { type: String, default: '' },
    groups: { type: Array, default: () => [] },
    /** Группы свёрнуты по умолчанию — разворачиваются щелчком по заголовку. */
    collapsible: { type: Boolean, default: false },
    /** Подписи групп: значение поля → название. */
    groupLabels: { type: Object, default: () => ({}) },
    /** Порядок строк внутри группы. */
    rowSort: { type: Function, default: null },
  },
  emits: ['changed'],
  template: `
    <div ref="editorRoot">
      <p v-if="limitField && reviewed && !visible.length" class="alert alert--error">Запись не найдена. Обновите расчёт и повторите переход.</p>
      <p v-if="limitField && visible.length" class="review-note">
        <strong>{{table==='sash_limits' && visible[0].system_id==null?'Общее правило для всех систем без своего ограничения':'Предел из расчёта'}}</strong>
        Изменения сохраняются при выходе из поля. Сверьте предел с каталогом производителя.
      </p>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <!-- Последняя правка: можно отменить (вернуть как было) -->
      <div v-if="undoBar" class="et-undo">✓ {{ undoBar.text }}<button type="button" class="et-undo__btn" @click="undo">↶ Отменить</button><button type="button" class="et-undo__x" @click="undoBar = null">×</button></div>
      <div v-if="hasMore || collapsible" class="et-tools">
        <label v-if="hasMore" class="check check--sm"><input type="checkbox" v-model="showMore"> все колонки</label>
        <template v-if="collapsible && groupBy">
          <button class="btn btn--ghost btn--xs" @click="expandAll(true)">развернуть все</button>
          <button class="btn btn--ghost btn--xs" @click="expandAll(false)">свернуть все</button>
        </template>
      </div>
    <p v-if="reviewCount && reviewed && visible.length < reviewCount" class="alert alert--error">Не найдено позиций: {{reviewCount-visible.length}}. Пересчитайте изделие и откройте ссылку заново.</p>
      <div class="table-wrap">
        <table class="table table--dense table--edit table--fit" :style="{'--et-min':minWidth+'px'}">
          <colgroup>
            <col v-for="c in shownCols" :key="c.f" :style="{ width: colPct(c) + '%' }">
            <col v-if="!readonly && !editOnly" style="width: 26px">
          </colgroup>
          <thead><tr>
            <th v-for="c in shownCols" :key="c.f" :class="{ 'is-left': isLeft(c) }" :title="(c.hint || '') || c.label">{{ c.label }}<span v-if="c.hint" class="hint-dot">?</span></th>
            <th v-if="!readonly && !editOnly"></th>
          </tr></thead>
          <tbody v-for="grp in grouped" :key="grp.name">
            <tr v-if="groupBy" class="group-row">
              <td :colspan="shownCols.length + (readonly || editOnly ? 0 : 1)">
                <div class="group-row__in" :class="{ 'is-click': collapsible }" @click="collapsible && toggleGrp(grp.name)">
                  <span v-if="collapsible" class="group-row__arr">{{ isShut(grp.name) ? '▸' : '▾' }}</span>
                  <b>{{ groupLabels[grp.name] || grp.name }}</b>
                  <span class="muted small">{{ grp.rows.length }} шт<template v-if="hasActive"> · включено {{ grp.rows.filter((r) => r.active != 0).length }}</template></span>
                  <span v-if="collapsible && grp.subs" class="group-row__subs">{{ grp.subs }}</span>
                  <span class="group-row__tools" v-if="!readonly && !editOnly" @click.stop>
                    <template v-if="hasActive"><button class="btn btn--ghost btn--xs" @click="setAll(grp.rows, 1)">включить все</button>
                    <button class="btn btn--ghost btn--xs" @click="setAll(grp.rows, 0)">выключить все</button></template>
                    <button class="btn btn--ghost btn--xs" @click="add({ [groupBy]: grp.name })">+ добавить</button>
                  </span>
                </div>
              </td>
            </tr>
            <tr v-for="row in (collapsible && isShut(grp.name) ? [] : grp.rows)" :key="row.id" :class="{ 'review-hit':reviewCount, 'is-saved': savedId === row.id, 'is-off': row.active == 0 }">
              <td v-for="c in shownCols" :key="c.f" :class="[reviewCount && reviewCell(row,c.f)?.tone, { 'limit-focus':limitField===c.f, 'is-wide': c.type === 'text' && (c.w || 80) >= 180, 'is-left': isLeft(c) }]">
              <small v-if="reviewCount && reviewCell(row,c.f)" class="review-caption">{{reviewCell(row,c.f).label}}</small>
                <futur-button v-if="table==='hw_articles' && c.f==='name'" :sku="row.sku"/>
                <span v-if="c.type === 'label'" class="cell-label-text">{{ row[c.f] }}</span>
                <span v-else-if="c.type === 'render'" class="cell-render" :class="{ 'is-click': c.click }" :title="c.title ? c.title(row) : ''" v-html="c.render(row)" @click="c.click && c.click(row)"></span>
                <label v-else-if="c.type === 'bool'" class="switch">
                  <input type="checkbox" :checked="row[c.f] == 1" @change="save(row, c.f, $event.target.checked ? 1 : 0)"><span></span>
                </label>
                <select v-else-if="c.type === 'select'" :value="c.get ? c.get(row) : (row[c.f] ?? '')"
                        @change="c.set ? c.set(row, $event.target.value, save) : save(row, c.f, $event.target.value === '' ? null : $event.target.value)">
                  <option v-if="c.empty !== undefined" value="">{{ c.empty }}</option>
                  <option v-for="o in opts(c, row)" :key="o.v" :value="o.v">{{ o.t }}</option>
                </select>
                <input v-else-if="c.type === 'color'" type="color" :value="row[c.f]" @change="save(row, c.f, $event.target.value)">
                <textarea v-else-if="c.type === 'textarea'" rows="2" v-val="row[c.f]" @change="save(row, c.f, $event.target.value)"></textarea>
                <textarea v-else-if="isLong(c)" rows="1" class="et-long" v-val="row[c.f]" :title="row[c.f]" :placeholder="c.placeholder || ''"
                          @keydown.enter.prevent="$event.target.blur()" @change="save(row, c.f, oneLine($event.target.value))"></textarea>
                <input v-else :type="c.type === 'text' ? 'text' : 'number'" :step="c.type === 'int' ? 1 : 'any'" v-val="row[c.f]"
                       :placeholder="(typeof c.placeholder === 'function' ? c.placeholder(row) : c.placeholder) || ''" @change="save(row, c.f, $event.target.value)">
              </td>
              <td v-if="!readonly && !editOnly"><button class="icon-btn icon-btn--danger" title="Удалить" @click="remove(row)">✕</button></td>
            </tr>
          </tbody>
          <tbody v-if="!visible.length"><tr><td :colspan="shownCols.length + 1" class="muted empty">Нет записей</td></tr></tbody>
        </table>
      </div>
      <div v-if="!readonly && !editOnly" class="btn-row" style="margin-top: 10px">
        <button class="btn btn--ghost btn--sm" @click="add()">+ Добавить строку</button>
      </div>
    </div>
  `,
  setup(props, { emit }) {
    const rows = ref([]);
    const reviewed=ref(false);
    function reviewCell(row,f){
      const missing=label=>({tone:'review-missing',label});
      const check=label=>({tone:'review-verify',label});
      if(f==='data_status' && row[f]!=='ok')return check('Подтвердить после сверки');
      if(f==='sku' && !String(row.sku||'').trim())return missing('Уточнить код');
      if(f==='unit' && !String(row.unit||'').trim())return missing('Указать ед.');
      if(f==='price'){
        if(!(Number(row.price)>0))return missing('Уточнить цену');
        if(+row.price===1000 && /^Временная цена/.test(row.data_source||''))return check('Временная цена');
      }
      if(f==='kg_to' && !row.kg_to && ['turn','tilt_turn'].includes(row.opening))return check('Сверить нагрузку');
      if(f==='sku' && row.data_status==='est')return check('Сверить код');
    }
    const visible = ref([]);
    const error = ref('');
    const savedId = ref(null);

    const editorRoot=ref(null);
    const refresh = () => (visible.value = props.filter ? rows.value.filter(props.filter) : rows.value);
    watch([visible,()=>props.limitField],async()=>{
      if(!props.limitField || !visible.value.length)return;
      await nextTick();
      editorRoot.value?.querySelector('.limit-focus')?.scrollIntoView({block:'center',inline:'center'});
    });

    async function load() {
      error.value = '';
      try {
        rows.value = (await api.adminList(props.table + (props.query ? `?${props.query}` : ''))).data;
      refresh(); reviewed.value=true;
      } catch (e) {
        error.value = e.message;
      }
    }
    watch(() => [props.table, props.query], load, { immediate: true });
    watch(() => props.filter, refresh);

    const opts = (c, row) => (typeof c.options === 'function' ? c.options(row) : c.options || []);
    // errors бывает пустым объектом (ошибка не по полям: 409 «запись используется», 403…) — тогда текст ошибки
    const errText = (e) => (e.errors && Object.values(e.errors).join('; ')) || e.message;

    // ----- Отмена последней правки (журнал изменений на сервере) -----
    const undoBar = ref(null);
    let undoTimer = null;
    function offerUndo(id, text) {
      if (!id) return;
      clearTimeout(undoTimer);
      undoBar.value = { id, text };
      undoTimer = setTimeout(() => (undoBar.value = null), 12000);
    }
    async function undo() {
      const u = undoBar.value;
      if (!u) return;
      undoBar.value = null;
      try {
        await api.undo(u.id);
        await load();
        emit('changed');
      } catch (e) {
        error.value = errText(e);
      }
    }
    const colLabel = (f) => props.cols.find((c) => c.f === f)?.label || f;

    async function save(row, field, value) {
      error.value = '';
      // Поля, от которых меняется расчёт (вид, роль, «в массе»…) — с подтверждением
      const col = props.cols.find((c) => c.f === field);
      if (col?.confirm && String(row[field] ?? '') !== String(value ?? '')) {
        const text = typeof col.confirm === 'function' ? col.confirm(row, value) : col.confirm;
        if (!confirm(text)) { await load(); return; }
      }
      try {
        const res = await api.adminUpdate(props.table, row.id, { [field]: value });
        const data = res.data;
        offerUndo(res.audit_id, `${colLabel(field)}: «${row.sku || row.name || row.code || '#' + row.id}» сохранено`);
        Object.assign(row, data);
        savedId.value = row.id;
        setTimeout(() => (savedId.value = null), 700);
        // Что изменилось — чтобы родитель мог поправить свои справочники без перезагрузки
        emit('changed', { op: 'update', row: data, field });
      } catch (e) {
        error.value = errText(e);
      }
    }

    /** Блоки по полю группировки: сначала группы из списка groups (в их порядке), затем остальные. */
    const grouped = computed(() => {
      if (!props.groupBy) return [{ name: '', rows: props.rowSort ? [...visible.value].sort(props.rowSort) : visible.value }];
      const map = new Map(props.groups.map((g) => [g, []]));
      for (const r of visible.value) {
        const k = r[props.groupBy] || 'Без группы';
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(r);
      }
      return [...map].map(([name, rows]) => {
        if (props.rowSort) rows = [...rows].sort(props.rowSort);
        const subs = [...new Set(rows.map((r) => r.subgroup).filter(Boolean))].join(' · ');
        return { name, rows, subs };
      });
    });
    // Компактный вид: второстепенные колонки (more: true) — по галочке «все колонки»; группы сворачиваются
    const showMore = ref(false);
    const hasMore = computed(() => props.cols.some((c) => c.more));
    // Таблица со столбцом «Вкл» — у групп кнопки «включить / выключить все» и счётчик включённых
    const hasActive = computed(() => props.cols.some((c) => c.f === 'active'));
    const shownCols = computed(() => props.cols.filter((c) => !c.more || showMore.value));
    /** Естественная ширина колонки: из w, для переключателей и чисел — узкая. */
    const colW = (c) => c.f==='name'?Math.max(235,c.w||0):c.f==='sku'?126:c.type==='num'?Math.max(95,c.w||0):Math.min(205, Math.max(c.type === 'num' ? 64 : c.type === 'int' ? 46 : 36, c.w || (c.type === 'bool' ? 40 : c.type === 'color' ? 40 : c.type === 'int' ? 56 : c.type === 'num' ? 70 : 90)));
    const minWidth = computed(()=>shownCols.value.reduce((n,c)=>n+colW(c),34));
    const colPct = (c) => (colW(c) / shownCols.value.reduce((a, x) => a + colW(x), 0)) * 100;
    const open = ref(new Set());
    const isShut = (name) => !open.value.has(name);
    const toggleGrp = (name) => { const n = new Set(open.value); n.has(name) ? n.delete(name) : n.add(name); open.value = n; };
    const expandAll = (v) => (open.value = new Set(v ? grouped.value.map((g) => g.name) : []));

    async function setAll(list, v) {
      for (const r of list) if (+r.active !== v) await save(r, 'active', v);
    }

    // Пока сервер отвечает на «добавить», повторный щелчок не создаёт вторую строку
    let adding = false;
    async function add(extra = {}) {
      if (adding) return;
      adding = true;
      const blank = {};
      for (const c of props.cols) {
        if (c.type === 'label' || c.type === 'render' || String(c.f).startsWith('_')) continue;
        blank[c.f] = c.type === 'text' ? (c.f === 'unit' ? 'шт' : 'Новая запись') : c.type === 'bool' ? 1
          : c.type === 'select' ? (c.empty !== undefined ? null : opts(c)[0]?.v ?? null) : c.type === 'color' ? '#ffffff' : 0;
      }
      try {
        const res = await api.adminCreate(props.table, { ...blank, ...props.defaults, ...extra });
        const data = res.data;
        rows.value.push(data);
        offerUndo(res.audit_id, 'Строка добавлена');
        refresh();
        emit('changed', { op: 'create', row: data });
      } catch (e) {
        error.value = errText(e);
      } finally {
        adding = false;
      }
    }

    async function remove(row) {
      if (!confirm('Удалить запись?')) return;
      try {
        const res = await api.adminDelete(props.table, row.id);
        rows.value = rows.value.filter((r) => r.id !== row.id);
        offerUndo(res.audit_id, `Удалено: «${row.sku || row.name || '#' + row.id}»`);
        refresh();
        emit('changed', { op: 'delete', id: row.id });
      } catch (e) {
        error.value = errText(e);
      }
    }

    /** Колонка «Система» и колонки с left: true — по левому краю. */
    /** Наименования — полностью, в несколько строк (поле растёт по тексту). */
    const oneLine = (v) => String(v).replace(/\s*\n\s*/g, ' ');
    const isLong = (c) => c.type === 'text' && (c.long || ['name','sku'].includes(c.f));
    const isLeft = (c) => !!c.left || c.f === 'system_id' || c.label === 'Система';
    return { editorRoot, reviewCell, reviewed, minWidth, undoBar, undo, oneLine, isLong, isLeft, visible, grouped, error, savedId, save, add, remove, opts, setAll, load , showMore, hasMore, hasActive, shownCols, colPct, isShut, toggleGrp, expandAll };
  },
};
