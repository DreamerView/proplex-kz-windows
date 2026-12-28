// SI outside, geometry in mm and section inertia in cm⁴. Empty entries are unknown.
export function scalar(v) {
  if(typeof v!=='number' && typeof v!=='string')return null;
  const s=String(v).replace(',','.').trim();
  return /^\d*\.?\d+$/.test(s)&&Number.isFinite(+s)?+s:null;
}
export function thermal(model,entries={}) {
  const area=scalar(model.area),rp=scalar(entries.profile??model.profile_r);
  const rows=model.fills.map((f,i)=>{
    const r=scalar(entries['r'+i]??f.r),psi=scalar(entries['p'+i]??entries.psi);
    const h=f.area>0&&r>0?f.area/r:null;
    const line=f.edge>0&&psi!=null?f.edge*psi:null;
    return {...f,r,psi,h,line};
  });
  const frame=area-rows.reduce((a,f)=>a+f.area,0);
  const valid=!model.complex&&frame>0&&rows.length>0&&rp>0&&rows.every(f=>f.h>0);
  const profile=valid?frame/rp:null;
  const base=valid?profile+rows.reduce((a,f)=>a+f.h,0):null;
  const edge=valid&&rows.every(f=>f.line!=null)?rows.reduce((a,f)=>a+f.line,0):null;
  const sum=edge!=null?base+edge:null;
  return {area,frame,rows,profile,base,edge,sum,r0:sum?area/sum:null,uw:sum?sum/area:null,plain:base?area/base:null};
}
export function bending(b,pressure,divisor) {
  const p=scalar(pressure),n=scalar(divisor),E=b.source==='steel'?210000:70000;
  if(!(p>0&&n>=50&&b.len>0&&b.j>0&&b.strip>0))return null;
  const limit=b.len/n, deflection=5*(p*1e-6*b.strip)*b.len**4/(384*E*b.j*1e4);
  if(!Number.isFinite(deflection))return null;
  return {limit,deflection,need:b.j*deflection/limit,ratio:deflection/limit};
}
// Match actual articles after substitutions. Never infer a load rating from the brand alone.
export function hingeGroup(row,kit){
 const codes=new Set((kit?.items||[]).filter(i=>i.qty==null||i.qty>0).map(i=>String(i.sku||'').trim().toUpperCase()));
 const name=row.hardware||'', notes=[];
 const result={notes,kg:null};
 if(!['turn','tilt_turn'].includes(row.kind))return result;
 function check(label,required,kg){
   const missing=required.filter(k=>!codes.has(k));
   if(missing.length)notes.push('Сверьте состав '+label+' · отсутствуют '+missing.join(', '));
   return {...result,label,required,kg:missing.length?null:kg};
 }
 if(/AGB/i.test(name)&&/ART[EЕ]CH/i.test(name)&&!/plana/i.test(name)){
   const expected=['A508120700','A509220700','A507110000','A507900000'];
   if(!expected.some(k=>codes.has(k)))notes.push('Петли AGB ARTech не идентифицированы. Проверьте опоры по паспорту.');
   else {
     if(kit?.params?.axis && +kit.params.axis!==13)notes.push('Для этого набора AGB ARTech проверьте ось 13 мм.');
     const group=check('AGB ARTech · опора Ø6 мм',expected,130);
     group.url='https://www.agb.it/en-us/products/window-hardware/hardware-for-windows/artech-pvc/130-kg-hinge';
     return group;
   }
 }
 if(/futuruss|футурусс/i.test(name)){
   const std=['RN','SN','RV'], strong=['RN.U','SN.U','RV.U'];
   const has=list=>list.some(k=>codes.has(k));
   if(kit?.params?.hinges==='hidden'||kit?.params?.hinges==='falz'||[...codes].some(k=>/^SF\./.test(k))){
     notes.push('Специальные петли Футурусс. Сверьте нагрузку с паспортом выбранной версии.');
   }else if(has(strong)&&has(std)){
     notes.push('В одном комплекте стандартные и усиленные петли Футурусс. Проверьте совместимость.');
   }else if(has(strong))return check('Футурусс · усиленные',strong,130);
   else if(has(std))return check('Футурусс · стандартные',std,90);
   else notes.push('Петли Футурусс не идентифицированы.');
 }
 return result;
}

export function leafStatus(row,kit,raw){
 return envelope(row,kit,raw).status;
}

