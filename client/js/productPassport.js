import {bending,steelRows} from './engineering.js';

// Per-piece quantities are kept separate from the extended cost already rounded by the engine.
export function passport(result,allowed=false,show=false){
 const geo=result.geometry,e=result.engineering||{},w=e.wind||{},t=result.totals||{};
 const cost=allowed===true&&show===true&&Number.isFinite(t.cost);
 const money=cost?{each:t.cost,total:t.cost_total,unit:t.currency||'₸'}:null;
 const parts=(result.bom||[]).map(b=>({group:b.group,sku:b.sku,name:b.name,net:b.net,qty:b.qty,unit:b.unit,
    ...(cost?{amount:b.cost,missing:!!(b.no_price||b.provisional)}:{})}));
 const loads=(e.beams||[]).map(b=>({...b,test:bending(b,w.pressure,w.divisor)}));
 const inserts=steelRows(e.reinforcement,loads);
 const glass=(geo.cells||[]).flatMap(c=>(c.parts||[]).map((p,i)=>({field:(String(c.path??'')||'Осн.')+(c.parts.length>1?'.'+(i+1):''),...p.glass})));
 const cuts=(result.cuts||[]).map(c=>{
   const groups=new Map();
   for(const p of c.list||[]){
     const key=JSON.stringify([p.len,p.angle,p.label,p.reinf?.sku,p.reinf?.len]);
     if(!groups.has(key))groups.set(key,{...p,n:0});
     groups.get(key).n++;
   }
   return {sku:c.sku,name:c.name,rows:[...groups.values()]};
 });
 const warnings=[...new Set([...(result.release_check?.review||result.warnings||[]),...(result.hardware_review?.review||[])])];
 const stops=[...new Set([...(result.release_check?.stop||[]),...(result.hardware_review?.stop||[])])];
 const visible=s=>cost||!/(₸|тенге|руб\.|\$|стоимост|наценк|цен[ауые])/iu.test(s);
 return {money,parts,loads,inserts,glass,cuts,leaves:e.leaves||[],wind:w,stops:stops.filter(visible),notes:warnings.filter(visible),
    hidden:[...warnings,...stops].filter(s=>!visible(s)).length,
    outside:Math.max(0,(geo.mullions||[]).length-loads.length),
    incomplete:parts.some(b=>b.missing)||!!result.no_price?.length};
}
