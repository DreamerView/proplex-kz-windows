import { auth as draftAuth } from '../auth.js';
import { draftScope } from '../draftScope.js';
import { ref, computed, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date, shortNo } from '../format.js';
import { amountInWords } from '../words.js';
import WindowDrawing from '../components/WindowDrawing.js';
import { DESC } from './OrderView.js';

/**
 * КП дилера своему клиенту (печать / PDF): продавец — дилер (его реквизиты для КП), цены — для клиента (его цена + его наценка).
 * Цены завода и данные завода в КП нет; «Изготовитель: …» строкой внизу — только если дилер сам отметил (запоминается в браузере).
 * /dealer/orders/:id/kp — по заказу (?markup=N — наценка только для этого КП); /dealer/kp — по расчёту, ещё не сохранённому в заказ
 * (изделия и цены конструктор кладёт в память браузера, kp.dealer).
 */
export default {
  name: 'DealerKpView',
  components: { WindowDrawing },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <template v-if="!kp"><div v-if="!error" class="muted">Загрузка…</div></template>
    <template v-else>
      <div class="kp-toolbar no-print dkp-bar">
        <router-link v-if="orderId" :to="'/dealer/orders/' + orderId" class="btn btn--ghost dlr-btn">← К заказу</router-link>
        <router-link v-else to="/calc" class="btn btn--ghost dlr-btn">← К расчёту</router-link>
        <span v-if="!orderId" class="kp-draft-note">Расчёт ещё не в заказе — КП по экрану</span>
        <label class="check"><input type="checkbox" v-model="showUnit"> Цена за штуку</label>
        <label class="check"><input type="checkbox" v-model="showDims"> Размеры на эскизах</label>
        <label class="check" title="Витражи и другие большие изделия — эскиз на всю ширину листа, описание под ним"><input type="checkbox" v-model="bigDraw"> Большие изделия крупно</label>
        <label class="check" title="Строкой внизу КП: «Изготовитель: …» — если клиенту важно, чей завод"><input type="checkbox" v-model="showMaker" @change="saveMaker"> Указать изготовителя</label>
        <label v-if="orderId" class="dkp-mk" title="Наценка только для этого КП — в заказе не меняется">Наценка, %
          <input type="number" inputmode="decimal" min="0" max="1000" step="1" :value="kp.markup_pct" @change="reMarkup($event.target.value)"></label>
        <button class="btn dlr-btn" @click="print">Печать / сохранить в PDF</button>
      </div>

      <article class="kp kp--offer dkp">
        <header class="kp__head">
          <div class="kp__company">
            <div class="kp__logo">{{ (kp.dealer.name || 'К').replace(/[^A-Za-zА-Яа-яЁё]/g, '').charAt(0) || 'К' }}</div>
            <div>
              <h1>{{ kp.dealer.name }}</h1>
              <p>{{ [kp.dealer.address, kp.dealer.phone].filter(Boolean).join(' · ') }}</p>
            </div>
          </div>
          <div class="kp__doc">
            <div class="kp__doc-title">Коммерческое предложение</div>
            <div>{{ kp.number ? '№ ' + kp.number + ' ' : '' }}от {{ date(kp.date) }}</div>
            <div class="muted">действительно до {{ date(kp.valid_until) }}</div>
          </div>
        </header>

        <section class="kp__to">
          <div><span class="kp__label">Заказчик</span><b>{{ kp.client?.name || 'Частное лицо' }}</b><span v-if="kp.client?.phone"> · {{ kp.client.phone }}</span></div>
          <div v-if="kp.client?.address"><span class="kp__label">Адрес</span>{{ kp.client.address }}</div>
        </section>

        <p class="kp__intro">Благодарим за обращение! Предлагаем изготовить и {{ hasInstall ? 'установить' : 'поставить' }} светопрозрачные конструкции из {{ kpProfile(kp.items) }} по следующей спецификации:</p>

        <section v-for="(it, i) in kp.items" :key="it.id" class="kp-item" :class="{ 'kp-item--big': kpBig(it) }" :style="kpBig(it) ? { '--kp-h': kpBig(it) } : null">
          <div class="kp-item__num">{{ i + 1 }}</div>
          <div class="kp-item__drawing">
            <window-drawing v-if="it.snapshot?.geometry" :geometry="it.snapshot.geometry" :compact="!showDims" :show-locks="false" clean/>
            <small v-if="it.snapshot?.geometry && !it.snapshot.geometry.item" class="muted">вид изнутри</small>
          </div>
          <div class="kp-item__info">
            <h3>{{ it.name }}</h3>
            <dl class="specs specs--kp">
              <template v-for="(label, k) in DESC" :key="k"><template v-if="it.snapshot?.description?.[k] && k !== 'lam' && (k !== 'weight' || kp.show_weight) && (k !== 'thermal' || kp.show_thermal)"><dt>{{ label }}</dt><dd>{{ it.snapshot.description[k] }}</dd></template></template>
            </dl>
          </div>
          <div class="kp-item__price">
            <div v-if="showUnit" class="muted">{{ it.quantity }} шт × {{ money(it.total_price / (it.quantity || 1)) }}</div>
            <div v-else class="muted">{{ it.quantity }} шт</div>
            <b>{{ money(it.total_price) }}</b>
          </div>
        </section>

        <section class="kp__totals">
          <table><tbody>
            <tr><td>Изделия ({{ qty }} шт)</td><td>{{ money(kp.total) }}</td></tr>
            <tr class="kp__grand"><td>Итого к оплате</td><td>{{ money(kp.total) }}</td></tr>
          </tbody></table>
          <p class="kp__words">{{ amountInWords(kp.total) }}</p>
        </section>

        <footer class="kp__foot">
          <p v-if="showMaker && maker">Изготовитель: {{ maker }}</p>
          <div class="kp__sign">
            <div>{{ kp.dealer.name }}</div>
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
    /** Из чего изделия в КП: все алюминиевые — «алюминиевого профиля», есть и те и другие — оба, иначе ПВХ. */
    const kpProfile = (items) => { const a = (items || []).map((it) => it.snapshot?.system?.material === 'alu'); return a.length && a.every(Boolean) ? 'алюминиевого профиля' : a.some(Boolean) ? 'ПВХ- и алюминиевого профиля' : 'ПВХ-профиля'; };
    /** Крупное изделие (витраж, портал): эскиз на всю ширину листа, данные — под ним. → высота эскиза (мм) или null. */
    const bigDraw = ref(true);
    const kpBig = (it) => {
      const g = it?.snapshot?.geometry;
      if (!bigDraw.value || !g || g.item) return null;
      const m = Math.max(+g.width || 0, +g.height || 0);
      if (m < 2500 && (g.cells || []).length < 6) return null;
      return Math.round(Math.min(200, Math.max(130, (m / 4000) * 190))) + 'mm';
    };
    const orderId = computed(() => route.params.id || null);
    // «Изготовитель: …» — по выбору дилера, запоминается в этом браузере
    const showMaker = ref(false);
    try { showMaker.value = localStorage.getItem('dkp.maker') === '1'; } catch { /* приватный режим */ }
    const saveMaker = () => { try { localStorage.setItem('dkp.maker', showMaker.value ? '1' : '0'); } catch { /* приватный режим */ } };
    const maker = ref('');
    const qty = computed(() => (kp.value?.items || []).reduce((a, it) => a + (+it.quantity || 1), 0));
    const hasInstall = computed(() => (kp.value?.items || []).some((it) => String(it.snapshot?.description?.extras || '').includes('монтаж')));

    /** КП по расчёту без заказа: изделия — из памяти браузера, реквизиты дилера — из его профиля. */
    function draftKp(me) {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(draftScope(draftAuth.user)('kp.dealer'))); } catch { /* приватный режим */ }
      const list = Array.isArray(d?.items) && d.items.length ? d.items : d?.item ? [d.item] : null;
      if (!list) throw new Error('Нет расчёта для КП — откройте КП из расчёта');
      const items = list.map((x, i) => ({ ...x, id: i }));
      const today = new Date();
      const iso = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
      const until = new Date(today.getTime() + (me.kp?.validity_days || 14) * 86400000);
      return { dealer: { name: me.kp?.name || me.name, phone: me.kp?.phone || me.phone, address: me.kp?.address || me.address },
        number: '', date: iso(today), valid_until: iso(until), client: { name: d.client || '' }, markup_pct: d.markup_pct ?? null,
        items, total: Math.round(items.reduce((a, it) => a + (+it.total_price || 0), 0) * 100) / 100,
        show_weight: !!me.show_weight, show_thermal: !!me.show_thermal };
    }
    async function load(markup) {
      error.value = '';
      try {
        const me = (await api.dealerMe()).data;
        maker.value = me.company?.name || '';
        kp.value = orderId.value ? (await api.dealerKp(orderId.value, markup)).data : draftKp(me);
        document.title = 'КП' + (kp.value.number ? ' № ' + shortNo(kp.value.number) : '') + (kp.value.client?.name ? ' — ' + kp.value.client.name : '');
      } catch (e) {
        error.value = e.message;
      }
    }
    function reMarkup(v) {
      const s = String(v).trim().replace(',', '.');
      router.replace({ query: s === '' ? {} : { markup: s } }).catch(() => {});
      load(s === '' ? undefined : s);
    }
    onMounted(async () => {
      await load(route.query.markup ?? undefined);
      if (kp.value && route.query.print) { await nextTick(); setTimeout(() => window.print(), 300); }
    });
    return { kpProfile, bigDraw, kpBig, kp, error, showUnit, showDims, showMaker, saveMaker, maker, orderId, qty, hasInstall, reMarkup, DESC, money, date, amountInWords, print: () => window.print() };
  },
};
