/**
 * Дерево «бренд → система» для фильтра справочника. v-model: '' — всё, 'general' — без системы,
 * 'brand:REHAU' — все системы бренда, '12' — одна система. Счётчики — по переданным позициям.
 */
export function sysMatch(item, sf, systems) {
  if (sf === '' || sf == null) return true;
  // Добор под бренд (и глубину профиля) без своей системы: виден у бренда и у его подходящих систем
  if (item.fit_brand && (item.system_id === null || item.system_id === '' || item.system_id === undefined)) {
    if (sf === 'general') return false;
    if (sf.startsWith('brand:')) return item.fit_brand === sf.slice(6);
    const sy = systems.find((x) => String(x.id) === sf);
    return !!sy && (sy.brand || '') === item.fit_brand && (!item.fit_depth || +item.fit_depth === +sy.depth_mm);
  }
  if (sf === 'general') return item.system_id === null || item.system_id === '' || item.system_id === undefined;
  if (sf.startsWith('brand:')) {
    const sy = systems.find((x) => String(x.id) === String(item.system_id));
    return !!sy && (sy.brand || 'Прочие') === sf.slice(6);
  }
  return String(item.system_id) === sf;
}

export default {
  name: 'SystemTree',
  props: {
    modelValue: { type: String, default: '' },
    systems: { type: Array, required: true },
    items: { type: Array, default: () => [] },
    /** Показывать «Общие (без системы)». */
    general: { type: Boolean, default: true },
    /** Подпись корня. */
    allLabel: { type: String, default: 'Все позиции' },
    /** Строкой сверху (бренды, под ними — системы выбранного бренда) вместо колонки слева. */
    bar: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  template: `
    <div v-if="bar" class="sys-bar">
      <div class="sys-bar__row">
        <span class="sys-bar__t">Система</span>
        <button type="button" class="sys-chip" :class="{ 'is-on': modelValue === '' }" @click="set('')">{{ allLabel }} <small>{{ count('') }}</small></button>
        <button v-if="general" type="button" class="sys-chip" :class="{ 'is-on': modelValue === 'general' }" @click="set('general')">Общие <small>{{ count('general') }}</small></button>
        <button v-for="b in brands" :key="b.name" type="button" class="sys-chip sys-chip--brand" :class="{ 'is-on': modelValue === 'brand:' + b.name, 'is-in': curBrand === b.name && modelValue !== 'brand:' + b.name, 'is-empty': !count('brand:' + b.name) }"
                @click="set('brand:' + b.name)">{{ b.name }} <small>{{ count('brand:' + b.name) }}</small></button>
      </div>
      <div v-if="curBrand && brandSystems.length" class="sys-bar__row sys-bar__row--sys">
        <span class="sys-bar__t">{{ curBrand }}</span>
        <button v-for="sy in brandSystems" :key="sy.id" type="button" class="sys-chip sys-chip--sys" :class="{ 'is-on': modelValue === String(sy.id), 'is-off': sy.active == 0 }"
                :title="sy.name" @click="set(String(sy.id))">{{ short(sy, curBrand) }} <small>{{ count(String(sy.id)) }}</small></button>
      </div>
    </div>
    <aside v-else class="nom-tree">
      <button type="button" class="nom-tree__row" :class="{ 'is-on': modelValue === '' }" @click="set('')">{{ allLabel }} <small>{{ count('') }}</small></button>
      <button v-if="general" type="button" class="nom-tree__row" :class="{ 'is-on': modelValue === 'general' }" @click="set('general')">Общие (без системы) <small>{{ count('general') }}</small></button>
      <template v-for="b in brands" :key="b.name">
        <button type="button" class="nom-tree__row nom-tree__brand" :class="{ 'is-on': modelValue === 'brand:' + b.name }" @click="pickBrand(b.name)">
          <span class="nom-tree__arr" @click.stop="open[b.name] = !isOpen(b.name)">{{ isOpen(b.name) ? '▾' : '▸' }}</span>{{ b.name }} <small>{{ count('brand:' + b.name) }}</small>
        </button>
        <template v-if="isOpen(b.name)">
          <button v-for="sy in b.systems" :key="sy.id" type="button" class="nom-tree__row nom-tree__sys" :class="{ 'is-on': modelValue === String(sy.id), 'is-off': sy.active == 0 }"
                  @click="set(String(sy.id))" :title="sy.name">{{ short(sy, b.name) }} <small>{{ count(String(sy.id)) }}</small></button>
        </template>
      </template>
    </aside>
  `,
  data: () => ({ open: {} }),
  computed: {
    /** Бренд выбранного узла (бренд или его система). */
    curBrand() {
      const v = this.modelValue || '';
      if (v.startsWith('brand:')) return v.slice(6);
      const sy = this.systems.find((s) => String(s.id) === v);
      return sy ? sy.brand || 'Прочие' : '';
    },
    brandSystems() { return this.brands.find((b) => b.name === this.curBrand)?.systems || []; },
    brands() {
      const m = new Map();
      for (const sy of this.systems) {
        const b = sy.brand || 'Прочие';
        if (!m.has(b)) m.set(b, { name: b, systems: [] });
        m.get(b).systems.push(sy);
      }
      return [...m.values()];
    },
  },
  methods: {
    set(v) { this.$emit('update:modelValue', v); },
    pickBrand(b) { this.set('brand:' + b); this.open[b] = true; },
    /** Бренд раскрыт вручную или выбран он / его система. */
    isOpen(b) {
      if (this.open[b] !== undefined) return this.open[b];
      const v = this.modelValue;
      return v === 'brand:' + b || this.systems.some((s) => String(s.id) === v && (s.brand || 'Прочие') === b);
    },
    count(sf) { return this.items.filter((a) => sysMatch(a, sf, this.systems)).length; },
    short(sy, brand) { return sy.name.replace(brand, '').replace(/^[\s-]+/, '').trim() || sy.name; },
  },
};
