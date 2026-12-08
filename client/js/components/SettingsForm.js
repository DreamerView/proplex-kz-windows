import { ref, watch } from 'vue';
import { api } from '../api.js';
import { lookups, loadLookups } from '../lookups.js';

/** Форма настроек одной группы (calc, defaults, company, kp). Каждое поле сохраняется при выходе из него. */
export default {
  name: 'SettingsForm',
  // skip — ключи, которые страница показывает своим переключателем (чтобы одна настройка не была на экране дважды)
  props: { grp: { type: String, required: true }, skip: { type: Array, default: () => [] } },
  template: `
    <div class="settings-form">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <label v-for="s in rows" :key="s.id" class="setting" :class="{ 'is-saved': savedId === s.id, 'setting--wide': s.type === 'textarea' }">
        <span class="setting__label">{{ s.label }}</span>
        <textarea v-if="s.type === 'textarea'" rows="3" :value="s.value" @change="save(s, $event.target.value)"></textarea>
        <select v-else-if="SELECTS[s.type]" :value="+s.value" @change="save(s, $event.target.value)">
          <option v-for="o in lookups[SELECTS[s.type]]" :key="o.id" :value="o.id">{{ o.name }}{{ o.formula ? ' — ' + o.formula : '' }}</option>
        </select>
        <input v-else :type="s.type === 'number' || s.type === 'number_opt' ? 'number' : 'text'" step="any" :value="s.value"
               :placeholder="s.type === 'number_opt' ? 'как общая' : null" @change="save(s, $event.target.value)">
      </label>
    </div>
  `,
  setup(props) {
    const rows = ref([]);
    const error = ref('');
    const savedId = ref(null);
    const SELECTS = { system: 'systems', glass: 'glass', hardware: 'hardware', color: 'colors' };

    watch(() => props.grp, async (grp) => {
      try {
        rows.value = (await api.adminList(`settings?grp=${grp}`)).data.filter((s) => !props.skip.includes(s.skey));
        if (grp === 'defaults') await loadLookups('systems', 'glass', 'hardware', 'colors');
      } catch (e) {
        error.value = e.message;
      }
    }, { immediate: true });

    async function save(s, value) {
      error.value = '';
      if (s.type === 'number' && value !== '' && isNaN(Number(value))) {
        error.value = `«${s.label}»: нужно число`;
        return;
      }
      try {
        Object.assign(s, (await api.adminUpdate('settings', s.id, { value })).data);
        savedId.value = s.id;
        setTimeout(() => (savedId.value = null), 800);
      } catch (e) {
        error.value = e.message;
      }
    }
    return { rows, error, savedId, save, lookups, SELECTS };
  },
};
