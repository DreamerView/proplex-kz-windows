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
<div class="desk-bar">
        <router-link v-if="can('users')" to="/users?new=worker" class="btn btn--sm">＋ Сотрудник</router-link>
        <label class="hr-month">Месяц <input type="month" v-model="month" @change="load"></label>
<div class="desk-find">
  <input type="search" class="desk-q" v-model.trim="q" placeholder="Поиск" aria-label="Поиск сотрудников">
  <button type="button" class="desk-filter" :class="{'is-on':!!(area || attendance)}" :aria-pressed="!!(area || attendance)" title="Фильтр" aria-label="Фильтр" aria-haspopup="dialog" @click="$refs.listFilter.showModal()">
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M2 3H18L12 10V16L8 18V10Z"/></svg>
  </button>
  <button type="button" class="desk-clear" v-show="area || attendance" aria-label="Сбросить фильтр" title="Сбросить фильтр" @click="area=''; attendance=''">×</button>
</div>
<dialog ref="listFilter" class="desk-modal" aria-label="Фильтр сотрудников" @click.self="$refs.listFilter.close()">
<div><header><b>Сотрудники</b><button type="button" aria-label="Закрыть" @click="$refs.listFilter.close()">×</button></header>
          <button v-for="a in areaChips" :key="a.k" type="button" class="desk-choice" :class="{ 'is-active': area === a.k }" @click="area = a.k">{{ a.t }} <b>{{ a.n }}</b></button>
        <select v-model="attendance" aria-label="Показать сотрудников" class="input"><option value="">Все отметки</option><option value="now">Сейчас на работе</option><option value="abs">Отсутствуют сегодня (отпуск, больничный…)</option><option value="bday">День рождения в ближайшие 30 дней</option><option value="late">Опоздали сегодня</option><option value="docs">Без удостоверения</option></select>
<footer><button type="button" class="btn btn--ghost" @click="area='';attendance=''">Сбросить</button><button type="button" class="btn" @click="$refs.listFilter.close()">Готово</button></footer>
</div></dialog>
</div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>

<div v-if="d && d.data.length" class="staff-list">
<div class="staff-row staff-head"><span>Сотрудник</span><span>Участок</span><span>Сегодня</span><span>За месяц</span><span>Цех за месяц</span><span>Обучение</span><span>Статус и документы</span></div>
        <router-link v-for="p in rows" :key="p.id" :to="'/hr/staff/' + p.id + (month !== thisMonth ? '?month=' + month : '')" class="staff-row" :data-area="p.area" :class="{ 'is-off': !p.active }">
<div class="staff-name">
            <span class="staff-photo" :class="{'at-work':p.today?.open}"><img v-if="p.photo_url" :src="p.photo_url" alt="" loading="lazy"><span v-else>{{ initials(p.name) }}</span></span>
<span><b>{{p.name}}</b><small v-if="p.position">{{p.position}}</small></span></div>
<div>{{p.area_label}}<small v-if="!p.active">Отключён</small></div>
<div>
            <span v-if="p.today && p.today.open">на работе с {{ p.today.in }}</span>
            <span v-else-if="p.today">был {{ p.today.in }}–{{ p.today.out }}</span>
            <span v-else>Нет отметки</span>
            <span v-if="p.today && p.today.late"> · опоздание</span>
