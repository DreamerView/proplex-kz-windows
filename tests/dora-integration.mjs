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
  console.log(s.code,r.bom.map(b=>b.sku||b.name).join(' ').slice(0,370));
}
