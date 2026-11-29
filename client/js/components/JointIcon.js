/** Пиктограммы стыковок профилей: как соединяются брусья (сварка 45°, Т-стык, крест, порог). */
const ICONS = {
  // Угол на ус 45°: два бруса, линия сварки по диагонали
  corner_frame: '<path d="M6 6h28v8H14v20H6z" class="j-prof"/><path d="M6 6l8 8" class="j-weld"/>',
  corner_sash: '<path d="M6 6h28v8H14v20H6z" class="j-prof j-prof--sash"/><path d="M6 6l8 8" class="j-weld"/>',
  // Т-стык: импост упирается в раму, соединитель — точка
  t_mech: '<rect x="4" y="6" width="32" height="8" class="j-prof"/><rect x="16" y="14" width="8" height="20" class="j-prof j-prof--mull"/><rect x="17" y="14" width="6" height="4" class="j-conn"/>',
  t_weld: '<rect x="4" y="6" width="32" height="8" class="j-prof"/><path d="M16 14h8v20h-8z" class="j-prof j-prof--mull"/><path d="M16 14l4 4 4-4" class="j-weld"/>',
  cross: '<rect x="4" y="16" width="32" height="8" class="j-prof j-prof--mull"/><rect x="16" y="4" width="8" height="32" class="j-prof j-prof--mull"/><rect x="17" y="17" width="6" height="6" class="j-conn"/>',
  threshold: '<rect x="6" y="4" width="8" height="28" class="j-prof"/><rect x="14" y="28" width="22" height="6" class="j-thr"/><rect x="11" y="27" width="6" height="5" class="j-conn"/>',
  sash_mullion: '<rect x="4" y="4" width="32" height="32" rx="1" class="j-prof j-prof--sash" fill="none"/><rect x="8" y="18" width="24" height="5" class="j-prof j-prof--mull"/><rect x="8" y="18" width="3" height="5" class="j-conn"/><rect x="29" y="18" width="3" height="5" class="j-conn"/>',
};

export default {
  name: 'JointIcon',
  props: { code: { type: String, required: true } },
  template: `<svg class="joint-icon" viewBox="0 0 40 40" v-html="svg"></svg>`,
  computed: {
    svg() {
      return ICONS[this.code] || '<circle cx="20" cy="20" r="6" class="j-conn"/>';
    },
  },
};
