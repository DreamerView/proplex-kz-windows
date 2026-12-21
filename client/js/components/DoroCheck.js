// Independent catalogue cross-check. Never writes to a calculation, order or cutting list.
// Sheet numbers are printed section numbers. Dimensions are in mm.
const sheets = {
  CS45: ['8-2 Окно','8-3 Окно + глухое','8-4 Штульп','9-2 Дверь наружу','9-3 Дверь внутрь с импостом','9-4 Дверь наружу с импостом','9-5 Две створки внутрь','9-6 Две створки наружу','9-7 Фрамуга и T','9-8 Фрамуга и Z'],
  GOLD: ['7-2 Окно','7-3 Окно + глухое','7-4 Штульп','8-2 Дверь','8-3 Две створки с импостами','8-4 Фрамуга'],
  AWD: ['3-7 Рама 54 / створка 74','3-7 Рама 63 / створка 83','3-7 Рама 76 / створка 96','6-1 Дверь Z','6-2 Дверь T','5-4 Повороты','6-3 Дверь в оконной раме'],
  GF: ['7-1 Monticelli MAKALU','7-2 Master','7-3 Сухарь 4001','7-4 Сухарь 4002','7-5 Угловая обработка','7-6 Усиленная опора','7-7 Опорный кронштейн','7-8 Подвесной кронштейн','7-9 Изоляция']
};
const titles = {CS45:"Dora · CS45",AWD:"Dora · AWD 65",GOLD:'Dora · 45 Серия',GF:'Dora GF50'};
const stocks = [1004,1005,1006,1007,1008,1009,1011,1013,1014,1016,1017];
const ranges = {CS45:[6,10,16,20,24],AWD:[22,24,26,28,30,32,34,36,38],GF:Array.from({length:30},(_,i)=>4+i*2),GOLD:[6,24]};
const num = v => Math.round(v*1000)/1000;
const fmt = v => String(num(v)).replace('.',',');
const isTop = (k,i) => k==='GOLD'?i===5:k==='CS45'&&i>=8;
const isDouble = (k,i) => i===2 || i>=(k==='GOLD'?4:6);
function check(ok){if(!ok)throw new Error('Проверьте размеры, положение оси и выбранный узел.')}
function glass(k,t,put){
  const i=ranges[k].indexOf(t); check(i>=0);
  if(k==='GOLD')return put('Штапик',(t===6?'4550':'4551')+' по 4-1. На 2-2 есть расхождение, сверить образец.');
  if(k==='GF'){
    const g=Math.floor(i/3);
    put('5-1 · стойка / ригель','19-'+(1870-i%3)+' / 19-'+(1867-i%3));
    put('Термомост',['—','—','1181101','1181102','1181103','1181104','1181105','1181106','1181102 + 1181104','1181103 + 1181104'][g]);
    put('ISO 4762 / DIN 7981','5,5 × '+(20+6*g));
    put('Базовая опора',g?'GF50.500'+g+'.00':'—');
    put('Подкладки 100 мм · 3 / 1 мм',['10×2 / 10×1','14×1 / 14×1','20×1 / 20×1','26×1 / 26×1','32×1 / 32×1','38×1 / 38×1','44×1 / —','50×1 / —','56×1 / —','62×1 / —'][g]);return;
  }
  put('4-1 · штапик','AWD75.0'+(k==='AWD'?40-Math.floor(i/3):[40,39,38,49,49][i]));
  put('Уплотнение снаружи / внутри','EPDM0001 / EPDM000'+(k==='AWD'?5-i%3:[3,4,4,5,3][i]));
}
function facade({i,rail,post,n,angle,t},put){
  check(Number.isInteger(n)&&n>0&&n<=10000);
  if(i<4){
    const j=rail-2003;check(Number.isInteger(j)&&j>=(i<2?1:0)&&j<=14);
    put('Ригель','GF50.'+rail+'.XX');
    if(i<2){
      const x=[[35,55,74.8,89.5,99.5,109.5,110.5,125,124.5,138.5,155.6,153.5,163.5,177.5],
               [49.3,69.3,89,103.8,113.8,123.8,124.8,139.3,138.8,152.8,169.9,167.8,177.8,191.8]][i][j-1];
      put(i?'Master PP0455.50':'Monticelli 5507',n+' шт.');put('X, мм',fmt(x));put('Крепление','WN127 3,9 × 14 · количество по схеме');
    }else{
      const len=[36.5,33,53,72.8,87.5,97.5,107.5,108.5,123,122.5,136.5,153.5,151.5,161.5,175.5][j];
      const xs=[[10,24.5],[10,23],[10,38],[10,i===2?37:36.4,55],[10,44,70],[10,49,80],[10,54,90],[10,54,91],[10,45,78,105],[10,45,78,105],[10,48,88,119],[10,55,94,131],[10,53,94,129],[10,60,101,143],[10,53,88,123,157]][j];
      put('Сухарь GF50.'+(i===2?'4001':'4002')+'.L'+len,n+' × '+fmt(len)+' мм');
      put('Без пропила',fmt(n*len)+' мм');put('X1…X'+xs.length+', мм',xs.map(fmt).join(' / '));
      put('ISO 4762 · 5,5 × 13',n*xs.length+' шт.');put('Доп. крепление','WN127 3,9 × 14 по схеме');
    }
  }else if(i===4){
    const y=[[48.92,22.03,7.97,10.16],[48.69,23.64,12.09,10.35],[48.74,25.61,16.41,10.64],[49.09,28.01,21,11.03],[49.77,30.91,26,11.55],[50.85,34.45,31.51,12.21],[52.42,38.79,37.76,13.06],[54.61,44.2,45,14.14],[57.64,53.6,53.6,15.56]][(angle-10)/5];
    check(y); put('Y1…Y4, мм',y.map(fmt).join(' / '));
  }else if(i===5){
    check(t>=28); const g=Math.floor((t-28)/6)+1;
    put('Винты · 5,5 × '+(38+6*g),g===1?5*n+' шт.':'СБ-1 · '+9*n+' шт. / СБ-2 · '+14*n+' шт.');
    put('Усиленная опора','GF50.511'+g+'.СБ-1'+(g>1?' или СБ-2':''));
    put('Свыше 500 кг','Требуются испытания и специализированный расчёт по листу 7-6');
  }else{
    const j=stocks.indexOf(post);check(j>=0);
    const L=[193,213,233,248,258,268,283,298,313,323,338][j],a=[38,58,77,92,101,111,125,138,155,165,111][j];
    put('Стойка','GF50.'+post+'.XX');
    if(i===8){
      put('Пластина 180 × L, мм',[130,150,170,185,195,205,220,235,250,245,275][j]);
      put('Изоляция FST.50.50'+String(post-1000).padStart(3,'0'),'55 × '+[70,90,110,125,135,145,160,175,190,200,215][j]+' мм');
    }else{
      put('Опора GF.8201L'+L,n+' шт.');put('Сухарный элемент GF50.'+(post+2000)+'.L150S',n+' шт.');
    }
    put('A / B, мм',a+' / '+(j===10?178:j===9&&i!==7?165:'—'));
  }
}
function awd({i,n,m},put){
  check(Number.isInteger(n)&&n>0&&n<=10000&&Number.isInteger(m)&&m>=0&&m<=10000);
  if(i<=2){
    const sku=['75.20-94','75.20-93','75.50-98'][i];
    put('Рама AWD65.'+['01.02','03.04','05.06'][i],sku+' · по '+n+' шт. 10,3 и 18,5 мм');
    put('Створка AWD65.'+['07.08','09.10','11.12'][i],sku+' · по '+n+' шт. 5,1 и 26,5 мм');
    put('Закладные без пропила',fmt(n*60.4)+' мм');
    if(m&&i<2)put('Импост AWD65.'+(i?'14.04':'13.02'),'AWD75.043 и AWD75.044 · по '+m+' шт. × '+(i?'26,9':'18')+' мм');
    if(m&&i===2)put('Импост 15.06','На 3-7 нет длины закладной. Не подставлять 14.04.');
    if(m&&i<2)put('Вариант угла импоста',sku+' · 10,3 + 18,5 мм вместо Т-стыка');
  }else if(i===5){
    put('Поворот 90°','AWD65.02.29');put('90°–180°','AWD65.01.27 · адаптер AWD75.042');
  }else{
    put('Рама',i===6?'AWD65.01.02 + AWD65.24.25':i===3?'AWD65.18.19':'AWD65.16.17');
    if(i!==6)put('На '+n+' углов рамы','75.50-97 + 75.50-98 · по '+n+' шт.');
    put('Створка AWD65.'+(i===3?'22.23':'20.21'),'75.50-98 + 75.51-98 · по '+n+' шт.');
    if(i===6)put('6-3 · стык створок','AWD65.22.23 / AWD65.20.21');
    put('6-4 · Штульп T / Z','AWD65.32.33 / 34.35');
    put('Порог 14 / 25 мм','AWD65.36.37 / 46.47');
    put('Нарезка','Сверить длины дверных закладных с изготовителем');
  }
}
function examples({k,i,w,h,x,y},put){
  const gold=k==='GOLD',door=i>=3,top=isTop(k,i),double=isDouble(k,i),fixed=i===1,bar=door&&!top&&i>=4;
  const mm=(a)=>{check(Number.isFinite(a)&&a>0);return fmt(a)};
  let perimeter=0;
  const rect=(a,b)=>mm(a)+' × '+mm(b)+' мм';
  function fill(a,b){perimeter+=2*(a+b);return rect(a,b)}
  check(w>0&&h>0&&(!double&&!fixed||x>0&&x<w)&&(!top&&!bar||y>0&&y<h));
  const dw=!door?(gold?[71.8,51.2,38.3]:[70,49.5,37.5])[i]:gold?[71.8,38.4,60.5][i-3]:top?(i===8?70.5:53.5):double?50:95;
  const dh=!door?(gold?71.8:70):gold?(top?47.5:46):i===9?42.5:59.5;
  const sh=(top?y:h)-dh,widths=double?[x-dw,w-x-dw]:[w-(fixed?x:0)-dw];
  put('Габариты',rect(w,h));
  put('Рама '+(gold?'4510':top?'CS45.01 / .04':door?'CS45.04':'CS45.01'),'2 × '+mm(h)+' и '+(door?1:2)+' × '+mm(w)+' мм');
  if(door)put('Порог '+(gold?'2049':'CS45.07'),mm(w-(gold?(top?158:113.8):top?(i===8?192:158):151))+' мм');
  if(top){
    put('Адаптеры '+(gold?'4512':i===8?'CS45.10':'CS45.11'),'2 × '+mm(y-(gold?17.2:15.7))+' и '+mm(w-(gold?75.4:72.5))+' мм');
    put('Штапики фрамуги · по 2',rect(w-(gold?83.8:82),h-y-(gold?93.2:105.5)));
    put('Сверить перед резкой',gold?'H₁ × 3 в ведомости, четыре вертикали по контурам. Проверить B₁ = H₁ − 196.':'В таблице CS45.04, на разрезе CS45.01. Сверить раму, закладные и количество H₁.');
    put('Фрамуга · импост',mm(w-(gold?83.8:82))+' мм');
    put('Фрамуга · заполнение',fill(w-(gold?94:96),h-y-(gold?73:75.5)));
  }
  if(fixed){
    put('Импост '+(gold?'4520':'CS45.03'),mm(h-(gold?83.8:82))+' мм');
    put('Глухое заполнение',fill(x-(gold?73:75.5),h-(gold?94:96)));
    put('Штапик глухой · по 2',rect(x-(gold?63.2:61.5),h-(gold?113.8:126)));
  }
  const profile=gold?(door?'4581':'4580'):!door?'CS45.02':([3,5,7,8].includes(i)?'CS45.05':'CS45.06');
  widths.forEach((sw,j)=>{
    const id=' №'+(j+1);
    put('Створка '+profile+id,rect(sw,sh));
    const gw=sw-(gold?(door?(double?149:150):100):door?160:134);
    if(bar){
      put('Импост створки'+id,mm(sw-(gold?138.6:146))+' мм');
      put('Верх'+id,fill(gw,h-y-(gold?137:155)));
      put('Низ'+id,fill(gw,y-(gold?111:119.5)));
      const g1=gold?h-y-156.5:i===4?sh-y-137.5:h-y-[0,0,0,0,0,185,137.5,187][i];
      put('Штапики F / G₁ / G₂'+id,[sw-(gold?138.6:i===7?150:146),g1,y-(gold?130.7:i===7?147.5:149.5)].map(mm).join(' / ')+' мм');
    }else{
      put('Заполнение'+id,fill(gw,sh-(gold?(top?196:door?150:100):door?160:134)));
      const f=sw-(gold?(door?138.6:double?92.5:90):door?146:120);
      const g=top?y-(gold?216.1:i===8?249.5:232.5):sh-(gold?(door?168.6:120):door?190:164);
      put('Штапики F / G'+id,mm(f)+' / '+mm(g)+' мм');
    }
    if(!gold&&door)put('Адаптер CS45.13'+id,mm(sw-66)+' мм');
  });
  if(double)put('Штульп '+(gold?'4511':door?'CS45.08':'CS45.09'),mm(sh-(gold?54:66))+' мм');
  put('Каждый контур заполнений',fmt(perimeter/1000)+' м');
  const total=widths.reduce((a,b)=>a+b,0);
  if(gold){
    put('CON-01',fmt(2*(total+widths.length*sh)/1000)+' м');
    put('CON-02',fmt((double?2*w+3*(top?sh:h):i===3?total+2*sh:2*(total+sh))/1000)+' м');
  }else{
    const seal=top?6*sh+3*total:door?4*sh+(i===3?3:4)*widths[0]:double?2*total+3*sh:8*(total+sh);
    put(door?'EPDM0043':'EPDM0057',fmt(seal/1000)+' м · по примеру');
    if(!door)put('Сверить уплотнения','В примере 8 серии обозначения отличаются от карты 4-1');
  }
  const fc=door?2:4,sc=widths.length*4;
  const corner=gold?'03-132-L42.2':door&&!top?'08.02-39.9 × 34':'08.02-26.9 × 41,6';
  put('Углы рамы',corner+' · '+fc+' шт.');
  put('Углы створок',(gold?(door?'03-136':'03-131')+'-L42.2':door?'08.02-39.9 × 34':'08.02-26.9 × 41,6')+' · '+sc+' шт.');
  if(!gold)put('CLS.00.W0160',(door?(top?16:10):fc+2*sc)+' шт. по таблице');
  if(fixed||top||bar)put(gold?'4553 · 28,4 мм':'CS45.14 · 26,9 мм',double&&bar?'Сверить число закладных для двух импостов':'2 шт.');
  if(!gold)put('PVC.CS.01',(top?14:10)+' шт. по примеру');
  if(gold&&double)put('DIN7981-4.2×35',Math.ceil(sh/250)*(i===2?2:1)+' шт. · шаг 250 мм, вверх'+(i===2?' × 2':''));
  if(gold&&door)put('Заглушки порога','PVCP.45.01 A/B');
  if(double)put('Заглушки штульпа',gold?'PVCP.45.02 A/B':door?'PVCP.WD75.005 A/B':'PVCP.CS.4504 A/B');
  if(!gold&&i===6)put('Проверить 9-5','Для F₂ в каталоге стоит L₁. Для разных створок нужна сверка.');
}
export function calculate(s){
  const rows=[],put=(a,b)=>rows.push([a,String(b)]);
  check(sheets[s.k]?.[s.i]);
  if(s.k==='GF')facade(s,put);
  else if(s.k==='AWD')awd(s,put);
  else examples(s,put);
  if(s.k!=='GF'||s.i<=3||s.i===5)glass(s.k,s.t,put);
  return rows;
}

