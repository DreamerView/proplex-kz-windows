// Используем только створки, для которых расчёт вернул параметры ручки П/О.
export const handles = cells => (cells || []).filter(c=>c.sash && c.hw_kit?.grip && c.path!=null);
export const shifted = cells => handles(cells).filter(c=>+c.hw_kit.grip.offset!==0);
export default {
 props:['cells','selected','locked','quantity'],emits:['change'],
 data(){return {pick:null}},
 computed:{
  rows(){return handles(this.cells)},
  path(){return this.pick==='*' || this.rows.some(c=>c.path===this.pick) ? this.pick :
    (this.rows.find(c=>c.path===this.selected) || this.rows[0])?.path},
  targets(){return this.rows.filter(c=>this.path==='*'||c.path===this.path)},
  offset(){const values=new Set(this.targets.map(c=>+c.hw_kit.grip.offset));return values.size===1?[...values][0]:''},
  count(){return shifted(this.rows).filter(c=>c.hw_kit.grip.plan).length*(this.quantity||1)},
  rejected(){return shifted(this.rows).filter(c=>!c.hw_kit.grip.plan).map(c=>c.sash.n)}
 },
 watch:{
  selected(p){this.pick=p??null},
  rows(list,old){if(list.length!==old.length || list.some((c,i)=>c.path!==old[i].path))this.pick=null}
 },
 methods:{
  apply(el){
   const mm=el.valueAsNumber;
   el.value=this.offset;
   if(this.locked || !Number.isFinite(mm))return;
   for(const c of this.targets)this.$emit('change',{op:'grip',path:c.path,value:Math.round(mm*2)/2});
  }
 },
 template:`
 <div class="grip-quick" v-if="rows.length" title="Смещение ручки П/О от центра в мм. Плюс — вверх, минус — вниз, 0 — по центру. Количество с учётом тиража изделия.">
  <select v-if="rows.length>1" :disabled="locked" aria-label="Створка для смещения ручки" :value="path" @change="pick=$event.target.value">
   <option v-for="c in rows" :key="c.path" :value="c.path">Ств. {{c.sash.n}}</option>
   <option value="*">Все ({{rows.length}})</option>
  </select>
  <label>Ручка ↑+ ↓−
   <input type="number" step="0.5" :disabled="locked" :value="offset" placeholder="Разные" aria-label="Смещение ручки от центра, мм" @focus="$event.target.select()" @keydown.stop @keydown.enter.prevent="$event.target.blur()" @change="apply($event.target)"> мм
  </label>
  <b v-if="count" role="status">{{count}} шт.</b>
  <strong v-if="rejected.length" role="alert">Не применено № {{rejected.join(', ')}}</strong>
 </div>`
};

export const GripSummary={
 props:['groups'],
 computed:{
  lines(){return this.groups.flatMap(({r,q,index})=>shifted(r?.geometry?.cells).map(c=>({index,n:c.sash.n,g:c.hw_kit.grip,p:c.hw_kit.grip.plan,q})))}
 },
 template:`
 <section class="grip-report" v-if="lines.length">
  <b>Смещение ручек П/О</b>
  <div v-for="x in lines" :key="x.index+'-'+x.n">
   <b><template v-if="x.index!=null">Изделие {{x.index+1}} · </template>Створка {{x.n}} · {{x.g.brand}} · {{x.g.offset>0?'+':''}}{{x.g.offset}} мм · {{x.q}} шт.</b>
   <template v-if="x.p">От низа фальца {{x.g.center+x.g.offset}} мм. {{x.p.drive}} · {{x.p.stock}} → {{x.p.length}} мм (снять сверху {{x.p.top}}, снизу {{x.p.bottom}} мм).
    {{x.p.ext}} {{x.g.offset>0?'снизу':'сверху'}} · {{x.p.blank}} → {{x.p.add}} мм.</template>
   <strong v-else>Смещение не применено.</strong>
   <small v-if="x.g.note">{{x.g.note}}</small>
  </div>
 </section>`
};
