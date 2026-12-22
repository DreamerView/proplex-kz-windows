// Assembly studies. Read the calculated geometry only. No production allowances.
const mm=x=>Number(x.toFixed(2)).toLocaleString('ru-RU',{useGrouping:false});
const size=r=>mm(r.w)+' × '+mm(r.h);
const valid=r=>r&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.w>0&&r.h>0;
const sideName=['слева','справа','сверху','снизу'];
const dists=(a,b)=>[b.x-a.x,a.x+a.w-b.x-b.w,b.y-a.y,a.y+a.h-b.y-b.h];
const chain=(a,b)=>dists(a,b).map((d,i)=>sideName[i]+' '+mm(d)).join(' · ');
const beads={'XJ-65K07':28,'XJ-65K27':32,'XJ-65K37':40,'XJ-65K17':45,'XJ-75K07':32};
export function studies(r){
 const code=r?.alu_review?.code||'',g=r?.geometry;
 if(!/^AH-(XJ|ASP45|ZJYF45|KD115X|KDTL140)/.test(code)||!Array.isArray(g?.cells))return [];
 const bom=(r.bom||[]).filter(b=>b.sku&&b.net>0);
 const skus=[...new Set(bom.map(x=>x.sku))];
 const find=re=>skus.filter(x=>re.test(x));
 const role=re=>[...new Set(bom.filter(b=>re.test(b.al_role)).map(b=>b.sku))];
 const frame=role(/^frame$/),bar=role(/^mullion$/),leaf=role(/^sash/),bead=role(/^bead$/);
 const corners=find(/^(KDJM|MCJM|ASP-\d+JM)/);
 const xj=code.startsWith('AH-XJ'),slide=code==='AH-KDTL140';
 const cards=[];
 const seat=(key,profiles)=>{
  if(!xj||!profiles.length)return '';
  const small=key==='KDJM322'&&profiles.every(x=>/^XJ-(PQ)?(65|75|85|95)K(01|03|04)(-1\.4)?$/.test(x));
  const large=key==='MCJM045'&&profiles.every(x=>/^XJ-(PQ)?(65|75|85|95)K(11|23|24)$/.test(x));
  return small||large?'Пробная посадка · камера '+(small?'32,5':'42,5')+' мм, закладная по базовому правилу '+(small?'32,2':'42,2')+' мм. Номинальная разность 0,3 мм на всю ширину. Промерить обе камеры после окраски.':'';
 };
 function card(title,kind,parts,notes,warning='',cell=null){
  cards.push({title,kind,parts:[...new Set(parts)],notes:notes.filter(Boolean),warning,cell});
 }
 if(frame.length&&!slide){
  const angle=code.startsWith('AH-ZJYF45-')||code==='AH-ZJYF45'?'KDJM285':xj?(/PQ75K-D|85K-D/.test(code)?'MCJM045':'KDJM322'):'';
  card('Угол рамы','corner',[...frame,...(angle?find(new RegExp('^'+angle+'$')):corners)],[
   'Боковая стойка и верхняя перекладина. Эскиз угла 90° с двумя усами по 45°. Нижний стык с порогом проверяется отдельно.',
   xj?'Свести одноимённые камеры по обе стороны термовставки. Проверить посадку закладных в каждой камере, плоскость полок и непрерывность уплотнения.':'Проверить посадку закладной, совпадение пазов уплотнения и диагонали.',
   seat(angle,frame),angle&&'Кандидат для проверки посадки — '+angle+'.',
   'Контроль на образце до обжима и после него. Сверить диагонали, герметизацию торцов и свободный водоотвод.'
  ],angle&&!skus.includes(angle)?angle+' отсутствует в расчёте. Проверить замену.':'Ширину нарезки и точки обжима определить на образце.');
 }
 if(bar.length){
  const lj=find(/02-?LJ[12]?$/), screw=bar.some(x=>/K22(?:-|$)/.test(x));
  card('Импост · Т-стык','tee',[...frame,...bar,...lj],[
   'Рама непрерывна. Торец импоста подходит к её фальцу. На кресте проверить, какой профиль проходит насквозь и какой прерывается.',
   screw?'K22 имеет винтовые каналы. Проверить крепление по каналам отдельно от варианта с закладными.':lj.length?'Сопоставить соединители с камерами по сечению. Раздельно проверить оба торца, глубину захода и герметизацию.':'Проверить вариант крепления торца, шаблон фрезеровки и герметизацию.',
   ...(g.mullions||[]).filter(m=>[m.len,m.x1,m.x2,m.y1,m.y2].every(Number.isFinite)).map((m,i)=>{
    const span=Math.hypot(m.x2-m.x1,m.y2-m.y1);
    return '№ '+(i+1)+' · '+(m.dir==='v'?'стойка':'ригель')+' · пролёт '+mm(span)+' мм, длина в расчёте '+mm(m.len)+' мм, разница на два конца '+mm(m.len-span)+' мм.';
   })
  ],screw&&lj.length?'В изделии есть K22 и LJ. Проверить принадлежность к разным торцам.':'Разницу длин нельзя автоматически делить поровну между торцами.');
 }
 if(slide)card('Верх и низ раздвижной двери','rail',find(/^KD-TL1400[12346]$/),[
  'Верхняя направляющая TL14001, нижняя TL14002, боковая стойка TL14003, полотно TL14004. Проверить положение рельса TL14006 относительно оси ролика.',
  'По сечениям ширина коробки 140 мм, высота верхней направляющей 50 мм, нижней 40 мм. Проверить зацеп в верхнем пазу при подъёме и в закрытом положении.'
 ],'Нужны ход кареток, допустимая масса и контроль снятия створки.');
 for(const [i,c] of g.cells.entries()){
  if(!valid(c?.light)||!valid(c))continue;
  const label='Поле '+(i+1)+' · ',a=c.reverse,s=c.sash,b=c.b||{};
  if(valid(s)){
   const out=/out/.test(c.type),door=/^door/.test(c.type);
   const chosen=leaf.filter(x=>!xj||!/K(03|04|23|24)(-|$)/.test(x)||(out?/K(04|24)/:/K(03|23)/).test(x));
   const angle=!xj?'':chosen.some(x=>/K2[34]/.test(x))?'MCJM045':chosen.some(x=>/K0[34]/.test(x))?'KDJM322':'';
   card(label+(slide?'полотно':(door?'дверь':'створка')+(out?' наружу':' внутрь')),'leaf',[...frame,...chosen,...(angle?find(new RegExp('^'+angle+'$')):corners),...role(/^seal_contour/)],[
    'Световой проём '+size(c.light)+' мм. Габарит створки '+size(s)+' мм.',
    'Перекрытие света по расчёту, мм · '+chain(s,c.light)+'. Минус означает отступ от кромки света.',
    seat(angle,chosen),angle&&'Угол створки · проверить '+angle+' по обеим камерам.',
    !slide&&'Проверить прижим уплотнения на петлевой и замковой сторонах, проход ручки, зазор при повороте и выход воды наружу.'
   ],slide?'Проверить перехлёст створок и положение зацепа.':angle&&!skus.includes(angle)?'Проверить отсутствие '+angle+' в спецификации.':'Перекрытие света не определяет фурнитурный зазор.',c);
   if(a&&a.sku){
    const bay=Number.isFinite(a.width)&&Number.isFinite(a.height)&&Number.isFinite(a.offset)&&Number.isFinite(a.step)&&Number.isFinite(a.floor);
    const edges=[a.left,a.right,true,a.bottom];
    const mismatch=bay&&[c.w-2*(a.offset+a.step)-s.w,c.h-a.offset-a.step-a.floor-s.h].some(v=>Math.abs(v)>0.1);
    const rods=(r.cuts||[]).filter(k=>k.sku===a.sku).flatMap(k=>k.list||[]).filter(k=>Number.isFinite(k.len));
    const notes=['Рамка '+a.sku+' · '+sideName.filter((_,k)=>edges[k]).join(', ')+'. '+(b.l==='s'||b.r==='s'?'Верх общий. На линии штульпа адаптера нет.':''),
     bay&&'Контур K05 по осям поля · ширина '+mm(a.width)+' мм, высота '+mm(a.height)+' мм.',
     bay?'Схема 4102 · от оси до адаптера '+mm(a.offset)+' мм, далее до створки '+mm(a.step)+' мм. От пола '+mm(a.floor)+' мм. Ширина '+mm(c.w)+' − 2 × '+mm(a.offset+a.step)+' = '+mm(s.w)+' мм. Высота '+mm(c.h)+' − '+mm(a.offset+a.step)+' − '+mm(a.floor)+' = '+mm(s.h)+' мм.':
     Number.isFinite(a.inset)&&'Расчётный сдвиг от базового положения створки '+mm(a.inset)+' мм на сторону. Проверить на образце с рамой, створкой и уплотнителями.',
     rods.length&&'Детали '+a.sku+' по изделию, мм · '+rods.map(k=>mm(k.len)+(k.angle?' ('+k.angle+'°)':'')).join(' + ')+'.',
     code==='AH-XJ75K-D'&&'Проверка посадки K05 · по сечению варианта -1.4 камера 14,4 мм. Для профиля без суффикса проверить ширину отдельно. Не переносить размер между вариантами.',
     'Угол K05 · проверить KDJM141. На нижнем торце проверить примыкание к порогу, непрерывность уплотнения и слив.',
     code==='AH-XJ75K-D'&&'Размер 22,6 мм на сечении 75K05-1.4 сам по себе не подтверждает вычет для профиля без суффикса.'];
    card(label+'разворот K05','reverse',[...chosen,...find(/K05(?:-|$)|^KDJM141$/)],notes,
     mismatch?'Габарит створки расходится со схемой 4102.':!skus.includes(a.sku)||!skus.includes('KDJM141')?'Проверить наличие адаптера и уголка в спецификации.':bay&&code==='AH-XJ75K-D'?'4102 перенесена с 65 мм. Для 75 мм нужна отдельная примерка.':'Не смешивать расчёт от осей и расчёт от светового проёма.',c);
   }
   if(!slide&&b.r==='s')card(label+'штульп','pair',[...leaf,...find(/K08|SHT|ZJYF-4505/)],[
    'Закрепить штульп на пассивной створке при пробной сборке. Проверить очередность закрывания, положение ответных планок, выход шпингалетов и верхнее и нижнее уплотнения.',
    'На общей оси нет неподвижного импоста. Проверить зазор между полотнами после установки заглушек.'
   ],'Зазор определить с установленным комплектом фурнитуры.');
   if(!slide&&door&&['t','n','o'].includes(b.b))card(label+'нижний притвор','bottom',[...chosen,...role(/^threshold/),...find(/65K(10|20)$/)],[
    b.b==='t'?'Порог между стойками. Проверить торцевые примыкания, нижнее уплотнение и выход воды.':'Проверить отметку чистого пола и нижний уплотнитель.',
    'Нижняя кромка полотна от низа поля · '+mm(c.y+c.h-s.y-s.h)+' мм. Учитывать высоту порога отдельно.',
    xj&&'K09 — порог или соединительный профиль. K10 — нижняя планка створки. K20 — вариант для беспорогового узла. Сверить выбранное исполнение.'
   ],'Проверить свободный ход двери по всей дуге открывания.');
  }
  for(const [j,p] of (c.parts||[]).entries()){
   const f=p.glass;
   if(!valid(p.rect)||!Number.isFinite(f?.w)||!Number.isFinite(f?.h)||!(f.w>0&&f.h>0))continue;
   const dw=f.w-p.rect.w,dh=f.h-p.rect.h;
   const pocket=bead.length===1&&/^AH-XJ(65|75)K(14|-D)?$/.test(code)&&beads[bead[0]]?
    beads[bead[0]]+(code.startsWith('AH-XJ75')&&bead[0].startsWith('XJ-65')?10:0):null;
   const rest=pocket&&f.thickness>0?pocket-f.thickness:null;
   card(label+'заполнение '+(j+1),'glass',[...bead,...role(/^seal_glass/),...find(/PODKL/)],[
    'Свет '+size(p.rect)+' мм. Заполнение '+size(f)+' мм. Прибавка по ширине '+mm(dw)+' мм, по высоте '+mm(dh)+' мм.',
    'При симметричной посадке заход по бокам '+mm(dw/2)+' мм, сверху и снизу '+mm(dh/2)+' мм. Проверить зазор до дна фальца.',
    rest!==null&&'Для проверки по справочнику · карман '+mm(pocket)+' − заполнение '+mm(+f.thickness)+' = '+mm(rest)+' мм суммарно на обе стороны.',
    'Снаружи упор и уплотнение, далее заполнение, внутреннее уплотнение и штапик. Для обратного остекления проверить ориентацию. Опоры не должны перекрывать дренаж.'
   ],rest!==null&&rest<=0?'Нет места для двух уплотнений. Проверить штапик.':bead.length>1?'Перечислены штапики всего изделия. Сверить привязку к полю.':'Марку и сжатие уплотнителей проверить с фактическим заполнением.');
  }
 }
 return cards;
}

