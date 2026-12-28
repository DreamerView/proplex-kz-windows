import { api } from '../api.js';
import { can, loadMe } from '../auth.js';
import { money, num } from '../format.js';
import EditableTable from '../components/EditableTable.js';
import SettingsForm from '../components/SettingsForm.js';
import { SHOP_STATE, hhmmMs, plural } from '../components/ShopNow.js';

const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const pad = (n) => String(n).padStart(2, '0');
const TABS = ['live', 'report', 'stations', 'workers', 'terminals', 'settings'];
const LIVE_ORDER = { work: 0, pause: 1, here: 2, left: 3 };
const TERM_KEY = 'shop.terminal';
function myTerminal() {
  try { const t = JSON.parse(localStorage.getItem(TERM_KEY) || 'null'); return t && t.token ? t : null; } catch (e) { return null; }
}

/**
 * Производство → Цех на планшетах: включение модуля, кто сейчас в цеху, выработка за месяц (к расчёту зарплаты),
 * участки и сдельные расценки, сотрудники (участки, сброс PIN), планшеты участков, настройки.
 * Вкладку можно открыть ссылкой: ?tab=report (&month=ГГГГ-ММ&user=ID — выработка сотрудника за месяц).
 * «Сейчас в цеху» — GET /shop/now раз в 30 секунд, пока вкладка открыта и страница на экране.
 */
