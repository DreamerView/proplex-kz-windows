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
export function leafStatus(row){
  const d=row.diagram||{};
  const tests=[[row.w,row.max_w],[row.h,row.max_h],[row.kg,row.system_kg],[row.kg,row.hardware_kg]];
  if(tests.some(([v,m])=>m>0&&v>m) || row.w<row.min_w || row.h<row.min_h ||
    row.ratio>0&&row.w>row.h*row.ratio || d.w>0&&row.fw>d.w || d.h>0&&row.fh>d.h ||
    d.ratio>0&&row.fw>d.ratio*row.fh || d.area>0&&row.fw*row.fh>d.area)return 'Выше предела';
  return tests.every(([v,m])=>m>0&&v>0)?'В пределах таблицы':'Неполные данные';
}

// Translate overall limits into the selected set's rebate coordinates only when both sizes are known.
export function envelope(r,kit,raw){
  const d=r.diagram||{},falz=kit?.w>0&&kit?.h>0,x=falz?+kit.w:r.w,y=falz?+kit.h:r.h;
  const dx=r.w-x,dy=r.h-y, parts=(kit?.items||[]).filter(a=>Object.values(a.range||{}).some(n=>+n>0));
  const min=(...args)=>Math.min(...args.filter(v=>v>0));
  const start=k=>Math.max(0,...parts.map(a=>+a.range[k+'_from']||0));
  const stop=k=>min(...parts.map(a=>+a.range[k+'_to']));
  const loX=Math.max(0,(r.min_w||0)-dx,start('w')),loY=Math.max(0,(r.min_h||0)-dy,start('h'));
  const hiX=Math.min(r.max_w>0?r.max_w-dx:Infinity,stop('w'),d.w||Infinity);
  const hiY=Math.min(r.max_h>0?r.max_h-dy:Infinity,stop('h'),d.h||Infinity);
  const maxKg=min(r.hardware_kg,r.system_kg,stop('kg'),d.kg),minKg=start('kg');
  const right=h=>Math.min(hiX,r.ratio>0?r.ratio*(h+dy)-dx:Infinity,d.ratio>0?d.ratio*h:Infinity,d.area>0&&h>0?d.area/h:Infinity);
  const complete=Number.isFinite(hiX)&&Number.isFinite(hiY);
  const outside=x<loX||y<loY||x>right(y)+1e-7||y>hiY||r.kg>maxKg||r.kg<minKg;
  const contour=passport(raw,x,y);
  const pts=contour?.points||[];
  const W=Math.ceil(Math.max(x,loX,...pts.map(p=>p[0]),Number.isFinite(hiX)?hiX:0,1)/200)*200;
  const H=Math.ceil(Math.max(y,loY,...pts.map(p=>p[1]),Number.isFinite(hiY)?hiY:0,1)/200)*200;
  const px=v=>42+v/W*268,py=v=>163-v/H*148;
  const band=[];
  if(complete&&hiY>=loY&&maxKg>=minKg)for(let i=0;i<=160;i++){
    const h=loY+(hiY-loY)*i/160,w=right(h);
    if(w>=loX)band.push([px(w),py(h)]);
  }
  const polygon=band.length?[[px(loX),band[0][1]],...band,[px(loX),band.at(-1)[1]]].map(a=>a.join(',')).join(' '):'';
  return {parts,polygon,contour,outline:pts.map(([x,y])=>px(x)+','+py(y)).join(' '),W,H,px:px(x),py:py(y),loX,loY,hiX,hiY,x,y,minKg,maxKg,falz,outside,complete};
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
export function transomTest(bar,data,steel=false){
 const pos=scalar(data.offset),manual=scalar(data.mass),L=scalar(data.span??bar.L),rate=scalar(data.linear);
 const custom=data.mass!=null&&data.mass!=='';
 if(!L||pos==null||!pos||rate==null||!custom&&(bar.skipped||L!==bar.L))return null;
 const lights=custom?[{mid:L/2,w:L,kg:manual}]:bar.lights;
 if(lights.some(p=>!p.kg||2*pos>=p.w))return null;
 const points=lights.flatMap(p=>[-1,1].map(sign=>({kg:p.kg/2,x:p.mid+sign*(p.w/2-pos)})));
 const t=beamReactions(L,points,rate,data.j,steel?210000:70000);
 if(!t)return null;
 const limit=scalar(data.limit),allow=scalar(data.allow);
 return {...t,limit,need:limit?t.f/limit:null,points,custom,ratio:allow?Math.max(t.left,t.right)/(allow*1000):null};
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
