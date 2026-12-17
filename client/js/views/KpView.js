import { ref, computed, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date } from '../format.js';
import { amountInWords } from '../words.js';
import WindowDrawing from '../components/WindowDrawing.js';
import { DESC, SECTIONS } from './OrderView.js';

export default {
  name: 'KpView',
  components: { WindowDrawing },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <template v-if="!kp"><div v-if="!error" class="muted">Загрузка…</div></template>
    <template v-else>
      <div class="kp-toolbar no-print">
        <router-link v-if="!kp.public && !kp.draft" :to="'/orders/' + o.id" class="btn btn--ghost">← К заказу</router-link>
        <router-link v-if="kp.draft" to="/calc" class="btn btn--ghost">← К расчёту</router-link>
        <span v-if="kp.draft" class="kp-draft-note" title="Сохраните расчёт в заказ клиента — КП будет на клиента и с номером заказа">Расчёт не сохранён — заказчик «Частное лицо»</span>
        <label class="check"><input type="checkbox" v-model="showUnit"> Цена за единицу</label>
        <label class="check"><input type="checkbox" v-model="showDims"> Размеры на эскизах</label>
        <label class="check"><input type="checkbox" v-model="showParts"> Изделие / стекло / сборка / монтаж</label>
        <button class="btn" @click="print">Печать / сохранить в PDF</button>
      </div>

      <article class="kp">
        <header class="kp__head">
          <div class="kp__company">
            <div class="kp__logo">{{ (c.company_name || 'P').replace(/[^A-Za-zА-Яа-яЁё]/g, '').charAt(0) }}</div>
            <div>
              <h1>{{ c.company_name }}</h1>
              <p>{{ [c.company_address, c.company_phone, c.company_email, c.company_site].filter(Boolean).join(' · ') }}</p>
              <p v-if="c.company_bin">БИН {{ c.company_bin }}</p>
            </div>
          </div>
          <div class="kp__doc">
            <div class="kp__doc-title">Коммерческое предложение</div>
            <div>{{ o.number ? '№ ' + o.number + ' ' : '' }}от {{ date(kp.date) }}</div>
            <div class="muted">действительно до {{ date(kp.valid_until) }}</div>
          </div>
        </header>

        <section class="kp__to">
          <div><span class="kp__label">Заказчик</span><b>{{ o.client?.name || 'Частное лицо' }}</b>
            <span v-if="o.client?.contact_person">, {{ o.client.contact_person }}</span>
            <span v-if="o.client?.phone"> · {{ o.client.phone }}</span></div>
          <div v-if="o.object_address"><span class="kp__label">Объект</span>{{ o.object_address }}</div>
        </section>

        <p class="kp__intro">Благодарим за обращение! Предлагаем изготовить и {{ hasInstall ? 'установить' : 'поставить' }} светопрозрачные конструкции из ПВХ-профиля по следующей спецификации:</p>

        <section v-for="(it, i) in o.items" :key="it.id" class="kp-item">
          <div class="kp-item__num">{{ i + 1 }}</div>
          <div class="kp-item__drawing">
            <window-drawing v-if="it.snapshot" :geometry="it.snapshot.geometry" :compact="!showDims" :show-locks="false" clean/>
            <small v-if="!it.snapshot?.geometry?.item" class="muted">вид изнутри</small>
          </div>
          <div class="kp-item__info">
            <h3>{{ it.name }}</h3>
            <dl class="specs specs--kp">
              <template v-for="(label, k) in DESC" :key="k"><template v-if="it.snapshot?.description?.[k] && (k !== 'weight' || kp?.show_weight) && (k !== 'thermal' || kp?.show_thermal)"><dt>{{ label }}</dt><dd>{{ it.snapshot.description[k] }}</dd></template></template>
            </dl>
          </div>
          <div class="kp-item__price">
            <div v-if="showUnit" class="muted">{{ it.quantity }} шт × {{ money(it.total_price / it.quantity) }}</div>
            <div v-else class="muted">{{ it.quantity }} шт</div>
            <b>{{ money(it.total_price) }}</b>
            <template v-if="showParts && it.snapshot?.totals?.breakdown">
              <small v-for="(label, key) in SECTIONS" :key="key" v-show="it.snapshot.totals.breakdown[key]?.price_total > 0" class="muted kp-part">
                {{ label }}: {{ money(it.snapshot.totals.breakdown[key].price_total) }}</small>
            </template>
          </div>
        </section>

        <section class="kp__totals">
          <table>
            <tr><td>Изделия ({{ o.items_qty }} шт)</td><td>{{ money(o.items_sum) }}</td></tr>
            <tr v-if="o.discount > 0"><td>Скидка {{ +o.discount_pct }}%</td><td>− {{ money(o.discount) }}</td></tr>
            <tr v-if="+o.extra_price > 0"><td>{{ o.extra_note || 'Дополнительные услуги' }}</td><td>{{ money(o.extra_price) }}</td></tr>
            <tr class="kp__grand"><td>Итого к оплате</td><td>{{ money(o.total) }}</td></tr>
            <tr v-if="installSum > 0" class="kp__sub"><td>в т.ч. монтаж</td><td>{{ money(installSum * (1 - o.discount_pct / 100)) }}</td></tr>
          </table>
          <p class="kp__words">{{ amountInWords(o.total) }}</p>
        </section>

        <section class="kp__terms">
          <div v-if="c.kp_lead_time"><h4>Срок изготовления</h4><p>{{ c.kp_lead_time }}<template v-if="hasLam && +c.lam_lead_days > 0"> + {{ c.lam_lead_days }} дн. на ламинацию профиля</template></p></div>
          <div v-if="c.kp_payment_terms"><h4>Условия оплаты</h4><p>{{ c.kp_payment_terms }}</p></div>
          <div v-if="c.kp_warranty"><h4>Гарантия</h4><p>{{ c.kp_warranty }}</p></div>
          <div v-if="c.company_bank"><h4>Реквизиты</h4><p class="pre">{{ c.company_bank }}</p></div>
        </section>

        <footer class="kp__foot">
          <p>{{ c.kp_footer }}</p>
          <div class="kp__sign">
            <div>Менеджер: <b>{{ o.manager || '________________' }}</b></div>
            <div>Подпись ____________ </div>
          </div>
        </footer>
      </article>
    </template>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const kp = ref(null);
    const error = ref('');
    const showUnit = ref(true);
    const showDims = ref(true);
    const o = computed(() => kp.value?.order);
    const c = computed(() => kp.value?.company || {});
    const showParts = ref(false);
    const hasLam = computed(() => (o.value?.items || []).some((it) => it.snapshot?.totals?.laminated));
    const installSum = computed(() => (o.value?.items || []).reduce((a, it) => a + (+it.snapshot?.totals?.breakdown?.install?.price_total || 0), 0));
    const hasInstall = computed(() => o.value?.items.some((it) => it.snapshot?.description?.extras?.includes('монтаж')));

    /**
     * КП по несохранённому быстрому расчёту (/calc/kp): изделие, цену и описание быстрый расчёт кладёт в память браузера
     * (kp.draft) и открывает эту страницу; шапка (реквизиты, сроки) — с сервера. Заказа и номера нет, заказчик — «Частное лицо».
     */
    function draftKp(head) {
      let d = null;
      try { d = JSON.parse(localStorage.getItem('kp.draft')); } catch { /* приватный режим */ }
      if (!d?.item) throw new Error('Нет расчёта для КП — откройте КП из быстрого расчёта');
      const it = { id: 0, ...d.item };
      const total = +it.total_price || 0;
      return { ...head, draft: true, order: { id: 0, number: '', client: { name: 'Частное лицо' }, object_address: '', manager: d.manager || '',
        items: [it], items_qty: +it.quantity || 1, items_sum: total, discount: 0, discount_pct: 0, extra_price: 0, extra_note: '', total } };
    }

    onMounted(async () => {
      try {
        kp.value = route.params.token ? (await api.publicKp(route.params.token)).data
          : route.params.id ? (await api.kp(route.params.id)).data
            : draftKp((await api.kpDraft()).data);
        showUnit.value = c.value.kp_show_unit_price !== '0';
        document.title = (o.value.number ? `КП № ${o.value.number}` : 'КП') + ` — ${o.value.client?.name || 'Частное лицо'}`;
        // Открыли «Печать КП» из меню списка (?print=1) — диалог печати, когда всё нарисовано; в адресе метку убираем
        if (route.query.print) {
          await nextTick();
          // заголовок вкладки (имя PDF) — после смены адреса вернуть свой
          setTimeout(() => { window.print(); const t = document.title; router.replace({ query: {} }).then(() => { document.title = t; }, () => {}); }, 300);
        }
      } catch (e) {
        error.value = e.message;
      }
    });
    return { kp, o, c, error, showUnit, showDims, showParts, installSum, hasLam, SECTIONS, hasInstall, money, date, amountInWords, DESC, print: () => window.print() };
  },
};
