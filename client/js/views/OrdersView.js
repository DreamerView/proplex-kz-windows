import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { auth, can } from '../auth.js';
import { money, date, shortNo, matTag } from '../format.js';
import ClientPicker from '../components/ClientPicker.js';

import Ico, { lockTitle } from '../components/Ico.js';
import RowMenu from '../components/RowMenu.js';
import ColsTool, { ColGrip } from '../components/ColsTool.js';
import { useCols } from '../tableCols.js';
import WindowDrawing from '../components/WindowDrawing.js';

// Список с прошлого открытия раздела (до перезагрузки страницы): показывается сразу, свежие данные приходят следом
let memo = null;

/** Долг — с договора и дальше; у заявок и КП клиент ещё ничего не должен. */
const DEBT_FROM = ['contract', 'prepaid', 'production', 'ready', 'installing', 'done'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Заказы и черновики. Поиск и фильтр по этапам.
 */
export default {
  name: 'OrdersView',
  components: { ClientPicker, Ico, RowMenu, WindowDrawing, ColsTool, ColGrip },
  template: `
    <p v-if="unprotected" class="alert alert--error">⚠ Программа открыта без пароля: клиенты, цены и маржа доступны всем, кто знает адрес.
      <router-link to="/login" class="btn btn--xs">Создать администратора</router-link> — после этого вход только по логину и паролю.</p>

    <section class="card ord compact-orders desk-list">
      <header class="desk-bar">

    <div class="quick-material order-folders" title="Новые заказы получают номер при переходе в производство" role="group" aria-label="Списки заказов">
      <button type="button" :aria-pressed="!drafts" @click="switchFolder(false)">Рабочие <small>{{ workCount }}</small></button>
      <button type="button" :aria-pressed="drafts" @click="switchFolder(true)">Черновики <small>{{ draftCount }}</small></button>
    </div>
        <button type="button" class="btn btn--ghost ord__xall" :class="{ 'is-on': allOpen }" :aria-pressed="allOpen" :disabled="!visible.length"
                :title="allOpen ? 'Свернуть изделия у всех заказов' : 'Показать изделия у всех заказов списка'" @click="toggleAllOpen">
          <span class="ord__xall-i" :class="{ 'is-open': allOpen }" aria-hidden="true">›</span>{{ allOpen ? 'Свернуть' : 'Изделия' }}</button>

        <!-- Срок изготовления сейчас — ориентир загрузки цеха для дилеров (видят при заявке); менеджер меняет здесь -->
        <span v-if="lead && (dealerCount || dealerSel)" class="ord-lead">
          <button v-if="!leadEdit" type="button" class="ord-todo__chip ord-lead__chip" :disabled="!canLead"
                  :title="'Дилеры видят при заявке: «срок изготовления ≈ ' + lead.value + ' дн.» — ориентир загрузки цеха.' + (canLead ? ' Нажмите — изменить' : '')" @click="startLead">Срок для дилеров: <b>{{ lead.value }} дн.</b></button>
          <form v-else class="ord-lead__form" @submit.prevent="saveLead" @keydown.esc="leadEdit = false">
            <span>Срок для дилеров</span>
            <input ref="leadEl" v-model="leadIn" type="number" min="0" max="365" step="1" inputmode="numeric" aria-label="Срок изготовления сейчас, дней">
            <span>дн.</span>
            <button type="submit" class="btn btn--xs" :disabled="leadBusy">OK</button>
            <button type="button" class="btn btn--ghost btn--xs" title="Отмена" @click="leadEdit = false">×</button>
          </form>
        </span>
          <button class="btn" @click="creating = !creating">＋ Заказ</button>
<div class="desk-find">
  <input type="search" class="desk-q" v-model.trim="qIn" placeholder="Поиск" aria-label="Поиск заказов">
  <button type="button" class="desk-filter" :class="{'is-on':!!(stage || status || view || objOnly || dealerSel)}" :aria-pressed="!!(stage || status || view || objOnly || dealerSel)" title="Фильтр" aria-label="Фильтр" aria-haspopup="dialog" @click="$refs.listFilter.showModal()">
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M2 3H18L12 10V16L8 18V10Z"/></svg>
  </button>
  <cols-tool :cols="cols" :label="drafts ? 'Колонки черновиков' : 'Колонки рабочих заказов'"/>
  <button type="button" class="desk-clear" v-show="stage || status || view || objOnly || dealerSel" aria-label="Сбросить фильтр" title="Сбросить фильтр" @click="resetFilter()">×</button>
</div>
</header>

      <div v-if="creating" class="ord__new">
          <div v-if="admin67">
            <small>Проект №67 · 170 чертежей, 794 шт. Создать или открыть черновик</small>
            <button v-for="brand in ['Dora','AL HAUSE']" :key="brand" class="btn btn--sm" :disabled="creating67" @click="project67(brand)">№67 · {{brand}}</button>
            <button class="btn btn--sm" :disabled="creating67" @click="project67('RasKon')">№67 · AL HAUSE · RasKon 21.12 · 793 шт.</button>
            <span v-if="creating67">Расчёт…</span>
          </div>
        <b>Новый заказ — выберите клиента</b>
        <client-picker @pick="createOrder" @cancel="creating = false"/>
        <button class="btn btn--ghost btn--sm" @click="createOrder(null)">Без клиента — черновик расчёта</button>
      </div>


      <template v-if="drafts">
        
        <p v-if="calcError" role="alert" class="muted">{{ calcError }}</p>
        <details v-if="loose.length" class="order-loose" :open="!shown.length || !!q">
          <summary>Расчёты без заказа · {{ loose.length }}</summary>
          <router-link v-for="r in loose" :key="r.id" :to="'/calc/'+r.id">
            <span><b>{{ r.name || 'Расчёт' }}</b><small>{{ r.client || 'Без клиента' }} · {{ date(r.updated_at) }}</small></span>
            <strong>{{ money(r.total_price) }} ›</strong>
          </router-link>
        </details>
      </template>
      <p v-if="more && !loading" class="muted small">Показаны новые заказы · старые догружаются…</p>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-else-if="loading" class="muted">Загрузка…</p>
      <p v-else-if="!shown.length" class="muted empty" v-show="!loose.length">{{ drafts ? 'Черновиков не найдено.' : 'Рабочих заказов не найдено.' }}</p>
      <div v-else class="table-wrap">
        <table class="spec-t ord-t">
          <thead><tr><th v-for="c in cols.list" :key="c.k" :class="c.cls" :title="c.title" :aria-label="c.aria" :style="cols.css(c.k)">{{ c.t }}<col-grip v-if="c.fixed !== 'end'" :cols="cols" :k="c.k"/></th></tr></thead>
          <tbody>
            <template v-for="o in visible" :key="o.id">
            <tr tabindex="0" :title="'Заказ ' + o.number + ' — правая кнопка: ' + (drafts ? 'в рабочие, ' : '') + 'копия, замок, печать'"
                :class="{ 'is-lost': o.status === 'lost', 'is-menu': menu && menu.o.id === o.id, 'is-busy': busy === o.id }"
                @click="go($event, o)" @auxclick="$event.button === 1 && openTab('/orders/' + o.id)" @keydown.enter.self="go($event, o)" @contextmenu="openMenu($event, o)">
              <template v-for="c in cols.list" :key="c.k">
              <template v-if="c.k === 'no'"><td class="ord-t__no" :style="cols.css('no')"><button type="button" class="ord-x__tg" :class="{ 'is-open': open[o.id] }" :aria-expanded="!!open[o.id]"
                      :title="open[o.id] ? 'Скрыть изделия' : 'Показать изделия заказа'" @click.stop="toggleOpen(o)" @keydown.enter.stop>›</button><b :title="o.number">{{ String(o.number).startsWith('Ч-') ? '—' : shortNo(o.number) }}</b><span v-if="o.locked_at" class="olock-mark" role="img" :title="lockTitle(o)" :aria-label="lockTitle(o)"><ico n="lockf"/></span></td></template>
              <template v-else-if="c.k === 'date'"><td class="c ord-t__date" :style="cols.css('date')">{{ date(o.created_at) }}</td></template>
              <template v-else-if="c.k === 'cl'"><td v-if="o.dealer_id" class="ord-t__cl" :style="cols.css('cl')"><em class="ord-dlrtag" title="Заказ дилера: клиент заказа — сам дилер">Дилер: {{ o.dealer_name || o.client_name }}</em><small v-if="o.end_client">для клиента: {{ o.end_client }}</small><small class="ord-mobile-info">{{ o.status_label }} · {{ money(o.total) }}</small></td>
              <td v-else class="ord-t__cl" :style="cols.css('cl')"><b>{{ o.client_name || 'без клиента' }}</b><small v-if="o.client_phone">{{ o.client_phone }}</small><small class="ord-mobile-info">{{ o.status_label }} · {{ money(o.total) }}</small></td></template>
              <template v-else-if="c.k === 'obj'"><td class="ord-t__obj" :style="cols.css('obj')"><span><em v-if="+o.is_object" class="ord-objtag" title="Объектовый заказ: свои условия в КП, график оплаты, ход работ по изделиям">объект</em>{{ o.object_address || (+o.is_object ? '' : '—') }}</span>
                <small v-if="o.measure_date && ['new', 'measure'].includes(o.status)" :class="{ 'is-today': o.measure_date === todayIso }">замер {{ date(o.measure_date) }}</small>
                <small v-else-if="o.install_date && !['done', 'lost'].includes(o.status)" :class="{ 'is-today': o.install_date === todayIso, 'is-late': o.install_date < todayIso && o.status !== 'installing' }">монтаж {{ date(o.install_date) }}</small></td></template>
              <template v-else-if="c.k === 'st'"><td class="ord-t__st" :style="cols.css('st')"><span class="ord-st" :class="'ord-st--' + stKind(o.status)">{{ o.status_label }}</span></td></template>
              <template v-else-if="c.k === 'type'"><td class="c" :style="cols.css('type')"><span v-if="+o.n_alu || +o.n_pvc" class="mat-tags"><em v-if="+o.n_alu" class="mat-tag mat-tag--alu" title="В заказе есть алюминиевые изделия">ALU</em><em v-if="+o.n_pvc" class="mat-tag mat-tag--pvc" title="В заказе есть изделия из ПВХ">ПВХ</em></span></td></template>
              <template v-else-if="c.k === 'qty'"><td class="c" :style="cols.css('qty')">{{ +o.items_qty || '—' }}</td></template>
              <template v-else-if="c.k === 'm2'"><td class="c ord-t__m2" :style="cols.css('m2')">{{ +o.items_m2 ? m2(o.items_m2) : '—' }}</td></template>
              <template v-else-if="c.k === 'sum'"><td class="c ord-t__sum" :style="cols.css('sum')">{{ money(o.total) }}</td></template>
              <template v-else-if="c.k === 'paid'"><td class="c ord-t__paid" :style="cols.css('paid')">
                <span v-if="+o.paid > 0 && o.status !== 'lost'" class="ord-paid" :title="'Оплачено ' + payPct(o) + ' %'">
                  <i class="ord-ring" :style="{ '--p': payPct(o) }"></i>{{ money(o.paid) }}</span>
                <span v-else class="ord-none">—</span>
              </td></template>
              <template v-else-if="c.k === 'rest'"><td class="c ord-t__rest" :style="cols.css('rest')">
                <span v-if="o.status === 'lost' || !(+o.total > 0)" class="ord-none">—</span>
                <span v-else-if="payPct(o) >= 100" class="ord-ok">✓ оплачен</span>
                <span v-else-if="DEBT_FROM.includes(o.status)" class="ord-debt" title="Договор заключён — клиент должен">{{ money(rest(o)) }}</span>
                <span v-else class="ord-none" title="Договора ещё нет — клиент пока ничего не должен">до договора</span>
              </td></template>
              <template v-else><td class="ord-t__act"><button type="button" class="ov-ib ov-ib--xs ord-t__more" :title="'Действия с заказом ' + shortNo(o.number)" aria-haspopup="menu"
                      :aria-expanded="!!(menu && menu.o.id === o.id)" @click.stop="openMenu($event, o, true)"><ico n="more"/></button></td></template>
              </template>
            </tr>
            <!-- Раскрытая строка: картинки изделий заказа, у каждой — количество и размер -->
            <tr v-if="open[o.id]" class="ord-x">
              <td colspan="12">
                <p v-if="open[o.id].loading" class="muted small">Загрузка изделий…</p>
                <p v-else-if="open[o.id].error" class="alert alert--error small">{{ open[o.id].error }}</p>
                <p v-else-if="!open[o.id].items.length" class="muted small">В заказе пока нет изделий.</p>
                <div v-else class="ord-x__in">
                  <div class="ord-x__list">
                    <router-link v-for="(it, i) in open[o.id].items" :key="it.id" :to="'/orders/' + o.id + '/items/' + it.id" class="ord-x__it" :title="'Открыть «' + it.name + '» в конструкторе'">
                      <span class="ord-x__pic"><window-drawing v-if="it.snapshot" :geometry="it.snapshot.geometry" compact/></span>
                      <span class="ord-x__qty" :class="{ 'is-many': +it.quantity > 1 }">{{ +it.quantity || 1 }} шт</span>
                      <span class="ord-x__nm">{{ i + 1 }}. {{ it.name }} <em v-if="matTag(it.snapshot)" class="mat-tag" :class="matTag(it.snapshot) === 'ALU' ? 'mat-tag--alu' : 'mat-tag--pvc'" :title="matTag(it.snapshot) === 'ALU' ? 'Алюминий' : 'ПВХ-профиль'">{{ matTag(it.snapshot) }}</em></span>
                      <small>{{ it.snapshot?.description?.size || '' }}</small>
                    </router-link>
                  </div>
                  <div class="ord-x__side">
                    <span>Изделий <b>{{ +o.items_qty || 0 }}</b> шт · <b>{{ m2(o.items_m2) }}</b> м²</span>
                    <span>Сумма <b>{{ money(o.total) }}</b></span>
                    <span class="ord-x__btns">
                      <router-link :to="'/orders/' + o.id" class="btn btn--ghost btn--xs">Открыть заказ</router-link>
                      <a :href="'/orders/' + o.id + '/kp'" class="btn btn--ghost btn--xs" @click.prevent="openTab('/orders/' + o.id + '/kp')">КП</a>
                    </span>
                  </div>
                </div>
              </td>
            </tr>
            </template>
          </tbody>
          <tfoot v-if="shown.length > 1"><tr><td v-if="footLead" :colspan="footLead">Показано {{ visible.length }}<template v-if="hidden"> из {{ shown.length }} · итог по всем</template></td>
            <template v-for="c in cols.list.slice(footLead)" :key="c.k"><td v-if="c.k === 'qty'" class="c">{{ sum(shown, 'items_qty') || '' }}</td><td v-else-if="c.k === 'm2'" class="c">{{ m2(sum(shown, 'items_m2')) }}</td><td v-else-if="c.k === 'sum'" class="c">{{ money(sum(shown, 'total')) }}</td>
            <td v-else-if="c.k === 'paid'" class="c">{{ money(sum(shown, 'paid')) }}</td><td v-else-if="c.k === 'rest'" class="c ord-debt">{{ money(shownDebt) }}</td><td v-else></td></template></tr></tfoot>
        </table>
      </div>
      <!-- Длинный список рисуем частями — страница не тормозит при тысячах заказов -->
      <p v-if="hidden && !error && !loading" class="ord__filter"><button type="button" class="btn btn--ghost btn--sm" @click="limit += PAGE">{{ hidden > PAGE ? 'Показать ещё ' + PAGE + ' (осталось ' + hidden + ')' : 'Показать ещё (' + hidden + ')' }}</button></p>
    </section>

    <!-- Окно фильтра: этап заказа -->
    <teleport to="body">
<dialog ref="listFilter" class="desk-modal" aria-label="Фильтр заказов" @click.self="$refs.listFilter.close()">
<div>
<header><b>Фильтр заказов</b><button type="button" aria-label="Закрыть" @click="$refs.listFilter.close()">×</button></header>
        <button type="button" class="desk-choice" :class="{ 'is-active': objOnly }" :aria-pressed="objOnly"
                :title="objOnly ? 'Показать все заказы' : 'Только объектовые заказы'" @click="objOnly = !objOnly">Объекты <b>{{ objCount }}</b></button>
        <!-- Заказы дилеров (отправленные): все или одного дилера (?dealer=all | id) -->
        <button type="button" class="desk-choice" :class="{ 'is-active': !!dealerSel }" :aria-pressed="!!dealerSel"
                :title="dealerSel ? 'Показать все заказы' : 'Только заказы дилеров'" @click="dealerSel = dealerSel ? '' : 'all'">{{ dealerChip }} <b>{{ dealerSel && dealerSel !== 'all' ? dealerShown : dealerCount }}</b></button><hr>
            <button type="button" class="desk-choice" :class="{ 'is-active': !stage && !view && !status }" @click="setStage(''); $refs.listFilter.close()">Все этапы <i>{{ orders.length }}</i></button>
            <button v-for="s in stages" :key="s.k" type="button" class="desk-choice" :class="{ 'is-active': stage === s.k }" @click="setStage(s.k); $refs.listFilter.close()">{{ s.t }} <i>{{ stageCount(s) }}</i></button>
          <button v-for="g in todo" :key="g.key" class="desk-choice" type="button" :class="{ 'is-active':view===g.key}" @click="setView(g.key);$refs.listFilter.close()">{{g.title}} <i>{{g.list.length}}</i></button>
          <button v-for="(label,key) in {active:'В работе',debt:'С долгом',paid:'С оплатой'}" :key="key" class="desk-choice" type="button" :class="{ 'is-active':view===key}" @click="setView(key);$refs.listFilter.close()">{{label}}</button>
<footer><button type="button" class="btn btn--ghost" @click="resetFilter">Сбросить</button><button type="button" class="btn" @click="$refs.listFilter.close()">Готово</button></footer>
        </div>
</dialog>
    </teleport>

    <!-- Меню строки: правая кнопка или «⋯» -->
    <row-menu :at="menu" :items="menuItems" :label="menu ? 'Заказ ' + menu.o.number : ''" @pick="onPick" @close="menu = null"/>
    <p v-if="note" class="toast" role="status">{{ note }}</p>
    <div v-if="actErr" class="toast ov-errtoast" role="alert"><span>{{ actErr }}</span>
      <button type="button" class="ov-ib ov-ib--xs" title="Закрыть" @click="actErr = ''"><ico n="x"/></button></div>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const allOrders = ref([]), calculations = ref([]), calcError = ref('');
    // Рабочие: с этапа «В производстве» или переведённые вручную (accepted_at) — кнопкой либо сменой этапа с «Черновика»
    const workingSt = s => ['production','ready','installing','done'].includes(s);
    const working = o => workingSt(o.status) || !!o.accepted_at;
    const drafts = ref(route.query.status ? !workingSt(route.query.status) : route.query.stage
      ? ['sale','deal','lost'].includes(route.query.stage) : route.query.tab === 'drafts');
    const orders = computed(() => allOrders.value.filter(o => working(o) !== drafts.value));
    const workCount = computed(() => allOrders.value.filter(o => working(o)).length);
    const draftCount = computed(() => allOrders.value.length - workCount.value + calculations.value.length);
    const loose = computed(() => {
      if (!drafts.value || objOnly.value || dealerSel.value || status.value || stage.value || view.value) return [];
      const needle = q.value.trim().toLowerCase();
      return calculations.value.filter(r => [r.name,r.client].join(' ').toLowerCase().includes(needle));
    });
    function switchFolder(flag) {
      if (drafts.value === flag) return;
      resetFilter();
      drafts.value = flag;
      menu.value = null;
      limit.value = PAGE;
    }
    const stages = ref([]);
    const statuses = ref({});
    // q — то, по чему ищем; qIn — строка поиска: в q попадает через 200 мс после последней буквы
    const q = ref('');
    const qIn = ref('');
    let qT = null;
    watch(qIn, (v) => { clearTimeout(qT); qT = setTimeout(() => (q.value = v), v ? 200 : 0); });
    const stage = ref(route.query.stage || '');
    /** Только объектовые заказы (?obj=1). */
    const objOnly = ref(route.query.obj === '1');
    /** Заказы дилеров (?dealer=all — все, ?dealer=N — одного дилера); '' — все заказы. */
    const dealerSel = ref(String(route.query.dealer || ''));
    const dealers = ref([]);
    const status = ref(route.query.status || '');
    const view = ref('');
    const loading = ref(true);
    const memoKey = String(auth.user?.id ?? 0);
    const more = ref(false); // догружаются заказы старше первой тысячи
    const error = ref('');
    const unprotected = ref(false);
    const creating = ref(route.query.new === '1');
    const canCost = computed(() => can('cost'));

    const todayIso = iso(new Date());
    const todayText = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const days = (d) => Math.round((new Date(todayIso) - new Date(String(d).slice(0, 10))) / 86400000);
    const live = computed(() => orders.value.filter((o) => !['done', 'lost'].includes(o.status)));
    const active = computed(() => live.value.filter((o) => o.status !== 'draft'));
    const debtList = computed(() => orders.value.filter((o) => DEBT_FROM.includes(o.status) && +o.debt > 0));
    const debtSum = computed(() => debtList.value.reduce((a, o) => a + Math.max(0, +o.debt), 0));
    const paidList = computed(() => orders.value.filter((o) => +o.paid > 0));
    const sum = (list, f) => list.reduce((a, o) => a + (+o[f] || 0), 0);
    const payPct = (o) => (+o.total > 0 ? Math.min(100, Math.round((+o.paid / +o.total) * 100)) : 0);
    /** Остаток к оплате (с договора — это долг). */
    const rest = (o) => Math.max(0, +o.debt || (+o.total - +o.paid) || 0);
    const shownDebt = computed(() => shown.value.filter((o) => DEBT_FROM.includes(o.status)).reduce((a, o) => a + rest(o), 0));
    /** Вид подписи статуса: черновик, отказ, завершён — остальное обычным текстом. */
    const stKind = (st) => (['draft', 'lost', 'done'].includes(st) ? st : 'on');


    /** Что сделать сегодня — по датам и статусам заказов. */
    const todo = computed(() => [
      { key: 'measure', tone: 'blue', title: 'Замеры сегодня', list: live.value.filter((o) => o.measure_date === todayIso) },
      { key: 'install', tone: 'blue', title: 'Монтажи сегодня', list: live.value.filter((o) => o.install_date === todayIso) },
      { key: 'late', tone: 'red', title: 'Монтаж просрочен', hint: 'Дата монтажа прошла, а монтаж не начат',
        list: live.value.filter((o) => o.install_date && o.install_date < todayIso && o.status !== 'installing') },
      { key: 'pay', tone: 'amber', title: 'Договор без оплаты', list: live.value.filter((o) => o.status === 'contract' && !(+o.paid > 0)) },
      { key: 'ready', tone: 'amber', title: 'Готовы — нет даты монтажа', list: live.value.filter((o) => o.status === 'ready' && !o.install_date) },
      { key: 'stale', tone: 'gray', title: 'Заявки без движения 3+ дня', list: live.value.filter((o) => ['draft', 'new'].includes(o.status) && days(o.updated_at || o.created_at) >= 3) },
    ].filter((g) => g.list.length));

    const VIEWS = { active: { t: 'Заказы в работе', list: () => active.value }, debt: { t: 'Заказы с долгом', list: () => debtList.value }, paid: { t: 'Заказы с оплатой', list: () => paidList.value } };
    const viewList = computed(() => VIEWS[view.value]?.list() || todo.value.find((g) => g.key === view.value)?.list || null);
    const stageCount = (s) => allOrders.value.filter((o) => s.statuses.includes(o.status)).length;
    const shown = computed(() => {
      let l = viewList.value || orders.value;
      if (objOnly.value) l = l.filter((o) => +o.is_object);
      if (dealerSel.value) l = l.filter((o) => o.dealer_id && (dealerSel.value === 'all' || String(o.dealer_id) === dealerSel.value));
      if (status.value) l = l.filter((o) => o.status === status.value);
      else if (stage.value) { const s = stages.value.find((x) => x.k === stage.value); if (s) l = l.filter((o) => s.statuses.includes(o.status)); }
      const s = q.value.toLowerCase();
      if (s) l = l.filter((o) => [o.number, o.client_name, o.client_phone, o.object_address, o.dealer_name, o.end_client].join(' ').toLowerCase().includes(s));
      return l;
    });
    // В таблице — первые PAGE строк, дальше по кнопке «Показать ещё»; новый фильтр или поиск — снова с начала
    const PAGE = 200;
    const limit = ref(PAGE);
    const visible = computed(() => (shown.value.length > limit.value ? shown.value.slice(0, limit.value) : shown.value));
    const hidden = computed(() => shown.value.length - visible.value.length);
    watch([q, stage, status, view, objOnly, dealerSel], () => { limit.value = PAGE; });
    const objCount = computed(() => orders.value.filter((o) => +o.is_object).length);
    const dealerCount = computed(() => orders.value.filter((o) => o.dealer_id).length);
    const dealerShown = computed(() => orders.value.filter((o) => String(o.dealer_id) === dealerSel.value).length);
    const dealerChip = computed(() => {
      if (!dealerSel.value || dealerSel.value === 'all') return 'Дилерские';
      const d = dealers.value.find((x) => String(x.id) === dealerSel.value);
      return 'Дилер: ' + (d?.name || orders.value.find((o) => String(o.dealer_id) === dealerSel.value)?.dealer_name || '№ ' + dealerSel.value);
    });

    function setStage(k) {
      // Этап есть в открытой папке (например, переведённые в рабочие «Новые заявки») — папку не меняем
      const st = k && stages.value.find((x) => x.k === k);
      if (k && !(st && orders.value.some((o) => st.statuses.includes(o.status)))) drafts.value = ['sale','deal','lost'].includes(k);
      stage.value = k; status.value = ''; view.value = ''; }
    function setView(k) { view.value = k; stage.value = ''; status.value = ''; }
    function resetFilter() { view.value = ''; stage.value = ''; status.value = ''; objOnly.value = false; dealerSel.value = ''; }
    watch([stage, status, objOnly, dealerSel, drafts], () => router.replace({ query: { ...(drafts.value ? {tab:'drafts'} : {}), ...(status.value ? { status: status.value } : stage.value ? { stage: stage.value } : {}), ...(objOnly.value ? { obj: '1' } : {}),
      ...(dealerSel.value ? { dealer: dealerSel.value } : {}) } }));

    // onFirst — первая страница получена: список показывается сразу, остальные страницы догружаются следом
    async function readPages(fetchPage, size, onFirst) {
      const first = await fetchPage(0);
      let page = first.data;
      const rows = new Map(page.map(r => [r.id,r]));
      if (onFirst && page.length === size) onFirst(first);
      for (let offset = size; page.length === size; offset += size) {
        page = (await fetchPage(offset)).data;
        const before = rows.size;
        page.forEach(r => rows.set(r.id,r));
        if (rows.size === before) break;
      }
      return { ...first, data:[...rows.values()] };
    }
    async function load() {
      try {
        // Больше тысячи заказов: первая тысяча (самые новые) на экране сразу, остальные — когда придут
        const r = await readPages(offset => api.orders({offset}), 1000, (first) => {
          allOrders.value = first.data;
          statuses.value = first.statuses;
          stages.value = first.stages || [];
          dealers.value = first.dealers || [];
          loading.value = false;
          more.value = true;
        });
        allOrders.value = r.data;
        statuses.value = r.statuses;
        stages.value = r.stages || [];
        dealers.value = r.dealers || [];
        memo = { key: memoKey, orders: r.data, statuses: r.statuses, stages: stages.value, dealers: dealers.value, calcs: calculations.value };
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
        more.value = false;
      }
    }
    onMounted(async () => {
      if (memo?.key === memoKey) {
        allOrders.value = memo.orders; statuses.value = memo.statuses; stages.value = memo.stages; dealers.value = memo.dealers;
        if (memo.calcs) calculations.value = memo.calcs;
        loading.value = false;
      }
      load();
      if (can('calc')) readPages(offset => api.listCalculations(offset), 200).then(r => { calculations.value = r.data || []; if (memo?.key === memoKey) memo.calcs = calculations.value; })
        .catch(() => { calcError.value = 'Не удалось загрузить расчёты без заказа.'; });
      // Опасно, только пока нет пользователей (вход по логинам не включён) и не задан общий пароль APP_PASSWORD;
      // при обычной работе (есть пользователи) и на своём компьютере лишний запрос не делаем
      const local = /\.local$|^localhost$|^127\./.test(location.hostname);
      if (!auth.setup || local) return;
      try {
        const h = await fetch('/api/health').then((r) => r.json());
        unprotected.value = !h.protected;
      } catch { /* не критично */ }
    });

    const creating67=ref(false);
    async function project67(variant){
      if(creating67.value)return;
      creating67.value=true;
      try{const {data}=await api.createOrder({project67:variant});router.push('/orders/'+data.id)}
      catch(e){actErr.value=e.message}
      finally{creating67.value=false}
    }
    let orderBusy = false; // двойной щелчок по клиенту — один заказ
    async function createOrder(client) {
      if (orderBusy) return;
      orderBusy = true;
      try {
        const { data } = await api.createOrder({ client_id: client?.id || null, object_address: client?.address || '' });
        router.push(`/orders/${data.id}`);
      } catch (e) {
        // ошибка создания — всплывающей строкой; список заказов остаётся на месте
        actErr.value = (e.errors && Object.values(e.errors).join('; ')) || e.message;
      } finally { orderBusy = false; }
    }

    // ----- Меню строки: открыть, копия, замок, печать КП и счёта -----
    /** Колонки списка: порядок и ширину каждый пользователь настраивает сам (кнопка рядом с фильтром); у папок настройка своя. */
    const COLS = [
      { k: 'no', t: '№', fixed: 'start', min: 60 }, { k: 'date', t: 'Создан', cls: 'c', min: 60 }, { k: 'cl', t: 'Клиент', min: 90 }, { k: 'obj', t: 'Объект', min: 70 },
      { k: 'st', t: 'Этап', min: 90 }, { k: 'type', t: 'Тип', cls: 'c', title: 'Материал изделий заказа: ALU — алюминий, ПВХ — пластик', min: 44 },
      { k: 'qty', t: 'Изд.', cls: 'c', min: 44 }, { k: 'm2', t: 'м²', cls: 'c', min: 44 }, { k: 'sum', t: 'Сумма', cls: 'c', min: 70 },
      { k: 'paid', t: 'Оплачено', cls: 'c', min: 70 }, { k: 'rest', t: 'Остаток', cls: 'c', min: 70 }, { k: 'act', t: '', fixed: 'end', cls: 'ord-t__act', aria: 'Действия' },
    ];
    const colsWork = useCols('orders', COLS), colsDrafts = useCols('drafts', COLS);
    const cols = computed(() => (drafts.value ? colsDrafts : colsWork));
    /** Сколько первых колонок занимает подпись «Показано…» в итоге: до первой колонки с суммой. */
    const footLead = computed(() => { const i = cols.value.list.findIndex((c) => ['qty', 'm2', 'sum', 'paid', 'rest'].includes(c.k)); return i < 0 ? cols.value.list.length : i; });
    const menu = ref(null);
    const busy = ref(null);
    const note = ref('');
    const actErr = ref('');
    let noteT = null;
    const flash = (t) => { note.value = t; clearTimeout(noteT); noteT = setTimeout(() => (note.value = ''), 2500); };
    /** Новая вкладка; не дали открыть (блокировка окон) — в этой же. */
    const openTab = (url) => { if (!window.open(url, '_blank')) router.push(url); };
    /** Щелчок по строке: с Ctrl / ⌘ — в новой вкладке. */
    const go = (e, o) => (e.ctrlKey || e.metaKey ? openTab('/orders/' + o.id) : router.push('/orders/' + o.id));
    function openMenu(e, o, btn = false) {
      // выделен текст в строке — системное меню (копировать)
      if (!btn && String(window.getSelection?.() || '').trim()) return;
      e.preventDefault();
      const el = e.currentTarget;
      const r = el.getBoundingClientRect();
      // с клавиатуры (клавиша меню, Shift+F10) координат нет — от строки
      const kb = !btn && !e.clientX && !e.clientY;
      menu.value = btn ? { x: r.right, y: r.bottom + 4, top: r.top - 4, end: true, from: el, o }
        : kb ? { x: r.left + 24, y: r.top + r.height / 2, from: el, o }
          : { x: e.clientX, y: e.clientY, from: el, o };
    }
    /** Счёт из меню: сервер сам выбирает — предоплата, остаток или вся сумма (по оплатам). */
    const invoiceHint = (o) => (+o.paid > 0 ? (+o.paid >= +o.total ? 'на всю сумму заказа' : 'на остаток ' + money(rest(o))) : 'на предоплату');
    const menuItems = computed(() => {
      const o = menu.value?.o;
      if (!o) return [];
      const empty = !(+o.items_qty > 0) && 'В заказе нет изделий';
      const out = [
        { key: 'open', label: 'Открыть', icon: 'arrow' },
        { key: 'tab', label: 'Открыть в новой вкладке', icon: 'ext' },
      ];
      if (can('orders')) {
        out.push({ sep: true });
        // Черновик → действующий заказ: получает номер и переходит в «Рабочие»; до производства можно вернуть
        if (!working(o) && o.status !== 'lost') out.push({ key: 'work', label: 'Перевести в рабочие', icon: 'send', hint: 'заказ получит номер и перейдёт в «Рабочие»' });
        else if (o.accepted_at && !workingSt(o.status)) out.push({ key: 'unwork', label: 'Вернуть в черновики', icon: 'back', hint: 'номер заказа сохранится' });
        out.push({ key: 'copy', label: 'Создать копию', icon: 'copy', hint: 'новый номер, те же изделия и цены' });
        out.push(o.locked_at
          ? { key: 'unlock', label: 'Снять замок', icon: 'unlock', hint: lockTitle(o) }
          : { key: 'lock', label: 'Закрыть замком', icon: 'lockf', hint: 'состав и цены не будут меняться' });
      }
      out.push({ sep: true }, { key: 'kp', label: 'Печать КП', icon: 'print', hint: 'коммерческое предложение', off: empty });
      if (can('calc')) out.push({ key: 'drawing', label: 'Чертёж', icon: 'doc', hint: 'изделия заказа без цен — размеры, деления, масса', off: empty });
      if (can('docs')) out.push({ key: 'invoice', label: 'Счёт на оплату', icon: 'doc', hint: invoiceHint(o), off: empty });
      return out;
    });
    function onPick(it) {
      const o = menu.value?.o;
      if (!o) return;
      if (it.key === 'open') router.push('/orders/' + o.id);
      else if (it.key === 'tab') openTab('/orders/' + o.id);
      else if (it.key === 'copy') copyOrder(o);
      else if (it.key === 'work' || it.key === 'unwork') setWork(o, it.key === 'work');
      else if (it.key === 'lock' || it.key === 'unlock') setLock(o, it.key === 'lock');
      // окно открывается сразу в обработчике щелчка — иначе Safari / iPad его не пустят
      else if (it.key === 'kp') openTab('/orders/' + o.id + '/kp?print=1');
      else if (it.key === 'drawing') openTab('/orders/' + o.id + '?drawing=1');
      else if (it.key === 'invoice') printInvoice(o);
    }
    async function copyOrder(o) {
      if (busy.value) return;
      busy.value = o.id;
      actErr.value = '';
      try {
        const r = await api.copyOrder(o.id);
        router.push('/orders/' + (r.data?.id ?? r.id));
      } catch (e) { actErr.value = e.message; } finally { busy.value = null; }
    }
    /** Черновик → рабочий заказ (или назад): строка сразу переезжает в другую папку. */
    async function setWork(o, on) {
      if (busy.value) return;
      busy.value = o.id;
      actErr.value = '';
      try {
        const d = (await api.updateOrder(o.id, { to_work: on })).data || {};
        if ('accepted_at' in d) Object.assign(o, { accepted_at: d.accepted_at, status: d.status, status_label: d.status_label, number: d.number });
        else await load();
        flash(on ? 'Заказ № ' + shortNo(o.number) + ' переведён в рабочие' : 'Заказ № ' + shortNo(o.number) + ' возвращён в черновики');
      } catch (e) { actErr.value = e.message; } finally { busy.value = null; }
    }
    async function setLock(o, on) {
      if (busy.value) return;
      if (!on && !confirm(`Снять замок с заказа № ${o.number}? Состав, цены и скидку снова можно будет менять.`)) return;
      busy.value = o.id;
      actErr.value = '';
      try {
        const d = (await (on ? api.lockOrder(o.id) : api.unlockOrder(o.id))).data || {};
        // ответ — заказ целиком; в строке меняем только замок
        if ('locked_at' in d) Object.assign(o, { locked_at: d.locked_at, locked_by: d.locked_by ?? null });
        else await load();
        flash(on ? `Заказ № ${shortNo(o.number)} закрыт замком` : `Замок с заказа № ${shortNo(o.number)} снят`);
      } catch (e) { actErr.value = e.message; } finally { busy.value = null; }
    }
    async function printInvoice(o) {
      if (busy.value) return;
      // вкладку открываем сразу (пока идёт щелчок), адрес счёта — когда сервер его выставит
      const w = window.open('', '_blank');
      try { w?.document.write('<title>Счёт на оплату</title><p style="font:15px system-ui,sans-serif;color:#777;padding:24px">Готовим счёт на оплату…</p>'); } catch { /* пустая вкладка — тоже ничего */ }
      busy.value = o.id;
      actErr.value = '';
      try {
        const r = await api.createDocument(o.id, { type: 'invoice', mode: 'auto', reuse: true });
        const docId = r.data?.id ?? r.id;
        if (!docId) throw new Error('Счёт не выставлен — откройте заказ и выставьте его в «Документах»');
        const url = '/documents/' + docId + '?print=1';
        // reused — такой же счёт уже был выставлен: печатаем его, новый номер не берём
        if (r.data?.number) flash(r.data.reused ? 'Счёт № ' + r.data.number + ' уже был выставлен — открыт для печати' : 'Выставлен счёт № ' + r.data.number);
        if (!w) router.push(url);
        else if (!w.closed) w.location.href = url;
      } catch (e) {
        try { w?.close(); } catch { /* уже закрыта */ }
        actErr.value = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message;
      } finally { busy.value = null; }
    }
    onUnmounted(() => { clearTimeout(noteT); clearTimeout(qT); });

    
    /** Раскрытые строки: id заказа → { loading, items, error }; изделия грузятся при первом раскрытии. */
    const open = ref({});
    /** Изделия заказа — в раскрытую строку (строку успели свернуть — не трогаем). */
    async function loadOpen(o) {
      try {
        const r = await api.order(o.id);
        if (open.value[o.id]) open.value = { ...open.value, [o.id]: { loading: false, items: r.data?.items || [], error: '' } };
      } catch (e) {
        if (open.value[o.id]) open.value = { ...open.value, [o.id]: { loading: false, items: [], error: e.message } };
      }
    }
    async function toggleOpen(o) {
      if (open.value[o.id]) { const n = { ...open.value }; delete n[o.id]; open.value = n; return; }
      open.value = { ...open.value, [o.id]: { loading: true, items: [], error: '' } };
      await loadOpen(o);
    }
    /** «Развернуть все» — все заказы списка раскрыты; «Свернуть все» — ни одного. */
    const allOpen = computed(() => visible.value.length > 0 && visible.value.every((o) => open.value[o.id]));
    async function toggleAllOpen() {
      if (allOpen.value) { open.value = {}; return; }
      const list = visible.value.filter((o) => !open.value[o.id]);
      const n = { ...open.value };
      for (const o of list) n[o.id] = { loading: true, items: [], error: '' };
      open.value = n;
      // Изделия — по 4 заказа одновременно, чтобы длинный список не завалил сервер запросами
      let i = 0;
      const next = async () => { while (i < list.length) await loadOpen(list[i++]); };
      await Promise.all([next(), next(), next(), next()]);
    }
    const stageTitle = computed(() => (stage.value ? stages.value.find((x) => x.k === stage.value)?.t || 'Этап' : status.value ? statuses.value[status.value] || 'Статус' : 'Все этапы'));
    const m2 = (v) => (+v || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
    // ----- Срок изготовления для дилеров (настройка «Дилеры»: dealer_lead_days) — быстро поправить с этой страницы -----
    const lead = ref(null);
    const leadEdit = ref(false);
    const leadIn = ref('');
    const leadEl = ref(null);
    const leadBusy = ref(false);
    const canLead = computed(() => can('orders'));
    (async () => {
      try { lead.value = ((await api.adminList('settings?grp=dealer')).data || []).find((x) => x.skey === 'dealer_lead_days') || null; } catch (e) { lead.value = null; }
    })();
    async function startLead() {
      if (!canLead.value) return;
      leadIn.value = String(Math.round(+lead.value.value || 0));
      leadEdit.value = true;
      await nextTick();
      leadEl.value?.focus();
      leadEl.value?.select();
    }
    async function saveLead() {
      const n = Math.round(+String(leadIn.value).replace(',', '.'));
      if (!Number.isFinite(n) || n < 0 || n > 365) { error.value = 'Срок — от 0 до 365 дней'; return; }
      leadBusy.value = true;
      try {
        const r = await api.adminUpdate('settings', lead.value.id, { value: String(n) });
        lead.value = r.data || { ...lead.value, value: String(n) };
        leadEdit.value = false;
      } catch (e) {
        error.value = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message;
      } finally {
        leadBusy.value = false;
      }
    }
    return { more, project67,creating67,admin67:computed(()=>auth.user?.role==='admin' && can('calc')),drafts, switchFolder, loose, draftCount, workCount, calcError, matTag, lead, leadEdit, leadIn, leadEl, leadBusy, canLead, startLead, saveLead, objOnly, objCount, dealerSel, dealerCount, dealerShown, dealerChip, stageTitle, m2, open, toggleOpen, allOpen, toggleAllOpen, DEBT_FROM, orders, stages, statuses, q, qIn, stage, status, view, loading, error, unprotected, creating, canCost, todayIso, todayText,
      active, debtList, debtSum, paidList, sum, payPct, rest, shownDebt, stKind, todo, stageCount, shown, PAGE, limit, visible, hidden, setStage, setView, resetFilter, createOrder,
      cols, footLead, menu, busy, note, actErr, openTab, go, openMenu, menuItems, onPick, lockTitle,
      money, date, shortNo };
  },
};
