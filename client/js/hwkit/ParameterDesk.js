import { ref, computed, watch } from 'vue';
import { OPENING_NAMES, condWords } from './cond.js';
import { parameters, detailRows } from './parameterRules.js';

export default {
  name: 'ParameterDesk',
  props: ['kit', 'cfg', 'openings', 'result', 'kg', 'slots', 'sides', 'missing', 'error', 'options', 'selection'],
  emits: ['edit', 'add', 'node', 'part', 'copy', 'retry', 'scope', 'update:selection'],
  setup(props, { emit }) {
    const mode = ref('related'), search = ref('');
    const list = computed(() => parameters(props.kit, props.cfg, props.openings));
    const current = computed(() => list.value.find(p => p.key === props.selection) || list.value[0]);
    watch(current, p => { if (p.key !== props.selection) emit('update:selection', p.key); }, { immediate: true });
    function select(p) {
      emit('update:selection', p.key);
      mode.value = 'related';
      search.value = '';
    }
    const value = p => p.def ? String(props.cfg.params[p.key] ?? '') : props.cfg[p.key];
    const actual = p => p.def ? String(props.result?.params?.[p.key] ?? '') : value(p);
    const label = p => p.choices.find(([v]) => v === actual(p))?.[1] || actual(p) || '—';
    function choose(v) {
      const p = current.value;
      if (p.def) props.cfg.params[p.key] = v;
      else props.cfg[p.key] = v;
    }
    const rows = computed(() => detailRows(props.kit, props.result, current.value.key, mode.value, search.value));
    const triggers = computed(() => String(current.value.def?.from_opt || '').split(/\s+/).filter(Boolean).map(t => {
      if (t === '@hinge_cover') return 'По цвету накладок изделия';
      const [opt, code] = t.split('=');
      return (props.options.find(x => x.code === opt)?.name || opt) + ' → ' +
        (current.value.choices.find(([v]) => v === code)?.[1] || code);
    }));
    function conditions(it) {
      const parts = condWords(it.opt, props.kit.params, props.options).map(t => t.text);
      if (it.opening && it.opening !== 'any') parts.unshift(it.opening.split(',').map(x => OPENING_NAMES[x.trim()] || x).join(', '));
      return parts.join(' · ');
    }
    return { mode, search, list, current, select, value, actual, label, choose, rows, triggers, conditions };
  },
  template: `
  <section class="pdesk">
    <div class="pd-trial">
      <strong>Пробная створка</strong>
      <label>Ширина FFB, мм <input type="number" min="200" step="10" v-model.number="cfg.w"></label>
      <label>Высота FFH, мм <input type="number" min="200" step="10" v-model.number="cfg.h"></label>
      <label>Масса, кг <input type="number" min="0" :placeholder="'≈ ' + kg" :value="cfg.kg ?? ''"
        @input="cfg.kg = $event.target.value === '' ? null : +$event.target.value"></label>
      <details v-if="options.length" class="pd-options"><summary>Опции ({{ cfg.codes.length }})</summary>
        <div><label v-for="o in options" :key="o.code"><input type="checkbox" v-model="cfg.codes" :value="o.code">{{ o.name }}</label></div>
      </details>
      <span>Без записи в заказ</span>
    </div>
    <div v-if="missing.length" class="pd-warning">Неполный состав. Нет детали
      <button v-for="s in missing" :key="s" @click="$emit('node',s)">{{ slots[s]?.name || s }}</button>
    </div>
    <div class="pd-grid">
      <div class="pd-controls">
        <section class="pd-box">
          <header><b>Параметры</b><button @click="$emit('edit', null)">Добавить</button>
            <button v-if="current.def" @click="$emit('edit', current.def)">Изменить</button></header>
          <div class="pd-list">
            <table><thead><tr><th>Название</th><th>Выбор</th><th title="Скрыть выбор на створке в конструкторе">Скрыть</th></tr></thead>
              <tbody><tr v-for="p in list" :key="p.key" :class="{chosen:current.key===p.key}">
                <td><button class="pd-pick" :aria-pressed="current.key===p.key" @click="select(p)">{{ p.title }}</button></td>
                <td>{{ p.scope }}</td>
                <td><button v-if="p.def" role="checkbox" :aria-checked="!+p.def.per_sash" :aria-label="'Скрыть на створке: '+p.title"
                  title="Открыть настройку видимости. Нужна команда «Сохранить»." class="pd-check"
                  @click="select(p); $emit('scope',p.def)">{{ +p.def.per_sash ? '☐' : '☑' }}</button><template v-else>—</template></td>
              </tr></tbody>
            </table>
          </div>
        </section>
        <section class="pd-box">
          <header><b>{{ current.title }}</b><button v-if="current.def" @click="$emit('edit',current.def,true)">Добавить значение</button></header>
          <div class="pd-values" :key="current.key">
            <button v-if="current.def" class="pd-pick" :aria-pressed="!value(current)" @click="choose('')">
              <b>Авто</b><template v-if="!value(current)"> · {{ label(current) }}</template></button>
            <button class="pd-pick" v-for="[key,name] in current.choices" :key="key" :aria-pressed="value(current)===key" @click="choose(key)">
              {{ name }} <span v-if="current.def && String(current.def.def)===key"> · по умолчанию</span>
            </button>
          </div>
          <div class="pd-note" v-for="line in triggers" :key="line">Авто · {{ line }}</div>
        </section>
      </div>
      <section class="pd-box pd-parts">
        <header><b>Детали · {{ rows.length }}</b>
          <select aria-label="Какие детали показать" v-model="mode">
            <option value="related">По параметру</option><option value="included">В составе</option><option value="all">Все правила</option>
          </select>
          <input type="search" placeholder="Артикул, название" aria-label="Поиск деталей" v-model="search">
          <button v-if="current.def" :disabled="!actual(current)" @click="$emit('add', current.key,actual(current))"
            title="Создать правило для текущего значения">Добавить деталь</button>
        </header>
        <div class="pd-note" aria-live="polite">
          <template v-if="result">{{ current.title }} · <b>{{ label(current) }}</b></template>
          <button v-else-if="error" @click="$emit('retry')">Повторить подбор</button>
          <template v-else>Подбираем детали…</template>
        </div>
        <div class="pd-results" :key="current.key + mode">
          <table v-if="rows.length">
            <thead><tr><th>Узел и деталь</th><th>Условия и монтаж</th><th>В составе</th></tr></thead>
            <tbody><tr v-for="{item,hit,reason,limits} in rows" :key="item.id">
              <td><button class="pd-link" @click="$emit('node',item.slot)">{{ slots[item.slot]?.name || item.slot || 'Прочее' }}</button>
                <button class="pd-part" title="Изменить правило детали" @click="$emit('part',item)"><b>{{ item.sku || 'Без артикула' }}</b> {{ item.name }}</button></td>
              <td><b v-if="limits">{{ limits }}</b>
                <div>{{ conditions(item) }}</div>
                <div class="pd-mount">{{ item.mount_on === 'frame' ? 'Рама' : 'Створка' }} · {{ sides[item.lock_side] || item.lock_side || 'сторона не задана' }}</div>
                <div v-if="+(hit?.screws || item.screws || item.a_screws)">Саморезов на деталь · {{ +(hit?.screws || item.screws || item.a_screws) }}</div>
                <details v-if="item.opt || item.note"><summary>Правило</summary>{{ item.opt }}<div>{{ item.note }}</div></details></td>
              <td><b v-if="hit" class="pd-hit">{{ +hit.qty }} {{ hit.unit || 'шт' }}</b><span v-else class="pd-miss">{{ reason }}</span>
                <button class="pd-link" @click="$emit('copy',item)" :aria-label="'Копия правила '+item.sku">Копия</button></td>
            </tr></tbody>
          </table>
          <p v-else-if="result" class="pd-note">{{ search ? 'Совпадений нет' : mode === 'related' ? 'Нет прямых условий по этому параметру. Проверьте весь состав.' : 'Деталей нет' }}</p>
        </div>
      </section>
    </div>
  </section>`
};
