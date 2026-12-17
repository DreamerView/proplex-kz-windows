// Общие детали вида планшета цеха: линейные иконки (свои, без внешних файлов), значок участка своим цветом,
// кольцо прогресса, всплывающее окно-«шторка» с плавным появлением, фото или инициалы сотрудника, короткая вибрация.
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { photoUrl } from './net.js';
import { initials } from './store.js';

// Иконки 24×24: контур толщиной --sw, .f — залитые детали
const I = {
  // действия
  play: '<path class="f" d="M7.5 5.3v13.4c0 .8.9 1.3 1.6.9l10.4-6.7a1 1 0 0 0 0-1.8L9.1 4.4c-.7-.4-1.6.1-1.6.9z"/>',
  pause: '<rect class="f" x="6" y="4.5" width="4.2" height="15" rx="1.4"/><rect class="f" x="13.8" y="4.5" width="4.2" height="15" rx="1.4"/>',
  stop: '<rect class="f" x="5.5" y="5.5" width="13" height="13" rx="2.6"/>',
  swap: '<path d="M16 3.5l4 4-4 4"/><path d="M20 7.5H8"/><path d="M8 20.5l-4-4 4-4"/><path d="M4 16.5h12"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
  checks: '<path d="M2.5 12.5l4.5 4.5L16 7.5"/><path d="M12.5 16l1 1 8-9.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  'chev-l': '<path d="M15 5l-7 7 7 7"/>',
  'chev-r': '<path d="M9 5l7 7-7 7"/>',
  'chev-d': '<path d="M6 9l6 6 6-6"/>',
  'arrow-l': '<path d="M19.5 12h-15"/><path d="M10.5 6l-6 6 6 6"/>',
  'arrow-r': '<path d="M4.5 12h15"/><path d="M13.5 6l6 6-6 6"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.4L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 13a8 8 0 0 0 14.6 4.4l1.4-1.9"/><path d="M20 20v-4.5h-4.5"/>',
  logout: '<path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14"/><path d="M9.5 8l-4 4 4 4"/><path d="M5.5 12H16"/>',
  login: '<path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10"/><path d="M14.5 8l4 4-4 4"/><path d="M18.5 12H8"/>',
  // связь
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.5 12.6a9.5 9.5 0 0 1 13 0"/><path d="M8.7 16.1a5 5 0 0 1 6.6 0"/><circle class="f" cx="12" cy="19.4" r="1.2"/>',
  'wifi-off': '<path d="M2.5 9a14 14 0 0 1 4.3-2.8M11 5.1a14 14 0 0 1 10.5 3.9"/><path d="M5.5 12.6a9.5 9.5 0 0 1 4-2.2M15.6 11a9.5 9.5 0 0 1 2.9 1.6"/><path d="M8.7 16.1a5 5 0 0 1 6.6 0"/><circle class="f" cx="12" cy="19.4" r="1.2"/><path d="M3.5 3.5l17 17"/>',
  upload: '<path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15v2.5A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V15"/>',
  // люди, время, деньги
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5"/><path d="M15.5 5.2a3.5 3.5 0 0 1 0 6.6"/><path d="M18 14.8c1.8.6 3 2.2 3.5 4.7"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  wallet: '<path d="M4 8V7.5A2.5 2.5 0 0 1 6.5 5H17v3"/><rect x="4" y="8" width="16.5" height="11.5" rx="2.5"/><circle class="f" cx="16.2" cy="13.8" r="1.2"/>',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
  layers: '<path d="M12 3.5l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle class="f" cx="4.8" cy="6.5" r="1.2"/><circle class="f" cx="4.8" cy="12" r="1.2"/><circle class="f" cx="4.8" cy="17.5" r="1.2"/>',
  // подсказки
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  idcard: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16.2c.6-1.5 1.8-2.2 3.2-2.2s2.6.7 3.2 2.2"/><path d="M15 10h3M15 13.5h3"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  note: '<path d="M6 3.5h8.5L19 8v11.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z"/><path d="M14 3.5V8h5"/><path d="M8.5 12.5h7M8.5 16h5"/>',
  alert: '<path d="M10.3 4.2L2.8 17.5a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5V14"/><circle class="f" cx="12" cy="17.2" r="1.1"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle class="f" cx="12" cy="7.9" r="1.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  backspace: '<path d="M8.5 5H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8.5L3 12z"/><path d="M11 9.5l5 5M16 9.5l-5 5"/>',
  tablet: '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  key: '<circle cx="8" cy="15.5" r="4"/><path d="M11 12.5l8.5-8.5M16 7l2.5 2.5M13.8 9.2l2 2"/>',
  window: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M12 3.5v17M3.5 12H12"/>',
  home: '<path d="M4 11l8-7 8 7v8.5a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  // причины паузы
  coffee: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5V6M11 3.5V6"/>',
  lunch: '<path d="M7 3v7.5a2 2 0 0 0 2 2V21"/><path d="M11 3v7.5a2 2 0 0 1-2 2"/><path d="M9 3v5.5"/><path d="M17 21V3c-2 1-3 3.5-3 7v3.5h3"/>',
  wrench: '<path d="M15 3.8a5 5 0 0 0-4.6 6.9L4.2 16.9a2 2 0 0 0 2.9 2.9l6.2-6.2A5 5 0 0 0 20.2 9l-2.9 2.9-2.8-.7-.7-2.8L16.7 5.5A5 5 0 0 0 15 3.8z"/>',
  truck: '<path d="M3 6.5h11v9.5H3z"/><path d="M14 9.5h3.8l3.2 3.4V16h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  // участки
  'st-profile': '<path d="M3 8.5h8.8l-4.4 7H3z"/><path d="M14.6 8.5H21v7h-10.8z"/>',
  'st-reinf': '<path d="M4 6v12h16V6"/><path d="M8.5 6v7.5h7V6"/>',
  'st-bead': '<path d="M3 9.5h18l-3.5 5h-11z"/><path d="M7.5 12h9"/>',
  'st-mill': '<rect x="3" y="10" width="18" height="6.5" rx="1.6"/><circle cx="8" cy="13.25" r="1.3"/><circle cx="16" cy="13.25" r="1.3"/><path d="M12 2.5V7M10 5.2l2 2 2-2"/>',
  'st-weld': '<path d="M13.2 2.5L5.5 13.5h5.7l-1.2 8 8.5-11.7h-5.8z"/>',
  'st-mullion': '<rect x="4" y="3.5" width="16" height="17" rx="1.6"/><path d="M12 3.5v17M4 12h8"/>',
  'st-seal': '<path d="M3 9c2-2.7 4-2.7 6 0s4 2.7 6 0 4-2.7 6 0"/><path d="M3 15c2-2.7 4-2.7 6 0s4 2.7 6 0 4-2.7 6 0"/>',
  'st-hardware': '<rect x="8.8" y="2.5" width="6.4" height="9.5" rx="2.2"/><circle class="f" cx="12" cy="7.2" r="1.1"/><path d="M12 12v8.5"/><path d="M10 20.5h4"/>',
  'st-glass': '<rect x="4" y="4" width="16" height="16" rx="1.6"/><path d="M8 13.5l5.5-5.5M10.5 17l6.5-6.5"/>',
  'st-glazing': '<rect x="3.5" y="3.5" width="17" height="17" rx="1.6"/><rect x="7" y="7" width="10" height="10" rx=".8"/><path d="M9.5 13.8l3.3-3.3"/>',
  'st-mosquito': '<rect x="4" y="4" width="16" height="16" rx="1.6"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
  'st-qc': '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  // Стеклопакеты: рамка из спейсера с уголками по углам
  'st-igu': '<rect x="4" y="4" width="16" height="16" rx="1.6"/><path d="M7.5 7.5h9v9h-9z"/><path d="M4 4l3.5 3.5M20 4l-3.5 3.5M4 20l3.5-3.5M20 20l-3.5-3.5"/>',
};

