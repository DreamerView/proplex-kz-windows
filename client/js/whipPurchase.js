// Full stock lengths from the cutting plan, independent of the costing policy.
export function whipPurchase(bom,cuts,missing=0) {
  const byId = new Map(), byKey = new Map(), groups = [];
  let total=0, bars=0, incomplete=!!missing;
  for(const b of bom) {
    const id=b.unit==='м' && /^a(\d+)\|/.exec(b.key)?.[1];
    if(!id) continue;
    if(!byId.has(id)) byId.set(id,[]);
    byId.get(id).push(b);
  }
  for(const c of cuts) {
    const lines=(c.stockIds || [c.article_id]).flatMap(id=>byId.get(String(id)) || []);
    const usable=+c.whip-(+c.trim||0)-(+c.trim_end||0);
    const bad=!!c.over || !!c.oversize?.length || c.list?.some(p=>+p.len>usable) || !(c.whip>0 && c.whips>0);
    const prices=new Set(lines.map(b=>+b.price));
    const mixed=prices.size>1 || lines.some(b=>b.mixedPrice);
    const price=!mixed && prices.size===1 && !lines.some(b=>b.no_price) ? +lines[0].price : 0;
    const cost=!bad && price>0 ? Math.round(c.whips*c.whip*price/10)/100 : null;
    const row={...c,metres:c.whips*c.whip/1000,cost,bad,reason:bad?'Проверьте длину':mixed?'Разные цены':price>0?'':'Нет цены'};
    groups.push(row);
    if(cost==null) incomplete=true;
    else total+=cost;
    if(!bad) bars+=+c.whips;
    for(const b of lines.slice(0,1)){
      if(!byKey.has(b.key)) byKey.set(b.key,[]);
      byKey.get(b.key).push(row);
    }
    for(const b of lines.slice(1))if(!byKey.has(b.key))byKey.set(b.key,[]);
  }
  return {byKey,groups,total,bars,incomplete};
}
