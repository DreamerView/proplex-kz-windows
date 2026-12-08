import { api } from '../api.js';
import { auth } from '../auth.js';

const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const nextDay = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const WD = ['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const num = (v) => String(Math.round((Number(v) || 0) * 10) / 10).replace('.', ',');
const ddmm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;

/**
 * Отметки сотрудника за день: поправить приход / уход, удалить, добавить (забыл отметиться).
 * Уход раньше прихода по часам — значит, на следующий день (ночная смена).
 */
export const AttendanceEditor = {
  name: 'AttendanceEditor',
  props: { userId: { type: Number, required: true }, name: String, day: { type: String, required: true }, entries: { type: Array, default: () => [] } },
  emits: ['close', 'saved'],
  template: `
    <div class="modal-back" @click.self="$emit('close')">
      <div class="pw-modal att-ed">
        <h3 class="card__title">{{ name }} · {{ ddmm(day) }}</h3>
        <div v-for="e in rows" :key="e.key" class="att-ed__row">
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
        <button v-if="!rows.some((e) => !e.id)" type="button" class="link-btn small" @click="addRow">＋ ещё отметка за этот день</button>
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
    return { rows, busy: false, error: '', ddmm };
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
      <div class="hr-bar">
        <div class="chips">
          <button v-for="a in AREAS" :key="a.k" type="button" class="chip" :class="{ 'is-active': area === a.k }" @click="area = a.k; load()">{{ a.t }}</button>
        </div>
        <div class="btn-row btn-row--tight">
          <button type="button" class="btn btn--ghost btn--sm" @click="shift(-1)">←</button>
          <input type="month" v-model="month" @change="load" class="hr-month-in">
          <button type="button" class="btn btn--ghost btn--sm" @click="shift(1)">→</button>
        </div>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-if="d" class="muted small">Смена с {{ d.shift.start }}, опоздание — позже чем на {{ d.shift.late_min }} мин. Нажмите на клетку, чтобы поправить или добавить отметку.
        <span class="att-key att-key--late">опоздал</span> <span class="att-key att-key--open">не отметил уход</span> <span class="att-key att-key--now">сейчас на работе</span> <template v-if="shopOn"><span
          class="att-key att-key--shop">цех 7,2 — часы на планшете</span> <span class="att-key att-key--shopwarn">цех без прихода или дольше смены</span></template></p>

      <div v-if="d && d.rows.length" class="card att-wrap">
        <div class="table-wrap">
          <table class="att" :class="{ 'att--shop': shopOn }">
            <thead><tr>
              <th class="att__name">Сотрудник</th>
              <th v-for="x in d.days" :key="x.d" :class="{ 'is-we': x.wd >= 6, 'is-today': x.d === d.today }"><b>{{ x.n }}</b><small>{{ WD[x.wd] }}</small></th>
              <th class="att__tot">Дней</th><th class="att__tot">Часов</th><th v-if="shopOn" class="att__tot" title="Часы работы на планшетах цеха и отмеченные изделия">Цех, ч</th>
              <th class="att__tot">Опозд.</th><th class="att__tot">Без ухода</th>
            </tr></thead>
            <tbody>
              <tr v-for="r in d.rows" :key="r.id" :class="{ 'is-off': !r.active }">
                <th class="att__name"><router-link :to="'/hr/staff/' + r.id + '?month=' + d.month">{{ r.name }}</router-link><small>{{ d.areas[r.area] }}</small></th>
                <td v-for="x in d.days" :key="x.d" class="att__c" :class="cellCls(r, x)" @click="edit(r, x)" :title="cellTitle(r, x)">
                  <template v-if="cell(r, x)"><b>{{ cell(r, x).in }}</b><small>{{ cell(r, x).out ? num(cell(r, x).hours) : (cell(r, x).now ? 'тут' : '?') }}</small></template>
                  <small v-if="shop(r, x)" class="att__shop">цех {{ num(shop(r, x).hours) }}</small>
                </td>
                <td class="att__tot">{{ r.totals.days }}</td><td class="att__tot">{{ num(r.totals.hours) }}</td>
                <td v-if="shopOn" class="att__tot att__tot--shop" :title="r.shop_tot ? 'Изделий отмечено: ' + r.shop_tot.count : null">{{ r.shop_tot ? num(r.shop_tot.hours) : '—' }}<small v-if="r.shop_tot && r.shop_tot.count">{{ r.shop_tot.count }} изд.</small></td>
                <td class="att__tot" :class="{ 'is-warn': r.totals.late }">{{ r.totals.late }}</td><td class="att__tot" :class="{ 'is-bad': r.totals.open }">{{ r.totals.open }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p v-if="d && !d.rows.length" class="muted">Нет сотрудников с ролью «Сборщик / монтажник»{{ area ? ' на этом участке' : '' }}.</p>

      <attendance-editor v-if="ed" :user-id="ed.id" :name="ed.name" :day="ed.day" :entries="ed.entries" @close="ed = null" @saved="load" />
    </div>
  `,
  data: () => ({ d: null, error: '', month: thisMonth(), area: '', ed: null, WD,
    AREAS: [{ k: '', t: 'Все' }, { k: 'shop', t: 'Цех' }, { k: 'install', t: 'Монтаж' }] }),
  computed: {
    /** Цех на планшетах включён и сервер прислал часы цеха. */
    shopOn() { return !!this.d && (this.d.shop_on ?? !!auth.modules.shop) && this.d.rows.some((r) => r.shop_tot); },
  },
  mounted() { this.load(); },
  methods: {
    num,
    async load() {
      try { this.d = await api.hrAttendance({ month: this.month, area: this.area }); this.error = ''; } catch (e) { this.error = e.message; }
      // Открытый редактор — обновить его отметки
      if (this.ed && this.d) { const c = this.d.rows.find((r) => r.id === this.ed.id)?.cells[this.ed.day]; this.ed.entries = c ? c.entries : []; }
    },
    shift(k) {
      const [y, m] = this.month.split('-').map(Number);
      const t = new Date(y, m - 1 + k, 1);
      this.month = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
      this.load();
    },
    cell(r, x) { return r.cells[x.d] || null; },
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
      return { 'is-we': x.wd >= 6, 'is-today': x.d === this.d.today, 'is-fut': x.d > this.d.today, 'is-in': !!c, 'is-late': c && c.late, 'is-open': c && c.open, 'is-now': c && c.now,
        'is-shop': !!this.shop(r, x), 'is-shopwarn': !!w && !!c, 'is-shopnoatt': !!w && !c };
    },
    cellTitle(r, x) {
      const c = this.cell(r, x);
      const s = this.shop(r, x);
      let t = c ? c.in + '–' + (c.out || '…') + ' · ' + num(c.hours) + ' ч' : (x.d <= this.d.today ? 'Нет отметки — нажмите, чтобы добавить' : '');
      if (s) t += (t ? '\n' : '') + 'Цех: ' + num(s.hours) + ' ч, изделий ' + s.count;
      const w = this.shopWarn(r, x);
      if (w) t += ' — ' + w;
      return t || null;
    },
    edit(r, x) {
      if (x.d > this.d.today) return;
      const c = this.cell(r, x);
      this.ed = { id: r.id, name: r.name, day: x.d, entries: c ? c.entries : [] };
    },
  },
};
