import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import { can } from '../auth.js';
import { money as fmt, num, date, STATUS_TONE } from '../format.js';
import PurchasePicker from '../components/PurchasePicker.js';
import { SupplierNew } from '../components/SupplierPick.js';

// null — цена скрыта (нет права «себестоимость»)
const money = (v) => (v === null || v === undefined ? '—' : fmt(v));

export default {
  name: 'PurchaseView',
  components: { PurchasePicker, SupplierNew },
  template: `
    <!-- Пришли из задания в цех — назад к его шагу «Материалы» -->
    <router-link v-if="jobId" :to="'/jobs/' + jobId + '?step=kit'" class="back no-print" style="justify-self: start" title="Вернуться к заданию в цех">← к заданию {{ jobNum }}</router-link>

    <!-- Какие заказы: таблица, строка — заказ. После расчёта прячется — «Изменить выбор» в строке итога открывает её снова -->
    <purchase-picker v-if="editing || (!d && !loading)" v-model="picked" :orders="candidates" :statuses="statuses" :tone="tone" :busy="loading" @run="build"/>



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
            <thead><tr><th class="po-n">№</th><th>Артикул</th><th>Наименование</th><th class="c">Кол-во</th><th>Ед.</th><th class="c">Цена</th><th class="c">Сумма</th></tr></thead>
            <tbody>
              <tr v-for="(l, i) in poLines(s)" :key="l.key"><td class="po-n">{{ i + 1 }}</td><td><b>{{ l.sku }}</b></td><td>{{ l.name }}</td>
                <td class="c"><b>{{ num(l.to_order, dec(l)) }}</b></td><td>{{ l.unit }}</td><td class="c">{{ money(l.price) }}</td><td class="c">{{ money(l.sum) }}</td></tr>
            </tbody>
            <tfoot><tr><td colspan="6" class="pu-lbl">Итого:</td><td class="c"><b>{{ money(s.sum) }}</b></td></tr></tfoot>
          </table>
          <template v-if="s.glass.length">
            <p class="po-intro">Стеклопакеты (ширина × высота — габарит, мм; состав — снаружи внутрь):</p>
            <table class="po-table">
              <thead><tr><th class="po-n">№</th><th>Формула / состав</th><th class="c">Ширина</th><th class="c">Высота</th><th class="c">Кол-во</th><th class="c">м²</th><th>Маркировка</th></tr></thead>
              <tbody><tr v-for="(g, i) in s.glass" :key="'g' + i"><td class="po-n">{{ i + 1 }}</td><td><b>{{ g.formula }}</b><span v-if="g.opts?.length"> · {{ g.opts.join(', ') }}</span></td>
                <td class="c"><b>{{ g.w }}</b></td><td class="c"><b>{{ g.h }}</b></td><td class="c">{{ g.qty }}</td><td class="c">{{ num(g.area_m2, 2) }}</td><td class="po-mk">{{ g.marks.join('; ') }}</td></tr></tbody>
            </table>
          </template>
          <div class="po-sign"><span>Заявку составил: ____________________</span><span>Дата поставки: ____________________</span></div>
        </div>
      </div>

      <!-- Итог одной строкой -->
      <div class="pu-sum">
        <div class="pu-sum__title">
          <b class="pu-sum__orders" :title="sumTitle">{{ sumTitle }}</b>
          <span class="pu-sum__meta"><span class="muted small">Заказов: {{ d.order_ids?.length || d.orders.length }} · Позиций изделий: {{ d.items }} · {{ date(d.date) }}</span>
            <button type="button" class="btn btn--ghost btn--xs no-print" @click="editing = !editing">{{ editing ? 'Скрыть выбор' : 'Изменить выбор' }}</button></span>
          <label class="check check--sm no-print" title="Вычесть остатки склада из «докупить» (иначе склад только показывается)">
            <input type="checkbox" :checked="useStock" @change="useStock = $event.target.checked; build()"> учесть остатки склада</label>
          <span v-if="d.po && d.po.length" class="pu-po-links no-print">Заказы поставщикам:
            <router-link v-for="p in d.po" :key="p.id" :to="'/purchase-orders/' + p.id" class="pill" :class="'pill--' + PO_TONE[p.status]">{{ p.number }}</router-link></span>
        </div>
        <div class="statline">
          <span title="Полная стоимость потребности, до вычета заказанного и складских остатков">Всего нужно <b>{{ money(d.total) }}</b></span>
          <span v-if="d.suppliers.every(s => s.buy_sum != null)" title="Стоимость того, что осталось заказать поставщикам">Докупить <b>{{ money(d.suppliers.reduce((sum,s) => sum + (+s.buy_sum || 0), 0)) }}</b></span>
          <span :title="'Стеклопакеты: ' + d.glass_total.qty + ' шт, ' + num(d.glass_total.area_m2, 1) + ' м²'">стеклопакеты <b>{{ d.glass_total.qty }} шт</b> / {{ num(d.glass_total.area_m2, 1) }} м²</span>
          <span v-if="d.lamination?.rows.length" :title="'Ламинация: ' + d.lamination.whips + ' хл. на ' + money(d.lamination.sum)">ламинация <b>{{ d.lamination.whips }} хл.</b></span>
        </div>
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
            <i class="pu-ava">{{ initials(s.name) }}</i><span :title="s.name + (supplierInfo(s) ? ' — ' + supplierInfo(s) : '')"><em class="pu-side__n">{{ s.name }}</em><small>{{ supplierInfo(s) }}</small></span><b>{{ s.sum ? money(s.sum) : '' }}</b></button>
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
                <button v-if="canBuy" class="btn btn--xs pu-make" :disabled="!toBuyCount(s) || making" @click="makePo(s)"
                        :title="toBuyCount(s) ? 'Заказ поставщику — документ: отправить, принять, на склад. В нём строки «Докупить»' : 'Всё уже заказано или есть на складе'">
                  ＋ Заказ поставщику{{ toBuyCount(s) ? ' (' + toBuyCount(s) + ')' : '' }}</button>
                <button class="btn btn--ghost btn--xs" @click="printPo(s.id ?? 0)" title="Заявка этому поставщику — печать или PDF («Сохранить как PDF» в окне печати)">🖨 PDF</button>
                <a class="btn btn--ghost btn--xs" :href="xlsxUrl(s.id ?? 0)" title="Excel для отправки этому поставщику">⬇ Excel</a>
                <a v-if="s.categories.length" class="btn btn--ghost btn--xs" :href="csvUrl('materials', s.id ?? 0)">CSV</a>
                <a v-if="s.glass.length" class="btn btn--ghost btn--xs" :href="csvUrl('glass', s.id ?? 0)">CSV СП</a>
              </div>
            </div>

            <!-- Материалы: одна таблица, группы строками -->
            <table v-if="s.categories.length" class="table table--dense pu-table">
              <colgroup><col style="width: 11%"><col><col style="width: 6%"><col style="width: 9%"><col style="width: 8%"><col style="width: 8%"><col style="width: 10%"><col style="width: 9%"><col style="width: 11%"></colgroup>
              <thead><tr><th>Артикул</th><th>Наименование</th><th class="c">Ед.</th><th class="c" title="Полная потребность с округлением до упаковок и хлыстов">Нужно</th><th class="c" title="Остаток на складе">На складе</th><th class="c" title="Уже заказано у поставщиков для выбранных заказов">Заказано</th><th class="c" title="Осталось заказать с учётом настройки склада">Докупить</th><th class="c" title="Цена за единицу">Цена/ед.</th><th class="c" title="Стоимость полной потребности">Всего, ₸</th></tr></thead>
              <tbody v-for="c in s.categories" :key="c.name">
                <tr class="pu-grp"><td colspan="8">{{ c.name }} <span class="muted">· {{ c.lines.length }} поз.</span></td><td class="c">{{ money(c.sum) }}</td></tr>
                <tr v-for="l in c.lines" :key="l.key" :class="{ 'pu-moved': moved === l.key }" @contextmenu="supMenu($event, l, s)" :title="l.note ? 'Упаковка / хлысты: ' + l.note + (+l.to_order !== +l.qty ? ' · нужно ' + num(l.qty, dec(l)) : '') : ''">
                  <td><b>{{ l.sku }}</b></td><td>{{ l.name }}</td>
                  <td class="c muted">{{ l.unit }}</td>
                  <td class="c"><b>{{ num(l.to_order, dec(l)) }}</b></td>
                  <td class="c" :class="{ 'text-danger': l.on_hand < 0, 'muted': !l.on_hand }">{{ num(+l.on_hand || 0, dec(l)) }}</td>
                  <td class="c" :class="{ 'muted': !l.ordered }">{{ num(+l.ordered || 0, dec(l)) }}</td>
                  <td class="c"><b :class="l.to_buy > 0 ? '' : 'text-ok'">{{ num(+l.to_buy || 0, dec(l)) }}</b><small v-if="l.to_buy_whips" class="muted pu-whips">{{ l.to_buy_whips }} хл.</small></td>
                  <td class="c">{{ money(l.price) }}</td><td class="c">{{ money(l.sum) }}</td>
                </tr>
              </tbody>
            </table>

            <!-- Стеклопакеты по видам -->
            <table v-if="s.glass.length" class="table table--dense pu-table">
              <colgroup><col style="width: 5%"><col style="width: 15%"><col style="width: 9%"><col style="width: 10%"><col style="width: 10%"><col style="width: 8%"><col style="width: 7%"><col></colgroup>
              <thead><tr><th>№</th><th class="c">Размер, мм</th><th class="c">Нужно, шт</th><th class="c">Заказано, шт</th><th class="c">Докупить, шт</th><th class="c">м²</th><th class="c">кг</th><th>Маркировка</th></tr></thead>
              <tbody v-for="k in glassKinds(s.glass)" :key="k.key">
                <tr class="pu-grp">
                  <td colspan="8">
                    <b>{{ k.g.kind === 'panel' ? 'Панель' : 'СП' }} {{ k.g.formula }}</b><span v-if="k.g.thickness" class="muted"> · {{ k.g.thickness }} мм</span>
                    <span v-for="o in k.g.opts" :key="o" class="pill pill--amber glass-kind__opt">{{ o }}</span>
                    <span class="muted pu-grp__spec">{{ k.g.spec }}</span>
                    <span class="pu-grp__r">{{ k.qty }} шт · {{ num(k.area, 2) }} м²</span>
                  </td>
                </tr>
                <tr v-for="g in k.list" :key="g.n">
                  <td class="muted">{{ g.n }}</td>
                  <td class="c nowrap"><b>{{ g.w }} × {{ g.h }}</b></td><td class="c">{{ g.qty }}</td><td class="c">{{ g.ordered ?? '—' }}</td><td class="c"><b :class="g.to_buy === 0 ? 'text-ok' : ''">{{ g.to_buy ?? '—' }}</b></td>
                  <td class="c">{{ num(g.area_m2, 2) }}</td><td class="c">{{ num(g.weight_kg, 0) }}</td>
                  <td class="small muted">{{ g.marks.join('; ') }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <!-- Задание на ламинацию -->
          <section v-if="(d.lamination?.rows.length || d.lamination?.panels?.length) && (only === null || only === 'lam')" class="card card--tight pu-card">
            <div class="pu-card__head">
              <div class="pu-card__name"><b>Задание на ламинацию — {{ d.lamination.supplier }}</b>
                <span class="muted small">{{ d.lamination.outsource ? 'на стороне: сумма уже в цене изделий' : 'своя ламинация: сумма справочная' }} · профиль кратно хлыстам</span></div>
              <b class="pu-card__sum">{{ money(d.lamination.sum) }}</b>
              <div class="btn-row btn-row--tight no-print"><a class="btn btn--xs" :href="xlsxUrl(-1)">⬇ Excel задание</a></div>
            </div>
            <table class="table table--dense pu-table">
              <colgroup><col style="width: 8%"><col style="width: 15%"><col style="width: 6%"><col style="width: 7%"><col style="width: 7%"><col style="width: 9%"><col style="width: 9%"><col style="width: 21%"><col style="width: 9%"><col style="width: 9%"></colgroup>
              <thead><tr><th>Артикул</th><th>Профиль</th><th class="c">Хлыст</th><th class="c">Хлыстов</th><th class="c">Метров</th><th title="Цвет изделия с улицы">Цвет улицы</th><th title="Цвет изделия в комнате">Цвет комнаты</th>
                <th title="Какую сторону профиля каким цветом. У рамы, створки и импоста узкая сторона — внутренняя («изнутри»), широкая — наружная («снаружи»), как бы ни стояло изделие: у двери наружу цвет улицы идёт изнутри (на узкую сторону). У штульпа и H-профиля — широкая или узкая сторона, у углового квадрата — 2 грани у наружного угла">Как ламинировать</th><th class="c">Сумма</th><th>Заказы</th></tr></thead>
              <tbody>
                <tr v-for="l in d.lamination.rows" :key="l.sku + l.color_out + l.color_in + l.how + l.note" :class="{ 'pu-lam--turn': l.note }">
                  <td><b>{{ l.sku }}</b></td><td>{{ l.name }}</td><td class="c">{{ l.whip }}</td><td class="c"><b>{{ l.whips }}</b></td><td class="c">{{ num(l.whip_m, 1) }}</td>
                  <td>{{ l.color_out || '—' }}</td><td>{{ l.color_in || '—' }}</td>
                  <td class="pu-lam__how"><b v-if="l.face">{{ l.how }}</b><span v-else>{{ l.how }}</span><div v-if="l.note" class="pu-lam__note">{{ l.note }}</div></td>
                  <td class="c">{{ money(l.sum) }}</td><td class="small muted" :title="ordersHint(l.orders)">{{ l.orders.join(', ') }}</td>
                </tr>
              </tbody>
              <tfoot><tr><td colspan="3">Итого</td><td class="c"><b>{{ d.lamination.whips }}</b></td><td colspan="4"></td><td class="c"><b>{{ money(d.lamination.sum) }}</b></td><td></td></tr></tfoot>
            </table>
            <table v-if="d.lamination.panels?.length" class="table table--dense pu-table">
              <thead><tr><th>Сэндвич-панель</th><th class="c">Размер, мм</th><th class="c">Штук</th><th class="c">м²</th><th>Снаружи</th><th>Изнутри</th><th class="c">Сумма</th><th>Заказы</th></tr></thead>
              <tbody>
                <tr v-for="p in d.lamination.panels" :key="p.name + p.w + 'x' + p.h + p.color_out + p.color_in">
                  <td>{{ p.name }}</td><td class="c">{{ p.w }} × {{ p.h }}</td><td class="c"><b>{{ p.qty }}</b></td><td class="c">{{ num(p.area_m2, 2) }}</td>
                  <td>{{ p.color_out || 'белая' }}</td><td>{{ p.color_in || 'белая' }}</td><td class="c">{{ money(p.sum) }}</td><td class="small muted" :title="ordersHint(p.orders)">{{ p.orders.join(', ') }}</td>
                </tr>
              </tbody>
            </table>
          </section>
          <p v-if="canAssign" class="muted pu-hint">Правая кнопка мыши по строке (на планшете — долгое нажатие) — назначить другого поставщика.</p>
        </div>
      </div>
      <!-- Меню строки: назначить поставщика (меняется в справочнике — и в следующих закупках) -->
      <supplier-new ref="supNew"/>
      <div v-if="menu" class="pu-menu-bg" @click="menu = null" @contextmenu.prevent="menu = null">
        <div class="pu-menu" :style="{ left: menu.x + 'px', top: menu.y + 'px' }" @click.stop>
          <div class="pu-menu__t"><b>{{ menu.line.sku }}</b> {{ menu.line.name }}</div>
          <template v-if="supRef(menu.line)">
            <div class="pu-menu__h">Назначить поставщика</div>
            <div class="pu-menu__list">
              <button v-for="x in supList" :key="x.id" type="button" class="pu-menu__i" :class="{ 'is-on': x.id === menu.cur }" :disabled="assigning" @click="assign(x.id)">
                <i class="pu-ava" :style="{ '--acc': accent(x) }">{{ initials(x.name) }}</i><span>{{ x.name }}</span><b v-if="x.id === menu.cur">✓</b></button>
            </div>
            <button type="button" class="pu-menu__i pu-menu__none" :class="{ 'is-on': !menu.cur }" :disabled="assigning" @click="assign(null)"><span>{{ menu.line.sup_ref?.hw_articles ? 'Как у каталога фурнитуры' : 'Без поставщика' }}</span><b v-if="!menu.cur">✓</b></button>
            <button type="button" class="pu-menu__i pu-menu__new" :disabled="assigning" @click="newSupplier"><span>＋ Новый поставщик…</span></button>
            <div class="pu-menu__note">Позиция будет у этого поставщика и в следующих закупках. Отменить — в «Истории изменений».</div>
          </template>
          <div v-else class="pu-menu__note">У этой позиции поставщик не задаётся: она считается комплектом или работой, а не товаром справочника.</div>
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
    // На iPad и Android window.print() не ждёт окна печати — класс «печатаем только заявку» снимаем по 'afterprint', а не сразу
    const unprintPo = () => document.body.classList.remove('printing-po');
    function printPo(id) {
      printOnly.value = id;
      document.body.classList.add('printing-po');
      window.addEventListener('afterprint', unprintPo, { once: true });
      setTimeout(() => window.print(), 80);
    }
    onUnmounted(() => { window.removeEventListener('afterprint', unprintPo); unprintPo(); });
    // ----- Чьи заказы: клиент по номеру и id заказа (из списка заказов) -----
    const cand = computed(() => {
      const byId = new Map(), byNo = new Map();
      candidates.value.forEach((o, i) => {
        const c = { client: String(o.client_name ?? '').trim(), i };
        byId.set(+o.id, c);
        byNo.set(String(o.number), c);
      });
      return { byId, byNo };
    });
    /** Итог: «Закупка — ТОО Смарт: №0008, №0007 · ИП ТОР: №0006»; без данных о клиентах — номера, как раньше. */
    const sumTitle = computed(() => {
      if (!d.value) return '';
      const list = (d.value.order_ids || []).map((id, k) => ({ no: String(d.value.orders[k] ?? id), c: cand.value.byId.get(+id) }));
      if (!list.some((x) => x.c && x.c.client)) return 'Закупка по заказам ' + d.value.orders.join(', ');
      // Клиенты — как в выборе: свежие заказы первыми, «без клиента» — в конце
      list.sort((a, b) => (a.c ? a.c.i : 1e9) - (b.c ? b.c.i : 1e9));
      // нет заказа в списке (старый или «потерян») — клиент неизвестен: просто номер, не «Без клиента»
      const groups = new Map();
      for (const x of list) {
        const k = x.c ? x.c.client : null;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push('№' + x.no.replace(/^\d{4}-/, ''));
      }
      const last = (c) => (c === null ? 2 : c === '' ? 1 : 0);
      return 'Закупка — ' + [...groups].sort(([a], [b]) => last(a) - last(b))
        .map(([c, nos]) => (c === null ? '' : (c || 'Без клиента') + ': ') + nos.join(', ')).join(' · ');
    });
    /** Подсказка к колонке «Заказы» ламинации: номер — клиент. */
    const ordersHint = (nums) => (nums || []).map((n) => { const c = cand.value.byNo.get(String(n))?.client; return n + (c ? ' — ' + c : ''); }).join('\n');
    const shown = computed(() => (only.value === null ? d.value.suppliers : d.value.suppliers.filter((s) => (s.id ?? 0) === only.value)));
    /** Что везёт поставщик: группы и стеклопакеты — коротко для списка слева. */
    const supplierInfo = (s) => [...s.categories.map((c) => c.name), s.glass.length ? `СП ${s.glass.reduce((a, g) => a + g.qty, 0)} шт` : ''].filter(Boolean).join(', ');
    const dec = (l) => (l.unit === 'шт' || l.unit === 'компл' ? 0 : 2);

    const pickStatus = (list) => (picked.value = candidates.value.filter((o) => list.includes(o.status)).map((o) => o.id));
    const xlsxUrl = (supplier) => `/api/purchase?orders=${d.value.order_ids.join(',')}&format=xlsx` + (supplier !== undefined ? `&supplier=${supplier}` : '');
    const csvUrl = (part, supplier) => `/api/purchase?orders=${d.value.order_ids.join(',')}&format=csv&part=${part}` + (supplier !== undefined ? `&supplier=${supplier}` : '');

    // ----- Учёт: склад, уже заказанное, заказ поставщику -----
    const useStock = ref(false);
    const making = ref(false);
    const canBuy = computed(() => can('purchase'));
    const PO_TONE = { draft: 'gray', sent: 'blue', partial: 'amber', received: 'green', cancelled: 'red' };
    const toBuyLines = (s) => [
      ...s.categories.flatMap((c) => c.lines).filter((l) => l.to_buy > 0).map((l) => ({
        item_key: l.key, kind: 'item', category: l.category, sku: l.sku, name: l.name, unit: l.unit, qty: l.to_buy, price: l.price,
        note: l.to_buy_whips ? `хлыстов ${l.to_buy_whips} × ${l.whip_len / 1000} м` : (l.note || null), info: l.to_buy_whips ? { whips: l.to_buy_whips, whip_len: l.whip_len } : null })),
      ...s.glass.filter((g) => g.to_buy > 0).map((g) => ({
        item_key: g.key, kind: 'glass', category: g.kind === 'panel' ? 'Панели' : 'Стеклопакеты', sku: g.formula, name: g.name + (g.opts?.length ? ' · ' + g.opts.join(', ') : ''),
        unit: 'шт', qty: g.to_buy, price: g.price_m2,
        info: { w: g.w, h: g.h, formula: g.formula, thickness: g.thickness, opts: g.opts, marks: g.marks, area_m2: Math.round(g.w * g.h / 1e6 * g.to_buy * 1000) / 1000 } })),
    ];
    const toBuyCount = (s) => toBuyLines(s).length;
    async function makePo(s) {
      const lines = toBuyLines(s);
      if (!confirm(`Создать заказ поставщику «${s.name}»: ${lines.length} поз. («Докупить»)? Потом его можно поправить, отправить и принять на склад.`)) return;
      making.value = true;
      try {
        const r = await api.createPurchaseOrder({ supplier_id: s.id, order_ids: d.value.order_ids, lines });
        router.push('/purchase-orders/' + r.data.id);
      } catch (e) { error.value = e.message; } finally { making.value = false; }
    }

    // ----- Назначить поставщика строке (правая кнопка) -----
    const canAssign = computed(() => can('catalog', 'purchase'));
    const menu = ref(null);
    const assigning = ref(false);
    const moved = ref(null);
    const supList = computed(() => [...(d.value?.supplier_list || [])].sort((a, b) => a.name.localeCompare(b.name, 'ru')));
    function supMenu(e, l, s) {
      if (!canAssign.value) return;
      e.preventDefault();
      const W = 300, H = 380;
      menu.value = { line: l, cur: s.id || null, x: Math.max(8, Math.min(e.clientX, window.innerWidth - W - 8)), y: Math.max(8, Math.min(e.clientY, window.innerHeight - H - 8)) };
    }
    async function assign(supId) {
      const m = menu.value;
      if (!m || supId === m.cur) { menu.value = null; return; }
      assigning.value = true;
      try {
        await api.assignSupplierTo(supRef(m.line), supId);
        menu.value = null;
        d.value = (await api.purchase(picked.value, useStock.value)).data; // тихо, без сброса выбранного поставщика
        if (only.value !== null && only.value !== 'lam' && !(d.value.suppliers || []).some((x) => (x.id ?? 0) === only.value)) only.value = null;
        moved.value = m.line.key;
        setTimeout(() => { if (moved.value === m.line.key) moved.value = null; }, 2500);
      } catch (e) { error.value = e.message; menu.value = null; } finally { assigning.value = false; }
    }

    // Что именно меняем у строки: позиции номенклатуры или товар каталога фурнитуры (набор без состава)
    const supRef = (l) => l.sup_ref || (l.article_ids?.length ? { articles: l.article_ids } : null);
    const supNew = ref(null);
    async function newSupplier() {
      const created = await supNew.value.open();
      if (created) await assign(+created.id);
    }

    const editing = ref(false);
    async function build() {
      editing.value = false;
      loading.value = true;
      error.value = '';
      try {
        router.replace({ query: { orders: picked.value.join(','), ...(jobId ? { job: jobId } : {}) } });
        d.value = (await api.purchase(picked.value, useStock.value)).data;
        only.value = null;
      } catch (e) {
        error.value = e.message;
      } finally {
        loading.value = false;
      }
    }

    // ----- Из задания в цех (?job=ID): ссылка назад; номер задания — если можно смотреть задания -----
    const jobId = /^\d+$/.test(String(route.query.job ?? '')) ? +route.query.job : null;
    const jobNum = ref('');
    if (jobId && can('jobs', 'jobs.view')) {
      api.job(jobId).then((r) => { jobNum.value = String(r.data?.number || '').replace(/^(\D+)-\d{4}-/, '$1-'); }).catch(() => {});
    }

    onMounted(async () => {
      try {
        const r = await api.purchaseCandidates(true);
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
    return { editing, canAssign, menu, assigning, moved, supList, supMenu, assign, supRef, supNew, newSupplier, jobId, jobNum, sumTitle, ordersHint, useStock, making, canBuy, PO_TONE, toBuyCount, makePo, printSuppliers, poLines, poNumber, printPo, accent, initials, glassKinds, supplierInfo, dec, candidates, statuses, picked, d, loading, error, only, shown, pickStatus, csvUrl, xlsxUrl, build, money, num, date, tone: STATUS_TONE, print: () => { unprintPo(); window.print(); } };
  },
};
