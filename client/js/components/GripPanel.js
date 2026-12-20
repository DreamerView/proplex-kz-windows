// Смещение в мм от центра, вверх положительно, высота G от нижнего фальца.
export default {
 props:['kit','locked'],emits:['change'],
 computed:{g(){return this.kit?.grip}},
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
  <template v-if="g.plan">
   <b>{{g.plan.drive}} · {{g.plan.stock}} → {{g.plan.length}} мм</b> · снять сверху {{g.plan.top}} мм, снизу {{g.plan.bottom}} мм.
   <div>{{g.plan.ext}} {{g.offset>0?'снизу':'сверху'}} · {{g.plan.blank}} → {{g.plan.add}} мм · снять {{g.plan.blank-g.plan.add}} мм. В закупку 1 шт.</div>
   <div>От низа фальца до стыка привода с удлинителем {{g.plan.joint}} мм, до цапфы удлинителя {{g.plan.pin}} мм.</div>
  </template>
  <div v-if="g.note" role="status" style="color:#b45309">{{g.note}}</div>
 </section>`
};
