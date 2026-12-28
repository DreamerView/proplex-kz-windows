import { computed, ref } from 'vue';
import { num, date } from '../format.js';
import { cartRanges } from '../productionCarts.js';
import WindowDrawing from './WindowDrawing.js';
import Barcode from './Barcode.js';
import FlashingSheet from './FlashingSheet.js';
import {shopFills,shopPages,markSheets,partGroups,assemblySheet,hasInstanceCodes} from '../workshop.js';
import { blankRows, deg, rfCode } from '../jobBlank.js';

/**
 * Бланк «Задание в цех» — один лист A4 на изделие, как на бланках цеха: шапка (заказ, срок, заказчик, комментарий),
 * свойства изделия с эскизом и всеми размерами, таблица «Профиль» с армированием в той же строке, «Штапик» и
 * заполнение, итог по заданию. Одинаковые отрезки — одной строкой с количеством. Колонки армирования и радиуса есть
 * только там, где они заполнены (у алюминия армирования нет). Данные — те же, что у остальных документов задания.
 */
const KIND = { window: 'Окно', door: 'Дверь', facade: 'Витраж', partition: 'Перегородка' };
export default {
  name: 'JobBlank',
  components: { WindowDrawing, Barcode, FlashingSheet },
  props: {
    job: { type: Object, required: true },
    sheets: { type: Object, required: true },
    cartPlan: { type: Object, default: null },
  },
  template: `
    <div class="jb-list" :class="{'jb-dense':compact}">
      <div class="no-print jb-controls" v-if="job.id">
        <label class="check check--sm"><input type="checkbox" v-model="compact"> Компактный А4</label>
        <label class="check check--sm"><input type="checkbox" v-model="marking" @change="assembly=false;summary=false"> Ведомость маркировки</label>
        <label class="check check--sm"><input type="checkbox" v-model="assembly" @change="marking=false;summary=false"> Карта сборки</label>
        <label class="check check--sm"><input type="checkbox" v-model="summary" @change="marking=false;assembly=false"> Сводка А4</label>
        <template v-if="marking||assembly||summary">
          <select v-if="marking" v-model="kind" aria-label="Вид деталей"><option value="">Все детали</option><option v-for="(label,k) in partGroups" :key="k" :value="k">{{label}}</option></select>
          <select v-model="only" @change="instance=''" aria-label="Позиция задания"><option value="">Все изделия</option><option v-for="p in sheets.products" :key="p.mark" :value="p.mark">{{p.mark}} · {{p.name}}</option></select>
          <select v-if="!summary&&copies.length>1" v-model="instance" aria-label="Экземпляр в печать"><option value="">Все экземпляры</option><option v-for="x in copies" :key="x" :value="String(x)">{{x}}</option></select>
          <small v-if="summary">Количество на весь тираж позиции · размеры в мм</small>
          <small v-else-if="assembly">Карт · {{maps.length}}</small>
          <small v-else>В печать · {{markedCount}} шт. по выбранным фильтрам</small>
        </template>
        <template v-else>
        <label class="check check--sm"><input type="checkbox" v-model="separate"> По экземплярам со штрихкодом</label>
        <small>Бланков · {{pages.length}}. Для позиций без номеров экземпляров сохраняется общий бланк.</small>
        </template>
      </div>
      <template v-if="summary&&job.id">
        <section class="jb-summary" v-for="s in positions.filter(x=>!only||x.p.mark===only)" :key="s.p.mark">
          <header><b>{{job.number}} · {{s.p.mark}} · {{s.p.name}} × {{s.p.qty}} шт.</b> · {{s.p.system}} · {{s.p.geometry?.width}}×{{s.p.geometry?.height}} мм · {{s.p.description?.color}} {{s.p.description?.lam}} · {{s.kind}}</header>
          <div class="jb-summary__body">
            <div>
              <window-drawing v-if="s.p.geometry?.cells?.length" :geometry="s.p.geometry" sheet big-dims hide-edge-axes/>
              <b v-else>Чертёж отсутствует</b>
              <div v-if="s.p.weight">Масса 1 шт. · {{num(s.p.weight,1)}} кг</div>
              <div v-for="f in s.fills">{{f.t}} · <b>{{f.w}}×{{f.h}} × {{f.n*s.p.qty}}</b></div>
            </div>
            <div>
              <table class="jb-t">
                <thead><tr><th>Артикул</th><th>Длина</th><th>Углы</th><th>Шт.</th><th>Армирование / мм</th></tr></thead>
                <tbody><tr v-for="r in [...s.rows.prof,...s.rows.bead]">
                  <td>{{r.sku||'—'}} {{r.o}}</td><td>{{r.len}} <small v-if="r.r">R{{r.r}}</small></td>
                  <td>{{r.a1}} / {{r.a2}}</td><td>{{r.n*s.p.qty}}</td><td>{{r.rf?r.rf.sku+' / '+r.rf.len:'—'}}</td>
                </tr></tbody>
              </table>
              <div v-for="t in s.carts">{{t.text}}</div>
            </div>
          </div>
          <b>Комплектация на {{s.p.qty}} шт. · общие позиции см. в ведомости задания</b>
          <div class="jb-summary__kit"><div v-for="a in s.p.shop_kit"><b>{{a.sku||'Без артикула'}}</b> {{a.name}} · {{+a.qty.toFixed(3)}} {{a.unit}}</div></div>
          <div v-for="w in s.warn">⚠ {{w}}</div>
          <footer>Сборка ______________　 ОТК ______________　 {{printed}}</footer>
        </section>
      </template>
      <template v-else-if="assembly&&job.id">
        <p v-if="!maps.length" role="status">Нет деталей для карты сборки.</p>
        <article v-for="(m,i) in maps" :key="m.code||m.p.mark" class="jb jb-marks jb-assembly">
          <header class="jb__head">
            <div><h3 class="jb__title">Карта сборки · {{m.mark}}</h3>
              <div>Задание {{job.number}} · заказ {{m.p.order_number}} · {{m.p.name}} · {{m.qty}} шт.</div>
              <b>{{m.p.description?.system||m.p.system}} · {{m.p.geometry?.width}} × {{m.p.geometry?.height}} мм</b>
              <span> {{m.p.description?.color}} {{m.p.description?.lam}}</span>
            </div>
            <barcode v-if="m.code" :value="m.code" :module="0.28" :height="7"/>
            <small>{{i+1}} / {{maps.length}}</small>
          </header>
          <strong v-if="!m.ready">Общая карта без кодов. Состав на одно изделие.</strong>
          <ul v-if="m.warn.length" class="warnings jb__warn"><li v-for="w in m.warn">{{w}}</li></ul>
          <div class="jb-assembly__plan">
            <div v-if="m.p.geometry?.cells?.length" class="jb__dwg"><window-drawing :geometry="m.p.geometry" :assembly-tags="m.tags" sheet big-dims hide-edge-axes/></div>
            <div>
              <b>Заполнения · вид изнутри</b>
              <p v-if="m.unmatched" class="is-bad">Проверьте привязку к чертежу. У неоднозначных полей номер скрыт.</p>
              <div v-for="f in m.panes" :key="f.tag" class="jb-assembly__row">
                <b>{{f.tag}} · {{f.field}} · {{f.size}} мм</b> {{f.label}}<br><small>{{f.code||'Без этикетки'}} {{f.sku}}</small>
              </div>
              <div v-for="s in m.hardware" :key="s.n" class="jb-assembly__row">
                <b>{{s.door?'Д':'С'}}{{s.n}} · {{s.label}} · {{s.w}} × {{s.h}} мм</b> {{s.hardware}}
                <div v-for="a in s.list" :key="a.mount">{{a.mount}} · {{a.parts}}</div>
              </div>
            </div>
          </div>
          <div v-if="m.profiles.length" class="jb__scroll">
            <table class="jb-t">
              <thead><tr><th>Код · {{m.mark}}</th><th>Артикул</th><th>Деталь</th><th>мм</th><th>Торцы</th><th>Тележка</th><th>ОТК</th></tr></thead>
              <tbody><tr v-for="a in m.profiles" :key="a.i"><td><b>{{a.code||'—'}}</b></td><td>{{a.sku}}</td>
                <td class="l w">{{a.label||partGroups[a.group]}}<small v-if="a.rf"> · арм. {{a.rf.sku}} / {{a.rf.len}} мм</small></td>
                <td>{{a.size}}</td><td>{{a.angle}}</td><td>{{a.cart||'—'}}</td><td>□</td></tr></tbody>
            </table>
          </div>
          <footer class="jb__foot"><span>□ Каркас　□ Фурнитура　□ Заполнение</span><span>ОТК ____________</span></footer>
        </article>
      </template>
      <template v-else-if="marking&&job.id">
        <p v-if="!marked.length" role="status">По выбранным фильтрам деталей нет.</p>
        <article v-for="(m,i) in marked" :key="m.code||m.p.mark" class="jb jb-marks">
          <header class="jb__head">
            <div><h3 class="jb__title">Маркировка · {{partGroups[kind]||'Все детали'}}</h3>
              <div>Задание {{job.number}} · заказ {{m.p.order_number}} · <b>{{m.mark}}</b> · {{m.p.name}}</div>
              <small>{{m.p.description?.system||m.p.system}} · {{m.p.description?.color}} {{m.p.description?.lam}}</small>
            </div>
            <barcode v-if="m.code" :value="m.code" :module="0.28" :height="7"/>
            <b>{{m.rows.length*m.qty}} шт. · {{i+1}} / {{marked.length}}</b>
          </header>
          <strong v-if="!m.ready">Нет однозначных номеров экземпляров. Количество на {{m.qty}} шт., коды не присвоены.</strong>
          <div class="jb__scroll">
            <table class="jb-t">
              <thead><tr><th>Код этикетки</th><th>Артикул</th><th>Деталь · {{m.mark}}</th><th>Размер, мм</th><th>Торцы / яч.</th><th>Тележка</th><th>Шт.</th><th>ОТК</th></tr></thead>
              <tbody><tr v-for="a in m.rows" :key="a.prefix+a.i">
                <td class="l"><b>{{a.code||'—'}}</b></td><td class="l">{{a.sku||'—'}}</td>
                <td class="l w">{{a.label||partGroups[a.group]}}<small v-if="a.rf"> · арм. {{a.rf.sku}} / {{a.rf.len}} мм</small></td>
                <td><b>{{a.size}}</b></td><td>{{a.angle||a.cell||'—'}}</td><td>{{a.cart||'—'}}</td><td>{{m.qty}}</td><td>□</td>
              </tr></tbody>
            </table>
          </div>
          <footer class="jb__foot"><span>P · отрезок　G · заполнение　W · изделие</span><span>Проверил ____________</span></footer>
        </article>
      </template>
      <template v-else>
      <article v-for="(s, i) in pages" :key="s.key" class="jb">
        <header class="jb__head">
          <div>
            <h3 class="jb__title">Задание в цех</h3>
            <div class="jb__no">Заказ №: <b>{{ s.p.order_number }}</b>, изделие «<b>{{ s.pos }}</b>» <span v-if="job.number" class="jb__job">задание {{ job.number }}</span></div>
          </div>
          <barcode v-if="job.id && s.code" :value="s.code" :module="0.28" :height="7"/>
          <div class="jb__when">{{ printed }}<br><small>лист {{ i + 1 }} из {{ pages.length }} · изделий {{ s.qty }}, контуров {{ s.frames * s.qty }}</small></div>
        </header>

        <dl class="jb__box jb__order">
          <dt>Срок изготовления</dt><dd><b>{{ job.due_date ? date(job.due_date) : '—' }}</b></dd>
          <template v-if="!compact"><dt>Заказчик</dt><dd><b>{{ s.p.client || '—' }}</b><template v-if="s.p.phone"> · {{ s.p.phone }}</template><template v-if="s.p.address"> · {{ s.p.address }}</template></dd></template>
          <template v-if="s.carts.length"><dt>Тележки (план)</dt><dd><span v-for="r in s.carts" :key="r.name" class="prod-blank-cart">{{r.name}} <b>{{r.text}}</b></span> <small>· {{job.number}}</small></dd></template>
          <dt>Комментарий</dt><dd>{{ s.p.order_notes || job.notes || '—' }}<template v-if="s.p.packing"> · <b>{{ s.p.packing }}</b></template></dd>
        </dl>

        <div class="jb__top">
          <dl class="jb__box jb__props">
            <dt>Изделие</dt><dd><b>{{ s.instance||s.p.mark }}</b><span v-if="s.index && s.p.qty>1"> · экз. {{s.index}} из {{s.p.qty}}</span> · {{ s.p.name }}</dd>
            <dt>Вид изделия</dt><dd>{{ s.kind }}</dd>
            <dt>Размер</dt><dd><b>{{ s.p.geometry.width }} × {{ s.p.geometry.height }}</b> мм</dd>
            <dt>Профиль</dt><dd>{{ s.p.description.system || s.p.system || '—' }}</dd>
            <dt>Цвет</dt><dd>{{ [s.p.description.color, s.p.description.lam].filter(Boolean).join(' · ') || '—' }}</dd>
            <template v-if="s.p.description.glass"><dt>Заполнение</dt><dd>{{ s.p.description.glass }}</dd></template>
            <dt>Фурнитура</dt><dd>{{ s.p.description.hardware || '—' }}</dd>
            <template v-if="s.p.description.extras"><dt>Дополнит.</dt><dd>{{ s.p.description.extras }}</dd></template>
            <dt>Количество</dt><dd><b>{{ s.qty }}</b> шт</dd>
            <dt>Площадь</dt><dd><b>{{ num(s.p.area, 2) }}</b> м²<template v-if="s.qty > 1"> × {{ s.qty }} = {{ num(s.p.area * s.qty, 2) }} м²</template></dd>
          </dl>
          <div class="jb__dwg"><window-drawing :geometry="s.p.geometry" big-dims more-dims hide-edge-axes/></div>
        </div>
        <ul v-if="s.warn.length" class="warnings jb__warn"><li v-for="w in s.warn" :key="w">⚠ {{ w }}</li></ul>

        <div v-if="s.rows.prof.length" class="jb__scroll">
          <table class="jb-t">
            <thead>
              <tr class="jb-t__cap"><th :colspan="s.rows.radius ? 8 : 7">Профиль</th><th v-if="s.rows.rf" colspan="2" class="jb-t__rf jb-t__rf--a">Армирование</th></tr>
              <tr><th>Артикул</th><th>Материал</th><th>Размер</th><th>Угол 1</th><th>Угол 2</th><th>Кол-во</th><th>Ориент.</th><th v-if="s.rows.radius">Радиус</th>
                <template v-if="s.rows.rf"><th class="jb-t__rf jb-t__rf--a">Разм. арм.</th><th class="jb-t__rf">Артикул арм.</th></template></tr>
            </thead>
            <tbody>
              <tr v-for="(r, j) in s.rows.prof" :key="j" :class="{ 'jb-t__only': r.only }">
                <td class="l"><b>{{ r.sku }}</b></td><td class="l w" :title="r.name">{{ r.name }}</td>
                <td><b class="jb-t__len">{{ r.len != null ? num(r.len, r.len % 1 ? 1 : 0) : '' }}</b></td>
                <td>{{ r.a1 !== '' ? deg(r.a1) : '' }}</td><td>{{ r.a2 !== '' ? deg(r.a2) : '' }}</td>
                <td><b>{{ r.n * s.qty }}</b></td><td>{{ r.o }}</td><td v-if="s.rows.radius">{{ r.r ? num(r.r) : '' }}</td>
                <template v-if="s.rows.rf"><td class="jb-t__rf jb-t__rf--a"><b>{{ r.rf ? num(r.rf.len, r.rf.len % 1 ? 1 : 0) : '' }}</b></td><td class="jb-t__rf l" :title="r.rf ? r.rf.sku : ''">{{ r.rf ? (compact && r.rf.sku || rfCode(r.rf)) : '' }}</td></template>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="s.rows.bead.length || s.fills.length" class="jb__pair">
          <div v-if="s.rows.bead.length" class="jb__scroll">
            <table class="jb-t">
              <thead>
                <tr class="jb-t__cap"><th colspan="6">Штапик</th></tr>
                <tr><th>Артикул</th><th>Материал</th><th>Размер</th><th>Кол-во</th><th>Угол 1</th><th>Угол 2</th></tr>
              </thead>
              <tbody>
                <tr v-for="(r, j) in s.rows.bead" :key="j">
                  <td class="l"><b>{{ r.sku }}</b></td><td class="l w" :title="r.name">{{ r.name }}</td><td><b class="jb-t__len">{{ num(r.len, r.len % 1 ? 1 : 0) }}</b></td>
                  <td><b>{{ r.n * s.qty }}</b></td><td>{{ deg(r.a1) }}</td><td>{{ deg(r.a2) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="s.fills.length" class="jb__scroll">
            <table class="jb-t">
              <thead>
                <tr class="jb-t__cap"><th colspan="4">Заполнение</th></tr>
                <tr><th>Формула</th><th>Ширина</th><th>Высота</th><th>Кол-во</th></tr>
              </thead>
              <tbody>
                <tr v-for="(f, j) in s.fills" :key="j">
                  <td class="l w" :title="f.t">{{ f.t }}<small v-if="f.cells.length"> · яч. {{f.cells.join(', ')}}</small></td><td><b class="jb-t__len">{{ num(f.w) }}</b></td><td><b class="jb-t__len">{{ num(f.h) }}</b></td><td><b>{{ f.n * s.qty }}</b></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <flashing-sheet :items="s.p.geometry?.flashings" :qty="+s.qty || 1"/>

        <footer class="jb__foot">
          <span>Общее количество изделий: <b>{{ total.qty }}</b></span>
          <span>Общая площадь изделий: <b>{{ num(total.area, 2) }}</b> м²</span>
          <span class="jb__sign">Принял: ______________</span>
        </footer>
      </article>
      </template>
    </div>`,
  setup(props) {
    const printed = new Date().toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const compact=ref(false),separate=ref(false),marking=ref(false),kind=ref(''),only=ref('');
    const summary=ref(false),assembly=ref(false),instance=ref('');
    const copies=computed(()=>{
      const p=only.value&&props.sheets.products?.find(p=>p.mark===only.value);
      return p&&hasInstanceCodes(p,props.job.id)?p.instances:[];
    });
    const maps=computed(()=>assembly.value?markSheets(props.sheets.products||[],props.job.id,props.cartPlan,'',only.value,instance.value).map(assemblySheet):[]);
    const marked=computed(()=>marking.value?markSheets(props.sheets.products||[],props.job.id,props.cartPlan,kind.value,only.value,instance.value):[]);
    const markedCount=computed(()=>marked.value.reduce((n,m)=>n+m.rows.length*m.qty,0));
    const pages=computed(()=>shopPages(positions.value,separate.value&&!!props.job.id));
    const positions = computed(() => (props.sheets.products || []).map((p) => {
      // Заполнение: одинаковые стеклопакеты и панели — одной строкой
      const fills=shopFills(p.fills);
      const g = p.geometry || {};
      const open = p.description?.opening;
      // Замечания о ценах цеху не нужны — на листе только то, что касается изготовления
      const warn = (p.warnings || []).filter((w) => !/цен[аыу]? |₸/i.test(w));
      const carts=cartRanges(props.cartPlan,p.mark).map(r=>({...r,text:r.text.length>80?r.text.slice(0,77).replace(/,[^,]*$/,'')+' … см. карту':r.text}));
      return { p, carts, rows: blankRows(p), fills, warn, frames: (g.frames || []).length || 1,
        pos: String(p.mark).split('/').pop(), kind: (KIND[g.kind] || 'Изделие') + (open ? ' · ' + open : '') };
    }));
    const total = computed(() => (props.sheets.products || []).reduce((a, p) => ({ qty: a.qty + (+p.qty || 0), area: a.area + (+p.area || 0) * (+p.qty || 0) }), { qty: 0, area: 0 }));
    return { summary,positions,instance,copies,assembly,maps,marking,kind,only,partGroups,marked,markedCount,compact,separate,pages, total, printed, num, date, deg, rfCode };
  },
};

