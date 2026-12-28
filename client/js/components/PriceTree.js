import {profileFolder,sharedSeries} from '../profileFolders.js';
import {materialPhoto} from '../materialPhoto.js';
import MaterialCard from './MaterialCard.js';
import {materialRef,materialKey,catalogPhotoUrl,displayMaterialSku} from '../specMaterial.js';
import ProplexViewer from './ProplexViewer.js';
import {api} from '../api.js';
import {can} from '../auth.js';
import {ROLES,lookups,loadLookups} from '../lookups.js';
import SupplierPick,{SupplierNew,supplierList} from './SupplierPick.js';
import PriceImport from './PriceImport.js';
import UnifiedPriceTransfer from './UnifiedPriceTransfer.js';

// Таблицы прайса, у строк которых есть свой поставщик
const SUP_TABLES=new Set(['articles','glass','reinf_catalog','hw_articles','hardware']);

const role=new Map(ROLES.map(x=>[x.v,x.t]));
const norm=x=>String(x||'').toLowerCase().replace(/ё/g,'е').trim();
const collator=new Intl.Collator('ru',{numeric:true});
const label=x=>x||'Общие';
const tables=['mount_fixings','seam_layers','kit_rules','systems','articles','reinf_catalog','hw_catalogs','hw_articles','glass','hw_kits','hw_options','colors','acc_colors','coatings','mosq_meshes','install_services','glass_bars','glass_options','hardware','hw_items'];
function mapPrices(data,rules,aliases={},marks=new Map()){
  const rows=[];
  const index=t=>new Map((data[t]||[]).map(r=>[+r.id,r]));
  const systems=index('systems'),hw=index('hw_catalogs'),sets=index('hardware');
  const byBrand=sharedSeries(systems.values());
  const mounting=new Set([...(data.mount_fixings||[]).flatMap(r=>[r.article_id,r.add_article_id]),...(data.seam_layers||[]).map(r=>r.article_id),...(data.kit_rules||[]).filter(r=>r.cond==='install').map(r=>r.article_id)].filter(Boolean).map(Number));
  for(const t of tables)for(const r of data[t]||[]){
    const add=(path,field='price',unit=r.unit||'шт',note='',currency=r.currency||'KZT',name=r.name)=>{
      const slat=t==='glass' && r.category==='Ламбри';
      const technicalSku=t==='glass'?r.formula||'':r.sku||r.code||'';
      const sku=displayMaterialSku({t,id:r.id,field,sku:technicalSku},aliases);
      unit=unit||'шт';
      if(slat)unit='м';
      const key=t+':'+r.id+':'+field;
      const rule=rules.get(key)||{},original=path;
      if(rule.folder)path=rule.folder.split(' › ');
      rows.push({original,record:r,rule,eligible:t!=='systems'&&unit!=='%',key,t,id:r.id,field,path,sku,technicalSku,name,unit,note,currency,off:r.active==0,slat,mark:marks.get(key)??null,value:slat?+r[field]/10:r[field],
        search:norm([...path,...original,sku,technicalSku,name,note,r.formula].join(' '))});
    };
    if(t==='systems'&&r.material==='alu')add(profileFolder(r,'','Базовая ставка'),'price_kg','кг','Базовая цена системы',r.price_kg_cur||'KZT');
    if(t==='articles'&&!r.reinf_cat_id){
      const s=systems.get(+r.system_id)||byBrand(r), k=r.role||'', type=role.get(k)||k;
      let group=k.startsWith('reinf_')?'Армирование':k==='addon'?'Доборы и соединители':
        k.startsWith('seal')?'Уплотнители':k.startsWith('mosq')?'Москитные сетки':
        mounting.has(+r.id)?'Монтаж':/^(spacer|igu_)/.test(k)?'Заполнения':
        /^(sill|drip|flashing|slope)/.test(k)?'Подоконники и откосы':k==='kit'?'Комплектующие':
        s?'Профильные системы':label(r.category||'Комплектующие');
      const path=s?profileFolder(s,k,group):group==='Монтаж'?[group,'Материалы']:group==='Заполнения'?[group,'Материалы стеклопакетов']:[group,type||'Общие'];
      add(path,'price',r.unit,[type,s?.material==='alu'&&+r.weight_kg_m>0&&+s.price_kg>0?'При нуле — расчёт по массе':''].filter(Boolean).join(' · '));
    }
    if(t==='reinf_catalog')add(['Армирование','Каталог металла'],'price','м','Для всех привязанных систем',r.currency||'KZT',[r.code,r.shape,r.dims,r.thickness_mm?r.thickness_mm+' мм':''].filter(Boolean).join(' · '));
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
 components:{MaterialCard,ProplexViewer,SupplierPick,SupplierNew,PriceImport,UnifiedPriceTransfer},
 props:{jump:Object},
 emits:['saved'],
 template:`
 <div class="price-tree">
   <div class="pt-search">
    <button class="btn btn--ghost btn--xs pt-fold" type="button" @click="foldersOpen=!foldersOpen" :aria-expanded="foldersOpen">{{foldersOpen?'Скрыть папки':'Папки'}}</button>
    <input type="search" v-model="q"  :placeholder="path.length?'Поиск в группе':'Поиск по артикулу или названию'" aria-label="Поиск позиций">
    <label><input type="checkbox" v-model="active"> Только активные</label>
    <label><input type="checkbox" v-model="zero"> Без цены</label>
    <label title="Цену поставила программа. Настоящую цену нужно взять у поставщика"><input type="checkbox" v-model="cond"> Условная цена <small v-if="condCount">{{condCount}}</small></label>
    <select v-model="sup" class="pt-supflt" aria-label="Поставщик" title="Показать позиции одного поставщика">
      <option value="">Все поставщики</option><option value="none">Без поставщика</option>
      <option v-for="s in supList" :key="s.id" :value="s.id">{{s.name}}</option>
    </select>
    <button class="btn btn--ghost btn--xs" @click="reset">Сбросить</button>
    <div v-if="canTransfer" class="pt-transfer"><button class="btn btn--xs" :disabled="!exportRows.length||!transferReady" @click="transfer='export'">↓ Выгрузить Excel</button><button class="btn btn--ghost btn--xs" :disabled="!transferReady" @click="transfer='import'">↑ Загрузить Excel</button><button class="btn btn--ghost btn--xs" :disabled="!transferReady" @click="externalImport=true" title="Прайс произвольного формата от поставщика">Другой прайс</button></div>
   </div>
   <p v-if="error" class="alert alert--error" role="alert">{{error}} <button type="button" class="link-btn" @click="error='';saveFailed=false">Понятно</button></p>
   <p v-if="loading" class="muted">Загрузка справочников…</p>
   <div v-else class="pt-body" :class="{expanded:foldersOpen}">
    <div class="pt-side"><nav aria-label="Папки прайса" class="pt-nav">
      <button type="button" @click="choose([])" :class="{chosen:!path.length}">Все позиции <small>{{found.length}}</small></button>
      <div :class="{root:g.path.length===1}" v-for="g in folders" :key="g.id" class="pt-node" :style="{paddingLeft:((g.path.length-1)*9)+'px'}">
        <button v-if="g.child" :aria-expanded="!!expanded[g.id]" :aria-label="g.title" @click="expanded[g.id]=!expanded[g.id]">{{expanded[g.id]?'▾':'▸'}}</button><span v-else>·</span>
        <button :title="g.path.join(' › ')" @click="choose(g.path)" :class="{chosen:g.id===JSON.stringify(path)}">{{g.title}} <small>{{g.n}}</small></button>
      </div>
    </nav>
    <aside v-if="current" class="pt-preview">
      <b>{{current.sku||'Позиция'}} · {{current.unit}}</b>
      <span>{{current.name}}</span>
      <img v-if="photo.src" :src="photo.src" :alt="photo.kind">
      <small>{{photo.src?photo.kind:'Чертёж не загружен'}}</small>
      <proplex-viewer v-if="photo.model" :key="current.key" :sku="current.technicalSku" :name="current.name"/>
    </aside></div>
    <section class="pt-grid">
      <div class="pt-top"><b>{{path.join(' › ')||'Все позиции'}} · {{filtered.length}}</b>
        <span role="status">{{pending.size?'Сохранение…':msg}}</span>
      </div>
      <div class="pt-tools">
       <button @click="edit(null)" :disabled="!ready">＋ Добавить товар</button>
       <button :disabled="!current" @click="openCard(current)">Изменить</button>
       <button v-if="canTransfer" :disabled="!canCopy(current)||busy||!!pending.size" @click="copyProduct(current)">Копировать товар</button>
       <button v-if="current&&cardSupported(current)" @click="edit(current)" title="Единица, группа, активность и коэффициент">Настройки прайса</button>
       <button :disabled="!path.length||!groupRows.length||!ready" @click="groupEdit" title="Выберите папку слева">% Наценка группы</button>
       <button v-if="canSup" :disabled="!supRows.length||(!path.length&&!q&&!sup)" @click="supGroup" title="Выберите папку слева или найдите позиции — поставщик назначится всем показанным">⇄ Поставщик группы</button>
       <button v-if="cond&&canTransfer" :disabled="!filtered.length||markBusy" @click="confirmMarks(filtered)" title="Снять пометку у всех показанных позиций. Цены не изменятся">✓ Цены верны ({{filtered.length}})</button>
       <button v-if="undoMarks.length" :disabled="markBusy" @click="returnMarks">↶ Вернуть пометку ({{undoMarks.length}})</button>
       <button @click="reload" :disabled="!!pending.size">↻ Обновить</button>
      </div>
      <div class="pt-scroll">
       <table><thead><tr><th>Артикул</th><th>Наименование</th><th class="pt-c-sup">Поставщик</th><th class="pt-c-unit">Ед.</th><th class="pt-c-k">Коэф.</th><th>Цена</th></tr></thead>
       <tbody><tr v-for="r in visible" :key="r.key" :class="{picked:current?.key===r.key}" @click="selected=r.key" @dblclick="openCard(r)">
         <td :title="r.technicalSku!==r.sku?'Технический код: '+r.technicalSku:''">{{r.sku||'—'}}</td><td><button class="pt-edit" @click.stop="openCard(r)" title="Карточка товара">{{r.name}}</button> <strong v-if="r.off">Отключено</strong>
         <small>{{[...r.path.slice(path.length),r.note].filter(Boolean).join(' · ')}}</small></td>
         <td class="pt-c-sup" @click.stop @dblclick.stop>
          <select v-if="supCan(r)" class="pt-sup" :class="{'is-none':!supOf(r),'is-cat':supFromCat(r)}" :value="r.record.supplier_id??''" :disabled="!canSup||supBusy" :title="supFromCat(r)?'Как у каталога фурнитуры. Выберите, чтобы задать товару своего поставщика':'Поставщик позиции'" @change="setSup(r,$event.target)">
            <option value="">{{supFromCat(r)?supName(supOf(r)):'—'}}</option>
            <option v-for="s in supList" :key="s.id" :value="s.id">{{s.name}}</option>
            <option value="+">＋ Новый поставщик…</option>
          </select>
         </td>
         <td>{{r.unit}}</td><td><button v-if="r.eligible&&ready" class="pt-edit" @click.stop="edit(r)" :title="r.rule.factor!=null?'Свой коэффициент':r.rule.group_factor!=null?'Группа':'Без наценки'">{{r.rule.factor!=null?'×':r.rule.group_factor!=null?'Г ':'×'}}{{format(r.rule.factor??r.rule.group_factor??1)}}</button></td><td @dblclick.stop><label><input type="text" inputmode="decimal" :aria-label="'Цена '+r.name+' '+r.note" :value="drafts[r.key]??format(r.value)" :readonly="pending.has(r.key)" placeholder="—"
            @focus="selected=r.key;$event.target.select()" @input="drafts[r.key]=$event.target.value" @keydown.esc.prevent="cancel(r,$event.target)" @keydown.enter.prevent="$event.target.blur()" @change="save(r,$event.target)">{{r.currency==='KZT'?'₸':r.currency}}</label><button v-if="isCond(r)" class="pt-cond" type="button" :disabled="!canTransfer||markBusy" @click.stop="confirmMarks([r])" title="Условная цена. Нажмите, если она верна" :aria-label="'Условная цена. Подтвердить: '+r.name">условная ✓</button></td>
       </tr></tbody></table>
       <p v-if="!filtered.length">Нет позиций. Сбросьте фильтры или выберите другую папку.</p>
      </div>
      <div class="pt-foot"><span>Enter или Tab сохраняет цену · Esc отменяет ввод</span>
       <template v-if="pages>1"><button :disabled="!page" @click="turn(-1)">←</button>{{page+1}} / {{pages}}<button :disabled="page+1>=pages" @click="turn(1)">→</button></template>
      </div>
    </section>
   </div>
 <dialog class="pt-card" ref="card" @cancel="busy && $event.preventDefault()" @keydown.stop @close="form=null">
  <form v-if="form" @submit.prevent="commit">
   <b>{{form.copy?'Копирование товара':form.supGroup?'Поставщик группы':form.group?'Наценка группы':form.row?form.row.sku||'Редактирование':'Новый товар'}}</b>
   <template v-if="form.copy">
    <small>Исходный товар: {{form.copy.name}}. Новая карточка неактивна; правила расчёта и привязки не копируются.</small>
    <label>Новый артикул<input v-model.trim="form.sku" required maxlength="40"></label>
    <label>Название<input v-model.trim="form.name" required maxlength="120"></label>
    <label><input type="checkbox" v-model="form.copyPhoto"> Скопировать фото из справочника</label>
   </template>
   <template v-else-if="form.supGroup">
    <strong>{{path.join(' › ')||(q?'Найдено: '+q:'Позиции поставщика')}}</strong>
    <span>Поставщик назначится {{form.n}} поз. — всем показанным с учётом поиска и фильтров, на всех страницах. Отменить можно в «Истории изменений».</span>
    <label>Поставщик<supplier-pick v-model="form.supplier" empty="— без поставщика —"/></label>
   </template>
   <template v-else-if="form.group">
    <strong>{{path.join(' › ')}}</strong>
    <span>Изменятся {{form.keys.length}} позиций с учётом фильтров на всех страницах. Личные коэффициенты сохранят приоритет. Новые товары в выборку не входят.</span>
   </template>
   <template v-else>
    <label v-if="!form.row">Артикул<input v-model.trim="form.sku" required></label>
    <template v-if="!form.row">
     <label>Система<select v-model="form.system"><option :value="null">Общий материал</option><option v-for="s in source.systems" :value="s.id">{{s.name}}</option></select></label>
     <label>Назначение<select v-model="form.role"><option v-for="r in roles" :value="r.v">{{r.t}}</option></select></label>
     <label>Закупочная цена, ₸<input required type="number" min="0" step="0.001" v-model.number="form.price"></label>
    </template>
    <label>Наименование<input required v-model.trim="form.name" :readonly="form.fixedName"></label>
    <label v-if="form.unit!=null">Единица измерения<input required v-model.trim="form.unit" list="pt-units"></label>
    <datalist id="pt-units"><option v-for="u in ['шт','м','м²','кг','г','компл']" :key="u" :value="u"></option></datalist>
    <label v-if="form.supplier!==undefined">Поставщик<supplier-pick v-model="form.supplier" :empty="form.row&&supFromCat(form.row)?'как у каталога: '+supName(supOf(form.row)):'— не указан —'" :disabled="!canSup"/></label>
    <label v-if="form.active!=null"><input type="checkbox" v-model="form.active"> Активен</label>
    <template v-if="form.row?.eligible||!form.row">
     <label>Группа прайса<input list="pt-folders" v-model.trim="form.folder" placeholder="По назначению"></label>
     <datalist id="pt-folders"><option v-for="g in paths" :value="g"></option></datalist>
     <small>Можно ввести новую группу. Перенос сбросит групповую наценку. Назначение в расчёте сохранится.</small>
    </template>
    <img v-if="form.row && photo.src" :src="photo.src" :alt="photo.kind">
   </template>
   <template v-if="ready && !form.copy && !form.supGroup && (form.group||!form.row||form.row.eligible)">
    <label>Коэффициент продажи<input type="text" inputmode="decimal" v-model.trim="form.factor" :placeholder="format(form.row?.rule.group_factor??1)"></label>
    <small>1,10 добавит 10% после обычной наценки. Очистите поле для сброса.</small>
   </template>
   <strong role="alert" v-if="failure">{{failure}}</strong>
   <div class="pt-tools"><button :disabled="busy">Сохранить</button><button type="button" :disabled="busy" @click="$refs.card.close()">Отмена</button></div>
  </form>
 </dialog>
 <material-card v-if="cardRow" :row="cardRow" @close="cardRow=null" @saved="cardSaved"/>
 <supplier-new ref="supNew"/>
 <unified-price-transfer v-if="transfer" :mode="transfer" :rows="exportRows" :context="exportContext" :unavailable="filtered.length-exportRows.length" @close="transfer=''" @done="afterImport"/>
 <price-import v-if="externalImport" @close="externalImport=false" @done="afterImport"/>
 </div>`,
 data:()=>({photoIndex:{},aliases:{},cardRow:null,busy:false,roles:ROLES,selected:null,form:null,failure:"",rules:new Map(),ready:false,source:{},foldersOpen:false,q:'',path:[],page:0,active:false,zero:false,cond:false,marks:new Map(),markBusy:false,undoMarks:[],sup:'',supBusy:false,loading:true,error:'',msg:'',rows:[],expanded:{},drafts:{},pending:new Set(),saveFailed:false,transfer:'',externalImport:false,complete:false}),
 async mounted(){
   await this.reload();
   if(!this.jump)return;
   if(this.jump.zero){this.zero=true;this.msg='Показаны позиции без цены. Проверьте артикулы из расчёта.';return;}
   const {sku,key}=this.jump;
   this.q=sku||'';
   await this.$nextTick();
   const hits=this.filtered.filter(r=>key?r.key===key:r.sku===sku||r.technicalSku===sku);
   if(hits.length!==1){this.msg='Выберите нужный артикул и проверьте его группу.';return;}
   this.selected=hits[0].key;
   this.page=Math.floor(this.filtered.indexOf(hits[0])/60);
   await this.$nextTick();
   const input=this.$el.querySelector('tr.picked input');
   input?.scrollIntoView({block:'center'});input?.focus({preventScroll:true});
   this.msg='Проверьте цену за единицу. Enter сохранит её в общем прайсе.';
 },
 methods:{
 async reload(){
   this.loading=true;this.complete=false;this.error="";this.msg="";
   if(!can('cost')){this.error='Для просмотра закупочных цен нужно право на себестоимость.';this.loading=false;return;}
   const data={},failed=[];
   for(let i=0;i<tables.length;i+=4)await Promise.all(tables.slice(i,i+4).map(async t=>{
     try{data[t]=(await api.adminList(t)).data;}catch(e){failed.push(t);}
   }));
   this.source=data;this.ready=false;
   try{const r=await api.materialPhotoIndex();this.photoIndex=r.data||{};this.aliases=r.aliases||{};}catch{this.photoIndex={};this.aliases={};}
   try{await loadLookups('suppliers');}catch{failed.push('поставщики');}
   try{await this.loadRules();}catch{failed.push('коэффициенты');}
   try{this.marks=new Map((await api.priceMarks()).data.map(r=>[r.price_key,+r.price]));}catch{failed.push('пометки условных цен');}
   this.rebuild();this.loading=false;this.complete=!failed.length;
   if(failed.length)this.error='Не загружены справочники — '+failed.join(', ');
 },
 async afterImport(){await this.reload();this.$emit('saved');},
 async loadRules(){this.rules=new Map((await api.priceRules()).data.map(r=>[r.price_key,r]));this.ready=true;},
 rebuild(){this.rows=mapPrices(this.source,this.rules,this.aliases,this.marks);},
 // ----- Условная цена: пометка живёт, пока стоит то же число и его не подтвердили -----
 isCond(r){return r.mark!=null&&r.record[r.field]!=null&&+r.record[r.field]===r.mark;},
 async confirmMarks(list){
   const rows=list.filter(r=>this.isCond(r));
   if(!rows.length||this.markBusy)return;
   if(rows.length>1&&!window.confirm('Считать цены верными у '+rows.length+' поз.? Пометка «условная» снимется, цены не изменятся.'))return;
   await this.saveMarks(rows.map(r=>r.key),true);
 },
 async returnMarks(){await this.saveMarks(this.undoMarks,false);},
 async saveMarks(keys,on){
   this.markBusy=true;this.error='';this.msg='';
   try{
     await api.confirmPriceMarks(keys,on);
     const set=new Set(keys);
     for(const r of this.rows)if(set.has(r.key)){
       if(on){this.marks.delete(r.key);r.mark=null;}
       else{r.mark=+r.record[r.field];this.marks.set(r.key,r.mark);}
     }
     this.undoMarks=on?keys:[];
     this.msg=on?'✓ Цена подтверждена · '+keys.length+' поз.':'✓ Пометка возвращена · '+keys.length+' поз.';
   }catch(e){this.error='Пометка не сохранена · '+e.message;}
   finally{this.markBusy=false;}
 },
 cardSupported(r){return !!materialRef(r);},
 canCopy(r){return !!r&&['articles','hw_articles','hw_kits','glass_bars'].includes(r.t)&&!r.record?.reinf_cat_id;},
 copyProduct(r){if(!this.canCopy(r)||this.form||this.pending.size||!this.canTransfer)return;this.show({copy:r,sku:'',name:r.name.slice(0,112)+' (копия)',copyPhoto:true,factor:''});},
 openCard(r){if(!r||this.form||this.cardRow||this.pending.size||this.supBusy)return;this.selected=r.key;if(this.cardSupported(r)&&this.canTransfer)this.cardRow=r;else this.edit(r);},
 async cardSaved(){this.cardRow=null;await this.reload();this.msg='✓ Карточка сохранена';this.$emit('saved');},
 show(form){this.form=form;this.failure='';this.$refs.card.showModal();this.$refs.card.scrollTop=0;},
 groupEdit(){this.show({group:true,keys:this.groupRows.map(r=>r.key),factor:''});},
 // ----- Поставщик: у строки, у всей папки и в карточке -----
 supCan(r){return SUP_TABLES.has(r.t);},
 supCat(r){return r.t==='hw_articles'?(this.source.hw_catalogs||[]).find(c=>c.id==r.record.catalog_id)?.supplier_id??null:null;},
 supOf(r){return this.supCan(r)?(r.record.supplier_id??this.supCat(r)):null;},
 supFromCat(r){return r.record.supplier_id==null&&this.supCat(r)!=null;},
 supName(id){return lookups.suppliers.find(s=>s.id==id)?.name||'—';},
 supApply(rows,id){
   const seen=new Set();
   for(const r of rows){
     if(seen.has(r.record))continue;
     seen.add(r.record);r.record.supplier_id=id;
     const cached=lookups[r.t]?.find(x=>x.id==r.id);
     if(cached)cached.supplier_id=id;
   }
 },
 async setSup(r,select){
   const old=r.record.supplier_id??'';
   let v=select.value;
   if(v==='+'){
     select.value=old;
     const created=await this.$refs.supNew.open();
     if(!created)return;
     v=String(created.id);
   }
   const id=v===''?null:+v;
   if(id===(old===''?null:+old))return;
   this.supBusy=true;this.error='';this.msg='';
   try{
     await api.assignSupplierTo({[r.t]:[r.id]},id);
     this.supApply([r],id);
     this.msg='✓ '+(r.sku||r.name)+' · '+(id==null?(this.supFromCat(r)?'поставщик как у каталога':'без поставщика'):this.supName(id));
     this.$emit('saved');
   }catch(e){this.error='Поставщик не сохранён · '+(r.sku||r.name)+' · '+e.message;}
   finally{this.supBusy=false;select.value=r.record.supplier_id??'';}
 },
 supGroup(){this.show({supGroup:true,n:new Set(this.supRows.map(r=>r.t+':'+r.id)).size,supplier:null,factor:''});},
 edit(row){
   if(this.form||this.pending.size)return;
   const a=row?.record;
   if(row)this.selected=row.key;
   this.show({row,system:null,role:'kit',sku:'',price:0,name:row?.name||'',fixedName:!!a&&a.name==null,
     active:a?(a.active==null?null:!!+a.active):true,unit:a?a.unit:'шт',supplier:!row?null:this.supCan(row)?(a.supplier_id??null):undefined,
     folder:(row?.path||this.path).join(' › '),factor:row?.rule.factor==null?'':String(+row.rule.factor)});
 },
 async commit(){
   if(this.busy)return;
   const f=this.form,v=f.factor===''?null:Number(f.factor.replace(',','.'));
   this.failure='';
   if(f.copy){
     this.busy=true;
     try{const r=await api.duplicateMaterialCard(f.copy.t,f.copy.id,{sku:f.sku,name:f.name,copy_photo:f.copyPhoto});this.$refs.card.close();await this.reload();this.reset();this.q=r.data.sku;const row=this.rows.find(x=>x.t===f.copy.t&&+x.id===+r.data.id);if(row){this.selected=row.key;this.cardRow=row;}this.msg='✓ Копия создана (неактивна)';this.$emit('saved');}
     catch(e){this.failure=e.message;}finally{this.busy=false;}return;
   }
   if(f.supGroup){
     this.busy=true;
     try{
       const rows=this.supRows,items={};
       for(const r of rows)(items[r.t]??=new Set()).add(+r.id);
       for(const t in items)items[t]=[...items[t]];
       await api.assignSupplierTo(items,f.supplier);
       this.supApply(rows,f.supplier);
       this.msg='✓ Поставщик «'+(f.supplier==null?'не указан':this.supName(f.supplier))+'» · '+f.n+' поз.';
       this.$emit('saved');this.$refs.card.close();
     }catch(e){this.failure=e.message;}
     finally{this.busy=false;}
     return;
   }
   if(f.folder?.length>500){this.failure='Сократите название группы';return;}
   if(v!==null&&(!Number.isFinite(v)||v<1||v>9999||Number(v.toFixed(4))!==v)){this.failure='Допустимо от 1 до 9999, до четырёх дробных знаков';return;}
   this.busy=true;
   let partial=false;
   try{
     if(f.group)await api.setPriceRules({keys:f.keys,group:true,factor:v});
     else {
       if(!f.name||f.unit==='')throw Error('Проверьте название и единицу');
       let r=f.row;
       if(!r){
         if(!f.sku||!this.source.articles)throw Error('Проверьте артикул и доступность материалов');
         const {data}=await api.adminCreate('articles',{sku:f.sku,name:f.name,unit:f.unit,system_id:f.system,supplier_id:f.supplier??null,role:f.role,price:f.price,currency:'KZT',active:f.active?1:0,count_mode:'item'});
         this.source.articles.push(data);this.rebuild();partial=true;
         r=f.row=this.rows.find(x=>x.t==='articles'&&x.id==data.id);
         this.selected=r.key;
       }else{
         const changes={};
         if(!f.fixedName&&f.name!==r.name)changes.name=f.name;
         if(f.unit!=null&&f.unit!==r.record.unit)changes.unit=f.unit;
         if(f.active!=null&&f.active!==!!+r.record.active)changes.active=+f.active;
         if(f.supplier!==undefined&&(f.supplier??null)!==(r.record.supplier_id??null))changes.supplier_id=f.supplier??null;
         if(Object.keys(changes).length){
           const {data}=await api.adminUpdate(r.t,r.id,changes);
           Object.assign(r.record,data);partial=true;
           Object.assign(lookups[r.t]?.find(x=>x.id==r.id)||{},data);
         }
       }
       const folder=f.folder&&f.folder!==r.original.join(' › ')?f.folder:null;
       if(r.eligible&&this.ready&&(folder!==(r.rule.folder??null)||v!==(r.rule.factor==null?null:+r.rule.factor)))
         await api.setPriceRules({keys:[r.key],factor:v,folder});
     }
     partial=true;
     if(this.ready)await this.loadRules();
     if(f.sku){this.active=this.zero=this.cond=false;this.q=f.sku;this.choose([]);}
     this.msg='✓ Сохранено';this.$refs.card.close();
   }catch(e){this.failure=(partial?'Часть данных сохранена. ':'')+e.message;}
   finally{if(partial){this.rebuild();this.$emit('saved');}this.busy=false;}
 },
   format(x){return x==null?'':Number(x).toLocaleString('ru-RU',{maximumFractionDigits:6});},
   choose(path){this.foldersOpen=false;this.path=path;this.expanded[JSON.stringify(path)]=true;this.page=0;this.turn(0);},
   turn(n){this.page+=n;this.$el.querySelector('.pt-scroll')?.scrollTo(0,0);},
   reset(){this.q='';this.sup='';this.active=this.zero=this.cond=false;this.expanded={};this.choose([]);},
   cancel(r,input){delete this.drafts[r.key];input.value=this.format(r.value);input.blur();},
   async save(r,input){
     if(this.pending.has(r.key)||!(r.key in this.drafts))return;
     const raw=input.value.trim().replace(/\s/g,'').replace(',','.');
     if(!/^\d+(\.\d{1,6})?$/.test(raw)||!Number.isFinite(+raw)){
       this.saveFailed=true;this.error='Цена не сохранена. Введите число от нуля. Прежнее значение восстановлено.';this.cancel(r,input);return;
     }
     this.pending.add(r.key);this.msg='';this.error='';this.saveFailed=false;
     try{
       const {data}=await api.adminUpdate(r.t,r.id,{[r.field]:+raw*(r.slat?10:1)});
       r.record[r.field]=data[r.field];r.value=r.slat?+data[r.field]/10:data[r.field];
       const cached=lookups[r.t]?.find(x=>x.id==r.id);
       if(cached)cached[r.field]=data[r.field];
       this.$emit('saved');this.msg='✓ '+(r.sku||r.name)+' · '+this.format(r.value);
     }catch(e){this.saveFailed=true;this.error='Не сохранено · '+(r.sku||r.name)+' · '+e.message;}
     finally{delete this.drafts[r.key];this.pending.delete(r.key);input.value=this.format(r.value);}
   }
 },
 computed:{
   canTransfer(){return can('catalog')&&can('cost')},
   transferReady(){return this.complete&&!this.loading&&!this.pending.size&&!this.supBusy&&!this.busy},
   exportRows(){return this.filtered.filter(r=>r.t!=='systems'||can('rules'))},
   exportContext(){return [this.path.join(' › ')||'Все группы',this.sup==='none'?'Без поставщика':this.sup!==''?this.supName(this.sup):'',this.q?'Поиск: '+this.q:'',this.active?'Только активные':'',this.zero?'Без цены':'',this.cond?'Условная цена':''].filter(Boolean).join(' · ')},
   visible(){return this.filtered.slice(this.page*60,this.page*60+60)},
   current(){return this.visible.find(x=>x.key===this.selected)||this.visible[0]},
   photo(){const r=this.current;if(!r)return {};const orig=materialPhoto(r.technicalSku,false,r.name,r.record.slot);const src=catalogPhotoUrl(r,this.photoIndex);return src?{...orig,src,kind:'Фото из справочника'}:orig},
   paths(){return [...new Set(this.rows.map(r=>r.path.join(' › ')))]},
   groupRows(){return this.filtered.filter(r=>r.eligible)},
   found(){
     const words=norm(this.q).split(/\s+/),sup=this.sup;
     return this.rows.filter(r=>(!this.active||!r.off)&&(!this.zero||!+r.value)&&(!this.cond||this.isCond(r))&&(sup===''||(sup==='none'?this.supCan(r)&&this.supOf(r)==null:this.supOf(r)==sup))&&words.every(w=>r.search.includes(w)));
   },
   condCount(){return this.rows.filter(r=>this.isCond(r)).length;},
   supList(){return supplierList().filter(s=>+s.active!==0);},
   supRows(){return this.filtered.filter(r=>this.supCan(r));},
   canSup(){return can('catalog','purchase');},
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
 watch:{q(){this.page=0;},active(){this.page=0;},zero(){this.page=0;},cond(){this.page=0;},sup(){this.page=0;},pages(n){this.page=Math.max(0,Math.min(n-1,this.page));}},
};

