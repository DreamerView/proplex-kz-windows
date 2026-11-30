import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api.js';
import { auth, loadMe } from '../auth.js';

/**
 * Мастер установки: 1) база данных → 2) начать с нуля или загрузить выгрузку → 3) администратор → 4) вход.
 * Шаг приходит с сервера (/install/status) по состоянию программы; после создания администратора — вход.
 */
const STEPS = [['db', 'База данных'], ['data', 'Данные'], ['admin', 'Администратор'], ['login', 'Вход']];

export default {
  name: 'InstallView',
  template: `
    <div class="login install">
      <div class="login__card install__card">
        <div class="login__brand"><span class="brand__mark">P</span><div><b>Proplex</b> Windows<small>установка программы</small></div></div>
        <ol class="install__steps">
          <li v-for="(s, i) in steps" :key="s[0]" :class="{ 'is-done': i < stepIdx, 'is-now': i === stepIdx }"><span>{{ i < stepIdx ? '✓' : i + 1 }}</span>{{ s[1] }}</li>
        </ol>

        <p v-if="!st && !error" class="muted">Проверяем…</p>
        <p v-if="ok" class="alert alert--ok" style="white-space: pre-line">{{ ok }}</p>
        <p v-if="error" class="alert alert--error" style="white-space: pre-line">{{ error }}</p>

        <!-- 1. База данных -->
        <template v-if="st && step === 'db'">
          <h1 class="login__title">Подключение к базе данных</h1>
          <template v-if="st.can_edit_db">
            <p class="muted small">Программа хранит заказы, клиентов и справочники в MySQL. Укажите сервер и базу —
              программа запишет настройки в файл <code>.env</code>. Open Server: сервер <code>localhost</code> (или имя модуля, например <code>MySQL-8.0</code>),
              пользователь <code>root</code>, пароль пустой. Хостинг: данные из панели (MySQL → базы данных).</p>
            <form class="install__form" @submit.prevent="saveDb">
              <div class="install__row">
                <label class="login__field">Сервер<input v-model.trim="db.host" required></label>
                <label class="login__field install__port">Порт<input v-model.number="db.port" type="number" min="1" max="65535" required></label>
              </div>
              <label class="login__field">Имя базы<input v-model.trim="db.database" required></label>
              <label class="login__field">Пользователь MySQL<input v-model.trim="db.username" autocomplete="off" required></label>
              <label class="login__field">Пароль MySQL<input v-model="db.password" type="password" autocomplete="new-password"></label>
              <label class="install__check"><input type="checkbox" v-model="db.create"> Создать базу, если её нет</label>
              <p v-for="(m, k) in fieldErrors" :key="k" class="alert alert--error small">{{ m }}</p>
              <button class="btn login__btn" :disabled="busy">{{ busy ? 'Подключаемся…' : 'Подключить и продолжить' }}</button>
            </form>
            <div v-if="envText" class="install__env">
              <p class="small">Текст для файла <code>.env</code> в корне программы:</p>
              <textarea readonly rows="10" :value="envText"></textarea>
            </div>
          </template>
          <template v-else>
            <p class="small">{{ st.db.error || 'Нет подключения к базе данных.' }}</p>
            <p class="muted small">Программа уже работала на этом сервере, поэтому настройки базы здесь не меняются — это защита от подмены базы чужим.
              Проверьте, что MySQL запущен, и данные подключения в файле <code>.env</code> (DB_HOST, DB_DATABASE, DB_USERNAME, DB_PASSWORD).</p>
            <button class="btn login__btn" :disabled="busy" @click="load">Проверить снова</button>
          </template>
        </template>

        <!-- 2. Данные: с нуля или из выгрузки -->
        <template v-if="st && step === 'data'">
          <h1 class="login__title">С чего начать?</h1>
          <p class="muted small">База <b>{{ st.database }}</b> подключена и пока пустая.</p>
          <div class="install__choice">
            <button type="button" class="install__opt" :class="{ 'is-on': mode === 'fresh' }" @click="mode = 'fresh'">
              <b>Начать с нуля</b>
              <small>Чистая программа с начальными справочниками: профильные системы, стеклопакеты, фурнитура, цвета, настройки.
                Клиентов и заказов нет.</small>
            </button>
            <button type="button" class="install__opt" :class="{ 'is-on': mode === 'restore' }" @click="mode = 'restore'">
              <b>Загрузить выгрузку</b>
              <small>Перенести всё с другой установки: файл из «Обновления и копии → Выгрузка данных» (.sql.gz) или любая резервная копия.
                Выгрузка из прежней версии тоже подойдёт — база обновится сама.</small>
            </button>
          </div>
          <template v-if="mode === 'restore'">
            <label class="login__field">Файл выгрузки (.sql.gz или .sql)<input type="file" accept=".gz,.sql" @change="pick"></label>
            <p class="muted small">Не больше {{ mb(st.upload_max) }} МБ (лимит сервера).</p>
          </template>
          <button class="btn login__btn" :disabled="busy || !mode || (mode === 'restore' && !file)" @click="startData">
            {{ busy ? (mode === 'restore' ? 'Загружаем…' : 'Создаём базу…') : mode === 'restore' ? 'Загрузить и продолжить' : mode === 'fresh' ? 'Создать и продолжить' : 'Выберите вариант' }}
          </button>
        </template>

        <!-- 3. Администратор -->
        <form v-if="st && step === 'admin'" class="install__form" @submit.prevent="createAdmin">
          <h1 class="login__title">Администратор</h1>
          <p class="muted small">Учётная запись с полными правами. Потом в «Пользователях» добавите сотрудников — у каждого свой логин и роль
            (менеджер, технолог, цех, бухгалтер…).</p>
          <label class="login__field">Имя<input v-model.trim="adm.name" autocomplete="name" placeholder="Иван Петров" required></label>
          <label class="login__field">Логин<input v-model.trim="adm.login" autocomplete="username" placeholder="admin" required></label>
          <label class="login__field">Пароль<input v-model="adm.password" type="password" autocomplete="new-password" placeholder="не короче 8 символов" required></label>
          <label class="login__field">Пароль ещё раз<input v-model="adm.password2" type="password" autocomplete="new-password" required></label>
          <label v-if="st.protected" class="login__field">Пароль программы (APP_PASSWORD из .env)<input v-model="adm.app_password" type="password" autocomplete="off" required></label>
          <button class="btn login__btn" :disabled="busy">{{ busy ? '…' : 'Создать администратора' }}</button>
        </form>

        <!-- 4. Вход -->
        <form v-if="st && step === 'login'" class="install__form" @submit.prevent="signIn">
          <h1 class="login__title">Вход</h1>
          <label class="login__field">Логин<input v-model.trim="lg.login" autocomplete="username" required></label>
          <label class="login__field">Пароль<input ref="pwInput" v-model="lg.password" type="password" autocomplete="current-password" required></label>
          <button class="btn login__btn" :disabled="busy">{{ busy ? '…' : 'Войти в программу' }}</button>
        </form>
      </div>
    </div>
  `,
  setup() {
    const router = useRouter();
    const st = ref(null);
    const forced = ref(''); // после создания администратора — шаг «Вход»
    const error = ref('');
    const ok = ref('');
    const busy = ref(false);
    const fieldErrors = ref({});
    const envText = ref('');
    const db = reactive({ host: 'localhost', port: 3306, database: 'proplex_windows', username: 'root', password: '', create: true });
    const mode = ref('');
    const file = ref(null);
    const adm = reactive({ name: '', login: '', password: '', password2: '', app_password: '' });
    const lg = reactive({ login: '', password: '' });
    const pwInput = ref(null);

    const step = computed(() => forced.value || st.value?.step || 'db');
    const stepIdx = computed(() => STEPS.findIndex((s) => s[0] === step.value));
    const mb = (b) => Math.round((b || 0) / 1048576);
    const fail = (e) => {
      error.value = e.message;
      fieldErrors.value = e.errors && !e.errors.env && !e.errors.install ? e.errors : {};
      envText.value = e.errors?.env || '';
    };
    const apply = (s) => {
      st.value = s;
      if (s.defaults && s.step === 'db') Object.assign(db, { host: s.defaults.host, port: s.defaults.port, database: s.defaults.database, username: s.defaults.username });
    };

    async function load() {
      error.value = '';
      try { apply(await api.installStatus()); } catch (e) { fail(e); }
    }
    onMounted(load);

    async function run(fn) {
      busy.value = true; error.value = ''; ok.value = ''; fieldErrors.value = {};
      try { await fn(); } catch (e) { fail(e); } finally { busy.value = false; }
    }
    const saveDb = () => run(async () => {
      const s = await api.installDb({ ...db });
      apply(s);
      ok.value = `База «${db.database}» подключена` + (s.created ? ' (создана)' : '') + ', настройки записаны в .env.';
    });
    const pick = (e) => { file.value = e.target.files[0] || null; };
    const startData = () => run(async () => {
      if (mode.value === 'fresh') {
        const s = await api.installFresh();
        apply(s);
        ok.value = 'База создана: начальные справочники загружены.';
      } else {
        if (file.value.size > st.value.upload_max) throw new Error(`Файл ${mb(file.value.size)} МБ — больше лимита сервера ${mb(st.value.upload_max)} МБ (post_max_size в php.ini)`);
        const s = await api.installRestore(file.value);
        apply(s);
        const r = s.report || {};
        ok.value = `Выгрузка загружена: таблиц ${r.tables}` + (r.created ? `, от ${r.created}` : '')
          + (r.applied && r.applied.length ? `. База обновлена до текущей версии (${r.applied.length} обновл.)` : '')
          + (s.step === 'login' ? '.\nВойдите под логином из загруженной базы.' : '.');
      }
    });
    const createAdmin = () => run(async () => {
      if (adm.password !== adm.password2) throw new Error('Пароли не совпадают');
      await api.setup({ name: adm.name, login: adm.login, password: adm.password, app_password: adm.app_password, no_login: true });
      lg.login = adm.login;
      forced.value = 'login';
      ok.value = 'Администратор создан. Войдите — введите пароль ещё раз.';
      setTimeout(() => pwInput.value?.focus(), 50);
    });
    const signIn = () => run(async () => {
      await api.login(lg.login, lg.password);
      auth.loaded = false;
      await loadMe();
      router.replace('/');
    });

    return { steps: STEPS, st, step, stepIdx, error, ok, busy, fieldErrors, envText, db, mode, file, adm, lg, pwInput, mb, load, saveDb, pick, startData, createAdmin, signIn };
  },
};
