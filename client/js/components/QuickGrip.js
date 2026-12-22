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
  <span v-if="targets.some(c=>!c.hw_kit.grip.offset && c.hw_kit.grip.note)">Проверьте VIL у ручки</span>
 </div>`
};

export const GripCuts={
 props:['p','offset','diagram'],
 computed:{
  rails(){
   const p=this.p, trim=p.blank-p.add;
   return [
    {sku:p.drive,top:p.top,keep:p.length,bottom:p.bottom},
    {sku:p.ext,top:this.offset>0?trim:0,keep:p.add,bottom:this.offset<0?trim:0}
   ];
  }
 },
 template:`
 <div>
  <div v-if="diagram" style="margin:8px 0">
   <small>Слева верх детали, справа низ. Красным показана расчётная подрезка, зелёным — остаток.</small>
   <div v-for="r in rails" :key="r.sku" style="display:grid;grid-template-columns:90px 1fr;align-items:center;gap:6px">
    <b>{{r.sku}}</b>
    <div style="display:flex;height:12px;overflow:hidden;border-radius:3px">
     <span v-for="k in ['top','keep','bottom']" :key="k" :title="r[k]+' мм'" :style="{flex:r[k]+' 0 0px',background:k==='keep'?'#0f766e':'#dc5144'}"></span>
    </div>
   </div>
  </div>
  <b>{{p.drive}} · {{p.stock}} → {{p.length}} мм</b> · снять сверху {{p.top}} мм, снизу {{p.bottom}} мм.
  <div v-if="p.limit">Предел на конец {{p.limit}} мм ({{p.estimated?'оценка по диапазону высот':'UPT, стр. 39'}}). Запас по подрезке сверху {{p.limit-p.top}} мм, снизу {{p.limit-p.bottom}} мм.</div>
  <div>От оси ручки до верхнего конца {{p.end-p.g}} мм, до нижнего {{p.g-p.start}} мм.</div>
  <div><b>{{p.ext}} {{offset>0?'снизу':'сверху'}} · {{p.blank}} → {{p.add}} мм</b> · снять {{p.extTrim ?? (p.blank-p.add)}} мм со стороны стыка по эскизу. Заготовка 1 шт.</div>
  <div>От низа фальца до стыка {{p.joint}} мм, до цапфы удлинителя {{p.pin}} мм.</div>
  <small>Сторону реза и форму надреза сверить по шаблону. Размер надреза не задан.</small>
 </div>`
};

export const GripSummary={
 components:{GripCuts},
 props:['groups'],
 computed:{
  lines(){return this.groups.flatMap(({r,q,index})=>shifted(r?.geometry?.cells).map(c=>({index,n:c.sash.n,g:c.hw_kit.grip,p:c.hw_kit.grip.plan,q})))}
 },
 template:`
 <section class="grip-report" v-if="lines.length">
  <b>Смещение ручек П/О</b>
  <div v-for="x in lines" :key="x.index+'-'+x.n">
   <b><template v-if="x.index!=null">Изделие {{x.index+1}} · </template>Створка {{x.n}} · {{x.g.brand}} · {{x.g.offset>0?'+':''}}{{x.g.offset}} мм · {{x.q}} шт.</b>
   <template v-if="x.p">От низа фальца {{x.p.g}} мм.<grip-cuts :p="x.p" :offset="x.g.offset"/></template>
   <strong v-else>Смещение не применено.</strong>
   <small v-if="x.g.note">{{x.g.note}}</small>
  </div>
 </section>`
};
