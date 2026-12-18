import { api } from '../api.js';
import { loadMe } from '../auth.js';
import { uploadFile, shrinkImage, LIMITS } from '../upload.js';
import InstallHint from './InstallHint.js';
import SelfieCamera, { canSelfie } from './SelfieCamera.js';

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const pad = (n) => String(n).padStart(2, '0');
const errText = (e) => (e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message);

/**
 * Дата тремя списками «день / месяц / год» — на телефоне удобнее календаря, когда год далеко (дата рождения).
 * v-model — «ГГГГ-ММ-ДД» или пусто, пока не выбраны все три.
 */
export const DateParts = {
  name: 'DateParts',
  props: { modelValue: { type: String, default: '' }, from: { type: Number, required: true }, to: { type: Number, required: true } },
  emits: ['update:modelValue'],
  template: `
    <div class="ob-date">
      <select v-model.number="dd" class="cab-input" aria-label="День"><option value="">День</option><option v-for="n in days" :key="n" :value="n">{{ n }}</option></select>
      <select v-model.number="mm" class="cab-input" aria-label="Месяц"><option value="">Месяц</option><option v-for="(m, i) in MONTHS" :key="i" :value="i + 1">{{ m }}</option></select>
      <select v-model.number="yy" class="cab-input" aria-label="Год"><option value="">Год</option><option v-for="y in years" :key="y" :value="y">{{ y }}</option></select>
    </div>
  `,
  data() { return { ...this.parse(this.modelValue), MONTHS }; },
  computed: {
    years() { const out = []; for (let y = this.from; y >= this.to; y--) out.push(y); return out; },
    days() { const n = this.yy && this.mm ? new Date(this.yy, this.mm, 0).getDate() : 31; return Array.from({ length: n }, (_, i) => i + 1); },
    value() { return this.yy && this.mm && this.dd ? `${this.yy}-${pad(this.mm)}-${pad(this.dd)}` : ''; },
  },
  watch: {
    days(list) { if (this.dd > list.length) this.dd = list.length; }, // 31 февраля → 28 (29)
    value(v) { if (v !== this.modelValue) this.$emit('update:modelValue', v); },
    modelValue(v) { if (v !== this.value) Object.assign(this, this.parse(v)); },
  },
  methods: {
    parse(v) { const [y, m, d] = String(v || '').split('-').map(Number); return { yy: y || '', mm: m || '', dd: d || '' }; },
  },
};

const STEPS = [
  { k: 'password', t: 'Пароль' },
  { k: 'photo', t: 'Фото' },
  { k: 'data', t: 'Данные' },
  { k: 'doc', t: 'Документ' },
];
const ORDER = ['intro', 'password', 'photo', 'data', 'doc', 'finish'];
const DOCS = [{ slot: 'doc', t: 'Лицевая сторона' }, { slot: 'doc2', t: 'Оборотная сторона' }];

/**
 * Регистрация сборщика / монтажника при первом входе (пока не пройдена — кабинет закрыт):
 * свой пароль вместо выданного → фото на фронтальную камеру → ФИО, дата рождения, телефон, дата выхода → удостоверение.
 * Каждый шаг сохраняется сразу — закрыл телефон, вернулся, продолжил с того же места.
 * Администратор сбросил пароль уже зарегистрированному — только шаг «новый пароль».
 */