const sketches={
 corner:['M22 152V22H169V60H60V152Z M22 22L60 60 M32 152V32H169 M50 152V50H169','M39 113V40H119'],
 tee:['M12 19H180V54H12Z M12 29H180 M12 44H180 M70 54V155H122V54 M80 54V155 M112 54V155','M80 85V46H112V85'],
 pair:['M9 35H76V135H9Z M116 35H183V135H116Z M9 56H76 M116 114H183 M33 56V135 M158 35V114','M66 27H107V87H85V144H125'],
 bottom:['M58 8V96H141V8 M58 69H141 M69 8V69 M129 8V69 M13 154H179 M29 154V125H163V154 M44 125V154 M148 125V154','M64 100H135V113H104V123'],
 glass:['M24 22V150H167V120H148V101H104V120H49V22Z M24 120H49 M104 120H148 M61 12V104H93V12 M68 12V97H86V12','M50 66H58V85H50 M96 80H104V98H96 M61 112H93'],
 rail:['M13 15H179V39H13Z M41 39V56 M95 39V56 M149 39V56 M13 138H179V161H13Z M41 138V124 M149 138V124 M51 48V113H88V48Z M105 60V124H141V60Z','M69 138V121 M122 138V129'],
 reverse:['M16 154V16H176V154 M28 154V28H164V154 M52 151V53H140V151Z M52 53L66 67H126L140 53 M66 67V138H126V67','']
};
export default {
 emits:['pick'],props:['result'],data:()=>({index:0,sketches}),
 computed:{list(){return studies(this.result)},item(){return this.list[this.index]||this.list[0]},
 layers(){
  const c=this.item?.cell;
  if(!c)return [];
  const a=[c.light,c.sash],x=Math.min(...a.map(k=>k.x)),y=Math.min(...a.map(k=>k.y));
  const w=Math.max(...a.map(k=>k.x+k.w))-x,h=Math.max(...a.map(k=>k.y+k.h))-y;
  const scale=Math.min(150/w,150/h);
  return a.map(k=>({x:96+(k.x-x-w/2)*scale,y:88+(k.y-y-h/2)*scale,w:k.w*scale,h:k.h*scale}));
 }},
 watch:{result(){this.index=0}},
 template:`<section v-if="item" style="border:1px solid #8296a677;border-radius:9px;padding:10px;margin:10px 0;min-width:0;overflow-wrap:anywhere">
 <b>Сборочные узлы · {{list.length}}</b>
 <p style="font-size:12px">Эскиз для примерки · не для резки. Размеры в мм. Нажмите артикул, чтобы открыть деталь ниже. Список по всему изделию.</p>
 <select style="width:100%;max-width:100%;min-width:0" aria-label="Сборочный узел" v-model.number="index"><option v-for="(x,i) in list" :value="i" :key="i">{{x.title}}</option></select>
 <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:8px">
 <figure style="margin:0;flex:1 1 140px;text-align:center">
 <svg viewBox="0 0 192 176" role="img" :aria-label="item.title" style="width:100%;max-width:220px;background:#f4f8fb;border-radius:8px">
 <g v-if="item.kind==='leaf'" fill="none"><rect v-for="(k,i) in layers" :key="i" :x="k.x" :y="k.y" :width="k.w" :height="k.h" :stroke="i?'#007c80':'#64748b'" :stroke-dasharray="i?null:'4 3'" stroke-width="1.5"/></g>
 <g v-else fill="none" stroke="#274560" stroke-width="2" stroke-linejoin="round">
 <path :d="sketches[item.kind][0]"/><path :d="sketches[item.kind][1]" stroke="#007c80" stroke-width="5"/>
 <path v-if="item.kind==='reverse'" :d="(item.cell.reverse.left?'M40 154V40':'M40 40')+'H152'+(item.cell.reverse.right?'V154':'')+(item.cell.reverse.bottom?'M40 154H152':'')" stroke="#c36b19" stroke-width="6"/>
 </g></svg>
 <figcaption style="font-size:11px">{{item.kind==='leaf'?'Пунктир — свет, бирюзовый — створка':item.kind==='reverse'?'Охра — K05. Схема без масштаба':'Схема без масштаба'}}</figcaption></figure>
 <div style="flex:3 1 220px;min-width:0;line-height:1.45;font-size:13px">
 <div style="display:flex;gap:4px;flex-wrap:wrap"><button type="button" class="btn btn--sm" v-for="sku in item.parts" :key="sku" @click="$emit('pick',sku)" :title="'Показать деталь ниже · '+sku">{{sku}}</button></div>
 <p v-for="line in item.notes" style="margin:6px 0">{{line}}</p>
 <div style="border-inline-start:3px solid #db9235;padding-inline-start:8px">{{item.warning}}</div></div>
 </div></section>`
};
