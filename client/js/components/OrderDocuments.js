import { ref, reactive, computed, watch, onMounted } from 'vue';
import { api } from '../api.js';
import { money, date, today } from '../format.js';

/** Документы заказа: выдача договора и счетов, реестр с повторной печатью. */
export default {
  name: 'OrderDocuments',
  props: { order: { type: Object, required: true } },
  emits: ['changed'],
  template: `
    <section class="card card--tight docs-card">
      <div class="card__head"><h3 class="card__title">Документы</h3>
        <div class="btn-row btn-row--tight" v-if="order.items.length">
          <button class="btn btn--xs" :disabled="busy || !f.template_id" title="Выдать договор по шаблону и открыть для печати" @click="create('contract')">+ Договор</button>
          <button class="btn btn--ghost btn--xs" :disabled="busy" :title="'Счёт: ' + modeLabel" @click="create('invoice')">+ Счёт</button>
          <button class="btn btn--ghost btn--xs" :disabled="busy" title="Акт выполненных работ (оказанных услуг) на сумму заказа" @click="create('act')">+ Акт</button>
          <button class="btn btn--ghost btn--xs" :disabled="busy" title="Накладная на отпуск изделий (форма З-2)" @click="create('waybill')">+ Накладная</button>
          <button class="btn btn--xs doc-send-kp" :disabled="busy" title="Отправить клиенту ссылку на коммерческое предложение (WhatsApp, e-mail)" @click="openSend('kp')">📤 КП</button>
          <button class="icon-btn icon-btn--xs" :class="{ 'is-active': opts }" title="Шаблон, вид счёта, дата" @click="opts = !opts">⚙</button>
        </div>
      </div>
      <div v-if="docs.length" class="doc-chips">
        <span v-for="d in docs" :key="d.id" class="doc-chip" :title="d.title + ' · ' + money(d.amount)">
          <router-link :to="'/documents/' + d.id" target="_blank">{{ ICON[d.type] || '📄' }} {{ SHORT[d.type] || d.type }} № {{ d.number }}</router-link>
          <small class="muted">{{ date(d.doc_date) }}<template v-if="d.type === 'invoice'"> · {{ money(d.amount) }}</template></small>
          <small v-if="d.sent_at" class="doc-chip__sent" :title="'Отправлен клиенту ' + d.sent_at">✓ отпр.</small>
          <button class="doc-chip__send" title="Отправить клиенту (WhatsApp, e-mail, ссылка)" @click="openSend('doc', d)">📤</button>
          <button class="doc-chip__x" title="Удалить из реестра" @click="remove(d)">✕</button>
        </span>
      </div>
      <p v-else class="muted small">{{ order.items.length ? 'Пока не выдавались.' : 'Добавьте изделия, чтобы выдать договор или счёт.' }}</p>
      <div v-if="opts && order.items.length" class="doc-opts-box">
        <label>Шаблон договора<select v-model="f.template_id"><option v-for="t in templates" :key="t.id" :value="t.id">{{ t.name }}</option></select></label>
        <label>Счёт на<select v-model="f.mode">
          <option value="prepay">предоплату {{ prepayPct }}% — {{ money(order.total * prepayPct / 100) }}</option>
          <option value="rest" :disabled="order.debt <= 0">остаток — {{ money(Math.max(0, order.debt)) }}</option>
          <option value="full">всю сумму — {{ money(order.total) }}</option>
          <option value="custom">свою сумму</option>
        </select></label>
        <div v-if="f.mode === 'custom'" class="doc-line">
          <input type="number" step="any" min="0" v-model.number="f.amount" placeholder="Сумма, ₸">
          <input v-model.trim="f.purpose" placeholder="Назначение">
        </div>
        <div class="doc-opts muted small">
          <label>дата <input type="date" v-model="f.doc_date"></label>
          <label class="check check--sm"><input type="checkbox" v-model="f.set_status"> договор → статус «Договор»</label>
          <router-link to="/company?tab=templates">шаблоны</router-link>
        </div>
      </div>
      <div v-if="send" class="doc-send">
        <div class="doc-send__head"><b>Отправить: {{ send.label }}</b><button class="doc-chip__x" title="Закрыть" @click="send = null">✕</button></div>
        <p class="muted small">Клиент откроет по ссылке без входа — только просмотр и печать. {{ send.client?.phone || send.client?.email ? 'Контакты — из карточки клиента.' : 'У клиента нет телефона и e-mail — WhatsApp спросит, кому отправить.' }}</p>
        <textarea v-model="send.text" rows="3" class="doc-send__text"></textarea>
        <div class="btn-row btn-row--tight">
          <button class="btn btn--sm doc-send__wa" @click="sendVia('whatsapp')">WhatsApp{{ send.client?.phone ? ' · ' + send.client.phone : '' }}</button>
          <button class="btn btn--ghost btn--sm" @click="sendVia('email')">E-mail{{ send.client?.email ? ' · ' + send.client.email : '' }}</button>
          <button class="btn btn--ghost btn--sm" @click="copy">{{ copied ? '✓ скопировано' : 'Копировать ссылку' }}</button>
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
    const clientType = computed(() => props.order.client?.type || 'person');

    const pickTemplate = () => {
      const list = templates.value;
      const t = list.find((x) => x.client_type === clientType.value && +x.is_default) || list.find((x) => x.client_type === clientType.value)
        || list.find((x) => x.client_type === 'any') || list[0];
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
    watch(clientType, pickTemplate);

    async function create(type) {
      error.value = '';
      busy.value = true;
      try {
        const r = await api.createDocument(props.order.id, { type, ...f });
        await load();
        if (type === 'contract' && f.set_status) emit('changed');
        window.open(`/documents/${r.data.id}`, '_blank');
      } catch (e) {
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
      await api.deleteDocument(d.id);
      load();
    }
    onMounted(load);
    return { ICON, SHORT, send, copied, openSend, sendVia, copy, docs, templates, error, busy, f, prepayPct, opts, modeLabel, create, remove, money, date };
  },
};
