import { computed, reactive, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { groupRules, fixing, screws, finish, openingText, conditions, outcome } from './ruleGroups.js';
import { limits, referencesParam } from './parameterRules.js';
import { valsObj, OPENING_NAMES } from './cond.js';

export default {
  name: 'RuleSheet',
  props: ['kit', 'order', 'slots', 'sides', 'cfg', 'result', 'selected', 'missing', 'error'],
  emits: ['select', 'edit', 'remove', 'add', 'paste', 'parameters', 'node', 'retry', 'build'],
  setup(props, { emit }) {
    const filters = reactive({ group:'', search:'', all:false });
    const panes = ['Материалы', 'Комплекты', 'Параметры', 'Применимость по сторонам'];
    const pane = ref(0), closed = ref(new Set()), copied = ref(null);
    const width = ref(1024);
    const sheet = ref(null), list = ref(null), detail = ref(null), height = ref(530);
    const groups = computed(() => groupRules(props.kit, props.order, props.slots, props.cfg, filters));
    const rows = computed(() => groups.value.flatMap(g => closed.value.has(g.key) ? [] : g.rows.map(row => row.it)));
    const current = computed(() => rows.value.find(it => +it.id === +props.selected) || rows.value[0]);
    const included = computed(() => new Set(props.result?.items.map(x => +x.id) || []));
    const related = computed(() => current.value ? props.kit.params.filter(p => referencesParam(current.value, p.code)) : []);
    const resolved = p => {
      const value = props.result?.params?.[p.code];
      return valsObj(p.vals)[value] || value || '—';
    };
    function toggle(key) {
      const set = closed.value;
      if (set.has(key)) set.delete(key); else set.add(key);
    }
    const scrollTop = () => { if (list.value) list.value.scrollTop = 0; };
    watch([() => props.cfg.opening, filters], () => { closed.value.clear(); scrollTop(); });
    watch(current, item => {
      if (item && +item.id !== +props.selected) emit('select', item.id);
    }, { immediate:true });
    watch([pane,current], () => {
      const box = detail.value;
      if (!box) return;
      box.scrollTop = 0;
      const selected = box.querySelector('.highlight');
      if (pane.value === 1 && selected) box.scrollTop = selected.getBoundingClientRect().top - box.getBoundingClientRect().top - box.querySelector('thead').offsetHeight;
    }, { flush:'post' });
    function showRow(focus) {
      const box = list.value, tr = box?.querySelector('tr[aria-selected=true]');
      if (!tr) return;
      if (focus) tr.focus({preventScroll:true});
      const bounds = box.getBoundingClientRect(), row = tr.getBoundingClientRect();
      const header = box.querySelector('thead').offsetHeight;
      if (row.top < bounds.top + header) box.scrollTop += row.top - bounds.top - header;
      else if (row.bottom > bounds.bottom) box.scrollTop += row.bottom - bounds.bottom;
    }
    function move(it, delta) {
      const next = rows.value[rows.value.indexOf(it) + delta];
      if (next) { emit('select', next.id); nextTick(() => showRow(true)); }
    }
    function measure() {
      if (!sheet.value) return;
      width.value = sheet.value.clientWidth;
      const top = sheet.value.getBoundingClientRect().top + window.scrollY;
      height.value = Math.max(342, Math.floor(window.innerHeight - top - 12));
    }
    let observer;
    onMounted(() => {
      measure();
      window.addEventListener('resize', measure);
      observer = new ResizeObserver(measure);
      observer.observe(sheet.value.parentElement);
      nextTick(() => showRow(false));
    });
    onBeforeUnmount(() => { window.removeEventListener('resize', measure); observer?.disconnect(); });
    const partHeight = ref(null);
    const bottom = computed(() => Math.min(height.value - 208, partHeight.value ?? Math.max(122, Math.round(height.value * .31))));
    const resize = size => { partHeight.value = Math.max(98, Math.min(height.value - 208, size)); };
    function start(e) {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    function drag(e) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(sheet.value.getBoundingClientRect().bottom - e.clientY);
    }
    return { width, filters, panes, pane, closed, copied, sheet, list, detail, height, bottom, resize, start, drag,
      groups, rows, current, included, related, resolved, toggle, move, fixing, screws, finish, openingText,
      conditions, outcome, limits, OPENING_NAMES };
  },
  template: `
    <section ref="sheet" class="rs" :style="{'--rs-height':height+'px','--rs-bottom':bottom+'px'}" aria-label="Правила фурнитуры">
      <div class="rs-tools">
        <select v-model="filters.group" aria-label="Группа деталей">
          <option value="">Все группы</option>
          <option v-for="s in order" :key="s" :value="s">{{ slots[s]?.name || s }}</option>
        </select>
        <button @click="$emit('add',filters.group || current?.slot || order[0])">Добавить</button>
        <button :disabled="!current" @click="$emit('edit',current)">Изменить</button>
        <button :disabled="!current" @click="$emit('remove',current)">Удалить</button>
        <i></i>
        <button :disabled="!current" @click="copied={...current}">Копировать</button>
        <button :disabled="!copied" :title="copied ? 'Открыть копию '+copied.sku+' для редактирования' : 'Сначала скопируйте строку'"
          @click="$emit('paste',copied)">Вставить</button>
        <input type="search" aria-label="Поиск по артикулу и названию" placeholder="Артикул, название" v-model="filters.search">
      </div>
      <div class="rs-view">
        <button class="rs-link" @click="$emit('build')" title="Изменить параметры пробной створки">{{ OPENING_NAMES[cfg.opening] }} · {{ cfg.w }} × {{ cfg.h }} мм</button>
        <label><input type="checkbox" v-model="filters.all"> Все открывания</label>
        <span v-if="copied" role="status">Скопировано · {{ copied.sku || copied.name }}</span>
        <button v-if="error" @click="$emit('retry')">Повторить подбор</button>
        <span v-else-if="!result" role="status">Подбираем…</span>
        <button v-else-if="missing.length" class="rs-missing" @click="$emit('node',missing[0])">Нет детали · {{ slots[missing[0]]?.name || missing[0] }}</button>
        <button class="rs-link rs-fold" :disabled="!groups.length" @click="closed=closed.size ? new Set() : new Set(groups.map(g=>g.key))">
          {{ closed.size ? 'Развернуть всё' : 'Свернуть всё' }}</button>
      </div>
      <div ref="list" class="rs-list">
        <table aria-label="Группы и детали фурнитуры">
          <colgroup><col v-if="width>490" class="rs-range"><col class="rs-sku"><col><col v-if="width>955" class="rs-color"><col class="rs-qty"><col v-if="width>620" class="rs-mount"><col v-if="width>835" class="rs-side"></colgroup>
          <thead><tr><th v-if="width>490">Диапазон</th><th>Артикул</th><th>Наименование</th><th v-if="width>955" class="rs-color">Цвет</th><th title="Количество по правилу">Кол.</th><th v-if="width>620" class="rs-mount">Крепить</th><th v-if="width>835" class="rs-side">Сторона</th></tr></thead>
          <tbody v-for="g in groups" :key="g.key">
            <tr class="rs-group"><th :colspan="3 + (width>490) + (width>620) + (width>835) + (width>955)" scope="rowgroup"><button :aria-expanded="!closed.has(g.key)" @click="toggle(g.key)">
              <span aria-hidden="true">{{ closed.has(g.key) ? '+' : '−' }}</span>{{ g.title }} <small>{{ g.rows.length }}</small>
            </button></th></tr>
            <template v-if="!closed.has(g.key)">
              <tr v-for="{it,range} in g.rows" :key="it.id" class="rs-row"
                :class="{inactive:!+it.active,matched:included.has(+it.id)}" :aria-selected="it.id===current?.id"
                :tabindex="it.id===current?.id?0:-1" :title="outcome(it,result)"
                @click="$emit('select',it.id)" @dblclick="$emit('edit',it)"
                @keydown.up.prevent="move(it,-1)" @keydown.down.prevent="move(it,1)"
                @keydown.space.prevent="$emit('select',it.id)" @keydown.enter.prevent="$emit('edit',it)">
                <td v-if="width>490">{{ range }}</td><td><b>{{ it.sku || '—' }}</b></td><td>{{ it.name }}<div v-if="width<=490" class="rs-mobile-range">{{ range }}</div><strong v-if="!+it.active"> · выкл.</strong></td>
                <td v-if="width>955" class="rs-color">{{ finish(it) }}</td>
                <td>{{ +it.qty }}<template v-if="it.per==='lock'"> на цапфу</template></td>
                <td v-if="width>620" class="rs-mount">{{ fixing(it) }}</td><td v-if="width>835" class="rs-side">{{ sides[it.lock_side] || it.lock_side || '—' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
        <p v-if="!groups.length">Нет правил по выбранным фильтрам. <button @click="Object.assign(filters,{group:'',search:'',all:true})">Показать все</button></p>
      </div>
      <div class="rs-divider" role="separator" aria-label="Размер нижней таблицы" aria-orientation="horizontal" tabindex="0"
        :aria-valuemin="98" :aria-valuemax="height-208" :aria-valuenow="bottom" @pointerdown="start" @pointermove="drag"
        @keydown.up.prevent="resize(bottom+20)" @keydown.down.prevent="resize(bottom-20)" @dblclick="resize(height*.31)"></div>
      <section class="rs-lower">
        <nav aria-label="Сведения о детали">
          <button v-for="(title,i) in panes" :key="title" :aria-pressed="pane===i" @click="pane=i">{{ title }}</button>
        </nav>
        <div class="rs-summary" v-if="current">
          <b>{{ current.sku || current.name }}</b>
          <span :class="{ok:included.has(+current.id)}" aria-live="polite">{{ result ? outcome(current,result) : error ? 'Нет результата' : 'Подбор…' }}</span>
          <button v-if="pane===2" class="rs-link" @click="$emit('parameters',related[0]?.code)">Настроить параметры</button>
          <button v-else-if="pane===1" class="rs-link" @click="$emit('build')">Открыть состав</button>
          <button v-else class="rs-link" @click="$emit('edit',current)">Изменить правило</button>
        </div>
        <div ref="detail" class="rs-detail">
          <p v-if="!current">Выберите строку детали в верхней таблице.</p>
          <table v-else-if="pane===0" aria-label="Материалы детали">
            <thead><tr><th>Артикул</th><th>Наименование</th><th v-if="width>490">Цвет</th><th>Количество</th></tr></thead>
            <tbody>
              <tr><td>{{ current.sku || '—' }}</td><td>{{ current.name }}<template v-if="width<=490 && current.color_by"> · {{ finish(current) }}</template></td><td v-if="width>490">{{ finish(current) }}</td><td>{{ +current.qty }} {{ current.unit || 'шт' }} {{ current.per==='lock' ? 'на цапфу' : 'на створку' }}</td></tr>
              <tr v-if="screws(current)"><td>—</td><td>Саморезы для {{ current.sku || current.name }}</td><td v-if="width>490">—</td><td>{{ screws(current) }} шт. на деталь</td></tr>
            </tbody>
          </table>
          <template v-else-if="pane===1">
            <table v-if="result?.items.length" aria-label="Состав пробной створки">
              <thead><tr><th>Узел</th><th>Артикул</th><th>В комплекте пробной створки</th><th>Количество</th></tr></thead>
              <tbody><tr v-for="part in result.items" :key="part.id" :class="{highlight:+current.id===+part.id}">
                <td>{{ slots[part.slot]?.name || part.slot }}</td><td>{{ part.sku }}</td><td>{{ part.name }}</td><td>{{ +part.qty }} {{ part.unit || 'шт' }}</td>
              </tr></tbody>
            </table>
            <p v-else>{{ result ? 'В комплекте нет деталей.' : error ? 'Нет результата' : 'Подбираем…' }}</p>
          </template>
          <template v-else-if="pane===2">
            <p>{{ conditions(current,kit) || 'Дополнительных условий нет' }}</p>
            <table v-if="related.length" aria-label="Параметры правила">
              <thead><tr><th>Параметр</th><th>Пробная створка</th><th>Где задан</th></tr></thead>
              <tbody><tr v-for="p in related" :key="p.code"><td><button class="rs-link" @click="$emit('parameters',p.code)">{{ p.name }}</button></td>
                <td>{{ resolved(p) }}</td><td>{{ +p.per_sash ? 'На створке' : 'В наборе' }}</td></tr></tbody>
            </table>
            <p v-if="current.note">{{ current.note }}</p>
          </template>
          <table v-else aria-label="Применимость по сторонам">
            <thead><tr><th>Открывание</th><th>Сторона</th><th>Крепить</th><th>Пределы правила</th></tr></thead>
            <tbody><tr><td>{{ openingText(current) }}</td><td>{{ sides[current.lock_side] || current.lock_side || '—' }}</td>
              <td>{{ fixing(current) }}</td><td>{{ limits(current) || 'Без ограничений по размеру и массе' }}</td></tr></tbody>
          </table>
        </div>
      </section>
    </section>`
};
