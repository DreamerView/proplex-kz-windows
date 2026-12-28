import { computed, ref } from 'vue';
import { num } from '../format.js';
import { MAX_SIDES, SHAPES, WHERE, blank, boxOf, flat, letter, mm, pieces, ready, shapeName, sideOk, sketch, whereText } from '../flashing.js';

const KEY = 'ctor.flashing';
const recall = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

/** Отливы и нащельники по размерам: форма, стороны и углы, где стоит, длина. Изменения попадают в изделие по «Готово». */
export default {
  name: 'FlashingDesk',
  props: { items: Array, geometry: Object, materials: Array, units: Array, color: Object, depth: Number, locked: Boolean },
  emits: ['close', 'apply'],
  template: `
    <div class="modal-back" @click.self="close" @keydown.esc="close">
      <div class="modal fl-dlg" role="dialog" aria-modal="true" aria-label="Отливы и нащельники по размерам" tabindex="-1" ref="box">
        <div class="modal__head"><b>Отливы и нащельники по размерам</b>
          <button type="button" class="icon-btn" title="Закрыть без сохранения" aria-label="Закрыть без сохранения" @click="close">✕</button></div>
        <div class="fl-body">
          <div class="fl-tabs" v-if="list.length">
            <button v-for="(f, i) in list" :key="i" type="button" class="chip" :class="{ 'is-active': i === cur && !adding, 'fl-bad': !ready(f) }" @click="cur = i; adding = false">
              {{ i + 1 }}. {{ shapeName(f) }} <b>{{ flat(f) ? mm(flat(f)) : '—' }}</b></button>
            <button v-if="!locked && list.length < 20" type="button" class="chip" :class="{ 'is-active': adding }" @click="adding = true">+ Добавить</button>
          </div>
          <div v-if="adding || !list.length" class="fl-shapes">
            <button v-for="s in SHAPES" :key="s.k" type="button" class="fl-shape" :disabled="locked" @click="add(s.k)">
              <span v-html="icon(s.k)"></span><b>{{ s.t }}</b><small>{{ s.hint }}</small></button>
          </div>
          <fieldset v-else-if="f" class="fl-edit" :disabled="locked">
            <div class="fl-pic">
              <div v-html="pic"></div>
              <div class="fl-pic__foot"><span><i class="fl-key"></i> окрашенная сторона<template v-if="color?.name"> · <i class="fl-dot" :style="{ background: color.hex }"></i> {{ color.name }}</template></span>
                <button type="button" class="link-btn" @click="f.face = f.face < 0 ? 1 : -1">⇅ другая сторона</button></div>
              <small class="muted">Сечение, не в масштабе.<template v-if="f.shape === 'drip'"> Слева окно, справа улица.</template></small>
            </div>
            <div class="fl-form">
              <table class="fl-t2">
                <thead><tr><th></th><th>Размер, мм</th><th>Угол до след.</th><th>Гиб</th><th></th></tr></thead>
                <tbody><tr v-for="(s, i) in f.sides" :key="i" @focusin="hot = i" @focusout="hot = -1">
                  <th>{{ letter(i) }}</th>
                  <td><input type="number" min="1" max="3000" step="1" inputmode="decimal" v-model.number="s.l" :class="{ 'is-bad': s.l !== '' && !sideOk(s) }" :aria-label="'Сторона ' + letter(i) + ', мм'" placeholder="мм"></td>
                  <td><input v-if="i < f.sides.length - 1" type="number" min="0" max="180" step="1" inputmode="decimal" v-model.number="s.a" :aria-label="'Угол между ' + letter(i) + ' и ' + letter(i + 1)"></td>
                  <td><button v-if="i < f.sides.length - 1" type="button" class="icon-btn" title="Согнуть в другую сторону" :aria-label="'Согнуть после ' + letter(i) + ' в другую сторону'" @click="s.d = s.d < 0 ? 1 : -1">{{ s.d < 0 ? '↺' : '↻' }}</button></td>
                  <td><button v-if="f.sides.length > 1" type="button" class="icon-btn icon-btn--danger" :title="'Убрать сторону ' + letter(i)" :aria-label="'Убрать сторону ' + letter(i)" @click="f.sides.splice(i, 1)">✕</button></td>
                </tr></tbody>
              </table>
              <button v-if="f.sides.length < MAX_SIDES" type="button" class="link-btn" @click="f.sides.push({ l: '', a: 90, d: 1 })">+ Сторона</button>
              <p class="fl-sum">Развёртка <b>{{ mm(flat(f)) }}</b> мм</p>
              <p v-if="flatDrip" class="muted small">Угол A–B 90°: отлив без уклона. Для уклона наружу поставьте больше 90°.</p>
            </div>
            <div class="fl-place">
              <label v-if="f.shape === 'free'">Что это<select v-model="f.kind"><option value="drip">Отлив</option><option value="casing">Нащельник</option></select></label>
              <label v-if="units.length">Куда<select :value="f.unit || ''" @change="f.unit = $event.target.value || undefined"><option value="">Всё изделие</option><option v-for="u in units" :key="u.path" :value="u.path">Блок {{ u.n }}</option></select></label>
              <label v-if="materials.length > 1">Металл<select :value="f.article_id || ''" @change="f.article_id = +$event.target.value || undefined"><option value="">{{ materials[0].name }}</option><option v-for="m in materials.slice(1)" :key="m.id" :value="m.id">{{ m.name }}</option></select></label>
              <div class="fl-where"><span>Стороны изделия</span><span class="slope-sides">
                <label v-for="w in WHERE" :key="w.k" class="slope-side" :class="{ 'is-on': f.where.includes(w.k) }"><input type="checkbox" :checked="f.where.includes(w.k)" @change="toggle(w.k, $event.target.checked)">{{ w.t }}</label></span></div>
              <label>Припуск к длине, мм<input type="number" step="1" min="-1000" max="1000" v-model.number="f.add" :disabled="f.len > 0"></label>
              <label>Своя длина, мм<input type="number" step="1" min="0" max="20000" :value="f.len || ''" placeholder="по изделию" @input="f.len = +$event.target.value || 0"></label>
              <label>Штук{{ f.len > 0 ? '' : ' на сторону' }}<input type="number" step="1" min="1" max="999" v-model.number="f.qty"></label>
              <label class="fl-note">Пометка цеху<input type="text" maxlength="120" v-model.trim="f.note" placeholder="например, торцевые заглушки"></label>
            </div>
            <div class="fl-len" aria-live="polite">
              <template v-if="cuts.length"><b>Нарезать на одно изделие:</b>
                <span v-for="(p, i) in cuts" :key="i"><b>{{ mm(p.len) }}</b> мм × {{ p.qty }}<small v-if="p.where.length"> · {{ whereText(p.where) }}</small></span>
                <span class="muted">{{ num(area, 3) }} м² металла</span></template>
              <span v-else class="muted">Отметьте сторону изделия или впишите свою длину.</span>
            </div>
            <button type="button" class="link-btn fl-del" @click="drop">Убрать эту деталь</button>
          </fieldset>
          <p v-if="!materials.length" class="alert alert--error">В справочнике нет металла для отливов и нащельников. Добавьте его: «Материалы и цены → Подоконники, отливы, откосы».</p>
          <p v-if="depth && hasDrip" class="muted small">Обычный отлив {{ depth }} мм будет снят: его заменит отлив по размерам.</p>
        </div>
        <div class="modal__foot"><span v-if="bad" class="muted small">Заполните деталь {{ bad }}: все стороны, стороны изделия или длину.</span>
          <button type="button" class="btn btn--sm btn--ghost" @click="close">Отмена</button>
          <button type="button" class="btn btn--sm btn--primary" :disabled="locked || !!bad" @click="save">Готово</button></div>
      </div>
    </div>`,
  setup(props, { emit }) {
    const start = JSON.stringify(props.items || []);
    const list = ref(JSON.parse(start).map((f) => ({ where: [], ...f })));
    const cur = ref(0), adding = ref(false), hot = ref(-1), box = ref(null);
    const f = computed(() => list.value[cur.value]);
    const cuts = computed(() => (f.value ? pieces(f.value, boxOf(props.geometry, f.value.unit)) : []));
    const area = computed(() => cuts.value.reduce((s, p) => s + (p.len * p.qty * flat(f.value)) / 1e6, 0));
    const pic = computed(() => sketch(f.value, { hot: hot.value }));
    const bad = computed(() => list.value.findIndex((x) => !ready(x)) + 1);
    const hasDrip = computed(() => list.value.some((x) => x.kind === 'drip' && !x.unit && x.where.includes('bottom')));
    const flatDrip = computed(() => f.value?.shape === 'drip' && f.value.sides.length > 1 && +f.value.sides[0].a === 90 && sideOk(f.value.sides[1]));
    const icon = (k) => sketch({ ...blank(k), shape: k, sides: (k === 'free' ? [{ l: 30, a: 120, d: -1 }, { l: 50, a: 90, d: 1 }, { l: 40, a: 120, d: 1 }, { l: 20 }]
      : blank(k).sides.map((s, i) => ({ ...s, l: k === 'drip' && i === 1 ? 70 : k === 'drip' && i === 2 ? 15 : 30, a: k === 'drip' ? 100 : 90 }))) }, { w: 72, h: 44, labels: false });
    function add(k) {
      list.value.push(blank(k, recall()[k], 2 * (+props.geometry?.sill_overhang || 0)));
      cur.value = list.value.length - 1; adding.value = false;
    }
    function drop() { list.value.splice(cur.value, 1); cur.value = Math.max(0, cur.value - 1); }
    function toggle(k, on) { f.value.where = WHERE.map((w) => w.k).filter((w) => (w === k ? on : f.value.where.includes(w))); }
    const dirty = () => JSON.stringify(list.value) !== JSON.stringify(JSON.parse(start).map((x) => ({ where: [], ...x })));
    function close() { if (!dirty() || confirm('Закрыть без сохранения отливов и нащельников?')) emit('close'); }
    function save() {
      const seen = recall();
      for (const x of list.value) seen[x.shape] = x.sides;
      try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* приватный режим */ }
      emit('apply', JSON.parse(JSON.stringify(list.value)), hasDrip.value);
    }
    return { MAX_SIDES, SHAPES, WHERE, list, cur, adding, hot, box, f, cuts, area, pic, bad, hasDrip, flatDrip, icon, add, drop, toggle, close, save,
      flat, letter, mm, num, ready, shapeName, sideOk, whereText };
  },
  mounted() { this.$refs.box?.focus(); },
};
