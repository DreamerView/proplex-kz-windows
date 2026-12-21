import {ahCards} from '../ahIndex.js';
import {can} from '../auth.js';
import {uploadFile} from '../upload.js';

const gold='https://gold.com.kz/docs/';
export const books={
 GF50:['Dora · GF50',121,gold+'Технический каталог GF50.pdf',[
 [2,'2-1 · Кнопка и EPDM-манжета'],[3,'2-2 · Вес стеклопакета и дренажный носик'],[4,'2-3 · Нагрузки, крепёж, допуски и примыкания'],[5,'2-4 · Параметры системы'],[6,'Сечение стойки'],[7,'Сечение ригеля'],[8,'8–11 · Теплоизоляция сечений'],[13,'13–18 · Стойки, масса, Ix, Iy, Wx, Wy'],[19,'19–26 · Ригели и инерция'],[27,'27–29 · Вставки стоек'],[30,'Сухари 4001 и 4002'],[31,'31–32 · Дополнительные профили'],[33,'33–38 · Прижимы и крышки'],[39,'39–41 · Опоры стекла'],[42,'Кронштейны и опоры'],[43,'43–44 · Угловые сечения'],[46,'Уплотнители Seçil'],[47,'ПВХ и термомосты'],[48,'Уплотнители фальца'],[49,'Крепёжные винты'],[50,'50–55 · Комплектующие, дренаж, кнопки'],[56,'56–60 · Опоры и пластины'],[61,'61–63 · Комплекты опор'],[64,'64–67 · Сухари 4001'],[67,'67–71 · Сухари 4002'],[71,'71–76 · Кронштейны и основания'],[76,'76–84 · Вставки и соединение стоек'],[85,'85–90 · Нижние опорные комплекты'],[90,'90–95 · Верхние подвесные комплекты'],[96,'96–97 · Углы SE1 и SE3'],
 [99,'5-1 · Порядок сборки фасада'],[100,'5-2 · Подкладки, шаг винтов, герметизация'],[101,'5-3 · Нижнее примыкание'],[102,'5-4 · Верхнее примыкание'],[103,'5-5 · Боковое примыкание'],[104,'5-6 · Узел у перекрытия'],[105,'5-7 · Низ на стальной опоре'],[107,'5.1-1 · Таблица остекления 4–62 мм'],
 [109,'7-1 · Кнопка Monticelli 5507'],[110,'7-2 · Кнопка Master PP0455.50'],[111,'7-3 · Сухарь 4001, 90°'],[112,'7-4 · Сухарь 4002, 10–50°'],[113,'7-5 · Разметка Y1–Y4 по углу'],[114,'7-6 · Усиленные опоры 5111–5116'],[115,'7-7 · Опорный кронштейн снизу'],[116,'7-8 · Подвесной кронштейн сверху'],[117,'7-9 · Стальная опора и изоляция'],[118,'7-10 · Несущий AN-075'],[119,'7-11 · Опорный AW-075'],[120,'7-12 · Усиленный AN-120'],[121,'7-13 · Усиленный AW-120']]],
 CS45:['Dora · CS45',56,'',[[7,'Сечения'],[14,'Комплектующие'],[19,'Остекление'],[20,'Размещение подкладок'],[21,'Установка опоры'],[23,'Окна'],[31,'Двери'],[39,'Сборка и монтаж'],[40,'CS45.01 и 02 · 08.02-26.9'],[41,'CS45.04–06 · 08.02-39.9'],[42,'Соединение импоста CS45.03'],[44,'Типовые окна'],[49,'Типовые двери']]],
 AWD65:['Dora · AWD 65',38,'',[[4,'Характеристики'],[12,'Сечения'],[19,'Комплектующие'],[21,'CLS.00.W0160 · выравнивающий уголок'],[22,'Заглушки адаптера порога'],[24,'Опора стеклопакета'],[25,'AWD75.043 и 044 · длины Т-закладных'],[27,'Остекление'],[28,'Схемы подкладок'],[30,'Окна'],[35,'Двери']]],
 S45:['Gold · 45 серия',34,'',[[9,'Сечения'],[12,'Комплектующие'],[16,'Остекление'],[19,'Окна'],[22,'Двери'],[26,'Типовые окна'],[31,'Типовые двери']]],
 AWD75:['Gold · AWD 75',0,gold+'AWD 75.pdf',[]],
 GOLD:['Gold · 08-22',0,gold+'Каталог 08-22.pdf',[]],
 AH:['AL HAUSE',113,'',[[82,'Связанные детали · сечения, не инструкция по сборке'],...ahCards.map(([p,series,sku,name,wall,mass,note])=>[p,[series,sku,name,wall?wall+' мм':'',mass?mass+' кг/м':'',note].filter(Boolean).join(' · ')])]],OTHER:['Другие производители',0,'',[]]
};
export const series=c=>c?.startsWith('AH-')?'AH':c?.startsWith('GOLD-45')?'S45':Object.keys(books).find(k=>c?.includes(k))||'OTHER';
// PDF 109–111. X Monticelli, X Master, длина сухаря, X1…X5 в мм.
const joints=[
 [null,null,36.5,10,24.5],[35,49.3,33,10,23],[55,69.3,53,10,38],[74.8,89,72.8,10,37,55],
 [89.5,103.8,87.5,10,44,70],[99.5,113.8,97.5,10,49,80],[109.5,123.8,107.5,10,54,90],
 [110.5,124.8,108.5,10,54,91],[125,139.3,123,10,45,78,105],[124.5,138.8,122.5,10,45,78,105],
 [138.5,152.8,136.5,10,48,88,119],[155.6,169.9,153.5,10,55,94,131],[153.5,167.8,151.5,10,53,94,129],
 [163.5,177.8,161.5,10,60,101,143],[177.5,191.8,175.5,10,53,88,123,157]
];
// PDF 115–116. Стойка, L, A, B.
const mounts=[[1004,193,38],[1005,213,58],[1006,233,77],[1007,248,92],[1008,258,101],[1009,268,111],[1011,283,125],[1013,298,138],[1014,313,155],[1016,323,101,165],[1017,338,111,178]];
export default {
 props:['code','extras','bars','thickness'],
 data(){return {books,key:series(this.code),docs:[],q:'',page:1,msg:'',saving:false,canUpload:can('training')}},
 computed:{
  book(){return books[this.key]},
  files(){return this.docs.filter(d=>d.name.startsWith('TECHPDF-'+this.key+'-'))},
  url(){return this.files.length?'/api/files/'+this.files[0].id:this.book[2]},
  glazing(){
   return String(this.thickness||'').split('/').map(Number).filter(t=>t>=4&&t<=62&&t%2===0).map(t=>{
    const i=(t-4)/2,g=Math.floor(i/3);
    return {t,post:1870-i%3,rail:1867-i%3,bolt:20+6*g,
      bridge:['—','—','1181101','1181102','1181103','1181104','1181105','1181106','1181102 + 1181104','1181103 + 1181104'][g],
      supports:[g?'GF50.500'+g+'.00':'—',g>=5?'GF50.510'+(g-3)+'.00':'',g>=4?'GF50.511'+(g-3)+'.00':''].filter(Boolean).join(' / ')};
   })
  },
  rail(){return this.number('h','mullion')},
  post(){return this.number('v','frame')},
  joint(){return joints[this.rail-2003]},
  mount(){return mounts.find(m=>m[0]===this.post)},
  pages(){return this.book[3].filter(row=>row.join(' ').toLowerCase().includes(this.q.toLowerCase().trim()))},
  gf(){return this.code==='GF50-STD' && this.key==='GF50'}
 },
 methods:{
  number(dir,role){return Number((this.extras?.['gf50_'+role]||this.bars?.find(b=>b.dir===dir)?.sku||'').split('.')[1])},
  async refresh(){
   try{const r=await fetch('/api/manufacturer-manuals',{cache:'no-store'});if(!r.ok)throw Error();this.docs=(await r.json()).manuals}
   catch{this.msg='Не удалось проверить файлы на сервере. Попробуйте открыть раздел ещё раз.'}
  },
  async add(e){
   const files=Array.from(e.target.files);e.target.value='';this.saving=true;
   try{
    for(const f of files){
     if(!/\.pdf$/i.test(f.name)||!(await f.slice(0,5).text()).startsWith('%PDF-'))throw Error('Выберите PDF');
     const k=/^AL[ _-]*HAUSE/i.test(f.name)?'AH':/^GF50\b/i.test(f.name)?'GF50':/^CS45\b/i.test(f.name)?'CS45':/^AWD\s*65\b/i.test(f.name)?'AWD65':/^45 серия/i.test(f.name)?'S45':this.key;
     const file=new File([f],'TECHPDF-'+k+'-'+f.name,{type:'application/pdf'});
     await uploadFile(file,{purpose:'lesson',onProgress:p=>this.msg=books[k][0]+' · '+Math.round(100*p)+'%'});
    }
    this.msg='Загружено PDF · '+files.length;
   }catch(err){this.msg=err.message}finally{await this.refresh();this.saving=false}
  }
 },
 template:`
 <details class="no-print" style="flex:1 0 100%;min-width:0;white-space:normal;line-height:1.45;text-align:left;padding:8px 0" @click.stop @pointerdown.stop @toggle="$event.target.open && refresh()">
  <summary style="cursor:pointer;font-weight:700;color:var(--c-primary)">Каталоги и узлы · {{book[0]}}</summary>
  <div style="display:grid;gap:10px;padding:10px 0;overflow-wrap:anywhere">
   <select aria-label="Каталог производителя" v-model="key" :disabled="saving" @change="q='';page=1;msg=''" style="width:100%;min-height:42px"><option v-for="(b,k) in books" :value="k">{{b[0]}}</option></select>
   <small v-if="key==='AH'">Издание на 113 страниц. Один артикул может обозначать разные сечения. Сверьте серию, стенку и массу. Подбор по чертежу не подтверждает нагрузку.</small>
   <small v-if="!url">PDF не прикреплён. Доступно оглавление, если оно есть для этой серии.</small>
   <small v-else>{{files.length?'Прикреплённый файл · '+files[0].name.slice(key.length+9):'Ссылка производителя'}} · <a :href="url" target="_blank" rel="noopener">Открыть PDF</a></small>
   <a v-if="!['AH','OTHER'].includes(key)" href="https://gold.com.kz/catalog.php" target="_blank" rel="noopener">Все каталоги Gold на сайте производителя</a>
   <div v-if="gf" style="display:grid;gap:7px;padding:10px;background:var(--c-primary-soft);border-radius:10px">
    <b>1. Узел ригеля {{rail||'—'}} со стойкой {{post||'—'}}</b>
    <template v-if="joint">
     <small>На один торец при 90° · 4001, L {{joint[2]}} мм. Разметка X по 7-3 · {{joint.slice(3).join(' / ')}} мм. ISO 4762 5,5×13 — {{joint.length-3}} шт. и WN127 3,9×14 — 4 шт.</small>
     <small v-if="joint[0]">Кнопка 5507 · X {{joint[0]}} мм либо PP0455.50 · X {{joint[1]}} мм. На торец одна кнопка и два WN127 3,9×14. Сверьте базу отсчёта на чертеже.</small>
     <b>{{extras?.gf50_joint?'Выбран узел '+extras.gf50_joint:'Выберите крепление в каталоге Dora под подсказкой.'}}</b>
    </template>
    <small v-else>Нет карты 7-1…7-3 для этого ригеля. Крепёж не учтён. Проверьте сечение и нагрузку перед заменой на 2003 для сухаря или 2004–2017 для сухаря либо кнопки.</small>
    <small>Угол 10–50° · отдельный сухарь 4002. Подбор вручную по 7-4 и 7-5.</small>
    <b>2. Проверьте опоры и нагрузку</b>
    <small v-if="mount">Листы 7-7 и 7-8 · L {{mount[1]}} мм, A {{mount[2]}} мм{{mount[3]?', B '+mount[3]+' мм':''}}. Основание GF.8201.L{{mount[1]}}. Снизу GF50.{{post+2000}}.L150S. На 7-8 в коде верхнего комплекта L150, в колонке вставки L150S. Уточните обозначение у поставщика. Подбор справочный, проверьте состав по проекту.</small>
    <small>Масса одного заполнения свыше 500 кг требует испытаний и специального расчёта. 1000 кг — предел специальной схемы. Проверьте анкеры на вырыв. Стык по высоте сам по себе не создаёт опору.</small>
    <small>Для AN/AW-075 (0,925 кг) при L &gt; 150 мм и AN/AW-120 (1,367 кг) при L &gt; 200 мм нужны натурные испытания. Проверьте проектный ветер и снег. Значение 1500 Па из таблицы системы нельзя применять ко всем объектам.</small>
    <b>3. Проверьте остекление</b>
    <small v-for="z in glazing" :key="z.t"><b>{{z.t}} мм</b> · стойка 19-{{z.post}}, ригель 19-{{z.rail}}, прижим 19-1864. Винт 5,5×{{z.bolt}}. Термомост {{z.bridge}}. Варианты опор {{z.supports}}. Выбор по массе проверяется отдельно.</small>
    <small>По толщине заполнения выберите строку на стр. 107. Сверьте обе резинки, термомост, винт, опору и подкладки. По листу 5-2 проверьте Lg/10 &lt; Ls &lt; Lg/4, минимум Ls 100 мм. Согласуйте площадь опирания с изготовителем стеклопакета. На стр. 99–100 проверьте дренаж, бутиловую ленту, прижим и крышку.</small>
    <div v-if="url" style="display:flex;gap:10px;flex-wrap:wrap">
     <a v-for="p in [109,110,111,114,115,116,107,100]" :href="url+'#page='+p" target="_blank" rel="noopener">{{books.GF50[3].find(row=>row[0]===p)[1]}}</a>
    </div>
   </div>
   <label v-if="url">Страница PDF <input type="number" min="1" :max="book[1]||undefined" v-model.number="page" style="width:78px"> <a v-if="Number.isInteger(page)&&page>0&&(!book[1]||page<=book[1])" :href="url+'#page='+page" target="_blank" rel="noopener">Открыть стр. {{page}}</a></label>
   <small v-if="book[1]">Указаны страницы PDF ({{book[1]}} стр.). Если файл скачался или открылась обложка, введите номер в просмотрщике. Сверяйте редакцию каталога.</small>
   <input v-if="book[3].length" type="search" v-model="q" placeholder="Найти тему или номер листа" style="width:100%" @keydown.enter.prevent>
   <div style="display:grid;gap:9px;max-height:30vh;overflow:auto">
    <component v-for="[n,title] in pages" :is="url?'a':'span'" :href="url?url+'#page='+n:undefined" target="_blank" rel="noopener">{{n}} · {{title}}</component>
    <small v-if="q&&!pages.length">По этой теме ничего не найдено.</small>
   </div>
   <label v-if="canUpload">Прикрепить PDF для сотрудников
    <small>Выберите серию выше. AL HAUSE, GF50, CS45, AWD 65 и «45 серия» распознаются по началу имени. Для ссылок используется последний файл серии.</small>
    <input style="width:100%" type="file" multiple accept="application/pdf" :disabled="saving" @change="add">
   </label>
   <small role="status">{{msg}}</small>
   <a v-for="f in files" :href="'/api/files/'+f.id" target="_blank" rel="noopener">{{f.name.slice(key.length+9)}} · {{f.created_at}}</a>
  </div>
 </details>`
};
