// Presentation geometry in local millimetres. Never used for fabrication.
import {pvcJoint,isJoint} from './pvcJoint.js';
import {windowHingeShape} from './windowHinge.js';
import {scene,realParts} from './facadeWorkshop.js';
import {profileSpec,walls} from './facadeSections.js';
import {jointDetail,jointScene} from './facadeJoints.js';
import {presses,glassRow,adjacentBars} from './facadeGlazing.js';
import {sectionFor,remap,facadeMember,mqSpec} from './kitSections.js';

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
 mullion:['Импост — импост','Стык импостов','Цельный вертикальный импост и фрезерованный торец горизонтального.','joint'],
 weld:['Сварной угол ПВХ','Стык под 45°','Два торца сходятся по диагонали. Цветом выделен сварной шов.','weld'],
 sash:['Створка ПВХ','Поворот створки','Показано движение створки вокруг вертикальной оси петель.','hinge'],
 pvcDoor:['Дверь ПВХ','Дверное полотно','Порог остаётся неподвижным при открывании двери.','hinge'],
 mullionFrame:['Импост — рама','Стык с рамой','Посадка импоста с соединителем и крепление саморезами.','joint']
};
export const groups={Фасад:'glazing seal assembly post rail intersection splice support drainage head sill jamb slab corner opening',Алюминий:'thermal door threshold',ПВХ:'pvc steel bead mullionFrame mullion weld sash pvcDoor'};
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
 const postId=one(nearby('v'))||one(p.post),railId=one(nearby('h'))||one(p.rail);
 const post=profileSpec(sys?.code,'post',postId)||mqSpec(postId,'post'),rail=profileSpec(sys?.code,'rail',railId)||mqSpec(railId,'rail');
 const joint=p.joint.length?jointDetail(rail?.sku,c.extras.gf50_joint):null;
 const frame=one([...new Set((cuts||[]).filter(x=>x.role==='frame').map(x=>x.sku).filter(Boolean))]);
 const skus=[...new Set([post?.sku,rail?.sku,press,cap,frame,...(cuts||[]).map(x=>x.sku)].map(x=>sectionFor(x)?.sku).filter(Boolean))];
 const windows=rows.filter(r=>/^tilt_turn_[lr]$/.test(r.type)),leaf=windows.length===1?windows[0]:null;
 const bars=(geo?.mullions||[]).filter(m=>!m.inner);
 const branch=bars.some(m=>bars.some(o=>{
   if(o.dir===m.dir)return false;
   const h=m.dir==='h', u=h?'x':'y', v=h?'y':'x', at=o[u+1], mid=m[v+1];
   return mid>o[v+1] && mid<o[v+2] && Math.min(Math.abs(m[u+1]-at),Math.abs(m[u+2]-at))<=(o.t??geo.mullion_h??0)/2+1;
 }));
 return {cap,press,seal,skus,glassOnly:c.item==='glass',w:+c.width,h:+c.height,sys:sys?.name||'',frame,post,rail,joint,facade,door,pvc:sys?.material==='pvc',
   depth:+geo?.depth||+sys?.depth_mm||0,branch,barCount:bars.length,overlap:geo?.overlap,
   hingeRight:leaf?.type==='tilt_turn_r',hideHinges:!!(leaf?.no_hw||leaf?.hw_codes?.includes('hidden_hinge')),noWindowHw:!!leaf?.no_hw,
   formula:one(forms),mm:one(depths)||0,depths:depths.join(' / '),count:gs.length,scope:cell?'Ячейка':'Изделие',selected:cell?.path,
   bars:geo?.facade_bars?.length||0,glassW:gs.length===1?+gs[0].w:0,glassH:gs.length===1?+gs[0].h:0};
}
export function layers(s){
 const t=+s.mm, a=String(s.formula||'').replace(/,/g,'.').split(/\s*[-–—]\s*/).map(k=>Number(k.match(/^\s*(\d+(?:\.\d+)?)/)?.[1]));
 if([3,5,7].includes(a.length)&&a.every(x=>x>0)&&Math.abs(a.reduce((x,y)=>x+y,0)-t)<.1)return a;
 return t>=28?[4,(t-12)/2,4,(t-12)/2,4]:t>8?[4,t-8,4]:[4,10,4,10,4];
}
export function choose(s,prev){
 if(!prev&&s.pvc&&s.barCount&&!s.glassOnly)return s.branch?'mullion':'mullionFrame';
 if(!prev||s.sys!==prev.sys||s.door!==prev.door||s.facade!==prev.facade||s.pvc!==prev.pvc)return s.door?(s.pvc?'pvcDoor':'door'):s.facade?'glazing':s.pvc?'pvc':'glass';
 if(s.pvc&&s.barCount&&(s.barCount!==prev.barCount||s.branch!==prev.branch))return s.branch?'mullion':'mullionFrame';
 if(s.formula!==prev.formula||s.depths!==prev.depths||s.selected!==prev.selected)return 'glass';
 if(s.cap!==prev.cap||s.press!==prev.press)return 'glazing';
 if(s.joint?.type!==prev.joint?.type)return 'intersection';
 for(const k of ['rail','post'])if(s[k]?.sku!==prev[k]?.sku)return k;
 if(s.frame!==prev.frame&&s.pvc)return 'pvc';
 if(s.w!==prev.w||s.h!==prev.h||s.bars!==prev.bars)return s.facade?'assembly':s.door?(s.pvc?'pvcDoor':'door'):s.pvc?'sash':'glass';
 return '';
}
const samplePost=profileSpec('GF50-STD','post','GF50.1006.XX'),sampleRail=profileSpec('GF50-STD','rail','GF50.2005.XX');
export function geometry(id,s,t,manual){
 if(isJoint(id))return pvcJoint(id,s,t,manual);
 const stage=(a,b)=>ease((t-a)/(b-a)),pulse=stage(.06,.34)*(1-stage(.49,.89)),e=manual??pulse;
 const boxes=[],b=(key,x,y,z,w,d,h,options)=>boxes.push({key,x,y,z,w,d,h,...options});
 const tube=(key,x,y,z,w,d,h,k=2)=>{
  b(key,x,y,z,w,d,k);b(key,x,y,z+h-k,w,d,k);for(let a of [y,y+d-k])b(key,x,a,z+k,w,k,h-2*k)
 };
 const mq=[s.post?.sku,s.rail?.sku,s.press,s.cap].some(x=>x?.startsWith('MQ-MK50'));
 const post=s.post||(mq?mqSpec('MQ-MK50100','post'):samplePost),rail=s.rail||(mq?mqSpec('MQ-MK5050','rail'):sampleRail);
 const profile=(spec,x,y,z,len)=>{const part=facadeMember(spec,x,y,z,len);if(part){boxes.push(part);return}for(const a of walls(spec))spec.key==='post'?b('post',x+a.x,y+a.y,z,a.w,a.d,len):b('rail',x,y+a.y,z+a.x,len,a.d,a.w)};
 let yaw=-34,pitch=22,zoom=1,model='',space=0;
 const options=(s.skus||[]).map(sectionFor).filter(Boolean);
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
   const L=126,back=mm+7,plate=mq?2:(presses[s.press]||10.6)-6.6;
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
   const press=sectionFor(s.press)||sectionFor(mq?'MQ-MK50-YB-1':'GF50.6101.00'),cap=sectionFor(s.cap)||sectionFor(mq?'MQ-MK50-KG':'GF50.6203.XX');
   const faceAt=-7-26*e;
   b('press',-L,faceAt-press.H,-press.W/2,L,press.H,press.W,{sku:press.sku,rings:remap(press.rings,(u,v)=>[v,press.W-u])});
   b('cap',-L,faceAt-6-cap.H-24*e,-cap.W/2,L,cap.H,cap.W,{sku:cap.sku,rings:remap(cap.rings,(u,v)=>[cap.H-v,cap.W-u])});
   for(const x of [-103,-38,-3]){
    b('bolt',x,y-4,-2,3,back-y+3,4);b('bolt',x-1,y-4,-4,5,4,8);
    for(let k=0;k<8;k++)b('bolt',x,back-k*2-1,-2.6,3,1,5.2)
   }
   zoom=1.12;
  }
 }else if(id==='post'||id==='rail'){
  const v=id==='post';profile(v?post:rail,0,0,0,122);yaw=v?-28-26*e:-60+24*e;pitch=v?48-22*e:20+15*e;
 }else if(id==='intersection'){
  const detail=mq?null:s.joint||jointDetail(rail.sku,'4001');
  if(detail){
   profile(post,-50,0,-54,108);profile(rail,86*e,0,-25,93);
   for(const q of jointScene({post,rail},detail,3)){
    if(q.key==='rail'||q.key==='post')continue;
    const delay=q.key==='joint'?.27:.42;
    boxes.push({...q,x:q.x+86*e*delay});
   }
   yaw=-39;pitch=29;model=detail.sku;
  }else if(mq){
   profile(post,-50,0,-85,170);profile(rail,75*e,0,-25,124);
   b('joint',20*e,rail.depth-21.9-2,-22.8,30,21.9,45.6);
   yaw=-39;pitch=29;
  }else boxes.push(...scene(id,{explode:e,member:facadeMember,profiles:{rail,post},joint:''}));
 }else if(id==='thermal'){
  yaw=-58;pitch=22;
  const item=(s.skus||[]).map(sectionFor).find(q=>q?.thermal.length)||sectionFor('AWD65.03.04');
  model=item.sku;
  const {W,H}=item;
  for(const half of [0,1]){
   const r=item.rings.filter(path=>(path.reduce((n,p)=>n+p[1],0)/path.length>H/2?1:0)===half);
   b('metal',-100,0,(half?-1:1)*17*e,100,W,H,{rings:remap(r,(u,v)=>[u,H-v])});
  }
  b('thermal',-100,0,0,100,W,H,{rings:remap(item.thermal,(u,v)=>[u,H-v])});
 }else if(['door','pvcDoor','sash'].includes(id)){
  const win=id==='sash',pvc=id!=='door',key=pvc?'plastic':'dark';
  const known=options.filter(a=>pvc?a.key==='plastic':a.key==='metal');
  const outer=known.find(a=>/рама/i.test(a.name)&&(a.draft||/двер/i.test(a.name)!==win))||sectionFor(win?'PR 1.063':pvc?'PR 1.071':'AWD65.16.17');
  const leaf=known.find(a=>/створка/i.test(a.name)&&a.series===outer.series&&(/двер|[ТZ]-створка/i.test(a.name)!==win))||
    sectionFor(win?(outer.W===70?'PR 2.370':'PR 2.077'):pvc?(outer.W===70?'L 2.116.70':'PR 2.116'):outer.draft?outer.sku.slice(0,6)+'23':outer.series.endsWith('CS45')?'CS45.05':'AWD65.20.21');
  model=outer.sku+' + '+leaf.sku;
  const H=s.h|| (win?1450:2300),W=s.w||(win?1400:1000),angle=e*1.08;
  const size=q=>pvc?q.H:q.W,depth=q=>pvc?q.W:q.H;
   const k=size(outer),l=size(leaf),gap=pvc?-(s.overlap??28):4;
   const base=win?k+gap:pvc?12:20+gap;
   const w=W-2*(k+gap),h=H-k-gap-base;
  if(w>2*l&&h>2*l){
   function frame(item,x,z,width,height,sill){
    const A=size(item);
    for(const loops of [item.rings,item.thermal]){
     if(!loops.length)continue;
     const part=loops===item.thermal?'thermal':key;
     const shape=(op)=>remap(loops,(u,v)=>pvc?op(u,item.H-v):op(v,u));
     for(const side of [0,1]){
      b(part,x+(side?width-A:0),0,z,A,depth(item),height,{vertical:true,sku:item.sku,rings:shape((d,a)=>[side?A-a:a,d])});
      if(side||!sill)b(part,x+A,0,z+(side?height-A:0),width-2*A,depth(item),A,{sku:item.sku,rings:shape((d,a)=>[d,side?A-a:a])});
     }
    }
    if(sill)b('metal',x+A,0,z,width-2*A,depth(item),20);
   }
   frame(outer,-k-gap,0,W,H,!win);
   let pivot=0;
   if(win&&!s.hideHinges){
    for(const y of [0,h]){
     const sh=windowHingeShape({x:0,y:0,w,h},{x:0,y});
     pivot=sh.ax;
     for(const a of [sh.plate,sh.tab])b('hinge',a.x,-7,base+h-a.y-a.h,a.w,8,a.h,{spin:a===sh.tab?-angle:0});
     for(const a of sh.sections){
      const rings=[Array.from({length:20},(_,i)=>[sh.r*Math.cos(i*Math.PI/10),sh.r*Math.sin(i*Math.PI/10)])];
      b('hinge',sh.ax,-10,base+h-a.y-a.h,2*sh.r,2*sh.r,a.h,{rings,vertical:true,spin:a.moving?-angle:0});
     }
    }
   }else if(!win)for(let z of [.1,.5,.9])b('hinge',-16,-16,H*z-50,32,28,100);
   const n=boxes.length;
   frame(leaf,0,base,w,h,false);
   // The PVC sash stands proud of the frame on the opening side.
   const faceShift=pvc?-12:0;
   for(const q of boxes.slice(n))q.y+=faceShift;
   unit(l,faceShift+Math.max(2,(depth(leaf)-mm)/2),base+l,w-2*l,h-2*l,1);
   if(!win&&h>2*l+200)b(key,l,faceShift,base+h*.31,w-2*l,depth(leaf),82);
   if(!win||!s.noWindowHw){
    b('dark',w-l*.7,-14,H/2-68,38,14,136);
    b('bolt',w-l*.7+8,-60,H/2,22,52,22);
    b('bolt',w-l*.7-100,-69,H/2,132,22,22);
   }
   for(let q of boxes.slice(n))q.spin=-angle;
   // Вращение в kitRender идёт вокруг начала координат. Совмещаем его с осью петли.
   if(win)for(const q of boxes){
    q.x-=pivot;
    if(!s.hideHinges)q.y+=10;
    if(s.hingeRight){
     q.x=-q.x-(q.vertical?0:q.w);
     if(q.vertical)q.rings=remap(q.rings,(x,y)=>[-x,y]);
     if(q.spin)q.spin=-q.spin;
    }
   }
  }else{
   model='условная схема';b(key,0,0,0,W,7,H);b('glass',0,-1-e*10,0,W,1,H);
  }
  yaw=win&&s.hingeRight?-32:32;pitch=15;
 }else if(id==='threshold'){
  yaw=-62;pitch=17;
  tube('metal',-120,0,0,120,85,16);for(let j=0;j<7;j++)b('metal',-120,j*4,16,120,2,1);
  b('dark',-120,58,16,120,18,10);
  const leaf=options.find(a=>/двер|[ТZ]-створка/i.test(a.name)&&/створка/i.test(a.name))||sectionFor(s.pvc?'PR 2.116':'AWD65.20.21');
  model=leaf.sku;
  for(const loops of [leaf.rings,leaf.thermal])if(loops.length)b(loops===leaf.thermal?'thermal':s.pvc?'plastic':'metal',-120,9,25+e*24,120,s.pvc?leaf.W:leaf.H,s.pvc?leaf.H:leaf.W,{rings:remap(loops,(u,v)=>s.pvc?[u,leaf.H-v]:[v,u]),sku:leaf.sku});
  for(let y of [16,49])b('seal',-120,y,16+e*24,120,5,9);
  unit(-120,20,25+(s.pvc?leaf.H:leaf.W)+e*24,120,49,1)
 }else if(id==='pvc'||id==='steel'||id==='bead'){
  const exact=sectionFor(s.frame),item=exact?.key==='plastic'&&/рама/i.test(exact.name)?exact:sectionFor('PR 1.063');
  model=item===exact?s.frame:item.sku;yaw=-59;pitch=19;
  const {W,H}=item,rings=remap(item.rings,(u,v)=>[u,H-v]);
  b('plastic',-99,0,0,99,W,H,{rings,sku:item.sku});
  const dx=id==='steel'?57*e:13*e;
  const steel=sectionFor('207');
  if(id==='steel'&&item.sku!=='PR 1.063')return geometry(id,{...s,frame:'PR 1.063'},t,manual);
  if(item.sku==='PR 1.063'){
   b('steel',-96+dx,13.6,9.7,96,steel.W,steel.H,{rings:remap(steel.rings,(u,v)=>[u,steel.H-v]),sku:steel.sku});
  }
  if(id==='bead'){
   const D=W;
   unit(-99,13,41,99,78,1);
   b('seal',-99,10,52,99,3,8);
   tube('bead',-99,mm+16+e*26,40+e*8,99,Math.max(7,D-mm-16),20,1.7);
   b('seal',-99,mm+13+e*26,53+e*8,99,3,7);
  }
 }else if(id==='weld'){
  const frame=sectionFor(s.frame),item=frame?.key==='plastic'&&/рама/i.test(frame.name)?frame:sectionFor('PR 1.063');
  model=item.sku;
  for(let i=0;i<2;i++)b('plastic',0,0,0,160,item.W,item.H,{miterCut:[i,21*e],rings:remap(item.rings,(u,v)=>[u,item.H-v]),sku:item.sku});
  if(e<.1)b('weld',0,-.45,0,1,.7,item.H,{shear:1});
  yaw=-36;pitch=28;
 }else{
  boxes.push(...scene(id,{explode:e,member:facadeMember,profiles:{post,rail},joint:s.joint?.type||'4001'}));
  if(['head','sill','slab','jamb'].includes(id))yaw=-62;
  if(id==='drainage'){
   const u=t*3%1;
   b('water',-120+108*Math.min(1,u*2),-15-e*8-Math.max(0,u-.9)*170,124-Math.min(82,Math.max(0,u-.5)*205),4,5,5);
  }
 }
 return {boxes,yaw:yaw+9*(stage(0,1)-.5),pitch:pitch+3*pulse,zoom:zoom*(.94+.06*stage(0,.55)),model};
}
