/**
 * Карточки урока: шаг, «правильно / неправильно → последствия», опасно, норма (цифра), чек-лист, картинка,
 * видео (YouTube, Rutube или своё загруженное), случай с объекта (фото → причина → как исправить → как не допустить),
 * документ (ГОСТ, норма РК, каталог: что в нём главное + ссылка на текст или свой PDF).
 * Используется в кабинете и в предпросмотре редактора.
 */

/** Текст карточки: экранируем HTML, **жирный** и переносы строк — единственная разметка. */
export function md(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br>');
}

/** Ссылка на видео → что показать: youtube (id), rutube (id) или просто ссылка. */
export function videoOf(url) {
  const u = String(url || '').trim();
  let m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i.exec(u);
  if (m) return { kind: 'youtube', id: m[1] };
  m = /rutube\.ru\/(?:video|play\/embed|shorts)\/([a-f0-9]{32})/i.exec(u);
  if (m) return { kind: 'rutube', id: m[1] };
  return u ? { kind: 'link', url: u } : null;
}

export const CARD_TYPES = [
  { t: 'text', label: 'Шаг / пояснение' },
  { t: 'rule', label: 'Правильно / неправильно' },
  { t: 'danger', label: 'Опасно' },
  { t: 'fact', label: 'Норма, цифра' },
  { t: 'check', label: 'Чек-лист' },
  { t: 'image', label: 'Картинка' },
  { t: 'video', label: 'Видео' },
  { t: 'case', label: 'Случай с объекта' },
  { t: 'doc', label: 'Документ (ГОСТ, норма)' },
];

const VideoBox = {
  name: 'VideoBox',
  props: { url: String, file: Object, title: String },
  template: `
    <div class="lc-video">
      <video v-if="file && /^video\\//.test(file.mime)" :src="file.url" controls playsinline preload="metadata"></video>
      <template v-else-if="v && v.kind === 'youtube'">
        <iframe v-if="play" :src="'https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&playsinline=1'" :title="title || 'Видео'"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>
        <button v-else type="button" class="lc-video__cover" @click="play = true" :aria-label="'Смотреть: ' + (title || 'видео')">
          <img :src="'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'" alt="" loading="lazy">
          <span class="lc-video__play">▶</span>
        </button>
      </template>
      <iframe v-else-if="v && v.kind === 'rutube'" :src="'https://rutube.ru/play/embed/' + v.id" :title="title || 'Видео'" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>
      <a v-else-if="v" :href="v.url" target="_blank" rel="noopener" class="lc-video__link">Открыть видео ↗</a>
      <p v-else class="muted small">Видео не задано</p>
    </div>
  `,
  data: () => ({ play: false }),
  computed: { v() { return this.file ? null : videoOf(this.url); } },
};

