import { projectTotal } from '../orderTotal.js';
import StudioCard from '../components/StudioCard.js';
import {canStage,loadStudio} from '../studioOffer.js';
import {panesOf,offerCompany,website,leadLine,stripThanks,terms} from '../offerLayout.js';
import { can,auth as draftAuth } from '../auth.js';
import { draftScope } from '../draftScope.js';
import { ref, computed, onMounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date } from '../format.js';
import { amountInWords } from '../words.js';
import WindowDrawing from '../components/WindowDrawing.js';
import { DESC, SECTIONS } from './OrderView.js';
import { lines, parseSchedule, scheduleAmounts, pctText } from '../objectTerms.js';
import { LangSwitch } from '../i18n.js';

export default {
  name: 'KpView',
  components: { WindowDrawing, LangSwitch, StudioCard },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <template v-if="!kp"><div v-if="!error" class="muted">Загрузка…</div></template>
    <template v-else>
      <div class="kp-toolbar no-print" @change="savePrefs">
        <router-link v-if="!kp.public && !kp.draft" :to="'/orders/' + o.id" class="btn btn--ghost">← К заказу</router-link>
        <router-link v-if="kp.draft" to="/calc" class="btn btn--ghost">← К расчёту</router-link>
        <span v-if="kp.draft" class="kp-draft-note" title="Сохраните расчёт в заказ клиента — КП будет на клиента и с номером заказа">Расчёт не сохранён — {{ o.client?.name && o.client.name !== 'Частное лицо' ? 'КП по экрану, без номера заказа' : 'заказчик «Частное лицо»' }}</span>
        <label class="check st-switch" title="Вид изделия с улицы и карточки фурнитуры. Для сложных блоков остаётся чертёж."><input type="checkbox" v-model="studio" :disabled="!canPhoto"> Фото-КП</label>
        <label class="check"><input type="checkbox" v-model="showUnit"> Цена за единицу</label>
        <label class="check"><input type="checkbox" v-model="showDims"> Размеры на эскизах</label>
        <label class="check" title="Витражи и другие большие изделия — эскиз на всю ширину листа, описание под ним"><input type="checkbox" v-model="bigDraw"> Большие изделия крупно</label>
        <label class="check"><input type="checkbox" v-model="showParts"> Изделие / стекло / сборка / монтаж</label>
        <label v-if="o.items.length > 1" class="check" title="Таблица в начале КП: все изделия одной строкой — размер, количество, сумма"><input type="checkbox" v-model="showSum" @change="sumSet"> Сводная таблица</label>
        <label class="check" title="Эскизы меньше — на лист помещается больше изделий"><input type="checkbox" v-model="compact"> Компактно</label>
        <span class="kp-terms-pick" v-if="!kp.public">
          <label class="check"><input type="checkbox" v-model="lead"> Изготовление</label>
          <label class="check"><input type="checkbox" v-model="payment"> Оплата</label>
          <label class="check"><input type="checkbox" v-model="guarantee"> Гарантия</label>
        </span>
        <button v-if="!kp.draft&&!kp.public&&can('orders')" class="btn btn--ghost" @click="copyOffer">Скопировать ссылку</button>
        <span role="status" v-if="copyStatus">{{copyStatus}}</span>
        <router-link v-if="!kp.public&&can('company')&&!c.company_name" class="btn btn--ghost" to="/company">Заполнить реквизиты</router-link>
        <lang-switch title="Язык подписей КП / КҰ тілі" />
        <button class="btn" @click="print">Печать / сохранить в PDF</button>
      </div>

      <article class="kp kp--offer" :class="{ 'kp--compact': compact }">
        <header class="kp__head">
          <div class="kp__company">
            <img v-if="c.company_logo && !logoFailed" ref="logoImage" class="kp__brand-image"
                 :src="c.company_logo" alt="Логотип компании" @error="logoFailed=true">
            <div v-else-if="c.company_name" class="kp__logo">{{ (c.company_name || 'P').replace(/[^A-Za-zА-Яа-яЁё]/g, '').charAt(0) }}</div>
            <div class="kp__identity">
              <h1 v-if="c.company_name">{{ c.company_name }}</h1>
              <div v-if="c.company_phone || c.company_email || site" class="kp__contacts">
                <span v-if="c.company_phone">{{ c.company_phone }}</span>
                <span v-if="c.company_email">{{ c.company_email }}</span>
                <a v-if="site" :href="site" target="_blank" rel="noopener noreferrer">{{ c.company_site }}</a>
              </div>
            </div>
          </div>
          <div class="kp__doc">
            <div class="kp__doc-title" :class="{ 'kp__doc-title--long': docTitle.length > 30 }">{{ docTitle }}</div>
            <div class="kp__dates">
              <span>{{ o.number ? '№ ' + o.number + ' ' : '' }}от {{ date(kp.date) }}</span>
              <span>Действительно до {{ date(kp.valid_until) }}</span>
            </div>
          </div>
        </header>

        <p v-if="kp.expired" class="kp__expired">Срок действия предложения истёк {{ date(kp.valid_until) }}. Цены могли измениться — уточните их у менеджера<template v-if="c.company_phone">: {{ c.company_phone }}</template>.</p>

        <section class="kp__to">
          <div><span class="kp__label">Заказчик</span><b>{{ o.client?.name || 'Частное лицо' }}</b></div>
          <div v-if="o.object_address"><span class="kp__label">Объект</span>{{ o.object_address }}</div>
        </section>

        <p v-if="intro" class="kp__intro">{{ intro }}</p>

        <!-- Сводная таблица: все изделия одной строкой — видно состав и суммы до подробных карточек -->
        <section v-if="showSum && o.items.length > 1" class="kp-sum">
          <table class="kp-sched">
            <thead><tr><th class="c">№</th><th>Изделие</th><th class="c">Размер, мм</th><th class="c">Кол-во</th><th v-if="showUnit" class="c">Цена</th><th class="c">Сумма</th></tr></thead>
            <tbody><tr v-for="(it, i) in o.items" :key="it.id"><td class="c">{{ i + 1 }}</td><td>{{ it.name }}</td><td class="c">{{ sizeOf(it) }}</td><td class="c">{{ it.quantity }}</td>
              <td v-if="showUnit" class="c">{{ money(it.total_price / it.quantity) }}</td><td class="c">{{ money(it.total_price) }}</td></tr></tbody>
            <tfoot><tr><td></td><td>Всего<template v-if="areaSum > 0"> · площадь {{ areaSum.toFixed(2).replace('.', ',') }} м²</template></td><td></td><td class="c">{{ o.items_qty }}</td><td v-if="showUnit"></td><td class="c">{{ money(o.items_sum) }}</td></tr></tfoot>
          </table>
        </section>

        <template v-for="(it, i) in o.items" :key="it.id">
        <studio-card v-if="studio && canStage(it.snapshot?.geometry)" :item="it" :number="i+1" :dims="showDims" :unit="showUnit" :parts="showParts" :sections="SECTIONS" :weight="!!kp.show_weight" :thermal="!!kp.show_thermal"/>
        <section v-else class="kp-item" :class="{ 'kp-item--big': kpBig(it) }" :style="kpBig(it) ? { '--kp-h': kpBig(it) } : null">
          <div class="kp-item__num">{{ i + 1 }}</div>
          <div class="kp-item__drawing">
            <window-drawing v-if="it.snapshot" :geometry="it.snapshot.geometry" :compact="!showDims" :show-locks="false" clean sheet offer/>
            <small v-if="!it.snapshot?.geometry?.item" class="muted">вид изнутри</small>
          </div>
          <div class="kp-item__info">
            <h3>{{ it.name }} <small v-if="singleUnit">· 1 шт.</small></h3>
            <dl class="specs specs--kp">
              <template v-for="(label, k) in DESC" :key="k"><template v-if="it.snapshot?.description?.[k] && k !== 'lam' && k !== 'splits' && (k !== 'opening' || !it.snapshot?.geometry || it.snapshot.geometry.item) && (k !== 'weight' || kp?.show_weight) && (k !== 'thermal' || kp?.show_thermal)"><dt>{{ label }}</dt><dd>{{ it.snapshot.description[k] }}</dd></template></template>
              <template v-if="showDims&&panesOf(it)"><dt>На 1 шт., мм</dt><dd>{{panesOf(it)}}</dd></template>
            </dl>
          </div>
          <div v-if="!singleUnit || showParts && it.snapshot?.totals?.breakdown" class="kp-item__price">
            <div v-if="!singleUnit" class="kp__item-sum">
              <span>{{ it.quantity }} шт.<template v-if="showUnit && +it.quantity > 1"> × {{ money(it.total_price / it.quantity) }}</template></span>
              <b>{{ money(it.total_price) }}</b>
            </div>
            <template v-if="showParts && it.snapshot?.totals?.breakdown">
              <small v-for="(label, key) in SECTIONS" :key="key" v-show="it.snapshot.totals.breakdown[key]?.price_total > 0" class="muted kp-part">
                {{ label }}: {{ money(it.snapshot.totals.breakdown[key].price_total) }}</small>
            </template>
          </div>
        </section>

        </template>
        <section class="kp__totals">
          <table><tbody>
            <tr v-if="!simpleTotal || totalRows.rounding"><td>Изделия ({{ o.items_qty }} шт.)</td><td>{{ money(o.items_sum) }}</td></tr>
            <tr v-if="o.discount > 0"><td>Скидка {{ +o.discount_pct }}%</td><td>− {{ money(totalRows.disc) }}</td></tr>
            <tr v-if="+o.extra_price > 0"><td>{{ o.extra_note || 'Дополнительные услуги' }}</td><td>{{ money(o.extra_price) }}</td></tr>
            <!-- Доп. расходы «в цене клиенту» (доставка, резерв на риски…) — строками: строки складываются в «Итого» -->
            <tr v-for="(x, i) in totalRows.costs" :key="'c' + i"><td>{{ x.name }}</td><td>{{ money(x.sum) }}</td></tr>
            <tr v-if="totalRows.rounding"><td>Округление</td><td>{{ totalRows.rounding > 0 ? '+' : '−' }} {{ money(Math.abs(totalRows.rounding)) }}</td></tr>
            <tr class="kp__grand"><th scope="row">Итого к оплате</th><td>{{ money(o.total) }}</td></tr>
            <tr v-if="installSum > 0" class="kp__sub"><td>в т.ч. монтаж</td><td>{{ money(installSum * (1 - o.discount_pct / 100)) }}</td></tr>
          </tbody></table>
          <p class="kp__words">{{ amountInWords(o.total) }}</p>
        </section>

        <!-- КП объекта: этапы работ, график оплаты с суммами, гарантии, риски, исключения и обязанности заказчика -->
        <template v-if="isObj">
          <section v-if="stages.length" class="kp-obj">
            <h4>Этапы работ</h4>
            <ol class="kp-stages"><li v-for="(x, i) in stages" :key="i"><i>{{ i + 1 }}</i><span>{{ x }}</span></li></ol>
          </section>
          <div v-if="payment&&sched.length || guarantee&&warranty" class="kp-obj-grid">
            <section v-if="payment&&sched.length" class="kp-obj">
              <h4>График оплаты</h4>
              <table class="kp-sched">
                <thead><tr><th class="c">№</th><th>Платёж</th><th class="c">%</th><th class="c">Сумма</th></tr></thead>
                <tbody><tr v-for="(x, i) in sched" :key="i"><td class="c">{{ i + 1 }}</td><td>{{ x.t }}</td><td class="c">{{ pctText(x.pct) }}%</td><td class="c">{{ money(x.sum) }}</td></tr></tbody>
                <tfoot><tr><td></td><td>Итого</td><td class="c">100%</td><td class="c">{{ money(o.total) }}</td></tr></tfoot>
              </table>
            </section>
            <section v-if="guarantee&&warranty" class="kp-obj"><h4>Гарантии</h4><p class="pre">{{ warranty }}</p></section>
          </div>
          <section v-if="risks.length" class="kp-obj"><h4>Риски и условия</h4>
            <ul class="kp-list"><li v-for="(x, i) in risks" :key="i">{{ x }}</li></ul></section>
          <section v-if="exclusions.length" class="kp-obj"><h4>Исключения и обязанности заказчика</h4>
            <ul class="kp-list"><li v-for="(x, i) in exclusions" :key="i">{{ x }}</li></ul></section>
        </template>

        <section v-if="lead&&c.kp_lead_time || payment&&c.kp_payment_terms&&!sched.length || guarantee&&c.kp_warranty&&!isObj" class="kp__terms kp__terms--lines" aria-label="Условия предложения">
          <div v-if="lead&&c.kp_lead_time"><h4>Изготовление</h4><p>{{ leadLine(c.kp_lead_time,payment) }}<template v-if="hasLam && +c.lam_lead_days > 0"> + {{ c.lam_lead_days }} дн. на ламинацию профиля</template></p></div>
          <!-- у объекта оплата — графиком, гарантия — своим разделом выше -->
          <div v-if="payment && c.kp_payment_terms && !sched.length"><h4>Оплата</h4><p>{{ c.kp_payment_terms }}</p></div>
          <div v-if="guarantee && c.kp_warranty && !isObj"><h4>Гарантия</h4><p>{{ c.kp_warranty }}</p></div>
        </section>

        <footer class="kp__foot">
          <p v-if="c.kp_footer">{{ c.kp_footer }}</p>
          <div class="kp__sign">
            <section class="kp__sign-col">
              <h4 class="kp__sign-cap">Поставщик</h4>
              <b v-if="c.company_name">{{ c.company_name }}</b>
              <div v-if="c.company_bin || c.company_inn">{{c.company_bin?'БИН / ИИН '+c.company_bin:''}} {{c.company_inn?'ИНН '+c.company_inn:''}}</div>
              <div v-if="c.company_address">{{ c.company_address }}</div>
              <div v-if="c.company_bank" class="pre">{{ c.company_bank }}</div>
              <div v-if="o.manager">Менеджер {{ o.manager }}</div>
              <div class="kp__line"><span>Подпись</span><i></i></div>
            </section>
            <section class="kp__sign-col">
              <h4 class="kp__sign-cap">Заказчик</h4>
              <b>{{ o.client?.name || 'Частное лицо' }}</b>
              <div v-if="o.client?.contact_person">{{ o.client.contact_person }}</div>
              <div v-if="o.client?.phone">{{ o.client.phone }}</div>
              <div>С предложением согласен</div>
              <div class="kp__line kp__date-line"><span>Дата</span><i></i></div>
              <div class="kp__line"><span>Подпись</span><i></i></div>
            </section>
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
    // Галочки панели запоминаются в браузере: менеджер настроил вид КП один раз
    const PREF = 'kp.view';
    const pref = (() => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch { return {}; } })();
    const studio=ref(false);
    const canPhoto=computed(()=>kp.value?.order?.items?.some(it=>canStage(it.snapshot?.geometry)));
    const logoImage=ref(null), logoFailed=ref(false);
    async function print(){
      if(studio.value && canPhoto.value){
        await loadStudio();
        await nextTick();
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      }
      // Обычная печать и ?print=1 должны дождаться изображения в шапке.
      await nextTick();
      if (logoImage.value?.decode) {
        try { await logoImage.value.decode(); }
        catch { logoFailed.value=true; await nextTick(); }
      }
      window.print();
    }
    const showUnit = ref(true);
    const showDims = ref(pref.dims ?? true);
    const showSum = ref(pref.sum ?? false);
    const compact = ref(pref.compact ?? true);
    const [lead,payment,guarantee]=terms(pref,route.query.terms,!!route.params.token).map(x=>ref(x));
    const copyStatus=ref('');
    async function copyOffer(){
      if(kp.value?.public||kp.value?.draft||!can('orders'))return;
      try{
        const {token}=await api.shareKp(o.value.id);
        if(!token)throw Error('Нет ссылки');
        const code=[lead,payment,guarantee].map(x=>+x.value).join('');
        const url=location.origin+'/s/kp/'+token+'?terms='+code+'&studio='+Number(studio.value);
        // Safari после запроса к серверу копировать уже не даёт — тогда ссылку показываем, её копируют сами
        try{await navigator.clipboard.writeText(url);copyStatus.value='Ссылка с выбранными условиями скопирована'}
        catch{prompt('Скопируйте ссылку:',url);copyStatus.value=''}
      }catch{copyStatus.value='Не удалось скопировать ссылку'}
    }
    /** Из чего изделия в КП: все алюминиевые — «алюминиевого профиля», есть и те и другие — оба, иначе ПВХ. */
    const kpProfile = (items) => {
      const a = (items || []).filter(it => it.snapshot?.geometry && !it.snapshot.geometry.item).map(it => {
        const sn = it.snapshot, mat = sn.system?.material || sn.geometry?.material;
        if (mat === 'alu') return 'alu';
        if (mat === 'pvc') return 'pvc';
        const name = String(sn.description?.system || sn.system?.name || '');
        if (/\b(?:AL\s*HAUSE|DORA|AWD|XJ[-\s]|ASP[-\s]|ZYF[-\s])|алюмин/i.test(name)) return 'alu';
        // В снимках ПВХ старых версий поле material отсутствует по формату движка.
        return 'pvc';
      });
      return a.length && a.every(x=>x==='alu') ? 'алюминиевого профиля' : a.includes('alu') ? 'ПВХ- и алюминиевого профиля' : 'ПВХ-профиля';
    };
    /** Крупное изделие (витраж, портал): эскиз на всю ширину листа, данные — под ним. → высота эскиза (мм) или null. */
    const bigDraw = ref(pref.big ?? true);
    const kpBig = (it) => {
      const g = it?.snapshot?.geometry;
      if (!bigDraw.value || !g || g.item) return null;
      const m = Math.max(+g.width || 0, +g.height || 0);
      if (m < 2500 && (g.cells || []).length < 6) return null;
      return Math.round(Math.min(200, Math.max(130, (m / 4000) * 190))) + 'mm';
    };
    const o = computed(() => kp.value?.order);
    const c = computed(() => offerCompany(kp.value?.company||{}));
    const site=computed(()=>website(c.value.company_site));
    const showParts = ref(pref.parts ?? false);
    // «Сводная таблица» запоминается, только когда её переключили сами: иначе решает число изделий
    let sumOwn = pref.sum != null;
    const sumSet = () => { sumOwn = true; };
    function savePrefs() {
      try { localStorage.setItem(PREF, JSON.stringify({ studio:route.params.token?pref.studio:studio.value, terms:route.params.token?pref.terms:[lead.value,payment.value,guarantee.value],unit: showUnit.value, dims: showDims.value, big: bigDraw.value, parts: showParts.value, compact: compact.value, ...(sumOwn ? { sum: showSum.value } : {}) })); } catch { /* приватный режим */ }
    }
    /** Размер изделия для сводной таблицы: по чертежу, иначе из описания. */
    const sizeOf = (it) => {
      const g = it?.snapshot?.geometry;
      if (g && !g.item && +g.width > 0 && +g.height > 0) return g.width + ' × ' + g.height;
      return String(it?.snapshot?.description?.size || '').replace(/\s*мм\s*$/, '') || '—';
    };
    /** Общая площадь изделий, м² (штучные товары без чертежа не считаются). */
    const areaSum = computed(() => (o.value?.items || []).reduce((a, it) => {
      const g = it.snapshot?.geometry;
      return a + (g && !g.item ? ((+g.width || 0) * (+g.height || 0) / 1e6) * (+it.quantity || 1) : 0);
    }, 0));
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
      const t = isObj.value ? stripThanks(ob.value.obj_kp_intro) : '';
      if (t) {
        const work = noInstall.value ? 'изготовить и поставить' : 'изготовить, поставить и смонтировать';
        const s = t.replace(/\{работы\}/gi, work)
          .replace(/\{профиль\}/gi, kpProfile(o.value?.items))
          .replace(/из\s+ПВХ-профиля(?=\s|[.,;:]|$)/gi, 'из ' + kpProfile(o.value?.items));
        return noInstall.value ? s.replace(/изготовить,\s*поставить\s+и\s+смонтировать/gi, work) : s;
      }
      return '';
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
      // Строки КП показаны в целых тенге. Не относим округление к скидке или монтажу.
      const before = rd(+x?.total - (+x?.rounding || 0));
      const rounding = rd(x?.total) - before;
      if (!costs.length) {
        const shown = rd(x?.items_sum) - rd(x?.discount) + rd(x?.extra_price);
        return { costs, disc: x?.discount, rounding: x?.rounding ? rd(x.total) - shown : 0 };
      }
      let disc = x.discount > 0 ? rd(x.discount) : 0;
      const diff = before - (rd(x.items_sum) - disc + (+x.extra_price > 0 ? rd(x.extra_price) : 0) + costs.reduce((a, r) => a + r.sum, 0));
      if (diff) {
        const i = costs.map((r) => r.calc).lastIndexOf(true);
        if (i >= 0) costs[i].sum += diff; else if (disc) disc -= diff; else costs[costs.length - 1].sum += diff;
      }
      return { costs, disc, rounding };
    });

    // Скрываем только повтор суммы. Скидки, расходы и разбивка остаются в КП.
    const simpleTotal = computed(() => {
      const x = o.value;
      return x.items.length === 1 && !+x.discount && !+x.extra_price && !totalRows.value.costs.length
        && +x.items[0].total_price === +x.items_sum && Math.abs(+x.items_sum + (+x.rounding || 0) - +x.total) < 0.005;
    });
    const singleUnit = computed(() => simpleTotal.value && +o.value.items[0].quantity === 1);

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
      const quote = projectTotal(total, pct, !!+d.round_100);
      return { ...head, draft: true, order: { id: 0, number: '', client: { name: d.client || 'Частное лицо' }, object_address: d.address || '', manager: d.manager || '',
        items, items_qty: qty, items_sum: total, ...quote, discount_pct: pct, extra_price: 0, extra_note: '',
        is_object: obj ? 1 : 0, pay_schedule: d.pay_schedule || '', obj_warranty: obj ? d.obj_warranty || '' : '', obj_risks: obj ? d.obj_risks || '' : '', costs: [] } };
    }

    onMounted(async () => {
      try {
        kp.value = route.params.token ? (await api.publicKp(route.params.token)).data
          : route.params.id ? (await api.kp(route.params.id)).data
            : await (async () => { const d = readDraft(); return draftKp(d, (await api.kpDraft(!!d?.is_object)).data); })();
        const list=kp.value.order.items;
        const door=list.length===1 && list[0].snapshot?.geometry?.cells?.some(c=>c.type?.startsWith('door'));
        studio.value=!!canPhoto.value && (route.query.studio!=null ? route.query.studio==='1' : route.params.token ? false : pref.studio ?? !!door);
        showUnit.value = pref.unit ?? c.value.kp_show_unit_price !== '0';
        // сводная таблица сама появляется, когда изделий три и больше (пока менеджер не решил иначе)
        if (pref.sum == null) showSum.value = (o.value.items || []).length >= 3;
        document.title = (o.value.number ? `КП № ${o.value.number}` : 'КП') + ` — ${o.value.client?.name || 'Частное лицо'}`;
        // Открыли «Печать КП» из меню списка (?print=1) — диалог печати, когда всё нарисовано; в адресе метку убираем
        if (route.query.print) {
          await nextTick();
          // заголовок вкладки (имя PDF) — после смены адреса вернуть свой
          setTimeout(async () => { await print(); const t = document.title; router.replace({ query: {} }).then(() => { document.title = t; }, () => {}); }, 300);
        }
      } catch (e) {
        error.value = e.message;
      }
    });
    return { simpleTotal,singleUnit,logoImage,logoFailed,panesOf,lead,payment,guarantee,copyStatus,copyOffer,can,site,leadLine,showSum, compact, savePrefs, sumSet, sizeOf, areaSum, bigDraw, kpBig, kp, o, c, error, showUnit, showDims, showParts, installSum, hasLam, SECTIONS, hasInstall, money, date, amountInWords, DESC, studio,canPhoto,canStage,print,
      isObj, docTitle, intro, stages, sched, warranty, risks, exclusions, totalRows, pctText };
  },
};
