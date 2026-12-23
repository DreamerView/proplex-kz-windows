import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../api.js';
import { auth, loadMe } from '../auth.js';
import { LangSwitch } from '../i18n.js';

/** Вход по логину и паролю; если пользователей ещё нет — создание первого администратора. */
export default {
  name: 'LoginView',
  components: { LangSwitch },
  template: `
    <div class="login">
      <form class="login__card" @submit.prevent="submit">
        <lang-switch class="login__lang" />
        <div class="login__brand"><img v-if="auth.brand.logo" :src="auth.brand.logo" class="brand-image" alt=""><span v-else class="brand__mark">{{ (auth.brand.name || 'P').slice(0,1) }}</span><div class="company-heading"><b>{{ auth.brand.name || 'Proplex Windows' }}</b><small>расчёт окон, заказы, цех</small></div></div>
        <template v-if="changeMode">
          <h1 class="login__title">Смените временный пароль</h1>
          <p class="muted small">Задайте свой пароль. До этого работа в программе недоступна.</p>
          <label class="login__field">Временный пароль<input v-model="f.current" type="password" autocomplete="current-password" required></label>
          <label class="login__field">Новый пароль<input v-model="f.password" type="password" autocomplete="new-password" minlength="8" required></label>
          <label class="login__field">Повторите пароль<input v-model="f.password2" type="password" autocomplete="new-password" required></label>
        </template>
        <template v-else-if="setupMode">
          <h1 class="login__title">Создайте администратора</h1>
          <p class="muted small">Сейчас программа открыта по общему паролю. Создайте учётную запись администратора — дальше каждый сотрудник входит под своим логином,
            а права зависят от роли (менеджер, технолог, цех, бухгалтер…).</p>
          <label class="login__field">Имя<input v-model.trim="f.name" autocomplete="name" placeholder="Иван Петров" required></label>
          <label class="login__field">Логин<input v-model.trim="f.login" autocomplete="username" placeholder="admin" required></label>
          <label class="login__field">Пароль<input v-model="f.password" type="password" autocomplete="new-password" placeholder="не короче 8 символов" required></label>
          <label class="login__field">Пароль ещё раз<input v-model="f.password2" type="password" autocomplete="new-password" required></label>
          <label v-if="protectedApp" class="login__field">Пароль программы (APP_PASSWORD из .env)<input v-model="f.app_password" type="password" autocomplete="off" required></label>
        </template>
        <template v-else>
          <h1 class="login__title">Вход</h1>
          <!-- На телефоне: без заглавной первой буквы и автозамены в логине (iPhone их ставит сам) -->
          <label class="login__field">Логин<input v-model.trim="f.login" autocomplete="username" autocapitalize="none" :autocorrect.attr="'off'" spellcheck="false" autofocus required></label>
          <label class="login__field">Пароль<input v-model="f.password" type="password" autocomplete="current-password" autocapitalize="none" :autocorrect.attr="'off'" spellcheck="false" required></label>
        </template>
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <button class="btn login__btn" :disabled="busy">{{ busy ? '…' : changeMode ? 'Сменить пароль' : setupMode ? 'Создать и войти' : 'Войти' }}</button>
        <router-link v-if="setupMode && auth.user" to="/" class="login__skip">Позже — продолжить без пользователей</router-link>
        <p v-if="!setupMode" class="muted small login__hint">Забыли пароль — попросите администратора выдать новый.</p>
      </form>
    </div>
  `,
  setup() {
    const router = useRouter();
    const route = useRoute();
    const f = reactive({ name: '', login: '', password: '', password2: '', app_password: '', current: '' });
    const error = ref('');
    const busy = ref(false);
    const protectedApp = ref(false);
    const setupMode = computed(() => auth.setup);
    const changeMode = computed(() => !!auth.user?.must_change_password);
    onMounted(async () => {
      if (!auth.loaded) await loadMe().catch(() => {});
      protectedApp.value = await fetch('/api/health').then((r) => r.json()).then((h) => !!h.protected).catch(() => false);
    });
    async function submit() {
      error.value = '';
      if ((setupMode.value || changeMode.value) && f.password !== f.password2) { error.value = 'Пароли не совпадают'; return; }
      busy.value = true;
      try {
        if (changeMode.value) {
          const login = auth.user.login;
          await api.changePassword(f.current, f.password);
          await api.login(login, f.password);
          f.current = ''; f.password = ''; f.password2 = '';
        } else if (setupMode.value) await api.setup({ name: f.name, login: f.login, password: f.password, app_password: f.app_password });
        else await api.login(f.login, f.password);
        await loadMe();
        if (auth.user?.must_change_password) { f.current = f.password; f.password = ''; f.password2 = ''; return; }
        router.replace(String(route.query.next || '/'));
      } catch (e) {
        error.value = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message;
      } finally {
        busy.value = false;
      }
    }
    return { f, error, busy, submit, setupMode, changeMode, protectedApp, auth };
  },
};

