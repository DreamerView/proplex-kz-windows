// Координаты в мм по изделию, Y вниз. На лицевой стороне z отсчитывается
// от поверхности створки, на торце — от оси замка.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
export function doorLayout(c,cells=[]){
  if(!c?.sash || c.no_hw || !c.type?.startsWith('door'))return null;
  const s=c.sash, h=s.handle, a=s.doorFit||{}, passive=!!c.passive;
  const left=s.hinges?.length?s.hinges[0].x<s.x+s.w/2:c.type.endsWith('_l');
  const dir=left?-1:1, edge=left?s.x+s.w:s.x;
  const x=Number(h?.x??edge+dir*(c.sash_h||80)/2), y=Number(h?.y??s.y+s.h-Math.min(1000,s.h/2));
  const grip=(passive?h?.passive:a.grip!==false) ? h?.pull ? h.arc?'arc':'bar' : 'lever' : '';
  const lock=passive?'none':a.lockKind || (h?.pull?'roller':'multi');
  const cylinder=passive?'none':a.cylinder || 'kk';
  const cy=y+clamp(Number(a.pz)||92,60,105);
  const height=Math.min(Math.max(80,Number(h?.pull)||500),Math.max(80,s.h-240));
  const top=clamp(y-height/2,s.y+120,s.y+s.h-120-height);
  const posts=[top+Math.min(90,height*.15),top+height-Math.min(90,height*.15)];
  const latch=y-40, multi=lock==='multi';
  const points=multi?[...new Set((s.locks||[]).map(p=>+p[1]).filter(v=>v>s.y+50&&v<s.y+s.h-50&&Math.abs(v-y)>180))].sort((a,b)=>a-b):[];
  if(multi && !points.length && s.h>870) points.push(s.y+174,s.y+s.h-174);
  const jamb=c.light ? c.light.x+(left?c.light.w:0) : edge;
  const mate=!passive && cells.find(q=>q!==c && q.passive && q.sash && q.shtulp &&
    Math.abs(jamb-q.shtulp.x-q.shtulp.w/2)<90 && y>q.shtulp.y && y<q.shtulp.y+q.shtulp.h);
  const strike=!passive && (a.strike??(lock!=='none'));
  const bolts=passive && (a.bolts??!!c.shtulp);
  const closer=!passive && (s.closer??c.hw_codes?.includes('closer'));
  const len=Math.min(250,s.w*.4), start=(left?s.x:s.x+s.w)-dir*60;
  const pivot=start-dir*(len-30);
  const mount=pivot-dir*Math.min(175,s.w*.23);
  return {s,x,y,dir,edge,grip,cy,cylinder,lock,points,strike,jamb,mate,latch,bolts,
    height,top,posts,deadbolt:a.deadbolt!==false,closer:closer?{len,cx:start-dir*len/2,pivot,mount,y:s.y+44,ay:s.y-24}:null};
}

// Ось притвора и лицевая часть штульпа в плоскости изделия.
// В ранних клиентских ссылках сторона профиля не сохранялась.
export function meetingStrip(c,out){
  const t=c.shtulp,s=c.sash;
  const right=t.side?t.side==='r':t.x+t.w/2>s.x+s.w/2;
  const broad=t.face?t.face==='narrow':c.type.startsWith('door_out');
  if(broad===out){
    const axis=t.x+t.w/2+(right?-8:8);
    return {x:axis-5,y:s.y+3,width:10,height:s.h-6};
  }
  const y=Math.max(s.y,c.light?.y??s.y);
  const end=Math.min(s.y+s.h,c.light?c.light.y+c.light.h:s.y+s.h);
  return {x:t.x,y,width:t.w,height:Math.max(0,end-y)};
}

export const colors={metal:'#b9c1c8',edge:'#77818a',brass:'#c3a364',dark:'#30363c'};
export function finishColor(c,acc,out){
  if(c.sash?.doorFit?.finish==='nickel')return '#c3bdb1';
  const color=(out && acc?.handle_out)||c.handle_hex||acc?.handle;
  return /^#[0-9a-f]{6}$/i.test(color)?color:'#eef0f2';
}
export function arcPoint(f,t){
  return [f.x+f.dir*284*t*(1-t),f.top+f.height*t,6+62*Math.sin(Math.PI*t)];
}

