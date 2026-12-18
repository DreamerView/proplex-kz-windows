import { uploadFile, shrinkImage, LIMITS, fileSize } from '../upload.js';
import { api } from '../api.js';
import SelfieCamera, { canSelfie } from './SelfieCamera.js';

/** Ячейки профиля: фото и удостоверение (две стороны). Фото уменьшаем на телефоне, удостоверение — крупнее, чтобы читалось. */
const SLOTS = [
  { slot: 'photo', purpose: 'photo', label: 'Фото', hint: 'лицо крупно, без очков и головного убора', max: 1200, q: 0.85 },
  { slot: 'doc', purpose: 'doc', label: 'Удостоверение — лицевая сторона', hint: 'фото или PDF; все буквы читаются', max: 2200, q: 0.9 },
  { slot: 'doc2', purpose: 'doc', label: 'Удостоверение — оборот', hint: 'если есть', max: 2200, q: 0.9 },
];

/**
 * Фото и удостоверение сотрудника: посмотреть, загрузить, заменить, удалить.
 * Сотрудник — себе (userId не задан), отдел кадров — за сотрудника (userId). Файлы видят только он и отдел кадров.
 */
export default {
  name: 'StaffFiles',
  props: { staff: { type: Object, required: true }, userId: { type: [Number, String], default: '' }, only: { type: Array, default: null } },
  emits: ['changed'],
  template: `
    <div class="sf">
      <div v-for="s in slots" :key="s.slot" class="sf-slot" :class="'sf-slot--' + s.slot">
        <div class="sf-slot__view">
          <a v-if="file(s) && isImg(file(s))" :href="file(s).url" target="_blank" rel="noopener" class="sf-slot__img"><img :src="file(s).url" :alt="s.label"></a>
          <a v-else-if="file(s)" :href="file(s).url" target="_blank" rel="noopener" class="sf-slot__pdf"><small>PDF</small></a>
          <span v-else class="sf-slot__none">нет</span>
        </div>
        <div class="sf-slot__body">
          <b>{{ s.label }}</b>
          <small class="muted">{{ file(s) ? fileSize(file(s).size) + ' · загружено ' + when(file(s).at) : s.hint }}</small>
          <div v-if="busy === s.slot" class="sf-prog"><i :style="{ width: Math.round(pct * 100) + '%' }"></i><span>{{ Math.round(pct * 100) }}%</span></div>
          <div v-else class="btn-row btn-row--tight">
            <label class="btn btn--sm" :class="{ 'btn--ghost': file(s) }">
              {{ file(s) ? 'Заменить' : 'Загрузить' }}
              <input :ref="'f_' + s.slot" type="file" :accept="LIMITS[s.purpose].accept" hidden @change="pick(s, $event)">
            </label>
            <button v-if="s.slot === 'photo' && !userId && camOk" type="button" class="btn btn--ghost btn--sm" @click="cam = s">Сфотографироваться</button>
            <button v-if="file(s)" type="button" class="btn btn--ghost btn--sm" @click="remove(s)">Удалить</button>
          </div>
        </div>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <selfie-camera v-if="cam" :max="cam.max" @shot="selfie" @close="cam = null" @fallback="camFallback" />
    </div>
  `,
  components: { SelfieCamera },
  data: () => ({ busy: '', pct: 0, error: '', LIMITS, cam: null, camOk: canSelfie() }),
  computed: {
    slots() { return this.only ? SLOTS.filter((s) => this.only.includes(s.slot)) : SLOTS; },
  },
  methods: {
    fileSize,
    file(s) { return this.staff?.[s.slot] || null; },
    isImg(f) { return /^image\//.test(f.mime); },
    when(at) { return at ? String(at).slice(8, 10) + '.' + String(at).slice(5, 7) + '.' + String(at).slice(0, 4) : ''; },
    pick(s, ev) {
      const raw = ev.target.files && ev.target.files[0];
      ev.target.value = '';
      if (raw) this.send(s, raw);
    },
    camFallback() {
      this.cam = null;
      [].concat(this.$refs.f_photo || [])[0]?.click(); // в том же нажатии — браузер откроет выбор (там и камера телефона)
    },
    /** Своё фото с камеры в программе — как было на экране при съёмке (без разворота). */
    selfie(file) {
      const s = this.cam;
      this.cam = null;
      this.send(s, file);
    },
    async send(s, raw) {
      this.error = '';
      this.busy = s.slot;
      this.pct = 0;
      try {
        const f = await shrinkImage(raw, s.max, s.q);
        await uploadFile(f, { purpose: s.purpose, slot: s.slot, userId: this.userId, onProgress: (p) => { this.pct = p; } });
        this.$emit('changed');
      } catch (e) {
        this.error = e.message;
      } finally {
        this.busy = '';
      }
    },
    async remove(s) {
      if (!confirm(`Удалить «${s.label}»?`)) return;
      this.error = '';
      try {
        await api.deleteFile(this.file(s).id);
        this.$emit('changed');
      } catch (e) { this.error = e.message; }
    },
  },
};
