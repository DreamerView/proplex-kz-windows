import { computed } from 'vue';
import { vals, short, hint } from './cond.js';
import { paramIcon } from './icons.js';

/**
 * Выбор варианта картинками: плитка на каждое значение параметра (цапфы 11 / 8 / грибок, петли…).
 * auto — первая плитка «Авто» (значение ''); multi — можно выбрать несколько (для условий правил).
 */
export default {
  name: 'ParamTiles',
  props: {
    param: { type: Object, required: true },
    modelValue: { type: [String, Array], default: '' },
    auto: { type: Boolean, default: false }, autoText: { type: String, default: '' },
    multi: { type: Boolean, default: false }, compact: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false }, mark: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  template: `
    <div class="hwt" :class="{ 'hwt--compact': compact, 'hwt--ro': readonly }">
      <button v-if="auto" type="button" class="hwt__tile hwt__tile--auto" :class="{ 'is-on': modelValue === '', 'hwt__tile--2': !!autoText }" :title="autoText ? 'Авто — ' + autoText : 'Авто'" @click="set('')">
        <span class="hwt__auto">A</span><span class="hwt__l">Авто</span><small v-if="autoText" class="hwt__h">{{ autoText }}</small></button>
      <button v-for="[k, l] in list" :key="k" type="button" class="hwt__tile" :class="{ 'is-on': on(k) }" :title="l" @click="set(k)">
        <span class="hwt__ico" v-html="paramIcon(param.code, k, l)"></span>
        <span class="hwt__l">{{ short(l) }}</span>
        <small v-if="!compact && hint(l)" class="hwt__h">{{ hint(l) }}</small>
        <span v-if="mark === k" class="hwt__mark" title="По умолчанию">★</span>
      </button>
    </div>`,
  setup(props, { emit }) {
    const list = computed(() => vals(props.param.vals));
    const on = (k) => (props.multi ? (props.modelValue || []).includes(k) : props.modelValue === k);
    function set(k) {
      if (props.readonly) return;
      if (!props.multi) { emit('update:modelValue', k); return; }
      const cur = [...(props.modelValue || [])];
      const i = cur.indexOf(k);
      if (i >= 0) cur.splice(i, 1); else cur.push(k);
      emit('update:modelValue', list.value.map((x) => x[0]).filter((x) => cur.includes(x)));
    }
    return { list, on, set, short, hint, paramIcon };
  },
};
