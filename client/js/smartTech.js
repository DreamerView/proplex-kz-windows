export function packages(list,system,spans,rows,id){
  if(!system)return [];
  const old=list.find(g=>+g.id===+id);
  if(old?.kind==='panel')return [];
  return list.filter(g=>{
    const t=+g.thickness;
    return +g.active!==0&&g.kind!=='panel'&&(!old||g.kind===old.kind)&&t>0&&
      (!+system.glass_min||t>=+system.glass_min)&&(!+system.glass_max||t<=+system.glass_max)&&
      (!spans?.length||spans.some(([a,b])=>t>=a&&t<=b))&&
      (!+system.bead_table||rows.some(a=>t>=a.from&&t<=a.to));
  }).sort((a,b)=>Number(b.subgroup===old?.subgroup)-Number(a.subgroup===old?.subgroup)||
    Math.abs(a.thickness-(old?.thickness||24))-Math.abs(b.thickness-(old?.thickness||24)));
}
export function glazing(calc){
  return (calc?.geometry?.cells||[]).flatMap(cell=>(cell.parts||[]).map(p=>p.glass)).filter(Boolean);
}
export function glassSummary(calc){
  return [...new Set(glazing(calc).map(g=>(g.formula||g.name)+' · штапик '+
    ([...new Set(Object.values(g.beads||{}).map(b=>b.sku))].join('/')||'уточнить')+
    ' · уплотнение '+(g.seal_sku||'сверить по системе')))];
}
export function proof(base,r){
  if(!r?.release_check||!r.totals||!base?.totals)throw Error('Нужен полный расчёт');
  const price=r.totals.price_total-base.totals.price_total,kg=r.totals.weight_kg-base.totals.weight_kg;
  if(!Number.isFinite(price+kg))throw Error('Нет цены или массы');
  return {price:Math.round(price),kg:+kg.toFixed(2),stop:r.release_check.stop,review:r.release_check.review};
}

export function checkSet(r,paths,id,offset){
 return paths.map(path=>{
   const cell=r.geometry.cells.find(x=>x.sash&&x.path===path),row=r.engineering?.leaves?.find(x=>x.n===cell?.sash.n);
   if(!row||+row.selected_set!==id)throw Error('Назначение комплекта не подтверждено');
   const g=cell.hw_kit?.grip;
   if(offset&&(!g?.plan||+g.offset!==offset))throw Error(g?.note||'Комплект не поддерживает заданное смещение');
   return '№'+row.n+' · '+row.w+'×'+row.h+' мм · '+row.kg+' кг'+(offset?' · смещение '+offset+' мм · '+g.note:'');
 });
}

export function compareCost(base,r){
  const cost=x=>x?.totals?.cost_total;
  if([base,r].some(x=>!Number.isFinite(cost(x))||cost(x)<=0||Object.keys(x.no_price||{}).length))throw Error('Проверьте цены до сравнения');
  if(!r.release_check||r.release_check.stop.length||r.release_check.review.some(t=>!base.release_check?.review.includes(t)))throw Error('Есть ограничения или новые замечания');
  return Math.round((cost(r)-cost(base))*100)/100;
}
export function verifySteel(base,r,sku){
 const old=base.engineering.reinforcement,now=r.engineering.reinforcement;
 const changes=now.filter((x,i)=>x.sku!==old[i]?.sku);
 if(!changes.length||old.length!==now.length||now.some((x,i)=>{
   const y=old[i];
   return x.profile!==y.profile||x.span!==y.span||x.sku!==y.sku&&
   (!x.bar||x.sku!==sku||x.fit!==true||x.derived||!(x.j>=y.j&&y.j>0)||!(x.j>=x.floor));
 }))throw Error('Нет подтверждения замены без снижения J');
 return changes.map(x=>x.label+' · '+x.sku+' · J '+x.j+' см⁴');
}

export function doorScope(label,pair,depth){
  if(!pair&&/дву[х]?створ|штульп|2[- ]?створ/i.test(label))return false;
  if(pair&&/одноствор|1[- ]?створ/i.test(label))return false;
  const limit=label.match(/профиль\s+(\d{2,3}(?:\s*\/\s*\d{2,3})*)\b/i);
  return !limit||limit[1].split('/').map(Number).includes(+depth);
}
export function setLimits(calc,paths){
  const warnings=[];
  for(const path of paths){
    const cell=calc.geometry.cells.find(c=>c.path===path&&c.sash);
    const row=calc.engineering.leaves.find(x=>x.n===cell?.sash.n);
    if(!(row?.kg>0)||!(row.hardware_kg>0||row.diagram?.kg>0))
      warnings.push('№'+(row?.n||'?')+' · нет данных о массе или пределе комплекта. Только сравнение до подтверждения технологом.');
  }
  return warnings;
}
