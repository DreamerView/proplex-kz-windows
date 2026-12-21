import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {balance,paneRectangle,verifyPaneScope,glassRange} from '../client/js/glassTools.js';
import {gridTree} from '../client/js/facadeGrid.js';
const fixed={sash:'fixed',glass_id:1};
const grid=(first,x=[580,920,1200],y=[740,1050,1210])=>gridTree({x,y},first,fixed);
function calc(cv){
 const run=spawnSync(process.env.PHP_BINARY||'php',['-n',fileURLToPath(new URL('edge-fixture.php',import.meta.url))],
   {input:JSON.stringify([['GF50-STD',32,cv]]),encoding:'utf8',maxBuffer:16777216});
 assert.equal(run.status,0,run.stdout.slice(0,400)+run.stderr);
 return JSON.parse(run.stdout)[0].geometry;
}
function sample(first,flat){
 const door={split:'h',sizes:[750,2250],children:[fixed,{sash:'void'}]};
 const side=grid('h',[1100],[880,2120]);
 const left=grid(first);
 const root=flat?{split:'v',sizes:[...left.sizes,950,1100],children:[...left.children,door,side]}:
 {split:'v',sizes:[2700,950,1100],children:[left,door,side]};
 return {width:4750,height:3000,root,system_id:1,quantity:1,glass_id:1,extras:{}};
}
for(const [first,flat] of [['v',false],['h',false],['v',true]]){
 const source=sample(first,flat),start=calc(source), snapshot=JSON.stringify(source);
 const corners=flat?['0.0','2.2']:['0.0.0','0.2.2'];
 const scope=paneRectangle(start,...corners);
 assert.equal(scope.length,9);assert.deepEqual(paneRectangle(start,...corners.reverse()),scope);
 assert.throws(()=>balance(source,start,'v'),/проём/);
 assert.throws(()=>balance(source,start,'h',[...scope,start.cells.find(c=>c.void||c.type==='void').path]));
 for(const dirs of ['vh','hv']){
   let cv=source,g=start;
   for(const d of dirs){
     const {out,changes}=balance(cv,g,d,scope);
     assert(changes>0);
     const trial=calc(out);
     verifyPaneScope(g,trial,scope,d);
     const [min,max]=glassRange(trial,d,scope); assert(max-min<=1);
     assert.deepEqual(out.root.children.slice(-2),source.root.children.slice(-2));
     const outside=x=>x.cells.filter(c=>!scope.includes(c.path)).map(({path,x,y,w,h,parts})=>[path,x,y,w,h,parts.map(p=>[p.glass.w,p.glass.h])]);
     assert.deepEqual(outside(trial),outside(start));
     cv=out;g=trial;
   }
   verifyPaneScope(start,g,scope,'both');
   const bad=structuredClone(g);bad.cells.at(-1).x++;
   assert.throws(()=>verifyPaneScope(start,bad,scope,'both'));
   console.log(first,flat?'flat':'nested',dirs,glassRange(g,'v',scope),glassRange(g,'h',scope));
 }
 assert.equal(snapshot,JSON.stringify(source));
}
const cv={...sample('v',false),width:2700,root:grid('v')};
const geo=calc(cv), part=paneRectangle(geo,'0.0','2.1');
assert.throws(()=>balance(cv,geo,'v',part),/импост/);
const h=balance(cv,geo,'h',part).out;
verifyPaneScope(geo,calc(h),part,'h');
assert.throws(()=>balance(cv,geo,'h',['0.0','absent']));
assert.throws(()=>balance(cv,geo,'v',['0.0']));
console.log('Scope, door, outside cells and shared-axis guards OK');

