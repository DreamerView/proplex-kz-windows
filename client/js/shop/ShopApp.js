// Планшет цеха: оболочка — вход, выбор участка, верхняя панель (участок, часы, связь, сотрудник), подсказки,
// выход сотрудника после простоя на планшете участка (следующий входит по своему PIN), связь и очередь отметок.
// Оболочка ровно в высоту экрана: страница не прокручивается, экраны раскладываются во всю высоту, листаются списки внутри.
// Экраны сменяют друг друга плавно: вперёд — сдвиг вправо, назад — влево; окна и подсказки появляются мягко.
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { S, once, boot, logout, setStation, stationOf, clock, plural } from './store.js';
import { net, pendingMine, pendingOthers, flush } from './net.js';
import LoginScreen, { PinSetup } from './LoginScreen.js';
import { Icon, StationIcon, Ring, Sheet, Avatar, themeColor } from './ui.js';

const StationPicker = {
  name: 'StationPicker',
  components: { SxIcon: Icon, StationIcon },
  emits: ['done'],
  template: `
    <div class="sx-pick">
      <div class="sx-pagehead">
        <h1>Ваш участок</h1>
        <p class="sx-muted">Выберите, где вы сейчас работаете. Поменять можно в любой момент — кнопкой участка вверху.</p>
      </div>
      <div class="sx-stations">
        <button v-for="(s, k) in list" :key="s.code" type="button" class="sx-station" :class="{ 'is-on': s.code === S.station }"
          :style="{ animationDelay: Math.min(k, 12) * 35 + 'ms' }" @click="pick(s.code)">
          <station-icon :st="s" size="xl"/><span>{{ s.name }}</span>
          <span v-if="s.code === S.station" class="sx-station__on"><sx-icon name="check"/></span>
        </button>
      </div>
      <div v-if="S.station" class="sx-pick__foot"><button type="button" class="sx-btn sx-btn--ghost sx-btn--lg" @click="$emit('done')">Оставить «{{ cur ? cur.name : '' }}»</button></div>
    </div>`,
  setup(props, { emit }) {
    const list = computed(() => S.stations.filter((s) => (S.user?.stations || []).includes(s.code)));
    const cur = computed(() => stationOf(S.station));
    // changed — участок сменили (а не выбрали впервые: тогда открытое задание остаётся на экране)
    const pick = (c) => { const changed = !!S.station && c !== S.station; setStation(c); emit('done', changed); };
    return { S, list, cur, pick };
  },
};

