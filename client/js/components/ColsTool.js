/**
 * Колонки списка: кнопка рядом с фильтром (порядок колонок) и ручка на границе колонки в шапке (ширина).
 * Состояние — useCols() из tableCols.js; настройка запоминается у пользователя.
 */
export const ColGrip = {
  name: 'ColGrip',
  props: { cols: { type: Object, required: true }, k: { type: String, required: true } },
  template: `<i v-if="cols.on" class="col-grip" :class="{ 'is-set': cols.width(k) }" role="separator" aria-orientation="vertical"
      title="Потяните, чтобы изменить ширину колонки. Двойной щелчок — обычная ширина"
      @pointerdown="cols.grab(k, $event)" @click.stop.prevent @dblclick.stop.prevent="cols.unsize(k)"></i>`,
};

export default {
  name: 'ColsTool',
  props: { cols: { type: Object, required: true }, label: { type: String, default: 'Колонки' } },
  data: () => ({ drag: null, over: null }),
  methods: {
    drop(k) { if (this.drag && this.drag !== k) this.cols.place(this.drag, k); this.drag = this.over = null; },
  },
  template: `
  <button v-if="cols.on" type="button" class="desk-filter cols-tool" :class="{ 'is-on': cols.custom }" title="Колонки: порядок и ширина" aria-label="Колонки: порядок и ширина" aria-haspopup="dialog" @click="$refs.dlg.showModal()">
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M7.5 3.5v13M12.5 3.5v13"/></svg>
  </button>
  <teleport to="body">
    <dialog ref="dlg" class="desk-modal cols-modal" :aria-label="label" @click.self="$refs.dlg.close()">
      <div>
        <header><b>{{ label }}</b><button type="button" aria-label="Закрыть" @click="$refs.dlg.close()">×</button></header>
        <p class="cols-hint">Порядок — стрелками или перетащите строку. Ширина — потяните границу колонки в шапке списка; двойной щелчок по границе вернёт обычную ширину.</p>
        <ol class="cols-list">
          <li v-for="(c, i) in cols.movable" :key="c.k" draggable="true" :class="{ 'is-drag': drag === c.k, 'is-over': over === c.k && drag !== c.k }"
              @dragstart="drag = c.k; $event.dataTransfer.effectAllowed = 'move'" @dragend="drag = over = null"
              @dragover.prevent="over = c.k" @drop.prevent="drop(c.k)">
            <i class="cols-list__n">{{ i + 1 }}</i>
            <span class="cols-list__t">{{ c.t }}</span>
            <small v-if="cols.width(c.k)" class="cols-list__w" title="Своя ширина колонки">{{ cols.width(c.k) }} px
              <button type="button" title="Вернуть обычную ширину" aria-label="Вернуть обычную ширину" @click="cols.unsize(c.k)">×</button></small><i v-else></i>
            <button type="button" class="cols-list__b" :disabled="i === 0" :title="'«' + c.t + '» — левее'" :aria-label="'«' + c.t + '» — левее'" @click="cols.move(c.k, -1)">↑</button>
            <button type="button" class="cols-list__b" :disabled="i === cols.movable.length - 1" :title="'«' + c.t + '» — правее'" :aria-label="'«' + c.t + '» — правее'" @click="cols.move(c.k, 1)">↓</button>
          </li>
        </ol>
        <footer><button type="button" class="btn btn--ghost" :disabled="!cols.custom" title="Вернуть обычный порядок и ширину" @click="cols.reset()">Как было</button>
          <button type="button" class="btn" @click="$refs.dlg.close()">Готово</button></footer>
      </div>
    </dialog>
  </teleport>`,
};
