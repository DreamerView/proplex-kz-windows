import {doorLayout,finishColor} from './doorVisual.js';

export const studioImages=['/client/assets/studio-glass.jpg','/client/assets/studio-fittings.jpg'];
let promise;
export function loadStudio(){
  return promise ||= Promise.all(studioImages.map(src=>new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>resolve(null);
    img.src=src;
  })));
}

// Эскиз для прямоугольных блоков. Сложные контуры остаются на штатном чертеже.
export function canStage(g){
  return !!(g && !g.item && g.width>0 && g.height>0 && g.cells?.length &&
    !g.facade_bars?.length && !g.connectors?.length && !g.addons?.length && !g.arch && !g.shape && !g.cells.some(c=>c.mosquito||c.parts?.some(p=>p.bars||p.glass?.slats)) &&
    g.cells.every(c=>c.type!=='void' && c.parts?.length && c.parts.every(p=>p.rect?.w>0 && p.rect?.h>0)));
}
export const incomplete = g => g.cells.some(c=>Object.keys(c.door_pick?.missing||{}).length);
export function fittings(g){
  const list=new Map();
  function add(tile,label,nickel=false){
    if (!list.has(label)) list.set(label,{tile,label,nickel});
  }
  for(const c of g.cells){
    const s=c.sash, a=s?.doorFit, f=doorLayout(c,g.cells);
    if (!f || !a) continue;
    if (f.grip && s.handle && !c.door_pick?.missing?.handle) {
      const ni=a.finish==='nickel', paint=finishColor(c,g.acc,true);
      const shape={bar:'Прямая скоба',arc:'Ручка-дуга',lever:'Нажимная ручка'}[f.grip];
      const title=shape+(s.handle.pull?' · '+s.handle.pull+' мм':'')+(ni?' · матовый никель':'');
      add(ni ? {bar:0,lever:1,arc:2}[f.grip] : null,title,ni);
      if (!ni) list.get(title).paint=paint;
    }
    if(s.closer) add(3,'Доводчик');
    if(f.cylinder!=='none')add(4,({kt:'Цилиндр · ключ / вертушка',kk:'Цилиндр · ключ / ключ',tt:'Цилиндр · вертушка',half:'Полуцилиндр'})[f.cylinder]||'Цилиндр');
    if(s.hinges?.length && !c.hw_codes?.includes('hidden_hinge'))add(5,'Дверные петли');
    if(f.lock==='roller')add(6,'Замок с бочонком');
    if(f.lock==='multi')add(null,'Многозапорный замок');
    if(f.lock==='latch')add(null,'Замок с защёлкой');
    if(f.bolts)add(8,'Шпингалеты');
  }
  if([g.threshold,...(g.thresholds||[])].some(t=>t?.kind==='alu'))add(7,'Алюминиевый порог');
  return [...list.values()].sort((a,b)=>(a.tile??9)-(b.tile??9));
}

// План со стороны улицы. Распашные створки одной высоты и уровня.
export function swing(g){
  const doors=g.cells.filter(c=>c.type?.startsWith('door') && c.sash);
  if(!doors.length||doors.some(c=>c.y!==doors[0].y || c.h!==doors[0].h))return null;
  const k=310/g.width, radius= Math.max(...doors.map(c=>c.w*k));
  const top=doors.some(c=>!c.type.startsWith('door_out'))?radius+10:12;
  const bottom=doors.some(c=>c.type.startsWith('door_out'))?radius+10:12;
  return {top,box:'0 0 330 '+(top+bottom),leaves:doors.map(c=>{
    const s=c.sash, left=s.hinges?.length?s.hinges[0].x>s.x+s.w/2:c.type.endsWith('_r');
    const x=10+(g.width-c.x-(left?c.w:0))*k,r=c.w*k;
    const d=left?1:-1,side=c.type.startsWith('door_out')?1:-1;
    return {x,y:top+side*r,line:'M'+(x+r*d)+' '+top+'a'+r+' '+r+' 0 0 '+(d===side?1:0)+' '+(-r*d)+' '+(side*r)};
  })};
}
