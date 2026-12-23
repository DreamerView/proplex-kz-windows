import { api } from '../api.js';
import { can } from '../auth.js';
import { date, money } from '../format.js';
import StaffFiles from '../components/StaffFiles.js';
import { AttendanceEditor } from './HrAttendanceView.js';
import { initials, MARK_HINT } from './HrView.js';

const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const WDS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
/** Личные данные и договор (pw_staff_profile) — поля формы. */
const PROFILE = ['iin', 'contract_no', 'contract_date', 'rate', 'rate_kind', 'address', 'emergency_name', 'emergency_phone', 'left_on', 'left_reason'];
const num = (v) => String(Math.round((Number(v) || 0) * 10) / 10).replace('.', ',');

/**
 * Отдел кадров → карточка сотрудника: профиль, фото и удостоверение, отметки за месяц, работа в цеху на планшетах (рядом с отметками —
 * сразу видно, где часов в цеху больше, чем по приходу и уходу), учёба и все попытки тестов.
 */
export default {
  name: 'HrPersonView',
  components: { StaffFiles, AttendanceEditor },
  template: `
    <div class="hr hr-card">
      <router-link to="/hr" class="back">← Сотрудники</router-link>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <template v-if="d">
        <section class="card hr-head">
          <span class="hr-ava hr-ava--xl"><img v-if="d.staff.photo" :src="d.staff.photo.url" alt=""><span v-else>{{ initials(d.user.name) }}</span></span>
          <div class="hr-head__who">
            <h2>{{ d.user.name }}</h2>
            <small class="muted">логин {{ d.user.login }}{{ d.user.phone ? ' · ' + d.user.phone : '' }}{{ d.staff.birth_date ? ' · родился ' + dmy(d.staff.birth_date) : '' }}
              · {{ d.user.last_login_at ? 'входил ' + date(d.user.last_login_at) : 'ещё не входил' }}{{ d.user.active ? '' : ' · отключён' }}</small>
            <div class="btn-row btn-row--tight">
              <span class="pill" :class="'pill--' + d.mark.tone" :title="MARK_HINT[d.mark.code]">{{ d.mark.label }}</span>
              <span v-if="absNow" class="pill pill--blue" :title="absNow.note || null">{{ absNow.label.toLowerCase() }} до {{ dmy(absNow.to) }}</span>
              <span v-if="d.profile && d.profile.left_on" class="pill pill--gray" :title="d.profile.left_reason || null">уволен {{ dmy(d.profile.left_on) }}</span>
              <span v-if="d.birthday_in != null && d.birthday_in <= 14 && d.user.active" class="pill pill--green">день рождения {{ d.birthday_in === 0 ? 'сегодня' : d.birthday_in === 1 ? 'завтра' : 'через ' + d.birthday_in + ' дн.' }}</span>
              <span v-if="!d.onboarding.registered" class="pill pill--orange" :title="regHint">регистрация не пройдена</span>
              <span v-else-if="d.staff.pw_temp" class="pill pill--orange" title="Администратор выдал новый пароль — при входе сотрудник задаст свой">ждёт входа с новым паролем</span>
              <router-link v-if="can('users')" :to="'/users?id=' + d.user.id" class="link-btn small" title="Забыл пароль — задайте новый; при входе сотрудник сменит его на свой">сбросить пароль, отключить — в «Пользователях»</router-link>
            </div>
          </div>
        </section>

        <div class="hr-cols">
          <section class="card">
            <h3 class="card__title">Профиль</h3>
            <div class="hr-form">
              <label class="opt-f"><span>Участок</span>
                <select v-model="f.area"><option v-for="(t, k) in areas" :key="k" :value="k">{{ t }}</option></select></label>
              <label class="opt-f"><span>Должность</span><input v-model.trim="f.position" maxlength="80" placeholder="сборщик, монтажник 3 разряда…"></label>
              <label class="opt-f"><span>Дата выхода на работу</span><input type="date" v-model="f.hired_on"></label>
              <label class="opt-f"><span>Дата рождения</span><input type="date" v-model="f.birth_date"></label>
              <label class="opt-f hr-form__wide"><span>Заметка отдела кадров <small class="muted">(сотрудник её не видит)</small></span>
                <textarea v-model.trim="f.hr_note" rows="2" maxlength="500"></textarea></label>
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn--sm" :disabled="busy || !dirty" @click="save">Сохранить</button>
              <span v-if="saved" class="muted small">Сохранено</span>
            </div>
          </section>

          <section v-if="d.profile && d.profile.ready" class="card">
            <h3 class="card__title">Личные данные и договор</h3>
            <div class="hr-form">
              <label class="opt-f"><span>ИИН</span><input v-model.trim="f.iin" inputmode="numeric" maxlength="12" placeholder="12 цифр"></label>
              <label class="opt-f"><span>Договор №</span><input v-model.trim="f.contract_no" maxlength="40"></label>
              <label class="opt-f"><span>Дата договора</span><input type="date" v-model="f.contract_date"></label>
              <label class="opt-f"><span>Ставка, ₸</span><input v-model.trim="f.rate" inputmode="decimal" placeholder="0"></label>
              <label class="opt-f"><span>Ставка за</span>
                <select v-model="f.rate_kind"><option value="">—</option><option value="month">месяц (оклад)</option><option value="day">день</option><option value="hour">час</option></select></label>
              <label class="opt-f hr-form__wide"><span>Адрес проживания</span><input v-model.trim="f.address" maxlength="255"></label>
              <label class="opt-f"><span>Экстренный контакт</span><input v-model.trim="f.emergency_name" maxlength="120" placeholder="кто: жена, брат…"></label>
              <label class="opt-f"><span>Телефон контакта</span><input v-model.trim="f.emergency_phone" maxlength="40" inputmode="tel"></label>
              <label class="opt-f"><span>Дата увольнения</span><input type="date" v-model="f.left_on"></label>
              <label class="opt-f hr-form__wide"><span>Причина увольнения</span><input v-model.trim="f.left_reason" maxlength="255"></label>
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn--sm" :disabled="busy || !dirty" @click="save">Сохранить</button>
              <span v-if="saved" class="muted small">Сохранено</span>
            </div>
            <small class="muted">Эти данные видит только отдел кадров. Дата увольнения — для учёта: вход сотруднику отключает администратор в «Сотрудники и роли».</small>
          </section>

          <section class="card">
            <h3 class="card__title">Фото и удостоверение</h3>
            <staff-files :staff="d.staff" :user-id="d.user.id" @changed="load" />
            <small class="muted">Файлы видят только сотрудник и отдел кадров; по прямой ссылке посторонним не открываются.</small>
          </section>
        </div>

        <section v-if="kinds.length" class="card">
          <div class="card__head"><h3 class="card__title">Отсутствия <small class="muted">отпуск, больничный, отгул</small></h3></div>
          <form class="hr-abs-form" @submit.prevent="addAbsence">
            <label class="opt-f"><span>Причина</span><select v-model="ab.kind" required><option value="" disabled>— выберите —</option><option v-for="k in kinds" :key="k.k" :value="k.k">{{ k.t }}</option></select></label>
            <label class="opt-f"><span>С</span><input type="date" v-model="ab.from" required></label>
            <label class="opt-f"><span>По</span><input type="date" v-model="ab.to" :min="ab.from"></label>
            <label class="opt-f hr-abs-form__note"><span>Комментарий</span><input v-model.trim="ab.note" maxlength="255" placeholder="справка, заявление…"></label>
            <button class="btn btn--sm" :disabled="busy || !ab.kind || !ab.from">Добавить</button>
          </form>
          <div v-if="d.absences.length" class="table-wrap">
            <table class="spec-t hr-abs">
              <thead><tr><th>Причина</th><th>Период</th><th class="r">Дней</th><th>Комментарий</th><th></th></tr></thead>
              <tbody>
                <tr v-for="a in d.absences" :key="a.id" :class="{ 'is-now': a.from <= todayStr && a.to >= todayStr }">
                  <td class="nowrap"><b class="att-abs" :data-kind="a.kind">{{ a.code }}</b> {{ a.label }}</td>
                  <td class="nowrap">{{ dmy(a.from) }}<template v-if="a.to !== a.from"> – {{ dmy(a.to) }}</template></td>
                  <td class="r">{{ daysOf(a) }}</td>
                  <td class="muted small">{{ a.note }}<template v-if="a.by"> · внёс {{ a.by }}</template></td>
                  <td class="r"><button type="button" class="link-btn small" :disabled="busy" @click="dropAbsence(a)">снять</button></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="muted small">За последний год отсутствий не отмечено.</p>
        </section>

        <div class="hr-split" :class="{ 'hr-split--one': !d.shop }">
        <section class="card">
          <div class="card__head">
            <h3 class="card__title">Посещаемость</h3>
            <div class="btn-row btn-row--tight">
              <button type="button" class="btn btn--ghost btn--sm" @click="shiftMonth(-1)">←</button>
              <input type="month" v-model="month" @change="load" class="hr-month-in">
              <button type="button" class="btn btn--ghost btn--sm" @click="shiftMonth(1)">→</button>
              <button type="button" class="btn btn--sm" @click="addDay">＋ Отметка</button>
            </div>
          </div>
          <div class="hr-nums">
            <span><b>{{ tot.days }}</b> дней</span><span><b>{{ num(tot.hours) }}</b> часов</span>
            <span :class="{ 'is-warn': tot.late }"><b>{{ tot.late }}</b> опозданий</span><span :class="{ 'is-bad': tot.open }"><b>{{ tot.open }}</b> без ухода</span>
            <span class="muted small">смена с {{ d.shift.start }}</span>
          </div>
          <div class="table-wrap">
            <table class="spec-t hr-days">
              <thead><tr><th>День</th><th>Пришёл</th><th>Ушёл</th><th class="r">Часов</th><th></th><th></th></tr></thead>
              <tbody>
                <tr v-for="x in d.days" :key="x.day" @click="edit(x)" class="hr-days__row">
                  <td class="nowrap">{{ x.day.slice(8, 10) }}.{{ x.day.slice(5, 7) }} <small class="muted">{{ wd(x.day) }}</small></td>
                  <td>{{ x.in }}</td><td>{{ x.out || '…' }}</td><td class="r">{{ num(x.hours) }}</td>
                  <td><span v-if="x.late" class="pill pill--xs pill--orange">опоздание</span>
                    <span v-if="x.open && !x.now && x.day < todayStr" class="pill pill--xs pill--red">нет ухода</span>
                    <span v-if="x.entries.length > 1" class="pill pill--xs pill--gray">{{ x.entries.length }} отметки</span>
                    <span v-if="x.entries.some((e) => e.edited)" class="pill pill--xs pill--gray" title="Поправлено отделом кадров">правка</span></td>
                  <td class="muted small">{{ x.entries.map((e) => e.note).filter(Boolean).join('; ') }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="!d.days.length" class="muted small">В этом месяце отметок нет.</p>
        </section>

        <!-- Работа в цеху за тот же месяц: изделия, часы на планшете, начислено по расценкам -->
        <section v-if="d.shop" class="card hr-shop">
          <div class="card__head">
            <h3 class="card__title">Работа в цеху</h3>
            <router-link v-if="can('shop', 'hr', 'reports')" :to="'/jobs/floor?tab=report&month=' + d.month + '&user=' + d.user.id" class="link-btn small">все отметки</router-link>
          </div>
          <div class="hr-nums">
            <span><b>{{ d.shop.month.count }}</b> изделий</span><span><b>{{ num(d.shop.month.hours) }}</b> ч на планшете</span>
            <span v-if="d.shop.month.amount != null"><b>{{ money(d.shop.month.amount) }}</b> по расценкам</span>
          </div>
          <div v-if="d.shop.month.stations.length" class="hr-shop__st">
            <span v-for="s in d.shop.month.stations" :key="s.code" class="shopadm-st">{{ s.name }} <b>{{ s.count }}</b><small v-if="s.amount"> · {{ money(s.amount) }}</small></span>
          </div>
          <div v-if="d.shop.days.length" class="table-wrap">
            <table class="spec-t hr-shop__t">
              <thead><tr><th>Дата</th><th class="r">Изделий</th><th class="r">Часов</th><th v-if="shopPay" class="r">Сумма</th></tr></thead>
              <tbody>
                <tr v-for="x in d.shop.days" :key="x.date" :class="{ 'is-warn': shopWarn(x) }" :title="shopWarn(x) || null">
                  <td class="nowrap">{{ x.date.slice(8, 10) }}.{{ x.date.slice(5, 7) }} <small class="muted">{{ wd(x.date) }}</small></td>
                  <td class="r">{{ x.count }}</td>
                  <td class="r"><span v-if="shopWarn(x)" class="hr-shop__warn" aria-hidden="true">!</span>{{ num(x.hours) }}</td>
                  <td v-if="shopPay" class="r">{{ x.amount != null ? money(x.amount) : '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="muted small">В этом месяце работы на планшете не было.</p>
          <p v-if="d.shop.days.some((x) => shopWarn(x))" class="muted small"><span class="hr-shop__warn" aria-hidden="true">!</span>
            — в цеху больше часов, чем по отметкам «Пришёл / Ушёл», или в этот день нет отметки прихода. Поправьте отметку в таблице посещаемости.</p>
        </section>
        </div>

        <section class="card">
          <h3 class="card__title">Обучение</h3>
          <div class="hr-nums">
            <span><b>{{ d.learn.progress.lessons_done }}/{{ d.learn.progress.lessons_total }}</b> уроков изучено</span>
            <span><b>{{ d.learn.progress.tests_passed }}/{{ d.learn.progress.tests_total }}</b> тестов сдано</span>
            <span><b>{{ d.learn.progress.tests_avg != null ? d.learn.progress.tests_avg + '%' : '—' }}</b> средний балл</span>
            <span v-if="d.learn.final"><b>{{ d.learn.final.best != null ? d.learn.final.best + '%' : '—' }}</b> итоговый ({{ d.learn.final.attempts }} поп.)</span>
          </div>
          <div class="hr-learn">
            <div v-for="b in d.learn.blocks" :key="b.area + b.name" class="hr-learn__b">
              <b>{{ b.name }}</b>
              <div v-for="l in b.lessons" :key="l.id" class="hr-learn__l">
                <span>{{ l.title }}</span>
                <span class="hr-learn__st">
                  <span class="pill pill--xs" :class="l.done ? 'pill--green' : 'pill--gray'">{{ l.done ? 'изучен' : 'не открыт' }}</span>
                  <span v-if="l.test" class="pill pill--xs" :class="l.test.passed ? 'pill--green' : l.test.attempts ? 'pill--orange' : 'pill--gray'">
                    тест {{ l.test.best != null ? l.test.best + '%' : '—' }}</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        <section class="card">
          <h3 class="card__title">Попытки тестов <small class="muted">{{ d.attempts.length }}</small></h3>
          <div class="table-wrap">
            <table class="spec-t">
              <thead><tr><th>Когда</th><th>Тест</th><th class="r">Верно</th><th class="r">Балл</th><th></th></tr></thead>
              <tbody>
                <tr v-for="a in d.attempts" :key="a.id">
                  <td class="nowrap">{{ date(a.at) }} {{ a.at.slice(11, 16) }}</td>
                  <td><b v-if="a.kind === 'final' && !/^итог/i.test(a.title)">Итоговый: </b>{{ a.title }}<small v-if="a.lesson" class="muted"> · {{ a.lesson }}</small></td>
                  <td class="r">{{ a.score }}/{{ a.total }}</td><td class="r"><b>{{ a.pct }}%</b></td>
                  <td><span class="pill pill--xs" :class="a.passed ? 'pill--green' : 'pill--red'">{{ a.passed ? 'сдал' : 'не сдал' }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="!d.attempts.length" class="muted small">Тестов ещё не проходил.</p>
        </section>
      </template>

      <attendance-editor v-if="ed" :key="ed.day" :user-id="d.user.id" :name="d.user.name" :day="ed.day" :entries="ed.entries" :absence="absOn(ed.day)" :kinds="kinds" :future="ed.day > todayStr"
        @close="ed = null" @saved="load" />
      <div v-if="pickDay" class="modal-back" @click.self="pickDay = false">
        <form class="pw-modal" @submit.prevent="openDay">
          <h3 class="card__title">Добавить отметку</h3>
          <label class="login__field">День<input type="date" v-model="newDay" :max="todayStr" required></label>
          <div class="btn-row"><button class="btn btn--sm">Дальше</button><button type="button" class="btn btn--ghost btn--sm" @click="pickDay = false">Отмена</button></div>
        </form>
      </div>
    </div>
  `,
  data: () => ({ d: null, areas: {}, kinds: [], error: '', busy: false, saved: false, month: thisMonth(), f: {}, ed: null, pickDay: false, newDay: '', MARK_HINT,
    ab: { kind: '', from: '', to: '', note: '' } }),
  computed: {
    todayStr() { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; },
    dirty() {
      const s = this.d?.staff;
      const p = this.d?.profile || {};
      return !!s && (this.f.area !== s.area || (this.f.position || '') !== (s.position || '') || (this.f.hired_on || '') !== (s.hired_on || '')
        || (this.f.birth_date || '') !== (s.birth_date || '') || (this.f.hr_note || '') !== (s.hr_note || '')
        || PROFILE.some((k) => String(this.f[k] ?? '') !== String(p[k] ?? '')));
    },
    /** Отсутствует сегодня по отмеченной причине. */
    absNow() { return (this.d?.absences || []).find((a) => a.from <= this.todayStr && a.to >= this.todayStr) || null; },
    /** Чего не хватает до конца регистрации (её проходит сам сотрудник при первом входе). */
    regHint() {
      const names = { password: 'свой пароль', photo: 'фото', data: 'ФИО, телефон, дата рождения, дата выхода', doc: 'удостоверение' };
      const need = this.d?.onboarding.need || [];
      return 'Сотрудник проходит её сам при первом входе в кабинет. ' + (need.length ? 'Не хватает: ' + need.map((k) => names[k]).join(', ') : 'Всё заполнено — осталось нажать «Начать работу»');
    },
    /** Сумма по расценкам видна (право на выработку или отдел кадров). */
    shopPay() { return this.d?.shop?.month.amount != null; },
    tot() {
      const t = { days: 0, hours: 0, late: 0, open: 0 };
      for (const x of this.d?.days || []) { t.days++; t.hours += x.hours; if (x.late) t.late++; if (x.open && !x.now && x.day < this.todayStr) t.open++; }
      return t;
    },
  },
  mounted() {
    if (/^\d{4}-\d{2}$/.test(this.$route.query.month || '')) this.month = this.$route.query.month;
    this.load();
  },
  methods: {
    can, date, money, initials, num,
    /** Почему день в цеху не сходится с отметками (пусто — сходится). Сегодняшняя открытая смена — не нарушение. */
    shopWarn(x) {
      if (!(x.hours > 0) && !(x.count > 0)) return '';
      const a = (this.d?.days || []).find((y) => y.day === x.date);
      if (!a) return 'Работал в цеху, а отметки прихода в этот день нет';
      if (a.now || (a.open && x.date >= this.todayStr)) return ''; // смена ещё идёт (и ночная после полуночи)
      return x.hours > a.hours + 0.1 ? `В цеху ${num(x.hours)} ч, а по отметкам — ${num(a.hours)} ч` : '';
    },
    dmy: (s) => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : ''),
    wd(d) { return WDS[new Date(d + 'T12:00:00').getDay()]; },
    take(r) {
      this.d = r.data;
      this.areas = r.areas;
      const s = this.d.staff;
      this.kinds = r.absence_kinds || [];
      this.f = { area: s.area, position: s.position || '', hired_on: s.hired_on || '', birth_date: s.birth_date || '', hr_note: s.hr_note || '' };
      const p = this.d.profile || {};
      if (p.ready) for (const k of PROFILE) this.f[k] = p[k] ?? '';
      this.d.absences = this.d.absences || [];
      if (!this.ab.from) this.ab.from = this.todayStr;
      document.title = `${this.d.user.name} — Proplex Windows`;
    },
    async load() {
      try {
        this.take(await api.hrPerson(this.$route.params.id, { month: this.month }));
        this.error = '';
        if (this.ed) { const x = this.d.days.find((y) => y.day === this.ed.day); this.ed.entries = x ? x.entries : []; }
      } catch (e) { this.error = e.message; }
    },
    async save() {
      this.busy = true;
      this.error = '';
      try {
        await api.hrUpdatePerson(this.d.user.id, this.f);
        await this.load();
        this.saved = true;
        setTimeout(() => { this.saved = false; }, 1500);
      } catch (e) {
        this.error = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message;
      } finally { this.busy = false; }
    },
    shiftMonth(k) {
      const [y, m] = this.month.split('-').map(Number);
      const t = new Date(y, m - 1 + k, 1);
      this.month = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
      this.load();
    },
    /** Отсутствие по причине в этот день (для окна отметок). */
    absOn(day) { return (this.d?.absences || []).find((x) => x.from <= day && x.to >= day) || null; },
    daysOf(a) { return Math.round((new Date(a.to + 'T12:00:00') - new Date(a.from + 'T12:00:00')) / 86400000) + 1; },
    async addAbsence() {
      this.busy = true;
      this.error = '';
      try {
        await api.hrAddAbsence({ user_id: this.d.user.id, kind: this.ab.kind, date_from: this.ab.from, date_to: this.ab.to || this.ab.from, note: this.ab.note });
        this.ab = { kind: '', from: this.todayStr, to: '', note: '' };
        await this.load();
      } catch (e) { this.error = e.message; } finally { this.busy = false; }
    },
    async dropAbsence(a) {
      if (!confirm(`Снять «${a.label}» ${this.dmy(a.from)} – ${this.dmy(a.to)}?`)) return;
      this.busy = true;
      try { await api.hrDeleteAbsence(a.id); await this.load(); } catch (e) { this.error = e.message; } finally { this.busy = false; }
    },
    edit(x) { this.ed = { day: x.day, entries: x.entries }; },
    addDay() { this.newDay = this.todayStr; this.pickDay = true; },
    openDay() {
      this.pickDay = false;
      const x = this.d.days.find((y) => y.day === this.newDay);
      this.ed = { day: this.newDay, entries: x ? x.entries : [] };
    },
  },
};
