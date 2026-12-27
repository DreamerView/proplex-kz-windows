import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {aluCases,prepareCase} from '../client/js/aluCases.js';
import {profileSpec} from '../client/js/facadeSections.js';
import {projectScene} from '../client/js/facadeWorkshop.js';
import {sections} from '../client/js/catalogSections.js';
import {makeBuffer,raster} from '../client/js/facadeRaster.js';

const t=aluCases.find(c=>c.code==='GF50-STD'&&c.joint==='4001');
const orig=prepareCase({settings:{},systems:[{code:t.code,material:'alu',id:1,kind:t.kind||'window'}],glass:[{id:1,thickness:t.mm}],colors:[{id:1}],hardware:[{id:1},{id:2,kind:'door'}]},t);
import {mmList,glassRow,loadPlan,glazingAudit,adjacentBars,presses,caps} from '../client/js/facadeGlazing.js';
import {glassScene,layers} from '../client/js/facadeGlassModel.js';

const cases=[];
const add=(mm,props={},modify=()=>{})=>{
  const c=structuredClone(orig);Object.assign(c.extras,props);modify(c);cases.push([t.code,mm,c]);
};
for(const mm of mmList)add(mm);
for(const gf50_fac_press of Object.keys(presses))for(const gf50_fac_cap of Object.keys(caps))add(32,{gf50_fac_press,gf50_fac_cap});
add(32,{},c=>{c.root.children[0].children[1]={sash:'void'}});
add(24,{},c=>{c.root={sash:'fixed'};c.width=980});
add(32,{},c=>{c.root={sash:'fixed'};c.width=2500});
let sample,rows=0;
for(let i=0;i<cases.length;i+=4){
  const batch=cases.slice(i,i+4);
  const run=spawnSync(process.env.PHP_BINARY||'php',[fileURLToPath(new URL('edge-fixture.php',import.meta.url))],{
    input:JSON.stringify(batch),encoding:'utf8',maxBuffer:32*1024*1024});
  assert.equal(run.status,0,'batch '+i+': '+String(run.error||run.stderr||run.stdout?.slice(0,400)));
  const result=JSON.parse(run.stdout);
  assert.equal(result.length,batch.length);
  for(const [j,r] of result.entries()){
    const audit=glazingAudit(r.geometry,r.bom,r.cuts);
    const {gf50_fac_press:p,gf50_fac_cap:c}=batch[j][2].extras;
    assert(audit.fields.length&&audit.rows.length);
    assert(audit.fields.every(f=>f.mm===batch[j][1]));
    const bars=r.geometry.facade_bars;
    if(p)assert(bars.every(b=>b.press_sku===p&&b.cap_sku===c));
    if(i+j===42)assert(!audit.auto&&audit.fields.length===3);
    if(i+j>=43)assert(!audit.rows.some(x=>x.sku.startsWith('GF50-PAD')));
    assert.deepEqual(audit.rows.filter(x=>!x.ok),[],JSON.stringify([batch[j][1],audit.rows.filter(x=>!x.ok)]));
    for(const a of audit.rows){
      if(a.unit==='отр.'){
        const list=r.cuts.filter(x=>x.sku===a.sku).flatMap(x=>x.list);
        assert.equal(a.qty,list.length);assert(list.every(l=>Number(l.len)===100));
      }
    }
    for(const f of audit.fields)for(const d of ['h','v']){
      const sides=adjacentBars(bars,f.cell,d);
      assert.equal(sides.length,2,'sides '+(i+j)+' '+f.id+' '+d);
    }
    if(i+j===14)sample=r;
    rows+=audit.rows.length;
  }
}
console.log('GF50 · '+cases.length+' calculations · '+rows+' BOM rows incl. 30 thicknesses, 12 cover sets, opening and narrow/wide panes OK');

// Проверки границ и отказов. Это независимые от PHP сценарии в памяти.
const {geometry:geo,bom,cuts}=sample;
const audit=glazingAudit(geo,bom,cuts),one=audit.fields[0];
const noSupport=glazingAudit(geo,bom,cuts.filter(c=>c.role!=='bead'));
assert(noSupport.rows.some(r=>r.sku==='GF50.5004.00'&&r.actual===null&&!r.ok));
assert(glazingAudit(geo,bom.filter(b=>b.sku!=='19-1864'),cuts).rows.some(r=>!r.ok&&r.sku==='19-1864'));
const mix=structuredClone(geo);mix.cells[0].parts[0].glass.thickness=24;
const mixed=glazingAudit(mix,bom,cuts);
assert(!mixed.auto&&!mixed.rows.some(r=>r.sku.startsWith('ISO4762')||r.sku.startsWith('118110')));
for(const w of [999,1000,2000,2001])assert.equal(!!loadPlan({...one,w}).pads.length,w>=1000&&w<=2000);
for(const kg of [0,500,500.01,1001]){
  const p=loadPlan({...one,kg});assert.equal(!!p.seat,kg<=500);
  if(!kg||kg>500)assert(p.notes.length);
  if(kg>500)assert(!p.pads.length);
}
for(const n of [0,3,23,64,NaN,12.2])assert.equal(glassRow(n),null);
assert.deepEqual(layers(one),[4,10,4,10,4]);
assert.deepEqual(layers({...one,formula:'?'}),[32]);
const buf=makeBuffer(300,205),pixels=new Uint8ClampedArray(300*205*4);
let scenes=0;
for(const mm of mmList){
  const row=glassRow(mm);
  for(const s of [row.post,row.rail,row.outside,row.seat,...row.bridges].filter(Boolean))assert(sections.has(s),s);
  for(const mode of ['support','glazing','seals']){
    for(const key of mode==='support'?['rail']:['post','rail']){
      const v=key==='post',profile=profileSpec('GF50-STD',key,v?'GF50.1004.XX':'GF50.2004.XX');
      const model={profile,field:{...one,mm},mode,press:Object.keys(presses)[mm/2%2],cap:Object.keys(caps)[mm/2%6]};
      for(let step=0;step<(mode==='glazing'?5:4);step++){
        const boxes=glassScene({...model,step,spread:step%2?0.7:0});
        assert(boxes.length&&boxes.every(q=>[q.x,q.y,q.z,q.d,q.w,q.h].every(Number.isFinite)&&q.w>0&&q.d>0&&q.h>0));
        const has=k=>boxes.some(b=>b.key===k);
        assert.equal(has('cap'),mode==='glazing'&&step===4);
        assert.equal(has('washer'),mode==='glazing'&&step>=3);
        assert.equal(has('glass'),step>=(mode==='support'?3:1));
        assert.equal(has('block'),mode==='support'&&!!row.seat);
        assert.equal(has('thermal'),mode!=='support'&&step>=2&&row.bridges.length>0);
        for(const angles of [{yaw:-44,pitch:32},v?{yaw:0,pitch:90}:{yaw:-90,pitch:0}]){
          const scene=projectScene(boxes,angles);raster(scene,buf,pixels);assert(buf.ids.some(Boolean));scenes++;
        }
      }
      const denied=glassScene({...model,step:4,fasteners:false,cap:'GF50.6215.XX'});
      assert(!denied.some(b=>['thermal','cap','screw','washer'].includes(b.key)));
    }
  }
}
console.log('GF50 · '+scenes+' projections · missing rows, mixed thickness, support limits, 3D and sections OK');