// Точные позиции таблицы 4-1. Не интерполировать между толщинами.
const variants = {
  'DORO-CS45':['CS45',0], 'DORO-CS45-D':['CS45',3],
  'DORO-AWD65-54':['AWD',0], 'DORO-AWD65-63':['AWD',1], 'DORO-AWD65-76':['AWD',2],
  'DORO-AWD65-Z':['AWD',3], 'DORO-AWD65-T':['AWD',4]
};
export function doroFit(code,t){
  if(!Object.hasOwn(variants,code))return null;
  const [k,i]=variants[code], mm=ranges[k], valid=mm.includes(t);
  const pair=[];
  if(valid)glass(k,t,(_,v)=>pair.push(v));
  return {k,i,t,valid,mm,pair,spans:mm.map(v=>[v,v])};
}
// При создании нового шаблона сохраняем сторону петель и направление схемы.
export function doroTemplate(list,current,group,root){
  if(/^GOLD-45-[DW]$/.test(current?.code) && ['door','window'].includes(group))
    return list.find(s=>s.code===(group==='door'?'GOLD-45-D':'GOLD-45-W'));
  const fit=doroFit(current?.code,24);
  if(!fit||!['door','window'].includes(group))return null;
  if(group==='window')return list.find(s=>s.code===(fit.k==='CS45'?'DORO-CS45':fit.i<3?current.code:'DORO-AWD65-63'));
  if(fit.k==='CS45')return list.find(s=>s.code==='DORO-CS45-D');
  const dirs=new Set();
  function walk(n){
    if(!n)return;
    if(/^door_(out|in)_/.test(n.sash))dirs.add(n.sash.startsWith('door_out_')?'T':'Z');
    for(const child of n.children||[])walk(child);
  }
  walk(root);
  if(dirs.size>1)return null;
  const side=[...dirs][0]||(fit.i===4?'T':'Z');
  return list.find(s=>s.code==='DORO-AWD65-'+side);
}

