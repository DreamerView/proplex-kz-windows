import { api } from '../api.js';
import { can } from '../auth.js';
import { date, money } from '../format.js';
import SettingsForm from '../components/SettingsForm.js';

const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const initials = (n) => String(n || '').trim().split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase();
export const MARK_HINT = {
  bonus: 'Итоговый тест на высокий балл — можно поощрить',
  ok: 'Итоговый тест сдан',
  retry: 'Итоговый тест не сдан — назначить пересдачу',
  risk: 'Низкий балл или не сдал в срок — решение за руководителем',
  learning: 'Ещё учится — итоговый тест не сдавал',
  none: 'Итоговый тест не задан',
};

/**
 * Отдел кадров → Сотрудники: сборщики и монтажники (роль worker) — сегодня, месяц, документы, учёба, пометка по итоговому тесту,
 * работа в цеху на планшетах (изделия и часы за сегодня и месяц).
 * Пометки «к премии» / «под увольнение» — только подсказка руководителю, программа сама ничего не делает.
 */
export default {
  name: 'HrView',
  template: `
    <div class="hr">
      <div class="hr-bar">
        <div class="chips">
          <button v-for="a in areaChips" :key="a.k" type="button" class="chip" :class="{ 'is-active': area === a.k }" @click="area = a.k">{{ a.t }} <b>{{ a.n }}</b></button>
        </div>
        <select v-model="attendance" aria-label="Показать сотрудников" class="crew-filter"><option value="">Все отметки</option><option value="now">Сейчас на работе</option><option value="late">Опоздали сегодня</option><option value="docs">Без удостоверения</option></select>
        <input v-model.trim="q" class="hr-search" type="search" placeholder="Поиск по имени">
        <label class="hr-month">Месяц <input type="month" v-model="month" @change="load"></label>
        <router-link v-if="can('users')" to="/users?new=worker" class="btn btn--sm">＋ Сотрудник</router-link>
        <!-- Сводка по всем работающим (без учёта участка, поиска и месяца) -->
        <p v-if="d && d.data.length" class="statline">
          <span title="Сейчас на работе, опоздали сегодня, работали сегодня на планшетах цеха">сегодня: на работе <b :class="{ 'is-zero': !stat.now }">{{ stat.now }}</b>,
            опоздали <b :class="stat.late ? 'is-warn' : 'is-zero'">{{ stat.late }}</b><template v-if="stat.shop != null">, в цеху <b :class="{ 'is-zero': !stat.shop }">{{ stat.shop }}</b></template></span>
          <span :title="MARK_HINT.bonus">к премии <b :class="stat.bonus ? 'is-ok' : 'is-zero'">{{ stat.bonus }}</b></span>
          <span :title="MARK_HINT.risk">под увольнение / пересдача <b :class="stat.risk ? 'is-bad' : 'is-zero'">{{ stat.risk }}</b></span>
          <span title="Удостоверение не загружено">без удостоверения <b :class="{ 'is-zero': !stat.nodoc }">{{ stat.nodoc }}</b></span>
        </p>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>

      <div v-if="d && d.data.length" class="crew-count">Показано {{rows.length}} из {{d.data.length}} <button v-if="q || area || attendance" type="button" class="link-btn" @click="q=area=attendance=''">Сбросить фильтры</button></div>
      <div class="hr-grid crew">
        <router-link v-for="p in rows" :key="p.id" :to="'/hr/staff/' + p.id + (month !== thisMonth ? '?month=' + month : '')" class="card hr-person" :data-area="p.area" :class="{ 'is-off': !p.active }">
          <div class="hr-person__head">
            <span class="hr-ava" :class="{'at-work':p.today?.open}"><img v-if="p.photo_url" :src="p.photo_url" alt="" loading="lazy"><span v-else>{{ initials(p.name) }}</span></span>
            <div class="hr-person__who"><em>{{p.area_label}}{{!p.active?' · отключён':''}}</em><b>{{p.name}}</b><small v-if="p.position">{{p.position}}</small></div><span class="crew-arrow" aria-hidden="true">›</span>
          </div>
          <div class="hr-person__today">
            <span v-if="p.today && p.today.open" class="pill pill--green">на работе с {{ p.today.in }}</span>
            <span v-else-if="p.today" class="pill pill--gray">был {{ p.today.in }}–{{ p.today.out }}</span>
            <span v-else class="pill pill--draft">сегодня не отмечался</span>
            <span v-if="p.today && p.today.late" class="pill pill--orange">опоздание</span>
          </div>
          <div class="hr-person__nums" :title="'За месяц · '+month">
            <span><b>{{ p.month.days }}</b> Дней</span><span><b>{{ num(p.month.hours) }}</b> Часов</span>
            <span :class="{ 'is-warn': p.month.late }"><b>{{ p.month.late }}</b> Опозданий</span>
            <span v-if="p.month.open" class="is-bad"><b>{{ p.month.open }}</b> без ухода</span>
          </div>
          <!-- Работа на планшетах цеха: изделия и часы между «Начать» и паузой -->
          <div v-if="p.shop" class="hr-person__shop" :title="shopTitle(p)">
            <span class="hr-person__shopi" aria-hidden="true">⚒</span>
            <span v-if="month === thisMonth">сегодня <b>{{ p.shop.today.count }}</b> изд. · <b>{{ h1(p.shop.today.hours) }}</b> ч</span>
            <span>за месяц <b>{{ p.shop.month.count }}</b> изд. · <b>{{ h1(p.shop.month.hours) }}</b> ч</span>
          </div>
          <div class="hr-person__learn">
            <div class="cab-bar"><i :style="{ width: (p.learn.lessons_total ? Math.round(p.learn.lessons_done * 100 / p.learn.lessons_total) : 0) + '%' }"></i></div>
            <small>уроков {{ p.learn.lessons_done }}/{{ p.learn.lessons_total }} · тестов {{ p.learn.tests_passed }}/{{ p.learn.tests_total }}
              · итоговый: {{ p.final && p.final.best != null ? p.final.best + '%' : '—' }}</small>
          </div>
          <div class="hr-person__foot">
            <span class="pill" :class="'pill--' + p.mark.tone" :title="MARK_HINT[p.mark.code]">{{ p.mark.label }}</span>
            <span v-if="!p.registered" class="pill pill--orange" title="Сотрудник ещё не прошёл регистрацию при первом входе: свой пароль, фото, данные, удостоверение">не зарегистрировался</span>
            <span v-else-if="p.pw_temp" class="pill pill--orange" title="Выдан новый пароль — при входе сотрудник задаст свой">ждёт входа</span>
            <span v-if="p.docs < 1" class="pill pill--red" title="Удостоверение не загружено">нет удостоверения</span>
            <span v-else class="pill pill--gray" title="Загружено сторон удостоверения">удостоверение: {{ p.docs }} стор.</span>
          </div>
        </router-link>
      </div>

      <section v-if="d && !d.data.length" class="card hr-empty">
        <b>Сборщиков и монтажников пока нет.</b>
        <p class="muted">Создайте сотрудника в «Администрирование → Сотрудники и роли» с ролью <b>«Сборщик / монтажник»</b> и выберите участок (цех или монтаж).
          При первом входе он задаёт свой пароль, фотографируется, заполняет данные и загружает удостоверение — после этого видит только личный кабинет:
          «Пришёл / Ушёл», профиль, уроки и тесты.</p>
        <router-link v-if="can('users')" to="/users?new=worker" class="btn btn--sm">＋ Создать сотрудника</router-link>
      </section>
      <p v-if="d && d.data.length" class="muted small">Пороги пометок: «к премии» — итоговый тест от {{ d.thresholds.bonus }}%, «под увольнение / на пересдачу» — ниже {{ d.thresholds.low }}%
        или не сдал за {{ d.thresholds.days }} дн. с выхода на работу. Это подсказка, решение — за руководителем.
        <router-link to="/hr/settings">Поменять пороги</router-link></p>
    </div>
  `,
  data: () => ({ d: null, error: '', month: thisMonth(), area: '', attendance:'', q: '', thisMonth: thisMonth(), MARK_HINT }),
  computed: {
    areaChips() {
      const all = this.d?.data || [];
      return [{ k: '', t: 'Все', n: all.length }, { k: 'shop', t: 'Цех', n: all.filter((p) => p.area === 'shop').length }, { k: 'install', t: 'Монтаж', n: all.filter((p) => p.area === 'install').length }];
    },
    rows() {
      const q = this.q.toLowerCase();
      return (this.d?.data || []).filter((p) => (!this.attendance || (this.attendance==='now'?p.today?.open:this.attendance==='late'?p.today?.late:p.docs<1)) && (!this.area || p.area === this.area) && (!q || p.name.toLowerCase().includes(q) || p.login.toLowerCase().includes(q)));
    },
    stat() {
      const a = (this.d?.data || []).filter((p) => p.active);
      return {
        now: a.filter((p) => p.today && p.today.open).length, late: a.filter((p) => p.today && p.today.late).length,
        bonus: a.filter((p) => p.mark.code === 'bonus').length, risk: a.filter((p) => p.mark.code === 'risk' || p.mark.code === 'retry').length,
        nodoc: a.filter((p) => p.docs < 1).length,
        // Цех: у кого сегодня есть работа на планшете (только за текущий месяц и если модуль включён)
        shop: this.month === this.thisMonth && a.some((p) => p.shop) ? a.filter((p) => p.shop && (p.shop.today.count > 0 || p.shop.today.hours > 0)).length : null,
      };
    },
  },
  mounted() {
    if (/^\d{4}-\d{2}$/.test(this.$route.query.month || '')) this.month = this.$route.query.month;
    this.load();
  },
  methods: {
    can, date, initials,
    num: (v) => String(v).replace('.', ','),
    h1: (v) => String(Math.round((Number(v) || 0) * 10) / 10).replace('.', ','),
    shopTitle(p) {
      const m = p.shop.month;
      return 'Работа на планшетах цеха: изделия, отмеченные сотрудником, и часы между «Начать» и паузой.'
        + (m.amount != null ? ` За месяц по расценкам: ${money(m.amount)}.` : '');
    },
    async load() {
      try { this.d = await api.hrStaff({ month: this.month }); this.error = ''; } catch (e) { this.error = e.message; }
    },
  },
};

/** Отдел кадров → Пороги и смена: настройки группы hr. */
export const HrSettingsView = {
  name: 'HrSettingsView',
  components: { SettingsForm },
  template: `
    <div class="hr">
      <section class="card">
        <h3 class="card__title">Пороги пометок и начало смены</h3>
        <p class="muted small">Пометка у сотрудника считается по <b>лучшему</b> результату итогового теста: от порога «к премии» — «К премии»,
          ниже порога «под увольнение» — «Под увольнение / на пересдачу». Не сдал итоговый тест за указанное число дней с выхода на работу — тоже «под увольнение / на пересдачу».
          Программа сама ничего не делает — это подсказка руководителю. Опоздание — приход позже начала смены больше чем на указанные минуты.</p>
        <settings-form grp="hr" />
      </section>
    </div>
  `,
};
