import {walls} from './facadeSections.js';
import {presses,caps,loadPlan} from './facadeGlazing.js';

// Условный отрезок 120 мм. Размеры по сечениям GF50, стр. 33, 39, 46, 47.
// Глубина задаётся вдоль Y. Проекция со стороны улицы смотрит к +Y.
// Профиль, набор деталей и толщина взяты из расчёта, а не координаты обработки.
export function layers(field){
  const ns=String(field.formula||'').trim().split(/[-–]/).map(Number);
  if(ns.length%2===1&&ns.length<=7&&ns.every(n=>n>0)&&Math.abs(ns.reduce((s,v)=>s+v,0)-field.mm)<.001)return ns;
  return [field.mm];
}

export function glassScene({field,profile,mode,step,press,cap,spread=0,fasteners=true}){
  const plan=loadPlan(field);
  if(!plan||!profile)return [];
  const support=mode==='support',v=profile.key==='post';
  if(support&&v)return [];
  const {row}=plan,{mm}=row;
  const boxes=[],e=Math.max(0,Math.min(spread,1));
  // Локальные координаты u поперёк профиля, t вдоль. У ригеля u идёт вверх.
  function strip(key,u,y,w,d,t=-60,len=120,params={}){
    if(w<=0||d<=0||len<=0)return;
    boxes.push({key,...(v?{x:u,y,z:t,w,d,h:len}:{x:t,y,z:u,w:len,d,h:w}),...params});
  }
  function cyl(key,y,d,r){
    boxes.push({key,x:-r,y,z:-r,w:r*2,d,h:r*2,roundY:true});
  }
  function sides(key,u,y,w,d){
    strip(key,u,y,w,d);strip(key,-u-w,y,w,d);
  }
  for(const q of walls(profile))strip(profile.key,q.x-25,q.y,q.w,q.d);
  const innerH=row.sealH-(v?0:5);
  const back=profile.nose-innerH;
  const front=back-mm;
  // Пазы и полые камеры уплотнителей. Две нити наружного контура.
  function gasket(key,dir,y,height,width,side){
    const left=side*19.8-width/2;
    const band=(du,a,w,h)=>strip(key,left+du,dir>0?y+a:y-a-h,w,h);
    band(0,0,width,1.1);
    if(height>=7){
      band(0,1.1,1.7,height-2.1);band(width-1.7,1.1,1.7,height-2.1);
    }else band(0,1.1,width,height-2.1);
    band(0,height-1,width,1);
    band(.15,height-.12,1.25,.45);band(width-1.4,height-.12,1.25,.45);
    band(2.6,-1.8,1.1,1.8);band(width-3.7,-1.8,1.1,1.8);band(1.9,-2.7,width-3.8,.9);
  }
  function pane(side,offset,start){
    let y=front-offset;
    const list=layers(field);
    for(const [i,d] of list.entries()){
      const gap=i%2,edge=start+(gap?4:0),w=gap?7:(support?84:59);
      strip(gap?'spacer':'glass',side===1?edge:-edge-w,y,w,d);
      y+=d;
    }
  }
  if(support){
    // Показано одно место опирания. Привязка на ригеле определяется отдельно.
    if(plan.heavy)return boxes;
    const seatH=row.g>=6?3.9:2.9,seatDepth=12.5+6*row.g;
    const rear=back+(row.padWidth-mm)/2+.5;
    const base=5,top=base+(plan.seat?seatH:0);
    if(plan.seat){
      const tip=rear-seatDepth,dy=e*10;
      strip('block',base,tip+4-dy,seatH,seatDepth-4,-50,100);
      strip('block',base,tip+4-dy,4,3,-50,100,{lean:-1});
      strip('block',base+4,tip-dy,6.1,3,-50,100);
    }
    const shift=step>=1&&plan.pads.length?3:0;
    if(shift)strip('pad',top+12*e,back-mm-(row.padWidth-mm)/2-10*e,3,row.padWidth,-50,100);
    if(step>=2)gasket('inner',-1,profile.nose,innerH,9.5,1);
    if(step>=3&&plan.pads.length)pane(1,e*10,top+shift+28*e);
    return boxes;
  }
  for(const s of [-1,1]){
    gasket('inner',-1,profile.nose-e*9,innerH,9.5,s);
    if(step>=1)pane(s,e*23,10);
  }
  if(step<2)return boxes;
  const plate=front-3.2;
  if(fasteners){
    let start=plate-e*32;
    for(const sku of row.bridges){
      const n=Number(sku.slice(-1)),length=6*(n+1);
      sides('thermal',3.15,start,1.1,length);
      for(let j=0;j<length;j+=12)strip('thermal',-3.2,start+j,6.4,1);
      sides('thermal',2.4,start+length,.9,3.5);start+=length;
    }
  }
  for(const s of [-1,1])gasket('outer',1,plate-39*e,3.2,10.6,s);
  if(mode==='seals'&&step===2)return boxes;
  const pd=presses[press];
  if(!pd)return boxes;
  const y=plate-52*e;
  strip('press',-16.7,y-1.8,33.4,1.8);
  sides('press',15.2,y-4.2,1.4,4.2);sides('press',15.2,y-4.2,8.7,1.2);
  sides('press',22.9,y-4.2,1.45,4.2);
  if(pd===12){
    sides('press',10,y-pd,1.5,pd-4.2);
    sides('press',10,y-pd,12,1.4);
    sides('press',21,y-pd+1.4,1,2.3);
  }else{
    sides('press',21.4,y-pd,1.5,pd-4.2);
    sides('press',20.5,y-pd,2,1.4);sides('press',22.9,y-7,1.15,2);
  }
  if(mode==='seals'||step<3)return boxes;
  if(fasteners){
    const wy=y-1.8-10*e;
    cyl('washer',wy-2,2,5.1);
    const hy=wy-2-22*e;
    cyl('screw',hy, row.bolt,2.75);cyl('screw',hy-4.3,4.3,4.55);
    cyl('socket',hy-4.6,.3,2.45);
  }
  if(step<4)return boxes;
  const depth=caps[cap];
  if(depth){
    const outer=y-depth-54*e;
    strip('cap',-25,outer,50,1.35);
    sides('cap',23.8,outer+1.35,1.2,depth-1.35);
    sides('cap',22.7,outer+depth-2.5,1.1,1.7);
    if(depth>12)sides('cap',20.7,outer+depth-11,3.1,1);
  }
  return boxes;
}
