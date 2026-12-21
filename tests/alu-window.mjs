import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {newConstruction,TEMPLATES} from '../client/js/construction.js';
const php=(src,input={})=>JSON.parse(execFileSync('php',['-r',
  'require "server/bootstrap.php"; if(App\\Env::get("DB_DATABASE")!=="dora_test" || App\\Env::get("DB_HOST")!=="127.0.0.1") exit(2); '+src],
  {input:JSON.stringify(input),maxBuffer:16000000,encoding:'utf8'}));
const catalog=php('echo json_encode((new App\\Calc\\Catalog())->forClient());');
const calc=c=>php('echo json_encode((new App\\Calc\\Engine(new App\\Calc\\Catalog()))->calculate(json_decode(stream_get_contents(STDIN),true)));',c);
import {ALU_TEMPLATES} from '../client/js/aluTemplates.js';
import {issueSettings} from '../client/js/issueSettings.js';
const systems=catalog.systems.filter(s=>s.material==='alu');
const facade=systems.find(s=>s.kind==='facade'&&/GF50/.test(s.name))||systems.find(s=>s.kind==='facade');
const win=systems.find(s=>s.kind==='window' && /65/.test(s.name))||systems.find(s=>s.kind==='window');
assert(facade&&win);
const facades=ALU_TEMPLATES.filter(t=>t.group==='facade');
assert.equal(new Set(facades.map(t=>t.id)).size,14);
for(const t of facades){
 const c=newConstruction(catalog,t);c.system_id=facade.id;
 const r=calc(c);
 assert.equal(r.geometry.cells.length,c.root.children.reduce((n,ch)=>n+ch.children.length,0));
 assert.equal(r.geometry.material,'alu');
 console.log('Facade',t.id,r.geometry.cells.length);
}
const c=newConstruction(catalog,ALU_TEMPLATES.find(t=>t.id==='aw2'));
c.system_id=win.id;
c.hardware_id=c.root.hardware_id=999999;
for(const sash of ['tilt_turn_r','turn_l','tilt']){
 c.root.sash=sash;
 const r=calc(c);
 const rows=r.bom.filter(b=>b.src?.to?.t==='hw_kits');
 console.log('Kit',sash,rows.map(b=>b.name),r.bom.filter(b=>b.group==='Фурнитура').map(b=>b.name));
 assert.equal(rows.length,1);
 assert.match(rows[0].name,/HOPO/i);
 assert.doesNotMatch(JSON.stringify([r.warnings,r.description,r.bom]),/Футурус|Futurus/i);
 assert.equal(issueSettings('Створка 1: фурнитура',r,win.id,33)[0].href,'/catalog/hw_kits');
}
c.root.sash='tilt_turn_r';
const manual=catalog.hw_kits.find(k=>k.brand==='VITRUV'&&k.opening==='tilt_turn');
if(manual){c.root.hw_kit_id=manual.id;assert(calc(c).bom.some(b=>b.name.includes('VITRUV')))}
c.root.hw_kit_id=999999;
const missing=calc(c);
assert(missing.warnings.some(w=>w.includes('недоступен')));
assert(!missing.bom.some(b=>b.src?.to?.t==='hw_kits'));
delete c.root.hw_kit_id;c.extras.no_hw=true;
assert(!calc(c).bom.some(b=>b.src?.to?.t==='hw_kits'));
console.log('AL OK');
