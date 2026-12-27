// Presentation geometry in local millimetres. Never used for fabrication.
import {scene,realParts} from './facadeWorkshop.js';
import {profileSpec,walls} from './facadeSections.js';
import {jointDetail,jointScene} from './facadeJoints.js';
import {caps,presses,glassRow,adjacentBars} from './facadeGlazing.js';
import {proplex} from './proplex.js';

export const chapters={
 glass:['Стеклопакет','Стёкла и камеры','Дистанционная рамка отделяет стёкла друг от друга.','spacer'],
 glazing:['Прижим и крышка','Прижимная планка','Наружная крышка закрывает крепёж прижимной планки.','press'],
 seal:['Контуры EPDM','Уплотнение','Два контура прилегают к стеклу со стороны улицы и помещения.','seal'],
 assembly:['Каркас фасада','Стойки и ригели','Вертикальная стойка проходит через узел. Ригели примыкают с двух сторон.','rail'],
 post:['Сечение стойки','Фасадная стойка','На торце видны полость профиля и пазы со стороны заполнения.','post'],
 rail:['Сечение ригеля','Ригель','Горизонтальный профиль связывает соседние стойки.','rail'],
 intersection:['Стойка и ригель','Соединение встык','Соединитель входит в полость ригеля.','joint'],
 splice:['Стык стоек','Стык по высоте','Внутренняя вставка соединяет два участка стойки.','sleeve'],
 support:['Опора стеклопакета','Опорные подкладки','Подкладки передают вес заполнения на ригель.','block'],
 drainage:['Водоотвод','Путь воды','Показан условный путь от ригеля к стойке и наружу.','drain'],
 head:['Верхнее примыкание','Верхний узел','Кронштейн связывает стойку с основанием над проёмом.','bracket'],
 sill:['Нижнее примыкание','Нижний узел','Опорный кронштейн расположен у основания стойки.','bracket'],
 jamb:['Боковое примыкание','Боковой узел','Мембрана перекрывает зазор между стеной и профилем.','membrane'],
 slab:['Перекрытие','Межэтажный узел','Кронштейн расположен у торца перекрытия.','bracket'],
 corner:['Угол фасада','Поворот фасада','Два направления остекления сходятся на общей стойке.','post'],
 opening:['Вставная рама','Вставной блок','Внутренний контур рамы располагается между стойками.','insert'],
 thermal:['Терморазрыв','Термовставки','Вставки отделяют наружную часть профиля от внутренней.','thermal'],
 door:['Алюминиевая дверь','Поворот полотна','Петли расположены на одной оси. Ручка движется вместе с полотном.','hinge'],
 threshold:['Дверной порог','Нижний притвор','Уплотнение закрывает зазор между полотном и порогом.','seal'],
 pvc:['Рама ПВХ','Камеры профиля','На срезе видны внутренние перегородки и камера армирования.','steel'],
 steel:['Армирование ПВХ','Стальной вкладыш','Вкладыш заходит в центральную камеру профиля вдоль рамы.','steel'],
 bead:['Штапик ПВХ','Посадка штапика','Штапик со стороны помещения удерживает край стеклопакета.','bead'],
 mullion:['Импост ПВХ','Т-образный стык','Горизонтальный импост примыкает к непрерывному вертикальному.','joint'],
 weld:['Сварной угол ПВХ','Стык под 45°','Два торца сходятся по диагонали. Цветом выделен сварной шов.','weld'],
 sash:['Створка ПВХ','Поворот створки','Показано движение створки вокруг вертикальной оси петель.','hinge'],
 pvcDoor:['Дверь ПВХ','Дверное полотно','Порог остаётся неподвижным при открывании двери.','hinge']
};
export const groups={Фасад:'glazing seal assembly post rail intersection splice support drainage head sill jamb slab corner opening',Алюминий:'thermal door threshold',ПВХ:'pvc steel bead mullion weld sash pvcDoor'};
export const clamp=x=>Math.max(0,Math.min(1,x));
export function ease(x){x=clamp(x);return x*x*(3-2*x)}
export function snapshot({geo,sys,c,cuts,cell,facade,door}){
 const rows=cell?[cell]:geo?.cells||[], gs=rows.flatMap(r=>r.parts?.some(p=>p.glass)?r.parts.map(p=>p.glass):[r.glass]).filter(g=>g&&g.kind!=='panel');
 const forms=[...new Set(gs.map(g=>g.formula||''))], depths=[...new Set(gs.map(g=>+g.thickness).filter(t=>t>0))];
 const p=realParts(geo,cuts,c?.extras,sys?.code),one=a=>a?.length===1?a[0]:'';
 const local=dir=>cell?adjacentBars(geo?.facade_bars||[],cell,dir):[];
 const nearby=dir=>[...new Set(local(dir).map(b=>b.sku).filter(Boolean))];
 const horizontal=local('h');
 const accessory=(field,fallback)=>horizontal.length?one([...new Set(horizontal.map(b=>b[field]).filter(Boolean))]):one(fallback);
 const cap=accessory('cap_sku',p.cap),press=accessory('press_sku',p.press);
 const seal=sys?.code==='GF50-STD'?glassRow(one(depths))?.rail:'';
 const post=profileSpec(sys?.code,'post',one(nearby('v'))||one(p.post)),rail=profileSpec(sys?.code,'rail',one(nearby('h'))||one(p.rail));
 const joint=p.joint.length?jointDetail(rail?.sku,c.extras.gf50_joint):null;
 const frame=one([...new Set((cuts||[]).filter(x=>x.role==='frame').map(x=>x.sku).filter(Boolean))]);
 return {cap,press,seal,glassOnly:c.item==='glass',w:+c.width,h:+c.height,sys:sys?.name||'',frame,post,rail,joint,facade,door,pvc:sys?.material==='pvc',
   formula:one(forms),mm:one(depths)||0,depths:depths.join(' / '),count:gs.length,scope:cell?'Ячейка':'Изделие',selected:cell?.path,
   bars:geo?.facade_bars?.length||0,glassW:gs.length===1?+gs[0].w:0,glassH:gs.length===1?+gs[0].h:0};
}
export function layers(s){
 const t=+s.mm, a=String(s.formula||'').replace(/,/g,'.').split(/\s*[-–—]\s*/).map(k=>Number(k.match(/^\s*(\d+(?:\.\d+)?)/)?.[1]));
 if([3,5,7].includes(a.length)&&a.every(x=>x>0)&&Math.abs(a.reduce((x,y)=>x+y,0)-t)<.1)return a;
 return t>=28?[4,(t-12)/2,4,(t-12)/2,4]:t>8?[4,t-8,4]:[4,10,4,10,4];
}
export function choose(s,prev){
 if(!prev||s.sys!==prev.sys||s.door!==prev.door||s.facade!==prev.facade||s.pvc!==prev.pvc)return s.door?(s.pvc?'pvcDoor':'door'):s.facade?'glazing':s.pvc?'pvc':'glass';
 if(s.formula!==prev.formula||s.depths!==prev.depths||s.selected!==prev.selected)return 'glass';
 if(s.cap!==prev.cap||s.press!==prev.press)return 'glazing';
 if(s.joint?.type!==prev.joint?.type)return 'intersection';
 for(const k of ['rail','post'])if(s[k]?.sku!==prev[k]?.sku)return k;
 if(s.w!==prev.w||s.h!==prev.h||s.bars!==prev.bars)return s.facade?'assembly':s.door?(s.pvc?'pvcDoor':'door'):s.pvc?'sash':'glass';
 return '';
}
const samplePost=profileSpec('GF50-STD','post','GF50.1006.XX'),sampleRail=profileSpec('GF50-STD','rail','GF50.2005.XX');
export function geometry(id,s,t,manual){
 const stage=(a,b)=>ease((t-a)/(b-a)),pulse=stage(.06,.34)*(1-stage(.49,.89)),e=manual??pulse;
 const boxes=[],b=(key,x,y,z,w,d,h,options)=>boxes.push({key,x,y,z,w,d,h,...options});
 const tube=(key,x,y,z,w,d,h,k=2)=>{
  b(key,x,y,z,w,d,k);b(key,x,y,z+h-k,w,d,k);for(let a of [y,y+d-k])b(key,x,a,z+k,w,k,h-2*k)
 };
 const post=s.post||samplePost,rail=s.rail||sampleRail;
 const profile=(spec,x,y,z,len)=>{for(const a of walls(spec))spec.key==='post'?b('post',x+a.x,y+a.y,z,a.w,a.d,len):b('rail',x,y+a.y,z+a.x,len,a.d,a.w)};
 let yaw=-34,pitch=22,zoom=1,model='',space=0;
 const pack=layers(s),mm=pack.reduce((v,n)=>v+n,0);
 function unit(x,Y,z,w,h,sign,gap=0){
  let y=Y;
  for(let j=0;j<pack.length;j++){
   const d=pack[j],base=z+(sign>0?0:-h);
   if(j%2===0)b('glass',x,y,base,w,d,h);
   else{
    const top=z+(sign>0?5:-12);
    tube('spacer',x,y,top,w,d,7,Math.min(.7,d/3));
    b('rubber',x,y,sign>0?z:z-5,w,d,5);
    for(const a of [y,y+d-.55])b('rubber',x,a,top,w,.55,7);
   }
   y+=d+gap;
  }
 }
 if(['glazing','seal','glass'].includes(id)){
  yaw=-65;pitch=13;
  if(id==='glass'){
   const gap=e*12;unit(-76,0,0,152,140,1,gap);yaw=-55;pitch=19;
  }else{
   const L=126,back=mm+7,cover=caps[s.cap]||16,plate=(presses[s.press]||10.6)-6.6;
   profile(rail,-L,back-rail.nose,-25,L);
   for(let sign of [-1,1]){
    unit(-L,0,sign*(8+e*14),L,110,sign);
    const z=sign>0?15:-23;
    for(let i=0;i<2;i++){
     const y=i?mm+e*2:-7-e*19;
     b('seal',-L,y,z,L,7,8);b('seal',-L,y+1,z-1,L,4,10);
     b('rubber',-L,i?y+6:y,z+2,L,2,4);
    }
   }
   const y=-7-plate-26*e;
   b('thermal',-L,-6-8*e,-3,L,mm+10,6);
   for(let i=0;i<mm;i+=5)b('thermal',-L,i-5-8*e,-5,L,1.4,10);
   b('press',-L,y,-25,L,plate,50);
   for(let sign of [-1,1]){
    b('press',-L,y-4,sign>0?21:-24,L,4,3);
    b('cap',-L,y-cover+2-e*24,sign>0?24:-26,L,cover-2,2);
    b('cap',-L,y-4-e*24,sign>0?22:-24,L,2,2);
   }
   b('cap',-L,y-cover-e*24,-26,L,2,52);
   for(const x of [-103,-38,-3]){
    b('bolt',x,y-4,-2,3,back-y+3,4);b('bolt',x-1,y-4,-4,5,4,8);
    for(let k=0;k<8;k++)b('bolt',x,back-k*2-1,-2.6,3,1,5.2)
   }
   zoom=1.12;
  }
 }else if(id==='post'||id==='rail'){
  const v=id==='post';profile(v?post:rail,0,0,0,122);yaw=v?-28-26*e:-60+24*e;pitch=v?48-22*e:20+15*e;
 }else if(id==='intersection'){
  const detail=s.joint||jointDetail(rail.sku,'4001');
  if(detail){
   for(const q of jointScene({post,rail},detail,3)){
    const delay=q.key==='rail'?1:q.key==='post'?0:q.key==='joint'?.27:.42;
    boxes.push({...q,x:q.x+86*e*delay});
   }
   yaw=-39;pitch=29;model=detail.sku;
  }else boxes.push(...scene(id,{explode:e,profiles:{rail,post},joint:''}));
 }else if(id==='thermal'){
  yaw=-58;pitch=22;
  tube('metal',0,0,0,112,21,55);tube('metal',0,42+30*e,0,112,23,55);
  for(const z of [9,42]){
   b('thermal',0,19+15*e,z,112,25,3);
   for(const y of [18,42])b('thermal',0,y+15*e,z-2,112,3,7)
  }
 }else if(['door','pvcDoor','sash'].includes(id)){
  const win=id==='sash',key=id==='door'?'dark':'plastic',H=216,W=Math.min(230,Math.max(72,H*(s.w&&s.h?s.w/s.h:win?.96:.48)));
  const angle=e*1.08,side=win?7:9;
  function frame(x,y,z,w,h,k,leaf){
   const at=(xx,zz,ww,hh)=>b(key,xx,y,zz,ww,7,hh);
   at(x,z,k,h);at(x+w-k,z,k,h);at(x+k,z+h-k,w-2*k,k);
   b(leaf||win?key:'metal',x+k,y,z,w-2*k,7,k);
   if(leaf){
    b('glass',x+k,y+2,z+k,w-2*k,3,h-2*k);
    for(let a of [x+k,x+w-k-1])b('rubber',a,y+1,z+k,1,3,h-2*k);
    if(!win)at(x+k,z+62,w-2*k,9);
    b('dark',x+w-k+1,y-2,H/2-7,k-2,2,16);
    b('bolt',x+w-k/2-1,y-6,H/2,2,6,2);
    b('bolt',x+w-k/2-13,y-7,H/2,14,2,2);
   }
  }
  frame(-6,0,0,W+12,H,6,false);
  for(let z of win?[25,181]:[15,102,185])b('hinge',-2,-3,z,4,4,12);
  const n=boxes.length;frame(0,0,6,W,H-12,side,true);
  for(let q of boxes.slice(n))q.spin=-angle;
  yaw=32;pitch=15;
 }else if(id==='threshold'){
  yaw=-62;pitch=17;
  tube('metal',-120,0,0,120,85,16);for(let j=0;j<7;j++)b('metal',-120,j*4,16,120,2,1);
  b('dark',-120,58,16,120,18,10);
  tube(s.pvc?'plastic':'metal',-120,12,25+e*24,120,44,58);
  for(let y of [16,49])b('seal',-120,y,16+e*24,120,5,9);
  b('glass',-120,20,83+e*24,120,25,41)
 }else if(id==='pvc'||id==='steel'||id==='bead'){
  const exact=proplex(s.frame),item=exact?.polys&&/^Рама/.test(exact.name)?exact:proplex('PR 1.063');
  model=item===exact?s.frame:'PR 1.063';yaw=-59;pitch=19;
  const factor=64/item.h;
  const rings=item.polys[0].map(r=>Array.from({length:r.length/2},(_,i)=>[r[2*i]*factor,64-r[2*i+1]*factor]));
  const holes=rings.slice(1).map(r=>{const a=r.map(p=>p[0]),z=r.map(p=>p[1]);return [Math.min(...a),Math.min(...z),Math.max(...a)-Math.min(...a),Math.max(...z)-Math.min(...z)]}).sort((a,b)=>b[2]*b[3]-a[2]*a[3]);
  const [y,z,d,h]=holes[0];
  b('plastic',-99,0,0,99,0,0,{rings});
  const dx=id==='steel'?57*e:13*e;
  tube('steel',-96+dx,y+3,z+2,96,d-6,h-4,1.6);
  if(id==='bead'){
   const D=64*item.w/item.h;
   unit(-99,13,41,99,78,1);
   b('seal',-99,10,52,99,3,8);
   tube('bead',-99,mm+16+e*26,40+e*8,99,Math.max(7,D-mm-16),20,1.7);
   b('seal',-99,mm+13+e*26,53+e*8,99,3,7);
  }
 }else if(id==='mullion'){
  for(const y of [0,11,44]){const D=y===11?33:11;
   for(const x of [-27,25])b('plastic',x,y,0,2,D,216);
   for(const a of [y,y+D-2])b('plastic',-25,a,0,50,2,216);
   tube('plastic',27+52*e,y,81,108,D,54,2);
  }
  b('joint',27+8*e,14,85,28,27,46);b('bolt',27+9*e,18,96,30,16,5);yaw=-32;pitch=32;
 }else if(id==='weld'){
  for(let i=0;i<2;i++)for(const y of [0,12,45]){
   const d=y===12?33:12;
   const band=(lo,hi,a,D)=>b('plastic',0,a,0,0,D,0,{mitre:[i,lo,hi,21*e]});
   band(0,2,y,d);band(48,50,y,d);band(2,48,y,2);band(2,48,y+d-2,2);
  }
  if(e<.1)b('weld',0,-.45,0,1,.7,50,{shear:1});
  yaw=-36;pitch=28;
 }else{
  boxes.push(...scene(id,{explode:e,profiles:{post,rail},joint:s.joint?.type||'4001'}));
  if(['head','sill','slab','jamb'].includes(id))yaw=-62;
  if(id==='drainage'){
   const u=t*3%1;
   b('water',-120+108*Math.min(1,u*2),-15-e*8-Math.max(0,u-.9)*170,124-Math.min(82,Math.max(0,u-.5)*205),4,5,5);
  }
 }
 return {boxes,yaw:yaw+9*(stage(0,1)-.5),pitch:pitch+3*pulse,zoom:zoom*(.94+.06*stage(0,.55)),model};
}