export const Icon = {
  name: 'SxIcon',
  props: { name: { type: String, required: true } },
  template: `<svg class="sx-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false" v-html="svg"></svg>`,
  setup(props) { return { svg: computed(() => I[props.name] || I.box) }; },
};

// Участок: свой оттенок и знак по виду работы (код и вид — из «Участки и расценки»)
const ST = {
  profile: 212, reinf: 228, bead: 96, mill: 266, weld: 24, mullion: 246, seal: 174, hardware: 38, glass: 192, glazing: 202, mosquito: 136, qc: 154, general: 210, igu: 182,
};
export const stationHue = (st) => ST[st?.view] ?? ST.general;

export const StationIcon = {
  name: 'StationIcon',
  components: { SxIcon: Icon },
  props: { st: { type: Object, default: null }, size: { type: String, default: '' } },
  template: `<span class="sx-sico" :class="size && 'sx-sico--' + size" :style="{ '--h': hue }"><sx-icon v-if="known" :name="'st-' + st.view"/><span v-else class="sx-sico__glyph">{{ st && st.icon ? st.icon : '•' }}</span></span>`,
  setup(props) {
    const known = computed(() => !!props.st && !!I['st-' + props.st.view]);
    const hue = computed(() => stationHue(props.st));
    return { known, hue };
  },
};

