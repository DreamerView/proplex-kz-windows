import {ref, computed, onMounted, watch} from 'vue';
import {money} from '../format.js';
import {fittings,incomplete,loadStudio,swing} from '../studioOffer.js';
import {drawElevation} from '../studioElevation.js';
import WindowDrawing from './WindowDrawing.js';

export default {
  name:'StudioCard', components:{WindowDrawing},
  props:{item:Object,number:Number,dims:Boolean,unit:Boolean,parts:Boolean,sections:Object,weight:Boolean,thermal:Boolean},
  setup(props){
    const canvas=ref(null), ready=ref(false), failure=ref(false), img=ref(null);
    const g=computed(()=>props.item.snapshot.geometry);
    const d=computed(()=>props.item.snapshot.description||{});
    const cards=computed(()=>fittings(g.value));
    const plan=computed(()=>swing(g.value));
    const doors=computed(()=>g.value.cells.filter(c=>c.type?.startsWith('door')).reverse());
    const params=computed(()=>[
      ['Размер, Ш × В',d.value.size||g.value.width+' × '+g.value.height+' мм'],
      ['Профиль',d.value.system],['Покрытие',d.value.color],['Заполнение',d.value.glass],
      ['Открывание',d.value.opening],['Масса',props.weight&&d.value.weight],
      ['Теплозащита',props.thermal&&d.value.thermal],['Опции',d.value.extras]
    ].filter(([,v])=>v));
    function render(){
      if(!canvas.value||!ready.value)return;
      try{drawElevation(canvas.value,g.value,img.value,props.dims)}
      catch{failure.value=true}
    }
    onMounted(async()=>{
      const [glass,tiles]=await loadStudio();
      if(!canvas.value)return;
      img.value=glass;
      if(!glass||!tiles){failure.value=true;return}
      ready.value=true;render();
    });
    watch([g,()=>props.dims],render,{flush:'post'});
    return {incomplete,g,d,canvas,ready,failure,params,plan,doors,cards,money};
  },
  template:`
  <section class="studio">
    <header><div><span class="st-kicker">Изделие {{ String(number).padStart(2,'0') }} · {{item.quantity}} шт.</span>
      <h3>{{item.name}}</h3></div>
      <div class="st-value"><strong v-if="incomplete(g)">Цена неполная</strong><span v-if="unit">За 1 шт. · {{ money(item.total_price / item.quantity) }}</span><b>{{money(item.total_price)}}</b></div>
    </header>
    <div class="st-body">
      <div class="st-main">
        <div class="st-image">
          <canvas v-if="!failure" ref="canvas" role="img" :aria-label="'Вид с улицы · '+g.width+' × '+g.height+' мм'"></canvas>
          <div class="st-fallback" v-else><window-drawing :geometry="g" :compact="!dims" :show-locks="false" clean sheet offer/></div>
          <span v-if="!ready&&!failure" role="status">Подготовка вида…</span>
        </div>
        <div class="st-line">{{failure?'Чертёж изнутри':'Вид с улицы'}}<span>{{g.width}} × {{g.height}} мм</span></div>
        <div class="st-plan" v-if="plan">
          <h4>Схема открывания</h4>
          <div class="st-swing">
            <svg :viewBox="plan.box" aria-label="Вид сверху, улица снизу" role="img" fill="none" stroke="currentColor" stroke-width="4">
              <path :d="'M10 '+plan.top+'h310'" stroke="#81878c"/>
              <g v-for="(leaf,i) in plan.leaves" :key="i">
                <line :x1="leaf.x" :x2="leaf.x" :y1="plan.top" :y2="leaf.y" stroke-width="7"/>
                <path :d="leaf.line" stroke="#f2c56e" stroke-dasharray="7 5" stroke-width="2"/>
                <circle :cx="leaf.x" :cy="plan.top" r="4" fill="#eabc63"/>
              </g>
            </svg>
            <div><span>Вид сверху · улица снизу</span>
              <div v-for="(c,i) in doors" :key="i">{{c.passive?'Пассивная':doors.length>1?'Активная':'Створка'}} · {{c.type.startsWith('door_out')?'наружу':'внутрь'}}<b v-if="dims"> · {{Math.round(c.w)}} мм</b></div>
            </div>
          </div>
        </div>
        <div v-else class="st-plan"><h4>Чертёж изнутри</h4><div class="st-sketch"><window-drawing :geometry="g" :compact="!dims" :show-locks="false" clean sheet offer/></div></div>
      </div>
      <div>
        <h4>Основные параметры</h4>
        <dl><div v-for="[label,value] in params" :key="label"><dt>{{label}}</dt><dd>{{value}}</dd></div></dl>
        <h4 v-if="cards.length">Комплектация</h4><small v-if="incomplete(g)">Подобраны не все детали. Уточните комплект и стоимость.</small>
        <div class="st-tiles" :class="{'st-many':cards.length>4}" v-if="cards.length">
          <div v-for="a in cards" :key="a.label">
            <div v-if="a.tile!=null && !failure" class="st-cut"><i :style="{backgroundPosition:(a.tile%3)*50+'% '+Math.floor(a.tile/3)*50+'%'}"></i></div>
            <span v-if="a.paint" class="st-swatch" :style="{backgroundColor:a.paint}"></span>{{a.label}}
          </div>
        </div>
        <small v-if="cards.some(a=>a.nickel)">Доплату за никель согласовать отдельно.</small>
      </div>
    </div>
    <div v-if="d.hardware" class="st-description"><b>Фурнитура</b> {{d.hardware}}</div>
    <div v-if="parts && item.snapshot.totals?.breakdown" class="st-breakdown">
      <template v-for="(label,k) in sections" :key="k"><span v-if="item.snapshot.totals.breakdown[k]?.price_total>0">{{label}} · {{money(item.snapshot.totals.breakdown[k].price_total)}}</span></template>
    </div>
    <footer>Визуализация и примеры деталей. Точный цвет и исполнение определяются спецификацией.</footer>
  </section>`
};