// Translate overall limits into the selected set's rebate coordinates only when both sizes are known.
export function envelope(r,kit,raw,compareNitoly=false){
  const d=r.diagram||{},hinges=hingeGroup(r,kit);
  const hopo=r.kind==='tilt_turn' && /\bHOPO\b/i.test(r.hardware||'');
  const nitoly=hopo&&compareNitoly===true;
  const rebate=kit?.w>0&&kit?.h>0?kit:{w:r.fw,h:r.fh};
  const falz=rebate.w>0&&rebate.h>0,x=falz?+rebate.w:+r.w||0,y=falz?+rebate.h:+r.h||0;
  const dx=(+r.w||x)-x,dy=(+r.h||y)-y;
  const parts=(kit?.items||[]).filter(a=>(a.qty==null||a.qty>0)&&Object.values(a.range||{}).some(n=>+n>0));
  const min=(...args)=>Math.min(...args.filter(v=>v>0));
  const start=k=>!falz&&k!=='kg'?0:Math.max(0,...parts.map(a=>+a.range[k+'_from']||0));
  const stop=k=>!falz&&k!=='kg'?Infinity:min(...parts.map(a=>+a.range[k+'_to']));
  const loX=Math.max(0,Math.max(r.min_w||0,nitoly?505:0)-dx,start('w'));
  const loY=Math.max(0,Math.max(r.min_h||0,nitoly?730:0)-dy,start('h'));
  const hiX=Math.min(min(r.max_w,nitoly?1000:0)-dx,stop('w'),falz&&d.w||Infinity);
  const hiY=Math.min(min(r.max_h,nitoly?2600:0)-dy,stop('h'),falz&&d.h||Infinity);
  const hardwareKg=min(r.hardware_kg,stop('kg'),d.kg,hinges.kg,nitoly?100:0);
  const maxKg=min(hardwareKg,r.system_kg),minKg=start('kg');
  const right=h=>Math.min(hiX,r.ratio>0?r.ratio*(h+dy)-dx:Infinity,falz&&d.ratio>0?d.ratio*h:Infinity,falz&&d.area>0&&h>0?d.area/h:Infinity);
  const complete=Number.isFinite(hiX)&&Number.isFinite(hiY);
  const contour=passport(raw,x,y);
  const errors=[],notes=[...hinges.notes];
  let below=false;
  const range=(name,v,lo,hi,unit='мм')=>{
    if(!(v>0))return;
    if(lo>0&&v<lo){below=true;errors.push(name+' · '+v+' '+unit+' меньше минимума '+lo+' '+unit)}
    if(hi>0&&v>hi)errors.push(name+' · '+v+' '+unit+' больше предела '+hi+' '+unit);
  };
  range('Ширина створки',r.w,r.min_w,r.max_w);
  range('Высота створки',r.h,r.min_h,r.max_h);
  if(nitoly){
    range('Nitoly · ширина',r.w,505,1000);
    range('Nitoly · высота',r.h,730,2600);
    range('Nitoly · стандартная нагрузка',r.kg,0,100,'кг');
    notes.push('Сравнение с HOPO Nitoly. Подтвердите C-паз, исполнение и состав у поставщика.');
  }
  range('Профиль',r.kg,0,r.system_kg,'кг');
  range('Фурнитура',r.kg,0,min(r.hardware_kg,d.kg),'кг');
  if(hinges.kg)range(hinges.label,r.kg,0,hinges.kg,'кг');
  if(r.ratio>0&&r.h>0&&r.w>r.ratio*r.h)errors.push('Габарит Ш/В больше '+r.ratio);
  if(falz){
    range('Ширина по фальцу',x,0,d.w);
    range('Высота по фальцу',y,0,d.h);
    if(d.ratio>0&&x>d.ratio*y)errors.push('По фальцу Ш/В больше '+d.ratio);
    if(d.area>0&&x*y>d.area)errors.push('Площадь по фальцу больше '+d.area/1e6+' м²');
  }else if(d.w||d.h||d.ratio||d.area||parts.length)notes.push('Нет размеров по фальцу. Размерные ограничения комплекта не проверены.');
  for(const it of parts){
    const a=it.range,k=it.sku||it.name||'Деталь';
    if(falz){
      range(k+' · ширина',x,a.w_from,a.w_to);
      range(k+' · высота',y,a.h_from,a.h_to);
    }
    range(k+' · масса',r.kg,a.kg_from,a.kg_to,'кг');
  }
  if(contour?.invalid)notes.push('Проверьте порядок точек контура.');
  if(contour?.inside===false)errors.push('Размер вне введённого контура.');
  if(!(r.kg>0&&r.w>0&&r.h>0))notes.push('Уточните габариты и массу створки.');
  if(!(r.max_w>0&&r.max_h>0&&r.system_kg>0))notes.push('В системе нет всех пределов по габаритам и массе.');
  if(!(r.hardware_kg>0||d.kg>0||hinges.kg>0))notes.push('Не указан предел массы комплекта фурнитуры.');
  if(!contour&&!d.page)notes.push('Нет паспортного контура для выбранного комплекта. Сравнение только по известным ограничениям.');
  const outside=errors.length>0;
  const status=outside?(below||contour?.inside===false?'Вне диапазона':'Выше предела'):notes.length?'Неполные данные':'В пределах таблицы';
  const pts=contour?.points||[];
  const W=Math.ceil(Math.max(x,loX,...pts.map(p=>p[0]),Number.isFinite(hiX)?hiX:0,1)/200)*200;
  const H=Math.ceil(Math.max(y,loY,...pts.map(p=>p[1]),Number.isFinite(hiY)?hiY:0,1)/200)*200;
  const px=v=>42+v/W*268,py=v=>163-v/H*148;
  const band=[];
  if(complete&&hiY>=loY&&maxKg>=minKg&&!(r.kg>maxKg||r.kg<minKg))for(let i=0;i<=160;i++){
    const h=loY+(hiY-loY)*i/160,w=right(h);
    if(w>=loX)band.push([px(w),py(h)]);
  }
  const polygon=band.length?[[px(loX),band[0][1]],...band,[px(loX),band.at(-1)[1]]].map(a=>a.join(',')).join(' '):'';
  return {parts,polygon,contour,errors,notes,hinges,hardwareKg,status,hopo,nitoly,outline:pts.map(([x,y])=>px(x)+','+py(y)).join(' '),W,H,px:px(x),py:py(y),loX,loY,hiX,hiY,x,y,minKg,maxKg,falz,outside,complete};
}

