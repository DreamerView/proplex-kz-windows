import { reactive } from 'vue';

// Android Chrome предлагает «Установить приложение» событием beforeinstallprompt — ловим его сразу при загрузке,
// чтобы показать свою кнопку «Установить» в кабинете (iPhone так не умеет — там подсказка «Поделиться → На экран „Домой“»).
const st = reactive({ prompt: null, installed: false });
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); st.prompt = e; });
window.addEventListener('appinstalled', () => { st.prompt = null; st.installed = true; });

/** Открыто ярлыком с главного экрана (как приложение), а не во вкладке браузера. */
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
/** ios — iPhone / iPad (в том числе iPad, который называет себя «Mac»), android, other — компьютер. */
export const platform = () => {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/i.test(ua) ? 'android' : 'other';
};

/** Подсказка: как поставить кабинет ярлыком на главный экран телефона, чтобы открывать в одно касание. */
export default {
  name: 'InstallHint',
  template: `
    <div v-if="!hidden" class="ih">
      <b class="ih__t">Кабинет на главном экране</b>
      <template v-if="st.installed"><p class="ih__p">Готово — ярлык «Proplex» на главном экране. Открывайте кабинет с него.</p></template>
      <template v-else-if="os === 'ios'">
        <p class="ih__p">Чтобы открывать кабинет в одно касание, как приложение:</p>
        <ol class="ih__steps">
          <li>Внизу Safari нажмите «Поделиться»
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-label="значок «Поделиться»"><path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></svg></li>
          <li>Выберите «На экран „Домой“» (если не видно — прокрутите список вниз)</li>
          <li>Нажмите «Добавить» — на экране появится значок «Proplex»</li>
        </ol>
        <p class="ih__note">В Chrome на iPhone: кнопка «Поделиться» вверху справа → «На экран „Домой“».</p>
      </template>
      <template v-else-if="os === 'android'">
        <p class="ih__p">Чтобы открывать кабинет в одно касание, как приложение:</p>
        <button v-if="st.prompt" type="button" class="btn ih__btn" @click="install">Установить на телефон</button>
        <ol v-else class="ih__steps">
          <li>В Chrome нажмите меню <b>⋮</b> вверху справа</li>
          <li>Выберите «Добавить на главный экран» или «Установить приложение»</li>
        </ol>
      </template>
      <template v-else>
        <p class="ih__p">Откройте на телефоне адрес <b>{{ host }}</b> и войдите под своим логином — там можно поставить кабинет ярлыком на главный экран.</p>
      </template>
    </div>
  `,
  data: () => ({ st, os: platform(), host: location.host, hidden: isStandalone() }),
  methods: {
    async install() {
      const p = st.prompt;
      if (!p) return;
      st.prompt = null;
      p.prompt();
      const r = await p.userChoice.catch(() => null);
      if (r && r.outcome === 'accepted') st.installed = true;
    },
  },
};
