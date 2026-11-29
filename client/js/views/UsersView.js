import { ref, reactive, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { auth, loadMe } from '../auth.js';
import { date } from '../format.js';

/** Пользователи и роли: кто входит в программу и что ему можно. */
export default {
  name: 'UsersView',
  template: `
    <div class="users-page">
      <div v-if="auth.setup" class="card users-setup">
        <b>Пользователей ещё нет.</b> Сначала создайте администратора — <router-link to="/login">создать</router-link>. После этого вход по общему паролю отключится,
        каждый сотрудник войдёт под своим логином.
      </div>
      <div class="card">
        <div class="card__head"><h2 class="card__title">Пользователи</h2>
          <button class="btn btn--sm" :disabled="auth.setup" @click="startNew">+ Пользователь</button></div>
        <p v-if="error" class="alert alert--error">{{ error }}</p>
        <table class="table table--dense">
          <thead><tr><th>Имя</th><th>Логин</th><th>Роль</th><th>Телефон</th><th>Последний вход</th><th>Вкл</th><th></th></tr></thead>
          <tbody>
            <tr v-for="u in list" :key="u.id" :class="{ 'is-off': u.active == 0 }">
              <td><b>{{ u.name }}</b><span v-if="auth.user && auth.user.id === u.id" class="pill pill--blue">это вы</span></td>
              <td>{{ u.login }}</td>
              <td><select :value="u.role" @change="save(u, { role: $event.target.value })"><option v-for="r in roles" :key="r.v" :value="r.v">{{ r.t }}</option></select></td>
              <td><input :value="u.phone || ''" placeholder="—" @change="save(u, { phone: $event.target.value })"></td>
              <td class="muted small">{{ u.last_login_at ? date(u.last_login_at) + ' ' + u.last_login_at.slice(11, 16) : 'не входил' }}</td>
              <td><label class="switch"><input type="checkbox" :checked="u.active == 1" @change="save(u, { active: $event.target.checked })"><span></span></label></td>
              <td><button class="btn btn--ghost btn--xs" @click="pwFor = u; pw = ''">Сменить пароль</button></td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Новый пользователь -->
      <div v-if="form" class="card users-form">
        <h3 class="card__title">Новый пользователь</h3>
        <div class="users-form__grid">
          <label>Имя<input v-model.trim="form.name" placeholder="Айгерим Сатпаева"></label>
          <label>Логин<input v-model.trim="form.login" placeholder="aigerim"></label>
          <label>Роль<select v-model="form.role"><option v-for="r in roles" :key="r.v" :value="r.v">{{ r.t }}</option></select></label>
          <label>Телефон<input v-model.trim="form.phone" placeholder="+7…"></label>
          <label>Пароль<input v-model="form.password" type="password" autocomplete="new-password" placeholder="не короче 8 символов"></label>
        </div>
        <p class="muted small">Может: {{ capsText(form.role) }}</p>
        <div class="btn-row"><button class="btn btn--sm" @click="create">Создать</button><button class="btn btn--ghost btn--sm" @click="form = null">Отмена</button></div>
      </div>

      <!-- Пароль -->
      <div v-if="pwFor" class="card users-form">
        <h3 class="card__title">Новый пароль — {{ pwFor.name }}</h3>
        <div class="users-form__grid"><label>Пароль<input v-model="pw" type="password" autocomplete="new-password" placeholder="не короче 8 символов"></label></div>
        <div class="btn-row"><button class="btn btn--sm" @click="setPw">Сохранить</button><button class="btn btn--ghost btn--sm" @click="pwFor = null">Отмена</button></div>
      </div>

      <div class="card">
        <h3 class="card__title">Роли — что видит и может каждая</h3>
        <table class="table table--dense roles-table">
          <tbody><tr v-for="r in roles" :key="r.v"><td><b>{{ r.t }}</b></td><td class="small">{{ capsText(r.v) }}</td></tr></tbody>
        </table>
        <p class="muted small">Себестоимость и прибыль видят администратор, технолог и бухгалтер. «Менеджер видит только свои заказы» — настройка в «Компания и КП»
          (у заказа — ответственный).</p>
      </div>
    </div>
  `,
  setup() {
    const list = ref([]);
    const roles = computed(() => auth.roles);
    const error = ref('');
    const form = ref(null);
    const pwFor = ref(null);
    const pw = ref('');
    const load = async () => { try { list.value = (await api.users()).data; } catch (e) { error.value = e.message; } };
    onMounted(load);
    const capsText = (role) => {
      const caps = roles.value.find((r) => r.v === role)?.caps || [];
      return caps.includes('*') ? 'всё' : caps.map((c) => auth.capNames[c] || c).join(', ');
    };
    const msg = (e) => (e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message);
    async function save(u, patch) {
      error.value = '';
      try { await api.updateUser(u.id, patch); await load(); if (auth.user?.id === u.id) await loadMe(); } catch (e) { error.value = msg(e); await load(); }
    }
    const startNew = () => { form.value = { name: '', login: '', role: 'manager', phone: '', password: '' }; };
    async function create() {
      error.value = '';
      try { await api.createUser(form.value); form.value = null; await load(); } catch (e) { error.value = msg(e); }
    }
    async function setPw() {
      error.value = '';
      try { await api.updateUser(pwFor.value.id, { password: pw.value }); pwFor.value = null; } catch (e) { error.value = msg(e); }
    }
    return { auth, list, roles, error, form, pwFor, pw, save, startNew, create, setPw, capsText, date };
  },
};
