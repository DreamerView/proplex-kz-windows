import AhAssembly from './AhAssembly.js';
import {groupNames,groupRows} from '../aluNodes.js';
import {books,series} from './Manuals.js';
import {ahCards} from '../ahIndex.js';
import MaterialPhoto from './MaterialPhoto.js';
const sheets={
 AWD65:{frame:[17,25],bar:[13,25],leaf:[17,35,36],glass:[24,27,28],bottom:[22,35,36]},
 CS45:{frame:[40,41],bar:[42],glass:[19,20,21],leaf:[31,41],bottom:[31]},
 GF50:{glass:[3,100,114],facade:[99,109,110,111,115,116]},
 S45:{frame:[9,12],glass:[16],bar:[12],leaf:[22]},
};
const instructions={
 frame:'Сверьте число углов рамы, внутренние и наружные камеры. Выравнивающий уголок и обжимная закладная выполняют разные функции.',
 leaf:'Сверьте открывание и углы каждой створки. При развороте проверьте боковые стороны, верх и примыкание к порогу.',
 bar:'Проверьте оба торца каждой детали. На кресте учитывайте концы разрезанного импоста и направление непрерывного.',
 glass:'Сверьте толщину, штапик, оба контура уплотнения, опорные и дистанционные подкладки. Расстановка зависит от открывания.',
 joint:'Проверьте угол, габарит стыка, крепление обеих рам, герметизацию и терморазрыв.',
 facade:'Сверьте каждое примыкание ригеля, соединитель, опоры заполнения, прижим, крышку, дренаж и опоры стоек.',
 bottom:'Проверьте длину порога, адаптер под створкой, заглушки и нижнее уплотнение.',
 fit:'Проверьте тип открывания, массу створки, петли и крепёж под выбранную серию.'
};
export default {
 components:{MaterialPhoto,AhAssembly},props:['result','sku','photos','cost','access','sys'],
 data(){return {group:'',active:'',docs:[],groupNames,instructions}},
 computed:{
  a(){return this.result.alu_review},rows(){return groupRows(this.result)},
  groups(){return Object.keys(groupNames).filter(k=>this.rows.some(b=>b.group===k))},
  shown(){return this.rows.filter(b=>b.group===this.group)},
  chosen(){return this.shown.find(b=>b.key===this.active)||this.shown[0]},
  book(){return series(this.a.code)},
  related(){return this.book==='AH'?ahCards.filter(k=>k[2]===this.chosen?.sku):[]},
  pages(){
   if(this.book==='AH')return [...new Set(ahCards.filter(x=>x[2]===this.chosen?.sku).map(x=>x[0]))];
   if(/^DORO-AWD65-[TZ]$/.test(this.a.code)&&['frame','leaf','bottom'].includes(this.group))return [this.group==='bottom'?22:17,this.a.code.endsWith('Z')?35:36];
   return sheets[this.book]?.[this.group]||[];
  },
  url(){const file=this.docs.find(x=>x.name.startsWith('TECHPDF-'+this.book+'-'));return file?'/api/files/'+file.id:books[this.book]?.[2]},
  selectedCheck(){return this.a.checks.find(x=>x.sku===this.chosen?.sku)}
 },
 watch:{sku:{immediate:true,handler(){this.select()}},result(){this.select()}},
 methods:{
  pickPart(sku){const row=this.rows.find(x=>!x.reserve&&x.sku===sku);if(row){this.group=row.group;this.active=row.key}},
  select(){const row=this.rows.find(x=>x.sku===this.sku)||this.rows[0];this.group=row?.group;this.active=row?.key},
  n(x){return Number(x).toLocaleString('ru-RU',{maximumFractionDigits:3})},
  async refresh(e){if(!e.target.open||this.docs.length)return;try{const r=await fetch('/api/manufacturer-manuals',{cache:'no-store'});if(r.ok)this.docs=(await r.json()).manuals||[]}catch{}}
 },
 template:`<details v-if="rows.length" class="node-library" :open="!!sku" @toggle="refresh">
 <summary>Узлы и комплектующие · {{rows.length}} позиций</summary>
 <ah-assembly v-if="a.code?.startsWith('AH-')" :result="result" @pick="pickPart"/>
 <div class="tech-actions"><select aria-label="Группа деталей" v-model="group"><option v-for="g in groups" :value="g">{{groupNames[g]}}</option></select>
 <select aria-label="Деталь узла" :value="chosen?.key" @change="active=$event.target.value"><option v-for="x in shown" :value="x.key">{{x.sku}} · {{x.name}}</option></select></div>
 <div class="tech-row" v-if="chosen">
 <div class="node-picture"><material-photo :key="chosen.sku" :sku="chosen.sku" :name="chosen.name" :cuts="result.cuts" :photos="photos"/></div>
 <span><b>{{chosen.sku}} · {{chosen.name}}</b>
 <small>{{chosen.reserve?'В резерве':'На изделие'}} · {{n(chosen.net)}} {{chosen.unit}} <template v-if="cost"> · {{chosen.no_price?'без цены':n(chosen.cost)+' ₸'}}</template></small>
 <small v-if="chosen.al_est||chosen.provisional">{{chosen.al_est?'Комплектацию сверить. ':''}}{{chosen.provisional?'Цена ориентировочная.':''}}</small>
 <small v-if="selectedCheck">{{selectedCheck.ref}} · учтено {{selectedCheck.actual}} из {{selectedCheck.n}}</small>
 <small v-if="access&&chosen.al_source">{{chosen.al_source}}</small>
 <small v-for="name in chosen.rules">{{name}}</small>
 </span></div>
 <p>{{instructions[group]}}</p>
 <p v-for="k in related" :key="k[0]+k[1]+k[2]"><b>{{k[1]}} · стр. {{k[0]}}</b> {{k[3]}} · {{k[4]?k[4]+' мм':''}} {{k[5]?k[5]+' кг/м':''}} {{k[6]}}</p>
 <small v-if="chosen?.reserve">Оценка до сверки, в закупку и раскрой не включена.</small>
 <div class="tech-actions"><template v-for="page in pages"><a v-if="url" :href="url+'#page='+page" target="_blank" rel="noopener">Стр. {{page}} ↗</a><small v-else>Стр. {{page}}</small></template>
 <a v-if="access" :href="'/bases?sys='+sys+'&tab=params'" target="_blank" rel="noopener">Источники ↗</a>
 <a v-if="access" :href="'/catalog/articles?sys='+sys+'&q='+encodeURIComponent(chosen?.sku||'')" target="_blank" rel="noopener">Материалы ↗</a></div>
 <small v-if="pages.length&&!url">PDF можно прикрепить в разделе «Каталоги и узлы».</small>
 <div v-for="x in shown" class="tech-row" :key="x.key"><button type="button" class="btn btn--sm" :aria-pressed="chosen?.key===x.key" @click="active=x.key">{{x.sku}}</button><span>{{x.reserve?'Резерв · ':''}}{{n(x.net)}} {{x.unit}}</span><b v-if="cost">{{x.no_price?'—':n(x.cost)+' ₸'}}</b></div>
 </details>`
};