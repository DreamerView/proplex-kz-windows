import {materialPhoto,sectionInfo,sectionDetails,sectionCatalog,referenceImage} from '../materialPhoto.js';
import { auth as draftAuth, can } from '../auth.js';
import { draftScope } from '../draftScope.js';
import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { date } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import FlashingSheet from '../components/FlashingSheet.js';
import { SASH_TYPES } from '../construction.js';

/** Сечения алюминиевых профилей из каталога поставщика: client/img/profile/alu/<артикул>.png (index.json — у каких есть рисунок). */
const ALU_DIR = new URL('../../img/profile/alu/', import.meta.url).href;
/** Те же сечения с выделенным термомостом (алюминий серым, термовставки чёрным) — где такой рисунок есть (alu-t/index.json). */
const ALU_T_DIR = new URL('../../img/profile/alu-t/', import.meta.url).href;

/**
 * Чертёж на печать (/calc/drawing) — отдельно от КП, без цен. Два вида листа:
 *  · компактно — несколько изделий на листе карточками (вид изнутри с размерами и короткая подпись), в конце — сечения профилей;
 *  · подробно — лист на изделие: виды изнутри и снаружи, сечения профилей в углу, основная надпись, таблица створок и заполнений.
 * Данные кладёт быстрый расчёт в память браузера (drawing.draft): изделия с геометрией, описанием, фурнитурой и профилями.
 */
