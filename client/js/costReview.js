// Only inspect the current display scope. Never replace catalog prices or recompute billed costs.
export function priceFlags(b){
 const flags=[];
 if(b.pending_pick||b.no_art)flags.push('подбор');
 if(+b.qty>0&&(b.no_price||!(Number.isFinite(+b.price)&&+b.price>0)))flags.push('без цены');
 if(b.provisional)flags.push('оценка');
 if(b.mixedPrice)flags.push('разные цены');
 if(b.over)flags.push('ручная');
 return flags;
}

export function mergePriceFlags(target,row){
 for(const k of ['pending_pick','no_art','no_price','provisional','over','mixedPrice']){
   if(row[k])target[k]=true;
 }
 if(+target.price!==+row.price)target.mixedPrice=true;
}

export function priceReview(groups){
 const rows=[],counts={};
 let estimate=0,uncertain=false;
 for(const group of groups)for(const row of group.rows){
   const flags=priceFlags(row);
   if(!flags.length)continue;
   rows.push({row,flags});
   for(const k of flags)counts[k]=(counts[k]||0)+1;
   if(row.provisional){
     if(row.mixedPrice||row.mixedEstimate||!Number.isFinite(+row.cost))uncertain=true;
     else estimate+=+row.cost;
   }
 }
 return {rows,counts,estimate:uncertain?null:Math.round(estimate*100)/100};
}
