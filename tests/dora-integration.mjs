import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {newConstruction,TEMPLATES} from '../client/js/construction.js';
const php=(src,input={})=>JSON.parse(execFileSync('php',['-r',
  'require "server/bootstrap.php"; if(App\\Env::get("DB_DATABASE")!=="dora_test" || App\\Env::get("DB_HOST")!=="127.0.0.1") exit(2); '+src],
  {input:JSON.stringify(input),maxBuffer:16000000,encoding:'utf8'}));
const catalog=php('echo json_encode((new App\\Calc\\Catalog())->forClient());');
const all=catalog.systems.filter(s=>s.brand==='Dora');
assert.equal(all.length,10);
const calc=c=>php('echo json_encode((new App\\Calc\\Engine(new App\\Calc\\Catalog()))->calculate(json_decode(stream_get_contents(STDIN),true)));',c);
for(const s of all){
  const tpl=TEMPLATES.find(t=>t.id===({door:'door_glass',window:'fixed',facade:'facade'})[s.kind]);
  const c=newConstruction(catalog,tpl);
  c.system_id=s.id;
  c.glass_id=catalog.glass.find(g=>+g.thickness===24).id;
  if(s.kind==='door')c.root.sash=s.code.endsWith('-Z')?'door_in_l':'door_out_r';
  if(s.kind==='window')c.root.sash='tilt_turn_r';
  console.log('Testing',s.code,c.root.sash);
  const r=calc(c);
  assert(r.totals.cost>0 && r.totals.price>=r.totals.cost);
  assert(r.bom.every(b=>b.qty>=0 && b.price>=0));
  const sku=k=>r.bom.find(b=>b.sku===k);
  if(s.code.startsWith('DORO-')){
    assert(sku('EPDM0001') && sku(s.code.includes('AWD')?'EPDM0004':'EPDM0003'),s.code+' glass seals');
    assert(sku(s.kind==='door'?'EPDM0043':'EPDM0057'));
  }
  if(s.code==='DORO-CS45')assert.equal(+sku('CS45.01').price,2814);
  if(s.code.startsWith('GOLD-')){
    assert(sku('4551')&&!sku('4550')&&sku('CON-01')&&sku('CON-02'));
    assert.equal(+sku('4510').price,2196);
  }
  if(s.code==='GF50-STD'){
    assert(sku('19-1869')&&sku('19-1866')&&sku('GF50.5003.00'));
    Object.assign(c.extras,{gf50_frame:'GF50.1006.XX',gf50_mullion:'GF50.2005.XX',gf50_fac_cap:'GF50.6202.XX',gf50_fac_press:'GF50.6102.00'});
    const changed=calc(c);
    for(const part of Object.values(c.extras).filter(x=>typeof x==='string'&&x.startsWith('GF50.')))assert(changed.bom.some(b=>b.sku===part),part);
    assert.notEqual(r.totals.cost,changed.totals.cost);
  }
  console.log(s.code,r.bom.map(b=>b.sku||b.name).join(' ').slice(0,370));
}

import {buildDoraExample,doraExamples} from '../client/js/doraExamples.js';
assert.equal(doraExamples.length,15);
for(const [i,t] of doraExamples.entries()){
 const c=buildDoraExample(catalog,t);
 console.log('Sample',i+1,t.name);
 const r=calc(c);
 assert(r.totals.cost>0);
 console.log('Parts',r.bom.map(x=>x.sku).filter(Boolean).join(' '));
 console.log('Alerts',r.warnings.join(' | ').slice(0,520));
 if(i===0)console.log('Cuts',JSON.stringify(r.cuts).slice(0,460));
}