// A simple beam. Loads are specified at the centres of two setting blocks for each fixed light.
// Force N, lengths mm. Locate the maximum by solving for zero slope (nonnegative loads).
export function beamReactions(span,points,kgPerM,inertia,elastic=70000){
  const L=scalar(span),j=scalar(inertia),mass=scalar(kgPerM);
  if(!L||mass==null||!points.length||points.some(p=>!(p.x>0&&p.x<L&&p.kg>0&&Number.isFinite(p.kg))))return null;
  const q=mass*9.80665/1000,loads=points.map(p=>({a:p.x,P:p.kg*9.80665}));
  let left=q*L/2,right=left;
  for(const {a,P} of loads){left+=P*(L-a)/L;right+=P*a/L}
  const c=-left*L*L/6+q*L**3/24+loads.reduce((v,{a,P})=>v+P*(L-a)**3/(6*L),0);
  const at=(x,n)=>loads.reduce((v,{a,P})=>v+P*Math.max(0,x-a)**n,0);
  let l=0,h=L;
  for(let i=0;i<46;i++){
    const x=(l+h)/2;
    if(c+left*x*x/2-q*x**3/6-at(x,2)/2<0)l=x;else h=x;
  }
  const x=(l+h)/2;
  const f=-(c*x+left*x**3/6-q*x**4/24-at(x,3)/6)/(elastic*1e4);
  return {left,right,x,deflection:j>0?f/j:null,f,total:left+right};
}
export function transoms(geometry){
 const face=geometry.facade_bars?.length>0;
 const rows=face?geometry.facade_bars:geometry.mullions||[];
 return rows.flatMap((b,i)=>{
  if(b.dir!=='h'||b.inner||b.pilaster)return [];
  const x=face?+b.x:+b.x1,y=face?+b.y+b.h/2:+b.y1,L=face?+b.w:b.x2-x;
  if(!(L>0&&Number.isFinite(y)))return [];
  const lights=[],tol=(face?b.h:b.t||0)/2+2;
  let skipped=0;
  for(const c of geometry.cells||[]){
    if(Math.abs(+c.y+c.h-y)>tol||c.x+c.w<=x||c.x>=x+L)continue;
    if(c.type!=='fixed'||c.sash||c.parts?.length!==1){skipped++;continue}
    const p=c.parts[0],g=p.glass,mid=+p.rect?.x+p.rect?.w/2-x;
    if(!(p.kg>0&&g?.w>0&&mid>0&&mid<L)){skipped++;continue}
    lights.push({kg:+p.kg,w:+g.w,mid,name:g.formula||g.name});
  }
  if(face&&!lights.length&&!skipped&&b.y===0)return [];
  return [{index:i+1,L,x,y,lights,skipped,face,sku:b.sku||b.art?.sku||''}];
 });
}
// Input resistance is for the assembled connection, not a single screw.
// A blank end inherits the shared resistance. Invalid overrides must not silently inherit.
export function supports(leftN,rightN,common,left,right){
 const end=(n,raw)=>{
   const input=String(raw??'').trim()||String(common??'').trim();
   const value=scalar(input),capacity=value>0?value:null;
   const force=Number.isFinite(n)&&n>=0?n/1000:null;
   const ratio=capacity&&force!=null?force/capacity:null;
   const status=input&&!capacity?'Проверьте предел':!capacity?'Нет предела':ratio==null?'Нет нагрузки':ratio>1?'Превышение':'В пределах';
   return {capacity,force,ratio,status};
 };
 const a=end(leftN,left),b=end(rightN,right);
 return {left:a,right:b,ratio:a.ratio==null||b.ratio==null?null:Math.max(a.ratio,b.ratio)};
}
export function transomTest(bar,data,steel=false){
 const pos=scalar(data.offset),manual=scalar(data.mass),L=scalar(data.span??bar.L),rate=scalar(data.linear);
 const custom=data.mass!=null&&data.mass!=='';
 if(!L||pos==null||!pos||rate==null||!custom&&(bar.skipped||L!==bar.L))return null;
 const lights=custom?[{mid:L/2,w:L,kg:manual}]:bar.lights;
 if(lights.some(p=>!p.kg||2*pos>=p.w))return null;
 const points=lights.flatMap(p=>[-1,1].map(sign=>({kg:p.kg/2,x:p.mid+sign*(p.w/2-pos)})));
 const t=beamReactions(L,points,rate,data.j,steel?210000:70000);
 if(!t)return null;
 const limit=scalar(data.limit),ends=supports(t.left,t.right,data.allow,data.left,data.right);
 return {...t,limit,need:limit?t.f/limit:null,points,custom,ends,ratio:ends.ratio};
}