export default {
  name: 'ShopApp',
  components: { LoginScreen, StationPicker, Avatar, PinSetup, SxIcon: Icon, StationIcon, SxRing: Ring, SxSheet: Sheet },
  template: `
    <div class="sx" :class="{ 'sx--terminal': !!S.terminal }">
      <transition name="sx-fade" mode="out-in">
        <div v-if="!S.ready" key="splash" class="sx-splash">
          <span class="sx-logo sx-logo--xl"><sx-icon name="window"/></span>
          <div class="sx-splash__name">Цех</div>
          <div class="sx-loader"><i></i><i></i><i></i></div>
        </div>

        <login-screen v-else-if="!S.module || !S.user" key="login"/>

        <div v-else key="app" class="sx-shell">
          <!-- Верхняя панель — одна низкая строка: участок, связь, часы, сотрудник, выход -->
          <header class="sx-top">
            <button type="button" class="sx-top__station" :disabled="myStations.length < 2 && !!S.station" @click="picking = true">
              <station-icon :st="st" size="sm"/>
              <span class="sx-top__st"><small>{{ S.terminal ? 'Планшет «' + S.terminal.name + '»' : 'Участок' }}</small><b>{{ st ? st.name : 'выберите' }}</b></span>
              <sx-icon v-if="myStations.length > 1" name="chev-d" class="sx-top__chev"/>
            </button>
            <!-- Нет связи, отметки ждут отправки — плашкой в середине панели (на телефоне — поверх экрана под панелью):
                 появляется и исчезает, ничего не сдвигая -->
            <div class="sx-top__mid">
              <transition name="sx-drop">
                <div v-if="netLong" class="sx-netbar" :class="netClass" :title="netLong">
                  <sx-icon :name="net.online ? 'upload' : 'wifi-off'"/><span class="sx-netbar__t">{{ netLong }}</span>
                  <button v-if="mine" type="button" class="sx-netbar__go" @click="flush">Отправить</button>
                </div>
              </transition>
            </div>
            <div class="sx-net" :class="netClass" :title="netText" role="status"><sx-icon :name="netIcon"/><span>{{ netShort }}</span></div>
            <div class="sx-top__clock">{{ clock(S.now) }}</div>
            <router-link to="/shop/me" class="sx-top__me" :title="'Моя работа — ' + S.user.name" aria-label="Моя работа">
              <avatar :id="S.user.id" :name="S.user.name" :photo="S.user.photo" size="sm"/><span class="sx-top__name">{{ S.user.name }}</span>
            </router-link>
            <button type="button" class="sx-iconbtn sx-iconbtn--soft sx-top__out" @click="logout" aria-label="Выйти" title="Выйти"><sx-icon name="logout"/></button>
          </header>

          <main ref="main" class="sx-main">
            <!-- Нельзя работать на планшете — объяснить -->
            <section v-if="!S.user.eligible" class="sx-card sx-hero">
              <div class="sx-hero__ico"><sx-icon name="lock"/></div>
              <h1>Планшет цеха не для этой роли</h1>
              <p class="sx-muted">Здесь работают сотрудники цеха: сборщики, роль «Цех» и те, кто отмечает этапы. Права даёт администратор («Пользователи и права»).</p>
              <button type="button" class="sx-btn sx-btn--go sx-btn--lg" @click="logout"><sx-icon name="logout"/>Выйти</button>
            </section>
            <section v-else-if="S.user.onboard" class="sx-card sx-hero">
              <div class="sx-hero__ico"><sx-icon name="idcard"/></div>
              <h1>Сначала регистрация</h1>
              <p class="sx-muted">Задайте свой пароль, фото, данные и удостоверение в личном кабинете — потом откроются задания цеха.</p>
              <a class="sx-btn sx-btn--go sx-btn--lg" href="/me">Открыть личный кабинет<sx-icon name="arrow-r"/></a>
            </section>

            <!-- Первый вход по паролю на планшете — придумать PIN -->
            <pin-setup v-else-if="askPin" :password="once.pw" @done="pinAsked = true" @skip="pinAsked = true"/>

            <station-picker v-else-if="!S.station || picking" @done="picked"/>
            <router-view v-else v-slot="{ Component, route }">
              <transition :name="pageTr" mode="out-in" @after-leave="toTop">
                <component :is="Component" :key="route.path + '|' + S.station"/>
              </transition>
            </router-view>
          </main>
        </div>
      </transition>

      <!-- Простой на планшете участка: скоро выход -->
      <sx-sheet :open="idleLeft !== null" center size="sm" kind="sx-idle" label="Вы здесь?" @close="touch">
        <sx-ring :value="(idleLeft || 0) / 15 * 100" :size="96" :stroke="7"><b>{{ idleLeft }}</b><small>сек</small></sx-ring>
        <h2>Вы здесь?</h2>
        <p class="sx-muted">Коснитесь экрана, чтобы остаться. Работа и отметки не пропадут: таймер идёт, пока вы не нажмёте «Пауза».</p>
        <button type="button" class="sx-btn sx-btn--go sx-btn--lg sx-btn--block" @click="touch">Я здесь</button>
      </sx-sheet>

      <!-- Подсказки: область живая всегда (а не каждая подсказка своя), иначе диктор пропускает только что вставленный текст -->
      <transition-group tag="div" name="sx-toast" class="sx-toasts" aria-live="polite">
        <div v-for="t in S.toasts" :key="t.id" class="sx-toast" :class="'sx-toast--' + t.kind">
          <span class="sx-toast__ico"><sx-icon :name="t.kind === 'bad' ? 'alert' : t.kind === 'warn' ? 'info' : 'check'"/></span><span>{{ t.text }}</span>
        </div>
      </transition-group>

      <!-- Слой окон (шторки, «Готово!»): всегда есть и вне смены экранов — окна не прыгают вместе с уходящим экраном -->
      <div id="sx-layer"></div>
    </div>`,
  setup() {
    const router = useRouter();
    const main = ref(null);
    const picking = ref(false);
    const pinAsked = ref(false);
    const st = computed(() => stationOf(S.station));
    const myStations = computed(() => S.user?.stations || []);
    const askPin = computed(() => !!S.terminal && S.user?.eligible && !S.user.pin && !!once.pw && !pinAsked.value);

    // Вперёд (в задание, в «Моя работа») — экран въезжает справа; назад — слева
    const pageTr = ref('sx-fwd');
    const depth = (p) => (/^\/shop\/?$/.test(p) ? 0 : 1);
    const offNav = router.beforeEach((to, from) => { pageTr.value = depth(to.path) < depth(from.path) ? 'sx-back' : 'sx-fwd'; });
    // Прежний экран ушёл — новый начинается сверху (прокручивается только на телефоне, если не влез)
    const toTop = () => { if (main.value) main.value.scrollTop = 0; };

    // Сменили участок, стоя в задании, — к списку нового участка (задание открыто для прежнего: отметки ушли бы туда).
    // Сначала уходим со страницы задания, потом убираем выбор участка — иначе задание успело бы открыться заново.
    // Назад по истории, если пришли из списка, — чтобы жест «назад» не возвращал в задание.
    async function picked(changed) {
      if (changed && router.currentRoute.value.path.startsWith('/shop/job/')) {
        await new Promise((r) => {
          const done = () => { clearTimeout(t); off(); r(); };
          const t = setTimeout(done, 1500); // переход не случился — всё равно закрыть выбор
          const off = router.afterEach(done);
          if (window.history.state?.back === '/shop') router.back(); else router.replace('/shop');
        });
      }
      picking.value = false;
    }

    // Связь и очередь. «Отправляю…» показываем, только если отметки не ушли за полторы секунды (иначе полоска мигала бы на каждой отметке)
    const mine = computed(() => pendingMine());
    const slow = ref(false);
    let slowTimer = null;
    watch(mine, (n) => {
      clearTimeout(slowTimer);
      if (!n) { slow.value = false; return; }
      if (!slow.value) slowTimer = setTimeout(() => { slow.value = pendingMine() > 0; }, 1500);
    }, { immediate: true });
    const netClass = computed(() => (!net.online ? 'is-off' : mine.value && slow.value ? 'is-sync' : 'is-on'));
    const netIcon = computed(() => (!net.online ? 'wifi-off' : mine.value && slow.value ? 'upload' : 'wifi'));
    const netShort = computed(() => (!net.online ? 'нет связи' : mine.value && slow.value ? 'отправка' : 'на связи'));
    const netText = computed(() => (!net.online ? 'Нет связи с сервером' : 'Связь с сервером есть'));
    // «1 / 21 / 101 отметка уйдёт», остальные — «уйдут»
    const one = (n) => n % 10 === 1 && n % 100 !== 11;
    const netLong = computed(() => {
      const m = mine.value, others = pendingOthers();
      if (!net.online && m) return `Нет связи. На планшете ${plural(m, 'отметка сохранена', 'отметки сохранены', 'отметок сохранено')} — ${one(m) ? 'уйдёт сама' : 'уйдут сами'}, когда вернётся Wi-Fi.`;
      if (!net.online) return 'Нет связи с сервером — проверьте Wi-Fi. Отметки сохранятся на планшете.';
      if (m && slow.value) return `Отправляю ${plural(m, 'отметку', 'отметки', 'отметок')}…`;
      if (others) return `На планшете ${plural(others, 'неотправленная отметка', 'неотправленные отметки', 'неотправленных отметок')} другого сотрудника — ${one(others) ? 'уйдёт' : 'уйдут'}, когда он войдёт.`;
      return '';
    });

    // Выход после простоя — только на планшете участка (на своём телефоне не выкидываем)
    const lastTick = ref(Date.now());
    const touch = () => { const t = Date.now(); if (t - lastTick.value > 400) lastTick.value = t; };
    const idleLeft = computed(() => {
      const min = +S.settings?.idle_min || 0;
      if (!S.terminal || !S.user || !min) return null;
      const left = Math.ceil(min * 60 - (S.now - lastTick.value) / 1000);
      return left <= 15 ? Math.max(0, left) : null;
    });
    watch(idleLeft, (v) => { if (v === 0) { touch(); logout(); } });
    const EVENTS = ['pointerdown', 'keydown', 'touchmove', 'wheel'];

    const on401 = () => boot();
    const onVisible = () => { if (document.visibilityState === 'visible') { touch(); boot(); } };
    onMounted(() => {
      boot();
      themeColor();
      EVENTS.forEach((e) => window.addEventListener(e, touch, { passive: true }));
      window.addEventListener('shop:401', on401);
      document.addEventListener('visibilitychange', onVisible);
    });
    onUnmounted(() => {
      offNav();
      clearTimeout(slowTimer);
      EVENTS.forEach((e) => window.removeEventListener(e, touch));
      window.removeEventListener('shop:401', on401);
      document.removeEventListener('visibilitychange', onVisible);
    });
    watch(() => S.user?.id, (id) => {
      pinAsked.value = false; picking.value = false; touch();
      // Сотрудник вышел — следующий начинает со списка заданий, а не с задания прежнего (экран входа закрывает всё, переход не виден)
      if (!id && router.currentRoute.value.path !== '/shop') router.replace('/shop');
    });
    return { S, net, once, main, picking, pinAsked, st, myStations, askPin, pageTr, toTop, mine, netClass, netIcon, netShort, netText, netLong, idleLeft, touch, logout, flush, clock, picked };
  },
};
