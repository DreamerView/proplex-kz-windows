import { ref, reactive, computed, watch, onMounted } from 'vue';
import { api } from '../api.js';
import { money, date, today } from '../format.js';
import Ico, { closeDd } from './Ico.js';

/** Документы заказа: выдача договора, счёта, акта и накладной одним меню, реестр с повторной печатью и отправкой клиенту. */
export default {
  name: 'OrderDocuments',
  components: { Ico },
  props: { order: { type: Object, required: true } },
  emits: ['changed'],
  template: `
    <section class="ov-sec ov-docs">
      <div class="ov-sec__head">
        <h3 class="ov-h">Документы</h3>
        <span class="ov-sp"></span>
        <button v-if="order.items.length" type="button" class="ov-add ov-add--quiet" :disabled="busy" title="Отправить клиенту ссылку на коммерческое предложение (WhatsApp, e-mail)" @click="openSend('kp')"><ico n="send"/>КП</button>
        <details v-if="order.items.length" ref="dd" class="ov-dd ov-dd--end">
          <summary class="ov-add"><ico n="plus"/>Документ</summary>
          <div class="ov-menu">
            <button type="button" :disabled="busy || !f.template_id" @click="pick($event, 'contract')">Договор<small>{{ tplName || 'нет шаблона — настройте в «Шаблоны»' }}</small></button>
            <button type="button" :disabled="busy" @click="pick($event, 'invoice')">Счёт<small>{{ invoiceHint }}</small></button>
            <button type="button" :disabled="busy" @click="pick($event, 'act')">Акт выполненных работ<small>на сумму заказа</small></button>
            <button type="button" :disabled="busy" @click="pick($event, 'waybill')">Накладная<small>отпуск изделий, форма З-2</small></button>
            <hr>
            <button type="button" @click="closeDd($event); opts = !opts"><ico n="sliders"/>Параметры: шаблон, вид счёта, дата</button>
          </div>
        </details>
      </div>
      <ul v-if="docs.length" class="ov-doclist">
        <li v-for="d in docs" :key="d.id" :title="d.title + ' · ' + money(d.amount)">
          <router-link :to="'/documents/' + d.id" target="_blank">{{ SHORT[d.type] || d.type }} № {{ d.number }}</router-link>
          <small>{{ date(d.doc_date) }}<template v-if="d.type === 'invoice'"> · {{ money(d.amount) }}</template></small>
          <small v-if="d.sent_at" class="ov-sent" :title="'Отправлен клиенту ' + d.sent_at"><ico n="check"/>отпр.</small>
          <span class="ov-acts">
            <button type="button" class="ov-ib ov-ib--xs" title="Отправить клиенту (WhatsApp, e-mail, ссылка)" @click="openSend('doc', d)"><ico n="send"/></button>
            <button type="button" class="ov-ib ov-ib--xs ov-ib--danger" title="Удалить из реестра" @click="remove(d)"><ico n="x"/></button>
          </span>
        </li>
      </ul>
      <p v-else class="ov-empty">{{ order.items.length ? 'Пока не выдавались.' : 'Добавьте изделия, чтобы выдать договор или счёт.' }}</p>
      <div v-if="opts && order.items.length" class="ov-form ov-docopts">
        <label>Шаблон договора<select v-model="f.template_id"><option v-for="t in templates" :key="t.id" :value="t.id">{{ t.name }}</option></select></label>
        <label>Счёт на<select v-model="f.mode">
          <option value="prepay">предоплату {{ prepayPct }}% — {{ money(order.total * prepayPct / 100) }}</option>
          <option value="rest" :disabled="order.debt <= 0">остаток — {{ money(Math.max(0, order.debt)) }}</option>
          <option value="full">всю сумму — {{ money(order.total) }}</option>
          <option value="custom">свою сумму</option>
        </select></label>
        <div v-if="f.mode === 'custom'" class="ov-docopts__pair">
          <input type="number" step="any" min="0" v-model.number="f.amount" placeholder="Сумма, ₸">
          <input v-model.trim="f.purpose" placeholder="Назначение">
        </div>
        <label>Дата документов<input type="date" v-model="f.doc_date"></label>
        <label class="check check--sm"><input type="checkbox" v-model="f.set_status"> договор → статус «Договор подписан»</label>
        <div class="ov-docopts__foot"><router-link to="/company?tab=templates">шаблоны документов</router-link><button type="button" class="ov-link" @click="opts = false">готово</button></div>
      </div>
      <div v-if="send" class="ov-form ov-send">
        <div class="ov-send__head"><b>Отправить: {{ send.label }}</b><button type="button" class="ov-ib ov-ib--xs" title="Закрыть" @click="send = null"><ico n="x"/></button></div>
        <p class="ov-faint">Клиент откроет по ссылке без входа — только просмотр и печать. {{ send.client?.phone || send.client?.email ? 'Контакты — из карточки клиента.' : 'У клиента нет телефона и e-mail — WhatsApp спросит, кому отправить.' }}</p>
        <textarea v-model="send.text" rows="3"></textarea>
        <div class="ov-send__go">
          <button type="button" class="btn btn--sm ov-wa" @click="sendVia('whatsapp')">WhatsApp{{ send.client?.phone ? ' · ' + send.client.phone : '' }}</button>
          <button type="button" class="btn btn--ghost btn--sm" @click="sendVia('email')">E-mail{{ send.client?.email ? ' · ' + send.client.email : '' }}</button>
          <button type="button" class="btn btn--ghost btn--sm" @click="copy">{{ copied ? 'скопировано' : 'Копировать ссылку' }}</button>
          <a class="btn btn--ghost btn--sm" :href="send.url" target="_blank">Открыть как клиент</a>
        </div>
      </div>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
    </section>
  `,
  setup(props, { emit }) {
    const docs = ref([]), templates = ref([]), error = ref(''), busy = ref(false), prepayPct = ref(70), opts = ref(false);
    const f = reactive({ template_id: null, set_status: true, mode: 'prepay', amount: null, purpose: '', doc_date: today() });
    const modeLabel = computed(() => ({ prepay: `предоплата ${prepayPct.value}%`, rest: 'остаток', full: 'вся сумма', custom: 'своя сумма' })[f.mode]);
    /** Подсказки в меню: какой шаблон договора и на что будет счёт. */
    const tplName = computed(() => templates.value.find((t) => t.id === f.template_id)?.name || '');
    const invoiceHint = computed(() => {
      const o = props.order;
      if (f.mode === 'prepay') return `на предоплату ${prepayPct.value}% · ${money(o.total * prepayPct.value / 100)}`;
      if (f.mode === 'rest') return `на остаток · ${money(Math.max(0, o.debt))}`;
      if (f.mode === 'full') return `на всю сумму · ${money(o.total)}`;
      return f.amount ? `на ${money(f.amount)}` : 'на свою сумму — укажите в настройках';
    });
    const dd = ref(null);
    /** Открыть меню «+ Документ» (следующий шаг «Выдать договор»). */
    const openMenu = () => { if (dd.value) dd.value.open = true; };
    const pick = (e, type) => { closeDd(e); create(type); };
    const clientType = computed(() => props.order.client?.type || 'person');

    const isObj = computed(() => !!+props.order.is_object);
    const pickTemplate = () => {
      const list = templates.value;
      // Объектовый заказ — сначала шаблон «для объекта», затем по типу клиента
      const t = (isObj.value && (list.find((x) => x.client_type === 'object' && +x.is_default) || list.find((x) => x.client_type === 'object')))
        || list.find((x) => x.client_type === clientType.value && +x.is_default) || list.find((x) => x.client_type === clientType.value)
        || list.find((x) => x.client_type === 'any') || list.find((x) => x.client_type !== 'object') || list[0];
      f.template_id = t?.id ?? null;
    };
    async function load() {
      try {
        const r = await api.documents(props.order.id);
        docs.value = r.data;
        templates.value = r.templates;
        prepayPct.value = +r.prepay_pct || 70;
        if (!templates.value.some((t) => t.id === f.template_id)) pickTemplate();
        if (props.order.paid > 0 && f.mode === 'prepay' && props.order.paid >= props.order.total * prepayPct.value / 100) f.mode = 'rest';
      } catch (e) { error.value = e.message; }
    }
    watch([clientType, isObj], pickTemplate);
    // Стал объектом / перестал — предоплата по графику объекта (сервер отдаёт аванс графика)
    watch(() => [props.order.is_object, props.order.pay_schedule], (v, old) => { if (old && String(v) !== String(old)) load(); });

    async function create(type) {
      if (busy.value) return;
      error.value = '';
      busy.value = true;
      // Окно — сразу, в самом нажатии: после ответа сервера Safari и iPad новую вкладку уже не откроют
      const w = window.open('', '_blank');
      try {
        const r = await api.createDocument(props.order.id, { type, ...f });
        if (w) w.location = `/documents/${r.data.id}`;
        await load();
        if (type === 'contract' && f.set_status) emit('changed');
      } catch (e) {
        if (w) w.close();
        error.value = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message;
      } finally { busy.value = false; }
    }
    // ----- Отправка клиенту: ссылка без входа + WhatsApp / e-mail -----
    const ICON = { contract: '📄', invoice: '🧾', act: '✅', waybill: '📦' };
    const SHORT = { contract: 'Договор', invoice: 'Счёт', act: 'Акт', waybill: 'Накладная' };
    const send = ref(null), copied = ref(false);
    const fill = (r, url) => r.text.replace('{, имя}', r.client?.name ? ', ' + r.client.name : '').replace('{документ}', r.label)
      .replace('{компания}', r.company || '').replace('{ссылка}', url);
    async function openSend(kind, d) {
      error.value = ''; copied.value = false;
      try {
        const r = kind === 'kp' ? await api.shareKp(props.order.id) : await api.shareDocument(d.id);
        const url = location.origin + (kind === 'kp' ? '/s/kp/' : '/s/d/') + r.token;
        send.value = { kind, id: kind === 'kp' ? props.order.id : d.id, label: r.label, url, client: r.client, text: fill(r, url) };
      } catch (e) { error.value = e.message; }
    }
    // Телефон для wa.me: только цифры, 8XXXXXXXXXX → 7XXXXXXXXXX, 10 цифр → +7
    const waPhone = (p) => { let x = String(p || '').replace(/\D/g, ''); if (x.length === 11 && x[0] === '8') x = '7' + x.slice(1); if (x.length === 10) x = '7' + x; return x; };
    async function sendVia(via) {
      const s = send.value;
      if (via === 'whatsapp') window.open('https://wa.me/' + waPhone(s.client?.phone) + '?text=' + encodeURIComponent(s.text), '_blank');
      else location.href = 'mailto:' + encodeURIComponent(s.client?.email || '') + '?subject=' + encodeURIComponent(s.label) + '&body=' + encodeURIComponent(s.text);
      try {
        if (s.kind === 'kp') await api.shareKp(s.id, { sent: true, via: via === 'whatsapp' ? 'WhatsApp' : 'e-mail' });
        else { await api.shareDocument(s.id, { sent: true, via: via === 'whatsapp' ? 'WhatsApp' : 'e-mail' }); load(); }
      } catch (e) { error.value = e.message; }
    }
    async function copy() {
      try { await navigator.clipboard.writeText(send.value.url); copied.value = true; } catch { prompt('Скопируйте ссылку:', send.value.url); }
    }
    async function remove(d) {
      if (!confirm(`Удалить ${SHORT[d.type] || 'документ'} № ${d.number} из реестра? Номер освободится, ссылка у клиента перестанет открываться.`)) return;
      try { await api.deleteDocument(d.id); } catch (e) { error.value = e.message; }
      load();
    }
    onMounted(load);
    return { ICON, SHORT, send, copied, openSend, sendVia, copy, docs, templates, error, busy, f, prepayPct, opts, modeLabel, tplName, invoiceHint, dd, openMenu, pick, closeDd, create, remove, money, date };
  },
};
