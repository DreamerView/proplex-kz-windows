import { api } from '../api.js';
import { can } from '../auth.js';
import QuestionsEditor, { toEditor, fromEditor } from '../components/QuestionsEditor.js';

/** Редактор итогового теста участка: название, участок, порог, вопросы. По лучшему результату — пометка «к премии» / «под увольнение». */
export default {
  name: 'TrainingTestView',
  components: { QuestionsEditor },
  template: `
    <div class="tr-ed" :class="{ 'is-ro': ro }">
      <div class="tr-ed__bar">
        <router-link to="/hr/training" class="back">← Обучение</router-link>
        <span class="muted small">{{ dirty ? 'есть несохранённые изменения' : (t && t.id ? 'сохранено' : '') }}</span>
        <button v-if="!ro" type="button" class="btn btn--sm" :disabled="busy || !dirty" @click="save">{{ t && t.id ? 'Сохранить' : 'Создать тест' }}</button>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <template v-if="t">
        <section class="card">
          <h3 class="card__title">Итоговый тест</h3>
          <div class="tr-ed__grid">
            <label class="opt-f tr-ed__wide"><span>Название</span><input v-model.trim="t.title" :readonly="ro" @input="dirty = true"></label>
            <label class="opt-f"><span>Для кого</span><select v-model="t.area" :disabled="ro" @change="dirty = true"><option v-for="(x, a) in AREAS" :key="a" :value="a">{{ x }}</option></select></label>
            <label class="opt-f"><span>Сдан от, %</span><input type="number" min="1" max="100" v-model.number="t.pass_pct" :readonly="ro" @input="dirty = true"></label>
            <label class="sw tr-ed__on"><input type="checkbox" v-model="t.active" :disabled="ro" @change="dirty = true"><span class="sw__track"></span><span class="sw__t">{{ t.active ? 'Тест включён' : 'Выключен' }}</span></label>
            <label class="sw tr-ed__on" title="Тест появится у дилеров в разделе «Обучение»"><input type="checkbox" v-model="t.for_dealers" :disabled="ro" @change="dirty = true"><span class="sw__track"></span><span class="sw__t">{{ t.for_dealers ? 'Открыт дилерам' : 'Дилерам не виден' }}</span></label>
          </div>
          <p class="muted small">Сотрудник видит один итоговый тест — своего участка (если его нет — общий). Дилер видит все итоговые тесты, открытые дилерам. После итогового теста показываем только, где ошибся, без верных ответов.</p>
        </section>
        <section class="card">
          <h3 class="card__title">Вопросы <small class="muted">{{ t.questions.filter((q) => q.active).length }} в тесте</small></h3>
          <questions-editor :questions="t.questions" :readonly="ro" :errors="qErrors" @change="dirty = true" />
        </section>
        <div v-if="!ro && t.id" class="tr-ed__danger">
          <button type="button" class="btn btn--ghost btn--sm" @click="remove">Удалить тест</button>
          <small class="muted">Попытки сотрудников останутся в базе, но в результатах не будут видны. Можно просто выключить тест.</small>
        </div>
      </template>
    </div>
  `,
  data: () => ({ t: null, AREAS: { shop: 'Цех (сборка)', install: 'Монтаж', common: 'Общее для всех' }, error: '', qErrors: {}, busy: false, dirty: false }),
  computed: { ro() { return !can('training'); } },
  async mounted() {
    try {
      if (this.$route.params.id === 'new') {
        this.t = { id: null, title: 'Итоговый тест', area: 'shop', pass_pct: 70, active: true, for_dealers: false, questions: [] };
        this.dirty = true;
      } else this.take((await api.trainingTest(this.$route.params.id)).data);
    } catch (e) { this.error = e.message; }
  },
  beforeRouteLeave() {
    if (this.dirty && !this.ro && !confirm('Есть несохранённые изменения. Уйти без сохранения?')) return false;
    return true;
  },
  methods: {
    take(d) {
      this.t = { id: d.id, title: d.title, area: d.area, pass_pct: d.pass_pct, active: !!d.active, for_dealers: !!d.for_dealers, questions: toEditor(d.questions) };
      this.dirty = false;
    },
    async save() {
      this.busy = true;
      this.error = '';
      this.qErrors = {};
      const body = { title: this.t.title, area: this.t.area, pass_pct: this.t.pass_pct, active: this.t.active, for_dealers: this.t.for_dealers, questions: fromEditor(this.t.questions) };
      try {
        const isNew = !this.t.id;
        const r = isNew ? await api.createTest({ ...body, kind: 'final' }) : await api.updateTest(this.t.id, body);
        this.take(r.data);
        if (isNew) this.$router.replace('/hr/training/test/' + r.data.id);
      } catch (e) {
        this.qErrors = e.errors || {};
        this.error = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message;
      } finally { this.busy = false; }
    },
    async remove() {
      if (!confirm(`Удалить «${this.t.title}» со всеми вопросами?`)) return;
      try { await api.deleteTest(this.t.id); this.dirty = false; this.$router.push('/hr/training'); } catch (e) { this.error = e.message; }
    },
  },
};
