import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, num, date, shortNo } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import Ico from '../components/Ico.js';
import { DESC } from './OrderView.js';
import { STEP_TONE } from './DealerOrdersView.js';

/** Цена с наценкой, до тенге. */
const withMk = (v, mk) => Math.round((+v || 0) * (1 + (+mk || 0) / 100));

/**
 * Заказ дилера: изделия с чертежами и ценами (его цена и цена для клиента), наценка, клиент, когда заберёт и как будет платить,
 * ход в цеху шагами, оплаты и долг. Черновик — можно добавлять и менять изделия и отправить заводу; после отправки — только
 * самовывоз и оплата (остальное — через менеджера завода).
 */
export default {
  name: 'DealerOrderView',
  components: { WindowDrawing, Ico },
  template: `
    <p v-if="error && !o" class="alert alert--error">{{ error }}</p>
    <div v-if="!o" class="muted">{{ error ? '' : 'Загрузка…' }}</div>
    <div v-else class="dlr dlo">
      <header class="dlo-head card">
        <div class="dlo-head__top">
          <router-link to="/dealer" class="dlr-ib" title="К моим заказам" aria-label="К моим заказам"><ico n="back"/></router-link>
          <div class="dlo-head__t">
            <h2 :title="'Полный номер ' + o.number">Заказ № {{ shortNo(o.number) }}</h2>
            <small>от {{ date(o.created_at) }}<template v-if="o.sent_at"> · отправлен {{ date(o.sent_at) }}</template><template v-if="o.dealer_ref"> · ваш № {{ o.dealer_ref }}</template></small>
          </div>
          <span class="pill dlr-badge dlr-badge--lg" :class="'pill--' + (STEP_TONE[o.step] || 'gray')">{{ o.status_label }}</span>
        </div>
        <!-- Шаги заказа: черновик → отправлен → принят → в цеху → готов → выдан -->
        <ol v-if="o.step !== 'lost'" class="dlr-steps" aria-label="Где заказ сейчас">
          <li v-for="(s, i) in steps" :key="s.k" :class="{ 'is-done': i < stepIdx, 'is-cur': i === stepIdx }"><i>{{ i < stepIdx ? '✓' : i + 1 }}</i><span>{{ s.t }}</span></li>
        </ol>
        <p v-else class="alert alert--error">Заказ отменён. Вопросы — менеджеру завода<template v-if="o.manager">: {{ o.manager.name }}<a v-if="o.manager.phone" :href="'tel:' + o.manager.phone"> {{ o.manager.phone }}</a></template>.</p>
        <div class="dlo-acts">
          <a v-if="o.items.length" :href="kpHref" target="_blank" rel="noopener" class="btn btn--ghost dlr-btn"><ico n="doc"/>КП для клиента</a>
          <router-link v-if="o.can_edit" :to="'/dealer/orders/' + o.id + '/items/new'" class="btn btn--ghost dlr-btn"><ico n="plus"/>Добавить изделие</router-link>
          <button v-if="o.can_edit" type="button" class="btn dlr-btn" :disabled="busy || !o.items.length" :title="o.items.length ? '' : 'Сначала добавьте изделие'" @click="send"><ico n="send"/>Отправить изготовителю</button>
          <button v-if="o.can_delete" type="button" class="btn btn--ghost dlr-btn dlr-btn--danger" :disabled="busy" @click="removeOrder"><ico n="trash"/>Удалить черновик</button>
        </div>
        <p v-if="o.can_edit" class="muted small dlo-hint">Черновик видите только вы. Отправьте заказ, когда клиент согласен: после отправки изделия меняет менеджер завода.</p>
        <p v-if="ok" class="alert alert--ok" role="status">{{ ok }}</p>
        <p v-if="error" class="alert alert--error" role="alert">{{ error }}</p>
      </header>

      <div class="dlo-grid">
        <div class="dlo-main">
          <!-- Ход в цеху: этапы со штуками (сделано из всех), стеклопакеты, готово -->
          <section v-if="showProd" class="card dlo-prod">
            <h3 class="card__title">В цеху <small class="muted">{{ o.production?.now || 'ждёт запуска в цеху' }}</small></h3>
            <ol class="dlr-prog">
              <li v-for="(s, i) in prodSteps" :key="i" :class="{ 'is-done': s.total > 0 && s.done >= s.total, 'is-part': s.done > 0 && s.done < s.total }">
                <i>{{ s.total > 0 && s.done >= s.total ? '✓' : i + 1 }}</i>
                <span>{{ s.t }}<small v-if="!s.plain">{{ s.done }} из {{ s.total }}</small></span>
              </li>
            </ol>
            <p class="dlo-ready">Плановая готовность: <b>{{ o.production?.planned_ready ? date(o.production.planned_ready) : 'не назначена' }}</b></p>
          </section>

          <!-- Изделия -->
          <section class="card dlo-items">
            <h3 class="card__title">Изделия <small class="muted">{{ num(o.items_qty) }} шт<template v-if="o.items_m2 > 0"> · {{ num(o.items_m2, 2) }} м²</template></small></h3>
            <p v-if="!o.items.length" class="muted">Изделий пока нет<template v-if="o.can_edit"> — «Добавить изделие» откроет расчёт</template>.</p>
            <article v-for="(it, i) in o.items" :key="it.id" class="dlo-item">
              <component :is="o.can_edit ? 'router-link' : 'div'" :to="o.can_edit ? itemUrl(it) : undefined" class="dlo-item__pic" :title="o.can_edit ? 'Изменить «' + it.name + '»' : it.name">
                <window-drawing v-if="it.snapshot?.geometry" :geometry="it.snapshot.geometry" compact/>
              </component>
              <div class="dlo-item__body">
                <div class="dlo-item__title"><b>{{ i + 1 }}. {{ it.name }}</b>
                  <span class="dlo-qty">{{ num(it.quantity) }} шт</span>
                  <span v-if="it.snapshot?.description?.size" class="muted">{{ it.snapshot.description.size }}</span></div>
                <dl v-if="it.snapshot" class="dlo-spec">
                  <template v-for="(label, k) in DESC" :key="k"><div v-if="k !== 'size' && it.snapshot.description?.[k] && (k !== 'weight' || me?.show_weight) && (k !== 'thermal' || me?.show_thermal)">
                    <dt>{{ label }}</dt><dd>{{ it.snapshot.description[k] }}</dd></div></template>
                </dl>
                <ul v-if="it.snapshot?.warnings?.length" class="dlo-warns"><li v-for="(w, j) in it.snapshot.warnings" :key="j">{{ typeof w === 'string' ? w : w.text }}</li></ul>
              </div>
              <div class="dlo-item__price">
                <span class="dlo-k">Ваша цена</span><b>{{ money(it.total_price) }}</b>
                <small v-if="it.quantity > 1">{{ money(it.unit_price) }} за шт</small>
                <template v-if="mkNow > 0"><span class="dlo-k">Для клиента</span><b class="dlo-retail">{{ money(itemRetail(it)) }}</b></template>
                <div v-if="o.can_edit" class="dlo-item__acts">
                  <router-link :to="itemUrl(it)" class="dlr-ib" title="Изменить" aria-label="Изменить"><ico n="edit"/></router-link>
                  <button type="button" class="dlr-ib dlr-ib--danger" title="Удалить из заказа" aria-label="Удалить из заказа" :disabled="busy" @click="removeItem(it)"><ico n="trash"/></button>
                </div>
              </div>
            </article>
            <!-- Итог по цене дилера: изделия (со скидкой), доп. услуги завода, к оплате -->
            <table v-if="o.items.length" class="dlo-sum"><tbody>
              <tr><td>Изделия по вашей цене<small v-if="o.discount_pct > 0"> · ваша скидка {{ pct(o.discount_pct) }}% уже учтена</small></td><td class="c">{{ money(o.items_sum) }}</td></tr>
              <tr v-for="(x, i) in o.extras" :key="i"><td>{{ x.name }}</td><td class="c">{{ money(x.sum) }}</td></tr>
              <tr class="dlo-sum__total"><td>К оплате заводу</td><td class="c">{{ money(o.total) }}</td></tr>
            </tbody></table>
          </section>
        </div>

        <aside class="dlo-side">
          <!-- Наценка дилера и цена для клиента -->
          <section class="card dlo-mk">
            <h3 class="card__title">Цена для клиента</h3>
            <div class="dlo-mk__row">
              <label class="dlo-f dlo-f--num"><span>Ваша наценка, %</span>
                <input type="number" inputmode="decimal" min="0" max="1000" step="1" :value="mkNow" :disabled="busy" @change="setMk($event.target.value)" @focus="$event.target.select()"></label>
              <div class="dlo-mk__sum"><span>Клиенту</span><b>{{ money(retailNow) }}</b></div>
            </div>
            <p class="muted small">{{ o.can_edit ? 'Наценка этого заказа — в КП для клиента и в цене «Для клиента». Пусто — ваша наценка по умолчанию.'
              : 'Заказ отправлен: наценка меняется только для КП (в заказе не сохраняется).' }}</p>
          </section>

          <!-- Клиент дилера: в черновике правится, после отправки — только видно -->
          <section class="card dlo-client">
            <h3 class="card__title">Ваш клиент</h3>
            <template v-if="o.can_edit">
              <label class="dlo-f"><span>Имя</span><input :value="o.end_client" maxlength="160" placeholder="Иванов Сергей" @change="patch({ end_client: $event.target.value })"></label>
              <label class="dlo-f"><span>Телефон</span><input :value="o.end_phone" type="tel" maxlength="40" placeholder="+7 7__ ___ __ __" @change="patch({ end_phone: $event.target.value })"></label>
              <label class="dlo-f"><span>Адрес</span><input :value="o.end_address" maxlength="255" placeholder="город, улица, дом" @change="patch({ end_address: $event.target.value })"></label>
              <label class="dlo-f"><span>Ваш номер заказа</span><input :value="o.dealer_ref" maxlength="40" placeholder="если ведёте свою нумерацию" @change="patch({ dealer_ref: $event.target.value })"></label>
              <label class="dlo-f"><span>Заметка для завода</span><textarea :value="o.dealer_note" rows="2" maxlength="4000" placeholder="пожелания к заказу" @change="patch({ dealer_note: $event.target.value })"></textarea></label>
            </template>
            <dl v-else class="dlo-ro">
              <div><dt>Имя</dt><dd>{{ o.end_client || '—' }}</dd></div>
              <div v-if="o.end_phone"><dt>Телефон</dt><dd><a :href="'tel:' + o.end_phone">{{ o.end_phone }}</a></dd></div>
              <div v-if="o.end_address"><dt>Адрес</dt><dd>{{ o.end_address }}</dd></div>
              <div v-if="o.dealer_note"><dt>Заметка</dt><dd class="pre">{{ o.dealer_note }}</dd></div>
            </dl>
          </section>

          <!-- Самовывоз и оплата: можно менять, пока заказ не выдан -->
          <section class="card dlo-pick">
            <h3 class="card__title">Когда заберёте</h3>
            <div class="dlo-pick__row">
              <label class="dlo-f"><span>Дата</span><input type="date" :value="o.pickup_date || ''" :disabled="!o.can_edit_pickup" @change="patch({ pickup_date: $event.target.value })"></label>
              <label class="dlo-f dlo-f--time"><span>Время</span><input type="time" step="900" :value="o.pickup_time || ''" :disabled="!o.can_edit_pickup" @change="patch({ pickup_time: $event.target.value })"></label>
            </div>
            <h3 class="card__title">Как будете платить</h3>
            <div class="dlr-tiles" role="radiogroup" aria-label="Как будете платить">
              <button v-for="p in payIntents" :key="p.v" type="button" role="radio" class="dlr-tile" :class="{ 'is-on': o.pay_intent === p.v }" :aria-checked="o.pay_intent === p.v"
                      :disabled="!o.can_edit_pickup || busy" @click="patch({ pay_intent: o.pay_intent === p.v ? '' : p.v })">{{ p.t }}</button>
            </div>
            <label class="dlo-f"><span>Примечание к оплате</span><input :value="o.pay_note" maxlength="160" placeholder="например: половина при отгрузке" :disabled="!o.can_edit_pickup" @change="patch({ pay_note: $event.target.value })"></label>
          </section>

          <!-- Оплаты и долг -->
          <section v-if="o.step !== 'draft'" class="card dlo-pays">
            <h3 class="card__title">Оплаты</h3>
            <table v-if="o.payments.length" class="dlo-pays__t"><tbody>
              <tr v-for="(p, i) in o.payments" :key="i"><td>{{ date(p.paid_at) }}</td><td>{{ p.method_label || '' }}</td><td class="c">{{ money(p.amount) }}</td></tr>
            </tbody></table>
            <p v-else class="muted small">Оплат пока нет.</p>
            <div class="dlo-pays__sum">
              <div><span>Оплачено</span><b>{{ money(o.paid) }}</b></div>
              <div :class="{ 'is-debt': o.debt > 0 }"><span>{{ o.debt > 0 ? 'Долг' : 'Долга нет' }}</span><b>{{ money(Math.max(0, o.debt)) }}</b></div>
            </div>
          </section>

          <section v-if="o.manager" class="card dlo-mgr">
            <h3 class="card__title">Ваш менеджер</h3>
            <p><b>{{ o.manager.name }}</b><a v-if="o.manager.phone" :href="'tel:' + o.manager.phone" class="btn btn--ghost dlr-btn dlo-call">{{ o.manager.phone }}</a></p>
          </section>
        </aside>
      </div>
    </div>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const o = ref(null);
    const steps = ref([]);
    const payIntents = ref([]);
    const me = ref(null);
    const error = ref('');
    const ok = ref('');
    const busy = ref(false);
    /** Наценка для КП после отправки (в заказе не сохраняется); null — как у заказа. */
    const kpMk = ref(null);

    function apply(r) {
      o.value = r.data;
      if (r.steps) steps.value = r.steps;
      if (r.pay_intents) payIntents.value = r.pay_intents;
    }
    async function load() {
      error.value = '';
      try {
        const [r, m] = await Promise.all([api.dealerOrder(route.params.id), me.value ? null : api.dealerMe().catch(() => null)]);
        apply(r);
        if (m) me.value = m.data;
        document.title = 'Заказ № ' + shortNo(r.data.number);
      } catch (e) {
        error.value = e.message;
      }
    }
    onMounted(load);
    watch(() => route.params.id, (v, old) => { if (v && v !== old) { kpMk.value = null; load(); } });

    const msg = (e) => (e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message);
    let okTimer = null;
    const flash = (t) => { ok.value = t; clearTimeout(okTimer); okTimer = setTimeout(() => (ok.value = ''), 3000); };
    /** Поле заказа: сразу на сервер, ответ — весь заказ заново. */
    async function patch(data) {
      error.value = '';
      busy.value = true;
      try {
        apply(await api.updateDealerOrder(o.value.id, data));
        flash('Сохранено');
      } catch (e) {
        error.value = msg(e);
        load(); // в полях — как на сервере
      } finally {
        busy.value = false;
      }
    }

    const stepIdx = computed(() => steps.value.findIndex((s) => s.k === o.value?.step));
    const pct = (v) => num(v, +v % 1 ? 1 : 0);
    // ----- Наценка: в черновике — у заказа (сервер), после отправки — только для КП -----
    const mkNow = computed(() => (kpMk.value != null ? kpMk.value : +o.value?.markup_pct || 0));
    function setMk(v) {
      const s = String(v).trim().replace(',', '.');
      if (s !== '' && (!Number.isFinite(+s) || +s < 0 || +s > 1000)) { error.value = 'Наценка — от 0 до 1000 %'; return; }
      if (o.value.can_edit) { kpMk.value = null; patch({ dealer_markup_pct: s === '' ? null : +s }); return; }
      kpMk.value = s === '' ? null : +s;
    }
    const itemRetail = (it) => (kpMk.value != null ? withMk(it.total_price, kpMk.value) : it.retail_total);
    const retailNow = computed(() => (kpMk.value != null ? (o.value?.items || []).reduce((a, it) => a + withMk(it.total_price, kpMk.value), 0) : +o.value?.retail_total || 0));
    const kpHref = computed(() => router.resolve({ path: `/dealer/orders/${o.value.id}/kp`, query: kpMk.value != null ? { markup: kpMk.value } : {} }).href);
    const itemUrl = (it) => `/dealer/orders/${o.value.id}/items/${it.id}`;

    // ----- Ход в цеху: Принят → этапы цеха (сделано из всех) → стеклопакеты → Готов -----
    const showProd = computed(() => ['accepted', 'production', 'ready', 'done'].includes(o.value?.step));
    const prodSteps = computed(() => {
      const x = o.value, p = x?.production;
      const on = (list) => (list.includes(x?.step) ? 1 : 0);
      const out = [{ t: 'Принят', done: on(['accepted', 'production', 'ready', 'done']), total: 1, plain: true }];
      for (const s of p?.stages || []) out.push({ t: s.name, done: +s.done || 0, total: +s.total || 0 });
      if (p?.glass && !(p.stages || []).some((s) => s.code === p.glass.code)) out.push({ t: p.glass.name || 'Стеклопакеты', done: +p.glass.done || 0, total: +p.glass.total || 0 });
      out.push({ t: 'Готов', done: on(['ready', 'done']), total: 1, plain: true });
      return out;
    });

    async function send() {
      const x = o.value;
      const miss = [!x.pickup_date && 'когда заберёте', !x.pay_intent && 'как будете платить'].filter(Boolean);
      if (!confirm(`Отправить заказ № ${shortNo(x.number)} изготовителю?\n\nПосле отправки изделия и клиента меняет только менеджер завода. Цены пересчитаются по сегодняшнему прайсу.`
        + (miss.length ? `\n\nЕщё не указано: ${miss.join(', ')} — можно указать и после отправки.` : ''))) return;
      error.value = '';
      busy.value = true;
      try {
        apply(await api.sendDealerOrder(x.id));
        kpMk.value = null;
        flash('Заказ отправлен изготовителю');
      } catch (e) {
        error.value = msg(e);
      } finally {
        busy.value = false;
      }
    }
    async function removeOrder() {
      if (!confirm(`Удалить черновик № ${shortNo(o.value.number)} со всеми изделиями? Отменить это нельзя.`)) return;
      busy.value = true;
      try {
        await api.deleteDealerOrder(o.value.id);
        router.push('/dealer');
      } catch (e) {
        error.value = msg(e);
      } finally {
        busy.value = false;
      }
    }
    async function removeItem(it) {
      if (!confirm(`Удалить «${it.name}» из заказа?`)) return;
      busy.value = true;
      try {
        await api.deleteDealerItem(it.id);
        await load();
      } catch (e) {
        error.value = msg(e);
      } finally {
        busy.value = false;
      }
    }

    return { o, steps, payIntents, me, error, ok, busy, stepIdx, pct, mkNow, setMk, itemRetail, retailNow, kpHref, itemUrl, showProd, prodSteps,
      patch, send, removeOrder, removeItem, DESC, STEP_TONE, money, num, date, shortNo };
  },
};
