// Используем только створки, для которых расчёт вернул параметры ручки П/О.
export const handles = cells => (cells || []).filter(c=>c.sash && c.hw_kit?.grip && c.path!=null);
export const shifted = cells => handles(cells).filter(c=>+c.hw_kit.grip.offset!==0);
export const GripFields={
 props:['grips','locked'],emits:['set'],
 data(){return {editing:false,error:''}},
 computed:{
  active(){return this.grips.some(g=>g.offset!==0)},
  mixed(){return this.active && this.grips.some(g=>g.offset===0)},
  height(){const a=new Set(this.grips.map(g=>g.center+g.offset));return a.size===1?[...a][0]:''},
  delta(){const a=new Set(this.grips.map(g=>g.offset));return a.size===1?[...a][0]:''}
 },
 watch:{active(){this.editing=false;this.error=''}},
 methods:{
  toggle(on){
   if(this.locked)return;
   this.error='';this.editing=on;
   if(!on)this.$emit('set',this.grips.map(()=>0));
   else this.$nextTick(()=>{this.$refs.height?.focus();this.$refs.height?.select()});
  },
  read(el,absolute){
   if(this.locked)return;
   const n=el.valueAsNumber;
   const values=this.grips.map(g=>Math.round(2*(n-(absolute?g.center:0)))/2);
   if(!Number.isFinite(n)||values.some((v,i)=>Math.abs(v)>=this.grips[i].center)){
    this.error='Введите размер внутри фальца каждой выбранной створки.';
    el.value=absolute?this.height:this.delta;return;
   }
   this.error='';this.editing=false;
   el.value=absolute?this.grips[0].center+values[0]:values[0];
   this.$emit('set',values);
  }
 },
 template:`
 <div class="grip-fields" @keydown.stop>
  <label><input type="checkbox" :checked="active||editing" :indeterminate="mixed&&!editing" :disabled="locked" @change="toggle($event.target.checked)"> Ручка со смещением</label>
  <template v-if="active||editing">
   <label>От низа фальца до оси ручки, мм
    <input ref="height" type="number" step="0.5" :disabled="locked" :value="height" placeholder="Разные" @change="read($event.target,true)" @keydown.enter.prevent="$event.target.blur()">
   </label>
   <label>От центра, мм (↑ + / ↓ −)
    <input type="number" step="0.5" :disabled="locked" :value="delta" placeholder="Разные" @change="read($event.target,false)" @keydown.enter.prevent="$event.target.blur()">
   </label>
   <small v-if="!active">Введите высоту. Пока ручка по центру.</small>
  </template>
  <small v-else>По центру · {{height===''?'высоты разные':height+' мм от низа фальца'}}</small>
  <strong v-if="error" role="alert">{{error}}</strong>
 </div>`
};
export default {
 components:{GripFields},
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
  setValues(values){
   if(!this.locked)this.targets.forEach((c,i)=>this.$emit('change',{op:'grip',path:c.path,value:values[i]}));
  }
 },
 template:`
 <div class="grip-quick" v-if="rows.length" title="Смещение ручки П/О от центра в мм. Плюс — вверх, минус — вниз, 0 — по центру. Количество с учётом тиража изделия.">
  <select v-if="rows.length>1" :disabled="locked" aria-label="Створка для смещения ручки" :value="path" @change="pick=$event.target.value">
   <option v-for="c in rows" :key="c.path" :value="c.path">Ств. {{c.sash.n}}</option>
   <option value="*">Все ({{rows.length}})</option>
  </select>
  <grip-fields :key="path" :grips="targets.map(c=>c.hw_kit.grip)" :locked="locked" @set="setValues"/>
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
   <template v-if="x.p">От низа фальца до оси ручки {{x.p.g}} мм.<grip-cuts :p="x.p" :offset="x.g.offset"/></template>
   <strong v-else>Смещение не применено.</strong>
   <small v-if="x.g.note">{{x.g.note}}</small>
  </div>
 </section>`
};
