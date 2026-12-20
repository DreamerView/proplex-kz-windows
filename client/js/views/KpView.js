import { auth as draftAuth } from '../auth.js';
import { draftScope } from '../draftScope.js';
import { ref, computed, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date } from '../format.js';
import { amountInWords } from '../words.js';
import WindowDrawing from '../components/WindowDrawing.js';
import { DESC, SECTIONS } from './OrderView.js';
import { lines, parseSchedule, scheduleAmounts, pctText } from '../objectTerms.js';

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
        <span v-if="kp.draft" class="kp-draft-note" title="Сохраните расчёт в заказ клиента — КП будет на клиента и с номером заказа">Расчёт не сохранён — {{ o.client?.name && o.client.name !== 'Частное лицо' ? 'КП по экрану, без номера заказа' : 'заказчик «Частное лицо»' }}</span>
        <label class="check"><input type="checkbox" v-model="showUnit"> Цена за единицу</label>
        <label class="check"><input type="checkbox" v-model="showDims"> Размеры на эскизах</label>
        <label class="check" title="Витражи и другие большие изделия — эскиз на всю ширину листа, описание под ним"><input type="checkbox" v-model="bigDraw"> Большие изделия крупно</label>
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
            <div class="kp__doc-title" :class="{ 'kp__doc-title--long': docTitle.length > 30 }">{{ docTitle }}</div>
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

        <p class="kp__intro">{{ intro }}</p>

        <section v-for="(it, i) in o.items" :key="it.id" class="kp-item" :class="{ 'kp-item--big': kpBig(it) }" :style="kpBig(it) ? { '--kp-h': kpBig(it) } : null">
          <div class="kp-item__num">{{ i + 1 }}</div>
          <div class="kp-item__drawing">
            <window-drawing v-if="it.snapshot" :geometry="it.snapshot.geometry" :compact="!showDims" :show-locks="false" clean/>
            <small v-if="!it.snapshot?.geometry?.item" class="muted">вид изнутри</small>
          </div>
          <div class="kp-item__info">
            <h3>{{ it.name }}</h3>
            <dl class="specs specs--kp">
              <template v-for="(label, k) in DESC" :key="k"><template v-if="it.snapshot?.description?.[k] && k !== 'lam' && (k !== 'weight' || kp?.show_weight) && (k !== 'thermal' || kp?.show_thermal)"><dt>{{ label }}</dt><dd>{{ it.snapshot.description[k] }}</dd></template></template>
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
            <tr v-if="o.discount > 0"><td>Скидка {{ +o.discount_pct }}%</td><td>− {{ money(totalRows.disc) }}</td></tr>
            <tr v-if="+o.extra_price > 0"><td>{{ o.extra_note || 'Дополнительные услуги' }}</td><td>{{ money(o.extra_price) }}</td></tr>
            <!-- Доп. расходы «в цене клиенту» (доставка, резерв на риски…) — строками: строки складываются в «Итого» -->
            <tr v-for="(x, i) in totalRows.costs" :key="'c' + i"><td>{{ x.name }}</td><td>{{ money(x.sum) }}</td></tr>
            <tr class="kp__grand"><td>Итого к оплате</td><td>{{ money(o.total) }}</td></tr>
            <tr v-if="installSum > 0" class="kp__sub"><td>в т.ч. монтаж</td><td>{{ money(installSum * (1 - o.discount_pct / 100)) }}</td></tr>
          </table>
          <p class="kp__words">{{ amountInWords(o.total) }}</p>
        </section>

        <!-- КП объекта: этапы работ, график оплаты с суммами, гарантии, риски, исключения и обязанности заказчика -->
        <template v-if="isObj">
          <section v-if="stages.length" class="kp-obj">
            <h4>Этапы работ</h4>
            <ol class="kp-stages"><li v-for="(x, i) in stages" :key="i"><i>{{ i + 1 }}</i><span>{{ x }}</span></li></ol>
          </section>
          <div v-if="sched.length || warranty" class="kp-obj-grid">
            <section v-if="sched.length" class="kp-obj">
              <h4>График оплаты</h4>
              <table class="kp-sched">
                <thead><tr><th class="c">№</th><th>Платёж</th><th class="c">%</th><th class="c">Сумма</th></tr></thead>
                <tbody><tr v-for="(x, i) in sched" :key="i"><td class="c">{{ i + 1 }}</td><td>{{ x.t }}</td><td class="c">{{ pctText(x.pct) }}%</td><td class="c">{{ money(x.sum) }}</td></tr></tbody>
                <tfoot><tr><td></td><td>Итого</td><td class="c">100%</td><td class="c">{{ money(o.total) }}</td></tr></tfoot>
              </table>
            </section>
            <section v-if="warranty" class="kp-obj"><h4>Гарантии</h4><p class="pre">{{ warranty }}</p></section>
          </div>
          <section v-if="risks.length" class="kp-obj"><h4>Риски и условия</h4>
            <ul class="kp-list"><li v-for="(x, i) in risks" :key="i">{{ x }}</li></ul></section>
          <section v-if="exclusions.length" class="kp-obj"><h4>Исключения и обязанности заказчика</h4>
            <ul class="kp-list"><li v-for="(x, i) in exclusions" :key="i">{{ x }}</li></ul></section>
        </template>

        <section class="kp__terms">
          <div v-if="c.kp_lead_time"><h4>Срок изготовления</h4><p>{{ c.kp_lead_time }}<template v-if="hasLam && +c.lam_lead_days > 0"> + {{ c.lam_lead_days }} дн. на ламинацию профиля</template></p></div>
          <!-- у объекта оплата — графиком, гарантия — своим разделом выше -->
          <div v-if="c.kp_payment_terms && !sched.length"><h4>Условия оплаты</h4><p>{{ c.kp_payment_terms }}</p></div>
          <div v-if="c.kp_warranty && !isObj"><h4>Гарантия</h4><p>{{ c.kp_warranty }}</p></div>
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
    const o = computed(() => kp.value?.order);
    const c = computed(() => kp.value?.company || {});
    const showParts = ref(false);
    const hasLam = computed(() => (o.value?.items || []).some((it) => it.snapshot?.totals?.laminated));
    const installSum = computed(() => (o.value?.items || []).reduce((a, it) => a + (+it.snapshot?.totals?.breakdown?.install?.price_total || 0), 0));
    const hasInstall = computed(() => o.value?.items.some((it) => it.snapshot?.description?.extras?.includes('монтаж')));

    // ----- Объект: свои заголовок и вступление, этапы, график оплаты, гарантия, риски (своё у заказа или из настроек «Объекты») -----
    const isObj = computed(() => !!+o.value?.is_object);
    const ob = computed(() => kp.value?.object || {});
    const docTitle = computed(() => (isObj.value && ob.value.obj_kp_title?.trim()) || 'Коммерческое предложение');
    /**
     * Без монтажа (ни у одного изделия его нет) КП объекта не обещает монтаж: {работы} во вступлении — «изготовить и поставить»
     * (и прежняя формулировка «изготовить, поставить и смонтировать» — так же), этапы и пункты рисков и исключений,
     * которые начинаются с «Монтаж…», не показываются, «на монтажные работы — N» из гарантии убирается.
     */
    const noInstall = computed(() => !hasInstall.value);
    const intro = computed(() => {
      const t = isObj.value ? String(ob.value.obj_kp_intro || '').trim() : '';
      if (t) {
        const work = noInstall.value ? 'изготовить и поставить' : 'изготовить, поставить и смонтировать';
        const s = t.replace(/\{работы\}/gi, work);
        return noInstall.value ? s.replace(/изготовить,\s*поставить\s+и\s+смонтировать/gi, work) : s;
      }
      return `Благодарим за обращение! Предлагаем изготовить и ${hasInstall.value ? 'установить' : 'поставить'} светопрозрачные конструкции из ${kpProfile(o.value?.items)} по следующей спецификации:`;
    });
    /** Строки без монтажа: этапы — любые про монтаж, остальные — только те, что о монтаже целиком («Монтаж начинается…»). */
    const dropInstall = (list, any) => (noInstall.value ? list.filter((x) => !(any ? /монтаж/i : /^монтаж/i).test(x)) : list);
    const stages = computed(() => (isObj.value ? dropInstall(lines(ob.value.obj_stages), true) : []));
    /** График оплаты с суммами от «Итого»: последний платёж — остаток, строки в сумме = «Итого». */
    const sched = computed(() => {
      if (!isObj.value) return [];
      let p = parseSchedule(o.value.pay_schedule);
      if (p.error || !p.rows.length) p = parseSchedule(ob.value.obj_pay_schedule);
      return p.error ? [] : scheduleAmounts(p.rows, +o.value.total || 0);
    });
    const warranty = computed(() => {
      if (!isObj.value) return '';
      const t = String(o.value.obj_warranty || '').trim() || ob.value.obj_warranty?.trim() || c.value.kp_warranty || '';
      // «…, на фурнитуру — 2 года, на монтажные работы — 2 года с даты акта» → «…, на фурнитуру — 2 года с даты акта»
      return noInstall.value ? t.replace(/[,;]?\s*на\s+монтаж[а-яё]*(?:\s+работ[а-яё]*)?\s*[—–-]\s*[^,.;]*?(?=\s+с\s+даты|[,.;]|$)/gi, '') : t;
    });
    const risks = computed(() => (isObj.value ? dropInstall(lines(String(o.value.obj_risks || '').trim() || ob.value.obj_risks)) : []));
    const exclusions = computed(() => (isObj.value ? dropInstall(lines(ob.value.obj_exclusions)) : []));
    /**
     * Итоги КП: доп. расходы «в цене клиенту» (доставка, резерв на риски…) строками. Вместе с изделиями, скидкой и доп. услугами
     * строки складываются в «Итого» до тенге: тенге округления — в последний расход процентом (он и так вычислен), иначе в скидку,
     * иначе в последний расход. Без расходов — как раньше.
     */
    const totalRows = computed(() => {
      const x = o.value;
      const rd = (v) => Math.round(+v || 0);
      const costs = (x?.costs || []).filter((r) => +r.billable && rd(r.sum) !== 0)
        .map((r) => ({ name: r.name, sum: rd(r.sum), calc: (r.pct != null && r.pct !== '') || !!+r.calc }));
      if (!costs.length) return { costs, disc: x?.discount };
      let disc = x.discount > 0 ? rd(x.discount) : 0;
      const diff = rd(x.total) - (rd(x.items_sum) - disc + (+x.extra_price > 0 ? rd(x.extra_price) : 0) + costs.reduce((a, r) => a + r.sum, 0));
      if (diff) {
        const i = costs.map((r) => r.calc).lastIndexOf(true);
        if (i >= 0) costs[i].sum += diff; else if (disc) disc -= diff; else costs[costs.length - 1].sum += diff;
      }
      return { costs, disc };
    });

    /**
     * КП по несохранённому быстрому расчёту (/calc/kp): изделие, цену и описание быстрый расчёт кладёт в память браузера
     * (kp.draft) и открывает эту страницу; шапка (реквизиты, сроки) — с сервера. Заказа и номера нет, заказчик — «Частное лицо».
     */
    function readDraft() {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(draftScope(draftAuth.user)('kp.draft'))); } catch { /* приватный режим */ }
      return d;
    }
    function draftKp(d, head) {
      // несколько изделий быстрого расчёта — items, одно — item
      const list = Array.isArray(d?.items) && d.items.length ? d.items : d?.item ? [d.item] : null;
      if (!list) throw new Error('Нет расчёта для КП — откройте КП из быстрого расчёта');
      const items = list.map((x, i) => ({ ...x, id: i }));
      const qty = items.reduce((a, it) => a + (+it.quantity || 1), 0);
      const total = Math.round(items.reduce((a, it) => a + (+it.total_price || 0), 0) * 100) / 100;
      // Сохраняют в объект — КП объекта: его разделы и скидка (своя у выбранного заказа или скидка объектов из настроек)
      const obj = !!d.is_object;
      const pct = obj ? Math.max(0, Math.min(100, +d.discount_pct || 0)) : 0;
      const discount = Math.round(total * pct) / 100;
      return { ...head, draft: true, order: { id: 0, number: '', client: { name: d.client || 'Частное лицо' }, object_address: d.address || '', manager: d.manager || '',
        items, items_qty: qty, items_sum: total, discount, discount_pct: pct, extra_price: 0, extra_note: '', total: Math.round((total - discount) * 100) / 100,
        is_object: obj ? 1 : 0, pay_schedule: d.pay_schedule || '', obj_warranty: obj ? d.obj_warranty || '' : '', obj_risks: obj ? d.obj_risks || '' : '', costs: [] } };
    }

    onMounted(async () => {
      try {
        kp.value = route.params.token ? (await api.publicKp(route.params.token)).data
          : route.params.id ? (await api.kp(route.params.id)).data
            : await (async () => { const d = readDraft(); return draftKp(d, (await api.kpDraft(!!d?.is_object)).data); })();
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
    return { bigDraw, kpBig, kp, o, c, error, showUnit, showDims, showParts, installSum, hasLam, SECTIONS, hasInstall, money, date, amountInWords, DESC, print: () => window.print(),
      isObj, docTitle, intro, stages, sched, warranty, risks, exclusions, totalRows, pctText };
  },
};