// Transfer a reaction only where the end meets exactly one post face.
export function postReactions(geometry,bars){
 const posts=(geometry.facade_bars||[]).filter(a=>a.dir==='v').map(p=>({...p,force:0,links:[],missing:0}));
 let orphan=0;
 if(posts.length)for(const b of bars)for(const side of ['left','right']){
   const left=side==='left',edge=left?b.x:b.x+b.L;
   const hit=posts.filter(p=>Math.abs(p.x+(left?p.w:0)-edge)<1&&b.y>=p.y&&b.y<=p.y+p.h);
   if(hit.length!==1){orphan++;continue}
   const post=hit[0];post.links.push(b.index);
   if(b.t)post.force+=b.t[side]/1000;else post.missing++;
 }
 return {posts,orphan};
}
// Catalogue polygons must follow a simple perimeter. Points on the published boundary are included.
export function passport(raw,x,y){
 if(!raw?.trim())return null;
 const error={invalid:true},points=raw.trim().split(/[\s;]+/u).map(s=>s.split(/[x×х]/i).map(scalar));
 if(points.length<3||points.length>80||points.some(p=>p.length!==2||p.some(v=>v==null||v>50000)))return error;
 const eq=(a,b)=>a[0]===b[0]&&a[1]===b[1];
 if(eq(points[0],points.at(-1)))points.pop();
 if(points.length<3)return error;
 const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 const on=(a,b,p)=>Math.abs(cross(a,b,p))<1e-6&&p.every((v,i)=>v>=Math.min(a[i],b[i])&&v<=Math.max(a[i],b[i]));
 const sides=points.map((a,i)=>[a,points[(i+1)%points.length]]);
 let area=0,inside=false,boundary=false;
 for(const [i,[a,b]] of sides.entries()){
   if(eq(a,b))return error;
   for(let k=i+2;k<sides.length;k++){
    if(!i&&k===sides.length-1)continue;
    const [c,d]=sides[k];
    if(on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0))return error;
   }
   area+=cross([0,0],a,b);
   if(on(a,b,[x,y]))boundary=true;
   if((a[1]>y)!==(b[1]>y)&&x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))inside=!inside;
 }
 if(!area)return error;
 return {points,inside:inside||boundary};
}
