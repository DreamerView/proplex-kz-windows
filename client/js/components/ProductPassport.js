import {computed,onUnmounted,ref} from 'vue';
import WindowDrawing from './WindowDrawing.js';
import {passport} from '../productPassport.js';

export default {
 name:'ProductPassport',components:{WindowDrawing},
 props:{result:Object,title:String,order:String,allowed:Boolean,disabled:Boolean},
 setup(p){
   const source=ref(null),show=ref(false);
   let clean=null;
   const data=computed(()=>passport(p.result,p.allowed,show.value));
   const fmt=(v,n=2)=>v==null||!Number.isFinite(+v)?'—':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:n});
   const stamp=new Date().toLocaleDateString('ru-RU');
   function printCard(){
     if(!source.value||p.disabled||document.body.classList.contains('print-blank'))return;
     const holder=document.createElement('div');
     holder.className='blank-print pp-paper';
     holder.appendChild(source.value.cloneNode(true));
     document.body.appendChild(holder);
     document.body.classList.add('print-blank');
     // На iPad и Android print() не ждёт окна печати: копию убираем по «afterprint», а не сразу
     clean=()=>{ clean=null;holder.remove();document.body.classList.remove('print-blank');window.removeEventListener('afterprint',end) };
     const end=()=>clean?.();
     window.addEventListener('afterprint',end);
     setTimeout(()=>{ if(holder.isConnected)end() },60000);
     window.print();
   }
   onUnmounted(()=>clean?.());
   return {source,show,data,fmt,stamp,printCard};
 },
 template:`
 <div class="pp-shell">
   <div class="wb-tools no-print">
     <button type="button" class="btn btn--sm" :disabled="disabled" @click="printCard">Печать паспорта / PDF</button>
     <label class="check" v-if="allowed"><input type="checkbox" v-model="show"> Включить себестоимость</label>
     <small v-if="disabled">Дождитесь актуального расчёта</small>
     <small v-else>{{data.money?'Внутренний документ с ценами':'Версия для цеха без цен'}}</small>
   </div>
   <article ref="source" class="pp-sheet" v-if="!disabled">
     <header><div><b>ПРОИЗВОДСТВЕННЫЙ ПАСПОРТ</b><h2>{{title||result.system.name}}</h2></div>
       <div>{{order?'Заказ № '+order:'Текущий расчёт'}}<br>{{stamp}} · {{result.totals.quantity}} шт.</div></header>
     <div class="pp-top">
       <div class="pp-drawing"><window-drawing :geometry="result.geometry" sheet big-dims hide-edge-axes/></div>
       <div>
         <h3>{{result.geometry.width}} × {{result.geometry.height}} мм · {{fmt(result.totals.area_m2,3)}} м²</h3>
         <p>{{result.description?.system||result.system.name}}</p>
         <p>{{[result.description?.color,result.description?.lam].filter(Boolean).join(' · ')}}</p>
         <p>{{result.description?.opening}} {{result.description?.hardware}}</p>
         <p>Масса изделия ≈ {{fmt(result.totals.weight_kg)}} кг</p>
         <p v-if="data.money"><b>Себестоимость одного изделия {{fmt(data.money.each)}} {{data.money.unit}}</b><br>На позицию {{fmt(data.money.total)}} {{data.money.unit}}
           <strong v-if="data.incomplete"> · есть непроверенные цены</strong></p>
         <p>Количество деталей и размеры приведены на одно изделие. Размеры в мм.</p>
       </div>
     </div>
     <div v-if="data.stops.length||data.notes.length||data.hidden" class="pp-notes">
       <p v-for="t in data.stops"><strong>СТОП · {{t}}</strong></p>
       <p v-for="t in data.notes">• {{t}}</p>
       <p v-if="data.hidden">Скрыты замечания по ценам · {{data.hidden}}</p>
     </div>
     <h3>Нагрузки · предварительная проверка</h3>
     <p v-if="data.loads.length">Ветер {{fmt(data.wind.pressure)}} Па · {{data.wind.source}} · предел L/{{data.wind.divisor}}</p>
     <p v-if="data.outside">Вне расчёта ветра · {{data.outside}}. Проверьте отдельно.</p>
     <p v-if="!data.loads.length&&!data.outside">Ветровой расчёт элементов отсутствует.</p>
     <table v-if="data.loads.length"><thead><tr><th>Элемент</th><th>Пролёт / полоса</th><th>J, см⁴</th><th>Нужно J</th><th>Прогиб / предел</th></tr></thead>
       <tbody><tr v-for="b in data.loads"><td>№{{b.no}} · {{b.sku}}</td><td>{{fmt(b.len)}} / {{fmt(b.strip)}}</td>
       <td>{{fmt(b.j,3)}} {{['analog','box'].includes(b.source)?'≈':''}}</td><td>{{fmt(b.test?.need,3)}}</td>
       <td :class="{'pp-bad':b.test?.ratio>1}">{{b.test?fmt(b.test.deflection)+' / '+fmt(b.test.limit):'Нет оценки'}}</td></tr></tbody></table>
     <table v-if="data.leaves.length"><thead><tr><th>Створка</th><th>Фурнитура</th><th>Масса, кг</th><th>Предел системы / фурнитуры, кг</th></tr></thead>
       <tbody><tr v-for="r in data.leaves"><td>№{{r.n}} · {{r.w}} × {{r.h}}</td><td>{{r.hardware||'—'}}</td><td>{{fmt(r.kg)}}</td><td>{{fmt(r.system_kg||null)}} / {{fmt(r.hardware_kg||null)}}</td></tr></tbody></table>
     <table v-if="data.inserts.length"><thead><tr><th>Армирование</th><th>Вкладыш</th><th>J / нужно, см⁴</th><th>Проверка</th></tr></thead>
       <tbody><tr v-for="a in data.inserts"><td>{{a.label}}</td><td>{{a.sku}} {{fmt(a.length)}}</td><td>{{a.derived?'≈ ':''}}{{fmt(a.j,3)}} / {{fmt(a.need||null,3)}}</td><td :class="{'pp-bad':a.state==='error'}">{{a.text}}</td></tr></tbody></table>
     <h3 v-if="data.glass.length">Заполнения</h3>
     <table v-if="data.glass.length"><thead><tr><th>Поле</th><th>Формула / панель</th><th>Размер</th><th>Толщина</th></tr></thead>
       <tbody><tr v-for="g in data.glass"><td>{{g.field}}</td><td>{{g.formula||g.name}} {{g.shape_note}}</td><td>{{g.w}} × {{g.h}}</td><td>{{fmt(g.thickness)}}</td></tr></tbody></table>
     <h3>Детали раскроя</h3>
     <table><thead><tr><th>Артикул</th><th>Деталь</th><th>Длина</th><th>Торцы</th><th>Шт.</th></tr></thead>
       <tbody v-for="a in data.cuts"><tr v-if="!a.rows.length"><td>{{a.sku}}</td><td colspan="4">См. отдельную карту раскроя</td></tr>
         <tr v-for="r in a.rows"><td>{{a.sku}}</td><td>{{r.label||a.name}}</td><td>{{fmt(r.len,3)}}</td><td>{{r.angle??'—'}}</td><td>{{r.n}}</td></tr></tbody></table>
     <h3>Спецификация · {{data.parts.length}} поз.</h3>
     <table><thead><tr><th>Артикул</th><th>Наименование</th><th>Нетто</th><th>Расход</th><th v-if="data.money">Сумма, {{data.money.unit}}</th></tr></thead>
       <tbody><tr v-for="b in data.parts"><td>{{b.sku||'—'}}</td><td><small>{{b.group}} · </small>{{b.name}}</td><td>{{fmt(b.net,3)}}</td><td>{{fmt(b.qty,3)}} {{b.unit}}</td><td v-if="data.money">{{fmt(b.amount)}}{{b.missing?' *':''}}</td></tr></tbody></table>
     <footer>Технолог __________________　 ОТК __________________　 Дата ____________</footer>
   </article>
 </div>`
};