/** Картинка карточки: ссылка (img) или загруженный файл; загруженное видео — плеер, PDF — ссылка. */
const MediaOf = {
  name: 'MediaOf',
  props: { c: Object, files: Object },
  template: `
    <figure v-if="src || f" class="lc-media">
      <img v-if="src" :src="src" :alt="c.title || ''" loading="lazy" @click="zoom = !zoom" :class="{ 'is-zoom': zoom }">
      <video v-else-if="f && /^video\\//.test(f.mime)" :src="f.url" controls playsinline preload="metadata"></video>
      <a v-else-if="f" :href="f.url" target="_blank" rel="noopener" class="btn btn--ghost btn--sm">PDF: {{ f.name }}</a>
    </figure>
  `,
  data: () => ({ zoom: false }),
  computed: {
    f() { return this.c.file ? this.files?.[this.c.file] || null : null; },
    src() {
      if (this.f && /^image\//.test(this.f.mime)) return this.f.url;
      return !this.f && this.c.img ? this.c.img : null;
    },
  },
};

export default {
  name: 'LessonCards',
  components: { VideoBox, MediaOf },
  props: { cards: { type: Array, default: () => [] }, files: { type: Object, default: () => ({}) } },
  template: `
    <div class="lc">
      <article v-for="(c, i) in cards" :key="i" class="lc-card" :class="'lc-card--' + c.t">
        <!-- Правильно / неправильно → последствия -->
        <template v-if="c.t === 'rule'">
          <h3 v-if="c.title" class="lc-card__title">{{ c.title }}</h3>
          <div class="lc-rule">
            <div v-if="c.do" class="lc-rule__do"><span class="lc-tag lc-tag--ok"><i>✓</i>Правильно</span><p v-html="md(c.do)"></p></div>
            <div v-if="c.dont" class="lc-rule__dont"><span class="lc-tag lc-tag--bad"><i>✕</i>Неправильно</span><p v-html="md(c.dont)"></p></div>
          </div>
          <div v-if="c.then" class="lc-boom"><span class="lc-tag lc-tag--warn"><i>!</i>Последствия ошибки</span><p v-html="md(c.then)"></p></div>
          <media-of :c="c" :files="files" />
        </template>
        <template v-else-if="c.t === 'danger'">
          <span class="lc-tag lc-tag--bad"><i>!</i>Опасно</span>
          <h3 v-if="c.title" class="lc-card__title">{{ c.title }}</h3>
          <p v-if="c.text" v-html="md(c.text)"></p>
          <div v-if="c.then" class="lc-boom"><span class="lc-tag lc-tag--warn"><i>!</i>Чем грозит</span><p v-html="md(c.then)"></p></div>
          <media-of :c="c" :files="files" />
        </template>
        <template v-else-if="c.t === 'fact'">
          <span class="lc-tag lc-tag--fact"><i>i</i>Норма</span>
          <h3 v-if="c.title" class="lc-card__title">{{ c.title }}</h3>
          <p v-if="c.text" v-html="md(c.text)"></p>
          <media-of :c="c" :files="files" />
        </template>
        <template v-else-if="c.t === 'check'">
          <span class="lc-tag lc-tag--ok"><i>✓</i>Чек-лист</span>
          <h3 v-if="c.title" class="lc-card__title">{{ c.title }}</h3>
          <p v-if="c.text" v-html="md(c.text)"></p>
          <ul class="lc-check"><li v-for="(x, k) in c.items || []" :key="k" v-html="md(x)"></li></ul>
          <media-of :c="c" :files="files" />
        </template>
        <!-- Случай с объекта: фото / схема → что случилось → почему → как исправить → как не допустить -->
        <template v-else-if="c.t === 'case'">
          <span class="lc-tag lc-tag--case"><i>?</i>Случай с объекта</span>
          <h3 v-if="c.title" class="lc-card__title">{{ c.title }}</h3>
          <media-of :c="c" :files="files" />
          <div v-if="c.text" class="lc-case__what"><b class="lc-case__k">Что случилось</b><p v-html="md(c.text)"></p></div>
          <div class="lc-case">
            <div v-if="c.cause" class="lc-case__cause"><span class="lc-tag lc-tag--bad"><i>✕</i>Почему так вышло</span><p v-html="md(c.cause)"></p></div>
            <div v-if="c.fix" class="lc-case__fix"><span class="lc-tag lc-tag--warn"><i>!</i>Как исправить</span><p v-html="md(c.fix)"></p></div>
            <div v-if="c.prevent" class="lc-case__ok"><span class="lc-tag lc-tag--ok"><i>✓</i>Как не допустить</span><p v-html="md(c.prevent)"></p></div>
          </div>
        </template>
        <!-- Документ: номер и название, действует ли, главное своими словами, ссылка на текст и / или свой PDF -->
        <template v-else-if="c.t === 'doc'">
          <span class="lc-tag lc-tag--doc"><i>§</i>Документ</span>
          <h3 v-if="c.title" class="lc-card__title">{{ c.title }}</h3>
          <p v-if="c.status" class="lc-doc__status">{{ c.status }}</p>
          <p v-if="c.text" v-html="md(c.text)"></p>
          <media-of v-if="c.file" :c="c" :files="files" />
          <a v-if="c.url" :href="c.url" target="_blank" rel="noopener" class="btn btn--ghost btn--sm lc-doc__open">Открыть документ ↗</a>
        </template>
        <template v-else-if="c.t === 'video'">
          <span class="lc-tag"><i>▶</i>Видео</span>
          <h3 v-if="c.title" class="lc-card__title">{{ c.title }}</h3>
          <video-box :url="c.url" :file="c.file ? files[c.file] : null" :title="c.title" />
          <p v-if="c.text" v-html="md(c.text)"></p>
        </template>
        <template v-else>
          <h3 v-if="c.title || c.t === 'text'" class="lc-card__title"><span v-if="c.t === 'text'" class="lc-step">{{ stepNo(i) }}</span>{{ c.title }}</h3>
          <media-of v-if="c.t === 'image'" :c="c" :files="files" />
          <p v-if="c.text" v-html="md(c.text)"></p>
          <media-of v-if="c.t !== 'image'" :c="c" :files="files" />
        </template>
      </article>
      <p v-if="!cards.length" class="muted">В уроке пока нет карточек.</p>
    </div>
  `,
  methods: {
    md,
    /** Номер шага среди карточек «шаг». */
    stepNo(i) { return this.cards.slice(0, i + 1).filter((c) => c.t === 'text').length; },
  },
};
