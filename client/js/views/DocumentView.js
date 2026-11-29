import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { money, date, num } from '../format.js';
import { amountInWords } from '../words.js';
import { renderTemplate, contractValues, vatPhrase } from '../docs.js';

/** Печатная форма выданного документа: договор или счёт на оплату (форма, принятая в РК). */
export default {
  name: 'DocumentView',
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <div v-if="!doc && !error" class="muted">Загрузка…</div>
    <template v-if="doc">
      <div class="kp-toolbar no-print">
        <router-link :to="'/orders/' + doc.order_id" class="btn btn--ghost">← К заказу</router-link>
        <span class="muted">{{ doc.type === 'contract' ? 'Договор' : 'Счёт' }} № {{ doc.number }} от {{ date(doc.doc_date) }} · данные на момент выдачи</span>
        <button class="btn" @click="print">Печать / сохранить в PDF</button>
      </div>

      <article v-if="doc.type === 'contract'" class="kp doc doc--contract" v-html="contractHtml"></article>

      <article v-else class="kp doc doc--invoice">
        <p class="inv-note">Внимание! Оплата данного счёта означает согласие с условиями поставки товара.</p>
        <h4 class="inv-cap">Образец платёжного поручения</h4>
        <table class="inv-bank">
          <tr><td rowspan="2" class="w50"><b>Бенефициар:</b><br>{{ c.company_name }}<br>БИН: {{ c.company_bin || '—' }}</td>
            <td><b>ИИК</b></td><td><b>Кбе</b></td></tr>
          <tr><td class="mono">{{ c.company_iik || '—' }}</td><td class="mono">{{ c.company_kbe || '—' }}</td></tr>
          <tr><td><b>Банк бенефициара:</b><br>{{ c.company_bank_name || '—' }}</td>
            <td><b>БИК</b><br><span class="mono">{{ c.company_bik || '—' }}</span></td><td><b>Код назначения платежа</b><br><span class="mono">{{ c.doc_knp || '—' }}</span></td></tr>
        </table>

        <h2 class="inv-title">Счёт на оплату № {{ doc.number }} от {{ date(doc.doc_date) }}</h2>
        <table class="inv-parties">
          <tr><td>Поставщик:</td><td><b>БИН / ИИН {{ c.company_bin || '—' }}, {{ c.company_name }}</b>{{ c.company_address ? ', ' + c.company_address : '' }}{{ c.company_phone ? ', тел.: ' + c.company_phone : '' }}</td></tr>
          <tr><td>Покупатель:</td><td><b>{{ cl.bin_iin ? (cl.type === 'company' ? 'БИН ' : 'ИИН ') + cl.bin_iin + ', ' : '' }}{{ cl.name || '—' }}</b>{{ cl.address ? ', ' + cl.address : '' }}{{ cl.phone ? ', тел.: ' + cl.phone : '' }}</td></tr>
          <tr><td>Договор:</td><td>{{ p.contract ? '№ ' + p.contract.number + ' от ' + date(p.contract.doc_date) : 'без договора (заказ № ' + o.number + ')' }}</td></tr>
        </table>

        <table class="doc-table">
          <thead><tr><th>№</th><th>Наименование</th><th>Кол-во</th><th>Ед.</th><th>Цена</th><th>Сумма</th></tr></thead>
          <tbody>
            <tr v-for="l in p.lines" :key="l.n">
              <td>{{ l.n }}</td>
              <td>{{ l.name }}<small v-if="l.geometry"> {{ l.geometry.width }}×{{ l.geometry.height }} мм</small></td>
              <td class="r">{{ num(l.qty) }}</td><td>{{ l.unit }}</td>
              <td class="r nw">{{ money(l.price) }}</td><td class="r nw">{{ money(l.sum) }}</td>
            </tr>
          </tbody>
        </table>
        <table class="inv-total">
          <tr><td>Итого:</td><td>{{ money(lineSum) }}</td></tr>
          <tr v-if="+p.vat_rate > 0"><td>В том числе НДС {{ +p.vat_rate }}%:</td><td>{{ money(p.vat) }}</td></tr>
          <tr v-else><td>Без НДС</td><td></td></tr>
        </table>
        <p>Всего наименований {{ p.lines.length }}, на сумму {{ money(doc.amount) }}{{ +p.vat_rate > 0 ? vatPhrase(doc.amount, +p.vat_rate) : '' }}<br>
          <b>Всего к оплате: {{ amountInWords(doc.amount) }} 00 тиын</b></p>
        <p v-if="c.invoice_valid_days > 0" class="muted">Счёт действителен {{ c.invoice_valid_days }} банковских дней с даты выставления.</p>
        <p v-if="c.invoice_note" class="inv-small">{{ c.invoice_note }}</p>
        <div class="inv-signs">
          <div>Исполнитель <span class="line"></span> / {{ c.company_director || '' }} /<small>{{ c.company_director_post || 'Директор' }}</small></div>
          <div v-if="c.company_accountant">Главный бухгалтер <span class="line"></span> / {{ c.company_accountant }} /</div>
        </div>
        <div class="inv-stamp">М. П.</div>
      </article>
    </template>
  `,
  setup() {
    const route = useRoute();
    const doc = ref(null), error = ref('');
    const p = computed(() => doc.value?.payload || {});
    const c = computed(() => p.value.company || {});
    const cl = computed(() => p.value.client || {});
    const o = computed(() => p.value.order || {});
    const lineSum = computed(() => (p.value.lines || []).reduce((a, l) => a + +l.sum, 0));
    const contractHtml = computed(() => doc.value?.type === 'contract'
      ? renderTemplate(p.value.template?.body, contractValues(doc.value)) : '');
    onMounted(async () => {
      try {
        doc.value = (await api.document(route.params.id)).data;
        document.title = `${doc.value.type === 'contract' ? 'Договор' : 'Счёт'} № ${doc.value.number}`;
      } catch (e) { error.value = e.message; }
    });
    return { doc, error, p, c, cl, o, lineSum, contractHtml, money, date, num, amountInWords, vatPhrase, print: () => window.print() };
  },
};
