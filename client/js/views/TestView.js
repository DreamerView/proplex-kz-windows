import { api } from '../api.js';
import { md } from '../components/LessonCards.js';

/** Перемешать (варианты ответа каждый раз в другом порядке — не запомнить «второй сверху»). */
const shuffle = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

/**
 * Тест в кабинете: по одному вопросу на экран, крупные варианты. После урока — разбор с верными ответами и «почему»;
 * итоговый — только где ошибся (чтобы не выучили ответы наизусть).
 */
export default {
  name: 'TestView',
  template: `
    <div class="cab cab--page">
      <header class="cab-top cab-top--sub">
        <router-link :to="back" class="cab-back">← {{ t && t.lesson ? 'К уроку' : 'Обучение' }}</router-link>
        <small v-if="t && !res" class="cab-top__crumb">Вопрос {{ i + 1 }} из {{ qs.length }}</small>
      </header>
      <main class="cab-main">
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <p v-if="!t && !error" class="muted cab-load">Загружаю тест…</p>

        <template v-if="t && !res && qs.length">
          <section class="tv-head">
            <span class="cab-eyebrow">{{ t.kind === 'final' ? 'Итоговый тест' : 'Тест по уроку' }}</span>
            <b>{{ t.title }}</b>
            <small class="muted">проходной балл {{ t.pass_pct }}%<template v-if="t.best != null"> · ваш лучший результат {{ t.best }}%</template></small>
            <div class="cab-bar"><i :style="{ width: Math.round(i * 100 / qs.length) + '%' }"></i></div>
          </section>
          <section class="tv-q">
            <p class="tv-q__text" v-html="md(q.q)"></p>
            <small v-if="q.multi" class="tv-q__multi">Выберите все верные ответы</small>
            <button v-for="o in q.opts" :key="o.k" type="button" class="tv-opt" :class="{ 'is-on': picked(o.k), 'tv-opt--multi': q.multi }" @click="choose(o.k)">
              <span class="tv-opt__box">{{ picked(o.k) ? '✓' : '' }}</span><span v-html="md(o.t)"></span>
            </button>
          </section>
          <div class="tv-nav">
            <button type="button" class="btn btn--ghost" :disabled="i === 0" @click="i--">← Назад</button>
            <button v-if="i < qs.length - 1" type="button" class="btn" :disabled="!answered(q)" @click="i++">Дальше →</button>
            <button v-else type="button" class="btn" :disabled="busy || !allAnswered" @click="submit">{{ busy ? '…' : 'Проверить' }}</button>
          </div>
          <p v-if="i === qs.length - 1 && !allAnswered" class="small muted">Есть вопросы без ответа: {{ missing.join(', ') }}</p>
        </template>
        <p v-if="t && !qs.length" class="muted">В тесте пока нет вопросов.</p>

        <!-- Результат -->
        <template v-if="res">
          <section class="tv-res" :class="res.passed ? 'is-ok' : 'is-bad'">
            <div class="tv-res__big">{{ res.pct }}%</div>
            <b>{{ res.passed ? (res.pct === 100 ? 'Тест сдан без ошибок' : 'Тест сдан') : 'Тест не сдан' }}</b>
            <small>Верных ответов: {{ res.score }} из {{ res.total }} · проходной балл {{ res.pass_pct }}% · лучший результат {{ res.best }}% · попыток: {{ res.attempts }}</small>
            <small v-if="!res.passed">{{ t.lesson ? 'Повторите урок и пройдите тест ещё раз.' : 'Повторите уроки по темам вопросов с ошибками и пройдите тест повторно.' }}</small>
          </section>

          <section class="tv-review">
            <div v-for="(r, k) in reviewRows" :key="r.id" class="tv-rv" :class="r.ok ? 'is-ok' : 'is-bad'">
              <div class="tv-rv__q"><span class="tv-rv__mark">{{ r.ok ? '✓' : '✗' }}</span><span v-html="md(r.q)"></span></div>
              <template v-if="!res.final">
                <ul class="tv-rv__opts">
                  <li v-for="(o, n) in r.options" :key="n" :class="{ 'is-right': r.correct.includes(n), 'is-wrong': r.chosen.includes(n) && !r.correct.includes(n) }">
                    {{ r.correct.includes(n) ? '✓' : r.chosen.includes(n) ? '✗' : '·' }} <span v-html="md(o)"></span>
                  </li>
                </ul>
                <p v-if="r.why" class="tv-rv__why"><b>Пояснение:</b> <span v-html="md(r.why)"></span></p>
              </template>
            </div>
          </section>

          <div class="tv-nav">
            <button type="button" class="btn btn--ghost" @click="restart">Пройти повторно</button>
            <router-link :to="t.lesson && !res.passed ? '/me/lesson/' + t.lesson.id : '/me?tab=learn'" class="btn">{{ t.lesson && !res.passed ? 'Вернуться к уроку' : 'К списку уроков' }}</router-link>
          </div>
        </template>
      </main>
    </div>
  `,
  data: () => ({ t: null, qs: [], i: 0, ans: {}, res: null, error: '', busy: false }),
  computed: {
    q() { return this.qs[this.i]; },
    back() { return this.t?.lesson ? '/me/lesson/' + this.t.lesson.id : '/me?tab=learn'; },
    missing() { return this.qs.map((x, k) => (this.answered(x) ? null : k + 1)).filter(Boolean); },
    allAnswered() { return !this.missing.length; },
    reviewRows() {
      const byId = Object.fromEntries(this.qs.map((x) => [x.id, x]));
      return (this.res?.rows || []).map((r) => ({ ...r, q: byId[r.id]?.q || '', options: byId[r.id]?.options || [], chosen: r.chosen || [], correct: r.correct || [] }));
    },
  },
  async mounted() {
    try {
      this.t = (await api.cabinetTest(this.$route.params.id)).data;
      document.title = `${this.t.title} — Proplex Windows`;
      this.prepare();
    } catch (e) { this.error = e.message; }
  },
  methods: {
    md,
    prepare() {
      this.qs = this.t.questions.map((x) => ({ ...x, opts: shuffle(x.options.map((t, k) => ({ t, k }))) }));
      if (this.t.kind === 'final') this.qs = shuffle(this.qs);
      this.ans = {};
      this.i = 0;
      this.res = null;
    },
    picked(k) { return (this.ans[this.q.id] || []).includes(k); },
    answered(x) { return (this.ans[x.id] || []).length > 0; },
    choose(k) {
      const cur = this.ans[this.q.id] || [];
      if (this.q.multi) this.ans[this.q.id] = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
      else {
        this.ans[this.q.id] = [k];
        // Один ответ — сразу к следующему вопросу (кроме последнего)
        if (this.i < this.qs.length - 1) setTimeout(() => { if (this.ans[this.q.id]?.[0] === k) this.i++; }, 250);
      }
    },
    async submit() {
      this.busy = true;
      this.error = '';
      try {
        this.res = (await api.cabinetSubmit(this.t.id, this.ans)).data;
        this.t.best = this.res.best;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) { this.error = e.message; } finally { this.busy = false; }
    },
    restart() { this.prepare(); window.scrollTo({ top: 0 }); },
  },
};