/** Кольцо прогресса (0–100), внутри — что угодно. */
export const Ring = {
  name: 'SxRing',
  props: { value: { type: Number, default: 0 }, size: { type: Number, default: 56 }, stroke: { type: Number, default: 6 } },
  template: `
    <span class="sx-ring" :class="{ 'is-full': value >= 100, 'is-zero': value <= 0 }":style="{ width: size + 'px', height: size + 'px' }">
      <svg :viewBox="'0 0 ' + size + ' ' + size" aria-hidden="true">
        <circle class="sx-ring__track" :cx="size / 2" :cy="size / 2" :r="r" :stroke-width="stroke"/>
        <circle class="sx-ring__bar" :cx="size / 2" :cy="size / 2" :r="r" :stroke-width="stroke" :stroke-dasharray="len" :stroke-dashoffset="off" :transform="'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'"/>
      </svg>
      <span class="sx-ring__in"><slot/></span>
    </span>`,
  setup(props) {
    const r = computed(() => (props.size - props.stroke) / 2);
    const len = computed(() => 2 * Math.PI * r.value);
    const off = computed(() => len.value * (1 - Math.max(0, Math.min(100, props.value)) / 100));
    return { r, len, off };
  },
};

/** Системная настройка «Убрать анимацию»: окна и праздничный экран закрываются сразу, а не держат невидимый фон поверх экрана. */
export const calm = ref(false);
try {
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  calm.value = mq.matches;
  mq.addEventListener?.('change', (e) => { calm.value = e.matches; });
} catch (e) { /* нет — значит, с анимацией */ }

/**
 * Окно поверх экрана: на планшете — по центру, на телефоне — снизу; закрывается фоном и Esc.
 * Рисуется в слое #sx-layer (последний в .sx, вне смены экранов): уходящий экран сдвигается при смене,
 * и окно внутри него прыгало бы вместе с ним. label — название окна для экранного диктора.
 */
export const Sheet = {
  name: 'SxSheet',
  props: { open: Boolean, size: { type: String, default: '' }, center: Boolean, locked: Boolean, kind: { type: String, default: '' }, label: { type: String, default: '' } },
  emits: ['close'],
  template: `
    <Teleport to="#sx-layer" defer>
      <transition name="sx-sheet" :duration="calm ? 0 : { enter: 420, leave: 240 }">
        <div v-if="open" class="sx-modal" :class="[{ 'sx-modal--center': center }, kind]" @click.self="!locked && $emit('close')">
          <div ref="box" class="sx-modal__box" :class="size && 'sx-modal__box--' + size" role="dialog" aria-modal="true" tabindex="-1" :aria-label="label || null"><slot/></div>
        </div>
      </transition>
    </Teleport>`,
  setup(props, { emit }) {
    const box = ref(null);
    const onKey = (e) => { if (props.open && !props.locked && e.key === 'Escape') emit('close'); };
    onMounted(() => window.addEventListener('keydown', onKey));
    onUnmounted(() => window.removeEventListener('keydown', onKey));
    // Фокус — в окно (диктор и клавиатура не остаются на кнопке за фоном); закрыли — вернуть туда, откуда открыли
    let prev = null;
    watch(() => props.open, (v) => {
      if (v) {
        prev = document.activeElement;
        nextTick(() => { if (props.open) box.value?.focus({ preventScroll: true }); });
        return;
      }
      const a = document.activeElement;
      // Только если фокус остался в окне или потерялся — сам ушедший куда-то фокус не трогаем
      if (prev && prev.isConnected && prev !== a && (!a || a === document.body || box.value?.contains(a))) prev.focus?.({ preventScroll: true });
      prev = null;
    }, { immediate: true });
    return { box, calm };
  },
};

/** Фото сотрудника (по ключу планшета) или инициалы на мягком цветном фоне. */
export const Avatar = {
  name: 'ShopAvatar',
  props: { id: Number, name: String, photo: Boolean, size: { type: String, default: '' } },
  template: `<span class="sx-ava" :class="size && 'sx-ava--' + size" :style="{ '--h': hue }"><transition name="sx-fade"><img v-if="url" :key="url" :src="url" alt=""></transition><span>{{ ini }}</span></span>`,
  setup(props) {
    const url = ref(null);
    const ini = computed(() => initials(props.name));
    const hue = computed(() => [...String(props.name || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7));
    const load = async () => { url.value = props.photo && props.id ? await photoUrl(props.id) : null; };
    onMounted(load);
    watch(() => [props.id, props.photo], load);
    return { url, ini, hue };
  },
};

/** Значок причины паузы. */
export const PAUSE_ICON = { break: 'coffee', lunch: 'lunch', material: 'truck', machine: 'wrench', other_job: 'swap', shift_end: 'home' };

/** Короткая вибрация (Android-планшеты); где не умеют — тихо ничего. */
export function buzz(p = 12) {
  try {
    // Вибрация разрешена браузером только после первого касания экрана — до него молчим, без ошибок в консоли
    if (!navigator.vibrate || navigator.userActivation?.hasBeenActive === false) return;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(p);
  } catch (e) { /* нет — и не надо */ }
}

/** Цвет строки браузера под тему (светлая / тёмная). */
export function themeColor() {
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--sx-bg').trim() || '#ecebe7');
}
