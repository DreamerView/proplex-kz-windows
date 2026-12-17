import { api } from '../api.js';
import { can } from '../auth.js';
import LessonCards, { CARD_TYPES, videoOf } from '../components/LessonCards.js';
import QuestionsEditor, { toEditor, fromEditor } from '../components/QuestionsEditor.js';
import { uploadFile, shrinkImage, LIMITS, fileSize } from '../upload.js';

let seq = 0;
const k = () => 'c' + ++seq;
/** Какие поля у карточки каждого типа. */
const FIELDS = {
  text: ['title', 'text', 'media'], rule: ['title', 'do', 'dont', 'then', 'media'], danger: ['title', 'text', 'then', 'media'],
  fact: ['title', 'text', 'media'], check: ['title', 'text', 'items'], image: ['title', 'media', 'text'], video: ['title', 'video', 'text'],
  case: ['title', 'media', 'text', 'cause', 'fix', 'prevent'], doc: ['title', 'status', 'text', 'docs'],
};
const LABELS = { title: 'Заголовок', text: 'Текст', do: 'Правильно — как делать', dont: 'Неправильно — как не делать', then: 'Последствия ошибки', items: 'Пункты — каждый с новой строки',
  cause: 'Почему так вышло — что сделали не так', fix: 'Как исправить', prevent: 'Как не допустить',
  status: 'Статус — например: «Действует в РК» или «Каталог производителя»' };
/** Подписи полей, которые у «случая с объекта» означают другое. */
const CASE_LABELS = { title: 'Заголовок — коротко, что за беда', text: 'Что случилось — что увидел клиент или мастер' };
/** …и у документа. */
const DOC_LABELS = { title: 'Документ — номер и название, например: ГОСТ 30674-99 «Блоки оконные из ПВХ профилей»', text: 'Что в нём главное для нас — своими словами, с пунктами' };
const TEXT_FIELDS = ['text', 'do', 'dont', 'then', 'cause', 'fix', 'prevent'];

/**
 * Редактор урока: поля, карточки (шаг, «делай / не делай → что будет», опасно, цифра, чек-лист, картинка, видео),
 * свои фото и видео (загрузка кусками), тест урока. Справа (на телефоне — вкладкой) — как увидит сотрудник.
 */
