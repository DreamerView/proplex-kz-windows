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
          <button class="icon-btn icon-btn--xs" :class="{ 'is-active': opts }" title="Шаблон, вид счёта, дата" @click="opts = !opts">⚙</button>
        </div>
      </div>
      <div v-if="docs.length" class="doc-chips">
        <span v-for="d in docs" :key="d.id" class="doc-chip" :title="d.title + ' · ' + money(d.amount)">
          <router-link :to="'/documents/' + d.id" target="_blank">{{ d.type === 'contract' ? '📄 Договор' : '🧾 Счёт' }} № {{ d.number }}</router-link>
          <small class="muted">{{ date(d.doc_date) }}<template v-if="d.type !== 'contract'"> · {{ money(d.amount) }}</template></small>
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
    async function remove(d) {
      if (!confirm(`Удалить ${d.type === 'contract' ? 'договор' : 'счёт'} № ${d.number} из реестра? Номер освободится.`)) return;
      await api.deleteDocument(d.id);
      load();
    }
    onMounted(load);
    return { docs, templates, error, busy, f, prepayPct, opts, modeLabel, create, remove, money, date };
  },
};
