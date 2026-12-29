import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { api } from '../api.js';

/**
 * Выбор контрагента одной строкой: печатаете имя, телефон или БИН — ниже совпадения и «+ Создать».
 * Enter — выбрать единственное совпадение или создать. «Подробнее» — организация, адрес. Эмитит 'pick' с клиентом.
 */
export default {
  name: 'ClientPicker',
  props: { calculation: Boolean, recentIds: Array },
  emits: ['pick', 'cancel'],
  template: `
    <div class="cpick">
      <template v-if="mode === 'find'">
        <input ref="inp" v-model.trim="q" class="cpick__input" aria-label="Поиск контрагента" :placeholder="calculation ? 'Имя, телефон или БИН' : 'Имя, телефон или БИН — найти или создать'"
               @keydown.enter.prevent="enter" @keydown.esc="$emit('cancel')">
        <div class="cpick__list">
          <p v-if="calculation && pending" role="status" class="muted small cpick__hint">Поиск…</p>
          <p v-else-if="calculation && !err && q && !found.length" role="status" class="muted small cpick__hint">Совпадений нет. Проверьте запрос или добавьте клиента.</p>
          <small class="cpick__hint" v-if="recentIds && !q && found.length">Последние клиенты</small>
        <button v-for="c in found" :key="c.id" type="button" class="cpick__row" @click="$emit('pick', c)">
            <i v-if="calculation" aria-hidden="true" class="contact-initial">{{ (c.name || '·').trim().slice(0,1).toUpperCase() }}</i>
            <span><b>{{ c.name }}</b><small>{{ [c.phone, calculation && c.bin_iin ? 'БИН ' + c.bin_iin : '', c.email].filter(Boolean).join(' · ') || (c.type === 'company' ? 'организация' : '') }}</small></span>
            <small class="muted">{{ c.orders_count != null ? c.orders_count + " зак." : "" }}</small>
          </button>
          <button v-if="q && (!calculation || (!pending && !err))" type="button" class="cpick__create" :disabled="busy" @click="calculation ? toForm() : quick()">
            + Создать «{{ quickName || quickPhone }}»<small v-if="quickName && quickPhone"> · {{ quickPhone }}</small>
          </button>
          <p v-if="!found.length && !q && !pending" class="muted small cpick__hint">Начните вводить — найдём в базе или создадим нового.</p>
          <p v-if="err" class="alert alert--error">{{ err }}</p>
        </div>
        <div class="cpick__foot">
          <button type="button" class="link-btn" @click="toForm">{{ calculation ? '+ Новый контрагент' : 'Подробнее: организация, адрес…' }}</button>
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
        <p v-if="otherErr" class="alert alert--error">{{ otherErr }}</p>
        <div class="cpick__foot">
          <button class="btn btn--sm" :disabled="busy">{{busy ? 'Сохранение…' : recentIds ? 'Сохранить' : 'Создать и выбрать'}}</button>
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
    const pending = ref(false);

    // Поиск: ответ на старую строку (пришёл позже нового) не показываем — сверяем номер запроса.
    // limit — сервер может отдать только нужные 7 (старый сервер его не знает — обрежем сами).
    let t = null;
    let seq = 0;
    let lastQ = null; // строка, по которой найдено то, что сейчас в списке (null — поиск не удался)
    let last = Promise.resolve(); // самый свежий запрос поиска
    async function run() {
      const my = ++seq;
      pending.value = true;
      const text = q.value;
      try {
        let list;
        if (!text && props.recentIds) {
          const rows=await Promise.all(props.recentIds.slice(0,5).map(async id=>{
            try {const r=await api.client(id);return r.data?.id==id ? r.data : null;}catch{return null;}
          }));
          list=rows.filter(Boolean);
          if(list.length<5){
            const fallback=(await api.clients({q:'',limit:7})).data||[];
            list.push(...fallback.filter(c=>!list.some(x=>x.id==c.id)));
          }
          list=list.slice(0,5);
        } else list=(await api.clients({ q: text, limit: 7 })).data || [];
        if (my !== seq) return;
        found.value = list.slice(0, 7);
        lastQ = text;
        err.value = '';
      } catch (e) {
        if (my === seq) { found.value = []; lastQ = null; err.value = e.message; }
      } finally { if (my === seq) pending.value = false; }
    }
    const search = () => (last = run());
    watch(q, () => { if (props.calculation) { seq++; pending.value = true; found.value = []; err.value = ''; } clearTimeout(t); t = setTimeout(search, 180); });
    onMounted(() => { search(); nextTick(() => inp.value?.focus()); });
    onUnmounted(() => { clearTimeout(t); seq++; });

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
        err.value = (e.errors && Object.values(e.errors).join('; ')) || e.message;
      } finally { busy.value = false; }
    }
    /** Enter: сначала свежий поиск по тому, что сейчас в строке, — иначе выбрали бы клиента по прошлой строке или создали дубль. */
    let entering = false;
    async function enter() {
      if (entering || busy.value) return;
      entering = true;
      try {
        await nextTick(); // наблюдатель строки успел поставить отложенный поиск — снимаем его, ищем сразу
        clearTimeout(t);
        let p = search();
        // пока ждали ответ, начался поиск новее (строку дописали) — ждём и его
        for (;;) { await p; if (p === last) break; p = last; }
        if (lastQ === null || lastQ !== q.value) return; // поиск не удался или строку успели поменять
        if (found.value.length === 1) emit('pick', found.value[0]);
        else if (q.value && !found.value.length && !props.calculation) await quick();
      } finally { entering = false; }
    }
    function toForm() {
      const bin = props.calculation && /^\d{12}$/.test(q.value);
      Object.assign(form, { name: bin ? '' : quickName.value, phone: bin ? '' : quickPhone.value });
      if (bin) form.type = 'company';
      mode.value = 'new';
    }
    async function create() {
      busy.value = true;
      errors.value = {};
      try {
        emit('pick', (await api.createClient(form)).data);
      } catch (e) {
        // Ошибки полей — у полей; остальное (нет прав, сервер недоступен…) — общей строкой
        errors.value = e.errors && Object.keys(e.errors).length ? e.errors : { _: e.message };
      } finally {
        busy.value = false;
      }
    }
    /** Ошибки не у полей формы (имя и телефон показаны у самих полей). */
    const otherErr = computed(() => Object.entries(errors.value || {}).filter(([k]) => k !== 'name' && k !== 'phone').map(([, v]) => v).join('; '));
    return { mode, q, pending, found, form, errors, otherErr, err, busy, inp, quickName, quickPhone, quick, enter, toForm, create };
  },
};