export default {
  name:'DoroCheck',
  props:{start:{type:Object,default:null}},
  created(){
    if(!this.start)return;
    const {k,i,w,h}=this.start;
    this.k=k;this.i=i;
    if(ranges[k]?.includes(this.start.t))this.t=this.start.t;
    if(w>0 && h>0){this.w=w;this.h=h;this.x=this.start.x??w/2;this.y=this.start.y??h/2}
  },
  data:()=>({sheets,titles,stocks,k:'CS45',i:0,w:1400,h:2100,x:700,y:900,t:24,n:4,m:2,rail:2004,post:1004,angle:30}),
  computed:{
    sizes(){return this.k==='CS45'||this.k==='GOLD'},
    showX(){return this.sizes&&(this.i===1||isDouble(this.k,this.i))},
    showY(){return this.sizes&&this.i>=4},
    fill(){return ranges[this.k].filter(t=>this.k!=='GF'||this.i!==5||t>=28)},
    rails(){return Array.from({length:15},(_,j)=>2003+j).filter(r=>this.i>=2||r>=2004)},
    results(){try{return calculate(this)}catch{return []}}
  },
  methods:{
    reset(){this.i=0;this.t=24;this.n=4;this.y=900},
    change(){if(!this.fill.includes(this.t))this.t=this.fill[0];if(!this.rails.includes(this.rail))this.rail=2004;this.y=isTop(this.k,this.i)?this.h-400:900}
  },
  template: `
    <div style="display:grid;gap:10px;min-width:0;overflow-wrap:anywhere" @keydown.enter.stop.prevent>
      <small v-if="start?.reference">Открыт типовой пример. Перенесены серия и основная толщина, для CS45 также размеры из полей. Сверьте лист, оси и количество стыков с чертежом.</small>
      <small>Проверка по техническому каталогу. Без цен и записи в заказ. До сверки с цехом не использовать для производства.</small>
      <label>Серия<select v-model="k" @change="reset" style="width:100%;min-height:40px">
        <option v-for="(label,id) in titles" :key="id" :value="id">{{label}}</option>
      </select></label>
      <label>Лист и конструкция<select v-model.number="i" @change="change" style="width:100%;min-height:40px">
        <option v-for="(label,id) in sheets[k]" :key="id" :value="id">{{label}}</option>
      </select></label>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(136px,100%),1fr));gap:8px">
        <template v-if="sizes">
          <label>Ширина, мм<input style="width:100%" v-model.number="w" type="number" step="any" min="1"></label>
          <label>Высота, мм<input style="width:100%" v-model.number="h" type="number" step="any" min="1"></label>
          <label v-if="showX">{{i===1?'Глухая до оси J₂':'До оси J₁'}}, мм<input style="width:100%" v-model.number="x" type="number" step="any" min="1"></label>
          <label v-if="showY">От низа до оси, мм<input style="width:100%" v-model.number="y" type="number" step="any" min="1"></label>
        </template>
        <template v-if="k==='GF'">
          <label v-if="i<4">Ригель<select v-model.number="rail" style="width:100%"><option v-for="r in rails" :key="r" :value="r">{{r}}.XX</option></select></label>
          <label v-if="i===4">Угол<select v-model.number="angle" style="width:100%"><option v-for="a in 9" :key="a" :value="5+a*5">{{5+a*5}}°</option></select></label>
          <label v-if="i>=6">Стойка<select v-model.number="post" style="width:100%"><option v-for="p in stocks" :key="p" :value="p">{{p}}.XX</option></select></label>
        </template>
        <label v-if="k==='GF' && i!==4 && i!==8 || k==='AWD' && i!==5">{{k==='AWD'?'Углов каждого типа':i<4?'Торцов ригеля':'Комплектов'}}<input style="width:100%" type="number" min="1" v-model.number="n"></label>
        <label v-if="k==='AWD' && i<3">Т-стыков<input style="width:100%" type="number" min="0" v-model.number="m"></label>
        <label v-if="k!=='GF'||i<4||i===5">Заполнение, мм<select v-model.number="t" style="width:100%"><option v-for="g in fill" :key="g" :value="g">{{g}}</option></select></label>
      </div>
      <div aria-live="polite">
        <div v-if="!results.length">Проверьте габариты и положение осей.</div>
        <div v-for="row in results" :key="row[0]" style="display:grid;grid-template-columns:42% 1fr;gap:8px;border-top:1px solid var(--c-line,currentColor);padding:7px 0"><span>{{row[0]}}</span><b>{{row[1]}}</b></div>
      </div>
    </div>`
};
