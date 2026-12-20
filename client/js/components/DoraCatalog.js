import {sections} from '../catalogSections.js';
import {dora} from '../doraData.js';

const roles={frame:'Стойка',mullion:'Ригель',fac_press:'Прижим',fac_cap:'Крышка'};
function section(k){
  return sections.get(k.toUpperCase()) || sections.get(k.replace(/-L[\d.]+$/,''));
}
export default {
 props:['code','extras','locked','cost'],emits:['choose'],
 data:()=>({q:'',roles,missing:false,focus:''}),
 computed:{
  rows(){return dora[this.code]||[]},
  filtered(){const q=this.q.trim().toLowerCase();return this.rows.filter(x=>(!this.missing||!x.kg)&&(x.k+' '+x.name).toLowerCase().includes(q))},
  item(){return this.filtered.find(x=>x.k===this.focus)||this.filtered[0]},
  pic(){return this.item&&section(this.item.k)},
  rail(){return +(this.extras?.gf50_mullion||this.opts('mullion')[0]?.k||'').split('.')[1]},
  gf(){return this.code==='GF50-STD'}
 },
 methods:{
  opts(role){return this.rows.filter(x=>x.role===role)},
  select(role,k){this.q='';this.missing=false;this.focus=k||this.opts(role)[0]?.k;this.$emit('choose','gf50_'+role,k);if(role==='mullion')this.$emit('choose','gf50_joint','')},
  fmt(x){return x==null?'—':Number(x).toLocaleString('ru-RU',{maximumFractionDigits:6})}
 },
 template:`
 <details class="no-print" style="flex:1 0 100%;min-width:0;padding:8px 0" @click.stop @pointerdown.stop>
  <summary style="cursor:pointer;color:#1266aa;font-weight:bold">Dora · {{gf?'Выбор стоек и ригелей · ':''}}Каталог ({{rows.length}})</summary>
  <div style="display:grid;gap:8px;margin-top:8px">
   <small>Gold Aluminum · {{rows.filter(x=>!x.kg).length}} позиций без массы. {{cost?'Базовая ставка 3 000 ₸/кг. Итог с учётом настроек смотрите в составе.':''}}</small>
   <div v-if="gf" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:6px">
    <label v-for="(title,r) in roles" :key="r">{{title}}
      <select style="width:100%;min-width:0" :disabled="locked" :value="extras?.['gf50_'+r]||''" @change="select(r,$event.target.value)">
       <option value="">По системе · {{opts(r)[0]?.k}} {{opts(r)[0]?.dims ? opts(r)[0].dims+' мм' : ''}}</option>
       <option v-for="x in opts(r)" :key="x.k" :value="x.k">{{x.k}} · {{x.dims ? x.dims+" мм · " : ""}}{{fmt(x.kg)}} кг/м</option>
      </select>
    </label>
   </div>
   <div v-if="gf" style="white-space:normal">
    <label>Соединение ригеля со стойкой
     <select :disabled="locked || !(rail>=2003 && rail<=2017)" style="width:100%" :value="extras?.gf50_joint||''" @change="$emit('choose','gf50_joint',$event.target.value)">
      <option value="">Без соединителя · требуется выбор</option>
      <option value="4001">Сухарь GF50.4001 · 90°</option>
      <option v-if="rail>=2004" value="5507">Monticelli MAKALU 5507</option>
      <option v-if="rail>=2004" value="PP0455.50">Master PP0455.50</option>
     </select>
    </label>
    <small v-if="rail<2003">Для {{rail}} нет узла на листах 7-1…7-3. Выберите ригель 2003–2017 для сухаря или 2004–2017 для кнопки.</small>
    <small v-else>На каждый торец ригеля учитывается один выбранный соединитель с крепежом. При смене ригеля выберите узел заново.</small>
   </div>
   <input v-model="q" type="search" aria-label="Поиск по каталогу Dora" placeholder="Артикул или название" style="width:100%;min-width:0" @keydown.enter.prevent>
   <label><input type="checkbox" v-model="missing"> Без массы по каталогу</label>
   <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:10px">
    <div style="max-height:230px;overflow:auto;overscroll-behavior:contain">
     <button type="button" v-for="x in filtered" :key="x.k" @click="focus=x.k" :aria-pressed="item===x" :style="{background:item===x?'#dbeefe':'white'}" style="display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #dae4ea;color:#183f54;padding:7px;cursor:pointer;white-space:normal">
      <b>{{x.k}}</b> · {{x.name}} {{x.dims ? x.dims+' мм' : ''}}<br>{{x.kg?fmt(x.kg)+' кг/'+x.u:'Масса не указана'}}
     </button>
     <small v-if="!item">Нет совпадений</small>
    </div>
    <div v-if="item" style="display:grid;align-content:start;gap:5px;white-space:normal">
     <strong>{{item.k}} · {{item.name}} {{item.dims ? item.dims+' мм' : ''}}</strong>
     <img v-if="pic" :src="'data:image/webp;base64,'+pic[1]" :alt="'Сечение '+item.k" style="width:100%;height:172px;object-fit:contain;background:white">
     <svg v-else-if="gf && ['fac_cap','fac_press','seal_glass','bead'].includes(item.role)" viewBox="0 0 240 105" style="width:100%;height:112px" aria-label="Расположение детали в узле">
       <path fill="#bed0dd" d="M95 4h50v30H95z"/>
       <path fill="#92d5f1" d="M8 42h105v24H8zM127 42h105v24H127z"/>
       <path :fill="item.role==='seal_glass'?'#d55b12':'#354554'" d="M97 34h14v8H97zM129 34h14v8h-14zM97 66h14v8H97zM129 66h14v8h-14z"/>
       <path :fill="item.role==='fac_press'?'#d55b12':'#889aaa'" d="M92 74h56v7H92z"/>
       <path :stroke="item.role==='fac_cap'?'#d55b12':'#889aaa'" fill="none" stroke-width="5" d="M90 77v19h60V77"/>
       <path v-if="item.role==='bead'" fill="#d55b12" d="M115 34h10v35h-10z"/>
     </svg>
     <small>{{pic?pic[0]:(gf && ['fac_cap','fac_press','seal_glass','bead'].includes(item.role)?'Условная схема узла без масштаба':'Сечение отсутствует')}} · {{item.src}}</small>
     <span>{{item.kg?fmt(item.kg)+' кг/'+item.u:'Нет массы'}} <b v-if="cost&&item.kg">· {{fmt(Math.round(item.kg*300000)/100)}} ₸/{{item.u}}</b></span>
     <span v-if="item.jx!=null||item.jy!=null">Jx {{fmt(item.jx)}} · Jy {{fmt(item.jy)}} см⁴</span>
     <span v-if="item.area">Площадь {{fmt(item.area)}} мм² · периметр {{fmt(item.per)}} мм</span>
     <span v-if="item.length">Хлыст {{fmt(item.length)}} мм</span>
     <span v-if="item.cut">Отрезок {{fmt(item.cut)}} мм</span>
    </div>
   </div>
   <small>Справочные данные. Для производства проверьте совместимость, узлы и нагрузки по проекту.</small>
  </div>
 </details>`
};
