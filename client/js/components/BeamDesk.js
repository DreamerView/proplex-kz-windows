import {computed} from 'vue';
import {transoms,transomTest,scalar,postReactions,supports} from '../engineering.js';
export default {
 props:['geometry','entries','fmt','loads','pressure','steel'],
 setup(p){
   const bars=computed(()=>transoms(p.geometry).map(b=>{
     const key='beam'+b.index;
     const d={offset:p.entries.offset,...p.entries[key]};
     return {...b,key,d,t:transomTest(b,d,p.steel)};
   }));
   const wind=computed(()=>p.loads.map(b=>{
      const pressure=scalar(p.pressure),force=pressure>0?pressure*b.strip*b.len/2e9:null;
      const key='windEnd'+b.no,d=p.entries[key]||{};
      const n=force==null?null:force*1000;
      return {...b,key,d,force,ends:supports(n,n,p.entries['support'+b.no],d.left,d.right)};
   }));
   function edit(b,f,event){(p.entries[b.key]??={})[f]=event.target.value}
   function usage(v){
     return v.ratio==null?v.status:p.fmt(v.ratio*100,2)+' %'+(v.ratio>1?' · превышение':'');
   }
   return {bars,wind,edit,usage,transfer:computed(()=>postReactions(p.geometry,bars.value))};
 },
 template:`
 <div class="wk">
  <h3>Действие ветра на опорные узлы</h3>
  <div v-if="wind.length" class="wb-scroll"><table><thead><tr><th>Элемент</th><th>Давление, Па</th><th>На опору, кН</th><th>Обе опоры, кН</th><th>Левая / верхняя, кН</th><th>Правая / нижняя, кН</th><th>Узел по проекту</th></tr></thead>
  <tbody><tr v-for="b in wind" :key="b.no"><td>№{{b.no}} {{b.sku}} · {{b.dir==='v'?'верт.':'гор.'}}</td><td>{{fmt(pressure==null?null:Number(String(pressure).replace(',','.')))}}</td><td>{{fmt(b.force,3)}}</td>
  <td><input inputmode="decimal" :aria-label="'Предел узла '+b.no" v-model="entries['support'+b.no]" placeholder="из проекта"></td><td v-for="(label,k) in {left:'Первая',right:'Вторая'}" :key="k" :class="{'wk-bad':b.ends[k].ratio>1}">
    <input inputmode="decimal" :aria-label="label+' опора от ветра '+b.no" :placeholder="entries['support'+b.no]||'кН'" :value="b.d[k]" @input="edit(b,k,$event)">
    <div>{{usage(b.ends[k])}}</div></td>
    <td><input style="width:10em" :aria-label="'Узел ветра '+b.no" :value="b.d.ref" placeholder="Артикул / лист" @input="edit(b,'ref',$event)"></td></tr></tbody></table></div>
  <p v-else>Нет элементов с определённой грузовой полосой.</p>
  <small>Для разных креплений укажите пределы отдельно. Пустое поле наследует общий предел для обеих опор. Давление меняется в разделе «Ветер и прогиб». Для двух опор реакция на каждом конце равна половине нагрузки на пролёт. Сравнивайте с сопротивлением всего узла в этом направлении для того же сочетания нагрузок.</small>
  <h3>Вес заполнений на горизонтальных элементах</h3>
  <p v-if="!bars.length">Нет горизонтальных пролётов. Для проверки добавьте горизонтальный импост или ригель.</p>
  <label v-if="bars.length">Общий отступ подкладок, мм <input v-model="entries.offset" inputmode="decimal" placeholder="по проекту"></label>
  <small v-if="bars.length">Значение в строке имеет приоритет над общим. Длина по модели предварительная.</small>
  <div v-for="b in bars" :key="b.key" class="wk-beam">
    <b>{{b.face?'Ригель':'Импост'}} №{{b.index}} · {{b.sku}} · Y {{fmt(b.y)}} мм · {{steel?'только стальной вкладыш':'алюминий'}}</b>
    <div v-for="(g,i) in b.lights" :key="i">{{g.name}} · {{fmt(g.w)}} мм · ≈ {{fmt(g.kg)}} кг</div>
    <p v-if="b.skipped" class="wk-bad">Исключено полей со сложным опиранием или створками — {{b.skipped}}. Автоматическая сумма недоступна.</p>
    <div class="wk-grid">
      <label v-for="(title,f) in {span:'Пролёт, мм',mass:'Вручную · одна нагрузка, кг',offset:'Отступ центров подкладок, мм',linear:'Масса профиля, кг/м',j:'J от веса, см⁴',limit:'Предел прогиба, мм',allow:'Общий предел на одну опору, кН',left:'Левая опора, кН',right:'Правая опора, кН'}" :key="f">{{title}}
        <input inputmode="decimal" :placeholder="f==='span'?String(b.L):f==='mass'?'по полям':f==='linear'?'0 без веса':(f==='left'||f==='right')&&b.d.allow?b.d.allow:'по проекту'" :value="b.d[f]" @input="edit(b,f,$event)">
      </label>
    </div>
    <label>Крепления по проекту <input style="width:16em" :aria-label="'Узел веса '+b.index" :value="b.d.ref" placeholder="Артикулы слева / справа, лист" @input="edit(b,'ref',$event)"></label>
    <small>Пустой предел слева или справа наследует общий для этого пролёта. Укажите сопротивление всего узла от вертикальной нагрузки.</small>
    <template v-if="b.t">
     <div>От левой опоры, мм · {{b.t.points.map(p=>fmt(p.x)).join(' / ')}}</div>
     <div class="wb-total"><b v-for="(side,k) in {left:'Слева',right:'Справа'}" :key="k" :class="{'wk-bad':b.t.ends[k].ratio>1}">{{side}} {{fmt(b.t.ends[k].force,3)}} кН · {{usage(b.t.ends[k])}}</b>
       <b v-if="b.t.deflection!=null" :class="{'wk-bad':b.t.limit&&b.t.deflection>b.t.limit}">Прогиб {{fmt(b.t.deflection,3)}} мм при X {{fmt(b.t.x)}} мм {{!b.t.limit?'· нет предела':b.t.deflection>b.t.limit?'· превышение':''}}</b>
       <b v-else>Для прогиба укажите J</b>
       <b>Требуется J {{fmt(b.t.need,3)}} см⁴</b></div>
    </template>
    <p v-else>Задайте массу профиля и отступ от каждого края стекла меньше половины ширины. При изменении пролёта или отсутствии расчётных полей укажите ручную массу. Обе опоры стекла должны попадать в пролёт.</p>
  </div>
  <template v-if="transfer.posts.length">
   <h3>Передача вертикальных реакций на стойки</h3>
   <div class="wb-scroll"><table><thead><tr><th>Стойка</th><th>X, мм</th><th>Ригели</th><th>Сумма, кН</th><th>Без расчёта</th></tr></thead>
    <tbody><tr v-for="(p,i) in transfer.posts" :key="i"><td>{{p.sku}}</td><td>{{p.axis}}</td><td>{{p.links.join(', ')||'—'}}</td><td>{{p.links.length>p.missing?fmt(p.force,3):'—'}}</td><td :class="{'wk-bad':p.missing}">{{p.missing}}</td></tr></tbody>
   </table></div>
   <p>Только реакции рассчитанных ригелей в месте контакта со стойкой. Сумма неполная при пропусках. Концов без однозначной привязки · {{transfer.orphan}}.</p>
  </template>
  <small>Схема на двух шарнирах. Каждое глухое заполнение передаёт вес поровну через две симметричные подкладки. Ручная масса заменяет все поля одной нагрузкой на двух подкладках с отступами от концов пролёта. Собственный вес профиля распределён равномерно. Проверьте фактический пролёт, положение опор и J именно для вертикального прогиба. Реакции приведены раздельно. Расчёт отдельных анкеров, сварки, кручения, эксцентриситета, сочетаний нагрузок и пространственной работы фасада требуется по проекту.</small>
 </div>`
};
