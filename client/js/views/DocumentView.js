import { ref, computed, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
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
        <router-link v-if="!doc.public" :to="'/orders/' + doc.order_id" class="btn btn--ghost">← К заказу</router-link>
        <span class="muted">{{ TITLES[doc.type] || 'Документ' }} № {{ doc.number }} от {{ date(doc.doc_date) }}<template v-if="!doc.public"> · данные на момент выдачи</template></span>
        <button class="btn" @click="print">Печать / сохранить в PDF</button>
      </div>

      <article v-if="doc.type === 'contract'" class="kp doc doc--contract" v-html="contractHtml"></article>

      <!-- Акт выполненных работ (оказанных услуг) -->
      <article v-else-if="doc.type === 'act'" class="kp doc doc--act">
        <table class="inv-parties">
          <tr><td>Исполнитель:</td><td><b>{{ c.company_name }}</b>, БИН / ИИН {{ c.company_bin || '—' }}{{ c.company_address ? ', ' + c.company_address : '' }}</td></tr>
          <tr><td>Заказчик:</td><td><b>{{ cl.name || '—' }}</b>{{ cl.bin_iin ? (cl.type === 'company' ? ', БИН ' : ', ИИН ') + cl.bin_iin : '' }}{{ cl.address ? ', ' + cl.address : '' }}</td></tr>
          <tr><td>Основание:</td><td>{{ p.basis }}<template v-if="o.object_address">; объект: {{ o.object_address }}</template></td></tr>
        </table>
        <h2 class="inv-title">Акт выполненных работ (оказанных услуг) № {{ doc.number }} от {{ date(doc.doc_date) }}</h2>
        <table class="doc-table">
          <thead><tr><th>№</th><th>Наименование работ (услуг)</th><th>Дата выполнения</th><th>Ед.</th><th>Кол-во</th><th>Цена за ед.</th><th>Стоимость</th></tr></thead>
          <tbody>
            <tr v-for="l in p.lines" :key="l.n">
              <td>{{ l.n }}</td>
              <td>{{ workName(l) }}<small v-if="l.geometry"> {{ l.geometry.width }}×{{ l.geometry.height }} мм</small></td>
              <td class="nw">{{ date(doc.doc_date) }}</td><td>{{ l.unit }}</td><td class="r">{{ num(l.qty) }}</td>
              <td class="r nw">{{ money(l.price) }}</td><td class="r nw">{{ money(l.sum) }}</td>
            </tr>
          </tbody>
        </table>
        <table class="inv-total">
          <tr><td>Итого:</td><td>{{ money(lineSum) }}</td></tr>
          <tr v-if="+p.vat_rate > 0"><td>В том числе НДС {{ +p.vat_rate }}%:</td><td>{{ money(p.vat) }}</td></tr>
          <tr v-else><td>Без НДС</td><td></td></tr>
        </table>
        <p>Всего оказано услуг на сумму: <b>{{ amountInWords(doc.amount) }} 00 тиын</b>{{ +p.vat_rate > 0 ? vatPhrase(doc.amount, +p.vat_rate) : '' }}.</p>
        <p>Вышеперечисленные работы (услуги) выполнены полностью и в срок. Заказчик претензий по объёму, качеству и срокам оказания услуг не имеет.</p>
        <div class="doc-signs2">
          <div><b>Сдал (Исполнитель)</b><span class="line"></span><small>{{ c.company_director_post || 'Директор' }} {{ c.company_director || '' }}</small><span class="inv-stamp">М. П.</span></div>
          <div><b>Принял (Заказчик)</b><span class="line"></span><small>{{ cl.contact_person || cl.name || '' }}</small><span v-if="cl.type === 'company'" class="inv-stamp">М. П.</span></div>
        </div>
      </article>

      <!-- Накладная на отпуск запасов на сторону -->
      <article v-else-if="doc.type === 'waybill'" class="kp doc doc--waybill">
        <h2 class="inv-title">Накладная на отпуск запасов на сторону № {{ doc.number }} от {{ date(doc.doc_date) }}</h2>
        <table class="doc-table doc-table--head">
          <thead><tr><th>Организация (отправитель)</th><th>Организация (получатель)</th><th>Ответственный за поставку</th><th>Основание</th></tr></thead>
          <tbody><tr>
            <td>{{ c.company_name }}<br><small>БИН / ИИН {{ c.company_bin || '—' }}</small></td>
            <td>{{ cl.name || '—' }}<br><small v-if="cl.bin_iin">{{ cl.type === 'company' ? 'БИН' : 'ИИН' }} {{ cl.bin_iin }}</small></td>
            <td>{{ o.manager || '' }}</td>
            <td>{{ p.basis }}<template v-if="o.object_address"><br><small>{{ o.object_address }}</small></template></td>
          </tr></tbody>
        </table>
        <table class="doc-table">
          <thead>
            <tr><th rowspan="2">№</th><th rowspan="2">Наименование, характеристика</th><th rowspan="2">Ед.</th><th colspan="2">Количество</th><th rowspan="2">Цена за ед.</th><th rowspan="2">Сумма</th><th rowspan="2">в т. ч. НДС</th></tr>
            <tr><th>подлежит отпуску</th><th>отпущено</th></tr>
          </thead>
          <tbody>
            <tr v-for="l in p.lines" :key="l.n">
              <td>{{ l.n }}</td>
              <td>{{ l.name }}<small v-if="l.geometry"> {{ l.geometry.width }}×{{ l.geometry.height }} мм</small></td>
              <td>{{ l.unit }}</td><td class="r">{{ num(l.qty) }}</td><td class="r">{{ num(l.qty) }}</td>
              <td class="r nw">{{ money(l.price) }}</td><td class="r nw">{{ money(l.sum) }}</td>
              <td class="r nw">{{ +p.vat_rate > 0 ? money(l.sum * p.vat_rate / (100 + +p.vat_rate)) : '—' }}</td>
            </tr>
          </tbody>
          <tfoot><tr><td colspan="3" class="r">Итого</td><td class="r">{{ num(qtySum) }}</td><td class="r">{{ num(qtySum) }}</td><td></td><td class="r nw">{{ money(lineSum) }}</td><td class="r nw">{{ +p.vat_rate > 0 ? money(p.vat) : '—' }}</td></tr></tfoot>
        </table>
        <p>Всего отпущено: {{ num(qtySum) }} ед. на сумму <b>{{ amountInWords(doc.amount) }} 00 тиын</b>{{ +p.vat_rate > 0 ? vatPhrase(doc.amount, +p.vat_rate) : '' }}.</p>
        <div class="doc-signs2">
          <div><b>Отпуск разрешил</b><span class="line"></span><small>{{ c.company_director_post || 'Директор' }} {{ c.company_director || '' }}</small></div>
          <div v-if="c.company_accountant"><b>Главный бухгалтер</b><span class="line"></span><small>{{ c.company_accountant }}</small></div>
          <div><b>Отпустил</b><span class="line"></span><small>подпись, расшифровка</small><span class="inv-stamp">М. П.</span></div>
          <div><b>Запасы получил</b><span class="line"></span><small>подпись, расшифровка{{ cl.contact_person ? ' — ' + cl.contact_person : '' }}</small></div>
        </div>
      </article>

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
    const router = useRouter();
    const doc = ref(null), error = ref('');
    const p = computed(() => doc.value?.payload || {});
    const c = computed(() => p.value.company || {});
    const cl = computed(() => p.value.client || {});
    const o = computed(() => p.value.order || {});
    const lineSum = computed(() => (p.value.lines || []).reduce((a, l) => a + +l.sum, 0));
    const qtySum = computed(() => (p.value.lines || []).reduce((a, l) => a + +l.qty, 0));
    const TITLES = { contract: 'Договор', invoice: 'Счёт на оплату', act: 'Акт выполненных работ', waybill: 'Накладная' };
    // В акте — работы: «Изготовление и монтаж …» / «Изготовление …»; доп. услуги — как есть
    const workName = (l) => (l.unit === 'усл.' ? l.name : (p.value.install ? 'Изготовление и монтаж: ' : 'Изготовление: ') + l.name);
    const contractHtml = computed(() => doc.value?.type === 'contract'
      ? renderTemplate(p.value.template?.body, contractValues(doc.value)) : '');
    onMounted(async () => {
      try {
        doc.value = (route.params.token ? await api.publicDoc(route.params.token) : await api.document(route.params.id)).data;
        document.title = `${TITLES[doc.value.type] || 'Документ'} № ${doc.value.number}`;
        // «Счёт на оплату» из меню списка (?print=1) — диалог печати, когда документ нарисован; в адресе метку убираем
        if (route.query.print) {
          await nextTick();
          // заголовок вкладки (имя PDF) — после смены адреса вернуть свой
          setTimeout(() => { window.print(); const t = document.title; router.replace({ query: {} }).then(() => { document.title = t; }, () => {}); }, 300);
        }
      } catch (e) { error.value = e.message; }
    });
    return { TITLES, qtySum, workName, doc, error, p, c, cl, o, lineSum, contractHtml, money, date, num, amountInWords, vatPhrase, print: () => window.print() };
  },
};