// Execute the constructor's actual event handlers with local refs and the PHP test calculator.
const {readFileSync}=await import('node:fs');
const view=readFileSync(new URL('../client/js/views/ConstructorView.js',import.meta.url),'utf8');
function handler(name){
 const m=view.match(new RegExp('    (?:async )?function '+name+'\\([^\\n]*[\\s\\S]*?\\n    }'));
 assert(m,name);return m[0];
}
const ui=Function('balance','paneRectangle','paneBounds','verifyPaneScope','calc','cv',`
 const ref=value=>({value}), c=ref(cv),result=ref({geometry:calc(cv)}),selected=ref('0.0.0'),
 multi=ref([]),multiM=ref([]),multiU=ref([]),batch=ref(null),manyMode=ref(false),
 orderLocked=ref(false),toolOff=ref(false),toolBusy=ref(false),toolNote=ref(''),areaStart=ref(false),
 activeProd=()=>null,activeMk=ref(null),withMk=x=>x,nextTick=()=>Promise.resolve(),
 clearCut=()=>{},partCell=s=>/^p:(.*):[0-9]+$/.exec(String(s))?.[1],
 isCellSel=s=>s!=null&&!String(s).includes(':'),capi={calc:async x=>({geometry:calc(x)})};
 ${['select','resetPaneArea','togglePaneArea','pickPane','applyGlassTool'].map(handler).join('\n')}
 return {togglePaneArea,pickPane,applyGlassTool,resetPaneArea,c,multi,result,toolNote};
`);
const open=cv=>ui(balance,paneRectangle,glassRange,verifyPaneScope,calc,structuredClone(cv));
for(const steps of [['v','h'],['both']]){
 const u=open(sample('h',false));
 u.togglePaneArea();u.pickPane('0.0.0');u.pickPane('0.2.2');
 assert.equal(u.multi.value.length,9);
 for(const d of steps){
   await u.applyGlassTool(d);
   assert.match(u.toolNote.value,/выбрано 9/,u.toolNote.value);
   assert.equal(u.multi.value.length,9);
   u.result.value.geometry=calc(u.c.value);
 }
 assert.deepEqual(glassRange(u.result.value.geometry,'v',u.multi.value),[841,841]);
 assert.deepEqual(glassRange(u.result.value.geometry,'h',u.multi.value),[933,933]);
 u.resetPaneArea();assert.deepEqual(u.multi.value,[]);
}
const whole=open(cv);
await whole.applyGlassTool('both');
for(const d of ['v','h']){
 const [lo,hi]=glassRange(calc(whole.c.value),d);
 assert(hi-lo<=1,whole.toolNote.value);
}
const partial=open(cv);
partial.pickPane('0.0');partial.pickPane('0.1',{add:true});
assert.equal(partial.multi.value.length,2);
const saved=JSON.stringify(cv);
await partial.applyGlassTool('h');
assert.match(partial.toolNote.value,/выбрано 2/);
assert.equal(JSON.stringify(cv),saved);
const cancelled=open(cv);
cancelled.togglePaneArea();cancelled.pickPane('0.0');cancelled.pickPane('2.2');
const pending=cancelled.applyGlassTool('both');cancelled.resetPaneArea();await pending;
assert.equal(JSON.stringify(cancelled.c.value),saved);
console.log('Constructor handlers: rectangle, multi-select, both axes, reset, stale result and full product OK');

const manual=structuredClone(cv);
manual.extras.facade_design={depth:{h740:82,h1790:100},cross:{'580@740':'v','1500@1790':'h'}};
const group=['0.0','0.1','1.0','1.1'];
const alt=balance(manual,geo,'h',group).out;
const moved=alt.root.children[0].sizes[0];
assert.notEqual(moved,740);
assert.deepEqual(alt.extras.facade_design.depth,{h740:82,h1790:100,['h'+moved]:82});
assert.equal(alt.extras.facade_design.cross['580@'+moved],'v');
assert.equal(alt.extras.facade_design.cross['1500@1790'],'h');
const withDoor=sample('v',true);
const dg=calc(withDoor);
withDoor.root.children[3].children[1]={sash:'door_in_l',glass_id:1,hardware_id:12};
const paths=paneRectangle(dg,'0.0','2.2');
assert.deepEqual(balance(withDoor,dg,'v',paths).out.root.children[3],withDoor.root.children[3]);
console.log('Manual axis settings and door subtree preserved');