export default {
  name: 'ShopAdminView',
  components: { EditableTable, SettingsForm },
  template: `
    <div class="shopadm prod-shop">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <template v-if="!d"><div v-if="!error" class="muted">Загрузка…</div></template>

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
          <nav class="tabs" aria-label="Управление цехом">
            <button v-for="t in tabs" :key="t.k" type="button" :class="{ 'is-active': tab === t.k }" :aria-pressed="tab === t.k" @click="tab = t.k">{{ t.t }}<b v-if="t.n" class="shopadm-n">{{ t.n }}</b></button>
          </nav>
          <a class="btn btn--sm" href="/shop" target="_blank" rel="noopener">Открыть цех ↗</a>
        </div>

        <!-- Сейчас в цеху: работают, на паузе, на смене, ушли; приход и уход, сделано за сегодня -->
        <section v-if="tab === 'live'" class="card">
          <div class="card__head">
            <h3 class="card__title">Сейчас в цеху <small class="muted">· {{ clock }}</small></h3>
            <button class="btn btn--ghost btn--xs" :disabled="nowBusy" @click="loadNow">{{nowBusy ? 'Обновляем…' : 'Обновить'}}</button>
          </div>
          <div v-if="totals" class="shopadm-tot">
            <span class="is-work"><b>{{ totals.work }}</b> {{ plural(totals.work, 'работает', 'работают', 'работают') }}</span>
            <span class="is-pause"><b>{{ totals.pause }}</b> на паузе</span>
            <span><b>{{ totals.here }}</b> на смене</span>
            <span><b>{{ num(totals.count) }}</b> изд. за сегодня</span>
            <span><b>{{ num(totals.hours, 1) }}</b> ч работы</span>
            <span v-if="totals.amount != null"><b>{{ money(totals.amount) }}</b> по расценкам</span>
          </div>
          <p v-if="!people.length" class="muted empty" role="status">{{nowBusy && !now ? 'Загрузка текущей смены…' : 'Сегодня в цеху ещё никого не было.'}}</p>
          <div v-else class="shopadm-live">
            <div v-for="x in people" :key="x.id" class="shopadm-live__row" :class="'is-' + x.state">
              <span class="shopadm-live__dot"></span>
              <b class="shopadm-live__name">{{ x.name }}</b>
              <span v-if="x.station_name" class="muted">{{ x.station_name }}</span>
              <router-link v-if="x.job_id && x.state !== 'left'" :to="'/jobs/' + x.job_id">задание {{ x.number || x.job_id }}</router-link>
              <span class="shopadm-live__meta">
                <span v-if="x.att_in">пришёл {{ x.att_in }}</span><span v-if="x.att_out">ушёл {{ x.att_out }}</span>
                <span v-if="x.today">сегодня {{ x.today.count }} изд. · {{ num(x.today.hours, 1) }} ч</span>
              </span>
              <span class="shopadm-live__st">{{ liveState(x) }}</span>
            </div>
          </div>
          <details v-if="now" class="prod-help no-print"><summary>Как учитывается время</summary><p>«На смене» — отметил приход, но сейчас без задания; «ушёл» — отметил уход или закрыл смену на планшете.
            Время работы — между «Начать» и паузой; забытая работа сама закрывается через 12 часов.</p></details>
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
              <button class="btn btn--ghost btn--sm" :disabled="reportBusy || (!rep && !pd)" @click="print">Печать</button>
            </div>
          </div>
          <p v-if="reportBusy" class="prod-reportbusy" role="status">Загрузка выработки…</p>
          <template v-if="!person">
            <div class="shopadm-report__head">
              <h3 class="card__title">Выработка за {{ monthLabel }}</h3>
              <p v-if="rep" class="statline statline--print">
                <span>изделий отмечено <b>{{ num(rep.total.count) }}</b></span>
                <span>часов работы <b>{{ num(rep.total.hours, 1) }}</b></span>
                <span title="начислено по расценкам участков">начислено <b class="is-accent">{{ money(rep.total.amount) }}</b></span>
              </p>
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
            <details class="prod-help no-print"><summary>Как начисляется выработка</summary><p>Изделие засчитывается тому, кто отметил его на своём участке; расценка — на момент отметки (смена расценки старые отметки не пересчитывает).
              Часы — время между «Начать» и паузой / «Закончить», не больше 12 часов подряд. Щёлкните сотрудника — все его отметки и работа по дням.</p></details>
          </template>
          <template v-else-if="pd">
            <div class="shopadm-report__head">
              <h3 class="card__title">{{ pd.user.name }} · {{ monthLabel }}</h3>
              <p class="statline statline--print">
                <span>изделий <b>{{ pd.total.count }}</b></span>
                <span>часов <b>{{ num(pd.total.hours, 1) }}</b></span>
                <span title="начислено по расценкам участков">начислено <b class="is-accent">{{ money(pd.total.amount) }}</b></span>
              </p>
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
          <div v-if="d.settings" class="shopadm-auto">
            <label class="sw"><input type="checkbox" :checked="!!d.settings.auto_in" :disabled="!can('shop') || autoBusy" @change="saveAutoIn($event)"><span class="sw__track"></span>
              <span class="sw__t">Отмечать приход при первом входе по PIN за день
                <small>Сборщик нажимает на себя на планшете, вводит PIN — приход ставится сам и сразу виден в его кабинете и в отделе кадров. Уход — кнопкой «Конец смены».</small></span></label>
            <small v-if="!can('shop')" class="muted">Менять может тот, у кого есть право «цех на планшетах».</small>
          </div>
          <settings-form grp="shop" :skip="d.settings ? ['shop_auto_in'] : []" :key="setKey"/>
          <div class="shopadm-module">
            <span>Модуль «Цех на планшетах» <span class="pill pill--green">включён</span></span>
            <button v-if="d.module.can_toggle" class="btn btn--ghost btn--xs" :disabled="busy" @click="toggle(false)">Выключить модуль</button>
            <small class="muted">Выключение прячет цех на планшетах; отметки, выработка и участки сохраняются.</small>
          </div>
        </section>
      </template>
      <p v-if="saved" class="toast" role="status">Сохранено</p>
    </div>
  `,
  data() {
    const q = this.$route.query;
    return { d: null, error: '', busy: false, tab: TABS.includes(q.tab) ? q.tab : 'live', month: /^\d{4}-\d{2}$/.test(q.month || '') ? q.month : thisMonth(),
      rep: null, person: null, pd: null, term: { name: '', station: '' }, local: myTerminal(), origin: location.origin, offset: 0, tick: Date.now(), loadedAt: 0, timer: null,
      now: null, nowAt: 0, nowOff: false, nowBusy: false, reportBusy: false, reportSeq: 0, autoBusy: false, saved: false, setKey: 0 };
  },
  computed: {
    manage() { return !!this.d?.manage; },
    tabs() {
      const d = this.d;
      return [
        { k: 'live', t: 'Сейчас в цеху', n: this.now?.totals ? this.now.totals.work : d.live.filter((x) => x.state === 'work').length },
        { k: 'report', t: 'Выработка' },
        { k: 'stations', t: 'Участки и расценки' },
        { k: 'workers', t: 'Сотрудники', n: d.workers.length },
        { k: 'terminals', t: 'Планшеты', n: d.terminals.length },
        ...(can('shop', 'system') ? [{ k: 'settings', t: 'Настройки' }] : []),
      ];
    },
    totals() { return this.now?.totals || null; },
    /** Люди: из /shop/now (с приходом, уходом и сделанным за сегодня), а на старом сервере — из общего обзора. */
    people() {
      if (this.now) return this.now.people || [];
      return (this.d.live || []).map((x) => ({ id: x.user_id, name: x.name, state: x.state === 'done' ? 'left' : x.state, station: x.station, station_name: this.stationName(x.station),
        job_id: x.job_id || null, number: x.number, since_ms: x.since_ms, reason: x.reason, today: null, att_in: null, att_out: null }))
        .sort((a, b) => LIVE_ORDER[a.state] - LIVE_ORDER[b.state] || a.name.localeCompare(b.name));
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
    tab(t) {
      if (t === 'report' && !this.rep) this.loadReport();
      if (t === 'live') { this.tick = Date.now(); this.loadNow(); }
      // Вкладка — в адресе: ссылкой можно открыть сразу нужную, «назад» не листает вкладки
      if ((this.$route.query.tab || 'live') !== t) this.$router.replace({ query: t === 'live' ? {} : { tab: t } });
    },
  },
  async mounted() {
    await this.load();
    if (this.gone) return; // ушли со страницы, пока грузилось, — опрос не запускать
    if (this.d?.module.on) {
      if (!this.tabs.some((x) => x.k === this.tab)) this.tab = 'live'; // вкладки нет (нет права) — «Сейчас в цеху», загрузит наблюдатель
      else if (this.tab === 'live') this.loadNow();
      else if (this.tab === 'report') {
        // Ссылка из отдела кадров: выработка одного сотрудника за месяц
        const user = Number(this.$route.query.user) || 0;
        if (user) this.person = { user_id: user };
        this.loadReport();
      }
    }
    // Часы и «работает N мин» — раз в 15 секунд и только пока открыта «Сейчас в цеху» и страница на экране:
    // каждое обновление tick перерисовывает весь экран, раньше это было каждую секунду
    const live = () => this.tab === 'live' && !!this.d?.module.on && document.visibilityState === 'visible';
    this.timer = setInterval(() => {
      if (!live()) return;
      this.tick = Date.now();
      if (this.tick - this.nowAt > 25000) this.loadNow();
    }, 15000);
    this.onVis = () => {
      if (!live()) return;
      this.tick = Date.now();
      if (Date.now() - this.nowAt > 5000) this.loadNow();
    };
    document.addEventListener('visibilitychange', this.onVis);
  },
  unmounted() {
    this.gone = true;
    clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVis);
    clearTimeout(this.savedTimer);
  },
  methods: {
    money, num, can, plural,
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
        if (on) this.loadNow();
      } catch (e) { this.error = e.message; }
      this.busy = false;
    },
    /** Кто сейчас в цеху — лёгкий запрос; сервер без /shop/now (или без права) — общий обзор, как раньше. */
    async loadNow() {
      if (this.nowBusy) return;
      this.nowBusy = true; this.nowAt = Date.now();
      try {
        if (this.nowOff || typeof api.shopNow !== 'function') { this.nowOff = true; return await this.load(); }
        const t0 = Date.now();
        const r = await api.shopNow();
        if (r.on === false) { this.now = null; return await this.load(); }
        this.now = r;
        this.tick = Date.now(); // свежие данные — со свежим временем
        if (r.now) this.offset = r.now - Math.round((t0 + Date.now()) / 2);
        this.error = '';
      } catch (e) {
        if ([403, 404].includes(e.status)) { this.nowOff = true; this.now = null; return await this.load(); }
        this.error = e.message;
      } finally { this.nowBusy = false; }
    },
    liveState(x) {
      if (x.state === 'work') return 'работает ' + this.since(x.since_ms);
      if (x.state === 'pause') return 'пауза' + (x.reason ? ': ' + x.reason : '') + (x.since_ms ? ' · ' + this.since(x.since_ms) : '');
      if (x.state === 'here') return 'на смене, без задания';
      const at = x.att_out || hhmmMs(x.since_ms);
      return SHOP_STATE.left + (at ? ' в ' + at : '');
    },
    /** Приход при первом входе по PIN: 1 — отмечать, 0 — нет. */
    async saveAutoIn(ev) {
      const on = ev.target.checked;
      this.autoBusy = true;
      try {
        const r = await api.shopSettings({ auto_in: on ? 1 : 0 });
        this.d.settings = r.settings || { ...this.d.settings, auto_in: on };
        this.setKey++; // та же настройка есть в общем списке ниже — перечитать его
        this.saved = true;
        clearTimeout(this.savedTimer);
        this.savedTimer = setTimeout(() => { this.saved = false; }, 1600);
        this.error = '';
      } catch (e) {
        ev.target.checked = !on;
        this.error = e.message;
      } finally { this.autoBusy = false; }
    },
    stationName(code) { return this.d.stations.find((s) => s.code === code)?.name || code || ''; },
    since(ms) {
      if (!ms) return '';
      const m = Math.max(0, Math.floor((this.tick + this.offset - ms) / 60000));
      return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч ${m % 60} мин`;
    },
    dt(s) { if (!s) return ''; const [d, t] = String(s).split(' '); const [, m, dd] = d.split('-'); return `${dd}.${m} ${t ? t.slice(0, 5) : ''}`; },
    async loadReport() {
      const seq = ++this.reportSeq, month = this.month, user = this.person?.user_id;
      this.reportBusy = true; this.rep = null; this.pd = null;
      try {
        const rep = await api.shopReport({ month });
        if (seq !== this.reportSeq) return;
        this.rep = rep;
        if (user) {
          const pd = await api.shopReport({ month, user });
          if (seq === this.reportSeq && this.person?.user_id === user) this.pd = pd;
        }
        if (seq === this.reportSeq) this.error = '';
      } catch (e) { if (seq === this.reportSeq) this.error = e.message; }
      finally { if (seq === this.reportSeq) this.reportBusy = false; }
    },
    async openPerson(x) {
      const seq = ++this.reportSeq;
      this.person = x; this.pd = null; this.reportBusy = true;
      try { const pd = await api.shopReport({ month: this.month, user: x.user_id }); if (seq === this.reportSeq) this.pd = pd; }
      catch (e) { if (seq === this.reportSeq) this.error = e.message; }
      finally { if (seq === this.reportSeq) this.reportBusy = false; }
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
      try { this.d = await api.shopUpdateTerminal(t.id, data); } catch (e) { await this.load(); this.error = e.message; }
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

