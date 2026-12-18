import { ref, onMounted } from 'vue';
import { api } from '../api.js';
import { date } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import { SASH_TYPES } from '../construction.js';

/**
 * Чертёж изделия на печать (/calc/drawing) — отдельно от КП, без цен: вид изнутри и снаружи с размерами,
 * основная надпись (система, размер, цвет, заполнение, фурнитура), таблица створок и заполнений, место для согласования.
 * Данные кладёт быстрый расчёт в память браузера (drawing.draft): изделия с геометрией и описанием из расчёта.
 */
export default {
  name: 'DrawingView',
  components: { WindowDrawing },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <template v-else-if="d">
      <div class="kp-toolbar no-print">
        <router-link to="/calc" class="btn btn--ghost">← К расчёту</router-link>
        <label class="check"><input type="checkbox" v-model="both"> Вид снаружи</label>
        <label class="check"><input type="checkbox" v-model="table"> Таблица створок и заполнений</label>
        <button class="btn" @click="print">Печать / сохранить в PDF</button>
      </div>
      <article v-for="(it, i) in d.items" :key="i" class="dwg">
        <header class="dwg__head">
          <div><b>{{ company || 'Чертёж изделия' }}</b><span v-if="company"> · чертёж изделия</span></div>
          <div>{{ date(d.ts) }}<span v-if="d.items.length > 1"> · лист {{ i + 1 }} из {{ d.items.length }}</span></div>
        </header>
        <div class="dwg__views" :class="{ 'dwg__views--one': !both }">
          <figure><window-drawing :geometry="it.geometry" view="in" :show-locks="false" clean/><figcaption>Вид изнутри</figcaption></figure>
          <figure v-if="both"><window-drawing :geometry="it.geometry" view="out" :show-locks="false" clean/><figcaption>Вид снаружи</figcaption></figure>
        </div>
        <table class="dwg__stamp">
          <tr><th>Изделие</th><td><b>{{ it.name }}</b></td><th>Количество</th><td>{{ it.quantity }} шт</td></tr>
          <tr><th>Система</th><td>{{ it.description.system }}</td><th>Размер</th><td><b>{{ it.description.size }}</b></td></tr>
          <tr><th>Цвет</th><td>{{ it.description.color }}</td><th>Заполнение</th><td>{{ it.description.glass }}</td></tr>
          <tr><th>Открывание</th><td>{{ it.description.opening }}</td><th>Дополнительно</th><td>{{ it.description.extras || '—' }}</td></tr>
          <tr v-if="it.hardware.length"><th>Фурнитура</th><td colspan="3">{{ it.hardware.join('; ') }}</td></tr>
        </table>
        <table v-if="table && rows(it).length" class="dwg__cells">
          <thead><tr><th>№</th><th>Часть</th><th>Проём, мм</th><th>Створка, мм</th><th>Заполнение</th><th>Размер заполнения, мм</th></tr></thead>
          <tbody><tr v-for="r in rows(it)" :key="r.n"><td>{{ r.n }}</td><td>{{ r.type }}</td><td>{{ r.cell }}</td><td>{{ r.sash }}</td><td>{{ r.glass }}</td><td>{{ r.gsize }}</td></tr></tbody>
        </table>
        <footer class="dwg__sign">
          <div>Заказчик: <span>{{ d.client || '' }}</span></div>
          <div>Объект: <span>{{ d.address || '' }}</span></div>
          <div>Размеры и открывание согласованы: <span></span> подпись <span class="dwg__date"></span> дата</div>
          <div v-if="d.manager">Менеджер: {{ d.manager }}</div>
        </footer>
        <p class="dwg__note">Размеры в мм. Вид изнутри помещения, если не указано иное. Чертёж без цен — стоимость в коммерческом предложении.</p>
      </article>
    </template>
    <div v-else class="muted">Загрузка…</div>
  `,
  setup() {
    const d = ref(null), error = ref(''), company = ref(''), both = ref(true), table = ref(true);
    const r0 = (v) => Math.round(v);
    function rows(it) {
      return (it.geometry.cells || []).filter((c) => c.type !== 'void').map((c, i) => {
        const parts = (c.parts || []).map((p) => p.glass).filter(Boolean);
        const gl = parts.length ? parts : c.glass ? [c.glass] : [];
        return { n: i + 1, type: SASH_TYPES[c.type] || (c.type === 'fixed' ? 'Глухая часть' : c.type), cell: r0(c.w) + ' × ' + r0(c.h),
          sash: c.sash ? r0(c.sash.w) + ' × ' + r0(c.sash.h) : '—',
          glass: [...new Set(gl.map((g) => g.formula || g.name))].join(', ') || '—', gsize: gl.map((g) => g.w + ' × ' + g.h).join(', ') || '—' };
      });
    }
    onMounted(async () => {
      try { d.value = JSON.parse(localStorage.getItem('drawing.draft')); } catch { /* приватный режим */ }
      if (!d.value?.items?.length) { d.value = null; error.value = 'Нет изделия для чертежа — откройте чертёж из быстрого расчёта'; return; }
      document.title = 'Чертёж — ' + d.value.items[0].name;
      try { company.value = (await api.kpDraft(false)).data?.company?.company_name || ''; } catch { /* шапка без названия фирмы */ }
    });
    return { d, error, company, both, table, rows, date, print: () => window.print() };
  },
};
