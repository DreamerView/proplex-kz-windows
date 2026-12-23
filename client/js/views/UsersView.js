import { ref, computed, onMounted, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { auth, loadMe } from '../auth.js';
import { date } from '../format.js';

/** Что делает роль — одной строкой в списке. */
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
      <p v-if="error && !ed" class="alert alert--error">{{ error }}</p>
      <!-- Места по лицензии (копия программы, подключённая к панели копий): занято из лимита по группам -->
      <div v-if="seats && auth.user?.role==='admin'" class="lic-seats">
        <span class="muted small">Места по лицензии:</span>
        <span v-for="x in seats" :key="x.g" class="lic-seat" :class="{ 'is-full': x.limit !== null && x.used >= x.limit, 'is-over': x.limit !== null && x.used > x.limit }"
              :title="x.limit === null ? 'без ограничения' : (x.used > x.limit ? 'больше лимита — новых в эту группу добавить нельзя' : x.used >= x.limit ? 'мест больше нет' : 'свободно: ' + (x.limit - x.used))">
          {{ x.t }} <b>{{ x.used }}</b><template v-if="x.limit !== null"> из <b>{{ x.limit }}</b></template><template v-else> · без ограничения</template></span>
        
      </div>

      <section class="people-v2">
        <header class="people-head">
          <b>Сотрудники · {{visibleUsers.length}}</b>
          <input v-model.trim="q" type="search" placeholder="Поиск" aria-label="Поиск по имени, логину или роли">
          <button class="btn btn--sm" :disabled="auth.setup || busy" @click="startNew">＋ Пользователь</button>
        </header>
        <section v-if="ed" class="usr-ed" ref="editBlock">
          <span v-if="error" role="alert" class="text-danger">{{error}}</span>
          <header class="usr-ed__head">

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

          <div class="person-role">
            <label>Роль <select :value="ed.role" @change="setRole($event.target.value)">
              <option v-for="r in roles" :key="r.v" :value="r.v">{{r.t}}</option>
            </select></label>
            <small class="muted">{{ROLE_ABOUT[ed.role]}}</small>
          </div>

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
            <button class="btn btn--ghost btn--sm" :disabled="busy" @click="closeEditor">Закрыть</button>
            <button class="btn btn--sm" :disabled="busy || (!!ed.id && !dirty)" @click="save">{{ ed.id ? 'Сохранить' : 'Создать' }}</button>
          </footer>
        </section>
        <div class="people-scroll">
          <table class="people-list">
            <thead><tr><th>Сотрудник</th><th>Логин</th><th>Роль</th><th>Доступ</th><th>Последний вход</th></tr></thead>
            <tbody>
              <tr v-for="u in visibleUsers" :key="u.id" :class="{'is-on':ed?.id===u.id,'is-off':u.active==0}" @click="pick(u)">
                <td><button class="link-btn" type="button" :disabled="busy" @click.stop="pick(u)">{{u.name}}</button> <small v-if="u.id===auth.user?.id">вы</small></td>
                <td>{{u.login}}</td>
                <td>{{roleName(u.role)}}<small v-for="t in tagsOf(u)" :key="t.t" :title="t.h || ''"> · {{t.t}}</small></td>
                <td>{{u.active==1?'Разрешён':'Закрыт'}}</td>
                <td>{{u.last_login_at?date(u.last_login_at):'Не входил'}}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="!visibleUsers.length && !auth.setup" class="muted small">{{q?'Никого не нашли':'Добавьте первого сотрудника'}}</p>
      </section>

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

    const q=ref(''),editBlock=ref(null);
    const visibleUsers=computed(()=>{
      const search=q.value.toLowerCase();
      return list.value.filter(u=>[u.name,u.login,roleName(u.role),u.phone].join(' ').toLowerCase().includes(search));
    });
    /** Пометки человека в списке: участок сборщика, фирма дилера, свои права, отключён. */
    const tagsOf = (u) => [
      u.role === 'worker' && u.area ? { t: u.area === 'install' ? 'монтаж' : 'цех', c: 'usr-own--info' } : null,
      u.role === 'dealer' && u.dealer_name ? { t: u.dealer_name, c: 'usr-own--info' } : null,
      u.caps && !['admin', 'worker', 'dealer'].includes(u.role) ? { t: 'свои права', c: '', h: 'У сотрудника свои права — не как у роли' } : null,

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

    const discard=()=>!busy.value && (!dirty.value || confirm('Закрыть без сохранения изменений?'));
    function closeEditor(){
      if(discard()){ ed.value=null; pwOpen.value=false; error.value=''; }
    }
    function pick(u, afterSave=false) {
      if(!afterSave && (ed.value?.id===u.id || !discard())) return;
      nextTick(()=>editBlock.value?.scrollIntoView({block:'nearest'}));
      error.value = '';
      pwOpen.value = false;
      ed.value = { id: u.id, name: u.name, login: u.login, phone: u.phone || '', role: u.role, active: u.active == 1, password: '', area: u.area || 'shop',
        own: u.caps && u.role !== 'admin' && u.role !== 'dealer' ? u.caps.split(',').filter(Boolean) : null, dealer_id: u.dealer_id ? String(u.dealer_id) : '' };
      orig = snap(ed.value);
    }
    function startNew() {
      if(!discard()) return;
      nextTick(()=>editBlock.value?.scrollIntoView({block:'nearest'}));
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
        if (u) pick(u,true); else ed.value = null;
      } catch (err) { error.value = msg(err); } finally { busy.value = false; }
    }
    return { q, visibleUsers, editBlock, closeEditor, tagsOf, mxOpen, setMx, capsOpen, capTotal, capCount, auth, list, seats, roles, groups, error, busy, ed, pwOpen, dirty, dealers, ROLE_ABOUT, AREAS, roleCaps, roleName, tone, initials, pick, startNew, has, roleHas, toggle, setRole, save, date };
  },
};
