import {pieceKey,pieceType} from './productionCarts.js';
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

// Part numbers always refer to the original sheet order, before sorting or filtering.
export const partCode=(prefix,job,item,instance,index)=>[prefix+job,item,instance,index+1].join('-').replace(/[^\x20-\x7e]/g,'');
export const partGroups={profile:'Профиль',reinf:'Армирование',bead:'Штапик',mosq:'Сетки',glass:'Заполнение'};
export function hasInstanceCodes(p,job){
  const valid=id=>/^[1-9]\d*$/.test(String(id));
  return valid(job)&&valid(p.item_id)&&Array.isArray(p.instances)&&p.instances.length===+p.qty&&p.instances.length>0&&p.instances.every(x=>x!=null&&String(x).trim())&&new Set(p.instances.map(String)).size===p.instances.length;
}
export function markSheets(products,job,plan,kind='',only='',instance=''){
  const pages=[];
  for(const p of products){
    if(only && p.mark!==only)continue;
    const ready=hasInstanceCodes(p,job);
    const parts=[];
    for(const [i,b] of (p.bars||[]).entries()){
      const group=pieceType(b)||'mosq';
      if(kind&&group!==kind)continue;
      const ends=String(b.angle??'').split('/').map(a=>!a?'—':a==='V'?a:a+'°');
      parts.push({i,prefix:'P',group,sku:b.sku,label:b.label||b.name,size:b.len,angle:ends.join(' / '),rf:b.rf});
    }
    if(!kind||kind==='glass')for(const [i,f] of (p.fills||[]).entries()){
      const cell=f.cell!=null&&String(f.cell)!==''?String(f.cell)+(f.part?'.'+f.part:''):'';
      parts.push({i,prefix:'G',group:'glass',sku:f.sku,label:shopFills([f])[0].t,size:f.w+' × '+f.h,cell});
    }
    if(!parts.length)continue;
    for(const [k,mark] of (ready?p.instances:[p.mark]).entries()){
      if(instance && (!only || !ready || String(mark)!==String(instance)))continue;
      const rows=parts.map(row=>({...row,
        code:ready?partCode(row.prefix,job,p.item_id,k+1,row.i):'',
        cart:ready&&row.prefix==='P'?plan?.byPiece?.get(pieceKey(mark,row.i))?.address:''
      }));
      pages.push({p,mark,rows,ready,qty:ready?1:+p.qty,code:ready?'W'+p.item_id+'-'+(k+1):''});
    }
  }
  return pages;
}

// Match only by the production field path and sub-pane number, never by equal dimensions.
export function assemblySheet(m){
  const tags=new Map(), cells=new Map(), seen=new Set(), locations=new Set();
  const key=(cell,part)=>JSON.stringify([String(cell),Number(part||1)]);
  for(const c of m.p.geometry?.cells||[]){
    const id=String(c.path);
    if(c.path==null||c.void)continue;
    cells.set(id,cells.has(id)?null:c);
  }
  const glass=m.rows.filter(r=>r.prefix==='G');
  for(const r of glass){
    const f=m.p.fills[r.i],k=key(f.cell,f.part);
    if(seen.has(k))locations.add(k);
    seen.add(k);
  }
  const panes=glass.map(r=>{
    const f=m.p.fills[r.i],id=String(f.cell),c=cells.get(id),index=Number(f.part||1)-1;
    const parts=c?.parts?.length?c.parts:[{glass:c?.glass}];
    const g=parts[index]?.glass;
    const match=c&&f.cell!=null&&(!locations.has(key(id,f.part)))&&(parts.length===1||f.part)
      &&g&&g.w>0&&g.h>0&&+g.w===+f.w&&+g.h===+f.h;
    const tag='G'+(r.i+1);
    if(match){
      if(!tags.has(id))tags.set(id,[]);
      tags.get(id)[index]=tag;
    }
    return {...r,tag,match:!!match,field:!match?'Сверить':c.sash?(c.type?.startsWith('door')?'Д':'С')+c.sash.n:'Глухое'};
  });
  const missing=[...cells].some(([id,c])=>!c||Array.from({length:c.parts?.length||1},(_,i)=>tags.get(id)?.[i]).some(x=>!x));
  const hardware=(m.p.sashes||[]).map(s=>({...s,
    list:[['Створка',s.parts_sash],['Рама',s.parts_frame]].filter(([,a])=>a?.length)
      .map(([mount,a])=>({mount,parts:a.map(x=>(x.sku||x.name)+' × '+x.qty).join(', ')}))
  }));
  return {...m,tags,panes,hardware,unmatched:missing||panes.some(r=>!r.match),
    profiles:m.rows.filter(r=>r.prefix==='P'),warn:(m.p.warnings||[]).filter(w=>!/цен[аыу]? |₸/i.test(w))};
}
