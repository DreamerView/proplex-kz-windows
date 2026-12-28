import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { money, num, date } from '../format.js';
import SettingsForm from '../components/SettingsForm.js';

/** Поля карточки дилера: фирма (клиент) и условия дилера. */
const FIRM = [
  { k: 'name', t: 'Название фирмы', ph: 'ТОО «Окна Плюс»', req: true },
  { k: 'phone', t: 'Телефон', ph: '+7 7__ ___ __ __' },
  { k: 'contact_person', t: 'Контактное лицо', ph: 'Иван Петров' },
  { k: 'email', t: 'E-mail', ph: 'mail@example.kz' },
  { k: 'bin_iin', t: 'БИН / ИИН', ph: '12 цифр' },
  { k: 'address', t: 'Адрес', ph: 'город, улица, дом', wide: true },
];
const KP = [
  { k: 'kp_name', t: 'Название в КП', ph: 'пусто — название фирмы' },
  { k: 'kp_phone', t: 'Телефон в КП', ph: 'пусто — телефон фирмы' },
  { k: 'kp_address', t: 'Адрес в КП', ph: 'пусто — адрес фирмы', wide: true },
];
const KEYS = [...FIRM.map((f) => f.k), ...KP.map((f) => f.k), 'discount_pct', 'markup_pct', 'manager_id', 'note', 'active'];

/**
 * Администрирование → «Дилеры»: фирмы-дилеры, их скидка от обычной цены (пусто — общая из настроек), менеджер завода,
 * наценка для их клиентов по умолчанию, реквизиты для их КП, входы в программу (пользователи с ролью «Дилер»).
 */
