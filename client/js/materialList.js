// Use the cutting plan once per article, including the steel reinforcement.
// Non-cut goods use the same per-order/pack rules as PurchaseController.
const decimal = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3});
export const compactQty = n => decimal.format(+n || 0);
export const r3 = x => Math.round(x*1000)/1000;
export const priceSum = (qty,price) => Math.round(qty*price*100)/100;
const piece = unit => ['шт','шт.','компл','компл.','пара','упак'].includes(unit);
export const stepFor = b => +b.pack_qty>0 ? +b.pack_qty : piece(b.unit) ? 1 : 0;
export const orderQty = (qty,step) => step>0 ? r3(Math.ceil(Math.round(qty/step*1e6)/1e6)*step) : r3(qty);
const profile = b => ['Профиль','Армирование','Доборные элементы'].includes(b.group);
const eligible = b => b.count!=='none' && !b.no_art &&
  !['glass','igu','color'].includes(b.src?.type) &&
  !/^(Работа|Монтаж: услуги|Ламинация|Покрытие профиля|Стеклопакеты|Панели)/i.test(b.group||'') &&
  !/^(lab_|svc_|lam_|coat$|glass_|gopt)/.test(b.key) &&
  (b.src?.type!=='labor'||/^(hw|mesh_|dhw)/.test(b.key)||!!b.sku);

export function materialList(src,purchase){
  const lines=new Map(), meters=new Map(), blocked=[];
  for(const {r,q} of src){
    const alu=r.geometry?.material==='alu';
    for(const b of r.bom||[]){
      if(!eligible(b))continue;
      const id=b.unit==='м' && /^a(\d+)\|/.exec(b.key)?.[1];
      if(id && purchase.byKey.has(b.key)){
        if(!meters.has(id))meters.set(id,[]);
        meters.get(id).push({...b,alu});
        continue;
      }
      const step=stepFor(b);
      const key=JSON.stringify([b.sku||b.key,b.name,b.unit,b.price,step,b.tape_w||0,b.count==='order'?'once':alu]);
      if(!lines.has(key))lines.set(key,{sku:b.sku||'',name:b.name,unit:b.unit,price:+b.price||0,qty:0,once:0,step,alu,profile:profile(b),source:b.group});
      const row=lines.get(key);
      if(b.count==='order')row.once=Math.max(row.once,+b.qty);
      else row.qty+=b.qty*q;
    }
  }
  const rows=[];
  for(const c of purchase.groups){
    const refs=meters.get(String(c.article_id))?.filter(b=>!c.material||b.alu===(c.material==='alu'));
    if(!refs?.length)continue;
    if(c.bad){blocked.push(c.sku||c.name);continue;}
    const b=refs[0], steel=/^reinf/.test(c.role)||b.group==='Армирование';
    const name=c.finish ? c.name + (c.name.endsWith(' · '+c.finish) ? '' : ' · '+c.finish) : c.lam_var?c.name:b.name||c.name;
    rows.push({sku:c.sku||b.sku||'',name:steel&&!/армир|металл/i.test(name)?'Металл · '+name:name,
      unit:'м',qty:r3(c.metres),step:c.whip/1000,price:c.cost==null?0:+b.price,reason:c.reason,
      alu:b.alu,profile:true,steel,source:b.group});
  }
  for(const l of lines.values()){
    l.qty=orderQty(r3(l.qty+l.once),l.step);
    if(l.qty>0)rows.push(l);
  }
  return {rows,blocked};
}
