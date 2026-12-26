// One shared deterministic plan for the job, blank and labels; does not alter cutting lengths or optimization.
export const CART_TYPES = [
  { key:'profile', name:'Профиль', prefix:'П', cells:20 },
  { key:'reinf', name:'Армирование', prefix:'А', cells:20 },
  { key:'bead', name:'Штапик', prefix:'Ш', cells:40 },
];
const pad = n => String(n).padStart(2,'0');
export const pieceKey = (mark, index) => JSON.stringify([String(mark),index]);
export function cartConfig(raw) {
  return Object.fromEntries(CART_TYPES.map(t=>{
    const n=Number(raw?.[t.key]);
    return [t.key,Number.isInteger(n)&&n>=1&&n<=80?n:t.cells];
  }));
}
export function pieceType(b) {
  const r=String(b.role||'');
  if (b.mosq || r==='mosq_profile') return '';
  if (b.bead || r==='bead') return 'bead';
  if (b.reinf || r.startsWith('reinf_')) return 'reinf';
  return 'profile';
}
// Keep a contour/part together when labels identify it. No combining different orders or instances.
// Multiple frames with indistinguishable names and atypical sections are still limited to four pieces;
// the grouping is logistical, never a technological assertion about joints.
function groupOf(b) {
  const label=String(b.label||b.name||b.role||'Отрезки').trim();
  return label.replace(/\s+(?:верх|низ|лево|право|гориз(?:онталь|онтальный)?\.?|верт(?:икаль|икальный)?\.?)(?:\s*\(.*\))?$/iu,'').trim() || label;
}
export function makeCartPlan(products=[], config=null) {
  const counts=cartConfig(config);
  const types=Object.fromEntries(CART_TYPES.map(t=>[t.key,{...t,capacity:counts[t.key],pieces:0,slots:[]}]));
  const byPiece=new Map(), byProduct=new Map(), byMark=new Map();
  const sorted=[...products].sort((a,b)=>Number(a.item_id||0)-Number(b.item_id||0) || (String(a.mark)<String(b.mark)?-1:String(a.mark)>String(b.mark)?1:0));
  for (const p of sorted) {
    const groups=new Map();
    (p.bars||[]).forEach((b,index)=>{
      const type=pieceType(b); if(!type)return;
      const group=groupOf(b), k=JSON.stringify([type,b.role||'',group]);
      if(!groups.has(k))groups.set(k,{type,group,parts:[]});
      groups.get(k).parts.push({index,b});
    });
    for(const mark0 of p.instances||[]) {
      const mark=String(mark0);
      for(const {type,group,parts} of groups.values()) {
        const t=types[type];
        for(let i=0;i<parts.length;i+=4) {
          const n=t.slots.length, cart=Math.floor(n/t.capacity)+1, cell=n%t.capacity+1;
          const address=t.prefix+pad(cart)+'-'+pad(cell);
          const chunk=parts.slice(i,i+4);
          const slot={type,cart,cell,address,mark,base:p.mark,product:p.name||'',client:p.client||'',group,parts:chunk.map(x=>({...x.b,index:x.index}))};
          t.slots.push(slot); t.pieces+=chunk.length;
          if(!byProduct.has(p.mark))byProduct.set(p.mark,[]);
          byProduct.get(p.mark).push(slot);
          if(!byMark.has(mark))byMark.set(mark,[]);
          byMark.get(mark).push(slot);
          for(const x of chunk)byPiece.set(pieceKey(mark,x.index),slot);
        }
      }
    }
  }
  for(const t of Object.values(types))t.carts=Math.ceil(t.slots.length/t.capacity);
  return {types,byPiece,byProduct,byMark,total:Object.values(types).reduce((s,t)=>s+t.pieces,0)};
}
// Small compact ranges for the blank (individual exact destinations in the map and on labels).
export function cartRanges(plan,base) {
  const slots=plan?.byProduct.get(base)||[];
  return CART_TYPES.flatMap(t=>{
    const list=slots.filter(s=>s.type===t.key); if(!list.length)return [];
    const spans=[];
    for(const s of list) {
      const last=spans.at(-1);
      if(last&&last.cart===s.cart&&last.end.cell+1===s.cell)last.end=s;
      else spans.push({cart:s.cart,start:s,end:s});
    }
    return [{name:t.name,text:spans.map(r=>r.start.address+(r.start===r.end?'':'–'+pad(r.end.cell))).join(', ')}];
  });
}
