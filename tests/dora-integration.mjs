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

for(const code of ['GF50-STD',catalog.systems.find(s=>s.code.startsWith('AH-MQMK50-')).code]){
 const c=buildDoraExample(catalog,doraExamples[1]);
 c.system_id=catalog.systems.find(s=>s.code===code).id;
 if(code!=='GF50-STD')c.extras={};
 const first=calc(c).geometry;
 const cross=Object.fromEntries(first.facade_nodes.filter(n=>n.y===1500).map(n=>[n.id,'h']));
 assert.equal(Object.keys(cross).length,3);
 c.extras.facade_design={system:code,cross};
 const next=calc(c),bars=next.geometry.facade_bars;
 assert.equal(bars.filter(b=>b.axis_key==='h1500').length,1);
 assert.equal(bars.filter(b=>b.dir==='v').length,8);
 assert.equal(bars.filter(b=>b.dir==='h').length,13);
 if(code==='GF50-STD'){
   assert.equal(+next.bom.find(b=>b.sku==='PP0455.50').qty,26);
   assert(next.warnings.some(x=>x.includes('разрывает стойку')));
 }
 for(const key in cross)cross[key]='v';
 assert.deepEqual(calc(c).geometry.facade_bars,first.facade_bars);
 console.log('Groups',code,'ok');
}

// Модуль страницы — с настоящими подключениями; вход и загрузка файлов (им нужен браузер) заменены заглушками
const clientUrl=new URL('../client/js/',import.meta.url).href;
const manuals=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent('const can=()=>false,uploadFile=()=>{};'+
 (await import('node:fs')).readFileSync('client/js/components/Manuals.js','utf8').replace(/^import .*(auth|upload)\.js';\r?$/gm,'').replaceAll("from '../","from '"+clientUrl)));
const {glazing,joint}=manuals.default.computed;
assert.equal(glazing.call({thickness:'32'})[0].supports,'GF50.5004.00 / GF50.5111.00');
assert.equal(glazing.call({thickness:'34'})[0].supports,'GF50.5005.00 / GF50.5102.00 / GF50.5112.00');
assert.equal(glazing.call({thickness:'62'})[0].supports,'GF50.5009.00 / GF50.5106.00 / GF50.5116.00');
assert.equal(joint.call({rail:2001}),undefined);
assert.deepEqual(joint.call({rail:2004}),[35,49.3,33,10,23]);
for(let rail=2003;rail<=2017;rail++){
 const c=buildDoraExample(catalog,doraExamples[3]);
 c.extras.gf50_mullion='GF50.'+rail+'.XX';
 const result=calc(c),j=joint.call({rail});
 const dry=result.cuts.find(b=>b.sku==='GF50.4001.00');
 assert.equal(+result.bom.find(b=>b.sku==='ISO4762-5.5x13').qty,dry.pieces*(j.length-3));
 assert(Math.abs(dry.bars[0].pieces[0].len-j[2])<=0.51);
}
console.log('Groups 15 dry joints OK');