export default {
  name: 'DealersView',
  components: { SettingsForm },
  template: `
    <div class="dls">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <div class="dls__cols">
        <section class="card dls-list">
          <header class="dls-list__head">
            <b>Дилеры <small class="muted">{{ list.filter((d) => d.active).length }}</small></b>
            <small class="muted">щёлкните строку — карточка дилера</small>
            <button type="button" class="btn btn--sm" @click="startNew">＋ Дилер</button>
          </header>
          <div class="table-wrap">
            <table class="table dls-t">
              <thead><tr><th>Название</th><th>Телефон</th><th class="c">Скидка</th><th>Менеджер</th><th class="c">Входов</th><th class="c">Заказов</th><th class="c">Долг</th><th class="c">Активен</th></tr></thead>
              <tbody>
                <tr v-for="d in list" :key="d.id" :class="{ 'is-on': ed && ed.id === d.id, 'is-off': !d.active }" tabindex="0" @click="pick(d)" @keydown.enter="pick(d)">
                  <td><b>{{ d.name }}</b><small v-if="d.contact_person" class="muted dls-t__sub">{{ d.contact_person }}</small></td>
                  <td class="nowrap">{{ d.phone || '—' }}</td>
                  <td class="c" :title="d.discount_pct == null ? 'общая из настроек' : 'своя скидка'">{{ pct(d.discount_eff) }}%<small v-if="d.discount_pct == null" class="muted dls-t__sub">общая</small></td>
                  <td>{{ d.manager_name || '—' }}</td>
                  <td class="c">{{ d.logins_active }}<small v-if="d.logins > d.logins_active" class="muted"> / {{ d.logins }}</small></td>
                  <td class="c">{{ d.orders }}<small v-if="d.drafts" class="muted dls-t__sub" title="Черновики — ещё не отправлены">+{{ d.drafts }} черн.</small></td>
                  <td class="c" :class="{ 'text-danger': d.debt > 0 }">{{ d.debt > 0 ? money(d.debt) : '—' }}</td>
                  <td class="c"><span class="pill pill--xs" :class="d.active ? 'pill--green' : 'pill--gray'">{{ d.active ? 'да' : 'нет' }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="loaded && !list.length" class="muted small">Дилеров пока нет. «＋ Дилер» — фирма, её скидка и менеджер; затем добавьте ей вход в программу.</p>
        </section>

        <!-- Карточка дилера -->
        <section v-if="ed" class="card dls-ed">
          <header class="dls-ed__head">
            <div><b>{{ ed.id ? ed.name || 'Дилер' : 'Новый дилер' }}</b>
              <small class="muted">{{ ed.id ? 'с ' + date(cur?.created_at) : 'заполните и нажмите «Создать»' }}</small></div>
            <router-link v-if="ed.id" :to="{ path: '/orders', query: { dealer: ed.id } }" class="btn btn--ghost btn--sm">Заказы дилера</router-link>
            <label class="sw" title="Выключенный дилер не может входить и создавать заказы; его заказы остаются">
              <input type="checkbox" v-model="ed.active"><span class="sw__track"></span><span class="sw__t">{{ ed.active ? 'Активен' : 'Выключен' }}</span></label>
          </header>

          <h4 class="dls-h">Фирма</h4>
          <div class="dls-grid">
            <label v-for="f in FIRM" :key="f.k" class="opt-f" :class="{ 'dls-wide': f.wide }"><span>{{ f.t }}<i v-if="f.req" class="dls-req">*</i></span>
              <input v-model.trim="ed[f.k]" :placeholder="f.ph" :class="{ 'is-invalid': errs[f.k] }"><small v-if="errs[f.k]" class="error">{{ errs[f.k] }}</small></label>
          </div>

          <h4 class="dls-h">Условия</h4>
          <div class="dls-grid">
            <label class="opt-f"><span>Скидка от обычной цены, %</span>
              <input v-model="ed.discount_pct" type="number" inputmode="decimal" min="0" max="100" step="0.5" class="dls-num" :placeholder="'общая: ' + pct(defDisc)" :class="{ 'is-invalid': errs.discount_pct }">
              <small v-if="errs.discount_pct" class="error">{{ errs.discount_pct }}</small></label>
            <label class="opt-f"><span>Наценка для его клиентов по умолчанию, %</span>
              <input v-model="ed.markup_pct" type="number" inputmode="decimal" min="0" max="1000" step="1" class="dls-num" placeholder="без наценки" :class="{ 'is-invalid': errs.markup_pct }">
              <small v-if="errs.markup_pct" class="error">{{ errs.markup_pct }}</small></label>
            <label class="opt-f dls-wide"><span>Менеджер завода</span>
              <select v-model="ed.manager_id" :class="{ 'is-invalid': errs.manager_id }">
                <option value="">— не назначен —</option>
                <option v-for="u in managers" :key="u.id" :value="String(u.id)">{{ u.name }}</option></select>
              <small v-if="errs.manager_id" class="error">{{ errs.manager_id }}</small></label>
          </div>
          <p class="muted small adm-about">Дилер видит цену уже со своей скидкой. Наценку для своих клиентов он может поменять в каждом заказе. Менеджер видит его заказы и отвечает на звонки.</p>

          <h4 class="dls-h">Реквизиты для КП дилера <small class="muted">— их видит его клиент</small></h4>
          <div class="dls-grid">
            <label v-for="f in KP" :key="f.k" class="opt-f" :class="{ 'dls-wide': f.wide }"><span>{{ f.t }}</span><input v-model.trim="ed[f.k]" :placeholder="f.ph"></label>
          </div>
          <label class="opt-f"><span>Примечание <small class="muted">(видно только здесь)</small></span><textarea v-model="ed.note" rows="2" placeholder="условия договора, оплата, особенности"></textarea></label>

          <footer class="dls-ed__foot">
            <span class="muted small">{{ dirty ? 'Есть несохранённые изменения' : ed.id ? 'Сохранено' : '' }}</span>
            <button type="button" class="btn btn--ghost btn--sm" @click="ed = null">Закрыть</button>
            <button type="button" class="btn btn--sm" :disabled="busy || (!!ed.id && !dirty)" @click="save">{{ ed.id ? 'Сохранить' : 'Создать' }}</button>
          </footer>

          <!-- Входы дилера: пользователи с ролью «Дилер» этой фирмы -->
          <template v-if="ed.id">
            <h4 class="dls-h">Входы в программу <small class="muted">— логин и пароль для сотрудников дилера</small></h4>
            <div v-for="u in cur?.users || []" :key="u.id" class="dls-login" :class="{ 'is-off': !u.active }">
              <span class="dls-login__who"><b>{{ u.name }}</b><small class="muted">{{ u.login }} · {{ u.last_login_at ? 'вход ' + date(u.last_login_at) : 'не входил' }}</small></span>
              <template v-if="pw.id === u.id">
                <input v-model="pw.value" type="password" autocomplete="new-password" placeholder="новый пароль, от 8 символов" class="dls-login__pw">
                <button type="button" class="btn btn--sm" :disabled="busy" @click="savePw(u)">Сохранить</button>
                <button type="button" class="btn btn--ghost btn--sm" @click="pw.id = null">Отмена</button>
              </template>
              <template v-else>
                <button type="button" class="btn btn--ghost btn--sm" @click="pw.id = u.id; pw.value = ''">Новый пароль</button>
                <label class="sw" :title="u.active ? 'Может входить' : 'Отключён'"><input type="checkbox" :checked="!!u.active" :disabled="busy" @change="setUserActive(u, $event.target.checked)"><span class="sw__track"></span><span class="sw__t">{{ u.active ? 'вход открыт' : 'отключён' }}</span></label>
              </template>
            </div>
            <p v-if="!(cur?.users || []).length" class="muted small">Входов пока нет — добавьте, иначе дилер не сможет войти.</p>
            <form v-if="addOpen" class="dls-add" @submit.prevent="addLogin">
              <label class="opt-f"><span>Логин</span><input v-model.trim="nu.login" autocomplete="off" placeholder="oknaplus"></label>
              <label class="opt-f"><span>Имя</span><input v-model.trim="nu.name" placeholder="Иван Петров"></label>
              <label class="opt-f"><span>Пароль</span><input v-model="nu.password" type="password" autocomplete="new-password" placeholder="не короче 8 символов"></label>
              <label class="opt-f"><span>Телефон</span><input v-model.trim="nu.phone" placeholder="+7…"></label>
              <div class="dls-add__btns">
                <button type="submit" class="btn btn--sm" :disabled="busy">Добавить вход</button>
                <button type="button" class="btn btn--ghost btn--sm" @click="addOpen = false">Отмена</button>
              </div>
            </form>
            <button v-else type="button" class="btn btn--ghost btn--sm dls-addbtn" @click="openAdd">＋ Добавить вход</button>
          </template>
        </section>
        <section v-else class="card dls-ed dls-ed--empty">
          <p class="muted">← Выберите дилера в списке: скидка, менеджер, реквизиты, входы.<br>Или «＋ Дилер» — новый.</p>
        </section>
      </div>

      <details class="card dls-set adm-fold" :open="setOpen" @toggle="setOpen = $event.target.open">
        <summary><b>Общие условия для дилеров</b><small class="muted">общая скидка {{ pct(defDisc) }}% · монтаж {{ install ? 'можно' : 'нельзя' }} · срок изготовления, напоминание о готовности</small></summary>
        <p class="muted small adm-about">Скидка всем дилерам, у кого не указана своя, можно ли им заказывать монтаж, срок изготовления сейчас (дилер видит его при заявке как ориентир загрузки цеха; менеджер меняет его и в «Заказах») и за сколько дней предупредить дилера о готовности. Сохраняется при выходе из поля.</p>
        <settings-form grp="dealer" @saved="load"/>
      </details>
    </div>
  `,
  setup() {
    const route = useRoute();
    const list = ref([]);
    const defDisc = ref(0);
    const install = ref(false);
    const users = ref([]);
    const ed = ref(null);
    const cur = ref(null); // карточка с сервера (входы, дата)
    const errs = ref({});
    const error = ref('');
    const busy = ref(false);
    const loaded = ref(false);
    const addOpen = ref(false);
    const nu = ref({ login: '', name: '', password: '', phone: '' });
    const pw = ref({ id: null, value: '' });
    let orig = '';

    const pct = (v) => num(v, +v % 1 ? 1 : 0);
    const managers = computed(() => users.value.filter((u) => +u.active === 1 && !['worker', 'dealer'].includes(u.role)));
    const snap = (e) => JSON.stringify(KEYS.map((k) => (e[k] == null ? '' : String(e[k]))));
    const dirty = computed(() => !!ed.value && snap(ed.value) !== orig);
    const msg = (e) => (e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message);

    async function load() {
      try {
        const r = await api.dealers();
        list.value = r.data || [];
        defDisc.value = +r.default_discount_pct || 0;
        install.value = !!r.install;
      } catch (e) { error.value = e.message; } finally { loaded.value = true; }
    }
    onMounted(async () => {
      await Promise.all([load(), api.users().then((r) => (users.value = r.data || [])).catch(() => {})]);
      const d = route.query.id && list.value.find((x) => String(x.id) === String(route.query.id));
      if (d) pick(d);
    });

    function toEd(d) {
      const e = { id: d.id || null };
      for (const k of KEYS) e[k] = d[k] == null ? '' : d[k];
      e.manager_id = d.manager_id ? String(d.manager_id) : '';
      e.active = d.id ? !!+d.active : true;
      return e;
    }
    async function pick(d) {
      error.value = '';
      errs.value = {};
      addOpen.value = false;
      pw.value = { id: null, value: '' };
      cur.value = d;
      ed.value = toEd(d);
      orig = snap(ed.value);
      try {
        const card = (await api.dealerCard(d.id)).data;
        if (ed.value?.id === d.id) cur.value = card; // пока грузилось, могли открыть другого
      } catch (e) { if (ed.value?.id === d.id) error.value = e.message; }
    }
    function startNew() {
      error.value = '';
      errs.value = {};
      cur.value = null;
      ed.value = toEd({});
      orig = snap(ed.value);
    }
    async function save() {
      error.value = '';
      errs.value = {};
      busy.value = true;
      const e = ed.value;
      const data = {};
      for (const k of KEYS) data[k] = e[k];
      data.discount_pct = e.discount_pct === '' || e.discount_pct == null ? null : +e.discount_pct;
      data.markup_pct = e.markup_pct === '' || e.markup_pct == null ? null : +e.markup_pct;
      data.manager_id = e.manager_id ? +e.manager_id : null;
      data.active = e.active ? 1 : 0;
      try {
        const r = e.id ? await api.updateDealer(e.id, data) : await api.createDealer(data);
        await load();
        cur.value = r.data;
        ed.value = toEd(r.data);
        orig = snap(ed.value);
        if (!e.id) openAdd(); // новый дилер — сразу предложить вход
      } catch (err) {
        errs.value = err.errors || {};
        error.value = msg(err);
      } finally { busy.value = false; }
    }

    // ----- Входы дилера: пользователи с ролью «Дилер» -----
    function openAdd() {
      nu.value = { login: '', name: ed.value?.contact_person || '', password: '', phone: ed.value?.phone || '' };
      addOpen.value = true;
    }
    async function refreshCard() {
      cur.value = (await api.dealerCard(ed.value.id)).data;
      await load();
    }
    async function addLogin() {
      error.value = '';
      busy.value = true;
      try {
        await api.createUser({ ...nu.value, role: 'dealer', dealer_id: ed.value.id, caps: null });
        addOpen.value = false;
        await refreshCard();
      } catch (e) { error.value = msg(e); } finally { busy.value = false; }
    }
    async function setUserActive(u, on) {
      error.value = '';
      busy.value = true;
      try { await api.updateUser(u.id, { active: on }); await refreshCard(); } catch (e) { error.value = msg(e); await refreshCard().catch(() => {}); } finally { busy.value = false; }
    }
    async function savePw(u) {
      error.value = '';
      if (String(pw.value.value || '').length < 8) { error.value = 'Пароль не короче 8 символов'; return; }
      busy.value = true;
      try { await api.updateUser(u.id, { password: pw.value.value }); pw.value = { id: null, value: '' }; } catch (e) { error.value = msg(e); } finally { busy.value = false; }
    }

    const setOpen = ref(false);
    return { setOpen, load, list, defDisc, install, managers, ed, cur, errs, error, busy, loaded, dirty, addOpen, nu, pw, FIRM, KP,
      pct, pick, startNew, save, openAdd, addLogin, setUserActive, savePw, money, date };
  },
};
