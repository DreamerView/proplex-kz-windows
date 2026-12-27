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
  const tests=[[row.w,row.max_w],[row.h,row.max_h],[row.kg,row.system_kg],[row.kg,row.hardware_kg]];
  if(tests.some(([v,m])=>m>0&&v>m))return 'Выше предела';
  return tests.every(([v,m])=>m>0&&v>0)?'В пределах таблицы':'Неполные данные';
}
