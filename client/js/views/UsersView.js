import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { auth, loadMe } from '../auth.js';
import { date } from '../format.js';

/** Что делает роль — одной строкой на плитке. */
const ROLE_ABOUT = {
  admin: 'всё, включая пользователей и обновления',
  manager: 'заказы, клиенты, расчёт, оплаты, документы',
  technologist: 'настройки, расчёт, цех, раскрой, закупка',
  shop: 'задания в цех и отметки этапов',
  accountant: 'оплаты, документы, себестоимость, закупка',
  measurer: 'замеры и расчёт своих заказов',
  installer: 'смотрит заказы и задания в цех',
  worker: 'только личный кабинет: смена, обучение, тесты',
  dealer: 'фирма-дилер: расчёт по своей цене, свои заказы и КП своим клиентам',
};
const ROLE_TONE = { admin: 'red', manager: 'blue', technologist: 'violet', shop: 'orange', accountant: 'green', measurer: 'teal', installer: 'gray', worker: 'amber', dealer: 'teal' };
/** Участок сборщика / монтажника — от него зависят уроки и итоговый тест. */
const AREAS = [{ v: 'shop', t: 'Цех — сборщик' }, { v: 'install', t: 'Монтаж — монтажник' }];

/**
 * Пользователи и права: кто входит в программу и что ему можно.
 * Роль задаёт права по умолчанию; галочками можно дать человеку свои — больше или меньше, чем у роли.
 */
