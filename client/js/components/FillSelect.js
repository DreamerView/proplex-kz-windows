import { swatch } from '../glassKind.js';

// Форматтер цен — один на всё дерево (toLocaleString создаёт его заново на каждую цену)
const NF0 = new Intl.NumberFormat('ru-RU');

/**
 * Компактный подбор заполнения деревом: группа → вид стекла (строка с образцом цвета) → толщины кнопками.
 * Сверху — поиск и фильтр по толщине. Пусто — «как у изделия». Эмитит pick(id | undefined).
 */
export default {
  name: 'FillSelect',
  props: { value: { default: null }, glass: { type: Array, required: true }, inherit: { type: Boolean, default: true },
    /** У выбранных ячеек разные заполнения — показать «разные», а не «как у изделия». */
    mixed: { type: Boolean, default: false },
    /** [мин, макс, система] — толщины, которые принимает система; неподходящие скрыты. */
    range: { type: Array, default: null } },
  emits: ['pick'],
  template: `
    <div class="fsel" :class="{ 'is-open': open }" @click.prevent>
      <button type="button" class="fsel__btn" :class="{ 'is-bad': cur && !fits(cur) }" :title="cur ? packType(cur) + cur.formula + ' — ' + cur.name + (fits(cur) ? '' : ' — ' + why) : (mixed ? 'У выбранных ячеек разные заполнения — выберите одно для всех' : '')" @click="toggle">
        <i class="fsel__sw" :data-chambers="cur?.chambers" :style="{ background: cur ? sw(cur) : 'transparent' }" :class="{ 'is-empty': !cur }"></i>
        <span class="fsel__txt" v-if="cur"><b>{{ packType(cur) }}{{ cur.thickness }} мм</b> <span class="fsel-detail">{{ short(cur) }}</span></span>
        <span class="fsel__txt muted" v-else>{{ mixed ? 'разные' : 'как у изделия' }}</span>
        <span class="fsel__caret">▾</span>
      </button>
      <dialog ref="popup" class="fsel__pop" aria-label="Подбор заполнения" @click.self="close" @keydown.stop @cancel.prevent="close">
        <div v-if="open" class="fill-body">
        <div class="qc-title"><b>Заполнение</b><button type="button" autofocus @click="close">Закрыть</button></div>
        <div class="fsel__top">
          <input ref="q" v-model.trim="q" placeholder="Поиск: бронза, 4-16-4, кризет…">
          <div class="fsel__th">
            <button type="button" v-for="t in thicknesses" :key="t" :class="{ 'is-on': th === t, 'is-off': !fits({ thickness: t }) }" @click="th = th === t ? null : t">{{ t }}</button>
          </div>
            <button type="button" v-for="tag in tags" :key="tag" :aria-pressed="tag===kind" :class="{'is-on':tag===kind}" @click="kind=kind===tag?'':tag">{{tag}}</button>
        </div>
        <div class="fsel__list">
          <div v-if="!tree.length" class="muted small">Нет подходящих заполнений <button type="button" @click="q='';kind='';th=null">Сбросить фильтры</button></div>
          <button type="button" v-if="inherit" class="fsel__inherit" :class="{ 'is-cur': !value && !mixed }" @click="pick(undefined)">↺ как у изделия</button>
          <template v-for="grp in tree" :key="grp.name">
            <button type="button" class="fsel__grp" @click="toggleGrp(grp.name)">
              <span class="fsel__arr">{{ isOpen(grp) ? '▾' : '▸' }}</span>{{ grp.name }}
              <small>{{ grp.count }}</small>
              <i v-for="s in grp.subs.slice(0, 6)" :key="s.name" class="fsel__dot" :style="{ background: s.color }"></i>
            </button>
            <template v-if="isOpen(grp)">
              <div v-for="s in grp.subs" :key="s.name" class="fsel__sub" @click="s.items.length===1 ? pick(s.items[0].id) : $event.currentTarget.querySelector('.fsel__var')?.focus()" :class="{ 'is-single':s.items.length===1, 'is-cur': s.items.some((g) => g.id == value), 'is-off': !s.items.some(fits) }">
                <i class="fsel__sw" :style="{ background: s.color }"></i>
                <span class="fsel__name" :title="s.note">{{ s.name }}<small v-if="s.items.length>1" style="display:block">Выберите вариант →</small></span>
                <span class="fsel__vars">
                  <button type="button" v-for="g in s.items" :key="g.id" class="fsel__var" :class="{ 'is-cur': g.id == value, 'is-2': g.chambers >= 2, 'is-off': !fits(g) }"
                          :disabled="!fits(g)" :aria-label="s.name+' · '+g.thickness+' мм '+packType(g)+' '+(g.formula||'')"
                          :title="g.formula + ' · ' + g.name + (g.price_m2 ? ' · ' + (g.category==='Ламбри'?money(+g.price_m2/10)+'/м':money(g.price_m2) + '/м²') : '') + (g.note ? '\\n' + g.note : '') + (fits(g) ? '' : '\\n⛔ ' + why)"
                          @click.stop="pick(g.id)">{{ g.thickness }}<sup>{{ packType(g) }}</sup></button>
                </span>
              </div>
            </template>
          </template>
          <p v-if="!tree.length" class="muted small fsel__empty">{{compatible.length?'Ничего не найдено':'Нет совместимых заполнений'}}</p>
        </div>
        <div v-if="range && spansText" class="fsel__range">{{ range[2] }}: подходит {{ spansText }} мм</div>
        <div class="fsel__foot muted">число — толщина, мм · СПО — однокамерный · СПД — двухкамерный · наведите — формула и цена</div>
      </div>
      </dialog>
    </div>
  `,
  data: () => ({ open: false, q: '', kind:'', th: null, opened: {} }),
  computed: {
    /** Подходящие толщины словами: у алюминия — по карманам штапиков (range[3]: 18–22, 23–26…), иначе общий диапазон системы. */
    spansText() { const r = this.range; return !r ? '' : r[3] ? r[3].map((x) => (x[0] === x[1] ? x[0] : x[0] + '–' + x[1])).join(', ') : r[0] + '–' + r[1]; },
    why() { return this.range ? `не подходит: ${this.range[2]} принимает заполнение ${this.spansText} мм` : ''; },
    cur() { return this.glass.find((g) => g.id == this.value) || null; },
    compatible() { return this.glass.filter(g=>this.fits(g)); },
    thicknesses() { return [...new Set(this.compatible.map((g) => +g.thickness))].sort((a, b) => a - b); },
    tags(){return [...new Set(this.compatible.map(this.fillTag).filter(Boolean))]},
    /** Дерево: группа → подгруппа (вид) → позиции по толщине. */
    tree() {
      const q = this.q.toLowerCase();
      const out = new Map();
      for (const g of this.compatible) {
        if (this.th && +g.thickness !== this.th) continue;
        if (this.kind && this.kind!==this.fillTag(g)) continue;
        const terms=[g.name,g.formula,g.category,g.subgroup,this.fillTag(g),g.thickness].join(' ').toLowerCase();
        if(q&&!q.split(/\s+/).every(word=>terms.includes(word))) continue;
        const cat = g.category || (g.kind === 'panel' ? 'Сэндвич-панели' : 'Стеклопакеты');
        const sub = g.subgroup || g.name.replace(/\s*\d+\s*мм.*$/, '');
        if (!out.has(cat)) out.set(cat, { name: cat, count: 0, subs: new Map() });
        const grp = out.get(cat);
        grp.count++;
        if (!grp.subs.has(sub)) grp.subs.set(sub, { name: sub, color: swatch(g), items: [], note: g.note || '' });
        grp.subs.get(sub).items.push(g);
      }
      return [...out.values()].map((grp) => ({
        ...grp,
        subs: [...grp.subs.values()].map((s) => ({ ...s, items: s.items.sort((a, b) => a.thickness - b.thickness || a.chambers - b.chambers) })),
      }));
    },
  },
  methods: {
    fillTag(g){return g.kind==='panel'?'Панели':this.packType(g).trim()},
    packType(g) { return g.kind === 'panel' ? '' : +g.chambers === 1 ? 'СПО ' : +g.chambers === 2 ? 'СПД ' : ''; },
    sw: swatch,
    fits(g) {
      const r = this.range, t = +g.thickness;
      if (!r) return true;
      return r[3] ? r[3].some((x) => t >= x[0] && t <= x[1]) : t >= r[0] && t <= r[1];
    },
    money: (v) => NF0.format(Math.round(+v)) + ' ₸',
    short(g) { return g.kind === 'panel' ? g.name.replace(/\s*\d+\s*мм/, '') : `${g.subgroup || ''} ${g.formula}`.trim(); },
    isOpen(grp) { return this.q || this.kind || this.th || this.opened[grp.name] || (this.opened[grp.name] === undefined && grp.subs.some((s) => s.items.some((g) => g.id == this.value))); },
    toggleGrp(name) {
      const grp = this.tree.find((x) => x.name === name);
      this.opened = { ...this.opened, [name]: !this.isOpen(grp) };
    },
    toggle() {
      this.q=''; this.th=null; this.kind=''; this.open=true;
      this.$nextTick(()=>this.$refs.popup?.showModal());
    },
    close() { this.$refs.popup.close(); this.open=false; },
    pick(id) {
      this.close();
      this.$emit('pick', id);
    },
  },
};
