import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { money, num, date } from '../format.js';

const TONE = { draft: 'gray', sent: 'blue', partial: 'amber', received: 'green', cancelled: 'red' };

/** Заказы поставщикам: список документов и карточка заказа (отправить, принять на склад, печать). */
export default {
  name: 'PurchaseOrdersView',
  template: `
    <div class="pod-page">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <!-- Список -->
      <section v-if="!id" class="card">
        <div class="jobs-bar">
          <div class="seg jobs-bar__seg">
            <button type="button" :class="{ 'is-active': !filter }" @click="filter = ''">Все <i>{{ list.length }}</i></button>
            <button v-for="(t, k) in statuses" :key="k" type="button" :class="{ 'is-active': filter === k }" @click="filter = k">{{ t }} <i>{{ list.filter((p) => p.status === k).length }}</i></button>
          </div>
          <span class="muted small jobs-bar__about" title="Черновик → отправлен → принят (частично или полностью). Принятое — на склад. В заказ идут строки «Докупить» — то, чего нет на складе и что ещё не заказано.">черновик → отправлен → принят на склад</span>
          <router-link to="/purchase" class="btn btn--sm">＋ Из потребности</router-link>
        </div>
        <table v-if="shown.length" class="spec-t po-list">
          <thead><tr><th>№ закупки</th><th>Поставщик</th><th>№ заказов клиентов</th><th class="r" title="Число строк заказа поставщику">Позиций</th><th class="r">Сумма, ₸</th><th>Создан</th><th>Поставка</th><th>Статус закупки</th></tr></thead>
          <tbody>
            <tr v-for="p in shown" :key="p.id" class="is-link" @click="$router.push('/purchase-orders/' + p.id)">
              <td class="nowrap"><b>{{ p.number }}</b></td><td><b>{{ p.supplier_name || 'не указан' }}</b></td>
              <td class="muted">{{ p.order_numbers || '—' }}</td><td class="r">{{ p.line_count }}</td><td class="r nowrap"><b>{{ p.total !== null ? money(p.total) : '—' }}</b></td>
              <td class="nowrap muted">{{ date(p.created_at) }}</td>
              <td class="nowrap" :class="{ 'text-danger': late(p) }">{{ p.expected_date ? date(p.expected_date) : '—' }}<template v-if="late(p)"> · опаздывает</template></td>
              <td><span class="pill pill--xs" :class="'pill--' + TONE[p.status]">{{ p.status_label }}</span></td>
            </tr>
          </tbody>
        </table>
        <p v-else-if="list.length" class="muted">Нет заказов в этом состоянии.</p>
        <p v-if="!list.length" class="muted">Заказов поставщикам пока нет.</p>
      </section>

      <!-- Карточка -->
      <template v-else-if="po">
        <div class="order-head no-print">
          <div class="order-head__main">
            <router-link to="/purchase-orders" class="back">← Заказы поставщикам</router-link>
            <h2 class="order-head__title">{{ po.number }} <span class="order-head__sep">·</span> {{ po.supplier_name || 'поставщик не указан' }}
              <small class="muted">от {{ date(po.created_at) }}</small></h2>
            <div class="order-head__meta muted small">
              <span v-if="po.phone">{{ po.phone }}</span><span v-if="po.email">{{ po.email }}</span>
              <span>для заказов: <router-link v-for="o in po.orders" :key="o.id" :to="'/orders/' + o.id" class="po-ord">{{ o.number }}</router-link></span>
            </div>
          </div>
          <div class="btn-row btn-row--tight">
            <span class="pill" :class="'pill--' + TONE[po.status]">{{ po.status_label }}</span>
            <template v-if="canEdit">
              <button v-if="po.status === 'draft'" class="btn btn--sm next-step" @click="setStatus('sent')" title="Заказ отправлен поставщику">Отправлен →</button>
              <button v-if="['sent', 'partial'].includes(po.status)" class="btn btn--sm next-step" @click="receiveAll" title="Всё пришло — на склад">Принять всё</button>
              <button class="btn btn--ghost btn--sm" @click="print">🖨 Печать / PDF</button>
              <button v-if="['draft', 'sent'].includes(po.status)" class="btn btn--ghost btn--sm" @click="setStatus('cancelled')">Отменить</button>
              <button v-if="['draft', 'cancelled'].includes(po.status)" class="icon-btn icon-btn--danger" title="Удалить" @click="remove">🗑</button>
            </template>
          </div>
        </div>
        <section class="card no-print">
          <div class="mini-form">
            <label>Ожидаемая дата<input type="date" :value="po.expected_date" :disabled="!canEdit" @change="patch({ expected_date: $event.target.value })"></label>
            <label class="mini-form__wide">Примечание<input :value="po.notes" :disabled="!canEdit" @change="patch({ notes: $event.target.value })"></label>
          </div>
          <p class="muted small">{{ hint }}</p>
          <table class="table table--dense po-lines">
            <thead><tr><th>Артикул</th><th>Наименование</th><th class="r">Заказано</th><th>Ед.</th><th class="r">Принято</th><th class="r" title="Остаток к получению">Ожидаем</th>
              <th v-if="receiving" class="r">Пришло сейчас</th><th class="r" title="За единицу, для стеклопакетов за м²">Цена, ₸</th><th class="r">Сумма, ₸</th></tr></thead>
            <tbody>
              <tr v-for="l in po.lines" :key="l.id" :class="{ 'is-done': +l.received >= +l.qty }">
                <td><b>{{ l.sku }}</b></td>
                <td>{{ l.name }}<small v-if="l.kind === 'glass' && l.info" class="muted"> · {{ l.info.w }}×{{ l.info.h }} мм · {{ (l.info.marks || []).join('; ') }}</small>
                  <small v-else-if="l.note" class="muted"> · {{ l.note }}</small></td>
                <td class="r"><input v-if="po.status === 'draft' && canEdit" class="po-qty" type="number" step="any" min="0" :value="+l.qty" @change="setQty(l, $event.target.value)">
                  <b v-else>{{ num(l.qty, dec(l)) }}</b></td>
                <td>{{ l.unit }}</td>
                <td class="r" :class="{ 'text-ok': +l.received >= +l.qty }">{{ +l.received ? num(l.received, dec(l)) : '—' }}</td>
                <td class="r">{{ num(Math.max(0, +l.qty - +l.received), dec(l)) }}</td>
                <td v-if="receiving" class="r"><input class="po-qty" type="number" step="any" min="0" v-model.number="got[l.id]" :placeholder="num(Math.max(0, l.qty - l.received), dec(l))"></td>
                <td class="r">{{ l.price !== null ? money(l.price) : '—' }}<small v-if="l.price !== null && l.kind === 'glass'" class="muted">/м²</small></td>
                <td class="r">{{ l.price !== null ? money(l.kind === 'glass' && l.info ? l.price * (l.info.area_m2 || 0) : l.price * l.qty) : '—' }}</td>
              </tr>
            </tbody>
            <tfoot><tr><td colspan="99" class="r">Итого: <b>{{ po.total !== null ? money(po.total) : '—' }}</b></td></tr></tfoot>
          </table>
          <div v-if="canEdit && ['sent', 'partial'].includes(po.status)" class="btn-row">
            <button v-if="!receiving" class="btn btn--ghost btn--sm" @click="receiving = true">Принять частично…</button>
            <template v-else><button class="btn btn--sm" @click="receivePart" :disabled="busy">Принять отмеченное на склад</button><button class="btn btn--ghost btn--sm" @click="receiving = false; got = {}">Отмена</button></template>
          </div>
        </section>

        <!-- Печатная форма -->
        <div class="po-print po-print--doc">
          <div class="po-page">
            <div class="po-head">
              <div class="po-from"><b>{{ po.company?.company_name || 'Наша компания' }}</b><span v-if="po.company?.company_phone">тел. {{ po.company.company_phone }}</span>
                <span v-if="po.company?.company_address">{{ po.company.company_address }}</span></div>
              <div class="po-doc"><div class="po-doc__t">ЗАКАЗ ПОСТАВЩИКУ</div><div>№ {{ po.number }} от {{ date(po.created_at) }}</div></div>
            </div>
            <div class="po-to"><span>Поставщику:</span> <b>{{ po.supplier_name }}</b> <span class="po-to__c">{{ [po.contact, po.phone, po.email].filter(Boolean).join(' · ') }}</span></div>
            <p class="po-intro">Просим поставить{{ po.expected_date ? ' до ' + date(po.expected_date) : '' }}:</p>
            <table class="po-table">
              <thead><tr><th class="po-n">№</th><th>Артикул</th><th>Наименование</th><th class="r">Кол-во</th><th>Ед.</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead>
              <tbody><tr v-for="(l, i) in po.lines" :key="'p' + l.id"><td class="po-n">{{ i + 1 }}</td><td><b>{{ l.sku }}</b></td>
                <td>{{ l.name }}<template v-if="l.kind === 'glass' && l.info"> — {{ l.info.w }}×{{ l.info.h }} мм</template></td>
                <td class="r"><b>{{ num(l.qty, dec(l)) }}</b></td><td>{{ l.unit }}</td><td class="r">{{ l.price !== null ? money(l.price) : '—' }}</td>
                <td class="r">{{ l.price !== null ? money(l.kind === 'glass' && l.info ? l.price * (l.info.area_m2 || 0) : l.price * l.qty) : '—' }}</td></tr></tbody>
              <tfoot><tr><td colspan="6" class="r">Итого:</td><td class="r"><b>{{ po.total !== null ? money(po.total) : '—' }}</b></td></tr></tfoot>
            </table>
            <div class="po-sign"><span>Заказ составил: ____________________</span><span>Принял: ____________________</span></div>
          </div>
        </div>
      </template>
    </div>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const id = computed(() => (route.params.id ? +route.params.id : null));
    const list = ref([]);
    const statuses = ref({});
    const filter = ref('');
    const po = ref(null);
    const error = ref('');
    const receiving = ref(false);
    const busy = ref(false); // приёмка идёт: второе нажатие приняло бы то же количество ещё раз
    const got = ref({});
    const canEdit = computed(() => can('purchase'));
    const shown = computed(() => list.value.filter((p) => !filter.value || p.status === filter.value));
    const late = (p) => p.expected_date && ['sent', 'partial'].includes(p.status) && p.expected_date < new Date().toISOString().slice(0, 10);
    const dec = (l) => (l.unit === 'шт' || l.unit === 'компл' ? 0 : 2);
    const hint = computed(() => ({
      draft: 'Черновик: поправьте количества (0 — убрать строку), затем «Отправлен».',
      sent: 'Ждём поставку. Пришло всё — «Принять всё»; часть — «Принять частично…». Материалы поступят на склад, стеклопакеты отметятся принятыми.',
      partial: 'Принято не всё — остаток ждём.', received: 'Заказ закрыт: всё принято.', cancelled: 'Заказ отменён.',
    }[po.value?.status] || ''));
    async function load() {
      error.value = '';
      try {
        if (id.value) po.value = (await api.purchaseOrder(id.value)).data;
        else { const r = await api.purchaseOrders(); list.value = r.data; statuses.value = r.statuses; }
      } catch (e) { error.value = e.message; }
    }
    onMounted(load);
    watch(id, load);
    const run = async (fn) => { error.value = ''; try { po.value = (await fn()).data; } catch (e) { error.value = e.message; } };
    const patch = (data) => run(() => api.updatePurchaseOrder(po.value.id, data));
    const setStatus = (s) => (s !== 'cancelled' || confirm('Отменить заказ поставщику? В «Закупке» эти позиции снова станут «Докупить».')) && patch({ status: s });
    const setQty = (l, v) => patch({ lines: [{ id: l.id, qty: +v || 0 }] });
    const receive = async (body) => { busy.value = true; try { await run(() => api.receivePurchaseOrder(po.value.id, body)); } finally { busy.value = false; } };
    const receiveAll = () => !busy.value && confirm('Всё пришло? Материалы поступят на склад.') && receive({ all: true });
    async function receivePart() {
      if (busy.value) return;
      const lines = Object.fromEntries(Object.entries(got.value).filter(([, v]) => +v > 0));
      if (!Object.keys(lines).length) { error.value = 'Впишите, сколько пришло'; return; }
      await receive({ lines });
      if (!error.value) { receiving.value = false; got.value = {}; } // не принято — вписанное остаётся
    }
    async function remove() {
      if (!confirm(`Удалить ${po.value.number}?`)) return;
      try { await api.deletePurchaseOrder(po.value.id); router.push('/purchase-orders'); } catch (e) { error.value = e.message; }
    }
    // На iPad и Android window.print() не ждёт окна печати — класс «печатаем только заказ» снимаем по 'afterprint', а не сразу
    const unprint = () => document.body.classList.remove('printing-po');
    const print = () => {
      document.body.classList.add('printing-po');
      window.addEventListener('afterprint', unprint, { once: true });
      setTimeout(() => window.print(), 80);
    };
    onUnmounted(() => { window.removeEventListener('afterprint', unprint); unprint(); });
    return { id, list, statuses, filter, shown, po, error, receiving, busy, got, canEdit, late, dec, hint, patch, setStatus, setQty, receiveAll, receivePart, remove, print, money, num, date, TONE };
  },
};
