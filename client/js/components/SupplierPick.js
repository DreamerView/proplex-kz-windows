import { api } from '../api.js';
import { can } from '../auth.js';
import { lookups, loadLookups } from '../lookups.js';

const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
export const supplierList = () => [...lookups.suppliers].sort((a, b) => String(a.name).localeCompare(String(b.name), 'ru'));

/**
 * Окно «Новый поставщик»: открывается там, где он понадобился (прайс, снабжение, карточка товара).
 * open() возвращает созданного поставщика; при совпадении названия — уже существующего; при отмене — null.
 */
export const SupplierNew = {
  name: 'SupplierNew',
  data: () => ({ form: null, busy: false, failure: '', done: null }),
  methods: {
    open(name = '') {
      return new Promise((resolve) => {
        this.done = resolve;
        this.failure = '';
        this.form = { name, contact: '', phone: '', email: '', notes: '' };
        this.$nextTick(() => { this.$refs.dlg.showModal(); this.$refs.name?.focus(); });
      });
    },
    finish(result) {
      const done = this.done;
      this.done = null;
      if (this.$refs.dlg?.open) this.$refs.dlg.close();
      this.form = null;
      done?.(result);
    },
    async save() {
      const f = this.form;
      if (this.busy || !f) return;
      if (!f.name.trim()) { this.failure = 'Введите название поставщика'; return; }
      this.busy = true;
      this.failure = '';
      try {
        if (!lookups.suppliers.length) await loadLookups('suppliers');
        const twin = lookups.suppliers.find((s) => same(s.name, f.name));
        if (twin) { this.finish(twin); return; }
        const { data } = await api.adminCreate('suppliers', { name: f.name.trim(), contact: f.contact.trim(), phone: f.phone.trim(), email: f.email.trim(), notes: f.notes.trim(), active: 1 });
        lookups.suppliers = [...lookups.suppliers, data];
        this.finish(data);
      } catch (e) { this.failure = e.message; } finally { this.busy = false; }
    },
  },
  template: `
    <dialog ref="dlg" class="sup-new" @cancel.prevent="busy || finish(null)" @keydown.stop @click.stop @submit.stop>
      <div v-if="form" class="sup-new__f" @keydown.enter.prevent="save">
        <b>Новый поставщик</b>
        <label>Название<input ref="name" v-model="form.name" maxlength="150" placeholder="Например, ТОО «Профиль-Сервис»"></label>
        <label>Контактное лицо<input v-model="form.contact" maxlength="150"></label>
        <div class="sup-new__two">
          <label>Телефон<input v-model="form.phone" maxlength="50" inputmode="tel"></label>
          <label>E-mail<input v-model="form.email" maxlength="120" inputmode="email"></label>
        </div>
        <label>Что поставляет<input v-model="form.notes" maxlength="250" placeholder="Профиль, фурнитура, стекло…"></label>
        <strong v-if="failure" role="alert">{{ failure }}</strong>
        <div class="sup-new__b">
          <button type="button" class="btn btn--sm" :disabled="busy" @click="save">Создать</button>
          <button type="button" class="btn btn--ghost btn--sm" :disabled="busy" @click="finish(null)">Отмена</button>
        </div>
      </div>
    </dialog>`,
};

/** Выбор поставщика: список и «＋ Новый поставщик…» прямо в нём. v-model — id поставщика или null. */
export default {
  name: 'SupplierPick',
  components: { SupplierNew },
  props: { modelValue: { default: null }, empty: { type: String, default: '— не указан —' }, disabled: Boolean },
  emits: ['update:modelValue'],
  computed: {
    items() { return supplierList().filter((s) => +s.active !== 0 || s.id == this.modelValue); },
    canAdd: () => can('catalog', 'purchase'),
  },
  mounted() { if (!lookups.suppliers.length) loadLookups('suppliers').catch(() => {}); },
  methods: {
    async pick(e) {
      const v = e.target.value;
      if (v !== '+') { this.$emit('update:modelValue', v === '' ? null : +v); return; }
      e.target.value = this.modelValue ?? '';
      const created = await this.$refs.fresh.open();
      if (created) this.$emit('update:modelValue', +created.id);
    },
  },
  template: `
    <span class="sup-pick">
      <select :value="modelValue ?? ''" :disabled="disabled" aria-label="Поставщик" @change="pick">
        <option value="">{{ empty }}</option>
        <option v-for="s in items" :key="s.id" :value="s.id">{{ s.name }}</option>
        <option v-if="canAdd" value="+">＋ Новый поставщик…</option>
      </select>
      <supplier-new ref="fresh"/>
    </span>`,
};
