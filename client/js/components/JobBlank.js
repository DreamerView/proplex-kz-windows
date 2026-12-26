import { computed } from 'vue';
import { num, date } from '../format.js';
import { cartRanges } from '../productionCarts.js';
import WindowDrawing from './WindowDrawing.js';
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
  components: { WindowDrawing },
  props: {
    job: { type: Object, required: true },
    sheets: { type: Object, required: true },
    cartPlan: { type: Object, default: null },
  },
  template: `
    <div class="jb-list">
      <article v-for="(s, i) in pages" :key="s.p.mark" class="jb">
        <header class="jb__head">
          <div>
            <h3 class="jb__title">Задание в цех</h3>
            <div class="jb__no">Заказ №: <b>{{ s.p.order_number }}</b>, изделие «<b>{{ s.pos }}</b>» <span v-if="job.number" class="jb__job">задание {{ job.number }}</span></div>
          </div>
          <div class="jb__when">{{ printed }}<br><small>лист {{ i + 1 }} из {{ pages.length }} · изделий {{ s.p.qty }}, контуров {{ s.frames * s.p.qty }}</small></div>
        </header>

        <dl class="jb__box jb__order">
          <dt>Срок изготовления</dt><dd><b>{{ job.due_date ? date(job.due_date) : '—' }}</b></dd>
          <dt>Заказчик</dt><dd><b>{{ s.p.client || '—' }}</b><template v-if="s.p.phone"> · {{ s.p.phone }}</template><template v-if="s.p.address"> · {{ s.p.address }}</template></dd>
          <template v-if="s.carts.length"><dt>Тележки (план)</dt><dd><span v-for="r in s.carts" :key="r.name" class="prod-blank-cart">{{r.name}} <b>{{r.text}}</b></span> <small>· {{job.number}}</small></dd></template>
          <dt>Комментарий</dt><dd>{{ s.p.order_notes || job.notes || '—' }}<template v-if="s.p.packing"> · <b>{{ s.p.packing }}</b></template></dd>
        </dl>

        <div class="jb__top">
          <dl class="jb__box jb__props">
            <dt>Изделие</dt><dd><b>{{ s.p.mark }}</b> · {{ s.p.name }}</dd>
            <dt>Вид изделия</dt><dd>{{ s.kind }}</dd>
            <dt>Размер</dt><dd><b>{{ s.p.geometry.width }} × {{ s.p.geometry.height }}</b> мм</dd>
            <dt>Профиль</dt><dd>{{ s.p.description.system || s.p.system || '—' }}</dd>
            <dt>Цвет</dt><dd>{{ [s.p.description.color, s.p.description.lam].filter(Boolean).join(' · ') || '—' }}</dd>
            <template v-if="s.p.description.glass"><dt>Заполнение</dt><dd>{{ s.p.description.glass }}</dd></template>
            <dt>Фурнитура</dt><dd>{{ s.p.description.hardware || '—' }}</dd>
            <template v-if="s.p.description.extras"><dt>Дополнит.</dt><dd>{{ s.p.description.extras }}</dd></template>
            <dt>Количество</dt><dd><b>{{ s.p.qty }}</b> шт</dd>
            <dt>Площадь</dt><dd><b>{{ num(s.p.area, 2) }}</b> м²<template v-if="s.p.qty > 1"> × {{ s.p.qty }} = {{ num(s.p.area * s.p.qty, 2) }} м²</template></dd>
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
                <td><b>{{ r.n * s.p.qty }}</b></td><td>{{ r.o }}</td><td v-if="s.rows.radius">{{ r.r ? num(r.r) : '' }}</td>
                <template v-if="s.rows.rf"><td class="jb-t__rf jb-t__rf--a"><b>{{ r.rf ? num(r.rf.len, r.rf.len % 1 ? 1 : 0) : '' }}</b></td><td class="jb-t__rf l" :title="r.rf ? r.rf.sku : ''">{{ r.rf ? rfCode(r.rf) : '' }}</td></template>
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
                  <td><b>{{ r.n * s.p.qty }}</b></td><td>{{ deg(r.a1) }}</td><td>{{ deg(r.a2) }}</td>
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
                  <td class="l w" :title="f.t">{{ f.t }}</td><td><b class="jb-t__len">{{ num(f.w) }}</b></td><td><b class="jb-t__len">{{ num(f.h) }}</b></td><td><b>{{ f.n * s.p.qty }}</b></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <footer class="jb__foot">
          <span>Общее количество изделий: <b>{{ total.qty }}</b></span>
          <span>Общая площадь изделий: <b>{{ num(total.area, 2) }}</b> м²</span>
          <span class="jb__sign">Принял: ______________</span>
        </footer>
      </article>
    </div>`,
  setup(props) {
    const printed = new Date().toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const pages = computed(() => (props.sheets.products || []).map((p) => {
      // Заполнение: одинаковые стеклопакеты и панели — одной строкой
      const fills = new Map();
      for (const f of p.fills || []) {
        const t = f.kind === 'panel' ? f.name : f.formula, k = [t, f.w, f.h].join('|');
        const r = fills.get(k) || { t, w: f.w, h: f.h, n: 0 };
        r.n++;
        fills.set(k, r);
      }
      const g = p.geometry || {};
      const open = p.description?.opening;
      // Замечания о ценах цеху не нужны — на листе только то, что касается изготовления
      const warn = (p.warnings || []).filter((w) => !/цен[аыу]? |₸/i.test(w));
      const carts=cartRanges(props.cartPlan,p.mark).map(r=>({...r,text:r.text.length>80?r.text.slice(0,77).replace(/,[^,]*$/,'')+' … см. карту':r.text}));
      return { p, carts, rows: blankRows(p), fills: [...fills.values()], warn, frames: (g.frames || []).length || 1,
        pos: String(p.mark).split('/').pop(), kind: (KIND[g.kind] || 'Изделие') + (open ? ' · ' + open : '') };
    }));
    const total = computed(() => (props.sheets.products || []).reduce((a, p) => ({ qty: a.qty + (+p.qty || 0), area: a.area + (+p.area || 0) * (+p.qty || 0) }), { qty: 0, area: 0 }));
    return { pages, total, printed, num, date, deg, rfCode };
  },
};

