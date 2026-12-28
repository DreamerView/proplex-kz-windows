// Immutable local print variant. Warehouse pieces and production progress stay server-owned.
const metres=n=>Math.round(n*1000)/1000;
function fill(a,b,options){
 const used=b.pieces.reduce((s,p)=>s+Number(p.len),0);
 const room=a.whip-a.trim-a.trim_end-used-a.kerf*(b.pieces.length-1);
 if(!Number.isFinite(room)||room < -1e-6)throw Error('Не хватает длины с учётом пропила и торцовки.');
 if(options.sizes_max>0&&new Set(b.pieces.map(p=>+p.len)).size>options.sizes_max)throw Error('Слишком много разных длин на хлысте.');
 const free=Math.round(Math.max(0,room-a.kerf)+1e-6);
 return {...b,used,free,remnant:a.remnant_min>0&&free>=a.remnant_min,pct:100*used/a.whip};
}
export function moveCut(plan,article,from,index,to){
 const a=plan.articles[article],src=a?.bars[from],piece=src?.pieces[index];
 if(!piece||to===from||!Number.isInteger(to)||to<0||to>a.bars.length||a.oversize.length)throw Error('Выберите другой хлыст.');
 const bars=a.bars.slice();
 if(to===bars.length)bars.push({pieces:[],count:src.count});
 const target=bars[to];
 if(target.count!==src.count)throw Error('Пару можно перенести только на другую пару хлыстов.');
 bars[to]=fill(a,{...target,pieces:[...target.pieces,piece]},plan.options);
 const rest=src.pieces.filter((_,i)=>i!==index);
 if(rest.length)bars[from]=fill(a,{...src,pieces:rest},plan.options);
 else bars.splice(from,1);
 let n=0,rem=0;
 const numbered=bars.map(b=>{
   const start=n+1;n+=b.count;
   if(b.remnant)rem+=b.count*b.free;
   return {...b,n:start===n?String(n):start+'–'+n};
 });
 const remnant_m=metres(rem/1000),whip_m=metres(n*a.whip/1000);
 const waste_m=Math.max(0,metres(whip_m-remnant_m-a.used_m));
 const next={...a,bars:numbered,whips:n,whip_m,remnant_m,waste_m,batch:null,waste_pct:100*waste_m/whip_m,use_pct:100*a.used_m/whip_m};
 const summary={...plan.summary,bars:plan.summary.bars+n-a.whips};
 for(const k of ['whip_m','remnant_m','waste_m'])summary[k]=metres(summary[k]-a[k]+next[k]);
 summary.use_pct=100*summary.used_m/summary.whip_m;
 summary.waste_pct=100*summary.waste_m/summary.whip_m;
 const remnants=plan.remnants.map(x=>({...x}));
 function adjust(b,sign){
   if(!b.remnant)return;
   let row=remnants.find(x=>x.sku===a.sku&&(x.color||'')===(a.color||'')&&+x.len===+b.free);
   if(!row){row={sku:a.sku,name:a.name,color:a.color,len:b.free,qty:0};remnants.push(row)}
   row.qty+=sign*b.count;
   if(row.qty<0)throw Error('Не совпали остатки. Пересчитайте карту.');
 }
 a.bars.forEach(b=>adjust(b,-1));bars.forEach(b=>adjust(b,1));
 return {...plan,batch:null,manual:true,summary,remnants:remnants.filter(x=>x.qty>0),articles:plan.articles.map((x,i)=>i===article?next:x)};
}