export default {
  name: 'OnboardingFlow',
  components: { DateParts, InstallHint, SelfieCamera },
  props: { d: { type: Object, required: true } },
  emits: ['update'],
  template: `
    <section class="ob">
      <ol v-if="step !== 'intro' && !resetOnly" class="ob-steps">
        <li v-for="(s, i) in STEPS" :key="s.k" :class="{ 'is-on': step === s.k, 'is-done': isDone(s.k) }">
          <button type="button" :disabled="!!busy" @click="go(s.k)"><i>{{ isDone(s.k) ? '✓' : i + 1 }}</i><span>{{ s.t }}</span></button>
        </li>
      </ol>

      <!-- Приветствие -->
      <div v-if="step === 'intro'" class="ob-card">
        <span class="cab-eyebrow">Первый вход</span>
        <h2 class="ob-title">Здравствуйте{{ firstName ? ', ' + firstName : '' }}!</h2>
        <p class="ob-sub">Перед началом работы заполните профиль — это 3–5 минут. До этого отметки «Пришёл / Ушёл» и обучение закрыты.</p>
        <ol class="ob-list">
          <li><b>Свой пароль</b><small>вместо выданного администратором</small></li>
          <li><b>Фото</b><small>сфотографируйтесь на фронтальную камеру</small></li>
          <li><b>Данные</b><small>ФИО, дата рождения, телефон, дата выхода на работу</small></li>
          <li><b>Удостоверение личности</b><small>{{ ob.doc_required ? 'сфотографируйте обе стороны' : 'можно загрузить и позже' }}</small></li>
        </ol>
        <p class="ob-note">Подготовьте удостоверение и встаньте у окна или под лампой — так фото получатся чёткими.</p>
        <button type="button" class="cab-big cab-big--test" @click="go(firstNeeded)">Начать</button>
      </div>

      <!-- Пароль -->
      <form v-if="step === 'password'" class="ob-card" @submit.prevent="savePassword">
        <span class="cab-eyebrow">{{ resetOnly ? 'Новый пароль' : 'Шаг 1 из 4' }}</span>
        <h2 class="ob-title">{{ resetOnly ? 'Задайте новый пароль' : 'Придумайте свой пароль' }}</h2>
        <template v-if="!isDone('password')">
          <p class="ob-sub">{{ resetOnly ? 'Администратор выдал вам временный пароль. Придумайте свой — дальше входите с ним.'
            : 'Пароль от администратора — временный. Придумайте свой: его знаете только вы.' }}</p>
          <label class="cab-field"><span>Логин</span>
            <input v-model.trim="pw.login" class="cab-input" :class="{ 'is-err': fe.login }" autocomplete="username" autocapitalize="none" :autocorrect.attr="'off'" spellcheck="false" required>
            <small class="ob-hint" :class="{ 'is-err': fe.login }">{{ fe.login || 'Им вы входите в кабинет. Можно оставить как есть или поменять.' }}</small></label>
          <label class="cab-field"><span>Новый пароль</span>
            <span class="ob-pw">
              <input v-model="pw.password" :type="showPw ? 'text' : 'password'" class="cab-input" :class="{ 'is-err': fe.password }" autocomplete="new-password" autocapitalize="none" :autocorrect.attr="'off'" spellcheck="false" required>
              <button type="button" class="ob-pw__eye" @click="showPw = !showPw">{{ showPw ? 'Скрыть' : 'Показать' }}</button>
            </span>
            <small class="ob-hint" :class="{ 'is-ok': pw.password.length >= 8, 'is-err': fe.password }">{{ fe.password || (pw.password.length >= 8 ? '✓ ' : '') + 'Не короче 8 символов — лучше буквы и цифры' }}</small></label>
          <label class="cab-field"><span>Повторите пароль</span>
            <input v-model="pw.password2" :type="showPw ? 'text' : 'password'" class="cab-input" autocomplete="new-password" autocapitalize="none" :autocorrect.attr="'off'" spellcheck="false" required>
            <small v-if="pw.password2 && pw.password2 !== pw.password" class="ob-hint is-err">Пароли не совпадают</small></label>
          <button class="cab-big cab-big--test" :disabled="!!busy || !pwOk">{{ busy === 'pw' ? 'Сохраняю…' : 'Сохранить пароль' }}</button>
        </template>
        <template v-else>
          <p class="ob-ok">✓ Свой пароль задан. Логин: <b>{{ d.user.login }}</b></p>
          <button type="button" class="cab-big cab-big--test" @click="next">Дальше</button>
        </template>
      </form>

      <!-- Фото -->
      <div v-if="step === 'photo'" class="ob-card">
        <span class="cab-eyebrow">Шаг 2 из 4</span>
        <h2 class="ob-title">Сфотографируйтесь</h2>
        <p class="ob-sub">Фото — для карточки сотрудника. Видят только вы и отдел кадров.</p>
        <div class="ob-face" :class="{ 'is-set': d.staff.photo }">
          <img v-if="d.staff.photo" :src="d.staff.photo.url" alt="Ваше фото">
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="9" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></svg>
          <span v-if="busy === 'photo'" class="ob-prog">{{ Math.round(pct * 100) }}%</span>
        </div>
        <ul class="ob-tips"><li>Лицо крупно, смотрите в камеру</li><li>Светлый фон, хороший свет</li><li>Без очков, кепки и капюшона</li></ul>
        <button type="button" class="cab-big" :class="d.staff.photo ? 'cab-big--ghost' : 'cab-big--test'" :disabled="!!busy" @click="openCam">
          {{ d.staff.photo ? 'Переснять' : 'Сфотографироваться' }}
        </button>
        <input ref="camFile" type="file" class="ob-file" :accept="LIMITS.photo.accept" capture="user" tabindex="-1" aria-hidden="true" @change="upload('photo', $event)">
        <selfie-camera v-if="cam" @shot="selfie" @close="cam = false" @fallback="camFallback" />
        <label class="ob-alt" :class="{ 'is-busy': busy }">или выбрать готовое фото
          <input type="file" class="ob-file" :accept="LIMITS.photo.accept" :disabled="!!busy" @change="upload('photo', $event)"></label>
        <button v-if="d.staff.photo" type="button" class="cab-big cab-big--test" :disabled="!!busy" @click="next">Дальше</button>
      </div>

      <!-- Данные -->
      <form v-if="step === 'data'" class="ob-card" @submit.prevent="saveData">
        <span class="cab-eyebrow">Шаг 3 из 4</span>
        <h2 class="ob-title">Ваши данные</h2>
        <label class="cab-field"><span>Фамилия, имя, отчество</span>
          <input v-model="f.name" class="cab-input" :class="{ 'is-err': fe.name }" autocomplete="name" autocapitalize="words" maxlength="120" required>
          <small class="ob-hint" :class="{ 'is-err': fe.name }">{{ fe.name || 'Как в удостоверении' }}</small></label>
        <div class="cab-field"><span>Дата рождения</span>
          <date-parts v-model="f.birth_date" :from="yearNow - 14" :to="yearNow - 80" :class="{ 'is-err': fe.birth_date }" />
          <small v-if="fe.birth_date" class="ob-hint is-err">{{ fe.birth_date }}</small></div>
        <label class="cab-field"><span>Телефон</span>
          <input v-model="f.phone" type="tel" inputmode="tel" class="cab-input" :class="{ 'is-err': fe.phone }" autocomplete="tel" placeholder="+7 7__ ___ __ __" maxlength="20" required>
          <small class="ob-hint" :class="{ 'is-err': fe.phone }">{{ fe.phone || 'По нему с вами свяжутся мастер и отдел кадров' }}</small></label>
        <label class="cab-field"><span>Дата выхода на работу</span>
          <input v-model="f.hired_on" type="date" class="cab-input" :class="{ 'is-err': fe.hired_on }" :max="maxHire" min="1990-01-01" required>
          <small class="ob-hint" :class="{ 'is-err': fe.hired_on }">{{ fe.hired_on || 'Первый рабочий день в компании' }}</small></label>
        <button class="cab-big cab-big--test" :disabled="!!busy || !dataOk">{{ busy === 'data' ? 'Сохраняю…' : 'Сохранить и дальше' }}</button>
      </form>

      <!-- Удостоверение -->
      <div v-if="step === 'doc'" class="ob-card">
        <span class="cab-eyebrow">Шаг 4 из 4</span>
        <h2 class="ob-title">Удостоверение личности</h2>
        <p class="ob-sub">Сфотографируйте обе стороны. Видят только вы и отдел кадров — посторонним по ссылке не открывается.</p>
        <ul class="ob-tips"><li>Положите на тёмную ровную поверхность</li><li>Без бликов и пальцев на документе</li><li>Все буквы и цифры должны читаться</li></ul>
        <div v-for="s in DOCS" :key="s.slot" class="ob-doc" :class="{ 'is-set': d.staff[s.slot] }">
          <a v-if="d.staff[s.slot]" :href="d.staff[s.slot].url" target="_blank" rel="noopener" class="ob-doc__view">
            <img v-if="isImg(d.staff[s.slot])" :src="d.staff[s.slot].url" :alt="s.t"><b v-else>PDF</b>
            <span v-if="busy === s.slot" class="ob-prog">{{ Math.round(pct * 100) }}%</span>
          </a>
          <span v-else class="ob-doc__view ob-doc__view--empty"><i></i><span v-if="busy === s.slot" class="ob-prog">{{ Math.round(pct * 100) }}%</span></span>
          <div class="ob-doc__body">
            <b>{{ s.t }}</b>
            <small :class="{ 'is-ok': d.staff[s.slot] }">{{ d.staff[s.slot] ? '✓ загружено' : (s.slot === 'doc' && ob.doc_required ? 'обязательно' : 'по желанию') }}</small>
            <label class="btn btn--sm" :class="{ 'btn--ghost': d.staff[s.slot], 'is-busy': busy }">{{ d.staff[s.slot] ? 'Переснять' : 'Сфотографировать' }}
              <input type="file" class="ob-file" :accept="LIMITS.photo.accept" capture="environment" :disabled="!!busy" @change="upload(s.slot, $event)"></label>
            <label class="ob-alt ob-alt--left" :class="{ 'is-busy': busy }">или выбрать файл (фото, PDF)
              <input type="file" class="ob-file" :accept="LIMITS.doc.accept" :disabled="!!busy" @change="upload(s.slot, $event)"></label>
          </div>
        </div>
        <button type="button" class="cab-big cab-big--test" :disabled="!!busy || (ob.doc_required && !d.staff.doc)" @click="next">
          {{ !d.staff.doc && !ob.doc_required ? 'Пропустить — загружу позже' : 'Дальше' }}</button>
      </div>

      <!-- Готово -->
      <div v-if="step === 'finish'" class="ob-card">
        <span class="cab-eyebrow">Последний шаг</span>
        <h2 class="ob-title">{{ ob.need.length ? 'Осталось немного' : 'Профиль заполнен' }}</h2>
        <ul class="ob-check">
          <li v-for="s in STEPS" :key="s.k" :class="{ 'is-done': isDone(s.k) }">
            <button type="button" @click="go(s.k)"><i>{{ isDone(s.k) ? '✓' : '!' }}</i>{{ CHECK[s.k] }}<small v-if="!isDone(s.k)">заполнить ›</small></button>
          </li>
        </ul>
        <p v-if="!ob.need.length" class="ob-sub">Каждый рабочий день отмечайте «Пришёл» и «Ушёл», проходите уроки и тесты по своему участку.</p>
        <install-hint />
        <button type="button" class="cab-big cab-big--in" :disabled="!!busy || ob.need.length > 0" @click="finish">{{ busy === 'finish' ? 'Открываю…' : 'Начать работу' }}</button>
      </div>

      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <button v-if="canBack" type="button" class="ob-back" :disabled="!!busy" @click="back">← Назад</button>
    </section>
  `,
  data() {
    return {
      step: '', busy: '', pct: 0, error: '', fe: {}, showPw: false, cam: false, STEPS, DOCS, LIMITS,
      CHECK: { password: 'Свой пароль', photo: 'Фото', data: 'ФИО, дата рождения, телефон, дата выхода', doc: 'Удостоверение личности' },
      pw: { login: this.d.user.login || '', password: '', password2: '' },
      f: { name: this.d.user.name || '', phone: this.d.user.phone || '+7 ', birth_date: this.d.staff.birth_date || '', hired_on: this.d.staff.hired_on || '' },
      yearNow: new Date().getFullYear(),
    };
  },
  computed: {
    ob() { return this.d.onboarding; },
    /** Уже зарегистрирован, администратор сбросил пароль — нужен только новый пароль. */
    resetOnly() { return this.ob.registered; },
    /** «Фамилия Имя Отчество» → «Имя Отчество»; два слова — порядок неизвестен (у админа «Имя Фамилия»), поэтому полностью. */
    firstName() { const p = String(this.d.user.name || '').trim().split(/\s+/).filter(Boolean); return p.length >= 3 ? p[1] + ' ' + p[2] : p.join(' '); },
    firstNeeded() { return STEPS.find((s) => this.ob.need.includes(s.k))?.k || 'finish'; },
    pwOk() { return this.pw.login.length >= 3 && this.pw.password.length >= 8 && this.pw.password === this.pw.password2; },
    dataOk() {
      const f = this.f;
      return /\S+\s+\S+/.test(f.name.trim()) && !!f.birth_date && f.phone.replace(/\D+/g, '').length >= 10 && !!f.hired_on;
    },
    maxHire() { const t = new Date(); t.setDate(t.getDate() + 60); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; },
    canBack() { return !this.resetOnly && this.step !== 'intro' && this.step !== 'password' && this.step !== 'finish'; },
  },
  created() {
    if (this.resetOnly) this.step = 'password';
    else this.step = this.ob.need.includes('password') && this.ob.need.length > 1 ? 'intro' : this.firstNeeded;
  },
  methods: {
    isDone(k) { return !this.ob.need.includes(k); },
    isImg(f) { return /^image\//.test(f.mime); },
    go(k) {
      this.step = k;
      this.error = '';
      this.fe = {};
      window.scrollTo({ top: 0 });
    },
    /** Следующий незаполненный шаг (заполненные пропускаем), в конце — «Готово». */
    next() {
      const rest = ORDER.slice(ORDER.indexOf(this.step) + 1);
      this.go(rest.find((k) => k === 'finish' || this.ob.need.includes(k)) || 'finish');
    },
    back() { this.go(ORDER[Math.max(1, ORDER.indexOf(this.step) - 1)]); },
    /** Новые данные кабинета — родителю; дождаться, пока они придут обратно в props. */
    async update(r) {
      this.$emit('update', r);
      await this.$nextTick();
    },
    fail(e) {
      this.fe = e.errors || {};
      this.error = errText(e);
    },
    async savePassword() {
      if (!this.pwOk) return;
      this.busy = 'pw';
      this.error = '';
      this.fe = {};
      try {
        const r = await api.cabinetPassword({ login: this.pw.login, password: this.pw.password });
        this.pw.password = this.pw.password2 = '';
        if (r.onboarding.done) { await loadMe(); await this.update(r); return; } // сброс пароля — кабинет снова открыт
        await this.update(r);
        this.next();
      } catch (e) { this.fail(e); } finally { this.busy = ''; }
    },
    /** «Сфотографироваться»: своя камера — снимок как на экране (без разворота); не умеет браузер — камера телефона. */
    openCam() {
      if (this.busy) return;
      this.error = '';
      if (canSelfie()) this.cam = true;
      else this.$refs.camFile?.click();
    },
    camFallback() {
      this.cam = false;
      this.$refs.camFile?.click(); // в том же нажатии — браузер откроет выбор
    },
    selfie(file) {
      this.cam = false;
      this.send('photo', file);
    },
    upload(slot, ev) {
      const raw = ev.target.files && ev.target.files[0];
      ev.target.value = '';
      if (raw) this.send(slot, raw);
    },
    async send(slot, raw) {
      this.busy = slot;
      this.pct = 0;
      this.error = '';
      try {
        const file = await shrinkImage(raw, slot === 'photo' ? 1200 : 2200, slot === 'photo' ? 0.85 : 0.9);
        await uploadFile(file, { purpose: slot === 'photo' ? 'photo' : 'doc', slot, onProgress: (p) => { this.pct = p; } });
        await this.update(await api.cabinet());
      } catch (e) { this.fail(e); } finally { this.busy = ''; }
    },
    async saveData() {
      if (!this.dataOk) return;
      this.busy = 'data';
      this.error = '';
      this.fe = {};
      try {
        await this.update(await api.cabinetProfile({ name: this.f.name.trim(), birth_date: this.f.birth_date, phone: this.f.phone.trim(), hired_on: this.f.hired_on }));
        this.next();
      } catch (e) { this.fail(e); } finally { this.busy = ''; }
    },
    async finish() {
      this.busy = 'finish';
      this.error = '';
      try {
        const r = await api.cabinetOnboard();
        await loadMe(); // открыть уроки и тесты в навигации
        await this.update(r);
      } catch (e) { this.fail(e); } finally { this.busy = ''; }
    },
  },
};