export default {
  name: 'UsersView',
  template: `
    <div class="usr">
      <div v-if="auth.setup" class="card users-setup">
        <b>Пользователей ещё нет.</b> Сначала создайте администратора — <router-link to="/login">создать</router-link>. После этого вход по общему паролю отключится,
        каждый сотрудник войдёт под своим логином.
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <!-- Места по лицензии (копия программы, подключённая к панели копий): занято из лимита по группам -->
      <div v-if="seats" class="lic-seats">
        <span class="muted small">Места по лицензии:</span>
        <span v-for="x in seats" :key="x.g" class="lic-seat" :class="{ 'is-full': x.limit !== null && x.used >= x.limit, 'is-over': x.limit !== null && x.used > x.limit }"
              :title="x.limit === null ? 'без ограничения' : (x.used > x.limit ? 'больше лимита — новых в эту группу добавить нельзя' : x.used >= x.limit ? 'мест больше нет' : 'свободно: ' + (x.limit - x.used))">
          {{ x.t }} <b>{{ x.used }}</b><template v-if="x.limit !== null"> из <b>{{ x.limit }}</b></template><template v-else> · без ограничения</template></span>
        <span class="muted small">Уволенный (выключенный) сотрудник место освобождает. Больше мест — у поставщика программы.</span>
      </div>

      <div class="usr__cols">
        <!-- Список: кто есть -->
        <section class="card usr-list">
          <header class="usr-list__head">
            <b>Сотрудники <small class="muted">{{ list.filter((u) => u.active == 1).length }}</small></b>
            <button class="btn btn--sm" :disabled="auth.setup" @click="startNew">＋ Пользователь</button>
          </header>
          <input v-if="list.length > 8" v-model.trim="q" type="search" class="usr-find" placeholder="Найти: имя или логин">
          <!-- По ролям: заголовок группы — роль и сколько человек; щелчок по человеку — его карточка справа -->
          <div v-for="g in listGroups" :key="g.v" class="usr-grp">
            <div class="usr-grp__h"><span class="usr-ava usr-ava--xs" :class="'usr-ava--' + tone(g.v)">{{ g.t.slice(0, 1) }}</span>{{ g.t }} <small>{{ g.users.length }}</small></div>
            <button v-for="u in g.users" :key="u.id" type="button" class="usr-row" :class="{ 'is-on': ed && ed.id === u.id, 'is-off': u.active == 0 }" @click="pick(u)">
              <span class="usr-ava" :class="'usr-ava--' + tone(u.role)">{{ initials(u.name) }}</span>
              <span class="usr-row__main">
                <b>{{ u.name }}<small v-if="auth.user && auth.user.id === u.id" class="usr-me">вы</small></b>
                <small>{{ u.login }} · {{ u.last_login_at ? 'вход ' + date(u.last_login_at) : 'не входил' }}</small>
                <span v-if="tagsOf(u).length" class="usr-row__tags">
                  <small v-for="t in tagsOf(u)" :key="t.t" class="usr-own" :class="t.c" :title="t.h || ''">{{ t.t }}</small></span>
              </span>
              <span class="usr-row__go" aria-hidden="true">›</span>
            </button>
          </div>
          <p v-if="!list.length && !auth.setup" class="muted small">Пока никого — добавьте первого сотрудника.</p>
        </section>

        <!-- Карточка: данные, роль, права -->
        <section v-if="ed" class="card usr-ed">
          <header class="usr-ed__head">
            <span class="usr-ava usr-ava--lg" :class="'usr-ava--' + tone(ed.role)">{{ initials(ed.name) || '＋' }}</span>
            <div><b>{{ ed.id ? ed.name : 'Новый сотрудник' }}</b><small class="muted">{{ ed.id ? 'логин ' + ed.login : 'заполните и нажмите «Создать»' }}</small></div>
            <label v-if="ed.id" class="sw usr-ed__on" title="Отключённый не может войти; его заказы и история остаются">
              <input type="checkbox" v-model="ed.active"><span class="sw__track"></span><span class="sw__t">{{ ed.active ? 'Может входить' : 'Отключён' }}</span></label>
          </header>

          <div class="usr-ed__grid">
            <label class="opt-f"><span>Имя</span><input v-model.trim="ed.name" placeholder="Айгерим Сатпаева"></label>
            <label class="opt-f"><span>Логин</span><input v-model.trim="ed.login" placeholder="aigerim" autocomplete="off"></label>
            <label class="opt-f"><span>Телефон</span><input v-model.trim="ed.phone" placeholder="+7…"></label>
            <label v-if="!ed.id || pwOpen" class="opt-f"><span>{{ ed.id ? 'Новый пароль' : 'Пароль' }}</span>
              <input v-model="ed.password" type="password" autocomplete="new-password" placeholder="не короче 8 символов"></label>
            <div v-else class="opt-f"><span>Пароль</span><button type="button" class="btn btn--ghost btn--sm" @click="pwOpen = true">Сменить пароль</button></div>
          </div>
          <p v-if="ed.role === 'worker' && (!ed.id || pwOpen)" class="muted small usr-note">Это временный пароль: при входе сотрудник задаст свой{{ ed.id ? '' : ', сфотографируется, заполнит данные и загрузит удостоверение' }}.</p>

          <h4 class="usr-h">Роль <small class="muted">— права по умолчанию; ниже их можно поправить</small></h4>
          <div class="usr-roles">
            <button v-for="r in roles" :key="r.v" type="button" class="usr-role" :class="{ 'is-on': ed.role === r.v }" :title="ROLE_ABOUT[r.v] || ''" @click="setRole(r.v)">
              <span class="usr-ava usr-ava--sm" :class="'usr-ava--' + tone(r.v)">{{ r.t.slice(0, 1) }}</span><b>{{ r.t }}</b>
            </button>
          </div>
          <p class="muted small usr-role-about">«{{ roleName(ed.role) }}» — {{ ROLE_ABOUT[ed.role] || '' }}</p>

          <template v-if="ed.role === 'worker'">
            <h4 class="usr-h">Участок <small class="muted">— какие уроки и итоговый тест он проходит</small></h4>
            <div class="seg">
              <button v-for="a in AREAS" :key="a.v" type="button" :class="{ 'is-active': ed.area === a.v }" @click="ed.area = a.v">{{ a.t }}</button>
            </div>
            <p class="muted small">Сборщик / монтажник входит под своим логином и видит <b>только личный кабинет</b>: «Пришёл / Ушёл», профиль с фото и удостоверением, уроки и тесты.
              Расчёт, заказы, клиенты и справочники ему закрыты. Его отметки и результаты — в «Отдел кадров».</p>
          </template>
          <!-- Дилер: вход только в раздел своей фирмы-дилера; права галочками ему не действуют -->
          <template v-if="ed.role === 'dealer'">
            <h4 class="usr-h">Дилер <small class="muted">— чей это вход; скидка, менеджер и реквизиты — в <router-link to="/dealers">«Дилеры»</router-link></small></h4>
            <select v-model="ed.dealer_id" class="usr-dealer">
              <option value="">— выберите дилера —</option>
              <option v-for="d in dealers" :key="d.id" :value="String(d.id)">{{ d.name }}{{ d.active ? '' : ' (выключен)' }}</option></select>
            <p class="muted small">Дилер входит под своим логином и видит <b>только свой раздел</b>: расчёт по своей цене, свои заказы и КП своим клиентам.
              Цены завода, себестоимость, другие заказы и справочники ему закрыты.</p>
          </template>
          <!-- Права по разделам — свёрнуты: раскрыть, чтобы дать больше или меньше, чем у роли -->
          <details v-if="ed.role !== 'worker' && ed.role !== 'dealer'" class="usr-caps-d" :open="!!ed.own || capsOpen" @toggle="capsOpen = $event.target.open">
            <summary>Права <small class="muted">· отмечено {{ capCount }} из {{ capTotal }}</small>
              <small v-if="ed.role === 'admin'" class="muted">— у администратора всё</small>
              <template v-else-if="ed.own"><small class="usr-own">свои права</small>
                <button type="button" class="link-btn small" @click.prevent="ed.own = null">вернуть как у роли «{{ roleName(ed.role) }}»</button></template>
              <small v-else class="muted">— как у роли «{{ roleName(ed.role) }}»; раскройте, чтобы дать больше или меньше</small></summary>
            <div class="usr-caps" :class="{ 'is-ro': ed.role === 'admin' }">
              <div v-for="g in groups" :key="g.t" class="usr-cap-g">
                <b>{{ g.t }}</b>
                <label v-for="cp in g.caps" :key="cp" class="usr-cap" :class="{ 'is-diff': ed.own && has(cp) !== roleHas(cp) }">
                  <input type="checkbox" :checked="has(cp)" :disabled="ed.role === 'admin'" @change="toggle(cp, $event.target.checked)">
                  <span>{{ auth.capNames[cp] || cp }}</span>
                </label>
              </div>
            </div>
          </details>
          <p v-if="ed.role !== 'admin' && ed.role !== 'worker' && ed.role !== 'dealer' && has('users')" class="alert usr-warn">Право «пользователи и права» позволяет назначать роли и права всем — по сути это администратор.</p>

          <footer class="usr-ed__foot">
            <span class="muted small">{{ dirty ? 'Есть несохранённые изменения' : (ed.id ? 'Сохранено' : '') }}</span>
            <button class="btn btn--ghost btn--sm" @click="ed = null; pwOpen = false">Закрыть</button>
            <button class="btn btn--sm" :disabled="busy || (!!ed.id && !dirty)" @click="save">{{ ed.id ? 'Сохранить' : 'Создать' }}</button>
          </footer>
        </section>
        <section v-else class="card usr-ed usr-ed--empty">
          <p class="muted">Выберите сотрудника слева, чтобы поменять роль, права или пароль — или добавьте нового.</p>
        </section>
      </div>

      <!-- Матрица: что умеет каждая роль -->
      <details class="card usr-mx" :open="mxOpen" @toggle="setMx($event.target.open)">
        <summary class="usr-mx__sum"><b>Роли — что видит и может каждая</b> <small class="muted">таблица прав по ролям · {{ mxOpen ? 'свернуть' : 'раскрыть' }}</small></summary>
        <div class="table-wrap">
          <table class="spec-t usr-mx__t">
            <thead><tr><th>Право</th><th v-for="r in roles" :key="r.v" class="c">{{ r.t }}</th></tr></thead>
            <tbody v-for="g in groups" :key="g.t">
              <tr class="spec-t__grp"><td :colspan="roles.length + 1"><b>{{ g.t }}</b></td></tr>
              <tr v-for="cp in g.caps" :key="cp">
                <td>{{ auth.capNames[cp] || cp }}</td>
                <td v-for="r in roles" :key="r.v" class="c"><span :class="roleCaps(r.v).includes(cp) || roleCaps(r.v).includes('*') ? 'usr-dot' : 'usr-dot usr-dot--no'"></span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="muted small">Себестоимость и прибыль видят только с правом «видит себестоимость». «Менеджер видит только свои заказы» — настройка в «Компания и КП» (у заказа — ответственный).</p>
      </details>
    </div>
  `,
  setup() {
    const list = ref([]);
    const roles = computed(() => auth.roles);
    const groups = computed(() => auth.capGroups.length ? auth.capGroups : [{ t: 'Права', caps: Object.keys(auth.capNames) }]);
    const error = ref('');
    const busy = ref(false);
    const ed = ref(null);
    const pwOpen = ref(false);
    let orig = '';
    const route = useRoute();
    const seats = ref(null);
    const load = async () => { try { const r = await api.users(); list.value = r.data; seats.value = r.seats || null; } catch (e) { error.value = e.message; } };
    // Дилеры — для входа с ролью «Дилер» (до миграции дилеров списка нет — роль просто без выбора)
    const dealers = ref([]);
    const loadDealers = () => api.dealers().then((r) => (dealers.value = r.data || [])).catch(() => {});
    // Из «Отдел кадров → ＋ Сотрудник»: сразу новая карточка с ролью «Сборщик / монтажник»;
    // из карточки сотрудника (?id=) — его карточка, чтобы сбросить пароль или отключить
    onMounted(async () => {
      await Promise.all([load(), loadDealers()]);
      if (route.query.new === 'worker' && !auth.setup) { startNew(); ed.value.role = 'worker'; orig = snap({ ...ed.value, role: 'manager' }); }
      const u = route.query.id && list.value.find((x) => String(x.id) === String(route.query.id));
      if (u) pick(u);
    });

    // Список по ролям (в порядке ролей), с поиском по имени и логину
    const q = ref('');
    const listGroups = computed(() => {
      const f = q.value.toLowerCase();
      const shown = list.value.filter((u) => !f || String(u.name).toLowerCase().includes(f) || String(u.login).toLowerCase().includes(f));
      const order = roles.value.map((r) => r.v);
      const out = roles.value.map((r) => ({ v: r.v, t: r.t, users: shown.filter((u) => u.role === r.v) }));
      const rest = shown.filter((u) => !order.includes(u.role));
      if (rest.length) out.push({ v: 'other', t: 'Другие', users: rest });
      return out.filter((g) => g.users.length);
    });
    /** Пометки человека в списке: участок сборщика, фирма дилера, свои права, отключён. */
    const tagsOf = (u) => [
      u.role === 'worker' && u.area ? { t: u.area === 'install' ? 'монтаж' : 'цех', c: 'usr-own--info' } : null,
      u.role === 'dealer' && u.dealer_name ? { t: u.dealer_name, c: 'usr-own--info' } : null,
      u.caps && !['admin', 'worker', 'dealer'].includes(u.role) ? { t: 'свои права', c: '', h: 'У сотрудника свои права — не как у роли' } : null,
      u.active == 0 ? { t: 'отключён', c: 'usr-own--off' } : null,
    ].filter(Boolean);
    // Таблица прав по ролям и права в карточке — свёрнуты; раскрытие таблицы запоминается
    const mxOpen = ref(localStorage.getItem('usr.mx') === '1');
    const setMx = (v) => { mxOpen.value = v; try { localStorage.setItem('usr.mx', v ? '1' : '0'); } catch { /* приватный режим */ } };
    const capsOpen = ref(false);
    const capTotal = computed(() => Object.keys(auth.capNames).length);
    const capCount = computed(() => (ed.value ? Object.keys(auth.capNames).filter((cp) => has(cp)).length : 0));
    const roleCaps = (role) => roles.value.find((r) => r.v === role)?.caps || [];
    const roleName = (v) => roles.value.find((r) => r.v === v)?.t || v;
    const tone = (v) => ROLE_TONE[v] || 'gray';
    const initials = (n) => String(n || '').trim().split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase();
    const snap = (e) => JSON.stringify([e.name, e.login, e.phone, e.role, e.active, e.own, e.password, e.area, e.dealer_id]);
    const dirty = computed(() => !!ed.value && snap(ed.value) !== orig);

    function pick(u) {
      error.value = '';
      pwOpen.value = false;
      ed.value = { id: u.id, name: u.name, login: u.login, phone: u.phone || '', role: u.role, active: u.active == 1, password: '', area: u.area || 'shop',
        own: u.caps && u.role !== 'admin' && u.role !== 'dealer' ? u.caps.split(',').filter(Boolean) : null, dealer_id: u.dealer_id ? String(u.dealer_id) : '' };
      orig = snap(ed.value);
    }
    function startNew() {
      error.value = '';
      ed.value = { id: null, name: '', login: '', phone: '', role: 'manager', active: true, password: '', own: null, area: 'shop', dealer_id: '' };
      orig = snap(ed.value);
    }
    const roleHas = (cp) => roleCaps(ed.value.role).includes(cp) || roleCaps(ed.value.role).includes('*');
    const has = (cp) => (ed.value.role === 'admin' ? true : ed.value.own ? ed.value.own.includes(cp) : roleHas(cp));
    function toggle(cp, on) {
      const cur = new Set(ed.value.own || roleCaps(ed.value.role));
      if (on) cur.add(cp); else cur.delete(cp);
      const next = Object.keys(auth.capNames).filter((k) => cur.has(k));
      const base = roleCaps(ed.value.role);
      // Совпало с ролью — снова «как у роли»
      ed.value.own = next.length === base.length && next.every((k) => base.includes(k)) ? null : next;
    }
    function setRole(v) { ed.value.role = v; ed.value.own = null; }

    const msg = (e) => (e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message);
    async function save() {
      error.value = '';
      busy.value = true;
      const e = ed.value;
      const data = { name: e.name, login: e.login, phone: e.phone, role: e.role, caps: e.role === 'admin' || e.role === 'worker' || e.role === 'dealer' ? null : e.own };
      if (e.role === 'worker') data.area = e.area;
      if (e.role === 'dealer') data.dealer_id = e.dealer_id ? +e.dealer_id : null;
      try {
        if (e.id) {
          if (e.password) data.password = e.password;
          data.active = e.active;
          await api.updateUser(e.id, data);
          if (auth.user?.id === e.id) await loadMe();
        } else {
          data.password = e.password;
          e.id = (await api.createUser(data)).data?.id ?? null;
        }
        await load();
        const u = list.value.find((x) => x.id === e.id) || list.value.find((x) => x.login === e.login);
        if (u) pick(u); else ed.value = null;
      } catch (err) { error.value = msg(err); } finally { busy.value = false; }
    }
    return { q, listGroups, tagsOf, mxOpen, setMx, capsOpen, capTotal, capCount, auth, list, seats, roles, groups, error, busy, ed, pwOpen, dirty, dealers, ROLE_ABOUT, AREAS, roleCaps, roleName, tone, initials, pick, startNew, has, roleHas, toggle, setRole, save, date };
  },
};
