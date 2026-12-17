import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { money, date, shortNo, today } from '../format.js';
import { qtyText } from '../components/KitPicker.js';

/** Через сколько дней дата: 0 — сегодня, < 0 — прошла. */
const daysTo = (d) => (d ? Math.round((new Date(d + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000) : null);

/**
 * Снабжение → «Комплектация к выдаче»: заказы с комплектацией (пена, ленты, анкеры, ручки…), ближайший самовывоз сверху.
 * Заказ открывается чек-листом: крупная галочка на строку — «собрано» (кто и когда — в журнале). Печать — лист чек-листа.
 */
export default {
  name: 'KitPickingView',
  template: `
    <div class="kpg">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <div class="kpg__cols" :class="{ 'is-open': !!cur }">
        <section class="card kpg-list no-print">
          <header class="kpg-list__head">
            <b>К выдаче <small class="muted">{{ rows.length }}</small></b>
            <div class="dlr-chips">
              <button type="button" class="dlr-chip" :class="{ 'is-on': show === '' }" @click="show = ''">Все<b>{{ rows.length }}</b></button>
              <button type="button" class="dlr-chip" :class="{ 'is-on': show === 'todo' }" @click="show = 'todo'">Собрать<b>{{ rows.filter((r) => !r.all_picked).length }}</b></button>
              <button type="button" class="dlr-chip" :class="{ 'is-on': show === 'done' }" @click="show = 'done'">Собрано<b>{{ rows.filter((r) => r.all_picked).length }}</b></button>
            </div>
            <label class="check kpg__all" title="Показать и выданные за последние 30 дней"><input type="checkbox" v-model="withDone" @change="load"> выданные</label>
            <input v-model.trim="q" type="search" class="kpg__q" placeholder="Номер, клиент, дилер" aria-label="Найти заказ">
          </header>
          <p v-if="loading && !rows.length" class="muted">Загрузка…</p>
          <p v-else-if="!rows.length" class="muted">Комплектации к выдаче нет. Она появится, когда дилер или менеджер добавит в заказ пену, ленты, анкеры и другие товары.</p>
          <p v-else-if="!shown.length" class="muted">Ничего не нашлось.</p>
          <button v-for="r in shown" :key="r.id" type="button" class="kpg-row" :class="{ 'is-on': cur && cur.id === r.id, 'is-all': r.all_picked }" @click="open(r)">
            <span class="kpg-row__main">
              <b>№ {{ shortNo(r.number) }}</b>
              <span class="kpg-row__who">{{ r.dealer || r.client || 'без клиента' }}<small v-if="r.end_client"> · {{ r.end_client }}</small></span>
              <small class="muted">{{ r.status_label }}<template v-if="r.packing"> · {{ r.packing }}</template></small>
            </span>
            <span class="kpg-row__when" :class="pickCls(r)"><i>Заберёт</i>{{ r.pickup_date ? date(r.pickup_date) : 'не указано' }}<small v-if="r.pickup_time">{{ r.pickup_time }}</small></span>
            <span class="kpg-row__n" :title="'Собрано строк: ' + r.picked + ' из ' + r.count"><b>{{ r.picked }}</b> из {{ r.count }}</span>
          </button>
        </section>

        <!-- Чек-лист заказа -->
        <section v-if="cur" class="card kpg-sheet">
          <header class="kpg-sheet__head">
            <button type="button" class="dlr-ib kpg-back no-print" title="К списку" aria-label="К списку" @click="close">‹</button>
            <div class="kpg-sheet__t">
              <h3>Комплектация к заказу № {{ cur.number }}</h3>
              <small>{{ cur.dealer ? 'Дилер ' + cur.dealer : cur.client || '' }}<template v-if="cur.client_phone"> · {{ cur.client_phone }}</template>
                <template v-if="cur.end_client"> · клиент {{ cur.end_client }}<template v-if="cur.end_phone"> {{ cur.end_phone }}</template></template></small>
            </div>
            <span class="kpg-sheet__n" :class="{ 'is-all': cur.all_picked }">собрано <b>{{ cur.picked }}</b> из {{ cur.count }}</span>
          </header>
          <dl class="kpg-meta">
            <div><dt>Заберёт</dt><dd :class="pickCls(cur)">{{ cur.pickup_date ? date(cur.pickup_date) + (cur.pickup_time ? ', ' + cur.pickup_time : '') : 'не указано' }}</dd></div>
            <div v-if="cur.ready_estimate"><dt>Готовность (ориентир)</dt><dd>{{ date(cur.ready_estimate) }}</dd></div>
            <div v-if="cur.packing"><dt>Упаковка</dt><dd>{{ cur.packing }}</dd></div>
            <div v-if="cur.manager"><dt>Менеджер</dt><dd>{{ cur.manager }}</dd></div>
          </dl>
          <ul class="kpg-check">
            <li v-for="l in cur.lines" :key="l.id" :class="{ 'is-on': l.picked }">
              <button type="button" class="kpg-tick" role="checkbox" :aria-checked="l.picked ? 'true' : 'false'" :disabled="!canPick || busy[l.id]"
                      :title="canPick ? (l.picked ? 'Снять отметку «собрано»' : 'Отметить: собрано') : 'Нет права отмечать'" @click="pick(l)">
                <span class="kpg-tick__box" aria-hidden="true">{{ l.picked ? '✓' : '' }}</span></button>
              <span class="kpg-check__name"><b>{{ l.name }}</b><small><template v-if="l.sku">{{ l.sku }}</template><template v-if="l.note"> · {{ l.note }}</template>
                <template v-if="l.picked"> · собрал{{ l.picked_by_name ? ' ' + l.picked_by_name : 'о' }}{{ l.picked_at ? ' ' + date(l.picked_at) + ' ' + String(l.picked_at).slice(11, 16) : '' }}</template></small></span>
              <span class="kpg-check__qty"><b>{{ qtyText(l.qty) }}</b><small>{{ l.unit }}</small></span>
              <span class="kpg-check__sum">{{ money(l.sum) }}</span>
            </li>
          </ul>
          <p class="kpg-total">Сумма комплектации: <b>{{ money(cur.sum) }}</b></p>
          <div class="kpg-acts no-print">
            <button type="button" class="btn btn--ghost btn--sm" @click="print">🖨 Печать чек-листа</button>
            <router-link v-if="canOrder" :to="'/orders/' + cur.id" class="btn btn--ghost btn--sm">Открыть заказ</router-link>
            <button v-if="canPick && !cur.all_picked" type="button" class="btn btn--sm" :disabled="anyBusy" @click="pickAll">Отметить всё собранным</button>
          </div>
          <p class="muted small no-print">Отметка «собрано» снимается сама, если менеджер или дилер поменяет количество.</p>
        </section>
        <section v-else class="card kpg-sheet kpg-sheet--empty no-print">
          <p class="muted">Выберите заказ слева — откроется чек-лист: отмечайте собранное крупной галочкой, к приезду клиента всё будет готово.</p>
        </section>
      </div>
    </div>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const rows = ref([]);
    const error = ref('');
    const loading = ref(false);
    const q = ref('');
    const show = ref('');
    const withDone = ref(false);
    const busy = ref({});
    const curId = ref(+route.query.order || null);
    const cur = computed(() => rows.value.find((r) => r.id === curId.value) || null);
    const canPick = computed(() => can('purchase', 'jobs', 'orders'));
    const canOrder = computed(() => can('orders', 'orders.view'));
    const anyBusy = computed(() => Object.values(busy.value).some(Boolean));

    async function load() {
      loading.value = true;
      error.value = '';
      try {
        rows.value = (await api.kitPicking(withDone.value ? { all: 1 } : {})).data || [];
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
      }
    }
    const shown = computed(() => {
      const s = q.value.toLowerCase();
      return rows.value.filter((r) => (show.value === '' || (show.value === 'done') === r.all_picked)
        && (!s || [r.number, r.client, r.dealer, r.end_client, r.end_phone, r.client_phone].some((x) => String(x || '').toLowerCase().includes(s))));
    });
    function open(r) {
      curId.value = r.id;
      router.replace({ query: { order: r.id } }).catch(() => {});
    }
    function close() {
      curId.value = null;
      router.replace({ query: {} }).catch(() => {});
    }
    /** Самовывоз: сегодня–завтра — горячо, прошёл — красным. */
    const pickCls = (r) => {
      const n = daysTo(r.pickup_date);
      return n === null ? 'is-none' : n < 0 ? 'is-past' : n <= 1 ? 'is-soon' : '';
    };
    async function pick(l, on = !l.picked) {
      if (busy.value[l.id]) return;
      busy.value = { ...busy.value, [l.id]: true };
      error.value = '';
      try {
        const r = await api.pickOrderKit(l.id, on);
        const row = rows.value.find((x) => x.lines.some((y) => y.id === l.id));
        if (row) {
          if (r.data) Object.assign(row.lines.find((y) => y.id === l.id), r.data);
          Object.assign(row, { count: r.summary.count, picked: r.summary.picked, sum: r.summary.sum, all_picked: r.summary.count > 0 && r.summary.picked === r.summary.count });
        }
      } catch (e) {
        error.value = e.message;
      } finally {
        busy.value = { ...busy.value, [l.id]: false };
      }
    }
    async function pickAll() {
      for (const l of cur.value.lines.filter((x) => !x.picked)) await pick(l, true);
    }
    // Склад работает весь день: список обновляется сам раз в 2 минуты
    let timer = null;
    onMounted(() => { load(); timer = setInterval(() => { if (!document.hidden && !anyBusy.value) load(); }, 120000); });
    onUnmounted(() => clearInterval(timer));
    return { rows, error, loading, q, show, withDone, busy, cur, shown, canPick, canOrder, anyBusy, load, open, close, pickCls, pick, pickAll,
      money, date, shortNo, qtyText, print: () => window.print() };
  },
};
