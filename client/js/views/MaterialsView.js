import {materialPhoto} from '../materialPhoto.js';
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { money, date, num, shortNo } from '../format.js';
import { amountInWords } from '../words.js';

/** Количество: до трёх знаков без лишних нулей («975», «10,98», «1,782»). */
const qty = (v) => num(v, 3).replace(/,(\d*?)0+$/, ',$1').replace(/,$/, '');
/** Длина хлыста в метрах: 6000 → «6», 6500 → «6,5». */
const whipM = (mm) => num(mm / 1000, mm % 1000 ? 1 : 0);

/**
 * Спецификация материалов заказа на листе A4 — к оплате и получению материалов со склада (/orders/:id/materials).
 * Как «Спецификация материалов» RasKon: разделы по группам расчёта с итогом (масса, сумма), профиль — целыми хлыстами
 * по раскрою заказа, итог и сумма прописью. Цены и массу можно убрать галочками (лист для склада без цен).
 */
export default {
  name: 'MaterialsView',
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <template v-if="!d"><div v-if="!error" class="muted">Загрузка…</div></template>
    <template v-else>
      <div class="kp-toolbar no-print dkp-bar">
        <router-link :to="'/orders/' + d.order.id" class="btn btn--ghost">← К заказу</router-link>
        <label v-if="d.prices" class="check"><input type="checkbox" v-model="prices"> Цены</label>
        <label class="check"><input type="checkbox" v-model="photos"> Сечения и детали</label>
        <label class="check"><input type="checkbox" v-model="kg"> Масса</label>
        <div class="seg seg--sm" role="group" aria-label="Ориентация A4">
          <button type="button" :class="{'is-active':landscape}" :aria-pressed="landscape" @click="landscape=true">Альбомная</button>
          <button type="button" :class="{'is-active':!landscape}" :aria-pressed="!landscape" @click="landscape=false">Книжная</button>
        </div>
        <button type="button" class="btn" @click="print">Печать / сохранить в PDF</button>
      </div>

      <article class="msp" :class="landscape?'msp-wide':'msp-tall'">
        <div class="msp__top"><span>{{ d.company.name }}<template v-if="d.company.phone"> · {{ d.company.phone }}</template></span><span>напечатано {{ stamp }}</span></div>
        <h1 class="msp__title">Спецификация материалов</h1>
        <dl class="msp__head">
          <dt>1. Заказ</dt><dd>№ {{ d.order.number }}<template v-if="d.order.created_at"> от {{ date(d.order.created_at) }}</template></dd>
          <dt>2. Заказчик</dt><dd>{{ d.client?.name || '' }}</dd>
          <dt>3. Адрес и тел.</dt><dd>{{ [d.order.object_address || d.client?.address, d.client?.phone].filter(Boolean).join(' · ') }}</dd>
          <dt>4. Конструкции</dt><dd>{{ d.designs.map((x) => x.name + (x.qty > 1 ? ' — ' + x.qty + ' шт' : '')).join('; ') }}</dd>
        </dl>
        <p class="msp__area">Площадь заказа, м²: <b>{{ qty(d.area) }}</b></p>

        <div class="msp-scroll"><table class="msp__t">
          <colgroup><col style="width:4%"><col style="width:13%"><col v-if="photos" style="width:11%"><col><col style="width:5%"><col style="width:9%"><col style="width:10%"><col v-if="kg" style="width:8%"><col v-if="showPrices" style="width:10%"><col v-if="showPrices" style="width:12%"></colgroup>
          <thead><tr>
            <th class="c">№</th><th>Артикул</th><th v-if="photos">Рисунок</th><th>Наименование</th><th class="c">Ед.</th><th class="c">Кол-во</th><th class="c">Хлысты</th>
            <th v-if="kg" class="c">кг</th><template v-if="showPrices"><th class="c">Цена</th><th class="c">Сумма</th></template>
          </tr></thead>
          <tbody v-for="g in groups" :key="g.name">
            <tr class="msp__sec"><td></td><td :colspan="cols - 1">{{ g.name }}</td></tr>
            <tr v-for="l in g.lines" :key="l.n">
              <td class="c">{{ l.n }}</td><td class="msp__sku">{{ l.sku }}</td>
              <td v-if="photos" class="msp-pic">
                <button v-if="l.picture?.src" :title="l.picture.kind" @click="inspect(l)" type="button">
                  <img :src="l.picture.src" :alt="l.sku||l.name"><small v-if="/пример|схема/i.test(l.picture.kind)">Схема</small>
                </button><span v-else>—</span>
              </td>
              <td class="msp-name"><span>{{ l.name }}</span><small v-if="l.provisional" class="msp__note">Временная цена</small><small v-if="l.net != null" class="msp__note">по расчёту {{ qty(l.net) }} м</small></td>
              <td class="c">{{ l.unit }}</td><td class="c"><b>{{ qty(l.qty) }}</b></td>
              <td class="c">{{ l.whips ? l.whips + (l.whip_len ? ' × ' + whipM(l.whip_len) + ' м' : ' шт') : '' }}</td>
              <td v-if="kg" class="c">{{ l.kg != null ? num(l.kg, 3) : '' }}</td>
              <template v-if="showPrices"><td class="c">{{ l.price ? num(l.price, 2) : '' }}</td><td class="c">{{ l.sum ? num(l.sum, 2) : '' }}</td></template>
            </tr>
            <tr class="msp__sub"><td></td><td :colspan="kgCol - 1">Итого по разделу</td>
              <td v-if="kg" class="c">{{ g.kg ? num(g.kg, 3) : '' }}</td><template v-if="showPrices"><td></td><td class="c">{{ num(g.sum, 2) }}</td></template></tr>
          </tbody>
          <tfoot><tr><td></td><td :colspan="kgCol - 1">Итого</td>
            <td v-if="kg" class="c">{{ num(total.kg, 3) }}</td><template v-if="showPrices"><td></td><td class="c">{{ num(total.sum, 2) }}</td></template></tr></tfoot>
        </table></div>
        <p v-if="showPrices" class="msp__words">На сумму: {{ amountInWords(total.sum) }}</p>
        <p class="msp__hint">Профиль — целыми хлыстами по раскрою заказа: склад отпускает хлыстами, остатки передаются вместе с профилем.</p>
        <p v-for="e in d.errors" :key="e" class="msp__err">Не вошло: {{ e }}</p>
        <div class="msp__sign"><div>Отпустил ____________________</div><div>Получил ____________________</div></div>
      </article>
      <dialog class="msp-preview no-print" ref="dialog" @close="detail=null">
        <header><strong>{{detail?.sku}} · {{detail?.name}}</strong><button type="button" class="btn" @click="dialog.close()">Закрыть</button></header>
        <img v-if="detail" :src="detail.picture.src" :alt="detail.name">
        <div>{{detail?.picture.kind}}</div>
      </dialog>
    </template>
  `,
  setup() {
    const route = useRoute();
    const d = ref(null);
    const error = ref('');
    const prices = ref(true);
    const kg = ref(true);
    const showPrices = computed(() => prices.value && d.value?.prices);
    // Столбцы: №, артикул, наименование, ед., кол-во, хлысты (+ кг, + цена и сумма)
    const landscape=ref(true),dialog=ref(null),detail=ref(null),photos=ref(true);
    function inspect(l){detail.value=l;dialog.value.showModal()}
    const kgCol = computed(()=>photos.value?7:6);
    const cols = computed(() => kgCol.value + (kg.value ? 1 : 0) + (showPrices.value ? 2 : 0));

    const groups = computed(() => {
      const out = [];
      let n = 0;
      for (const l of d.value?.lines || []) {
        let g = out[out.length - 1];
        if (!g || g.name !== l.group) out.push((g = { name: l.group, lines: [], kg: 0, sum: 0 }));
        g.lines.push({ ...l, picture: materialPhoto(l.sku,true,l.name), n: ++n });
        g.kg += +l.kg || 0;
        g.sum += +l.sum || 0;
      }
      return out;
    });
    const total = computed(() => groups.value.reduce((a, g) => ({ kg: a.kg + g.kg, sum: a.sum + g.sum }), { kg: 0, sum: 0 }));
    const stamp = computed(() => (d.value ? date(d.value.printed_at) + ' ' + String(d.value.printed_at).slice(11, 16) : ''));
    onMounted(async () => {
      try {
        d.value = (await api.orderMaterials(route.params.id)).data;
        document.title = 'Спецификация материалов — заказ № ' + shortNo(d.value.order.number);
      } catch (e) {
        error.value = e.message;
      }
    });
    return { landscape,dialog,detail,inspect,photos, d, error, prices, kg, showPrices, kgCol, cols, groups, total, stamp, qty, whipM, money, date, num, amountInWords, print: () => window.print() };
  },
};