export default {
  name: 'TrainingLessonView',
  components: { LessonCards, QuestionsEditor },
  template: `
    <div class="tr-ed" :class="{ 'is-ro': ro }">
      <div class="tr-ed__bar">
        <router-link to="/hr/training" class="back">← Обучение</router-link>
        <div class="seg seg--sm tr-ed__mode"><button type="button" :class="{ 'is-active': !preview }" @click="preview = false">Редактор</button>
          <button type="button" :class="{ 'is-active': preview }" @click="preview = true">Как увидит сотрудник</button></div>
        <span class="muted small">{{ dirty ? 'есть несохранённые изменения' : (l && l.id ? 'сохранено' : '') }}</span>
        <button v-if="!ro" type="button" class="btn btn--sm" :disabled="busy || !dirty" @click="save">{{ l && l.id ? 'Сохранить' : 'Создать урок' }}</button>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-if="ro" class="muted small">Только просмотр: править уроки может право «обучение».</p>

      <div v-if="l" class="tr-ed__cols" :class="{ 'show-preview': preview }">
        <div class="tr-ed__form">
          <section class="card">
            <div class="tr-ed__grid">
              <label class="opt-f tr-ed__wide"><span>Название урока</span><input v-model.trim="l.title" :readonly="ro" maxlength="160" @input="touch"></label>
              <label class="opt-f"><span>Участок</span>
                <select v-model="l.area" :disabled="ro" @change="touch"><option v-for="(t, a) in AREAS" :key="a" :value="a">{{ t }}</option></select></label>
              <label class="opt-f tr-ed__wide"><span>Тема (блок)</span><input v-model.trim="l.block" :readonly="ro" list="tr-blocks" maxlength="80" @input="touch">
                <datalist id="tr-blocks"><option v-for="b in blocks" :key="b" :value="b"></option></datalist></label>
              <label class="opt-f"><span>Минут на урок</span><input type="number" min="0" max="255" v-model.number="l.minutes" :readonly="ro" @input="touch"></label>
              <label class="opt-f"><span>Порядок</span><input type="number" v-model.number="l.sort" :readonly="ro" @input="touch"></label>
              <label class="sw tr-ed__on"><input type="checkbox" v-model="l.active" :disabled="ro" @change="touch"><span class="sw__track"></span><span class="sw__t">{{ l.active ? 'Урок виден сотрудникам' : 'Выключен — сотрудники не видят' }}</span></label>
              <label class="sw tr-ed__on" title="Урок и его тест появятся у дилеров в разделе «Обучение»"><input type="checkbox" v-model="l.for_dealers" :disabled="ro" @change="touch"><span class="sw__track"></span><span class="sw__t">{{ l.for_dealers ? (l.active ? 'Открыт дилерам' : 'Открыт дилерам, но урок выключен') : 'Дилерам не виден' }}</span></label>
              <label class="opt-f tr-ed__wide"><span>Вступление — зачем этот урок (1–3 предложения)</span><textarea v-model="l.intro" :readonly="ro" rows="3" @input="touch"></textarea></label>
            </div>
            <p class="muted small">В тексте: **жирный** — двумя звёздочками с каждой стороны. Пишите коротко и по делу: как правильно, как неправильно и к чему приводит ошибка.</p>
          </section>

          <section v-for="(c, i) in cards" :key="c._k" class="card tr-card" :class="'tr-card--' + c.t">
            <div class="tr-card__head">
              <span class="tr-card__n">{{ i + 1 }}</span>
              <select v-model="c.t" :disabled="ro" @change="touch"><option v-for="x in CARD_TYPES" :key="x.t" :value="x.t">{{ x.label }}</option></select>
              <span v-if="!ro" class="tr-card__tools">
                <button type="button" class="icon-btn icon-btn--xs" :disabled="i === 0" @click="move(i, -1)" title="Выше">↑</button>
                <button type="button" class="icon-btn icon-btn--xs" :disabled="i === cards.length - 1" @click="move(i, 1)" title="Ниже">↓</button>
                <button type="button" class="icon-btn icon-btn--xs icon-btn--danger" @click="del(i)" title="Удалить карточку">✕</button>
              </span>
            </div>
            <template v-for="f in FIELDS[c.t]" :key="f">
              <label v-if="f === 'title'" class="opt-f"><span>{{ label(c, 'title') }}</span><input v-model="c.title" :readonly="ro" maxlength="160" @input="touch"></label>
              <label v-else-if="f === 'status'" class="opt-f"><span>{{ LABELS.status }}</span><input v-model="c.status" :readonly="ro" maxlength="160" @input="touch"></label>
              <div v-else-if="f === 'docs'" class="tr-media">
                <label class="opt-f"><span>Ссылка на текст документа <small class="muted">(официальный сайт; и / или загрузите свой PDF или фото страниц)</small></span>
                  <input v-model.trim="c.url" :readonly="ro" placeholder="https://…" @input="touch"></label>
                <div class="tr-media__file">
                  <template v-if="c.file"><span>Файл: {{ fileName(c.file) }}</span><button v-if="!ro" type="button" class="link-btn small" @click="c.file = null; touch()">убрать</button></template>
                  <template v-else-if="!ro"><label class="btn btn--ghost btn--xs">загрузить PDF / фото<input type="file" accept="application/pdf,image/*" hidden @change="upload(c, $event)"></label></template>
                </div>
                <div v-if="up[c._k] != null" class="sf-prog"><i :style="{ width: Math.round(up[c._k] * 100) + '%' }"></i><span>{{ Math.round(up[c._k] * 100) }}%</span></div>
              </div>
              <label v-else-if="f === 'items'" class="opt-f"><span>{{ LABELS.items }}</span><textarea v-model="c.itemsText" :readonly="ro" rows="4" @input="touch"></textarea></label>
              <label v-else-if="TEXT_FIELDS.includes(f)" class="opt-f" :class="'tr-f--' + f"><span>{{ label(c, f) }}</span>
                <textarea v-model="c[f]" :readonly="ro" :rows="f === 'text' ? 3 : 2" @input="touch"></textarea></label>
              <div v-else-if="f === 'video'" class="tr-media">
                <label class="opt-f"><span>Ссылка на видео — YouTube или Rutube</span>
                  <input v-model.trim="c.url" :readonly="ro || !!c.file" placeholder="https://www.youtube.com/watch?v=…" @input="touch"></label>
                <small v-if="c.url && !c.file" class="muted">{{ videoHint(c.url) }}</small>
                <div class="tr-media__file">
                  <template v-if="c.file"><span>Видео: {{ fileName(c.file) }}</span><button v-if="!ro" type="button" class="link-btn small" @click="c.file = null; touch()">убрать</button></template>
                  <template v-else-if="!ro">или <label class="btn btn--ghost btn--xs">загрузить своё видео<input type="file" accept="video/mp4,video/webm,video/quicktime" hidden @change="upload(c, $event)"></label>
                    <small class="muted">MP4 / WebM / MOV до {{ LIMITS.lesson.mb }} МБ</small></template>
                </div>
                <div v-if="up[c._k] != null" class="sf-prog"><i :style="{ width: Math.round(up[c._k] * 100) + '%' }"></i><span>{{ Math.round(up[c._k] * 100) }}%</span></div>
              </div>
              <div v-else-if="f === 'media'" class="tr-media">
                <label class="opt-f"><span>{{ c.t === 'case' ? 'Фото с объекта или схема — ссылка' : 'Картинка — ссылка' }} <small class="muted">(или загрузите файл — можно сразу с камеры телефона)</small></span>
                  <input v-model.trim="c.img" :readonly="ro || !!c.file" placeholder="https://… или /client/img/training/…" @input="touch"></label>
                <div class="tr-media__file">
                  <template v-if="c.file"><span>{{ isVideo(c.file) ? 'Видео' : 'Файл' }}: {{ fileName(c.file) }}</span><button v-if="!ro" type="button" class="link-btn small" @click="c.file = null; touch()">убрать</button></template>
                  <template v-else-if="!ro"><label class="btn btn--ghost btn--xs">загрузить фото / видео / PDF<input type="file" :accept="LIMITS.lesson.accept" hidden @change="upload(c, $event)"></label></template>
                </div>
                <div v-if="up[c._k] != null" class="sf-prog"><i :style="{ width: Math.round(up[c._k] * 100) + '%' }"></i><span>{{ Math.round(up[c._k] * 100) }}%</span></div>
              </div>
            </template>
          </section>

          <section v-if="!ro" class="card tr-add">
            <b>＋ Карточка</b>
            <div class="btn-row btn-row--tight">
              <button v-for="x in CARD_TYPES" :key="x.t" type="button" class="btn btn--ghost btn--sm" @click="add(x.t)">{{ x.label }}</button>
            </div>
          </section>

          <section class="card">
            <div class="card__head">
              <h3 class="card__title">Тест после урока</h3>
              <button v-if="!test && !ro" type="button" class="btn btn--ghost btn--sm" @click="newTest">＋ Добавить тест</button>
            </div>
            <template v-if="test">
              <div class="tr-ed__grid">
                <label class="opt-f tr-ed__wide"><span>Название</span><input v-model.trim="test.title" :readonly="ro" @input="touch"></label>
                <label class="opt-f"><span>Сдан от, %</span><input type="number" min="1" max="100" v-model.number="test.pass_pct" :readonly="ro" @input="touch"></label>
                <label class="sw tr-ed__on"><input type="checkbox" v-model="test.active" :disabled="ro" @change="touch"><span class="sw__track"></span><span class="sw__t">{{ test.active ? 'Тест включён' : 'Выключен' }}</span></label>
              </div>
              <questions-editor :questions="test.questions" :readonly="ro" :errors="qErrors" @change="touch" />
              <button v-if="!ro && test.id" type="button" class="link-btn small tr-del" @click="removeTest">Удалить тест урока</button>
            </template>
            <p v-else class="muted small">Без теста урок считается пройденным по кнопке «Я изучил».</p>
          </section>

          <div v-if="!ro && l.id" class="tr-ed__danger">
            <button type="button" class="btn btn--ghost btn--sm" @click="removeLesson">Удалить урок</button>
            <small class="muted">Удалится вместе с тестом; результаты сотрудников по нему перестанут учитываться. Можно просто выключить урок.</small>
          </div>
        </div>

        <div class="tr-ed__preview">
          <div class="tr-phone">
            <div class="cab cab--page cab--preview">
              <main class="cab-main">
                <section class="lc-hero">
                  <span class="cab-eyebrow">{{ l.block || 'Урок' }}</span>
                  <h1 class="lc-hero__t">{{ l.title || 'Название урока' }}</h1>
                  <small v-if="l.minutes" class="lc-hero__min">Время на изучение: {{ l.minutes }} мин</small>
                  <p v-if="l.intro" class="lc-hero__intro">{{ l.intro }}</p>
                </section>
                <lesson-cards :cards="previewCards" :files="files" />
              </main>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  data: () => ({ l: null, cards: [], test: null, files: {}, blocks: [], AREAS: { common: 'Общее для всех', shop: 'Цех (сборка)', install: 'Монтаж' },
    error: '', qErrors: {}, busy: false, dirty: false, preview: false, up: {}, CARD_TYPES, FIELDS, LABELS, TEXT_FIELDS, LIMITS }),
  computed: {
    ro() { return !can('training'); },
    previewCards() { return this.cards.map(toCard); },
  },
  async mounted() {
    window.addEventListener('beforeunload', this.guard);
    try {
      const idx = await api.training();
      this.AREAS = idx.areas;
      this.blocks = [...new Set(idx.lessons.map((x) => x.block).filter(Boolean))];
      if (this.$route.params.id === 'new') {
        const area = ['shop', 'install', 'common'].includes(this.$route.query.area) ? this.$route.query.area : 'shop';
        this.l = { id: null, title: '', area, block: '', minutes: 5, sort: Math.max(0, ...idx.lessons.map((x) => +x.sort)) + 10, active: true, for_dealers: false, intro: '' };
        this.cards = [fromCard({ t: 'rule' })];
        this.dirty = true;
      } else await this.load();
    } catch (e) { this.error = e.message; }
  },
  unmounted() { window.removeEventListener('beforeunload', this.guard); },
  beforeRouteLeave() {
    if (this.dirty && !this.ro && !confirm('Есть несохранённые изменения. Уйти без сохранения?')) return false;
    return true;
  },
  methods: {
    guard(e) { if (this.dirty && !this.ro) { e.preventDefault(); e.returnValue = ''; } },
    touch() { this.dirty = true; },
    label(c, f) { return (c.t === 'case' && CASE_LABELS[f]) || (c.t === 'doc' && DOC_LABELS[f]) || LABELS[f]; },
    take(r) {
      const d = r.data;
      this.l = { id: d.id, title: d.title, area: d.area, block: d.block || '', minutes: d.minutes, sort: d.sort, active: !!+d.active, for_dealers: !!+d.for_dealers, intro: d.intro || '' };
      this.cards = (d.cards || []).map(fromCard);
      this.files = r.files || {};
      this.test = r.test ? { id: r.test.id, title: r.test.title, pass_pct: r.test.pass_pct, active: !!r.test.active, questions: toEditor(r.test.questions) } : null;
      this.dirty = false;
      document.title = `${d.title} — Proplex Windows`;
    },
    async load() { this.take(await api.trainingLesson(this.$route.params.id)); },
    add(t) { this.cards.push(fromCard({ t })); this.touch(); },
    del(i) { if (confirm('Удалить карточку?')) { this.cards.splice(i, 1); this.touch(); } },
    move(i, d) { const x = this.cards.splice(i, 1)[0]; this.cards.splice(i + d, 0, x); this.touch(); },
    fileName(id) { const f = this.files[id]; return f ? `${f.name} (${fileSize(f.size)})` : `файл №${id}`; },
    isVideo(id) { return /^video\//.test(this.files[id]?.mime || ''); },
    videoHint(url) {
      const v = videoOf(url);
      return v.kind === 'youtube' ? '✓ YouTube — покажем прямо в уроке' : v.kind === 'rutube' ? '✓ Rutube — покажем прямо в уроке' : 'Другая ссылка — в уроке будет кнопка «Открыть видео»';
    },
    async upload(c, ev) {
      const raw = ev.target.files && ev.target.files[0];
      ev.target.value = '';
      if (!raw) return;
      this.error = '';
      this.up = { ...this.up, [c._k]: 0 };
      try {
        const f = await shrinkImage(raw, 1800, 0.85);
        const r = await uploadFile(f, { purpose: 'lesson', onProgress: (p) => { this.up = { ...this.up, [c._k]: p }; } });
        this.files = { ...this.files, [r.file.id]: r.file };
        c.file = r.file.id;
        if (c.t === 'video') c.url = '';
        else c.img = '';
        this.touch();
      } catch (e) { this.error = e.message; } finally { const u = { ...this.up }; delete u[c._k]; this.up = u; }
    },
    newTest() { this.test = { id: null, title: 'Проверь себя: ' + (this.l.title || '').toLowerCase(), pass_pct: 70, active: true, questions: [] }; this.touch(); },
    async save() {
      this.busy = true;
      this.error = '';
      this.qErrors = {};
      try {
        const body = { ...this.l, cards: this.cards.map(toCard) };
        delete body.id;
        let r = this.l.id ? await api.updateLesson(this.l.id, body) : await api.createLesson(body);
        const id = r.data.id;
        this.l.id = id; // если тест не сохранится — повторное «Сохранить» обновит этот урок, а не создаст второй
        if (this.test) {
          const t = { title: this.test.title, pass_pct: this.test.pass_pct, active: this.test.active, questions: fromEditor(this.test.questions) };
          try {
            if (this.test.id) await api.updateTest(this.test.id, t);
            else await api.createTest({ ...t, kind: 'lesson', lesson_id: id });
          } catch (e) {
            this.qErrors = e.errors || {};
            throw new Error('Урок сохранён, а тест — нет: ' + (e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message));
          }
          r = await api.trainingLesson(id);
        }
        this.take(r);
        if (this.$route.params.id === 'new') this.$router.replace('/hr/training/lesson/' + id);
      } catch (e) {
        this.error = e.errors && Object.keys(e.errors).length && !Object.keys(e.errors).some((x) => /^q\d+$/.test(x)) ? Object.values(e.errors).join('; ') : e.message;
      } finally { this.busy = false; }
    },
    async removeTest() {
      if (!confirm('Удалить тест урока со всеми вопросами?')) return;
      try { await api.deleteTest(this.test.id); this.test = null; } catch (e) { this.error = e.message; }
    },
    async removeLesson() {
      if (!confirm(`Удалить урок «${this.l.title}» вместе с тестом?`)) return;
      try { await api.deleteLesson(this.l.id); this.dirty = false; this.$router.push('/hr/training'); } catch (e) { this.error = e.message; }
    },
  },
};

/** Карточка с сервера → в редактор (пункты чек-листа — текстом по строкам). */
function fromCard(c) {
  return { _k: k(), t: c.t || 'text', title: c.title || '', text: c.text || '', do: c.do || '', dont: c.dont || '', then: c.then || '',
    cause: c.cause || '', fix: c.fix || '', prevent: c.prevent || '', status: c.status || '',
    url: c.url || '', img: c.img || '', file: c.file || null, itemsText: (c.items || []).join('\n') };
}
/** Из редактора → на сервер / в предпросмотр: только поля своего типа. */
function toCard(c) {
  const o = { t: c.t };
  const f = FIELDS[c.t] || [];
  for (const x of ['title', ...TEXT_FIELDS]) if (f.includes(x) && c[x]) o[x] = c[x];
  if (f.includes('status') && c.status) o.status = c.status;
  if (f.includes('docs')) { if (c.url) o.url = c.url; if (c.file) o.file = c.file; }
  if (f.includes('items')) o.items = c.itemsText.split('\n').map((x) => x.trim()).filter(Boolean);
  if (f.includes('video') && c.url && !c.file) o.url = c.url;
  if (f.includes('media') && c.img && !c.file) o.img = c.img;
  if ((f.includes('video') || f.includes('media')) && c.file) o.file = c.file;
  return o;
}
