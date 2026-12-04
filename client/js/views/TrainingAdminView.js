import { api } from '../api.js';
import { can } from '../auth.js';

/**
 * Отдел кадров → Обучение: все уроки по участкам и темам, тесты уроков и итоговые.
 * Править может право «обучение»; отдел кадров без него — только смотрит.
 */
export default {
  name: 'TrainingAdminView',
  template: `
    <div class="hr tr">
      <div class="hr-bar">
        <div class="chips">
          <button v-for="a in AREA_CHIPS" :key="a.k" type="button" class="chip" :class="{ 'is-active': area === a.k }" @click="area = a.k">{{ a.t }} <b>{{ count(a.k) }}</b></button>
        </div>
        <div v-if="can('training')" class="btn-row btn-row--tight">
          <router-link to="/hr/training/lesson/new" class="btn btn--sm">＋ Урок</router-link>
          <router-link to="/hr/training/test/new" class="btn btn--ghost btn--sm">＋ Итоговый тест</router-link>
          <button type="button" class="btn btn--ghost btn--sm" :disabled="busy" @click="seed" title="Вернуть стартовые уроки, которых нет (существующие не трогаются)">Стартовые уроки</button>
        </div>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-if="msg" class="alert alert--ok">{{ msg }}</p>
      <p v-if="!can('training')" class="muted small">Смотреть можно, править уроки и вопросы — с правом «обучение: править уроки и тесты».</p>

      <section v-for="g in groups" :key="g.key" class="card tr-group">
        <div class="card__head"><h3 class="card__title">{{ g.block }}</h3><span class="pill pill--xs" :class="AREA_TONE[g.area]">{{ d.areas[g.area] }}</span></div>
        <router-link v-for="(l, k) in g.lessons" :key="l.id" :to="'/hr/training/lesson/' + l.id" class="tr-row" :class="{ 'is-off': !+l.active }">
          <span class="cab-num">{{ k + 1 }}</span>
          <span class="tr-row__t"><b>{{ l.title }}</b>
            <small>{{ l.cards_count }} карточек<template v-if="l.videos"> · видео: {{ l.videos }}</template><template v-if="l.minutes"> · {{ l.minutes }} мин</template>
              · {{ l.tests.length ? 'тест: ' + l.tests[0].questions + ' вопр.' : 'без теста' }}</small></span>
          <span v-if="!+l.active" class="pill pill--xs pill--gray">выключен</span>
          <span class="tr-row__go">›</span>
        </router-link>
      </section>

      <section v-if="d" class="card tr-group">
        <div class="card__head"><h3 class="card__title">Итоговые тесты</h3></div>
        <router-link v-for="t in finals" :key="t.id" :to="'/hr/training/test/' + t.id" class="tr-row" :class="{ 'is-off': !t.active }">
          <span class="cab-num">И</span>
          <span class="tr-row__t"><b>{{ t.title }}</b><small>{{ d.areas[t.area] }} · {{ t.questions }} вопросов · сдать от {{ t.pass_pct }}%</small></span>
          <span v-if="!t.active" class="pill pill--xs pill--gray">выключен</span>
          <span class="tr-row__go">›</span>
        </router-link>
        <p v-if="!finals.length" class="muted small">Итоговых тестов нет.</p>
      </section>
      <p v-if="d && !d.lessons.length" class="muted">Уроков нет. Нажмите «Стартовые уроки», чтобы загрузить готовые.</p>
    </div>
  `,
  data: () => ({
    d: null, error: '', msg: '', busy: false, area: '',
    AREA_CHIPS: [{ k: '', t: 'Все' }, { k: 'common', t: 'Общее' }, { k: 'shop', t: 'Цех' }, { k: 'install', t: 'Монтаж' }],
    AREA_TONE: { common: 'pill--gray', shop: 'pill--orange', install: 'pill--blue' },
  }),
  computed: {
    groups() {
      const out = [];
      for (const l of this.d?.lessons || []) {
        if (this.area && l.area !== this.area) continue;
        const key = l.area + '|' + (l.block || '');
        let g = out.find((x) => x.key === key);
        if (!g) out.push(g = { key, area: l.area, block: l.block || 'Без темы', lessons: [] });
        g.lessons.push(l);
      }
      return out;
    },
    finals() { return (this.d?.finals || []).filter((t) => !this.area || t.area === this.area); },
  },
  mounted() { this.load(); },
  methods: {
    can,
    count(k) { return (this.d?.lessons || []).filter((l) => !k || l.area === k).length; },
    async load() { try { this.d = await api.training(); } catch (e) { this.error = e.message; } },
    async seed() {
      this.busy = true;
      this.error = this.msg = '';
      try {
        const r = await api.trainingSeed();
        this.d = r;
        this.msg = r.added ? `Добавлено уроков и тестов: ${r.added}` : 'Все стартовые уроки уже на месте';
      } catch (e) { this.error = e.message; } finally { this.busy = false; }
    },
  },
};
