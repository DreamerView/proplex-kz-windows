// Keys are the existing shop document identifiers. Empty/forbidden tabs stay excluded.
export const stations=[
 ['Распил',['blank','cut']],['Сборка',['blank','weld','hw']],['Остекление',['blank','glass']],
 ['Комплектация',['kit','hw','mesh']],['Сетки',['mesh']],['ОТК',['blank','weld','hw','glass','mesh']],['Все',null]
];
export const stationOff=(tabs,keys)=>tabs.filter(t=>keys&&!keys.includes(t.k)).map(t=>t.k);
// Code 128 without FNC1. Some handheld readers send the AIM identifier before the data.
export const scannerSample='P00-00-0-0';
export const codeOf=s=>String(s||'').trim().toUpperCase().replace(/^(?:\]C|ЪС)0/,'').replace(/^И/,'B').replace(/^З/,'P').replace(/^П/,'G').replace(/^Ц/,'W').replace(/^К/,'R');
export function checkCode(index,seen,raw){
 const code=codeOf(raw),item=index.get(code);
 if(!item)return {code,message:'Код не найден в выбранном списке. Проверьте задание и фильтры.'};
 if(seen.has(code))return {code,item,message:'Повторный код. Уже учтён.'};
 return {code,item,ok:true,message:'Принято для проверки'};
}
export function remnantList(list,query,minLength){
 const isCode=/^R\d+$/.test(codeOf(query)),q=isCode?codeOf(query):String(query||'').trim().toUpperCase();
 return list.filter(r=>+r.len>=(+minLength||0)&&(isCode?'R'+r.id===q:q.split(/\s+/).every(w=>[r.sku,r.color,r.name,r.source,r.place,r.len,'R'+r.id].join(' ').toUpperCase().includes(w))));
}

export function shopFills(fills){
 const groups=new Map();
 for(const f of fills||[]){
   const name=f.kind==='panel'?f.name:(f.formula||f.name);
   const opts=(f.opts||[]).map(o=>typeof o==='object'?o?.name||o?.label||o?.sku:o).filter(Boolean);
   const t=[name,f.thickness?f.thickness+' мм':'',...opts].filter(Boolean).join(' · ');
   const key=JSON.stringify([f.kind,f.id,f.name,f.formula,f.thickness,f.w,f.h,f.opts||[]]);
   if(!groups.has(key))groups.set(key,{t,w:f.w,h:f.h,n:0,cells:[]});
   const row=groups.get(key);
   row.n++;
   if(f.cell!=null)row.cells.push(String(f.cell)+(f.part?'.'+f.part:''));
 }
 return [...groups.values()];
}
export function shopPages(list,separate){
 return list.flatMap(s=>{
   const p=s.p,n=+p.qty;
   const ready=/^[1-9]\d*$/.test(String(p.item_id))&&p.instances?.length===n&&n>0;
   if(!ready||!separate&&n>1)return [{...s,key:p.mark,qty:n,code:''}];
   return p.instances.map((mark,k)=>({...s,key:p.mark+'#'+(k+1),qty:1,
     code:'W'+p.item_id+'-'+(k+1),instance:mark,index:k+1}));
 });
}
