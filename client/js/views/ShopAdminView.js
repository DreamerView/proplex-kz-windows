import { api } from '../api.js';
import { can, loadMe } from '../auth.js';
import { money, num } from '../format.js';
import EditableTable from '../components/EditableTable.js';
import SettingsForm from '../components/SettingsForm.js';

const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const pad = (n) => String(n).padStart(2, '0');
const TERM_KEY = 'shop.terminal';
function myTerminal() {
  try { const t = JSON.parse(localStorage.getItem(TERM_KEY) || 'null'); return t && t.token ? t : null; } catch (e) { return null; }
}

/**
 * Производство → Цех на планшетах: включение модуля, кто сейчас в цеху, выработка за месяц (к расчёту зарплаты),
 * участки и сдельные расценки, сотрудники (участки, сброс PIN), планшеты участков, настройки.
 */
export default {
  name: 'ShopAdminView',
  components: { EditableTable, SettingsForm },
  template: `
    <div class="shopadm">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <div v-if="!d" class="muted">Загрузка…</div>

      <!-- Модуль выключен -->
      <section v-else-if="!d.module.on" class="card shopadm-off">
        <div class="shopadm-off__ico">⚒</div>
        <h2 class="card__title">Цех на планшетах — дополнительный модуль</h2>
        <p class="muted">Сотрудник подходит к станку, входит на планшете участка по своему PIN и видит только своё: резчик профиля — карты раскроя,
          стекольщик — листы стекла, фурнитурщик — створки и фурнитуру, армирование, уплотнитель, сварка, остекление.
          Смотрит изделие и заказ, жмёт «Начать», ставит паузу, переходит на другой заказ и отмечает сделанное — галочки сами встают на доске задания,
          а в конце месяца здесь видно, кто сколько сделал и сколько начислить по расценкам.</p>
        <ul class="shopadm-off__list">
          <li>работает по Wi-Fi и через интернет; при обрыве связи отметки копятся на планшете и уходят сами, без двойных отметок;</li>
          <li>каждый входит под собой: PIN на планшете участка или логин и пароль на любом устройстве;</li>
          <li>спокойные цвета, крупные кнопки, светлая и тёмная тема, любые планшеты 7–13″.</li>
        </ul>
        <div class="btn-row">
          <button v-if="d.module.can_toggle" class="btn" :disabled="busy" @click="toggle(true)">Включить модуль</button>
          <span v-else-if="d.module.locked" class="pill pill--amber">Модули этой программы подключает поставщик — обратитесь к нему</span>
          <span v-else class="pill pill--gray">Включает администратор</span>
        </div>
      </section>

      <template v-else>
        <div class="shopadm-bar">
          <nav class="tabs tabs--big">
            <button v-for="t in tabs" :key="t.k" type="button" :class="{ 'is-active': tab === t.k }" @click="tab = t.k">{{ t.t }}<b v-if="t.n" class="shopadm-n">{{ t.n }}</b></button>
          </nav>
          <a class="btn btn--sm" href="/shop" target="_blank" rel="noopener">Открыть цех ↗</a>
        </div>

        <!-- Сейчас в цеху -->
        <section v-if="tab === 'live'" class="card">
          <div class="card__head">
            <h3 class="card__title">Сейчас в цеху <small class="muted">· {{ clock }}</small></h3>
            <button class="btn btn--ghost btn--xs" @click="load">Обновить</button>
          </div>
          <p v-if="!d.live.length" class="muted empty">Сегодня на планшетах ещё никто не работал.</p>
          <div v-else class="shopadm-live">
            <div v-for="x in liveSorted" :key="x.user_id" class="shopadm-live__row" :class="'is-' + x.state">
              <span class="shopadm-live__dot"></span>
              <b>{{ x.name }}</b>
              <span class="muted">{{ stationName(x.station) }}</span>
              <router-link v-if="x.job_id" :to="'/jobs/' + x.job_id">задание {{ x.number || x.job_id }}</router-link>
              <span class="shopadm-live__st">
                <template v-if="x.state === 'work'">работает {{ since(x.since_ms) }}</template>
                <template v-else-if="x.state === 'pause'">пауза{{ x.reason ? ': ' + x.reason : '' }} · {{ since(x.since_ms) }}</template>
                <template v-else>закончил в {{ String(x.since).slice(11, 16) }}</template>
              </span>
            </div>
          </div>
        </section>

        <!-- Выработка за месяц -->
        <section v-if="tab === 'report'" class="card shopadm-report">
          <div class="card__head no-print">
            <div class="toolbar">
              <label class="hr-month">Месяц <input type="month" v-model="month" @change="loadReport"></label>
              <button v-if="person" class="btn btn--ghost btn--sm" @click="person = null">← Все сотрудники</button>
            </div>
            <div class="btn-row">
              <a class="btn btn--ghost btn--sm" :href="csvUrl">Скачать CSV (Excel)</a>
              <button class="btn btn--ghost btn--sm" @click="print">Печать</button>
            </div>
          </div>
          <template v-if="!person">
            <h3 class="card__title">Выработка за {{ monthLabel }}</h3>
            <div v-if="rep" class="kpis">
              <div class="kpi"><span>Изделий отмечено</span><b>{{ num(rep.total.count) }}</b></div>
              <div class="kpi"><span>Часов работы</span><b>{{ num(rep.total.hours, 1) }}</b></div>
              <div class="kpi kpi--blue"><span>Начислено по расценкам</span><b>{{ money(rep.total.amount) }}</b></div>
            </div>
            <p v-if="rep && !rep.rows.length" class="muted empty">За этот месяц отметок нет.</p>
            <div v-else-if="rep" class="table-wrap">
              <table class="table table--hover">
                <thead><tr><th>Сотрудник</th><th>По участкам</th><th class="r">Изделий</th><th class="r">Часов</th><th class="r">Дней</th><th class="r">Начислено</th></tr></thead>
                <tbody>
                  <tr v-for="x in rep.rows" :key="x.user_id" @click="openPerson(x)">
                    <td><b>{{ x.name }}</b></td>
                    <td><span v-for="s in x.stations" :key="s.code" class="shopadm-st">{{ s.name }} <b>{{ s.count }}</b><small v-if="s.amount"> · {{ money(s.amount) }}</small></span>
                      <span v-if="!x.stations.length" class="muted">только время</span></td>
                    <td class="r">{{ x.count }}</td><td class="r">{{ num(x.hours, 1) }}</td><td class="r">{{ x.days }}</td><td class="r"><b>{{ money(x.amount) }}</b></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="muted small">Изделие засчитывается тому, кто отметил его на своём участке; расценка — на момент отметки (смена расценки старые отметки не пересчитывает).
              Часы — время между «Начать» и паузой / «Закончить», не больше 12 часов подряд. Щёлкните сотрудника — все его отметки и работа по дням.</p>
          </template>
          <template v-else-if="pd">
            <h3 class="card__title">{{ pd.user.name }} · {{ monthLabel }}</h3>
            <div class="kpis">
              <div class="kpi"><span>Изделий</span><b>{{ pd.total.count }}</b></div>
              <div class="kpi"><span>Часов</span><b>{{ num(pd.total.hours, 1) }}</b></div>
              <div class="kpi kpi--blue"><span>Начислено</span><b>{{ money(pd.total.amount) }}</b></div>
            </div>
            <div class="grid-2 grid-2--wide-left">
              <div>
                <h4>Отметки</h4>
                <p v-if="!pd.marks.length" class="muted">Нет отметок.</p>
                <table v-else class="table table--dense">
                  <thead><tr><th>Когда</th><th>Задание</th><th>Изделие</th><th>Участок</th><th class="r">Ед.</th><th class="r">Сумма</th></tr></thead>
                  <tbody><tr v-for="(m, i) in pd.marks" :key="i">
                    <td>{{ dt(m.at) }}</td><td><router-link :to="'/jobs/' + m.job_id">{{ m.number || m.job_id }}</router-link></td><td>{{ m.mark }}</td>
                    <td>{{ m.station }}</td><td class="r">{{ num(m.basis, 2) }}</td><td class="r">{{ money(m.amount) }}</td>
                  </tr></tbody>
                </table>
              </div>
              <div>
                <h4>Работа по времени</h4>
                <p v-if="!pd.sessions.length" class="muted">Нет.</p>
                <table v-else class="table table--dense">
                  <thead><tr><th>Начал</th><th>До</th><th>Задание, участок</th><th class="r">Ч</th></tr></thead>
                  <tbody><tr v-for="(s, i) in pd.sessions" :key="i">
                    <td>{{ dt(s.start) }}</td><td>{{ s.end ? String(s.end).slice(11, 16) : '…' }}<small v-if="s.reason" class="muted"> {{ s.reason }}</small></td>
                    <td>{{ s.number || '—' }} · {{ s.station }}</td><td class="r">{{ num(s.hours, 2) }}</td>
                  </tr></tbody>
                </table>
              </div>
            </div>
          </template>
        </section>

        <!-- Участки и расценки -->
        <section v-if="tab === 'stations'" class="card">
          <h3 class="card__title">Участки цеха и сдельные расценки</h3>
          <p class="muted small">«Что видит» — какой экран у участка на планшете (карты раскроя, листы стекла, створки и фурнитура…).
            «Этап на доске» — какая галочка встаёт на доске задания, когда сотрудник отмечает изделие (пусто — только выработка).
            Расценка — сколько начислять за единицу: изделие, створку, стекло или м² изделия. Пустая расценка — считаются только штуки и часы.</p>
          <editable-table v-if="manage" table="shop_stations" :cols="stationCols" :defaults="{ view: 'general', rate_per: 'item', rate: 0, sort: 100, icon: '•' }" @changed="load"/>
          <p v-else class="muted">Менять участки может тот, у кого есть право «цех на планшетах».</p>
        </section>

        <!-- Сотрудники -->
        <section v-if="tab === 'workers'" class="card">
          <h3 class="card__title">Сотрудники цеха</h3>
          <p class="muted small">Здесь — исполнители цеха (Отдел кадров → участок «Цех») и пользователи с правом отмечать выполнение.
            Участки: на каких участках сотрудник может работать (ничего не выбрано — на любых). PIN сотрудник задаёт сам при первом входе;
            забыл — сбросьте, при следующем входе по паролю он задаст новый.</p>
          <p v-if="!d.workers.length" class="muted empty">Нет сотрудников цеха. Добавьте исполнителя (роль «Сборщик / монтажник», участок «Цех») в «Пользователи и права».</p>
          <div v-else class="shopadm-workers">
            <div v-for="w in d.workers" :key="w.id" class="shopadm-worker">
              <div class="shopadm-worker__who">
                <b>{{ w.name }}</b>
                <small class="muted">{{ w.login }} · {{ w.role }}<template v-if="w.last_done_at"> · последняя отметка {{ dt(w.last_done_at) }}</template></small>
              </div>
              <span class="pill" :class="w.pin ? 'pill--green' : 'pill--gray'">{{ w.pin ? 'PIN задан' : 'без PIN' }}</span>
              <div class="chips">
                <button v-for="s in d.stations" :key="s.code" type="button" class="chip chip--sm" :class="{ 'is-active': w.stations.includes(s.code) }"
                        :disabled="!manage" @click="toggleStation(w, s.code)">{{ s.icon }} {{ s.name }}</button>
              </div>
              <button v-if="manage && w.pin" class="btn btn--ghost btn--xs" @click="resetPin(w)">Сбросить PIN</button>
            </div>
          </div>
        </section>

        <!-- Планшеты -->
        <section v-if="tab === 'terminals'" class="card">
          <h3 class="card__title">Планшеты участков</h3>
          <p class="muted small">Вход по PIN работает только на подключённом планшете — посторонний телефон не увидит список сотрудников.
            Чтобы подключить планшет, откройте эту страницу <b>на самом планшете</b> (войдите под своим логином), впишите название и нажмите «Подключить это устройство».
            Или на планшете: адрес <b>{{ origin }}/shop</b> → вход по логину и паролю руководителя → «Моя работа» → «Подключить планшет».</p>
          <div v-if="local" class="alert alert--ok">Это устройство подключено как планшет «{{ local.name }}».
            <a href="/shop" class="link-btn">Открыть цех</a> · <button class="link-btn" @click="forgetLocal">Отключить это устройство</button></div>
          <table v-if="d.terminals.length" class="table table--dense">
            <thead><tr><th>Название</th><th>Участок по умолчанию</th><th>Подключён</th><th>Последняя связь</th><th></th></tr></thead>
            <tbody><tr v-for="t in d.terminals" :key="t.id">
              <td><input v-if="manage" :value="t.name" @change="saveTerminal(t, { name: $event.target.value })"><template v-else>{{ t.name }}</template>
                <span v-if="local && local.id === t.id" class="pill pill--teal">это устройство</span></td>
              <td><select :value="t.station || ''" :disabled="!manage" @change="saveTerminal(t, { station: $event.target.value })">
                <option value="">— сотрудник выбирает —</option>
                <option v-for="s in d.stations" :key="s.code" :value="s.code">{{ s.name }}</option></select></td>
              <td>{{ dt(t.created_at) }}</td><td>{{ t.last_seen_at ? dt(t.last_seen_at) : '—' }}</td>
              <td><button v-if="manage" class="btn btn--ghost btn--xs" @click="dropTerminal(t)">Отключить</button></td>
            </tr></tbody>
          </table>
          <p v-else class="muted">Планшетов пока нет.</p>
          <form v-if="manage && !local" class="shopadm-addterm" @submit.prevent="connectHere">
            <label class="field"><span>Название планшета</span><input v-model.trim="term.name" placeholder="например, Планшет у пилы" required maxlength="80"></label>
            <label class="field"><span>Участок по умолчанию</span><select v-model="term.station">
              <option value="">— сотрудник выбирает —</option>
              <option v-for="s in d.stations" :key="s.code" :value="s.code">{{ s.name }}</option></select></label>
            <button class="btn" :disabled="busy">Подключить это устройство</button>
          </form>
        </section>

        <!-- Настройки -->
        <section v-if="tab === 'settings'" class="card">
          <h3 class="card__title">Настройки планшетов</h3>
          <settings-form grp="shop"/>
          <div class="shopadm-module">
            <span>Модуль «Цех на планшетах» <span class="pill pill--green">включён</span></span>
            <button v-if="d.module.can_toggle" class="btn btn--ghost btn--xs" :disabled="busy" @click="toggle(false)">Выключить модуль</button>
            <small class="muted">Выключение прячет цех на планшетах; отметки, выработка и участки сохраняются.</small>
          </div>
        </section>
      </template>
    </div>
  `,
  data: () => ({ d: null, error: '', busy: false, tab: 'live', month: thisMonth(), rep: null, person: null, pd: null, term: { name: '', station: '' },
    local: myTerminal(), origin: location.origin, offset: 0, tick: Date.now(), loadedAt: 0, timer: null }),
  computed: {
    manage() { return !!this.d?.manage; },
    tabs() {
      const d = this.d;
      return [
        { k: 'live', t: 'Сейчас в цеху', n: d.live.filter((x) => x.state === 'work').length },
        { k: 'report', t: 'Выработка' },
        { k: 'stations', t: 'Участки и расценки' },
        { k: 'workers', t: 'Сотрудники', n: d.workers.length },
        { k: 'terminals', t: 'Планшеты', n: d.terminals.length },
        ...(can('shop', 'system') ? [{ k: 'settings', t: 'Настройки' }] : []),
      ];
    },
    liveSorted() {
      const o = { work: 0, pause: 1, done: 2 };
      return [...this.d.live].sort((a, b) => o[a.state] - o[b.state] || a.name.localeCompare(b.name));
    },
    clock() { const t = new Date(this.tick + this.offset); return `${pad(t.getHours())}:${pad(t.getMinutes())}`; },
    monthLabel() {
      const [y, m] = this.month.split('-').map(Number);
      return `${['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'][m - 1]} ${y}`;
    },
    csvUrl() { return `/api/shop/report?month=${this.month}${this.person ? '&user=' + this.person.user_id : ''}&format=csv`; },
    stationCols() {
      const views = Object.entries(this.d.views).map(([v, t]) => ({ v, t }));
      const per = Object.entries(this.d.rate_per).map(([v, t]) => ({ v, t }));
      const stages = this.d.stages.map((s) => ({ v: s.code, t: s.name }));
      return [
        { f: 'icon', label: 'Знак', type: 'text', w: 4 },
        { f: 'name', label: 'Участок', type: 'text', w: 18 },
        { f: 'code', label: 'Код', type: 'text', w: 8, hint: 'латиницей, без пробелов: profile, glass…' },
        { f: 'view', label: 'Что видит', type: 'select', options: views, w: 20 },
        { f: 'stage', label: 'Этап на доске', type: 'select', options: stages, empty: '— только выработка —', w: 17 },
        { f: 'rate', label: 'Расценка, ₸', type: 'num', w: 8 },
        { f: 'rate_per', label: 'За что', type: 'select', options: per, w: 13 },
        { f: 'sort', label: 'Порядок', type: 'int', w: 6 },
        { f: 'active', label: 'Вкл.', type: 'bool', w: 5 },
      ];
    },
  },
  watch: {
    tab(t) { if (t === 'report' && !this.rep) this.loadReport(); if (t === 'live') this.load(); },
  },
  async mounted() {
    await this.load();
    this.timer = setInterval(() => {
      this.tick = Date.now();
      if (this.tab === 'live' && document.visibilityState === 'visible' && this.tick - this.loadedAt > 30000) this.load();
    }, 1000);
  },
  unmounted() { clearInterval(this.timer); },
  methods: {
    money, num,
    async load() {
      try {
        const t0 = Date.now();
        this.loadedAt = t0;
        this.d = await api.shopAdmin();
        this.offset = this.d.now ? this.d.now - Math.round((t0 + Date.now()) / 2) : 0;
        this.error = '';
      } catch (e) { this.error = e.message; }
    },
    async toggle(on) {
      if (!on && !confirm('Выключить цех на планшетах? Сотрудники не смогут войти на планшетах. Отметки и выработка сохранятся.')) return;
      this.busy = true;
      try {
        this.d = await api.shopModule(on);
        await loadMe().catch(() => {});
      } catch (e) { this.error = e.message; }
      this.busy = false;
    },
    stationName(code) { return this.d.stations.find((s) => s.code === code)?.name || code || ''; },
    since(ms) {
      if (!ms) return '';
      const m = Math.max(0, Math.floor((this.tick + this.offset - ms) / 60000));
      return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч ${m % 60} мин`;
    },
    dt(s) { if (!s) return ''; const [d, t] = String(s).split(' '); const [, m, dd] = d.split('-'); return `${dd}.${m} ${t ? t.slice(0, 5) : ''}`; },
    async loadReport() {
      try {
        this.rep = await api.shopReport({ month: this.month });
        if (this.person) this.pd = await api.shopReport({ month: this.month, user: this.person.user_id });
        this.error = '';
      } catch (e) { this.error = e.message; }
    },
    async openPerson(x) {
      this.person = x; this.pd = null;
      try { this.pd = await api.shopReport({ month: this.month, user: x.user_id }); } catch (e) { this.error = e.message; }
    },
    print() { window.print(); },
    async toggleStation(w, code) {
      const list = w.stations.includes(code) ? w.stations.filter((c) => c !== code) : [...w.stations, code];
      try { this.d = await api.shopWorker(w.id, { stations: list }); } catch (e) { this.error = e.message; }
    },
    async resetPin(w) {
      if (!confirm(`Сбросить PIN сотрудника ${w.name}? Он задаст новый при следующем входе по логину и паролю.`)) return;
      try { this.d = await api.shopWorker(w.id, { reset_pin: true }); } catch (e) { this.error = e.message; }
    },
    async saveTerminal(t, data) {
      try { this.d = await api.shopUpdateTerminal(t.id, data); } catch (e) { this.error = e.message; await this.load(); }
    },
    async dropTerminal(t) {
      if (!confirm(`Отключить планшет «${t.name}»? Вход по PIN на нём перестанет работать (подключить можно заново).`)) return;
      try {
        this.d = await api.shopDropTerminal(t.id);
        if (this.local && this.local.id === t.id) this.forgetLocal(true);
      } catch (e) { this.error = e.message; }
    },
    async connectHere() {
      this.busy = true;
      try {
        const r = await api.shopAddTerminal({ name: this.term.name, station: this.term.station || null });
        localStorage.setItem(TERM_KEY, JSON.stringify({ id: r.id, name: r.name, station: r.station, token: r.token }));
        this.local = myTerminal();
        this.term = { name: '', station: '' };
        await this.load();
      } catch (e) { this.error = e.message; }
      this.busy = false;
    },
    forgetLocal(silent) {
      if (silent !== true && !confirm('Забыть ключ планшета на этом устройстве? Сам планшет в списке останется — отключите его кнопкой «Отключить», если он больше не нужен.')) return;
      try { localStorage.removeItem(TERM_KEY); } catch (e) { /* хранилище закрыто */ }
      this.local = null;
    },
  },
};
