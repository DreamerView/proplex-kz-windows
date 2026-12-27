import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {aluCases,prepareCase} from '../client/js/aluCases.js';
import {jointDetail,jointOptions,jointTotals,jointScene,guideSteps} from '../client/js/facadeJoints.js';
import {profileSpec} from '../client/js/facadeSections.js';
import {projectScene} from '../client/js/facadeWorkshop.js';
import {sections} from '../client/js/catalogSections.js';
import {makeBuffer,raster} from '../client/js/facadeRaster.js';

const t=aluCases.find(c=>c.code==='GF50-STD'&&c.joint==='4001');
const orig=prepareCase({settings:{},systems:[{code:t.code,material:'alu',id:1,kind:t.kind||'window'}],glass:[{id:1,thickness:t.mm}],colors:[{id:1}],hardware:[{id:1},{id:2,kind:'door'}]},t);
const buf=makeBuffer(320,220),pixels=new Uint8ClampedArray(320*220*4);
const cases=[];
for(let i=2003;i<=2017;i++){
  const rail='GF50.'+i+'.XX';
  const types=jointOptions([rail]);
  assert.equal(types.length,i===2003?1:3);
  for(const type of types){
    const d=jointDetail(rail,type);
    assert(sections.has(d.sku));
    const specs={post:profileSpec('GF50-STD','post','GF50.1004.XX'),rail:profileSpec('GF50-STD','rail',rail)};
    assert.equal(guideSteps(d).length,4);
    for(let step=0;step<4;step++){
      const boxes=jointScene(specs,d,step);
      assert(boxes.every(q=>[q.x,q.y,q.z,q.d,q.w,q.h].every(Number.isFinite)&&q.w>0&&q.d>0&&q.h>0));
      assert.equal(boxes.some(q=>q.key==='post'),step>0);
      assert.equal(boxes.some(q=>q.key==='rail'),step>=2);
      assert.equal(boxes.filter(q=>q.key==='socket'&&type==='4001').length,step?d.iso:0);
      const scene=projectScene(boxes,{yaw:-32,pitch:21});
      raster(scene,buf,pixels);
      assert(buf.ids.some(Boolean));
    }
    const config=structuredClone(orig);
    Object.assign(config.extras,{gf50_mullion:rail,gf50_joint:type});
    cases.push([t.code,t.mm,config]);
  }
}
assert.equal(cases.length,43);
assert.equal(jointDetail('GF50.2003.XX','5507'),null);
assert.equal(jointTotals([{dir:'h',sku:'GF50.2003.XX'},{dir:'h',sku:'GF50.2004.XX'}],'PP0455.50'),null);
assert.equal(jointTotals([{dir:'v',sku:'GF50.1004.XX'}],'4001'),null);
const mixed=jointTotals([{dir:'h',sku:'GF50.2003.XX'},{dir:'h',sku:'GF50.2017.XX'}],'4001');
assert.deepEqual([mixed.rows.length,mixed.ends,mixed.iso,mixed.wn],[2,4,14,16]);
for(let i=0;i<cases.length;i+=4){
  const batch=cases.slice(i,i+4);
  const run=spawnSync(process.env.PHP_BINARY||'php',[fileURLToPath(new URL('edge-fixture.php',import.meta.url))],{
    input:JSON.stringify(batch),encoding:'utf8',maxBuffer:32*1024*1024});
  assert.equal(run.status,0,String(run.error||run.stderr||run.stdout?.slice(0,400)));
  const result=JSON.parse(run.stdout);
  assert.equal(result.length,batch.length);
  for(const [idx,{geometry,bom,cuts}] of result.entries()){
    const {gf50_joint:type,gf50_mullion:rail}=batch[idx][2].extras;
    const kit=jointTotals(geometry.facade_bars,type);
    assert(kit&&kit.ends>0);
    assert.equal(kit.rows.length,1);
    assert.equal(kit.rows[0].rail,rail);
    assert.equal(kit.ends,geometry.gf50_ends);
    const net=sku=>bom.filter(b=>b.sku===sku).reduce((n,b)=>n+Number(b.net),0);
    assert.equal(net('ISO4762-5.5x13'),kit.iso);
    assert.equal(net('WN127-3.9x14'),kit.wn);
    for(const button of ['5507','PP0455.50'])assert.equal(net(button),type===button?kit.ends:0);
    const pieces=cuts.filter(c=>c.sku==='GF50.4001.00').flatMap(c=>c.list||[]);
    assert.equal(pieces.length,type==='4001'?kit.ends:0);
    assert(pieces.every(q=>Number(q.len)===kit.rows[0].length));
  }
}
console.log('GF50 · 43 combinations, 172 guide views, quantities and cut lengths match PHP');
