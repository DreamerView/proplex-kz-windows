/**
 * Шкала этапов заказа: Продажа → Договор и оплата → Производство → Монтаж → Завершён.
 * mini — узкая полоска для списка; иначе — шаги с подписями (страница заказа), щелчок по шагу — его первый статус.
 * Отказ — шкала гаснет, подпись красным.
 */
const FLOW = ['sale', 'deal', 'work', 'install', 'done'];

export default {
  name: 'StageBar',
  props: {
    stages: { type: Array, default: () => [] },
    status: { type: String, default: '' },
    label: { type: String, default: '' },
    mini: { type: Boolean, default: false },
    editable: { type: Boolean, default: false },
  },
  emits: ['pick'],
  template: `
    <div class="stg" :class="{ 'stg--mini': mini, 'is-lost': lost }" :title="mini ? title : ''">
      <template v-if="mini">
        <span v-for="(s, i) in flow" :key="s.k" class="stg__seg" :class="{ 'is-done': i < cur, 'is-cur': i === cur }"></span>
      </template>
      <template v-else>
        <button v-for="(s, i) in flow" :key="s.k" type="button" class="stg__step" :class="{ 'is-done': i < cur, 'is-cur': i === cur }"
                :disabled="!editable" :title="editable ? 'Перейти: ' + s.t : s.t" @click="$emit('pick', s.statuses[0])">
          <i>{{ i < cur ? '✓' : i + 1 }}</i><span>{{ s.t }}<small v-if="i === cur && label">{{ label }}</small></span>
        </button>
        <span v-if="lost" class="stg__lost">Отказ</span>
      </template>
    </div>`,
  computed: {
    flow() { return FLOW.map((k) => this.stages.find((s) => s.k === k)).filter(Boolean); },
    lost() { return this.status === 'lost'; },
    cur() {
      if (this.lost) return -1;
      const i = this.flow.findIndex((s) => s.statuses.includes(this.status));
      return i;
    },
    title() { return this.lost ? 'Отказ' : (this.flow[this.cur]?.t || '') + (this.label ? ': ' + this.label : ''); },
  },
};
