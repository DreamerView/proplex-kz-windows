import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, num, date, STATUS_TONE } from '../format.js';

export default {
  name: 'PurchaseView',
  template: `
    <!-- Какие заказы: одна компактная строка -->
    <section class="card card--tight pu-orders no-print">
      <div class="pu-orders__head">
        <b>Заказы для закупки</b>
        <span class="muted small">отмечено {{ picked.length }}</span>
        <span class="pu-orders__tools">
          <button class="btn btn--ghost btn--xs" @click="pickStatus(['contract', 'prepaid', 'production'])" title="Отметить заказы в статусах «Договор», «Предоплата», «В производстве»">договор → производство</button>
          <button class="btn btn--ghost btn--xs" @click="picked = []">снять</button>
          <button class="btn btn--sm" :disabled="!picked.length || loading" @click="build">Сформировать</button>
        </span>
      </div>
      <div class="pu-picks">
        <label v-for="o in candidates" :key="o.id" class="pu-pick" :class="{ 'is-on': picked.includes(o.id) }" :title="statuses[o.status]">
          <input type="checkbox" :value="o.id" v-model="picked">
          <i class="pu-dot" :class="'pill--' + tone[o.status]"></i>
          <b>{{ o.number }}</b><span>{{ o.client_name || 'без клиента' }}</span><small>{{ o.items_qty }} изд.</small>
        </label>
        <p v-if="!candidates.length" class="muted small">Заказов пока нет.</p>
      </div>
    </section>

    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <p v-if="loading" class="muted">Считаем потребность…</p>

    <template v-if="d">
      <!-- Заявка поставщику: печать / PDF (только при печати) -->
      <div class="po-print">
        <div v-for="s in printSuppliers" :key="'po' + (s.id ?? 0)" class="po-page">
          <div class="po-head">
            <div class="po-from">
              <b>{{ d.company?.company_name || 'Наша компания' }}</b>
              <span v-if="d.company?.company_phone">тел. {{ d.company.company_phone }}</span>
              <span v-if="d.company?.company_email">{{ d.company.company_email }}</span>
              <span v-if="d.company?.company_address">{{ d.company.company_address }}</span>
            </div>
            <div class="po-doc"><div class="po-doc__t">ЗАЯВКА</div><div>№ {{ poNumber }} от {{ date(d.date) }}</div></div>
          </div>
          <div class="po-to"><span>Поставщику:</span> <b>{{ s.name }}</b>
            <span v-if="s.contact || s.phone || s.email" class="po-to__c">{{ [s.contact, s.phone, s.email].filter(Boolean).join(' · ') }}</span></div>
          <p v-if="s.categories.length" class="po-intro">Просим поставить следующие материалы:</p>
          <table v-if="s.categories.length" class="po-table">
            <thead><tr><th class="po-n">№</th><th>Артикул</th><th>Наименование</th><th class="r">Кол-во</th><th>Ед.</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead>
            <tbody>
              <tr v-for="(l, i) in poLines(s)" :key="l.key"><td class="po-n">{{ i + 1 }}</td><td><b>{{ l.sku }}</b></td><td>{{ l.name }}</td>
                <td class="r"><b>{{ num(l.to_order, dec(l)) }}</b></td><td>{{ l.unit }}</td><td class="r">{{ money(l.price) }}</td><td class="r">{{ money(l.sum) }}</td></tr>
            </tbody>
            <tfoot><tr><td colspan="6" class="r">Итого:</td><td class="r"><b>{{ money(s.sum) }}</b></td></tr></tfoot>
          </table>
          <template v-if="s.glass.length">
            <p class="po-intro">Стеклопакеты (ширина × высота — габарит, мм; состав — снаружи внутрь):</p>
            <table class="po-table">
              <thead><tr><th class="po-n">№</th><th>Формула / состав</th><th class="r">Ширина</th><th class="r">Высота</th><th class="r">Кол-во</th><th class="r">м²</th><th>Маркировка</th></tr></thead>
              <tbody><tr v-for="(g, i) in s.glass" :key="'g' + i"><td class="po-n">{{ i + 1 }}</td><td><b>{{ g.formula }}</b><span v-if="g.opts?.length"> · {{ g.opts.join(', ') }}</span></td>
                <td class="r"><b>{{ g.w }}</b></td><td class="r"><b>{{ g.h }}</b></td><td class="r">{{ g.qty }}</td><td class="r">{{ num(g.area_m2, 2) }}</td><td class="po-mk">{{ g.marks.join('; ') }}</td></tr></tbody>
            </table>
          </template>
          <div class="po-sign"><span>Заявку составил: ____________________</span><span>Дата поставки: ____________________</span></div>
        </div>
      </div>

      <!-- Итог одной строкой -->
      <div class="pu-sum">
        <div class="pu-sum__title">
          <b>Закупка по заказам {{ d.orders.join(', ') }}</b>
          <span class="muted small">{{ d.items }} поз. · {{ date(d.date) }}</span>
        </div>
        <div class="pu-sum__kpi"><span>Материалы</span><b>{{ money(d.total) }}</b></div>
        <div class="pu-sum__kpi"><span>Стеклопакеты</span><b>{{ d.glass_total.qty }} шт</b><small>{{ num(d.glass_total.area_m2, 1) }} м²</small></div>
        <div v-if="d.lamination?.rows.length" class="pu-sum__kpi"><span>Ламинация</span><b>{{ d.lamination.whips }} хл.</b><small>{{ money(d.lamination.sum) }}</small></div>
        <div class="pu-sum__btns no-print">
          <a class="btn btn--sm" :href="xlsxUrl()" title="Один файл: лист материалов по поставщикам, лист стеклопакетов, лист ламинации">⬇ Excel всё</a>
          <details class="pu-more">
            <summary class="btn btn--ghost btn--sm">CSV ▾</summary>
            <div class="pu-more__menu">
              <a :href="csvUrl('materials')">CSV: материалы</a>
              <a :href="csvUrl('glass')">CSV: стеклопакеты</a>
            </div>
          </details>
          <button class="btn btn--ghost btn--sm" @click="printPo(null)" title="Заявки всем поставщикам — каждая с новой страницы">🖨 Все заявки / PDF</button>
        </div>
      </div>
      <ul v-if="d.errors.length" class="warnings"><li v-for="e in d.errors" :key="e">⚠ {{ e }}</li></ul>

      <div class="pu-layout">
        <!-- Поставщики: куда что идёт -->
        <aside class="pu-side no-print">
          <button type="button" class="pu-side__row" :class="{ 'is-on': only === null }" @click="only = null">
            <span>Все поставщики</span><b>{{ money(d.total) }}</b></button>
          <button v-for="(s, i) in d.suppliers" :key="s.id ?? 0" type="button" class="pu-side__row" :class="{ 'is-on': only === (s.id ?? 0) }" :style="{ '--acc': accent(s) }" @click="only = s.id ?? 0">
            <i class="pu-ava">{{ initials(s.name) }}</i><span>{{ s.name }}<small>{{ supplierInfo(s) }}</small></span><b>{{ s.sum ? money(s.sum) : '' }}</b></button>
          <button v-if="d.lamination?.rows.length" type="button" class="pu-side__row" :class="{ 'is-on': only === 'lam' }" @click="only = 'lam'">
            <span>Ламинация<small>{{ d.lamination.supplier }} · {{ d.lamination.whips }} хл.</small></span><b>{{ money(d.lamination.sum) }}</b></button>
        </aside>

        <div class="pu-main">
          <section v-for="s in shown" :key="s.id ?? 0" class="card card--tight pu-card" :style="{ '--acc': accent(s) }">
            <div class="pu-card__head">
              <i class="pu-ava pu-ava--big">{{ initials(s.name) }}</i>
              <div class="pu-card__name"><b>{{ s.name }}</b>
                <span class="muted small" :class="{ 'text-warn': !(s.contact || s.phone || s.email) }">{{ [s.contact, s.phone, s.email].filter(Boolean).join(' · ') || 'контакты не указаны' }}</span></div>
              <b class="pu-card__sum">{{ s.sum ? money(s.sum) : '' }}</b>
              <div class="btn-row btn-row--tight no-print">
                <button class="btn btn--xs" @click="printPo(s.id ?? 0)" title="Заявка этому поставщику — печать или PDF («Сохранить как PDF» в окне печати)">🖨 PDF</button>
                <a class="btn btn--ghost btn--xs" :href="xlsxUrl(s.id ?? 0)" title="Excel для отправки этому поставщику">⬇ Excel</a>
                <a v-if="s.categories.length" class="btn btn--ghost btn--xs" :href="csvUrl('materials', s.id ?? 0)">CSV</a>
                <a v-if="s.glass.length" class="btn btn--ghost btn--xs" :href="csvUrl('glass', s.id ?? 0)">CSV СП</a>
              </div>
            </div>

            <!-- Материалы: одна таблица, группы строками -->
            <table v-if="s.categories.length" class="table table--dense pu-table">
              <colgroup><col style="width: 14%"><col><col style="width: 13%"><col style="width: 11%"><col style="width: 13%"></colgroup>
              <thead><tr><th>Артикул</th><th>Наименование</th><th class="r">К заказу</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead>
              <tbody v-for="c in s.categories" :key="c.name">
                <tr class="pu-grp"><td colspan="4">{{ c.name }} <span class="muted">· {{ c.lines.length }} поз.</span></td><td class="r">{{ money(c.sum) }}</td></tr>
                <tr v-for="l in c.lines" :key="l.key" :title="l.note ? 'Упаковка / хлысты: ' + l.note + (+l.to_order !== +l.qty ? ' · нужно ' + num(l.qty, dec(l)) : '') : ''">
                  <td><b>{{ l.sku }}</b></td><td>{{ l.name }}</td>
                  <td class="r"><b>{{ num(l.to_order, dec(l)) }}</b> <span class="muted">{{ l.unit }}</span></td>
                  <td class="r">{{ money(l.price) }}</td><td class="r">{{ money(l.sum) }}</td>
                </tr>
              </tbody>
            </table>

            <!-- Стеклопакеты по видам -->
            <table v-if="s.glass.length" class="table table--dense pu-table">
              <colgroup><col style="width: 5%"><col style="width: 10%"><col style="width: 10%"><col style="width: 8%"><col style="width: 8%"><col style="width: 7%"><col></colgroup>
              <thead><tr><th>№</th><th class="r">Ширина</th><th class="r">Высота</th><th class="r">Кол-во</th><th class="r">м²</th><th class="r">кг</th><th>Маркировка (заказ / изделие / ячейка)</th></tr></thead>
              <tbody v-for="k in glassKinds(s.glass)" :key="k.key">
                <tr class="pu-grp">
                  <td colspan="7">
                    <b>{{ k.g.kind === 'panel' ? 'Панель' : 'СП' }} {{ k.g.formula }}</b><span v-if="k.g.thickness" class="muted"> · {{ k.g.thickness }} мм</span>
                    <span v-for="o in k.g.opts" :key="o" class="pill pill--amber glass-kind__opt">{{ o }}</span>
                    <span class="muted pu-grp__spec">{{ k.g.spec }}</span>
                    <span class="pu-grp__r">{{ k.qty }} шт · {{ num(k.area, 2) }} м²</span>
                  </td>
                </tr>
                <tr v-for="g in k.list" :key="g.n">
                  <td class="muted">{{ g.n }}</td>
                  <td class="r"><b>{{ g.w }}</b></td><td class="r"><b>{{ g.h }}</b></td><td class="r">{{ g.qty }}</td>
                  <td class="r">{{ num(g.area_m2, 2) }}</td><td class="r">{{ num(g.weight_kg, 0) }}</td>
                  <td class="small muted">{{ g.marks.join('; ') }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <!-- Задание на ламинацию -->
          <section v-if="d.lamination?.rows.length && (only === null || only === 'lam')" class="card card--tight pu-card">
            <div class="pu-card__head">
              <div class="pu-card__name"><b>Задание на ламинацию — {{ d.lamination.supplier }}</b>
                <span class="muted small">{{ d.lamination.outsource ? 'на стороне: сумма уже в цене изделий' : 'своя ламинация: сумма справочная' }} · профиль кратно хлыстам</span></div>
              <b class="pu-card__sum">{{ money(d.lamination.sum) }}</b>
              <div class="btn-row btn-row--tight no-print"><a class="btn btn--xs" :href="xlsxUrl(-1)">⬇ Excel задание</a></div>
            </div>
            <table class="table table--dense pu-table">
              <thead><tr><th>Артикул</th><th>Профиль</th><th class="r">Хлыст</th><th class="r">Хлыстов</th><th class="r">Метров</th><th>Снаружи</th><th>Изнутри</th><th class="r">Сумма</th><th>Заказы</th></tr></thead>
              <tbody>
                <tr v-for="l in d.lamination.rows" :key="l.sku + l.color_out + l.color_in">
                  <td><b>{{ l.sku }}</b></td><td>{{ l.name }}</td><td class="r">{{ l.whip }}</td><td class="r"><b>{{ l.whips }}</b></td><td class="r">{{ num(l.whip_m, 1) }}</td>
                  <td>{{ l.color_out || '—' }}</td><td>{{ l.color_in || '—' }}</td><td class="r">{{ money(l.sum) }}</td><td class="small muted">{{ l.orders.join(', ') }}</td>
                </tr>
              </tbody>
              <tfoot><tr><td colspan="3">Итого</td><td class="r"><b>{{ d.lamination.whips }}</b></td><td colspan="3"></td><td class="r"><b>{{ money(d.lamination.sum) }}</b></td><td></td></tr></tfoot>
            </table>
          </section>
        </div>
      </div>
    </template>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const candidates = ref([]);
    const statuses = ref({});
    const picked = ref((route.query.orders || '').split(',').filter(Boolean).map(Number));
    const d = ref(null);
    const loading = ref(false);
    const error = ref('');
    const only = ref(null);
    /** Цвет поставщика (по id) и инициалы — чтобы карточки различались с первого взгляда. */
    const PALETTE = ['#2f6fed', '#0f9d7a', '#c2410c', '#7c3aed', '#be185d', '#0e7490', '#a16207', '#4d7c0f', '#475569'];
    const accent = (s) => PALETTE[Math.abs(+(s.id ?? 0)) % PALETTE.length];
    const initials = (n) => String(n || '?').replace(/[«»"()]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    // ----- Заявка поставщику: печать / PDF -----
    const printOnly = ref(null);
    const printSuppliers = computed(() => (d.value?.suppliers || []).filter((s) => (printOnly.value === null || (s.id ?? 0) === printOnly.value) && (s.categories.length || s.glass.length)));
    const poLines = (s) => s.categories.flatMap((c) => c.lines);
    const poNumber = computed(() => (d.value ? d.value.orders.join(', ') : ''));
    function printPo(id) {
      printOnly.value = id;
      document.body.classList.add('printing-po');
      setTimeout(() => { window.print(); document.body.classList.remove('printing-po'); }, 80);
    }
    const shown = computed(() => (only.value === null ? d.value.suppliers : d.value.suppliers.filter((s) => (s.id ?? 0) === only.value)));
    /** Что везёт поставщик: группы и стеклопакеты — коротко для списка слева. */
    const supplierInfo = (s) => [...s.categories.map((c) => c.name), s.glass.length ? `СП ${s.glass.reduce((a, g) => a + g.qty, 0)} шт` : ''].filter(Boolean).join(', ');
    const dec = (l) => (l.unit === 'шт' || l.unit === 'компл' ? 0 : 2);

    const pickStatus = (list) => (picked.value = candidates.value.filter((o) => list.includes(o.status)).map((o) => o.id));
    const xlsxUrl = (supplier) => `/api/purchase?orders=${d.value.order_ids.join(',')}&format=xlsx` + (supplier !== undefined ? `&supplier=${supplier}` : '');
    const csvUrl = (part, supplier) => `/api/purchase?orders=${d.value.order_ids.join(',')}&format=csv&part=${part}` + (supplier !== undefined ? `&supplier=${supplier}` : '');

    async function build() {
      loading.value = true;
      error.value = '';
      try {
        router.replace({ query: { orders: picked.value.join(',') } });
        d.value = (await api.purchase(picked.value)).data;
        only.value = null;
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
      }
    }

    onMounted(async () => {
      try {
        const r = await api.purchaseCandidates();
        candidates.value = r.data;
        statuses.value = r.statuses;
        if (picked.value.length) build();
      } catch (e) {
        error.value = e.message;
      }
    });

    /** Стеклопакеты по видам (формула + опции) — как в выгрузке стекольщику. */
    function glassKinds(list) {
      const out = new Map();
      let n = 0;
      for (const g of list) {
        const key = g.formula + '#' + (g.opts || []).join('|');
        if (!out.has(key)) out.set(key, { key, g, list: [], qty: 0, area: 0 });
        const k = out.get(key);
        k.list.push({ ...g, n: ++n });
        k.qty += +g.qty;
        k.area += +g.area_m2;
      }
      return [...out.values()];
    }
    return { printSuppliers, poLines, poNumber, printPo, accent, initials, glassKinds, supplierInfo, dec, candidates, statuses, picked, d, loading, error, only, shown, pickStatus, csvUrl, xlsxUrl, build, money, num, date, tone: STATUS_TONE, print: () => window.print() };
  },
};
