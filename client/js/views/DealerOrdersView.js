import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { auth } from '../auth.js';
import { money, num, date, shortNo } from '../format.js';

/** Шаг заказа дилера → цвет плашки (черновик — пунктиром, отказ — красным). */
export const STEP_TONE = { draft: 'draft', sent: 'blue', accepted: 'violet', production: 'orange', ready: 'green', done: 'gray', lost: 'red' };
/** Когда заберёт: «12.03.2027, 14:00» или пусто. */
export const pickupText = (o) => (o?.pickup_date ? date(o.pickup_date) + (o.pickup_time ? ', ' + o.pickup_time : '') : '');

/**
 * Дилер — «Мои заказы»: карточки заказов (номер, дата, позиций, сумма по его цене, статус, плановая готовность, когда заберёт),
 * отбор по шагу и поиск; «Новый расчёт» — конструктор по его цене. Крупные кнопки — для планшета у клиента дома.
 */
export default {
  name: 'DealerOrdersView',
  template: `
    <div class="dlr">
      <header class="dlr-head">
        <div class="dlr-head__who">
          <h2>{{ me?.name || auth.dealer?.name || 'Мои заказы' }}</h2>
          <small v-if="me">
            <template v-if="me.discount_pct > 0">ваша скидка {{ num(me.discount_pct, 1).replace(',0', '') }}%</template>
            <template v-if="me.markup_pct > 0"><template v-if="me.discount_pct > 0"> · </template>наценка для клиентов {{ num(me.markup_pct, 1).replace(',0', '') }}%</template>
            <template v-if="me.manager"> · менеджер {{ me.manager.name }}<a v-if="me.manager.phone" :href="'tel:' + me.manager.phone" class="dlr-tel">{{ me.manager.phone }}</a></template>
          </small>
        </div>
        <router-link to="/calc" class="btn dlr-btn dlr-btn--main">＋ Новый расчёт</router-link>
      </header>

      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <div v-if="!auth.dealer && loaded" class="alert alert--error">Дилер отключён — новые заказы недоступны. Позвоните менеджеру завода.</div>

      <div v-if="list.length" class="dlr-bar">
        <div class="dlr-chips" role="tablist" aria-label="Какие заказы показать">
          <button v-for="s in chips" :key="s.k" type="button" role="tab" class="dlr-chip" :class="{ 'is-on': step === s.k }" :aria-selected="step === s.k" @click="setStep(s.k)">
            {{ s.t }}<b>{{ s.n }}</b></button>
        </div>
        <input v-model.trim="q" type="search" class="dlr-search" placeholder="Номер или клиент" aria-label="Найти заказ">
      </div>

      <div v-if="!loaded && !error" class="muted">Загрузка…</div>
      <div v-else-if="!list.length && !error" class="card dlr-empty">
        <b>Заказов пока нет</b>
        <p class="muted">Нажмите «Новый расчёт», нарисуйте окно и сохраните — появится черновик заказа. Добавьте изделия, свою наценку и данные клиента, покажите клиенту КП и отправьте заказ на завод.</p>
        <router-link to="/calc" class="btn dlr-btn">＋ Новый расчёт</router-link>
      </div>
      <p v-else-if="!shown.length" class="muted">Ничего не нашлось. <button type="button" class="link-btn" @click="q = ''; setStep('')">Показать все</button></p>

      <div class="dlr-cards">
        <router-link v-for="o in shown" :key="o.id" :to="'/dealer/orders/' + o.id" class="dlr-card" :class="'dlr-card--' + o.step">
          <div class="dlr-card__top">
            <b class="dlr-card__no" :title="'Полный номер ' + o.number">№ {{ shortNo(o.number) }}</b>
            <span class="dlr-card__date">{{ date(o.created_at) }}</span>
            <span class="pill dlr-badge" :class="'pill--' + (STEP_TONE[o.step] || 'gray')">{{ o.status_label }}</span>
          </div>
          <div class="dlr-card__client">{{ o.end_client || 'клиент не указан' }}<small v-if="o.dealer_ref"> · ваш № {{ o.dealer_ref }}</small></div>
          <dl class="dlr-card__nums">
            <div><dt>Позиций</dt><dd>{{ num(o.items_qty) }} шт<small v-if="o.items_m2 > 0">{{ num(o.items_m2, 2) }} м²</small></dd></div>
            <div><dt>Ваша цена</dt><dd>{{ money(o.total) }}<small v-if="o.debt > 0 && o.step !== 'draft'" class="dlr-debt">долг {{ money(o.debt) }}</small></dd></div>
          </dl>
          <div class="dlr-card__foot">
            <span :class="{ 'is-empty': !o.planned_ready }"><i>Готовность</i>{{ o.planned_ready ? date(o.planned_ready) : o.step === 'draft' ? 'после отправки' : 'не назначена' }}</span>
            <span :class="{ 'is-empty': !o.pickup_date }"><i>Заберёте</i>{{ pickupText(o) || 'не указано' }}</span>
          </div>
        </router-link>
      </div>
    </div>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const list = ref([]);
    const steps = ref([]);
    const me = ref(null);
    const error = ref('');
    const loaded = ref(false);
    const q = ref('');
    const step = ref(String(route.query.step || ''));
    function setStep(k) {
      step.value = k;
      router.replace({ query: k ? { step: k } : {} }).catch(() => {});
    }
    /** Отбор: «Все» и шаги, по которым есть заказы (отменённые — в конце). */
    const chips = computed(() => {
      const n = (k) => list.value.filter((o) => o.step === k).length;
      const all = [...steps.value, { k: 'lost', t: 'Отменён' }].map((s) => ({ ...s, n: n(s.k) })).filter((s) => s.n > 0);
      return [{ k: '', t: 'Все', n: list.value.length }, ...all];
    });
    const shown = computed(() => {
      const s = q.value.toLowerCase();
      return list.value.filter((o) => (!step.value || o.step === step.value)
        && (!s || [o.number, o.end_client, o.end_phone, o.dealer_ref].some((x) => String(x || '').toLowerCase().includes(s))));
    });
    onMounted(async () => {
      try {
        const [r, m] = await Promise.all([api.dealerOrders(), api.dealerMe().catch(() => null)]);
        list.value = r.data || [];
        steps.value = r.steps || [];
        me.value = m?.data || null;
      } catch (e) {
        error.value = e.message;
      } finally {
        loaded.value = true;
      }
    });
    return { auth, list, me, error, loaded, q, step, chips, shown, setStep, STEP_TONE, pickupText, money, num, date, shortNo };
  },
};
