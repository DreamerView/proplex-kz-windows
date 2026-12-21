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

import {crossPlan,insertCross} from '../client/js/drawingMenu.js';
const systems=catalog.systems.filter(s=>s.kind==='facade');
console.log(systems.map(s=>s.code));assert(systems.length);
for(const s of systems){
 const c=newConstruction(catalog,ALU_TEMPLATES.find(t=>t.id==='af43'));
 c.system_id=s.id;
 const r=calc(c).geometry;
 const bar=r.facade_bars.find(b=>b.axis_key==='v1300');
 assert(bar,s.code);
 const plan=y=>crossPlan(c,bar,1300,y,r.cells,r.facade_nodes||[]);
 assert.equal(plan(80),null);
 const p=plan(750);
 assert.equal(p.fields.length,2);
 c.root=insertCross(c.root,p);
 c.extras.facade_design={system:s.code,cross:{[p.id]:'h'}};
 const res=calc(c);
 assert.equal(res.geometry.cells.length,14);
 assert(res.geometry.facade_nodes.some(n=>n.id===p.id&&n.through==='h'));
 console.log('cross',s.code,p.id);
}
