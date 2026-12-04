/**
 * Вопросы теста: текст, варианты (галочка — верный; несколько галочек — вопрос «выберите все верные»), объяснение «почему».
 * Меняет переданный массив на месте (v-model не нужен) и сообщает об изменениях событием change.
 */
export default {
  name: 'QuestionsEditor',
  props: { questions: { type: Array, required: true }, readonly: Boolean, errors: { type: Object, default: () => ({}) } },
  emits: ['change'],
  template: `
    <div class="qe">
      <div v-for="(q, i) in questions" :key="q._k" class="qe-q" :class="{ 'is-off': !q.active, 'is-err': errors['q' + (i + 1)] }">
        <div class="qe-q__head">
          <b>Вопрос {{ i + 1 }}</b>
          <span v-if="q.correct.length > 1" class="pill pill--xs pill--violet">несколько верных</span>
          <span class="qe-q__tools" v-if="!readonly">
            <label class="qe-on" title="Выключенный вопрос не попадает в тест"><input type="checkbox" v-model="q.active" @change="ch"> в тесте</label>
            <button type="button" class="icon-btn icon-btn--xs" :disabled="i === 0" @click="move(i, -1)" title="Выше">↑</button>
            <button type="button" class="icon-btn icon-btn--xs" :disabled="i === questions.length - 1" @click="move(i, 1)" title="Ниже">↓</button>
            <button type="button" class="icon-btn icon-btn--xs icon-btn--danger" @click="del(i)" title="Удалить вопрос">✕</button>
          </span>
        </div>
        <textarea v-model="q.q" rows="2" :readonly="readonly" placeholder="Текст вопроса" @input="ch"></textarea>
        <div v-for="(o, k) in q.options" :key="k" class="qe-opt" :class="{ 'is-right': q.correct.includes(k) }">
          <label class="qe-opt__ok" title="Верный ответ"><input type="checkbox" :checked="q.correct.includes(k)" :disabled="readonly" @change="toggle(q, k)"></label>
          <input v-model="q.options[k]" :readonly="readonly" :placeholder="'Вариант ' + (k + 1)" @input="ch">
          <button v-if="!readonly && q.options.length > 2" type="button" class="icon-btn icon-btn--xs" @click="delOpt(q, k)" title="Убрать вариант">✕</button>
        </div>
        <button v-if="!readonly && q.options.length < 8" type="button" class="link-btn small" @click="q.options.push(''); ch()">＋ вариант</button>
        <input v-model="q.why" class="qe-why" :readonly="readonly" placeholder="Почему так (покажем после теста урока): что будет, если ошибиться" @input="ch">
        <p v-if="errors['q' + (i + 1)]" class="alert alert--error">{{ errors['q' + (i + 1)] }}</p>
      </div>
      <button v-if="!readonly" type="button" class="btn btn--ghost btn--sm" @click="add">＋ Вопрос</button>
      <p v-if="!questions.length" class="muted small">Вопросов нет.</p>
    </div>
  `,
  methods: {
    ch() { this.$emit('change'); },
    add() { this.questions.push(newQuestion()); this.ch(); },
    del(i) { if (confirm('Удалить вопрос?')) { this.questions.splice(i, 1); this.ch(); } },
    move(i, d) { const x = this.questions.splice(i, 1)[0]; this.questions.splice(i + d, 0, x); this.ch(); },
    toggle(q, k) { q.correct = q.correct.includes(k) ? q.correct.filter((x) => x !== k) : [...q.correct, k].sort(); this.ch(); },
    delOpt(q, k) {
      q.options.splice(k, 1);
      q.correct = q.correct.filter((x) => x !== k).map((x) => (x > k ? x - 1 : x));
      this.ch();
    },
  },
};

let seq = 0;
export const newQuestion = () => ({ _k: 'n' + ++seq, id: null, q: '', options: ['', '', ''], correct: [], why: '', active: true });
/** С сервера → в редактор (ключ для списка, active как флажок). */
export const toEditor = (qs) => (qs || []).map((q) => ({ _k: 'q' + q.id, id: q.id, q: q.q, options: q.options.slice(), correct: (q.correct || []).slice(), why: q.why || '', active: !!q.active }));
/** Из редактора → на сервер. */
export const fromEditor = (qs) => qs.map((q) => ({ id: q.id, q: q.q, options: q.options, correct: q.correct, why: q.why, active: q.active }));
