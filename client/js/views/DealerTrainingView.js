import { api } from '../api.js';
import LessonView from './LessonView.js';
import TestView from './TestView.js';

/**
 * Раздел дилера «Обучение»: уроки по цеху и монтажу, которые завод открыл дилерам (отметка «Открыт дилерам» в редакторе урока),
 * тесты уроков и открытые дилерам итоговые тесты. Урок и тест — те же экраны, что у сотрудника (LessonView, TestView),
 * только данные и файлы — из раздела дилера (/dealer/training…), ссылки — на его страницы.
 */
export default {
  name: 'DealerTrainingView',
  template: `
    <div class="cab cab--page cab--dlr">
      <main class="cab-main">
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <p v-if="!d && !error" class="muted cab-load">Загружаю…</p>
        <template v-if="d">
          <section class="card cab-card cab-prog">
            <div class="cab-card__head"><b>Обучение от завода</b></div>
            <p class="small muted dtr-lead">Как устроен цех и как правильно монтировать наши окна: технические моменты, которые нужно знать дилеру.</p>
            <template v-if="d.progress.lessons_total">
              <div class="statline">
                <span>Уроков <b>{{ d.progress.lessons_done }}/{{ d.progress.lessons_total }}</b></span>
                <span v-if="d.progress.tests_total">тестов сдано <b>{{ d.progress.tests_passed }}/{{ d.progress.tests_total }}</b></span>
              </div>
              <div class="cab-bar"><i :style="{ width: pct + '%' }"></i></div>
            </template>
          </section>

          <div v-if="d.areas.length > 1" class="chips dtr-chips">
            <button type="button" class="chip" :class="{ 'is-active': !area }" @click="area = ''">Все</button>
            <button v-for="a in d.areas" :key="a.area" type="button" class="chip" :class="{ 'is-active': area === a.area }" @click="area = a.area">{{ a.name }}</button>
          </div>

          <template v-for="a in shown" :key="a.area">
            <h2 v-if="d.areas.length > 1" class="dtr-area">{{ a.name }}</h2>
            <section v-for="b in a.blocks" :key="a.area + '|' + b.name" class="cab-block">
              <h3 v-if="b.name" class="cab-block__t">{{ b.name }}</h3>
              <router-link v-for="l in b.lessons" :key="l.id" :to="'/dealer/training/lesson/' + l.id" class="cab-lesson" :class="{ 'is-done': l.done && (!l.test || l.test.passed) }">
                <span class="cab-num">{{ l.n }}</span>
                <span class="cab-lesson__t">
                  <b>{{ l.title }}</b>
                  <small>
                    <template v-if="l.minutes">{{ l.minutes }} мин</template>
                    <template v-if="l.test">{{ l.minutes ? ' · ' : '' }}тест: {{ l.test.best != null ? 'лучший ' + l.test.best + '%' : 'не сдан' }}</template>
                  </small>
                </span>
                <span v-if="l.test && l.test.passed" class="cab-badge cab-badge--ok">сдан</span>
                <span v-else-if="l.test && l.test.attempts" class="cab-badge cab-badge--bad">пересдать</span>
                <span v-else-if="l.done" class="cab-badge">изучен</span>
                <span v-else class="cab-badge cab-badge--new">›</span>
              </router-link>
            </section>
          </template>

          <section v-for="f in finals" :key="f.id" class="card cab-card cab-final" :class="{ 'is-ok': f.passed }">
            <span class="cab-eyebrow">Итоговый тест{{ f.area_name && f.area !== 'common' ? ' · ' + f.area_name : '' }}</span>
            <div class="cab-card__head"><b>{{ f.title }}</b><small class="muted">{{ f.questions }} вопр. · проходной балл {{ f.pass_pct }}%</small></div>
            <p v-if="f.best != null" class="small">Лучший результат: <b>{{ f.best }}%</b> · попыток: {{ f.attempts }}{{ f.passed ? ' · сдан' : ' · не сдан' }}</p>
            <router-link :to="'/dealer/training/test/' + f.id" class="cab-big cab-big--test">{{ f.attempts ? 'Пройти ещё раз' : 'Пройти итоговый тест' }}</router-link>
          </section>

          <section v-if="!d.areas.length && !d.finals.length" class="card cab-card dtr-empty">
            <b>Уроков пока нет</b>
            <p class="small muted">Здесь появятся уроки по цеху и монтажу, когда завод откроет их дилерам.</p>
          </section>
        </template>
      </main>
    </div>
  `,
  data: () => ({ d: null, error: '', area: '' }),
  computed: {
    shown() { return (this.d?.areas || []).filter((a) => !this.area || a.area === this.area); },
    finals() { return (this.d?.finals || []).filter((f) => !this.area || f.area === this.area || f.area === 'common'); },
    pct() { const p = this.d?.progress; return p && p.lessons_total ? Math.round(p.lessons_done * 100 / p.lessons_total) : 0; },
  },
  async mounted() {
    try { this.d = await api.dealerTraining(); } catch (e) { this.error = e.message; }
  },
};

/** Шаблон экрана сотрудника → для дилера: ссылки «к списку» и «к уроку» — в раздел дилера, вид — внутри окна программы. */
const toDealer = (tpl) => tpl
  .replaceAll("'/me/lesson/'", "'/dealer/training/lesson/'")
  .replaceAll("'/me?tab=learn'", "'/dealer/training'")
  .replaceAll('to="/me?tab=learn"', 'to="/dealer/training"')
  .replace('class="cab cab--page"', 'class="cab cab--page cab--dlr"');

// render не копируем: если экран сотрудника уже открывали, Vue мог положить в него собранный шаблон
const { render: _lr, ...lessonBase } = LessonView;
const { render: _tr, ...testBase } = TestView;

/** Урок для дилера: карточки (файлы — через /api/dealer/training/files), «изучен», тест урока, соседние уроки. */
export const DealerLessonView = {
  ...lessonBase,
  name: 'DealerLessonView',
  template: toDealer(LessonView.template),
  async mounted() {
    try {
      const r = await api.dealerLesson(this.$route.params.id);
      this.l = r.data;
      this.files = r.files || {};
      document.title = `${this.l.title} — Proplex Windows`;
    } catch (e) { this.error = e.message; }
  },
  methods: {
    ...LessonView.methods,
    async markDone() {
      this.busy = true;
      try {
        await api.dealerLessonDone(this.l.id);
        this.l.done = true;
      } catch (e) { this.error = e.message; } finally { this.busy = false; }
    },
    async toTest() {
      if (!this.l.done) await this.markDone();
      if (!this.error) this.$router.push('/dealer/training/test/' + this.l.test.id);
    },
  },
};

/** Тест для дилера: по вопросу на экран; после урока — разбор с ответами, итоговый — только где ошибся (решает сервер). */
export const DealerTestView = {
  ...testBase,
  name: 'DealerTestView',
  template: toDealer(TestView.template),
  computed: {
    ...TestView.computed,
    back() { return this.t?.lesson ? '/dealer/training/lesson/' + this.t.lesson.id : '/dealer/training'; },
  },
  async mounted() {
    try {
      this.t = (await api.dealerTest(this.$route.params.id)).data;
      document.title = `${this.t.title} — Proplex Windows`;
      this.prepare();
    } catch (e) { this.error = e.message; }
  },
  methods: {
    ...TestView.methods,
    async submit() {
      this.busy = true;
      this.error = '';
      try {
        this.res = (await api.dealerSubmitTest(this.t.id, this.ans)).data;
        this.t.best = this.res.best;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) { this.error = e.message; } finally { this.busy = false; }
    },
  },
};
