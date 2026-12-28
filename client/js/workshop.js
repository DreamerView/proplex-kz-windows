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