</div>
<div>{{p.month.days}} дн. · {{num(p.month.hours)}} ч
<small>Опозданий {{p.month.late}}<template v-if="p.month.open"> · без ухода {{p.month.open}}</template></small></div>
<div :title="p.shop ? shopTitle(p) : ''"><template v-if="p.shop">{{p.shop.month.count}} изд. · {{h1(p.shop.month.hours)}} ч
<small v-if="month === thisMonth">Сегодня {{p.shop.today.count}} изд. · {{h1(p.shop.today.hours)}} ч</small></template><template v-else>—</template></div>
<div>Уроки {{p.learn.lessons_done}}/{{p.learn.lessons_total}} · тесты {{p.learn.tests_passed}}/{{p.learn.tests_total}}
<small>Итог {{p.final && p.final.best != null ? p.final.best + '%' : '—'}}</small></div>
<div class="staff-notes">
            <span v-if="p.absence" class="staff-abs" :title="p.absence.label + ' до ' + ddmm(p.absence.to)"><b class="att-abs" :data-kind="p.absence.kind">{{ p.absence.code }}</b> {{ p.absence.label.toLowerCase() }} до {{ ddmm(p.absence.to) }}</span>
            <span v-if="p.left_on" title="Дата увольнения из карточки сотрудника">уволен {{ ddmm(p.left_on) }}.{{ p.left_on.slice(2, 4) }}</span>
            <span v-if="p.birthday_in != null && p.birthday_in <= 7" class="staff-bday">день рождения {{ p.birthday_in === 0 ? 'сегодня' : p.birthday_in === 1 ? 'завтра' : 'через ' + p.birthday_in + ' дн.' }}</span>
            <span :title="MARK_HINT[p.mark.code]">{{ p.mark.label }}</span>
            <span v-if="!p.registered" title="Сотрудник ещё не прошёл регистрацию при первом входе: свой пароль, фото, данные, удостоверение">не зарегистрировался</span>
            <span v-else-if="p.pw_temp" title="Выдан новый пароль — при входе сотрудник задаст свой">ждёт входа</span>
            <span v-if="p.docs < 1" title="Удостоверение не загружено">нет удостоверения</span>
            <span v-else title="Загружено сторон удостоверения">удостоверение: {{ p.docs }} стор.</span>
</div></router-link>
<p v-if="!rows.length" class="muted empty">Сотрудников не найдено</p>
</div>

      <section v-if="d && !d.data.length" class="card hr-empty">
        <b>Сборщиков и монтажников пока нет.</b>
        <p class="muted">Создайте сотрудника в «Администрирование → Сотрудники и роли» с ролью <b>«Сборщик / монтажник»</b> и выберите участок (цех или монтаж).
          При первом входе он задаёт свой пароль, фотографируется, заполняет данные и загружает удостоверение — после этого видит только личный кабинет:
          «Пришёл / Ушёл», профиль, уроки и тесты.</p>
        <router-link v-if="can('users')" to="/users?new=worker" class="btn btn--sm">＋ Создать сотрудника</router-link>
      </section>
<details v-if="d && d.data.length" class="staff-info"><summary>Сводка и пороги оценки</summary>        <!-- Сводка по всем работающим (без учёта участка, поиска и месяца) -->
        <p v-if="d && d.data.length" class="statline">
          <span title="Сейчас на работе, опоздали сегодня, работали сегодня на планшетах цеха">сегодня: на работе <b :class="{ 'is-zero': !stat.now }">{{ stat.now }}</b>,
            опоздали <b :class="stat.late ? 'is-warn' : 'is-zero'">{{ stat.late }}</b><template v-if="stat.shop != null">, в цеху <b :class="{ 'is-zero': !stat.shop }">{{ stat.shop }}</b></template></span>
          <span :title="MARK_HINT.bonus">к премии <b :class="stat.bonus ? 'is-ok' : 'is-zero'">{{ stat.bonus }}</b></span>
          <span :title="MARK_HINT.risk">под увольнение / пересдача <b :class="stat.risk ? 'is-bad' : 'is-zero'">{{ stat.risk }}</b></span>
          <span title="Удостоверение не загружено">без удостоверения <b :class="{ 'is-zero': !stat.nodoc }">{{ stat.nodoc }}</b></span>
        </p>      <p v-if="d && d.data.length" class="muted small">Пороги пометок: «к премии» — итоговый тест от {{ d.thresholds.bonus }}%, «под увольнение / на пересдачу» — ниже {{ d.thresholds.low }}%
        или не сдал за {{ d.thresholds.days }} дн. с выхода на работу. Это подсказка, решение — за руководителем.
        <router-link to="/hr/settings">Поменять пороги</router-link></p></details>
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
      return (this.d?.data || []).filter((p) => (!this.attendance || (this.attendance==='now'?p.today?.open:this.attendance==='late'?p.today?.late:this.attendance==='abs'?!!p.absence:this.attendance==='bday'?p.birthday_in!=null&&p.birthday_in<=30:p.docs<1)) && (!this.area || p.area === this.area) && (!q || p.name.toLowerCase().includes(q) || (p.position || '').toLowerCase().includes(q) || (p.login || '').toLowerCase().includes(q)));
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
    ddmm: (d) => (d ? d.slice(8, 10) + '.' + d.slice(5, 7) : ''),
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