export default {
  name: 'DrawingView',
  components: { WindowDrawing, FlashingSheet },
  template: `
    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <template v-else-if="d">
      <div class="kp-toolbar no-print">
        <router-link :to="calcLink" class="btn btn--ghost">← К расчёту</router-link>
        <router-link v-if="workOrderLink" :to="workOrderLink" class="btn" title="Открыть сохранённый заказ">В заказ →</router-link>
        <span v-else-if="d.sourceCalc" class="muted small">Для несохранённого чертежа: «В заказ» в расчёте</span>
        <div class="seg seg--sm">
          <button type="button" :class="{ 'is-active': mode === 'compact' }" @click="mode = 'compact'">Компактно</button>
          <button type="button" :class="{ 'is-active': mode === 'full' }" @click="mode = 'full'">Подробно, лист на изделие</button>
        </div>
        <label v-if="mode === 'compact'" class="check">На листе в ряд
          <select v-model.number="cols"><option :value="1">1</option><option :value="2">2</option><option :value="3">3</option><option :value="4">4</option><option :value="5">5</option></select></label>
        <label v-if="mode === 'full'" class="check"><input type="checkbox" v-model="both"> Вид снаружи</label>
        <label v-if="mode === 'full'" class="check"><input type="checkbox" v-model="table"> Таблица створок</label>
        <label class="check"><input type="checkbox" v-model="sections"> Сечения профилей</label>
        <label v-if="sections && hasThermo" class="check"><input type="checkbox" v-model="thermo"> Термомост чёрным</label>
        <button type="button" class="btn btn--ghost" @click="lookup('')">Каталог сечений</button>
        <button class="btn" @click="print">Печать / сохранить в PDF</button>
      </div>

      <!-- Компактно: все изделия карточками, сечения — общим блоком -->
      <article v-if="mode === 'compact'" class="dwg dwg--compact">
        <header class="dwg__head">
          <div><b>{{ company || 'Чертёж' }}</b><span v-if="company"> · чертёж изделий</span></div>
          <div>изделий: {{ d.items.length }}, всего {{ qtyAll }} шт · площадь {{ m2(areaAll) }} м²<template v-if="kgAll"> · масса ≈ {{ kg(kgAll) }} кг</template> · {{ date(d.ts) }}</div>
        </header>
        <div class="dwg__grid" :style="{ '--sheet-cols': cols }">
          <section v-for="(it, i) in d.items" :key="i" class="dwg-card">
            <div class="dwg-card__t"><b>{{ i + 1 }}. {{ it.name }}</b><span>{{ it.quantity }} шт</span></div>
            <button type="button" class="dwg-expand no-print" @click="enlarge({it,view:'in'})">Увеличить чертёж ↗</button>
            <div class="dwg-pick" @click="enlarge({it,view:'in'})"><window-drawing :geometry="it.geometry" view="in" :show-locks="false" clean sheet/></div>
            <div class="dwg-card__d">
              <div><b>{{ it.description.size }}</b> · {{ it.description.system }}</div>
              <div>{{ it.description.glass }} · {{ it.description.color }}</div>
              <div class="dwg-sizes" v-if="sizes(it)">Заполнения, мм · {{sizes(it)}}</div>
              <div>{{ it.description.opening }}<template v-if="it.description.extras">; {{ it.description.extras }}</template></div>
              <div v-if="it.description.splits">Деления: {{ it.description.splits }}</div>
              <div>Площадь изделия {{ m2(areaOf(it)) }} м²<template v-if="it.quantity > 1"> · на {{ it.quantity }} шт {{ m2(areaOf(it) * it.quantity) }} м²</template></div>
              <div v-if="it.weight || it.glass_kg">Масса ≈ {{ kg(it.weight) }} кг<template v-if="it.glass_kg">, в т. ч. заполнения ≈ {{ kg(it.glass_kg) }} кг</template></div>
              <div v-if="it.hardware.length" class="dwg-card__hw">{{ it.hardware.join('; ') }}</div>
              <div v-if="sections && it.profiles?.length" class="dwg-card__pr">Профили: {{ it.profiles.map((p) => p.role.toLowerCase() + ' ' + p.sku + (p.dims ? ' ('+p.dims.replace('x',' × ')+' мм)' : '')).join(', ') }}</div>
            </div>
          </section>
        </div>
        <section v-if="sections && allProfiles.length" class="dwg__secs">
          <div class="dwg__secs-t">Сечения профилей</div>
          <div v-if="thermo && hasThermo" class="dwg__legend"><i></i> термомост (полиамидная вставка) <i class="dwg__legend-al"></i> алюминий</div>
          <div class="dwg__secs-row">
            <figure v-for="p in allProfiles" :key="p.sku" class="dwg-sec">
              <img v-if="hasImg(p.sku)" :src="img(p.sku)" :alt="p.sku" title="Нажмите, чтобы увеличить" @click="enlarge({src:img(p.sku,true),sku:p.sku,dims:p.dims})">
              <div v-else class="dwg-sec__no">нет рисунка</div>
              <figcaption><b>{{ p.sku }}</b> {{ p.role.toLowerCase() }}<small v-if="d.items.length > 1"> · изд. {{ p.items.join(', ') }}</small><div v-if="p.dims || p.kg_m" class="dwg-sec__dim"><template v-if="p.dims">{{ p.dims.replace('x', ' × ').replace(/\\./g, ',') }} мм</template><template v-if="p.dims && p.kg_m"> · </template><template v-if="p.kg_m">{{ kg3(p.kg_m) }} кг/м</template></div><small v-if="sectionInfo(p.sku)?.analog">Стенка 1,6 мм · схема по {{sectionInfo(p.sku).analog}}</small></figcaption>
            </figure>
          </div>
        </section>
        <footer class="dwg__sign">
          <div>Заказчик: <span>{{ d.client || '' }}</span></div>
          <div>Объект: <span>{{ d.address || '' }}</span></div>
          <div>Размеры и открывание согласованы: <span></span> подпись <span class="dwg__date"></span> дата</div>
          <div v-if="d.manager">Менеджер: {{ d.manager }}</div>
        </footer>
        <p class="dwg__note">Размеры в мм. Вид изнутри помещения. Чертёж без цен — стоимость в коммерческом предложении. Общая площадь {{ m2(areaAll) }} м².
          <b>Контрольная проверка размеров остаётся за клиентом!</b></p>
      </article>

      <!-- Подробно: лист на изделие -->
      <template v-else>
        <article v-for="(it, i) in d.items" :key="i" class="dwg">
          <header class="dwg__head">
            <div><b>{{ company || 'Чертёж изделия' }}</b><span v-if="company"> · чертёж изделия</span></div>
            <div>{{ date(d.ts) }}<span v-if="d.items.length > 1"> · лист {{ i + 1 }} из {{ d.items.length }}</span></div>
          </header>
          <div class="dwg__body" :class="{ 'dwg__body--secs': sections && it.profiles?.length }">
            <div class="dwg__views" :class="{ 'dwg__views--one': !both }">
              <figure class="dwg-pick" @click="enlarge({it,view:'in'})"><window-drawing :geometry="it.geometry" view="in" :show-locks="false" clean sheet/><figcaption>Вид изнутри</figcaption></figure>
              <figure v-if="both" class="dwg-pick" @click="enlarge({it,view:'out'})"><window-drawing :geometry="it.geometry" view="out" :show-locks="false" clean sheet/><figcaption>Вид снаружи</figcaption></figure>
            </div>
            <aside v-if="sections && it.profiles?.length" class="dwg__side">
              <div class="dwg__secs-t">Сечения профилей</div>
              <div v-if="thermo && it.profiles.some((p) => tinted.has(p.sku))" class="dwg__legend"><i></i> термомост <i class="dwg__legend-al"></i> алюминий</div>
              <figure v-for="p in it.profiles" :key="p.sku" class="dwg-sec">
                <img v-if="hasImg(p.sku)" :src="img(p.sku)" :alt="p.sku" title="Нажмите, чтобы увеличить" @click="enlarge({src:img(p.sku,true),sku:p.sku,dims:p.dims})">
                <div v-else class="dwg-sec__no">нет рисунка</div>
                <figcaption><b>{{ p.sku }}</b> {{ p.role.toLowerCase() }}<div v-if="p.dims || p.kg_m" class="dwg-sec__dim"><template v-if="p.dims">{{ p.dims.replace('x', ' × ').replace(/\\./g, ',') }} мм</template><template v-if="p.dims && p.kg_m"> · </template><template v-if="p.kg_m">{{ kg3(p.kg_m) }} кг/м</template></div><small v-if="sectionInfo(p.sku)?.analog">Стенка 1,6 мм · схема по {{sectionInfo(p.sku).analog}}</small></figcaption>
              </figure>
            </aside>
          </div>
          <table class="dwg__stamp">
            <tr><th>Изделие</th><td><b>{{ it.name }}</b></td><th>Количество</th><td>{{ it.quantity }} шт</td></tr>
            <tr><th>Система</th><td>{{ it.description.system }}</td><th>Размер</th><td><b>{{ it.description.size }}</b></td></tr>
            <tr><th>Цвет</th><td>{{ it.description.color }}</td><th>Заполнение</th><td>{{ it.description.glass }}</td></tr>
            <tr><th>Открывание</th><td>{{ it.description.opening }}</td><th>Дополнительно</th><td>{{ it.description.extras || '—' }}</td></tr>
            <tr v-if="it.description.splits"><th>Деления, мм</th><td colspan="3">{{ it.description.splits }}</td></tr>
            <tr><th>Площадь изделия</th><td colspan="3">{{ m2(areaOf(it)) }} м²<template v-if="it.quantity > 1"> · на {{ it.quantity }} шт {{ m2(areaOf(it) * it.quantity) }} м²</template></td></tr>
            <tr v-if="it.weight || it.glass_kg"><th>Масса изделия</th><td>{{ it.weight ? '≈ ' + kg(it.weight) + ' кг' : '—' }}<template v-if="it.quantity > 1 && it.weight"> · на {{ it.quantity }} шт ≈ {{ kg(it.weight * it.quantity) }} кг</template></td>
              <th>Масса заполнений</th><td>{{ it.glass_kg ? '≈ ' + kg(it.glass_kg) + ' кг' : '—' }}</td></tr>
            <tr v-if="it.hardware.length"><th>Фурнитура</th><td colspan="3">{{ it.hardware.join('; ') }}</td></tr>
          </table>
          <flashing-sheet :items="it.geometry?.flashings" :qty="+it.quantity || 1" client/>
          <table v-if="table && rows(it).length" class="dwg__cells">
            <thead><tr><th>№</th><th>Часть</th><th>Проём, мм</th><th>Створка, мм</th><th>Заполнение</th><th>Размер заполнения, мм</th><th>Масса, кг</th></tr></thead>
            <tbody><tr v-for="r in rows(it)" :key="r.n"><td>{{ r.n }}</td><td>{{ r.type }}</td><td>{{ r.cell }}</td><td>{{ r.sash }}</td><td>{{ r.glass }}</td><td>{{ r.gsize }}</td><td>{{ r.kg }}</td></tr></tbody>
          </table>
          <footer class="dwg__sign">
            <div>Заказчик: <span>{{ d.client || '' }}</span></div>
            <div>Объект: <span>{{ d.address || '' }}</span></div>
            <div>Размеры и открывание согласованы: <span></span> подпись <span class="dwg__date"></span> дата</div>
            <div v-if="d.manager">Менеджер: {{ d.manager }}</div>
          </footer>
          <p class="dwg__note">Размеры в мм. Вид изнутри помещения, если не указано иное. Чертёж без цен — стоимость в коммерческом предложении.
            <b>Контрольная проверка размеров остаётся за клиентом!</b></p>
        </article>
      </template>
      <dialog ref="catalog" class="no-print" style="width:min(760px,94vw);max-height:82vh;border:1px solid #cddce8;border-radius:16px;padding:0;color:#19354b">
        <div style="position:sticky;top:0;background:white;padding:14px;border-bottom:1px solid #dce6ee">
          <div style="display:flex;align-items:center;justify-content:space-between"><b>Сечения · {{matches.length}} из {{sectionCatalog.length}}</b>
            <button class="btn btn--ghost" @click="catalog.close()">Закрыть ×</button></div>
          <input type="search" ref="queryBox" v-model="query" @input="catalog.scrollTop=0" placeholder="Артикул, серия или название · K05, K22, DORA…" style="width:100%;padding:9px;border:1px solid #acc6d9;border-radius:8px;margin:8px 0">
          <small>Справочные данные. Нажмите на сечение для увеличения. Перед резкой сверьте исполнение.</small>
        </div>
        <p v-if="!matches.length" style="padding:15px">Совпадений нет. Попробуйте часть артикула.</p>
        <article v-for="r in matches" :key="r.sku+r.source" style="display:flex;align-items:center;gap:14px;padding:14px;border-bottom:1px solid #e0e9ef;font-size:14px;line-height:1.5">
          <button v-if="referenceImage(r)" style="background:white;border:0;cursor:zoom-in" @click="enlarge({sku:r.sku,src:referenceImage(r),dims:r.dims})">
            <img width="90" height="108" loading="lazy" :src="referenceImage(r)" :alt="r.sku" style="object-fit:contain"></button>
          <div><b>{{r.sku}}</b> · {{r.name}}
            <div v-if="r.conflict" style="color:#a3440c">Разные данные по одному артикулу. Сверьте серию и страницу.</div>
            <div>{{sectionDetails(r)}}</div>
            <button v-if="r.analog" class="btn btn--ghost" @click="lookup(r.analog)">Схема по {{r.analog}} · открыть оригинал ↗</button>
          </div>
        </article>
      </dialog>
      <dialog class="dwg-reader no-print" ref="reader" @close="zoom=null">
        <template v-if="zoom">
          <header><strong>{{zoom.it?.name || zoom.sku}} · {{zoom.it?.description.size || zoom.dims || 'Сечение'}}</strong>
            <button type="button" @click="scale=Math.max(100,scale-50)" :disabled="scale<=100" aria-label="Уменьшить">−</button>
            <button type="button" @click="scale=100" title="Вписать">{{scale}}%</button>
            <button type="button" @click="scale=Math.min(500,scale+50)" :disabled="scale>=500" aria-label="Увеличить">+</button>
            <button type="button" @click="reader.close()" aria-label="Закрыть">Закрыть ×</button>
          </header>
          <div class="dwg-pan"><div :style="{width:scale+'%',height:scale+'%'}">
            <window-drawing v-if="zoom.it" :geometry="zoom.it.geometry" :view="zoom.view" :show-locks="false" clean sheet/>
            <img v-else :src="zoom.src" :alt="zoom.sku">
          </div></div>
          <footer v-if="sectionInfo(zoom.sku)" style="white-space:normal;line-height:1.4;display:block;font-size:13px">{{sectionDetails(sectionInfo(zoom.sku))}}
            <button v-if="sectionInfo(zoom.sku).analog" class="btn btn--ghost" @click="lookup(sectionInfo(zoom.sku).analog)">Схема по {{sectionInfo(zoom.sku).analog}} · оригинал ↗</button>
          </footer>
          <footer v-if="zoom.it">{{zoom.it.description.glass}} · Заполнения, мм · {{sizes(zoom.it)}}</footer>
        </template>
      </dialog>
    </template>
    <div v-else class="muted">Загрузка…</div>
  `,
  setup() {
    const d = ref(null), error = ref(''), company = ref(''), both = ref(false), table = ref(true), sections = ref(true);
    const workOrderLink = computed(() => { const id = d.value?.orderId || d.value?.workOrderId; return /^\d+$/.test(String(id || '')) && (can('orders') || can('orders.view')) ? '/orders/' + id : ''; });
    const calcLink = computed(() => { const path = String(d.value?.sourceCalc || ''); return /^(?:\/calc(?:\/\d+)?|\/orders\/\d+\/items\/(?:new|\d+))(?:\?start=[a-f0-9-]{36})?$/.test(path) ? path : '/calc'; });
    const mode = ref('full'), cols = ref(2), known = ref(null), thermo = ref(false), tinted = ref(new Set());
    /** Сечение, открытое крупно (щелчок по рисунку). */
    const zoom = ref(null),reader=ref(null),scale=ref(100);
    const catalog=ref(null),query=ref(''),queryBox=ref(null);
    const norm=s=>s.toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g,'');
    const matches=computed(()=>sectionCatalog.filter(r=>norm([r.sku,r.name,r.source].join(' ')).includes(norm(query.value))));
    function lookup(code){
      if(reader.value.open)reader.value.close();
      query.value=code;
      if(!catalog.value.open)catalog.value.showModal();
      catalog.value.scrollTop=0;
      queryBox.value.select();
    }
    function enlarge(data){scale.value=100;zoom.value=data;reader.value.showModal()}
    function sizes(it){
      const result=new Map();
      for(const c of it.geometry.cells||[])for(const p of c.parts?.length?c.parts:[c]){
        const g=p.glass;if(!g?.w||!g.h)continue;
        const key=g.w+' × '+g.h;
        result.set(key,(result.get(key)||0)+1);
      }
      return [...result].map(([s,q])=>s+(q>1?' ('+q+' шт.)':'')).join(' · ');
    }
    const r0 = (v) => Math.round(v);
    function rows(it) {
      return (it.geometry.cells || []).filter((c) => c.type !== 'void').map((c, i) => {
        const parts = (c.parts || []).map((p) => p.glass).filter(Boolean);
        const gl = parts.length ? parts : c.glass ? [c.glass] : [];
        return { n: i + 1, type: SASH_TYPES[c.type] || (c.type === 'fixed' ? 'Глухая часть' : c.type), cell: r0(c.w) + ' × ' + r0(c.h),
          sash: c.sash ? r0(c.sash.w) + ' × ' + r0(c.sash.h) : '—',
          glass: [...new Set(gl.map((g) => g.formula || g.name))].join(', ') || '—', gsize: gl.map((g) => g.w + ' × ' + g.h).join(', ') || '—',
          kg: (c.parts || []).some((p) => p.kg) ? (c.parts || []).map((p) => kg(p.kg || 0)).join(', ') : '—' };
      });
    }
    const kg3 = (v) => String(Math.round(v * 1000) / 1000).replace('.', ',');
    const kg = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
    const kgAll = computed(() => (d.value?.items || []).reduce((a, it) => a + (+it.weight || 0) * (+it.quantity || 1), 0));
    const qtyAll = computed(() => (d.value?.items || []).reduce((a, it) => a + (+it.quantity || 1), 0));
    /** Площадь изделия, м²: из расчёта, у старых снимков — по габариту. */
    const areaOf = (it) => +it.area || ((+it.geometry?.width || 0) * (+it.geometry?.height || 0)) / 1e6;
    const areaAll = computed(() => (d.value?.items || []).reduce((a, it) => a + areaOf(it) * (+it.quantity || 1), 0));
    const m2 = (v) => (Math.round(v * 1000) / 1000).toFixed(3).replace('.', ',');
    /** Профили всех изделий без повторов: у каждого — в каких изделиях (по номерам) он стоит. */
    const allProfiles = computed(() => {
      const m = new Map();
      (d.value?.items || []).forEach((it, i) => (it.profiles || []).forEach((p) => {
        if (!m.has(p.sku)) m.set(p.sku, { ...p, items: [] });
        m.get(p.sku).items.push(i + 1);
      }));
      return [...m.values()];
    });
    const memo=new Map();
    const section=sku=>{if(!memo.has(sku))memo.set(sku,materialPhoto(sku,true).src||'');return memo.get(sku)};
    const img = (sku, big) => (section(sku).startsWith('data:')?section(sku):'') || (thermo.value && tinted.value.has(sku) ? ALU_T_DIR : ALU_DIR) + encodeURIComponent(sku) + '.png';
    /** Есть ли среди профилей чертежа рисунки с выделенным термомостом (тогда показываем галочку и пояснение). */
    const hasThermo = computed(() => allProfiles.value.some((p) => tinted.value.has(p.sku)));
    const hasImg = (sku) => section(sku).startsWith('data:') || !known.value || known.value.has(sku);
    onMounted(async () => {
      try { d.value = JSON.parse(localStorage.getItem(draftScope(draftAuth.user)('drawing.draft'))); } catch { /* приватный режим */ }
      if (!d.value?.items?.length) { d.value = null; error.value = 'Нет изделия для чертежа — откройте чертёж из быстрого расчёта'; return; }
      if(d.value.orderId){
        try{
          const {data}=await api.orderMaterials(d.value.orderId);
          for(const it of d.value.items){
            const meta=data.drawing?.[it.calcId];
            if(meta){it.profiles=meta.profiles;it.hardware=meta.hardware;}
          }
        }catch{error.value='Не удалось загрузить сечения заказа. Обновите страницу перед печатью.';}
      }
      const n = d.value.items.length;
      mode.value = n > 1 ? 'compact' : 'full';
      cols.value = 2;
      document.title = 'Чертёж — ' + (n > 1 ? n + ' изделий' : d.value.items[0].name);
      fetch(ALU_T_DIR + 'index.json').then((r) => (r.ok ? r.json() : null)).then((a) => { if (Array.isArray(a)) tinted.value = new Set(a); }).catch(() => {});
      fetch(ALU_DIR + 'index.json').then((r) => (r.ok ? r.json() : null)).then((a) => { if (Array.isArray(a)) known.value = new Set(a); }).catch(() => {});
      try { company.value = (await api.kpDraft(false)).data?.company?.company_name || ''; } catch { /* шапка без названия фирмы */ }
    });
    return { sectionInfo,sectionDetails,sectionCatalog,referenceImage,catalog,query,queryBox,matches,lookup,reader,scale,enlarge,sizes,d, workOrderLink, calcLink, error, company, both, table, sections, zoom, thermo, tinted, hasThermo, kg, kg3, kgAll, mode, cols, rows, qtyAll, areaOf, areaAll, m2, allProfiles, img, hasImg, date, print: () => window.print() };
  },
};
