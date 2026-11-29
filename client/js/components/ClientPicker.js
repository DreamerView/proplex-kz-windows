import { ref, reactive, watch } from 'vue';
import { api } from '../api.js';

/** Выбор клиента: поиск по базе или быстрое создание нового. Эмитит 'pick' с объектом клиента. */
export default {
  name: 'ClientPicker',
  emits: ['pick', 'cancel'],
  template: `
    <div class="picker">
      <div class="seg">
        <button :class="{ 'is-active': mode === 'find' }" @click="mode = 'find'">Найти клиента</button>
        <button :class="{ 'is-active': mode === 'new' }" @click="mode = 'new'">Новый клиент</button>
      </div>
      <template v-if="mode === 'find'">
        <input v-model.trim="q" placeholder="Имя, телефон, БИН…" autofocus>
        <div class="list list--compact">
          <button v-for="c in found" :key="c.id" class="list__row" @click="$emit('pick', c)">
            <div><b>{{ c.name }}</b><br><small class="muted">{{ c.phone || c.email }}</small></div>
            <small class="muted">{{ c.orders_count }} зак.</small>
          </button>
          <p v-if="!found.length" class="muted small">Ничего не найдено — создайте нового клиента.</p>
        </div>
      </template>
      <form v-else class="form form--grid" @submit.prevent="create">
        <div class="seg seg--sm">
          <button type="button" :class="{ 'is-active': form.type === 'person' }" @click="form.type = 'person'">Физлицо</button>
          <button type="button" :class="{ 'is-active': form.type === 'company' }" @click="form.type = 'company'">Организация</button>
        </div>
        <label class="field"><span>{{ form.type === 'company' ? 'Название организации' : 'ФИО' }}</span>
          <input v-model.trim="form.name" :class="{ 'is-invalid': errors.name }"><small v-if="errors.name" class="error">{{ errors.name }}</small></label>
        <label class="field"><span>Телефон</span>
          <input v-model.trim="form.phone" type="tel" placeholder="+7 7__ ___ __ __" :class="{ 'is-invalid': errors.phone }"><small v-if="errors.phone" class="error">{{ errors.phone }}</small></label>
        <label class="field"><span>Адрес</span><input v-model.trim="form.address"></label>
        <div class="btn-row"><button class="btn" :disabled="busy">Создать и выбрать</button></div>
      </form>
      <div class="btn-row"><button class="btn btn--ghost btn--sm" @click="$emit('cancel')">Отмена</button></div>
    </div>
  `,
  setup(props, { emit }) {
    const mode = ref('find');
    const q = ref('');
    const found = ref([]);
    const form = reactive({ type: 'person', name: '', phone: '', address: '' });
    const errors = ref({});
    const busy = ref(false);

    let t = null;
    const search = async () => (found.value = (await api.clients({ q: q.value })).data.slice(0, 8));
    watch(q, () => { clearTimeout(t); t = setTimeout(search, 200); });
    search();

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
    return { mode, q, found, form, errors, busy, create };
  },
};
