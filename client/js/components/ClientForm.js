import { reactive, ref, computed } from 'vue';
import { api } from '../api.js';

const EMPTY = { type: 'person', name: '', contact_person: '', phone: '', phone2: '', email: '', address: '', bin_iin: '', source: '', notes: '' };
export const SOURCES = ['Рекомендация', 'Instagram', '2ГИС', 'Сайт', 'OLX / Krisha', 'Повторный клиент', 'Застройщик', 'Другое'];

/** Форма клиента (создание и редактирование). */
export default {
  name: 'ClientForm',
  props: { client: { type: Object, default: null } },
  emits: ['saved', 'cancel'],
  template: `
    <form class="form form--grid" @submit.prevent="submit">
      <div class="seg">
        <button type="button" :class="{ 'is-active': f.type === 'person' }" @click="f.type = 'person'">Физическое лицо</button>
        <button type="button" :class="{ 'is-active': f.type === 'company' }" @click="f.type = 'company'">Организация</button>
      </div>
      <div class="form__row">
        <label class="field"><span>{{ f.type === 'company' ? 'Название организации' : 'ФИО' }} *</span>
          <input v-model.trim="f.name" :class="{ 'is-invalid': e.name }"><small v-if="e.name" class="error">{{ e.name }}</small></label>
        <label class="field" v-if="f.type === 'company'"><span>Контактное лицо</span><input v-model.trim="f.contact_person"></label>
        <label class="field"><span>{{ f.type === 'company' ? 'БИН' : 'ИИН' }}</span>
          <input v-model.trim="f.bin_iin" inputmode="numeric" maxlength="12" :class="{ 'is-invalid': e.bin_iin }"><small v-if="e.bin_iin" class="error">{{ e.bin_iin }}</small></label>
      </div>
      <div class="form__row">
        <label class="field"><span>Телефон *</span><input v-model.trim="f.phone" type="tel" placeholder="+7 7__ ___ __ __" :class="{ 'is-invalid': e.phone }"><small v-if="e.phone" class="error">{{ e.phone }}</small></label>
        <label class="field"><span>Доп. телефон</span><input v-model.trim="f.phone2" type="tel"></label>
        <label class="field"><span>E-mail</span><input v-model.trim="f.email" type="email" :class="{ 'is-invalid': e.email }"><small v-if="e.email" class="error">{{ e.email }}</small></label>
      </div>
      <div class="form__row">
        <label class="field field--wide"><span>Адрес</span><input v-model.trim="f.address"></label>
        <label class="field"><span>Откуда узнал</span>
          <input v-model.trim="f.source" list="client-sources"><datalist id="client-sources"><option v-for="s in SOURCES" :key="s" :value="s"/></datalist></label>
      </div>
      <label class="field"><span>Заметки</span><textarea v-model="f.notes" rows="2"></textarea></label>
      <p v-if="otherErr" class="alert alert--error">{{ otherErr }}</p>
      <div class="btn-row">
        <button class="btn" :disabled="busy">{{ client ? 'Сохранить' : 'Создать клиента' }}</button>
        <button type="button" class="btn btn--ghost" @click="$emit('cancel')">Отмена</button>
        <span v-if="ok" class="text-ok">Сохранено</span>
      </div>
    </form>
  `,
  setup(props, { emit }) {
    const f = reactive({ ...EMPTY, ...Object.fromEntries(Object.entries(props.client || {}).filter(([k]) => k in EMPTY).map(([k, v]) => [k, v ?? ''])) });
    const e = ref({});
    const busy = ref(false);
    const ok = ref(false);
    async function submit() {
      busy.value = true;
      e.value = {};
      ok.value = false;
      try {
        const { data } = props.client ? await api.updateClient(props.client.id, f) : await api.createClient(f);
        ok.value = true;
        emit('saved', data);
      } catch (err) {
        // Ошибки полей — у полей; остальное (нет прав, не найден, сервер недоступен…) — общей строкой
        e.value = err.errors && Object.keys(err.errors).length ? err.errors : { _: err.message };
      } finally {
        busy.value = false;
      }
    }
    /** Ошибки, которые не показаны у полей формы. */
    const SHOWN = ['name', 'bin_iin', 'phone', 'email'];
    const otherErr = computed(() => Object.entries(e.value || {}).filter(([k]) => !SHOWN.includes(k)).map(([, v]) => v).join('; '));
    return { f, e, otherErr, busy, ok, submit, SOURCES };
  },
};
