import { api } from '../api.js';
import { auth } from '../auth.js';

const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const nextDay = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const WD = ['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const num = (v) => String(Math.round((Number(v) || 0) * 10) / 10).replace('.', ',');
const ddmm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;

/**
 * Отметки сотрудника за день: поправить приход / уход, удалить, добавить (забыл отметиться).
 * Уход раньше прихода по часам — значит, на следующий день (ночная смена).
 */
export const AttendanceEditor = {
  name: 'AttendanceEditor',
  props: { userId: { type: Number, required: true }, name: String, day: { type: String, required: true }, entries: { type: Array, default: () => [] },
    // absence — отсутствие в этот день (или null), kinds — причины [{k, t, code}], future — день ещё не наступил (только отсутствие)
    absence: { type: Object, default: null }, kinds: { type: Array, default: () => [] }, future: { type: Boolean, default: false } },
  emits: ['close', 'saved'],
  template: `
    <div class="modal-back" @click.self="$emit('close')">
      <div class="pw-modal att-ed">
        <h3 class="card__title">{{ name }} · {{ ddmm(day) }}</h3>
        <div v-for="e in (future ? [] : rows)" :key="e.key" class="att-ed__row">
          <label>Пришёл<input type="time" v-model="e.in"></label>
          <label>Ушёл<input type="time" v-model="e.out"></label>
          <label class="att-ed__note">Комментарий<input v-model.trim="e.note" maxlength="255" placeholder="почему поправили"></label>
          <div class="btn-row btn-row--tight">
            <button type="button" class="btn btn--sm" :disabled="busy || !e.in" @click="save(e)">{{ e.id ? 'Сохранить' : 'Добавить' }}</button>
            <button v-if="e.id" type="button" class="btn btn--ghost btn--sm" :disabled="busy" @click="remove(e)">Удалить</button>
          </div>
          <small v-if="e.geo" class="muted"><a :href="'https://maps.google.com/?q=' + e.geo" target="_blank" rel="noopener">где отметился</a></small>
          <small v-if="e.edited" class="muted">поправил: {{ e.edited }}</small>
        </div>
        <button v-if="!future && !rows.some((e) => !e.id)" type="button" class="link-btn small" @click="addRow">＋ ещё отметка за этот день</button>
        <div v-if="absence || kinds.length" class="att-ed__abs">
          <b>Отсутствие</b>
          <p v-if="absence" class="att-ed__absnow"><span class="att-abs" :data-kind="absence.kind">{{ absence.code }}</span>
            <span>{{ absence.label }} · {{ ddmm(absence.from) }}<template v-if="absence.to !== absence.from"> – {{ ddmm(absence.to) }}</template><template v-if="absence.note"> · {{ absence.note }}</template></span>
            <button type="button" class="link-btn small" :disabled="busy" @click="dropAbsence">снять</button></p>
          <div v-else class="att-ed__absf">
            <label>Причина<select v-model="ab.kind"><option value="">— не отмечено —</option><option v-for="k in kinds" :key="k.k" :value="k.k">{{ k.t }}</option></select></label>
            <label>По какое число<input type="date" v-model="ab.to" :min="day"></label>
            <label class="att-ed__note">Комментарий<input v-model.trim="ab.note" maxlength="255" placeholder="справка, заявление…"></label>
            <div class="btn-row btn-row--tight"><button type="button" class="btn btn--sm" :disabled="busy || !ab.kind" @click="addAbsence">Отметить отсутствие</button></div>
          </div>
        </div>
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <div class="btn-row"><button type="button" class="btn btn--ghost btn--sm" @click="$emit('close')">Закрыть</button></div>
        <p class="muted small">Все правки пишутся в «Историю изменений» — кто и что поменял.</p>
      </div>
    </div>
  `,
  data() {
    const rows = this.entries.map((e, k) => ({ key: 'e' + e.id, id: e.id, in: e.in_at.slice(11, 16), out: e.out_at ? e.out_at.slice(11, 16) : '', note: e.note || '',
      edited: e.edited, geo: (e.in_geo || '').split(',').slice(0, 2).join(',') }));
    if (!rows.length) rows.push({ key: 'new', id: null, in: '', out: '', note: '' });
    return { rows, busy: false, error: '', ddmm, ab: { kind: '', to: this.day, note: '' } };
  },
  methods: {
    addRow() { this.rows.push({ key: 'new' + Date.now(), id: null, in: '', out: '', note: '' }); },
    payload(e) {
      const inAt = `${this.day} ${e.in}`;
      const outAt = e.out ? `${e.out <= e.in ? nextDay(this.day) : this.day} ${e.out}` : '';
      return { user_id: this.userId, in_at: inAt, out_at: outAt, note: e.note };
    },
    async save(e) {
      this.busy = true;
      this.error = '';
      try {
        if (e.id) await api.hrUpdateEntry(e.id, this.payload(e));
        else e.id = (await api.hrAddEntry(this.payload(e))).data.id;
        this.$emit('saved');
      } catch (err) { this.error = err.message; } finally { this.busy = false; }
    },
    async addAbsence() {
      this.busy = true;
      this.error = '';
      try {
        await api.hrAddAbsence({ user_id: this.userId, kind: this.ab.kind, date_from: this.day, date_to: this.ab.to || this.day, note: this.ab.note });
        this.ab = { kind: '', to: this.day, note: '' };
        this.$emit('saved');
      } catch (err) { this.error = err.message; } finally { this.busy = false; }
    },
    async dropAbsence() {
      const a = this.absence;
      if (!confirm(`Снять «${a.label}» ${ddmm(a.from)}–${ddmm(a.to)}? Запись снимается за все дни.`)) return;
      this.busy = true;
      try { await api.hrDeleteAbsence(a.id); this.$emit('saved'); } catch (err) { this.error = err.message; } finally { this.busy = false; }
    },
    async remove(e) {
      if (!confirm(`Удалить отметку ${e.in}–${e.out || '…'}?`)) return;
      this.busy = true;
      try {
        await api.hrDeleteEntry(e.id);
        this.rows = this.rows.filter((x) => x !== e);
        this.$emit('saved');
      } catch (err) { this.error = err.message; } finally { this.busy = false; }
    },
  },
};

/**
 * Отдел кадров → Посещаемость: месяц — сотрудники × дни (приход, часы), опоздания, «не отметил уход».
 * Цех на планшетах включён — в клетке ещё часы работы в цеху («цех 7,2»); жёлтым — цех без отметки прихода
 * или в цеху дольше, чем по приходу и уходу.
 */
export default {
  name: 'HrAttendanceView',
  components: { AttendanceEditor },
  template: `
    <div class="hr">
      <div class="hr-bar no-print">
        <div class="chips">
          <button v-for="a in AREAS" :key="a.k" type="button" class="chip" :class="{ 'is-active': area === a.k }" @click="area = a.k; load()">{{ a.t }}</button>
        </div>
        <div class="btn-row btn-row--tight">
          <button type="button" class="btn btn--ghost btn--sm" @click="shift(-1)">←</button>
          <input type="month" v-model="month" @change="load" class="hr-month-in">
          <button type="button" class="btn btn--ghost btn--sm" @click="shift(1)">→</button>
          <a v-if="d && d.rows.length" class="btn btn--ghost btn--sm" :href="csvUrl" download title="Табель за месяц — файл для Excel">Excel</a>
          <button v-if="d && d.rows.length" type="button" class="btn btn--ghost btn--sm" @click="print" title="Табель за месяц на листе А4">Печать</button>
        </div>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <h3 v-if="d" class="hr-print-title">Табель учёта рабочего времени · {{ monthTitle }}{{ area ? ' · ' + (area === 'shop' ? 'цех' : 'монтаж') : '' }}</h3>
      <p v-if="d" class="muted small att-legend">Смена с {{ d.shift.start }}, опоздание — позже чем на {{ d.shift.late_min }} мин. <span class="no-print">Нажмите на клетку, чтобы поправить или добавить отметку.</span>
        <span class="att-key att-key--late">опоздал</span> <span class="att-key att-key--open">не отметил уход</span> <span class="att-key att-key--now">сейчас на работе</span> <template v-if="shopOn"><span
          class="att-key att-key--shop">цех 7,2 — часы на планшете</span> <span class="att-key att-key--shopwarn">цех без прихода или дольше смены</span></template>
        <span v-for="k in kinds" :key="k.k" class="att-key att-key--abs"><b class="att-abs" :data-kind="k.k">{{ k.code }}</b> {{ k.t.toLowerCase() }}</span></p>

      <div v-if="d && d.rows.length" class="card att-wrap">
        <div class="table-wrap">
          <table class="att" :class="{ 'att--shop': shopOn }">
            <thead><tr>
              <th class="att__name">Сотрудник</th>
              <th v-for="x in d.days" :key="x.d" :class="{ 'is-we': x.wd >= 6, 'is-today': x.d === d.today }"><b>{{ x.n }}</b><small>{{ WD[x.wd] }}</small></th>
              <th class="att__tot">Дней</th><th class="att__tot">Часов</th><th v-if="shopOn" class="att__tot" title="Часы работы на планшетах цеха и отмеченные изделия">Цех, ч</th>
              <th class="att__tot">Опозд.</th><th class="att__tot">Без ухода</th><th class="att__tot" title="Дней отсутствия по отмеченной причине (без дней, когда был приход)">Отсутств.</th>
            </tr></thead>
            <tbody>
              <tr v-for="r in d.rows" :key="r.id" :class="{ 'is-off': !r.active }">
                <th class="att__name"><router-link :to="'/hr/staff/' + r.id + '?month=' + d.month">{{ r.name }}</router-link><small>{{ d.areas[r.area] }}</small></th>
                <td v-for="x in d.days" :key="x.d" class="att__c" :class="cellCls(r, x)" @click="edit(r, x)" :title="cellTitle(r, x)">
                  <template v-if="cell(r, x)"><b>{{ cell(r, x).in }}</b><small>{{ cell(r, x).out ? num(cell(r, x).hours) : (cell(r, x).now ? 'тут' : '?') }}</small></template>
                  <b v-else-if="abs(r, x)" class="att-abs" :data-kind="abs(r, x).kind">{{ abs(r, x).code }}</b>
                  <small v-if="shop(r, x)" class="att__shop">цех {{ num(shop(r, x).hours) }}</small>
                </td>
                <td class="att__tot">{{ r.totals.days }}</td><td class="att__tot">{{ num(r.totals.hours) }}</td>
                <td v-if="shopOn" class="att__tot att__tot--shop" :title="r.shop_tot ? 'Изделий отмечено: ' + r.shop_tot.count : null">{{ r.shop_tot ? num(r.shop_tot.hours) : '—' }}<small v-if="r.shop_tot && r.shop_tot.count">{{ r.shop_tot.count }} изд.</small></td>
                <td class="att__tot" :class="{ 'is-warn': r.totals.late }">{{ r.totals.late }}</td><td class="att__tot" :class="{ 'is-bad': r.totals.open }">{{ r.totals.open }}</td>
                <td class="att__tot">{{ r.totals.absent || 0 }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p v-if="d && !d.rows.length" class="muted">Нет сотрудников с ролью «Сборщик / монтажник»{{ area ? ' на этом участке' : '' }}.</p>

      <attendance-editor v-if="ed" :key="ed.id + ed.day" :user-id="ed.id" :name="ed.name" :day="ed.day" :entries="ed.entries" :absence="ed.absence" :kinds="kinds" :future="ed.day > d.today"
        @close="ed = null" @saved="load" />
    </div>
  `,
  data: () => ({ d: null, error: '', month: thisMonth(), area: '', ed: null, WD,
    AREAS: [{ k: '', t: 'Все' }, { k: 'shop', t: 'Цех' }, { k: 'install', t: 'Монтаж' }] }),
  computed: {
    /** Цех на планшетах включён и сервер прислал часы цеха. */
    shopOn() { return !!this.d && (this.d.shop_on ?? !!auth.modules.shop) && this.d.rows.some((r) => r.shop_tot); },
    /** Причины отсутствия (сервер старой версии их не присылает — тогда блока нет). */
    kinds() { return this.d?.absence_kinds || []; },
    csvUrl() { return '/api/hr/attendance?month=' + this.month + (this.area ? '&area=' + this.area : '') + '&format=csv'; },
    monthTitle() { const [y, m] = this.month.split('-'); return MONTHS[+m - 1] + ' ' + y; },
  },
  mounted() { this.load(); },
  methods: {
    num,
    async load() {
      // Быстро листают месяцы — ответ прежнего месяца не ложится под новый заголовок
      const my = this.loadSeq = (this.loadSeq || 0) + 1;
      try {
        const d = await api.hrAttendance({ month: this.month, area: this.area });
        if (my !== this.loadSeq) return;
        this.d = d; this.error = '';
      } catch (e) { if (my !== this.loadSeq) return; this.error = e.message; }
      // Открытый редактор — обновить его отметки
      if (this.ed && this.d) {
        const row = this.d.rows.find((r) => r.id === this.ed.id);
        const c = row?.cells[this.ed.day];
        this.ed.entries = c ? c.entries : [];
        this.ed.absence = (row?.abs && row.abs[this.ed.day]) || null;
      }
    },
    shift(k) {
      const [y, m] = this.month.split('-').map(Number);
      const t = new Date(y, m - 1 + k, 1);
      this.month = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
      this.load();
    },
    cell(r, x) { return r.cells[x.d] || null; },
    /** Отсутствие по причине в этот день: {kind, code, label, from, to, note} или null. */
    abs(r, x) { return (r.abs && r.abs[x.d]) || null; },
    print() { window.print(); },
    /** Работа в цеху за день: {count, hours} или null. */
    shop(r, x) { const s = r.shop && r.shop[x.d]; return s && (s.hours > 0 || s.count > 0) ? s : null; },
    /** Цех не сходится с отметками: работал без прихода или в цеху дольше, чем по приходу и уходу (сегодня, пока на работе, — не считается). */
    shopWarn(r, x) {
      const s = this.shop(r, x);
      if (!s) return '';
      const c = this.cell(r, x);
      if (!c) return 'нет отметки прихода';
      if (c.now) return '';
      return s.hours > (Number(c.hours) || 0) + 0.1 ? 'в цеху дольше, чем по отметкам' : '';
    },
    cellCls(r, x) {
      const c = this.cell(r, x);
      const w = this.shopWarn(r, x);
      return { 'is-we': x.wd >= 6, 'is-today': x.d === this.d.today, 'is-fut': x.d > this.d.today && !this.abs(r, x), 'is-abs': !c && !!this.abs(r, x),
        'is-in': !!c, 'is-late': c && c.late, 'is-open': c && c.open, 'is-now': c && c.now,
        'is-shop': !!this.shop(r, x), 'is-shopwarn': !!w && !!c, 'is-shopnoatt': !!w && !c };
    },
    cellTitle(r, x) {
      const c = this.cell(r, x);
      const s = this.shop(r, x);
      const a = this.abs(r, x);
      let t = c ? c.in + '–' + (c.out || '…') + ' · ' + num(c.hours) + ' ч' : (a ? '' : x.d <= this.d.today ? 'Нет отметки — нажмите, чтобы добавить' : 'Нажмите, чтобы отметить отпуск или другое отсутствие');
      if (a) t += (t ? '\n' : '') + a.label + ' ' + ddmm(a.from) + '–' + ddmm(a.to) + (a.note ? ' · ' + a.note : '');
      if (s) t += (t ? '\n' : '') + 'Цех: ' + num(s.hours) + ' ч, изделий ' + s.count;
      const w = this.shopWarn(r, x);
      if (w) t += ' — ' + w;
      return t || null;
    },
    edit(r, x) {
      // Будущий день — только отсутствие (отпуск планируют заранее); сервер старой версии причин не присылает — тогда не открываем
      if (x.d > this.d.today && !this.kinds.length) return;
      const c = this.cell(r, x);
      this.ed = { id: r.id, name: r.name, day: x.d, entries: c ? c.entries : [], absence: this.abs(r, x) };
    },
  },
};