// Накладки, ручка и сердцевина с учётом стороны двери.
export function doorFace(f,out){
  const {grip,x,y,cy,dir,cylinder,top,height,posts}=f, list=[];
  function part(x,y,z,w,h,d,r,mat='paint',role=''){
    list.push({x,y,z,w,h,d,r,mat,role});
  }
  if(grip==='lever'){
    part(x,y+46,0,36,246,10,8);
    for(const dy of [-61,153])part(x,y+dy,10,6,6,1.5,3,'edge');
  }else if(grip==='bar'){
    for(const py of posts){
      part(x,py,0,31,31,7,15);
      part(x+dir*17,py,7,52,19,20,8);
      part(x+dir*34,py,24,20,20,38,10);
    }
    part(x+dir*34,top+height/2,59,28,height,28,14,'paint','bar');
  }else if(grip==='arc'){
    for(const py of [top,top+height])part(x,py,0,34,34,10,16);
  }
  if(cylinder!=='none' && !(cylinder==='half'&&!out)){
    const z=grip==='lever'?10:8;
    if(grip!=='lever')part(x,cy+6,0,34,53,8,12);
    part(x,cy+10,z,12,24,3,3,'edge');
    part(x,cy,z,22,22,4,11,'dark');
    part(x,cy,z+4,18,18,3,9,'brass');
    if(cylinder==='tt'||(!out&&['kt','wc'].includes(cylinder))){
      part(x,cy,z+7,13,13,10,6,'metal');
      part(x,cy,z+17,31,13,13,6,'metal');
    }else if(cylinder==='wc')part(x,cy,z+7,13,3,1,1,'dark');
    else{
      part(x,cy,z+7,3.6,13,1,1,'dark');
      part(x+2,cy+3,z+7,4,3,1,1,'dark');
    }
  }
  if(grip==='lever'){
    part(x,y,10,33,33,5,16,'edge');
    part(x,y,15,28,28,44,14);
    part(x+dir*63,y,48,151,23,24,10,'paint','lever');
    part(x+dir*131,y,38,15,21,15,6,'paint','tip');
  }
  if(!out && f.closer){
    const p=f.closer;
    part(p.cx,p.y,0,p.len,53,44,6,'metal');
    part(p.cx,p.y-17,44,p.len-16,5,1,2,'edge');
    part(p.pivot,p.y-29,21,20,15,19,4,'edge');
  }
  return list;
}

// Элементы торца. Каждый ряд ответной части находится напротив
// соответствующего язычка, цапфы или ригеля.
export function doorEdge(f){
  const {s,y,latch,points,lock,deadbolt}=f, rail=[], keepers=[];
  const add=(list,y,h,w,d,offset,mat='metal',z=0)=>list.push({y,h,w,d,offset,mat,z});
  if(f.bolts)for(const sign of [-1,1]){
    const end=sign<0?s.y:s.y+s.h;
    add(rail,end-sign*90,160,17,3,0);
    add(rail,end-sign*106,68,11,1,3,'dark');
    add(rail,end-sign*106,40,8,6,4);
    add(rail,end-sign*24,48,8,6,3,'edge');
  }
  if(lock!=='none'){
    const long=lock==='multi';
    const top=long?s.y+20:y-100, bottom=long?s.y+s.h-20:y+155;
    add(rail,(top+bottom)/2,bottom-top,16,3,0);
    for(const py of [top+11,bottom-11,y-76,y+130])add(rail,py,4,4,1,3,'dark');
    add(rail,latch,lock==='roller'?22:30,12,11,3,lock==='roller'?'brass':'metal');
    if(deadbolt)add(rail,y+45,30,11,1.6,3,'edge');
    for(const py of points){
      add(rail,py,8,8,6,3,'edge');
      add(rail,py,13,13,3,9);
    }
  }
  if(f.strike){
    add(keepers,y+2,181,22,3,0);
    for(const py of [y-74,y+78])add(keepers,py,5,5,1,3,'dark');
    add(keepers,latch,36,13,1,3,'dark');
    add(keepers,latch,43,6,6,3,'edge',9);
    if(deadbolt)add(keepers,y+45,36,13,1,3,'dark');
    for(const py of points){
      add(keepers,py,44,17,3,0);
      add(keepers,py,22,11,1,3,'dark');
      add(keepers,py-4,22,5,7,3,'metal',5);
    }
  }
  return {rail,keepers};
}
