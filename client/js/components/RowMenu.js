/**
 * Меню строки списка — по правой кнопке мыши или кнопке «⋯»: поверх страницы, у курсора, целиком в окне.
 * at: { x, y, top?, end?, from? } — где открыть (null — закрыто). end — правым краем к x (кнопка «⋯»);
 *   top — куда поднять меню, если снизу не влезает (верх кнопки); from — куда вернуть фокус после закрытия.
 * items: [{ key, label, icon?, hint?, off?: 'почему нельзя', danger? } | { sep: true }].
 * Выбор — событие pick(item) прямо в обработчике щелчка (можно открыть вкладку без блокировки), затем close.
 * Закрывается по Esc, Tab, щелчку мимо, прокрутке и смене размера окна; ↑↓ Home End — по пунктам, Enter — выбрать.
 * Правая кнопка мимо меню — меню переезжает к той строке, по которой щёлкнули.
 */
import { reactive, ref, watch, nextTick, onUnmounted } from 'vue';
import Ico from './Ico.js';

export default {
  name: 'RowMenu',
  components: { Ico },
  props: {
    at: { type: Object, default: null },
    items: { type: Array, default: () => [] },
    label: { type: String, default: 'Действия' },
  },
  emits: ['pick', 'close'],
  template: `
    <teleport to="body">
      <div v-if="at" class="ctx-back row-menu-back" @click.self="close()" @contextmenu.prevent="moveTo"></div>
      <div v-if="at" ref="box" class="ov-menu row-menu" role="menu" :aria-label="label" :style="{ left: pos.left + 'px', top: pos.top + 'px' }" @keydown="onKey">
        <template v-for="(it, i) in items" :key="it.key || 'sep' + i">
          <hr v-if="it.sep">
          <button v-else type="button" role="menuitem" :class="{ 'is-danger': it.danger, 'is-off': it.off }" :aria-disabled="it.off ? 'true' : null"
                  :title="it.off || it.title || null" @pointerenter="hover" @click="pick(it)">
            <ico v-if="it.icon" :n="it.icon"/>{{ it.label }}<small v-if="it.off || it.hint">{{ it.off || it.hint }}</small></button>
        </template>
      </div>
    </teleport>
  `,
  setup(props, { emit }) {
    const box = ref(null);
    const pos = reactive({ left: 0, top: 0 });
    let back = null;

    const buttons = () => [...(box.value?.querySelectorAll('button') || [])];
    // По реальному размеру меню: целиком в окне; снизу не влезает — над точкой (над кнопкой)
    const fit = () => {
      const el = box.value, a = props.at;
      if (!el || !a) return;
      const w = el.offsetWidth, h = el.offsetHeight;
      const vw = window.innerWidth, vh = window.innerHeight;
      pos.left = Math.max(8, Math.min(a.end ? a.x - w : a.x, vw - w - 8));
      let y = a.y;
      if (y + h > vh - 8) { const up = (a.top ?? a.y) - h; y = up >= 8 ? up : vh - h - 8; }
      pos.top = Math.max(8, y);
    };

    function close(refocus = true) {
      if (!props.at) return;
      const el = back;
      back = null;
      emit('close');
      if (refocus && el?.isConnected) el.focus?.({ preventScroll: true });
    }
    function pick(it) {
      if (it.off) return;
      emit('pick', it);
      close();
    }
    // Мышь ведёт фокус за собой — стрелки продолжают с того пункта, что под курсором
    const hover = (e) => { if (e.pointerType === 'mouse') e.currentTarget.focus({ preventScroll: true }); };
    function onKey(e) {
      const list = buttons();
      if (!list.length) return;
      const i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        list[i < 0 ? (d > 0 ? 0 : list.length - 1) : (i + d + list.length) % list.length].focus();
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        list[e.key === 'Home' ? 0 : list.length - 1].focus();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        close();
      }
    }
    /** Правая кнопка мимо меню: закрыть и открыть меню той строки, что под курсором (если у неё есть меню). */
    function moveTo(e) {
      const x = e.clientX, y = e.clientY;
      close(false);
      nextTick(() => document.elementFromPoint(x, y)?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 })));
    }

    const onDocKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    // Прокрутка самого меню (длинное на телефоне) — не закрывает
    const onScroll = (e) => { if (!box.value?.contains(e.target)) close(false); };
    const onResize = () => close(false);
    const listen = (on) => {
      const f = on ? 'addEventListener' : 'removeEventListener';
      document[f]('keydown', onDocKey);
      window[f]('scroll', onScroll, true);
      window[f]('resize', onResize);
    };

    watch(() => props.at, async (a) => {
      listen(false);
      if (!a) return;
      back = a.from || (document.activeElement !== document.body ? document.activeElement : null);
      pos.left = a.x;
      pos.top = a.y;
      listen(true);
      await nextTick();
      fit();
      requestAnimationFrame(fit);
      buttons()[0]?.focus({ preventScroll: true });
    }, { immediate: true });
    onUnmounted(() => listen(false));

    return { box, pos, close, pick, hover, onKey, moveTo };
  },
};
