// Смещение в мм от центра, вверх положительно, высота G от нижнего фальца.
import {GripCuts} from './QuickGrip.js';
export default {
 components:{GripCuts},
 props:['kit','locked'],emits:['change'],
 computed:{
  g(){return this.kit?.grip},
  ranges(){return [...(this.g?.bands||[])].sort((a,b)=>a.dir-b.dir||a.min-b.min)},
  scale(){return Math.max(1,...this.ranges.map(b=>b.max))}
 },
 methods:{
  set(n){if(!this.locked && Number.isFinite(n))this.$emit('change',Math.round(n*2)/2)},
  read(e,base){if(e.target.value!=='')this.set(e.target.valueAsNumber-base);e.target.value=base+this.g.offset}
 },
 template:`
 <section v-if="g" style="padding:10px;border:1px solid #94a3b866;border-radius:10px;margin:6px 0;line-height:1.5;font-size:13px;white-space:normal">
  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
   <b>Ручка П/О · {{g.brand}}</b>
   <label>От центра, мм <input type="number" step="0.5" style="width:82px;padding:5px" :disabled="locked" :value="g.offset" @change="read($event,0)"></label>
   <label>От низа фальца, мм <input type="number" step="0.5" style="width:94px;padding:5px" :disabled="locked" :value="g.center+g.offset" @change="read($event,g.center)"></label>
   <button v-for="n in [-150,0,150]" type="button" class="btn" :disabled="locked" @click="set(n)">{{n===0?'По центру':n>0?'↑ 150':'↓ 150'}}</button>
  </div>
  <div v-if="!g.offset">Плюс поднимает ручку, минус опускает. Укажите размер и нажмите Enter.</div>
  <div v-if="ranges.length" style="margin:8px 0">
   <b>Расчётное смещение от центра с одним удлинителем, мм</b>
   <div v-for="b in ranges" :key="b.dir+'-'+b.drive" style="margin:5px 0">
    <div>{{b.dir<0?'↓ Вниз':'↑ Вверх'}} {{b.min}}–{{b.max}} · {{b.drive}} + {{b.ext}} {{b.dir<0?'сверху':'снизу'}}
     <b v-if="g.plan?.drive===b.drive && g.offset*b.dir>0"> · выбрано {{Math.abs(g.offset)}}</b>
    </div>
    <div style="position:relative;background:#94a3b833;height:7px;border-radius:4px;margin:4px 2px">
     <span :style="{position:'absolute',height:'100%',left:100*b.min/scale+'%',width:100*(b.max-b.min)/scale+'%',minWidth:'1px',background:g.plan?.drive===b.drive&&g.offset*b.dir>0?'#0f766e':'#64748b'}"></span>
     <span v-if="g.offset*b.dir>0 && Math.abs(g.offset)<=scale" :style="{position:'absolute',top:'-3px',height:'13px',width:'2px',background:'#ea580c',left:100*Math.abs(g.offset)/scale+'%'}"></span>
    </div>
   </div>
   <small>Шкала от 0 до {{scale}} мм. Оранжевая метка — запрос. {{g.brand==='VHS'?'VIL принят 500 мм, остаток от 230 мм требует проверки.':'Сверьте XPO и XU с маркировкой партии UPT.'}} Это оценка геометрии.</small>
  </div>
  <div v-else-if="g.bands && !g.offset">Для этой створки нет расчётного положения с одним удлинителем.</div>
  <grip-cuts :diagram="true" v-if="g.plan" :p="g.plan" :offset="g.offset"/>
  <div v-if="g.note" role="status" style="color:#b45309">{{g.note}}</div>
 </section>`
};
