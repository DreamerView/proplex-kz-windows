import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { num, date } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import { DESC } from './OrderView.js';
import { DRILL_DOC, drillDocPage } from '../drillDoc.js';

const TABS = {
  board: 'Доска выполнения',
  summary: 'Наряд',
  cutting: 'Раскрой',
  weld: 'Сварка и сборка',
  hardware: 'Фурнитура',
  glazing: 'Остекление',
  mosquito: 'Москитные сетки',
  kit: 'Комплектация',
  labels: 'Этикетки',
};
const JOB_TONE = { new: 'blue', in_work: 'orange', done: 'green' };
const TAB_ICONS = { board: '▦', summary: '📋', cutting: '✂', weld: '🔥', hardware: '🔩', glazing: '▭', mosquito: '🕸', kit: '📦', labels: '🏷' };
const PALETTE = ['#cfe0f7', '#d9f0d3', '#fde2c4', '#e6dcf7', '#fbd5d8', '#d3eef0', '#f3ecc2', '#e1e6ec'];

export default {
  name: 'JobView',
  components: { WindowDrawing },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <div v-if="!job" class="muted">Загрузка…</div>
    <template v-else>
      <div class="page-head no-print">
        <div>
          <router-link to="/jobs" class="back">← Задания в цех</router-link>
          <h2 class="page-head__title">Задание {{ job.number }} <small class="muted">{{ job.title }}</small></h2>
          <p class="muted small">Создано {{ date(job.created_at) }} · изделий {{ job.units.length }} ·
            <router-link v-for="o in job.orders" :key="o.id" :to="'/orders/' + o.id" class="order-chip">№ {{ o.number }}<template v-if="o.client_name"> {{ o.client_name }}</template></router-link></p>
        </div>
        <div class="btn-row">
          <label class="due">Срок <input type="date" :value="job.due_date" @change="patch({ due_date: $event.target.value })"></label>
          <span class="pill" :class="'pill--' + jobTone[job.status]">{{ statuses[job.status] }}</span>
          <span v-if="job.issued_at" class="pill pill--green" :title="'Материалы списаны со склада ' + job.issued_at">✓ списано {{ date(job.issued_at) }}</span>
          <button v-else-if="canIssue" class="btn btn--ghost btn--sm" :disabled="issuing" @click="issue(false)"
                  title="Списать со склада профиль (хлыстами по раскрою), армирование, фурнитуру, уплотнители и расходники этого задания">Списать материалы</button>
          <button class="btn" @click="print">Печать: {{ TABS[tab] }}</button>
          <button class="icon-btn icon-btn--danger" title="Удалить задание" @click="remove">🗑</button>
        </div>
      </div>

      <div class="kpis no-print">
        <div class="kpi"><span>Готовность</span><b>{{ totalPct }}%</b><div class="progress"><i :style="{ width: totalPct + '%' }"></i></div></div>
        <div class="kpi"><span>Изделий готово</span><b>{{ readyUnits }} из {{ job.units.length }}</b><small>все этапы пройдены</small></div>
        <div class="kpi" v-for="s in job.stages.slice(0, 2)" :key="s.code"><span>{{ s.name }}</span><b>{{ stageDone(s.code) }} / {{ job.units.length }}</b></div>
      </div>
      <div v-if="totalPct === 100 && job.orders.some((o) => o.status === 'production')" class="ready-banner no-print">
        Все изделия прошли все этапы.
        <button class="btn btn--sm" @click="ordersReady">Перевести заказы в «Готов к монтажу»</button>
      </div>

      <div class="tabs tabs--big no-print">
        <button v-for="(t, key) in TABS" :key="key" :class="{ 'is-active': tab === key }" @click="openTab(key)"><i class="tab-ico">{{ TAB_ICONS[key] }}</i>{{ t }}</button>
      </div>

      <!-- Доска выполнения -->
      <section v-if="tab === 'board'" class="card">
        <p class="muted small no-print">Отметьте этап у изделия щелчком. Заголовок этапа — отметить для всех изделий, кнопка ✓ в строке — все этапы изделия.</p>
        <div class="table-wrap">
          <table class="table board">
            <thead><tr>
              <th>Изделие</th>
              <th v-for="s in job.stages" :key="s.code" class="board__stage" :title="s.hint + ' — щёлкните, чтобы отметить у всех'" @click="toggleStage(s.code)">
                {{ s.name }}<br><small>{{ stageDone(s.code) }}/{{ job.units.length }}</small></th>
              <th class="r">Готово</th><th></th>
            </tr></thead>
            <tbody>
              <tr v-for="u in job.units" :key="u.mark" :class="{ 'is-ready': unitPct(u) === 100 }">
                <td><span class="mark" :style="{ background: color(u.base) }">{{ u.mark }}</span> <b>{{ u.name }}</b><br>
                  <small class="muted">{{ u.size }}<template v-if="u.client"> · {{ u.client }}</template></small></td>
                <td v-for="s in job.stages" :key="s.code" class="board__cell" @click="toggle(u.mark, s.code)" :title="doneAt(u.mark, s.code) ? 'Выполнено ' + doneAt(u.mark, s.code) : 'Не выполнено'">
                  <span class="tick" :class="{ 'is-on': !!doneAt(u.mark, s.code) }">✓</span>
                </td>
                <td class="r"><b>{{ unitPct(u) }}%</b></td>
                <td><button class="icon-btn" title="Все этапы" @click="toggleAll(u)">✓✓</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <template v-else>
        <p v-if="!sheets" class="muted">Формируем документы…</p>
        <article v-else class="sheet">
          <header class="sheet__head">
            <div><b>{{ sheets.company.company_name }}</b><br><small>{{ sheets.company.company_phone }}</small></div>
            <div class="sheet__title">{{ TABS[tab] }}<br><small>Задание {{ job.number }} · {{ date(sheets.date) }}<template v-if="job.due_date"> · срок {{ date(job.due_date) }}</template></small></div>
            <div class="r small">Заказы: {{ job.orders.map((o) => o.number).join(', ') }}</div>
          </header>
          <ul v-if="sheets.errors.length" class="warnings"><li v-for="e in sheets.errors" :key="e">⚠ {{ e }}</li></ul>

          <!-- Наряд: все изделия с эскизами -->
          <template v-if="tab === 'summary'">
            <div v-for="p in sheets.products" :key="p.mark" class="sheet-item">
              <div class="sheet-item__drawing"><window-drawing :geometry="p.geometry"/></div>
              <div>
                <h3><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }} <small class="muted">× {{ p.qty }} шт</small></h3>
                <dl class="specs"><template v-for="(label, k) in DESC" :key="k"><template v-if="p.description[k]"><dt>{{ label }}</dt><dd>{{ p.description[k] }}</dd></template></template></dl>
                <p class="small muted" v-if="p.client">Клиент: {{ p.client }} · заказ {{ p.order_number }}</p>
                <ul v-if="p.warnings.length" class="warnings"><li v-for="w in p.warnings" :key="w">⚠ {{ w }}</li></ul>
              </div>
            </div>
          </template>

          <!-- Раскрой: групповой по всему заданию -->
          <template v-if="tab === 'cutting'">
            <p class="small">Хлыстов: <b>{{ sheets.cutting.summary.bars }}</b> · использование {{ num(sheets.cutting.summary.use_pct, 1) }}% · деловые остатки {{ num(sheets.cutting.summary.remnant_m, 1) }} м · пропил {{ sheets.cutting.options.kerf }} мм.
              <router-link class="no-print" :to="'/cutting?orders=' + job.orders.map((o) => o.id).join(',')">Открыть с настройками →</router-link></p>
            <div v-for="a in sheets.cutting.articles" :key="a.sku" class="sheet-block">
              <h4>{{ a.sku }} · {{ a.name }} <small class="muted">— {{ a.bars.length }} × {{ a.whip }} мм, {{ a.pieces }} отр.</small></h4>
              <table class="table table--dense sheet-table">
                <thead><tr><th>Хлыст</th><th>Отрезки: длина (угол) — изделие, элемент</th><th class="r">Остаток</th></tr></thead>
                <tbody><tr v-for="b in a.bars" :key="b.n">
                  <td><b>{{ b.n }}</b></td>
                  <td><span v-for="(pc, j) in b.pieces" :key="j" class="cut-chip" :style="{ background: color(pc.mark.split('#')[0]) }">{{ pc.len }}<small>{{ pc.angle === 45 ? '' : ' (' + (pc.angle === 'V' ? 'V' : pc.angle + '°') + ')' }}</small> — {{ pc.mark }} {{ pc.label }}</span></td>
                  <td class="r">{{ b.free }}<b v-if="b.remnant"> ДО</b></td>
                </tr></tbody>
              </table>
            </div>
          </template>

          <!-- Сварка и сборка: брусья по каждому изделию -->
          <template v-if="tab === 'weld'">
            <div v-for="p in sheets.products" :key="p.mark" class="sheet-item sheet-item--weld">
              <div class="sheet-item__drawing"><window-drawing :geometry="p.geometry"/></div>
              <div>
                <h3><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }} · {{ p.geometry.width }}×{{ p.geometry.height }} <small class="muted">× {{ p.qty }} шт</small></h3>
                <p class="small">Стыки: <template v-for="j in p.joints.filter((x) => !x.code.startsWith('bar_'))" :key="j.code">{{ j.name }} ({{ j.method }}) ×{{ j.count }}; </template></p>
                <template v-if="p.geometry.shape && p.geometry.shape.frame_sides">
                  <p class="small"><b>Фигурная рама ({{ shapeName(p.geometry.shape.type) }})</b> — стороны по наружному контуру, от левого нижнего угла по часовой. Угол реза на каждом торце — половина угла в вершине.</p>
                  <table class="table table--dense sheet-table shape-sides">
                    <thead><tr><th>Сторона</th><th class="r">Длина (наруж.)</th><th class="r">Угол в начале</th><th class="r">Рез в начале</th><th class="r">Угол в конце</th><th class="r">Рез в конце</th></tr></thead>
                    <tbody><tr v-for="s in p.geometry.shape.frame_sides" :key="s.n">
                      <td><b>{{ s.n }}</b>{{ s.arc ? ' · дуга R ' + s.r : '' }}</td><td class="r"><b>{{ s.len }}</b></td>
                      <td class="r">{{ s.corner1 }}°</td><td class="r"><b>{{ s.cut1 }}°</b></td><td class="r">{{ s.corner2 }}°</td><td class="r"><b>{{ s.cut2 }}°</b></td>
                    </tr></tbody>
                  </table>
                </template>
                <table class="table table--dense sheet-table">
                  <thead><tr><th>Профиль</th><th>Элемент</th><th class="r">Длина</th><th>Угол</th><th class="r">На 1 изд.</th><th class="r">Всего</th></tr></thead>
                  <tbody><tr v-for="(b, i) in groupBars(p.bars)" :key="i">
                    <td class="small">{{ b.sku }}</td><td>{{ b.label }}</td><td class="r"><b>{{ b.len }}</b></td><td>{{ b.angle === 'V' ? 'V' : b.angle + '°' }}</td>
                    <td class="r">{{ b.n }}</td><td class="r"><b>{{ b.n * p.qty }}</b></td>
                  </tr></tbody>
                </table>
                <!-- Задание: отверстия (водоотвод, термокомпенсация, давление) и подкладки под стеклопакет — по каталогу системы -->
                <template v-if="(p.geometry.drill || []).length">
                  <h4 class="drill-title">Отверстия и подкладки
                    <a class="drill-doc no-print" :href="DRILL_DOC" target="_blank" rel="noopener" title="Выписка из каталога PROPLEX 2024: схемы отверстий и подкладок">📄 каталог</a>
                    <small class="muted">— на эскизе: ▭ №1 в фальце, ▬ наружу, ▮ в наплаве / через импост, ○ Ø6; пунктир — с другой стороны; число — мм от угла; подкладки ■ несущие, ▨ дистанционные</small></h4>
                  <table class="table table--dense sheet-table drill-table">
                    <thead><tr><th>Элемент</th><th>Где</th><th>Отверстие</th><th class="r">Шт</th><th>Сторона</th><th>От угла</th><th>На профиле (от края)</th><th class="no-print">Стр.</th></tr></thead>
                    <tbody><tr v-for="(d, i) in p.geometry.drill" :key="i" :class="{ 'drill-row--pk': d.page === 54 }">
                      <td><b>{{ d.el }}</b></td><td>{{ d.where }}</td>
                      <template v-if="d.hole">
                        <td>{{ d.hole }}</td><td class="r"><b>{{ d.n }}</b></td><td class="small">{{ d.side }}</td><td class="small">{{ d.corner }}</td><td class="small">{{ d.edge }}</td>
                        <td class="no-print"><a :href="drillDocPage(d.page)" target="_blank" rel="noopener" :title="'Каталог, стр. ' + d.page">{{ d.page }}</a><template v-if="d.page2"> · <a :href="drillDocPage(d.page2)" target="_blank" rel="noopener" :title="'Каталог, стр. ' + d.page2">{{ d.page2 }}</a></template></td>
                      </template>
                      <td v-else colspan="6" class="small">{{ d.what }}</td>
                    </tr></tbody>
                  </table>
                </template>
              </div>
            </div>
          </template>

          <!-- Фурнитура: по створкам -->
          <template v-if="tab === 'hardware'">
            <table class="table table--dense sheet-table">
              <thead><tr><th>Изделие</th><th>Створка</th><th>Тип</th><th class="r">Ш × В</th><th>Петли</th><th>Ручка</th><th class="r">Высота ручки</th><th>Фурнитура</th><th class="r">Шт</th></tr></thead>
              <tbody>
                <template v-for="p in sheets.products" :key="p.mark">
                  <tr v-for="s in p.sashes" :key="p.mark + s.n">
                    <td><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }}</td>
                    <td><b>{{ s.door ? 'Д' : 'С' }}{{ s.n }}</b></td><td>{{ s.label }}</td>
                    <td class="r"><b>{{ s.w }} × {{ s.h }}</b></td><td>{{ s.hinge }}<template v-if="s.hinges"> · {{ s.hinges }} шт</template></td>
                    <td>{{ s.handle }}</td><td class="r">{{ s.handle_h ? s.handle_h + ' мм от низа' : '—' }}</td>
                    <td class="small">{{ s.hardware }}</td><td class="r">{{ p.qty }}</td>
                  </tr>
                  <tr v-for="s in p.sashes.filter((x) => (x.parts_sash || []).length || (x.parts_frame || []).length)" :key="p.mark + s.n + 'parts'" class="hw-parts-row">
                    <td colspan="9">
                      <div class="hw-parts">
                        <div><b class="kit-mount--sash hw-parts__tag">на створку {{ s.door ? 'Д' : 'С' }}{{ s.n }}</b>
                          <span v-for="(it, i) in s.parts_sash" :key="i" class="hw-part">{{ it.sku }}<small v-if="+it.qty !== 1"> ×{{ +it.qty }}</small></span></div>
                        <div v-if="s.parts_frame.length"><b class="kit-mount--frame hw-parts__tag">на раму</b>
                          <span v-for="(it, i) in s.parts_frame" :key="i" class="hw-part">{{ it.sku }}<small v-if="+it.qty !== 1"> ×{{ +it.qty }}</small></span></div>
                      </div>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
            <p class="small muted">Высота ручки: окно — середина створки, дверь — ≈1000 мм от низа створки. Доп. прижимы и комплектация — во вкладке «Комплектация».</p>
          </template>

          <!-- Остекление: стеклопакеты и панели по размерам + по изделиям -->
          <template v-if="tab === 'glazing'">
            <h4>Сводный список заполнений <router-link class="no-print small" :to="'/cutting/glass?orders=' + job.orders.map((o) => o.id).join(',')">✂ Раскрой стекла по листам →</router-link></h4>
            <table class="table table--dense sheet-table">
              <thead><tr><th>№</th><th>Формула</th><th class="r">Ширина</th><th class="r">Высота</th><th class="r">Кол-во</th><th>Изделие / ячейка</th></tr></thead>
              <tbody><tr v-for="(g, i) in sheets.glass" :key="i">
                <td>{{ i + 1 }}</td><td><b>{{ g.kind === 'panel' ? g.name : g.formula }}</b><div v-if="g.shape_note" class="small shape-note">▱ фигурный, по габариту: {{ g.shape_note }}</div></td><td class="r"><b>{{ g.w }}</b></td><td class="r"><b>{{ g.h }}</b></td>
                <td class="r">{{ g.qty }}</td><td class="small">{{ g.marks.join('; ') }}</td>
              </tr></tbody>
            </table>
            <h4>Штапик по изделиям</h4>
            <table class="table table--dense sheet-table">
              <thead><tr><th>Изделие</th><th>Штапик: длины, мм</th><th class="r">Шт</th></tr></thead>
              <tbody><tr v-for="p in sheets.products" :key="p.mark">
                <td><span class="mark" :style="{ background: color(p.mark) }">{{ p.mark }}</span> {{ p.name }}</td>
                <td class="small">{{ p.bars.filter((b) => b.label.startsWith('Штапик')).map((b) => b.len).join(', ') }}</td>
                <td class="r">{{ p.qty }}</td>
              </tr></tbody>
            </table>
          </template>

          <!-- Москитные сетки: рамки по размерам, нарезка профиля, крепления, полотно -->
          <template v-if="tab === 'mosquito'">
            <p v-if="!(sheets.meshes || []).length" class="muted">В задании нет москитных сеток.</p>
            <template v-else>
              <div class="mesh-sum">
                <span class="mesh-sum__chip">Всего: <b>{{ meshTotal }}</b> шт</span>
                <span class="mesh-sum__chip mesh-sum__chip--out">наружных: <b>{{ meshCount('out') }}</b></span>
                <span class="mesh-sum__chip mesh-sum__chip--in">внутренних: <b>{{ meshCount('in') }}</b></span>
              </div>
              <table class="table table--dense sheet-table">
                <thead><tr><th>Изделие</th><th>Ств.</th><th>Где</th><th class="r">Рамка, мм</th><th>Нарезка профиля (45°)</th><th>Система</th><th>Полотно</th><th>Цвет</th><th class="r">Шт</th><th class="no-print">Готово</th></tr></thead>
                <tbody><tr v-for="(m, i) in sheets.meshes" :key="i">
                  <td><span class="mark" :style="{ background: color(m.mark) }">{{ m.mark }}</span> <span class="small">{{ m.product }}</span></td>
                  <td>С{{ m.n }}</td>
                  <td><span class="mesh-place" :class="'mesh-place--' + m.place">{{ m.place === 'in' ? 'внутри' : 'снаружи' }}</span></td>
                  <td class="r"><b>{{ m.w }} × {{ m.h }}</b></td>
                  <td class="small">2 × {{ m.w }} · 2 × {{ m.h }} <span class="muted">(профиль {{ m.frame_w }} мм)</span></td>
                  <td class="small">{{ m.system }}</td><td class="small">{{ m.mesh || '—' }}</td><td class="small">{{ m.color || '—' }}</td>
                  <td class="r"><b>{{ m.qty }}</b></td>
                  <td class="no-print"><input type="checkbox"></td>
                </tr></tbody>
              </table>
              <h4>Комплектующие сеток</h4>
              <table class="table table--dense sheet-table">
                <thead><tr><th>Артикул</th><th>Наименование</th><th class="r">Кол-во</th><th>Ед.</th></tr></thead>
                <tbody><tr v-for="(k, i) in sheets.kit.filter((x) => x.group === 'Москитные сетки')" :key="i">
                  <td>{{ k.sku }}</td><td>{{ k.name }}</td><td class="r"><b>{{ num(k.qty, k.unit === 'шт' || k.unit === 'компл' ? 0 : 2) }}</b></td><td>{{ k.unit }}</td>
                </tr></tbody>
              </table>
            </template>
          </template>

          <!-- Комплектация: крепёж, фурнитура, расходники на всё задание -->
          <template v-if="tab === 'kit'">
            <table class="table table--dense sheet-table">
              <thead><tr><th>Группа</th><th>Артикул</th><th>Наименование</th><th class="r">Кол-во</th><th>Ед.</th><th class="no-print">Выдано</th></tr></thead>
              <tbody><tr v-for="(k, i) in sheets.kit" :key="i">
                <td class="small muted">{{ k.group }}</td><td>{{ k.sku }}</td><td>{{ k.name }}</td><td class="r"><b>{{ num(k.qty, k.unit === 'шт' || k.unit === 'компл' ? 0 : 2) }}</b></td><td>{{ k.unit }}</td>
                <td class="no-print"><input type="checkbox"></td>
              </tr></tbody>
            </table>
          </template>

          <!-- Этикетки на изделия -->
          <template v-if="tab === 'labels'">
            <div class="labels">
              <template v-for="p in sheets.products" :key="p.mark">
                <div v-for="m in p.instances" :key="m" class="label-card">
                  <div class="label-card__mark">{{ m }}</div>
                  <div class="label-card__name">{{ p.name }}</div>
                  <div><b>{{ p.geometry.width }} × {{ p.geometry.height }} мм</b></div>
                  <div class="small">{{ p.description.system }}</div>
                  <div class="small">{{ p.description.glass }}</div>
                  <div class="small">{{ p.description.color }} · {{ p.description.opening }}</div>
                  <div class="label-card__foot">{{ p.client || '' }} · заказ {{ p.order_number }} · {{ sheets.company.company_name }}</div>
                </div>
              </template>
            </div>
          </template>
        </article>
      </template>
    </template>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const job = ref(null);
    const statuses = ref({});
    const sheets = ref(null);
    const error = ref('');
    const tab = ref(route.query.tab && TABS[route.query.tab] ? route.query.tab : 'board');
    const id = route.params.id;

    const doneAt = (mark, stage) => job.value.progress?.[mark]?.[stage] || null;
    const stageDone = (code) => job.value.units.filter((u) => doneAt(u.mark, code)).length;
    const unitPct = (u) => Math.round((job.value.stages.filter((s) => doneAt(u.mark, s.code)).length / Math.max(1, job.value.stages.length)) * 100);
    const totalPct = computed(() => {
      const total = job.value.units.length * job.value.stages.length;
      const done = job.value.units.reduce((a, u) => a + job.value.stages.filter((s) => doneAt(u.mark, s.code)).length, 0);
      return total ? Math.round((done / total) * 100) : 0;
    });
    const readyUnits = computed(() => job.value.units.filter((u) => unitPct(u) === 100).length);
    const bases = computed(() => [...new Set(job.value.units.map((u) => u.base))]);
    const color = (base) => PALETTE[Math.max(0, bases.value.indexOf(String(base).split('#')[0])) % PALETTE.length];

    /** Брусья изделия без штапика: одинаковые (профиль, элемент без стороны, длина, угол) — одной строкой с количеством. */
    function groupBars(bars) {
      const out = new Map();
      for (const b of bars) {
        if (b.label.startsWith('Штапик')) continue;
        const label = b.label.replace(/ (верх|низ|лево|право)$/, '').replace(/^(Рама|Створка \d+)$/, (m) => m) ;
        const key = [b.sku, label, b.len, b.angle].join('|');
        const row = out.get(key) || { ...b, label, n: 0, sides: [] };
        row.n++;
        const side = (b.label.match(/ (верх|низ|лево|право)$/) || [])[1];
        if (side) row.sides.push(side);
        out.set(key, row);
      }
      return [...out.values()].map((r) => ({ ...r, label: r.sides.length ? `${r.label} (${r.sides.join(', ')})` : r.label }));
    }

    const apply = (r) => { job.value = r.data; statuses.value = r.statuses; };
    async function load() {
      try { apply(await api.job(id)); } catch (e) { error.value = e.message; }
    }
    async function setProgress(marks, stage, done) {
      try { apply(await api.jobProgress(id, { marks, stage, done })); } catch (e) { error.value = e.message; }
    }
    const toggle = (mark, stage) => setProgress([mark], stage, !doneAt(mark, stage));
    const toggleStage = (code) => setProgress(job.value.units.map((u) => u.mark), code, stageDone(code) < job.value.units.length);
    const toggleAll = (u) => setProgress([u.mark], '*', unitPct(u) < 100);
    const patch = async (data) => apply(await api.updateJob(id, data));

    async function openTab(key) {
      tab.value = key;
      router.replace({ query: key === 'board' ? {} : { tab: key } });
      if (key !== 'board' && !sheets.value) {
        try { sheets.value = (await api.jobSheets(id)).data; } catch (e) { error.value = e.message; }
      }
    }
    async function ordersReady() {
      for (const o of job.value.orders.filter((x) => x.status === 'production')) await api.updateOrder(o.id, { status: 'ready' });
      load();
    }
    // Списание материалов задания со склада (один раз; повторно — только с подтверждением)
    const canIssue = computed(() => can('jobs') || can('purchase'));
    const issuing = ref(false);
    async function issue(again) {
      if (!again && !confirm('Списать со склада материалы задания ' + job.value.number + '? Профиль — целыми хлыстами по раскрою, остальное — по расчёту. Чего нет на складе — уйдёт в минус.')) return;
      issuing.value = true; error.value = '';
      try {
        const r = await api.issueJob(id, again);
        job.value = { ...job.value, issued_at: r.issued_at };
        alert('Списано позиций: ' + r.issued + '. Остатки — в разделе «Склад».');
      } catch (e) {
        if (e.status === 409 && confirm(e.message + '. Списать ещё раз?')) { issuing.value = false; return issue(true); }
        if (e.status !== 409) error.value = e.message;
      } finally { issuing.value = false; }
    }
    async function remove() {
      if (!confirm(`Удалить задание ${job.value.number}? Заказы и изделия останутся.`)) return;
      await api.deleteJob(id);
      router.push('/jobs');
    }

    onMounted(async () => { await load(); if (tab.value !== 'board') openTab(tab.value); });
    const meshTotal = computed(() => (sheets.value?.meshes || []).reduce((n, m) => n + (+m.qty || 1), 0));
    const meshCount = (p) => (sheets.value?.meshes || []).filter((m) => m.place === p).reduce((n, m) => n + (+m.qty || 1), 0);
    const shapeName = (t) => ({ trapezoid: 'трапеция', triangle: 'треугольник', arch: 'арка' }[t] || t);
    return { DRILL_DOC, drillDocPage, canIssue, issuing, issue, shapeName, TAB_ICONS, meshTotal, meshCount, TABS, job, statuses, sheets, error, tab, doneAt, stageDone, unitPct, totalPct, readyUnits, color,
      toggle, toggleStage, toggleAll, patch, groupBars, openTab, ordersReady, remove, num, date, DESC, jobTone: JOB_TONE, print: () => window.print() };
  },
};
