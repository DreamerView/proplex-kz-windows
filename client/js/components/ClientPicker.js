import { ref, reactive, computed, watch, onMounted, nextTick } from 'vue';
import { api } from '../api.js';

/**
 * Выбор контрагента одной строкой: печатаете имя, телефон или БИН — ниже совпадения и «+ Создать».
 * Enter — выбрать единственное совпадение или создать. «Подробнее» — организация, адрес. Эмитит 'pick' с клиентом.
 */
export default {
  name: 'ClientPicker',
  emits: ['pick', 'cancel'],
  template: `
    <div class="cpick">
      <template v-if="mode === 'find'">
        <input ref="inp" v-model.trim="q" class="cpick__input" placeholder="Имя, телефон или БИН — найти или создать"
               @keydown.enter.prevent="enter" @keydown.esc="$emit('cancel')">
        <div class="cpick__list">
          <button v-for="c in found" :key="c.id" type="button" class="cpick__row" @click="$emit('pick', c)">
            <span><b>{{ c.name }}</b><small>{{ [c.phone, c.email].filter(Boolean).join(' · ') || (c.type === 'company' ? 'организация' : '') }}</small></span>
            <small class="muted">{{ c.orders_count }} зак.</small>
          </button>
          <button v-if="q" type="button" class="cpick__create" :disabled="busy" @click="quick">
            + Создать «{{ quickName || quickPhone }}»<small v-if="quickName && quickPhone"> · {{ quickPhone }}</small>
          </button>
          <p v-if="!found.length && !q" class="muted small cpick__hint">Начните вводить — найдём в базе или создадим нового.</p>
          <p v-if="err" class="alert alert--error">{{ err }}</p>
        </div>
        <div class="cpick__foot">
          <button type="button" class="link-btn" @click="toForm">Подробнее: организация, адрес…</button>
          <button type="button" class="link-btn link-btn--muted" @click="$emit('cancel')">Отмена</button>
        </div>
      </template>
      <form v-else class="cpick__form" @submit.prevent="create">
        <div class="seg seg--sm">
          <button type="button" :class="{ 'is-active': form.type === 'person' }" @click="form.type = 'person'">Физлицо</button>
          <button type="button" :class="{ 'is-active': form.type === 'company' }" @click="form.type = 'company'">Организация</button>
        </div>
        <input v-model.trim="form.name" :placeholder="form.type === 'company' ? 'Название организации' : 'ФИО'" :class="{ 'is-invalid': errors.name }">
        <small v-if="errors.name" class="error">{{ errors.name }}</small>
        <input v-model.trim="form.phone" type="tel" placeholder="Телефон +7 7__ ___ __ __" :class="{ 'is-invalid': errors.phone }">
        <small v-if="errors.phone" class="error">{{ errors.phone }}</small>
        <input v-model.trim="form.address" placeholder="Адрес объекта (необязательно)">
        <div class="cpick__foot">
          <button class="btn btn--sm" :disabled="busy">Создать и выбрать</button>
          <button type="button" class="link-btn link-btn--muted" @click="mode = 'find'">← к поиску</button>
        </div>
      </form>
    </div>
  `,
  setup(props, { emit }) {
    const mode = ref('find');
    const q = ref('');
    const found = ref([]);
    const form = reactive({ type: 'person', name: '', phone: '', address: '' });
    const errors = ref({});
    const err = ref('');
    const busy = ref(false);
    const inp = ref(null);

    let t = null;
    const search = async () => (found.value = (await api.clients({ q: q.value })).data.slice(0, 7));
    watch(q, () => { clearTimeout(t); t = setTimeout(search, 180); });
    onMounted(() => { search(); nextTick(() => inp.value?.focus()); });

    // Из строки поиска: телефон — цифры (от 10), остальное — имя
    const quickPhone = computed(() => {
      const m = q.value.match(/\+?[\d\s()-]{10,}/);
      return m ? m[0].trim() : '';
    });
    const quickName = computed(() => q.value.replace(quickPhone.value, '').replace(/\s{2,}/g, ' ').trim());

    async function quick() {
      busy.value = true;
      err.value = '';
      try {
        const name = quickName.value || ('Клиент ' + quickPhone.value);
        emit('pick', (await api.createClient({ type: 'person', name, phone: quickPhone.value, address: '' })).data);
      } catch (e) {
        err.value = e.errors ? Object.values(e.errors).join('; ') : e.message;
      } finally { busy.value = false; }
    }
    function enter() {
      if (found.value.length === 1) emit('pick', found.value[0]);
      else if (q.value && !found.value.length) quick();
    }
    function toForm() {
      Object.assign(form, { name: quickName.value, phone: quickPhone.value });
      mode.value = 'new';
    }
    async function create() {
      busy.value = true;
      errors.value = {};
      try {
        emit('pick', (await api.createClient(form)).data);
      } catch (e) {
        errors.value = e.errors || { name: e.message };
      } finally {
        busy.value = false;
      }
    }
    return { mode, q, found, form, errors, err, busy, inp, quickName, quickPhone, quick, enter, toForm, create };
  },
};
