import {api} from '../api.js';
import {can} from '../auth.js';
import {ROLES,lookups} from '../lookups.js';

const role=new Map(ROLES.map(x=>[x.v,x.t]));
const norm=x=>String(x||'').toLowerCase().replace(/ё/g,'е').trim();
const collator=new Intl.Collator('ru',{numeric:true});
const label=x=>x||'Общие';
const tables=['systems','articles','reinf_catalog','hw_catalogs','hw_articles','glass','hw_kits','hw_options','colors','acc_colors','coatings','mosq_meshes','install_services','glass_bars','glass_options','hardware','hw_items'];
function mapPrices(data){
  const rows=[];
  const index=t=>new Map((data[t]||[]).map(r=>[+r.id,r]));
  const systems=index('systems'),hw=index('hw_catalogs'),sets=index('hardware');
  for(const t of tables)for(const r of data[t]||[]){
    const add=(path,field='price',unit=r.unit||'шт',note='',currency=r.currency||'KZT',name=r.name)=>{
      const sku=r.sku||r.code||'';
      const key=t+':'+r.id+':'+field;
      rows.push({key,t,id:r.id,field,path,sku,name,unit,note,currency,off:r.active==0,value:r[field],
        search:norm([...path,sku,name,note,r.formula].join(' '))});
    };
    if(t==='systems'&&r.material==='alu')add(['Алюминий','Цена за кг'],'price_kg','кг','Базовая цена системы',r.price_kg_cur||'KZT');
    if(t==='articles'&&!r.reinf_cat_id){
      const s=systems.get(+r.system_id), k=r.role||'', type=role.get(k)||k;
      let group=k.startsWith('reinf_')?'Армирование':k==='addon'?'Доборы и соединители':
        k.startsWith('seal')?'Уплотнители':k.startsWith('mosq')?'Москитные сетки':
        /^(sill|drip|slope)/.test(k)?'Подоконники и откосы':k==='kit'?'Комплектующие':
        s?(s.material==='alu'?'Алюминий':'ПВХ'):label(r.category);
      const path=s?[group,label(s.brand),s.name]:[group,type||'Общие'];
      add(path,'price',r.unit,[type,s?.material==='alu'&&+r.weight_kg_m>0&&+s.price_kg>0?'При нуле — расчёт по массе':''].filter(Boolean).join(' · '));
    }
    if(t==='reinf_catalog')add(['Армирование','Каталог металла'],'price','м','Для всех привязанных систем',r.currency||'KZT',[r.code,r.shape,r.dims,r.thickness_mm+' мм'].filter(Boolean).join(' · '));
    if(t==='hw_articles'){
      const h=hw.get(+r.catalog_id);
      const brand=h?.brand||h?.name||'Общие';
      add(['Фурнитура',brand,brand===h?.name?label(r.grp):label(h?.name)],'price',r.unit,r.grp,h?.currency||'KZT');
    }
    if(t==='hw_items'&&!r.article_id){
      const h=sets.get(+r.hardware_id);
      add(['Фурнитура','Детали без каталога',label(h?.name)],'price',r.unit,r.opening,h?.currency||'KZT');
    }
    if(t==='hardware')for(const [f,n] of Object.entries({turn:'Поворотная',tilt_turn:'Поворотно-откидная',tilt:'Откидная',handle:'Ручка',mid_lock:'Средний запор',lock:'Замок',cylinder:'Цилиндр',hinge:'Петля',closer:'Доводчик'}))
      add(['Фурнитура','Базовые ставки',r.name],'price_'+f,'шт',n+' · при расчёте без состава');
    if(t==='hw_kits'){
      const path=['Фурнитура',r.brand||'Алюминий','Комплекты AL'];
      add(path,'price','компл.','Серебро');add(path,'price_black','компл.','Чёрный · 0 как серебро');
    }
    if(t==='hw_options')add(['Фурнитура','Опции',label(r.grp)],'price','шт',r.per);
    if(t==='glass')add(['Заполнения',label(r.category),label(r.subgroup)],'price_m2','м²',[r.formula,r.igu_own==1?'Своя сборка':''].filter(Boolean).join(' · '));
    if(t==='glass_bars'){add(['Заполнения','Раскладка'],'price_m','м');add(['Заполнения','Раскладка'],'cross_price','шт','Крестовина');}
    if(t==='glass_options')for(const [f,u] of [['price_m2','м²'],['price_pcs','шт']])add(['Заполнения','Опции'],f,u);
    if(t==='mosq_meshes')add(['Москитные сетки','Полотно'],'price_m2','м²');
    if(t==='install_services')add(['Монтаж','Услуги']);
    if(t==='colors')add(['Цвета','Ламинация'],'price_per_m','м');
    if(t==='coatings'&&r.price_mode!=='none')add(['Цвета','Покрытия AL'],'price',r.price_mode==='pct'?'%':r.price_mode==='kg'?'кг':'м','',r.price_mode==='pct'?'':'KZT');
    if(t==='acc_colors')add(['Цвета','Комплектующие'],'price_add','шт','Доплата · '+r.element);
  }
  return rows.sort((a,b)=>collator.compare(a.path.join('/'),b.path.join('/'))||collator.compare(a.sku,b.sku)||collator.compare(a.name,b.name));
}
export default {
 emits:['saved'],
 template:`
 <div class="price-tree">
   <div class="pt-search">
    <button class="btn btn--ghost btn--xs pt-fold" type="button" @click="foldersOpen=!foldersOpen" :aria-expanded="foldersOpen">{{foldersOpen?'Скрыть папки':'Папки'}}</button>
    <input type="search" v-model="q" placeholder="Найти по названию, бренду, артикулу" aria-label="Поиск по всем папкам">
    <label><input type="checkbox" v-model="active"> Только активные</label>
    <label><input type="checkbox" v-model="zero"> Без цены</label>
    <button class="btn btn--ghost btn--xs" @click="reset">Сбросить</button>
   </div>
   <p v-if="error" class="alert alert--error" role="alert">{{error}} <button type="button" class="link-btn" @click="error='';saveFailed=false">Понятно</button></p>
   <p v-if="loading" class="muted">Загрузка справочников…</p>
   <div v-else class="pt-body" :class="{expanded:foldersOpen}">
    <nav aria-label="Папки прайса" class="pt-nav">
      <button type="button" @click="choose([])" :class="{chosen:!path.length}">Все позиции <small>{{found.length}}</small></button>
      <div :class="{root:g.path.length===1}" v-for="g in folders" :key="g.id" class="pt-node" :style="{paddingLeft:((g.path.length-1)*13)+'px'}">
        <button v-if="g.child" :aria-expanded="!!expanded[g.id]" :aria-label="g.title" @click="expanded[g.id]=!expanded[g.id]">{{expanded[g.id]?'▾':'▸'}}</button><span v-else>·</span>
        <button @click="choose(g.path)" :class="{chosen:g.id===JSON.stringify(path)}">{{g.title}} <small>{{g.n}}</small></button>
      </div>
    </nav>
    <section class="pt-grid">
      <div class="pt-top"><b>{{path.join(' › ')||'Все позиции'}} · {{filtered.length}}</b>
        <span role="status">{{pending.size?'Сохранение…':msg}}</span>
      </div>
      <div class="pt-scroll">
       <table><thead><tr><th>Артикул</th><th>Наименование</th><th>Ед.</th><th>Цена</th></tr></thead>
       <tbody><tr v-for="r in filtered.slice(page*60,page*60+60)" :key="r.key">
         <td>{{r.sku||'—'}}</td><td>{{r.name}} <strong v-if="r.off">Отключено</strong>
         <small>{{[...r.path.slice(path.length),r.note].filter(Boolean).join(' · ')}}</small></td>
         <td>{{r.unit}}</td><td><label><input type="text" inputmode="decimal" :aria-label="'Цена '+r.name+' '+r.note" :value="drafts[r.key]??format(r.value)" :readonly="pending.has(r.key)" placeholder="—"
            @focus="$event.target.select()" @input="drafts[r.key]=$event.target.value" @keydown.esc.prevent="cancel(r,$event.target)" @keydown.enter.prevent="$event.target.blur()" @change="save(r,$event.target)">{{r.currency==='KZT'?'₸':r.currency}}</label></td>
       </tr></tbody></table>
       <p v-if="!filtered.length">Нет позиций. Сбросьте фильтры или выберите другую папку.</p>
      </div>
      <div class="pt-foot"><span>Enter или Tab сохраняет цену · Esc отменяет ввод</span>
       <template v-if="pages>1"><button :disabled="!page" @click="turn(-1)">←</button>{{page+1}} / {{pages}}<button :disabled="page+1>=pages" @click="turn(1)">→</button></template>
      </div>
    </section>
   </div>
 </div>`,
 data:()=>({foldersOpen:false,q:'',path:[],page:0,active:false,zero:false,loading:true,error:'',msg:'',rows:[],expanded:{},drafts:{},pending:new Set(),saveFailed:false}),
 async mounted(){
   if(!can('cost')){this.error='Для просмотра закупочных цен нужно право на себестоимость.';this.loading=false;return;}
   const data={},failed=[];
   for(let i=0;i<tables.length;i+=4)await Promise.all(tables.slice(i,i+4).map(async t=>{
     try{data[t]=(await api.adminList(t)).data;}catch(e){failed.push(t);}
   }));
   this.rows=mapPrices(data);this.loading=false;
   if(failed.length)this.error='Не загружены справочники — '+failed.join(', ');
 },
 computed:{
   found(){const words=norm(this.q).split(/\s+/);return this.rows.filter(r=>(!this.active||!r.off)&&(!this.zero||!+r.value)&&words.every(w=>r.search.includes(w)));},
   filtered(){return this.found.filter(r=>this.path.every((s,i)=>r.path[i]===s));},
   pages(){return Math.ceil(this.filtered.length/60);},
   folders(){
     const result=new Map();
     for(const r of this.found)for(let i=1;i<=r.path.length;i++){
       const path=r.path.slice(0,i),id=JSON.stringify(path);
       if(!result.has(id))result.set(id,{id,path,title:path.at(-1),n:0,child:false});
       const g=result.get(id);g.n++;g.child||=i<r.path.length;
       if(!this.expanded[id])break;
     }
     return [...result.values()];
   }
 },
 watch:{q(){this.choose([]);},active(){this.choose([]);},zero(){this.choose([]);},pages(n){this.page=Math.max(0,Math.min(n-1,this.page));}},
 methods:{
   format(x){return x==null?'':Number(x).toLocaleString('ru-RU',{maximumFractionDigits:6});},
   choose(path){this.foldersOpen=false;this.path=path;this.expanded[JSON.stringify(path)]=true;this.page=0;this.turn(0);},
   turn(n){this.page+=n;this.$el.querySelector('.pt-scroll')?.scrollTo(0,0);},
   reset(){this.q='';this.active=this.zero=false;this.expanded={};this.choose([]);},
   cancel(r,input){delete this.drafts[r.key];input.value=this.format(r.value);input.blur();},
   async save(r,input){
     if(this.pending.has(r.key)||!(r.key in this.drafts))return;
     const raw=input.value.trim().replace(/\s/g,'').replace(',','.');
     if(!/^\d+(\.\d{1,6})?$/.test(raw)||!Number.isFinite(+raw)){
       this.saveFailed=true;this.error='Цена не сохранена. Введите число от нуля. Прежнее значение восстановлено.';this.cancel(r,input);return;
     }
     this.pending.add(r.key);this.msg='';this.error='';this.saveFailed=false;
     try{
       const {data}=await api.adminUpdate(r.t,r.id,{[r.field]:+raw});
       r.value=data[r.field];
       const cached=lookups[r.t]?.find(x=>x.id==r.id);
       if(cached)cached[r.field]=r.value;
       this.$emit('saved');this.msg='✓ '+(r.sku||r.name)+' · '+this.format(r.value);
     }catch(e){this.saveFailed=true;this.error='Не сохранено · '+(r.sku||r.name)+' · '+e.message;}
     finally{delete this.drafts[r.key];this.pending.delete(r.key);input.value=this.format(r.value);}
   }
 }
};
