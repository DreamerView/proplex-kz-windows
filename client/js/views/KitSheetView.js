import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { money, date, shortNo } from '../format.js';
import { amountInWords } from '../words.js';
import { qtyText } from '../components/KitPicker.js';

/**
 * Комплектация заказа на листе A4 (печать / PDF): пена, ленты, анкеры, ручки, откосы…
 * /dealer/orders/:id/kit-invoice — накладная дилеру (его заказ, цены завода);
 * /orders/:id/kit-invoice — накладная у менеджера; ?check=1 — чек-лист склада (квадраты «собрано», цены — по галочке).
 */
export default {
  name: 'KitSheetView',
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <template v-if="!d"><div v-if="!error" class="muted">Загрузка…</div></template>
    <template v-else>
      <div class="kp-toolbar no-print dkp-bar">
        <router-link :to="back" class="btn btn--ghost dlr-btn">← К заказу</router-link>
        <label v-if="check" class="check"><input type="checkbox" v-model="prices"> Цены</label>
        <label v-if="!dealer" class="check" title="Накладная с ценами или чек-лист склада с квадратами «собрано»"><input type="checkbox" :checked="check" @change="check = $event.target.checked; prices = !check"> Чек-лист склада</label>
        <button type="button" class="btn dlr-btn" @click="print">Печать / сохранить в PDF</button>
      </div>

      <article class="kp ksh">
        <header class="kp__head">
          <div class="kp__company">
            <div class="kp__logo">{{ (d.company.name || 'К').replace(/[^A-Za-zА-Яа-яЁё]/g, '').charAt(0) || 'К' }}</div>
            <div>
              <h1>{{ d.company.name }}</h1>
              <p>{{ [d.company.address, d.company.phone, d.company.bin ? 'БИН ' + d.company.bin : ''].filter(Boolean).join(' · ') }}</p>
            </div>
          </div>
          <div class="kp__doc">
            <div class="kp__doc-title">{{ check ? 'Чек-лист комплектации' : 'Накладная' }}</div>
            <div>к заказу № {{ d.order.number }}</div>
            <div class="muted">от {{ date(d.date) }}</div>
          </div>
        </header>

        <section class="kp__to">
          <div v-if="d.client"><span class="kp__label">Получатель</span><b>{{ d.client.name }}</b><span v-if="d.client.phone"> · {{ d.client.phone }}</span><span v-if="d.client.bin_iin"> · БИН/ИИН {{ d.client.bin_iin }}</span></div>
          <div v-if="d.order.end_client"><span class="kp__label">Клиент</span>{{ d.order.end_client }}<span v-if="d.order.end_phone"> · {{ d.order.end_phone }}</span><span v-if="d.order.dealer_ref"> · № у дилера {{ d.order.dealer_ref }}</span></div>
          <div v-if="d.order.pickup_date"><span class="kp__label">Самовывоз</span><b>{{ date(d.order.pickup_date) }}<template v-if="d.order.pickup_time">, {{ d.order.pickup_time }}</template></b></div>
        </section>

        <table class="ksh__t">
          <thead><tr>
            <th v-if="check" class="c ksh__box">✓</th><th class="c">№</th><th>Артикул</th><th>Наименование</th><th class="c">Кол-во</th><th class="c">Ед.</th>
            <template v-if="prices"><th class="c">Цена</th><th class="c">Сумма</th></template>
            <th v-if="check && !dealer">Собрал</th>
          </tr></thead>
          <tbody>
            <tr v-for="l in d.lines" :key="l.id">
              <td v-if="check" class="c ksh__box"><span class="ksh__sq" :class="{ 'is-on': l.picked }">{{ l.picked ? '✓' : '' }}</span></td>
              <td class="c">{{ l.n }}</td><td class="ksh__sku">{{ l.sku || '' }}</td>
              <td>{{ l.name }}<small v-if="l.note" class="ksh__note">{{ l.note }}</small></td>
              <td class="c"><b>{{ qtyText(l.qty) }}</b></td><td class="c">{{ l.unit }}</td>
              <template v-if="prices"><td class="c">{{ money(l.price) }}</td><td class="c">{{ money(l.sum) }}</td></template>
              <td v-if="check && !dealer" class="ksh__who">{{ l.picked ? (l.picked_by_name || '') + (l.picked_at ? ' ' + date(l.picked_at) : '') : '' }}</td>
            </tr>
          </tbody>
          <tfoot v-if="prices"><tr><td :colspan="(check ? 1 : 0) + 6">Итого</td><td class="c">{{ money(d.total) }}</td><td v-if="check && !dealer"></td></tr></tfoot>
        </table>
        <p v-if="!d.lines.length" class="muted">В заказе нет комплектации.</p>
        <p v-if="prices && d.lines.length" class="kp__words">Всего наименований {{ d.count }}, на сумму {{ amountInWords(d.total) }}</p>
        <p v-if="check" class="ksh__sum">Собрано {{ d.picked }} из {{ d.count }}</p>

        <footer class="kp__foot">
          <div class="kp__sign">
            <div>{{ check ? 'Собрал' : 'Отпустил' }} ____________</div>
            <div>{{ check ? 'Проверил' : 'Получил' }} ____________</div>
          </div>
        </footer>
      </article>
    </template>
  `,
  setup() {
    const route = useRoute();
    const d = ref(null);
    const error = ref('');
    const dealer = computed(() => route.path.startsWith('/dealer/'));
    const check = ref(!dealer.value && route.query.check === '1');
    const prices = ref(!check.value);
    const back = computed(() => (dealer.value ? '/dealer/orders/' : '/orders/') + route.params.id);
    onMounted(async () => {
      try {
        d.value = (await (dealer.value ? api.dealerKitInvoice(route.params.id) : api.orderKitInvoice(route.params.id))).data;
        document.title = (check.value ? 'Чек-лист' : 'Накладная') + ' — заказ № ' + shortNo(d.value.order.number);
      } catch (e) {
        error.value = e.message;
      }
    });
    return { d, error, dealer, check, prices, back, money, date, qtyText, amountInWords, print: () => window.print() };
  },
};
