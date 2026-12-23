// «Моя работа»: сегодня и за месяц (изделия, часы, начислено), по участкам, последние отметки с отменой, приход и уход,
// PIN, светлый или тёмный экран, подключение планшета к участку (для мастера). Всё на одном экране: итоги — плашками в шапке,
// ниже две колонки — работа (листается внутри) и смена с настройками.
import { ref, computed, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { S, once, toast, boot, money, hours, plural, hm, dateShort, stationOf, serverNow, clock, arrive, endShift } from './store.js';
import { get, post, act, setTerminal } from './net.js';
import { PinSetup } from './LoginScreen.js';
import { Icon, StationIcon, Sheet, Avatar, themeColor } from './ui.js';
import { i18n, LANGS, setLang } from '../i18n.js';

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export default {
  name: 'MeView',
  components: { PinSetup, SxIcon: Icon, StationIcon, SxSheet: Sheet, Avatar },
  template: `
    <div class="sx-me">
      <header class="sx-mehead">
        <button type="button" class="sx-iconbtn sx-iconbtn--soft" @click="back" aria-label="К заданиям" title="К заданиям"><sx-icon name="arrow-l"/></button>
        <div class="sx-mehead__who">
          <avatar :id="S.user.id" :name="S.user.name" :photo="S.user.photo"/>
          <div><h1>{{ S.user.name }}</h1><p class="sx-muted">{{ S.user.role_label || 'Моя работа' }}</p></div>
        </div>
        <!-- Итоги — плашки в шапке, как на главном экране; пока грузится — заглушки того же размера -->
        <div class="sx-stats sx-mehead__stats">
          <template v-if="m">
            <span v-if="isNow" class="sx-stat" :title="'Сегодня: ' + m.today.count + ' ' + word(m.today.count) + ' · ' + hours(m.today.hours)"><sx-icon name="checks"/><b>{{ m.today.count }}</b><small>сегодня · {{ hours(m.today.hours) }}</small></span>
            <span class="sx-stat" :title="'За ' + monthLabel.toLowerCase() + ': ' + m.total.count + ' ' + word(m.total.count) + ' · ' + hours(m.total.hours)"><sx-icon name="calendar"/><b>{{ m.total.count }}</b><small>{{ word(m.total.count) }} · {{ hours(m.total.hours) }}</small></span>
            <span v-if="m.pay" class="sx-stat sx-stat--money" title="Начислено за месяц по расценкам участков"><sx-icon name="wallet"/><b>{{ money(m.total.amount) }}</b></span>
          </template>
          <template v-else><i v-for="n in (isNow ? 3 : 2)" :key="n" class="sx-stat sx-stat--skel" aria-hidden="true"></i></template>
        </div>
        <div class="sx-month">
          <button type="button" class="sx-iconbtn" @click="shift(-1)" aria-label="Предыдущий месяц"><sx-icon name="chev-l"/></button>
          <b>{{ monthLabel }}</b>
          <button type="button" class="sx-iconbtn" :disabled="isNow" @click="shift(1)" aria-label="Следующий месяц"><sx-icon name="chev-r"/></button>
        </div>
      </header>

      <div class="sx-me__body">
        <!-- Работа за месяц — листается внутри колонки -->
        <div class="sx-me__col">
          <p v-if="error" class="sx-alert sx-alert--bad"><sx-icon name="wifi-off"/>{{ error }}</p>
          <section v-if="m && m.total.stations.length" class="sx-card">
            <h3><sx-icon name="layers"/>По участкам</h3>
            <ul class="sx-bars" :key="month">
              <li v-for="s in m.total.stations" :key="s.code">
                <station-icon :st="stationOf(s.code) || { view: '', icon: '' }" size="sm"/>
                <span class="sx-bars__name">{{ s.name }}</span>
                <span class="sx-bars__val"><b>{{ s.count }}</b> шт<small v-if="m.pay">{{ money(s.amount) }}</small></span>
                <span class="sx-bars__track"><i :style="{ width: (s.count / maxCount * 100) + '%' }"></i></span>
              </li>
            </ul>
          </section>

          <section class="sx-card">
            <h3><sx-icon name="list"/>Последние отметки</h3>
            <div v-if="!m && !error" class="sx-skel sx-skel--rows" aria-hidden="true"><i></i><i></i><i></i></div>
            <p v-else-if="m && !m.recent.length" class="sx-muted" style="margin: 12px 0 0">За этот месяц отметок нет.</p>
            <ul v-else-if="m" class="sx-recent">
              <li v-for="(x, i) in m.recent" :key="i">
                <station-icon :st="stationOf(x.station) || { view: '', icon: '' }" size="sm"/>
                <span class="sx-recent__main"><b>{{ x.mark }}</b><small>{{ x.station_name }} · задание {{ x.number }}</small></span>
                <span class="sx-recent__side"><span v-if="x.amount != null && m.pay" class="sx-recent__sum">{{ money(x.amount) }}</span><span class="sx-recent__when">{{ dateShort(x.at) }}, {{ hm(x.at) }}</span></span>
                <button v-if="x.undo" type="button" class="sx-btn sx-btn--soft sx-btn--sm" :aria-label="'Отменить отметку ' + x.mark" @click="undo(x)">Отменить</button>
              </li>
            </ul>
          </section>
        </div>

        <!-- Смена и настройки -->
        <div class="sx-me__col sx-me__side">
          <section v-if="att" class="sx-card">
            <h3><sx-icon name="clock"/>Смена</h3>
            <p class="sx-status" :class="{ 'sx-status--off': !att.open }"><i v-if="att.open" class="sx-live"></i>{{ attText }}</p>
            <button v-if="att.open" type="button" class="sx-btn sx-btn--warm" :disabled="busy" @click="askOut"><sx-icon name="logout"/>Закончить смену</button>
            <button v-else type="button" class="sx-btn sx-btn--go" :disabled="busy" @click="arriveIn"><sx-icon name="login"/>Отметить приход</button>
          </section>

          <section class="sx-card">
            <h3><sx-icon name="key"/>Вход на планшете</h3>
            <p class="sx-muted">{{ S.user.pin ? 'PIN задан — на планшете участка входите по фото и PIN.' : 'PIN не задан — на планшете входите по логину и паролю.' }}</p>
            <button v-if="!pinOpen" type="button" class="sx-btn sx-btn--soft" @click="pinOpen = true">{{ S.user.pin ? 'Сменить PIN' : 'Задать PIN' }}</button>
            <pin-setup v-else :password="once.pw" @done="pinOpen = false" @skip="pinOpen = false"/>
          </section>

          <section class="sx-card">
            <h3><sx-icon :name="dark ? 'moon' : 'sun'"/>Экран</h3>
            <div class="sx-toggle" role="radiogroup">
              <button type="button" role="radio" :aria-checked="!dark" :class="{ 'is-on': !dark }" @click="setDark(false)"><sx-icon name="sun"/>Светлый</button>
              <button type="button" role="radio" :aria-checked="dark" :class="{ 'is-on': dark }" @click="setDark(true)"><sx-icon name="moon"/>Тёмный</button>
            </div>
            <p class="sx-small sx-muted">Тёмный — для полутёмного цеха, меньше слепит.</p>
          </section>

          <section class="sx-card" data-no-tr>
            <h3>Тіл / Язык</h3>
            <div class="sx-toggle" role="radiogroup">
              <button v-for="l in LANGS" :key="l.key" type="button" role="radio" :aria-checked="i18n.lang === l.key" :class="{ 'is-on': i18n.lang === l.key }" @click="setLang(l.key)">{{ l.label }}</button>
            </div>
          </section>

          <!-- Подключение планшета к участку — мастер, технолог, администратор -->
          <section v-if="S.user.manage" class="sx-card">
            <h3><sx-icon name="tablet"/>Планшет участка</h3>
            <template v-if="S.terminal">
              <p>Этот планшет подключён: <b>«{{ S.terminal.name }}»</b><template v-if="S.terminal.station"> · {{ stationName(S.terminal.station) }}</template>.</p>
              <p class="sx-small sx-muted">Отключить совсем (ключ перестанет действовать) — в программе: Производство → Цех на планшетах.</p>
              <button type="button" class="sx-btn sx-btn--soft" @click="forget">Забыть ключ на этом планшете</button>
            </template>
            <template v-else>
              <p class="sx-muted">Подключите — и сотрудники будут входить здесь по своему фото и PIN, без логина и пароля.</p>
              <label class="sx-field"><span>Название</span><input v-model.trim="tName" class="sx-input" placeholder="Например: Планшет у пилы"></label>
              <label class="sx-field"><span>Участок</span>
                <select v-model="tStation" class="sx-input"><option value="">Любой участок</option><option v-for="s in S.stations" :key="s.code" :value="s.code">{{ s.name }}</option></select></label>
              <button type="button" class="sx-btn sx-btn--go" :disabled="busy || !tName" @click="connect"><sx-icon name="tablet"/>Подключить этот планшет</button>
            </template>
          </section>
        </div>
      </div>

      <!-- Отмена отметки — переспросить: снимается и отметка, и начисление за неё -->
      <sx-sheet :open="!!ask" size="sm" :label="askView ? undoTitle(askView) : ''" @close="ask = null">
        <template v-if="askView">
          <div class="sx-modal__head"><h2>{{ undoTitle(askView) }}</h2></div>
          <p class="sx-muted">Изделие снова станет «не сделано»{{ m && m.pay ? ', начисление за него снимется' : '' }}.</p>
          <div class="sx-row">
            <button type="button" class="sx-btn sx-btn--bad sx-btn--lg" :disabled="!ask" @click="doUndo">Отменить отметку</button>
            <button type="button" class="sx-btn sx-btn--ghost sx-btn--lg" @click="ask = null">Оставить</button>
          </div>
        </template>
      </sx-sheet>

      <!-- Конец смены — переспросить: это уход в табеле -->
      <sx-sheet :open="outAsk" size="sm" label="Закончить смену?" @close="outAsk = false">
        <div class="sx-modal__head"><h2>Закончить смену?</h2></div>
        <p class="sx-muted">Уход будет отмечен в {{ clock(serverNow()) }}. Если идёт работа над заданием, она встанет на паузу.</p>
        <div class="sx-row">
          <button type="button" class="sx-btn sx-btn--bad sx-btn--lg" :disabled="!outAsk" @click="doOut">Закончить смену</button>
          <button type="button" class="sx-btn sx-btn--ghost sx-btn--lg" @click="outAsk = false">Отмена</button>
        </div>
      </sx-sheet>
    </div>`,
  setup() {
    const router = useRouter();
    const m = ref(null);
    const error = ref('');
    const busy = ref(false);
    const pinOpen = ref(false);
    const ask = ref(null); // отметка, которую спрашиваем отменить
    const outAsk = ref(false);
    const askView = ref(null); // что показывать, пока окно плавно закрывается
    watch(ask, (v) => { if (v) askView.value = v; });
    const month = ref(ym(new Date()));
    const dark = ref(document.documentElement.classList.contains('sx-dark'));
    const tName = ref('');
    const tStation = ref(S.station || '');
    const stationName = (c) => S.stations.find((s) => s.code === c)?.name || c;
    const monthLabel = computed(() => { const [y, mm] = month.value.split('-').map(Number); return `${MONTHS[mm - 1]} ${y}`; });
    const isNow = computed(() => month.value >= ym(new Date()));
    const maxCount = computed(() => Math.max(1, ...(m.value?.total.stations || []).map((s) => s.count)));
    const word = (n) => plural(n, 'изделие', 'изделия', 'изделий').replace(/^\d+ /, '');
    const att = computed(() => S.user?.attendance || null);
    const attText = computed(() => {
      const a = att.value;
      if (!a) return '';
      if (a.open) return 'Вы на работе' + (a.in_at ? ' с ' + hm(a.in_at) : '');
      return a.out_at ? `Смена закрыта в ${hm(a.out_at)}` : 'Приход сегодня не отмечен';
    });

    let seq = 0;
    async function load() {
      const my = ++seq;
      try {
        const r = await get(`/shop/me?month=${month.value}`);
        if (my !== seq) return; // успели перелистнуть месяц — этот ответ уже не нужен
        m.value = r;
        error.value = '';
      } catch (e) { if (my === seq) error.value = e.message; }
    }
    function shift(n) {
      const [y, mm] = month.value.split('-').map(Number);
      const next = ym(new Date(y, mm - 1 + n, 1));
      if (n > 0 && next > ym(new Date())) return;
      month.value = next;
      // Пока грузится новый месяц — скелет: цифры и начисления прошлого месяца под новым названием не показываем (и при ошибке тоже)
      m.value = null;
      error.value = '';
      load();
    }
    // Назад по истории, если пришли из списка (жест «назад» тогда не вернёт сюда же), иначе — заменить адрес списком
    const back = () => (window.history.state?.back === '/shop' ? router.back() : router.replace('/shop'));
    const undoTitle = (x) => `Отменить отметку ${x.mark} (задание ${x.number})?`;
    function undo(x) { ask.value = x; }
    function doUndo() {
      const x = ask.value;
      ask.value = null;
      if (!x) return;
      act({ type: 'undo', job_id: x.job_id, station: x.station, marks: [x.mark] });
      toast('Отметка отменяется…');
      setTimeout(load, 1200);
    }
    async function arriveIn() {
      busy.value = true;
      try { await arrive(); } catch (e) { toast(e.message, 'bad'); } finally { busy.value = false; }
    }
    // Уход — очередью, как пауза «Конец смены»: дойдёт и без связи; идущую работу сервер ставит на паузу сам
    const askOut = () => { outAsk.value = true; };
    function doOut() {
      outAsk.value = false;
      endShift(null); // на планшете участка — выход к плиткам, на своём телефоне — остаёмся здесь, смена уже закрыта
    }
    function setDark(on) {
      dark.value = on;
      document.documentElement.classList.toggle('sx-dark', on);
      try { localStorage.setItem('shop.theme', on ? 'dark' : 'light'); } catch (e) { /* ничего */ }
      themeColor();
    }
    async function connect() {
      busy.value = true;
      try {
        const r = await post('/shop/terminals', { name: tName.value, station: tStation.value });
        setTerminal({ id: r.id, name: r.name, station: r.station, token: r.token });
        await boot();
        toast('Планшет подключён к участку');
      } catch (e) { toast(e.message, 'bad'); } finally { busy.value = false; }
    }
    async function forget() {
      setTerminal(null);
      await boot();
      toast('Ключ планшета удалён с этого устройства');
    }
    onMounted(load);
    return { S, once, m, error, busy, pinOpen, ask, askView, outAsk, month, monthLabel, isNow, maxCount, word, att, attText, dark, tName, tStation, stationName, stationOf, load, shift, back,
      undoTitle, undo, doUndo, arriveIn, askOut, doOut, setDark, i18n, LANGS, setLang, connect, forget, money, hours, hm, dateShort, clock, serverNow };
  },
};
