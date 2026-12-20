import { api } from '../api.js';
import { money, num } from '../format.js';
import { can } from '../auth.js';

const fields = {
  glass_gap: 'Зазор стеклопакета', glass_bite: 'Заход стеклопакета', bead_add: 'Прибавка штапика',
  frame_h: 'Высота рамы', sash_h: 'Высота створки', mullion_h: 'Высота импоста',
  sash_overlap: 'Нахлёст створки', mullion_add: 'Прибавка импоста', shtulp_gap: 'Зазор штульпа',
  shtulp_add: 'Прибавка штульпа',
};

// Две стороны приходят из одного запроса. Нельзя сравнивать с ценами старого снимка.
export function differences(a, b) {
  const out = [];
  const add = (label, x, y, format) => {
    if (x !== y) out.push({ label, was: format(x), now: format(y) });
  };
  add('Цена позиции', a.price, b.price, money);
  if (a.cost != null && b.cost != null) add('Себестоимость', a.cost, b.cost, money);
  for (let i = 0; i < Math.max(a.fills.length, b.fills.length); i++)
    add('Заполнение ' + (i + 1) + ', мм', a.fills[i], b.fills[i], x => x ?? '—');
  for (const key of ['cuts', 'lines']) {
    for (const label of new Set([...Object.keys(a[key]), ...Object.keys(b[key])])) {
      const cut = key === 'cuts';
      const round = x => Math.round((+x || 0) * 1000) / 1000;
      add((cut ? 'Хлысты · ' : '') + label, round(a[key][label]), round(b[key][label]), x => num(x, cut ? 0 : 3));
    }
  }
  return out;
}

export default {
  props: ['construction', 'system'],
  emits: ['close', 'refresh'],
  data() {
    const options = { ...fields };
    if (this.system.material === 'alu') options.bead_butt = 'Вычет штапика встык';
    else Object.assign(options, { weld_allow: 'Припуск на сварку', reinf_inset: 'Отступ армирования' });
    if (this.system.kind === 'door') options.threshold_add = 'Прибавка порога';
    return { options, field: 'glass_gap', value: '', report: null, busy: false, error: '', notice: '', undo: null, can };
  },
  mounted() { this.$refs.box.showModal(); },
  computed: {
    rows() { return this.report ? differences(this.report.before, this.report.after) : []; },
    links() {
      const id = this.system.id;
      return [
        ['/bases?sys=' + id + '&tab=params', 'Параметры'],
        ['/bases?sys=' + id + '&tab=glass', 'Заполнения'],
        ['/bases?sys=' + id + '&tab=openings', 'Открывания'],
        ['/bases?sys=' + id + '&tab=hardware', 'Фурнитура'],
        ['/bases?sys=' + id + '&tab=addons', 'Доборы'],
        ['/rules/joints', 'Стыки'], ['/rules/fasteners', 'Крепёж'],
        ...(can('catalog') ? [['/catalog/articles?sys=' + id, 'Артикулы и цены']] : []),
        ['/history', 'История'],
      ];
    },
  },
  methods: {
    changed() { this.report = null; this.error = ''; this.notice = ''; },
    async run(action) {
      if (this.busy) return;
      const name = this.options[this.field];
      const id = this.system.id;
      if (action === 'apply' && (!this.report || !confirm('Изменить «' + name + '» для всей системы ' + this.system.name + ' на ' + this.report.value + ' мм? Изменение повлияет на следующие расчёты и пересчёты.'))) return;
      if (action === 'undo' && (!this.undo || !confirm('Вернуть прежнее значение «' + this.undo.label + '» для всей системы?'))) return;
      this.busy = true;
      this.error = this.notice = '';
      try {
        if (action === 'compare') {
          this.report = null;
          this.report = await api.trial({ construction: this.construction, field: this.field, value: this.value });
          return;
        }
        if (action === 'apply') {
          const r = await api.adminUpdate('systems', id, { [this.field]: this.report.value, _expected: this.report.original });
          this.undo = r.audit_id ? { id: r.audit_id, label: name } : null;
          this.notice = 'Норма сохранена. ' + (this.undo ? 'Изменение записано в историю.' : 'Не удалось создать запись для отмены.');
        } else {
          await api.undo(this.undo.id);
          this.undo = null;
          this.notice = 'Прежнее значение восстановлено.';
        }
        this.report = null;
        this.$emit('refresh');
      } catch (e) {
        this.report = null;
        this.error = Object.values(e.errors || {})[0] || e.message;
      } finally { this.busy = false; }
    },
  },
  template: `
    <teleport to="body">
      <dialog class="trial-box" ref="box" @cancel.prevent="!busy && $emit('close')" aria-labelledby="trial-title">
        <header><div><small>{{ system.name }} · {{ construction.width }} × {{ construction.height }} мм</small>
          <h2 id="trial-title">Проверка нормы</h2></div>
          <button type="button" class="btn btn--ghost" :disabled="busy" @click="$emit('close')" aria-label="Закрыть">×</button></header>
        <p>Сравните два расчёта текущей позиции. До применения нормы справочник не изменится.</p>
        <form @submit.prevent="run('compare')">
          <label>Параметр<select v-model="field" :disabled="busy" @change="changed(); value = ''">
            <option v-for="(title,k) in options" :value="k" :key="k">{{ title }}</option>
          </select></label>
          <label>Новое, мм<input required type="number" step="any" inputmode="decimal" v-model="value" :disabled="busy" @input="changed"></label>
          <button class="btn" :disabled="busy">{{ busy ? 'Проверяю…' : 'Сравнить' }}</button>
        </form>
        <p v-if="error" role="alert" class="alert alert--error">{{ error }}</p>
        <p v-if="notice" role="status">{{ notice }}</p>
        <section v-if="report" aria-live="polite">
          <b>{{ options[field] }} · {{ report.effective ?? 'по правилу' }} {{ report.original == null ? '(общее)' : '' }} → {{ report.value }} мм</b>
          <table v-if="rows.length"><thead><tr><th>Изменения</th><th>Было</th><th>Стало</th></tr></thead>
            <tbody><tr v-for="(r,i) in rows" :key="i"><td>{{ r.label }}</td><td>{{ r.was }}</td><td>{{ r.now }}</td></tr></tbody></table>
          <p v-else>В этой позиции цена, размеры заполнений, расход и число хлыстов не изменились.</p>
          <p v-for="w in report.after.warnings" class="alert">{{ w }}</p>
          <button v-if="report.original == null || +report.original !== +report.value" class="btn" type="button" :disabled="busy" @click="run('apply')">Применить ко всей системе</button>
        </section>
        <button v-if="undo" type="button" class="btn btn--ghost" @click="run('undo')" :disabled="busy">Вернуть прежнее значение · {{ undo.label }}</button>
        <nav v-if="!busy" aria-label="Настройки выбранной системы"><router-link v-for="[url,title] in links" :key="url" :to="url">{{ title }}</router-link></nav>
      </dialog>
    </teleport>`,
};
