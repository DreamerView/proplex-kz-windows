import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../client/js/productionCarts.js',import.meta.url),'utf8');
const {makeCartPlan,cartRanges,cartConfig,pieceKey,pieceType}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const bar=(role,label,len=1000,sku='A')=>({role,label,len,sku,angle:90});
let p={mark:'2026-1/1',item_id:1,name:'Окно',instances:['2026-1/1#1','2026-1/1#2'],bars:[
  ...['верх','низ','лево','право'].map(s=>bar('frame','Рама '+s)),
  ...['верх','низ','лево','право'].map(s=>bar('sash','Створка 1 '+s)),
  bar('mullion','Импост 1'),bar('reinf_frame','Арм. рамы верх'),bar('reinf_frame','Арм. рамы низ'),
  ...Array.from({length:6},()=>bar('bead','Штапик')),bar('mosq_profile','Сетка')
]};
const al={mark:'2026-2/1',item_id:2,name:'Дверь AL',instances:['2026-2/1'],bars:[bar('frame','Рама низ'),bar('threshold','Порог'),bar('bead','Штапик')]};
const plan=makeCartPlan([al,p],{profile:2,reinf:1,bead:2});
assert.equal(plan.total,(p.bars.length-1)*2+al.bars.length);
assert.equal(plan.byPiece.size,plan.total);
for(let i=0;i<p.bars.length-1;i++)for(const mark of p.instances)assert.ok(plan.byPiece.has(pieceKey(mark,i)));
assert.ok(!plan.byPiece.has(pieceKey(p.instances[0],p.bars.length-1)));
assert.equal(plan.types.reinf.carts,2);
assert.equal(plan.types.bead.slots.length,5);
assert.equal(plan.types.bead.carts,3);
assert.equal(plan.byPiece.get(pieceKey(p.instances[0],0)).address,'П01-01');
assert.equal(plan.byPiece.get(pieceKey(p.instances[0],4)).address,'П01-02');
assert.equal(plan.byPiece.get(pieceKey(p.instances[0],8)).address,'П02-01');
assert.notEqual(plan.byPiece.get(pieceKey(p.instances[1],0)).address,plan.byPiece.get(pieceKey(p.instances[0],0)).address);
for(const t of Object.values(plan.types)){
  assert.equal(new Set(t.slots.map(s=>s.address)).size,t.slots.length);
  for(const slot of t.slots){assert.ok(slot.parts.length>=1&&slot.parts.length<=4);assert.ok(slot.cell<=t.capacity);}
}
assert.equal(plan.byMark.get(al.mark).filter(s=>s.type==='reinf').length,0);
assert.equal(plan.byPiece.get(pieceKey(al.mark,0)).parts[0].len,1000);
assert.deepEqual(cartRanges(plan,p.mark).map(x=>x.name),['Профиль','Армирование','Штапик']);
assert.deepEqual(cartConfig({profile:0,reinf:2.5,bead:81}),{profile:20,reinf:20,bead:40});
assert.equal(pieceType({role:'mosq_profile'}),'');
assert.equal(pieceType({role:'bead'}),'bead');
assert.equal(pieceType({role:'reinf_sash'}),'reinf');
assert.deepEqual([...makeCartPlan([p,al],{profile:2,reinf:1,bead:2}).byPiece].map(([k,v])=>[k,v.address]),[...plan.byPiece].map(([k,v])=>[k,v.address]));
const mass=Array.from({length:347},(_,i)=>({...p,item_id:i+1,mark:'B/'+i,instances:['B/'+i]}));
assert.equal(makeCartPlan(mass).byPiece.size,347*(p.bars.length-1));
assert.equal(makeCartPlan([]).total,0);
console.log('Cart allocation: all pieces exactly once, separate copies and materials, capacity, rollover, deterministic plan, 347 units OK');
