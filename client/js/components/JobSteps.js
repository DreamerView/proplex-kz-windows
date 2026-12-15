/**
 * Шаги задания в цех (страница задания): одна строка «1 Состав · 2 Раскрой профиля · … · 6 Цех».
 * У шага — номер (у готового — ✓) и короткий статус: «⚠ 2», «— не нужно», «3 из 8». Щелчок — перейти к шагу.
 * steps: [{ k, t, st: 'done' | 'warn' | 'todo' | 'na' | 'off', sub, hint }]; v-model — ключ текущего шага.
 * На узком экране строка листается вбок, текущий шаг всегда виден.
 */
export default {
  name: 'JobSteps',
  props: {
    steps: { type: Array, default: () => [] },
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  template: `
    <nav class="jstep no-print" aria-label="Шаги задания">
      <button v-for="(s, i) in steps" :key="s.k" type="button" class="jstep__s" :class="['is-' + s.st, { 'is-cur': s.k === modelValue }]"
              :aria-current="s.k === modelValue ? 'step' : null" :title="tip(s, i)" @click="$emit('update:modelValue', s.k)">
        <i>{{ s.st === 'done' ? '✓' : i + 1 }}</i><span>{{ s.t }}</span><small v-if="s.sub">{{ s.sub }}</small>
      </button>
    </nav>`,
  watch: {
    modelValue() { this.$nextTick(this.reveal); },
  },
  mounted() { this.reveal(); },
  methods: {
    tip(s, i) {
      const st = { done: 'готово', warn: 'есть замечания', na: 'не нужно', off: 'нет доступа' }[s.st];
      return 'Шаг ' + (i + 1) + ': ' + s.t + (st ? ' — ' + st : '') + (s.hint ? '. ' + s.hint : '');
    },
    /** Строка шагов шире экрана — прокрутить её так, чтобы текущий шаг был виден (страницу по вертикали не двигаем). */
    reveal() {
      const nav = this.$el, b = nav && nav.querySelector && nav.querySelector('.is-cur');
      if (!b || nav.scrollWidth <= nav.clientWidth) return;
      if (b.offsetLeft < nav.scrollLeft) nav.scrollLeft = Math.max(0, b.offsetLeft - 24);
      else if (b.offsetLeft + b.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = b.offsetLeft + b.offsetWidth - nav.clientWidth + 24;
    },
  },
};
