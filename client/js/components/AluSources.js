import {api} from '../api.js';
import {sourceLabels,attest} from '../aluNodes.js';
export default {
 props:['base','groups','save'],
 data(){return {q:'',filter:'',edit:null,status:'review',note:'',saving:false,message:'',sourceLabels,limit:25}},
 computed:{
  saved(){try{return JSON.parse(this.base.system.alu_evidence||'{}')||{}}catch{return {}}},
  items(){
   const s=this.base.system,list=[];
   const add=(owner,key,title,label,unit='')=>{
    const value=owner[key],id=(owner===s?'s':'a'+owner.id)+'.'+key;
    const stamp=JSON.stringify([s.id,s.code,owner.sku||'',value,unit]);
    const prev=this.saved[id];
    const state=attest(prev,stamp,owner);
    list.push({title,label,id,value,unit,state,stamp,note:prev?.note||'',source:owner.data_source||'',changed:!!prev&&prev.stamp!==stamp});
   };
   for(const g of this.groups)if(g.t!=='Армирование'&&(!g.door||s.kind==='door'))
    for(const [key,label,,,,door] of g.f)if(!door||s.kind==='door')add(s,key,g.t,label,key==='price_kg'?s.price_kg_cur:'');
   for(const a of this.base.alu_items||[]){
    if(!+a.active)continue;
    const title=a.sku+' · '+a.name;
    for(const [k,label] of Object.entries({weight_kg_m:'Масса, кг/м',j_cm4:'Инерция, см⁴',thickness_mm:'Стенка, мм',whip_len:'Хлыст, мм',dims:'Сечение',price:'Цена'}))
     if(k==='price'||a[k]!=null&&a[k]!=='')add(a,k,title,label,k==='price'?a.currency:'');
   }
   return list;
  },
  rows(){const q=this.q.trim().toLowerCase();return this.items.filter(x=>(!this.filter||x.state===this.filter)&&[x.label,x.title,x.source,x.note].join(' ').toLowerCase().includes(q))}
 },
 methods:{
  choose(x){this.edit=x;this.status=x.state;this.note=x.note;this.message=''},
  async commit(){
   const x=this.edit;
   if(!x||this.saving)return;
   if(['catalog','shop'].includes(this.status)&&(!this.note.trim()||x.value==null||x.value==='')){this.message='Заполните значение и укажите лист каталога или контрольный заказ.';return}
   this.saving=true;
   try{
    const s=this.base.system;
    const now=(await api.systemBase(s.id)).data;
    if((now.system.alu_evidence||'')!==(s.alu_evidence||''))throw Error('Источники изменены другим пользователем. Откройте систему заново.');
    if(this.items.find(z=>z.id===x.id)?.stamp!==x.stamp)throw Error('Значение изменилось. Выберите его заново.');
    const updated={...this.saved,[x.id]:{state:this.status,note:this.note.trim(),stamp:x.stamp}};
    if(await this.save({alu_evidence:updated,_expected:s.alu_evidence??null})){this.edit=null;this.message='Источник сохранён'}
    else this.message='Проверьте сообщение о сохранении системы.';
   }catch(e){this.message=e.message}finally{this.saving=false}
  }
 },
 template:`<details class="alu-tech src-desk">
 <summary>Источники параметров · {{items.length}} · требуют проверки {{items.filter(x=>x.state==='review').length}}</summary>
 <small>Статус относится к одному значению. После изменения нужна новая проверка. Ссылку на источник указывайте по листу или заказу. Статусы не меняют цены и формулы.</small>
 <div class="tech-actions"><input type="search" aria-label="Найти параметр" v-model="q" placeholder="Артикул или параметр"><select aria-label="Статус" v-model="filter"><option value="">Все статусы</option><option v-for="(v,k) in sourceLabels" :value="k">{{v}}</option></select>
 <a :href="'/catalog/articles?sys='+base.system.id" target="_blank" rel="noopener">Артикулы и цены ↗</a></div>
 <div v-if="edit" class="src-editor"><b>{{edit.title}} · {{edit.label}} · {{edit.value??'—'}}</b>
 <div class="tech-actions"><select aria-label="Новый статус" v-model="status"><option v-for="(v,k) in sourceLabels" :value="k">{{v}}</option></select>
 <input maxlength="200" v-model="note" placeholder="Каталог и лист, дата или № заказа" aria-label="Основание">
 <button type="button" class="btn btn--sm btn--primary" :disabled="saving" @click="commit">Сохранить</button>
 <button type="button" class="btn btn--sm" :disabled="saving" @click="edit=null">Отмена</button></div></div>
 <p role="status">{{message}}</p>
 <div style="max-height:330px;overflow:auto"><div class="tech-row" v-for="x in rows.slice(0,limit)" :key="x.id">
 <span>{{x.title}}<small>{{x.label}} · {{x.value??'по умолчанию'}} {{x.unit}} · {{x.changed?'Изменено, проверить заново. ':''}}{{x.note||x.source}}</small></span>
 <button type="button" :disabled="saving" class="alu-state" :class="x.state" @click="choose(x)">{{sourceLabels[x.state]}} ✎</button></div>
 <small v-if="!rows.length">Совпадений нет</small><button type="button" v-if="limit<rows.length" @click="limit+=50" class="btn btn--sm">Показать ещё · {{rows.length-limit}}</button></div>
 </details>`
};