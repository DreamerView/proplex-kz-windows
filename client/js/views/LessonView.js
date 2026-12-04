import { api } from '../api.js';
import LessonCards, { md } from '../components/LessonCards.js';

/** Урок в кабинете сотрудника: карточки, «Я изучил», тест урока, соседние уроки. */
export default {
  name: 'LessonView',
  components: { LessonCards },
  template: `
    <div class="cab cab--page">
      <header class="cab-top cab-top--sub">
        <router-link to="/me?tab=learn" class="cab-back">← Обучение</router-link>
        <small v-if="l" class="cab-top__crumb">{{ l.block }}</small>
      </header>
      <main class="cab-main">
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <p v-if="!l && !error" class="muted cab-load">Загружаю урок…</p>
        <template v-if="l">
          <section class="lc-hero">
            <span class="cab-eyebrow">{{ l.block || 'Урок' }}</span>
            <h1 class="lc-hero__t">{{ l.title }}</h1>
            <small class="lc-hero__min">{{ l.minutes ? 'Время на изучение: ' + l.minutes + ' мин' : '' }}{{ l.test ? (l.minutes ? ' · ' : '') + 'тест: ' + l.test.questions + ' ' + plural(l.test.questions) : '' }}</small>
            <p v-if="l.intro" class="lc-hero__intro" v-html="md(l.intro)"></p>
          </section>

          <lesson-cards :cards="l.cards" :files="files" />

          <section class="lc-end">
            <template v-if="l.test">
              <p class="small">Тест по уроку: <b>{{ l.test.questions }}</b> {{ plural(l.test.questions) }}, проходной балл {{ l.test.pass_pct }}%.
                <template v-if="l.test.best != null"><br>Ваш лучший результат: <b>{{ l.test.best }}%</b>{{ l.test.passed ? ' — тест сдан' : ' — тест не сдан' }}</template></p>
              <button type="button" class="cab-big cab-big--test" :disabled="busy" @click="toTest">{{ l.done ? (l.test.attempts ? 'Пройти тест повторно' : 'Пройти тест') : 'Урок изучен — перейти к тесту' }}</button>
            </template>
            <template v-else>
              <button v-if="!l.done" type="button" class="cab-big cab-big--in" :disabled="busy" @click="markDone">Отметить урок изученным</button>
              <p v-else class="alert alert--ok">Урок изучен</p>
            </template>
            <div class="lc-nav">
              <router-link v-if="l.prev" :to="'/me/lesson/' + l.prev.id" class="lc-nav__a">← {{ l.prev.title }}</router-link><span v-else></span>
              <router-link v-if="l.next" :to="'/me/lesson/' + l.next.id" class="lc-nav__a lc-nav__a--next">{{ l.next.title }} →</router-link>
            </div>
          </section>
        </template>
      </main>
    </div>
  `,
  data: () => ({ l: null, files: {}, error: '', busy: false }),
  async mounted() {
    try {
      const r = await api.cabinetLesson(this.$route.params.id);
      this.l = r.data;
      this.files = r.files || {};
      document.title = `${this.l.title} — Proplex Windows`;
    } catch (e) { this.error = e.message; }
  },
  methods: {
    md,
    plural(n) { return n % 10 === 1 && n % 100 !== 11 ? 'вопрос' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'вопроса' : 'вопросов'; },
    async markDone() {
      this.busy = true;
      try {
        await api.cabinetLessonDone(this.l.id);
        this.l.done = true;
      } catch (e) { this.error = e.message; } finally { this.busy = false; }
    },
    async toTest() {
      if (!this.l.done) await this.markDone();
      if (!this.error) this.$router.push('/me/test/' + this.l.test.id);
    },
  },
};
