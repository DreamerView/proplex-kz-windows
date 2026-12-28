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
