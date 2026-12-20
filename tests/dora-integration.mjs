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
 const part=k=>r.bom.find(x=>x.sku===k);
 const cut=k=>r.cuts.find(x=>x.sku===k);
 assert(!r.warnings.some(x=>x.includes('нет артикула с ролью')),t.name);
 if(i<5){
   const ends=[32,32,18,12,40][i];
   assert.equal(cut(t.extras.gf50_mullion).pieces*2,ends);
   assert(part('19-1864')&&part(t.mm===32?'1181103':'1181102'));
   assert(part('ISO4762-5.5x'+(t.mm===32?44:38)));
   if(!i){
     const a=cut('GF50.5004.00');
     assert.equal(a.pieces,24);
     assert.equal(+part('GF50-PAD-32x3-L100').qty,24);
     assert.equal(+part('GF50-PAD-32x1-L100').qty,24);
     assert.equal(+part('GF50-WASHER-10.2x5.8x2').qty,+part('ISO4762-5.5x44').qty);
     assert.equal(a.bars[0].free,3440);
     const two=calc({...c,cut_pairs:{[a.article_id]:2}}).cuts.find(x=>x.sku===a.sku);
     assert.equal(two.whips,2);
     assert.equal(two.bars[0].free,4700);
     assert.equal(a.whips,1);
     assert(a.bars[0].pieces.every(p=>p.len===100));
     assert.equal(cut('GF50.1004.XX').pieces,5);
     assert(!part('5507')&&!part('PP0455.50')&&!part('GF50.4001.00'));
     assert(r.warnings.some(x=>x.includes('нет карты стыка')));
     console.log('Support',a.bars[0].free,a.kerf,a.trim);
   }else{
     const dry=i>=3;
     assert.equal(+part('WN127-3.9x14').qty,ends*(dry?4:2));
     if(dry){
       assert.equal(cut('GF50.4001.00').pieces,ends);
       assert.equal(+part('ISO4762-5.5x13').qty,ends*(i===3?2:3));
     }else assert.equal(+part(t.extras.gf50_joint).qty,ends);
   }
 }else assert(r.cuts.some(x=>x.role==='bead'));
}

php("App\\Database::pdo()->exec(\"UPDATE pw_settings SET value='manual' WHERE skey='static_wind_zone'\");App\\Database::pdo()->exec(\"UPDATE pw_settings SET value='300' WHERE skey='static_wind_pa'\");echo 1;");
for(const code of ['GF50-STD','AH-MQMK50-80']){
 const c=buildDoraExample(catalog,doraExamples[0]);
 c.system_id=catalog.systems.find(s=>s.code===code).id;
 c.extras=code==='GF50-STD'?{gf50_frame:'GF50.1004.XX',gf50_mullion:'GF50.2004.XX',gf50_joint:'4001'}:{};
 const r=calc(c), options=Object.values(r.facade_choices||{});
 console.log('Verification',code,JSON.stringify(r.statics?.[0]),JSON.stringify(options[0]),r.bom.find(x=>x.sku.startsWith(code==='GF50-STD'?'GF50.1004':'MQ-MK5080'))?.name);
 assert(r.geometry.facade_bars.every(x=>x.dims));
 const best=options.find(x=>x.role==='frame'&&x.best);
 assert(best,code+' missing choice');
 assert(best.best.j>=best.need);
 if(code==='GF50-STD')c.extras.gf50_frame=best.best.sku;
 else c.extras.facade_design={system:code,depth:{[best.group]:best.best.depth}};
 const r2=calc(c);
 assert(r2.bom.some(x=>x.sku===best.best.sku && x.name.includes('×')));
 assert(!Object.values(r2.facade_choices||{}).some(x=>x.group===best.group));
 console.log('Replaced',code,best.best.sku);
 if(code==='GF50-STD'){
    c.extras.gf50_mullion='GF50.2001.XX'; c.width=5800;
    c.root.sizes=[2200,1200,1200,1200];
    const rail=Object.values(calc(c).facade_choices||{}).find(o=>o.role==='mullion' && o.best);
    console.log('Rail',JSON.stringify(rail));
    assert(rail);
    c.extras.gf50_mullion=rail.best.sku;
    assert(!Object.values(calc(c).facade_choices||{}).some(o=>o.role==='mullion'));
 }

}
