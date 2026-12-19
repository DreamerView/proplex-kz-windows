import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import component,{calculate,doroFit,doroTemplate} from '../client/js/components/DoroCheck.js';
const seed=component.data(),run=(args)=>Object.fromEntries(calculate({...seed,...args}));
let cases=0;
for(const k of Object.keys(seed.sheets))for(const i of seed.sheets[k].keys()){
 const ctx={...seed,k,i};
 for(const [id,get] of Object.entries(component.computed))Object.defineProperty(ctx,id,{get});
 component.methods.change.call(ctx);
 for(const t of ctx.fill){
   for(const rail of k==='GF'&&i<4?ctx.rails:[2004]){
    const rows=calculate({...ctx,t,rail});
    assert(rows.length>0&&!/undefined|NaN|Infinity/.test(JSON.stringify(rows)));
    cases++;
   }
 }
}
assert.equal(run({})['Створка CS45.02 №1'],'1330 × 2030 мм');
assert.equal(run({})['Заполнение №1'],'1196 × 1896 мм');
assert.equal(run({i:1})['Глухое заполнение'],'624,5 × 2004 мм');
assert.equal(run({i:2})['Штульп CS45.09'],'1964 мм');
assert.equal(run({i:3})['Створка CS45.05 №1'],'1305 × 2040,5 мм');
assert.equal(run({k:'GOLD'})['Створка 4580 №1'],'1328,2 × 2028,2 мм');
assert.equal(run({k:'AWD',i:1})['Закладные без пропила'],'241,6 мм');
assert.match(run({k:'AWD',i:1})['Импост AWD65.14.04'],/26,9/);
assert.equal(run({k:'GF',i:2,rail:2017,n:6})['ISO 4762 · 5,5 × 13'],'30 шт.');
assert.equal(run({k:'GF',i:3,rail:2006})['X1…X3, мм'],'10 / 36,4 / 55');
assert.equal(run({k:'GF',i:1,rail:2004})['X, мм'],'49,3');
assert.equal(run({k:'GF',t:62})['Термомост'],'1181103 + 1181104');
for(const args of [{i:1,x:1600},{i:4,y:0},{k:'GF',rail:2003},{k:'GF',n:-1},{k:'AWD',t:23}])assert.throws(()=>run(args));
const base=JSON.parse(readFileSync(new URL('../database/bases/Doro.pwbase.json',import.meta.url),'utf8'));
const systems=base.systems.map(row=>row.system);
let pairs=0;
for(const {system,bead_fit} of base.systems){
  const {code}=system;
  for(const row of bead_fit){
    const fit=doroFit(code,row.glass_from);
    assert.deepEqual(fit.pair,[row.bead_sku,'EPDM0001 / '+row.seal_sku]);
    assert.equal(doroFit(code,row.glass_from+0.5).valid,false);
    const ctx={...seed,start:fit};
    component.created.call(ctx);
    assert.equal(ctx.t,row.glass_from);
    pairs++;
  }
  const door=sash=>doroTemplate(systems,system,'door',{children:[{sash:'fixed'},{sash}]}).code;
  assert.equal(door('door_in_l'),system.depth_mm===45?'DORO-CS45-D':'DORO-AWD65-Z');
  assert.equal(door('door_out_r'),system.depth_mm===45?'DORO-CS45-D':'DORO-AWD65-T');
  if(system.kind==='window')assert.equal(doroTemplate(systems,system,'window',{}).code,code);
}
assert.equal(pairs,55);
assert.equal(doroFit('GOLD-45-D',24),null);
assert.equal(doroFit('DORO-AWD65-54',23).valid,false);
assert.equal(doroFit('DORO-CS45-D',22).valid,false);
console.log(cases,'valid combinations OK,',pairs,'Doro pairs OK');
