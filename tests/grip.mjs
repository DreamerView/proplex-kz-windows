import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {newConstruction,TEMPLATES} from '../client/js/construction.js';
const php=(src,input={})=>JSON.parse(execFileSync('php',['-r',
  'require "server/bootstrap.php"; if(App\\Env::get("DB_DATABASE")!=="dora_test" || App\\Env::get("DB_HOST")!=="127.0.0.1") exit(2); '+src],
  {input:JSON.stringify(input),maxBuffer:16000000,encoding:'utf8'}));
const catalog=php('echo json_encode((new App\\Calc\\Catalog())->forClient());');
const calc=c=>php('echo json_encode((new App\\Calc\\Engine(new App\\Calc\\Catalog()))->calculate(json_decode(stream_get_contents(STDIN),true)));',c);
import {sashKit,assemblyScheme} from '../client/js/hwkit/assembly.js';
const c=newConstruction(catalog,TEMPLATES.find(t=>t.id==='fixed'));
c.root.sash='tilt_turn_r';
for(const hw of catalog.hardware.filter(s=>s.kind==='window'&&/VHS|Футурус|Futur/i.test(s.name))){
 c.hardware_id=hw.id;c.width=820;c.height=1700;delete c.root.gripOffset;
 const cell=()=>calc(c).geometry.cells[0];
 const base=cell().hw_kit;if(!base)continue;
 c.height+=1600-base.h;
 const x=cell(),k=x.hw_kit;

 assert(k.grip);
 for(const side of ['r','l']){
   c.root.sash='tilt_turn_'+side;c.root.gripOffset=0;const ref=cell().hw_kit;
   for(const delta of [-150,150,0,900]){
   c.root.sash='tilt_turn_'+side;c.root.gripOffset=delta;
   const y=cell(),b=y.hw_kit,s=y.sash,p=b.grip.plan;
   console.log('Grip',hw.name,side,delta,JSON.stringify(p||b.grip.note),s.h,s.handle?.y);
   if(delta===0||delta===900){assert(!p);assert.deepEqual(b.items.map(i=>i.sku),ref.items.map(i=>i.sku));continue}
   assert(p);
   assert.equal(p.g,800+delta);
   assert.equal(p.length+p.top+p.bottom,p.stock);
   assert.equal(s.y+s.h/2-s.handle.y,delta);
   assert.equal(b.items.filter(i=>i.slot==='drive').length,1);
   assert.equal(b.items.find(i=>i.sku===p.ext).qty,1);
   assert.equal(s.locks.filter(l=>l[2]?.sku===p.ext).length,1);
   assert.equal(s.locks.filter(l=>l[2]?.sku===p.drive).length,b.items.find(i=>i.sku===p.drive).locks);
   assert(sashKit(y).kit.some(i=>i.sku===p.ext));
   assert.doesNotMatch(assemblyScheme(sashKit(y)).svg,/NaN|undefined/);
   assert(s.locks.some(l=>l[2]?.sku===p.ext && l[2]?.k));
   }
 }
}
assert(catalog.hardware.filter(s=>s.kind==='window'&&/VHS|Футурус|Futur/i.test(s.name)).length>=2);
const cases=[[800,1310,-150],[750,1430,100],[850,1570,-175],[820,1710,150],[910,1870,-120],[780,2160,180],[810,2290,-190],[730,1290,130],[790,1400,-150],[890,1540,180],[860,1660,-125],[930,1810,200],[760,1920,-220],[840,2150,150],[800,2310,-250]];
for(const [idx,[width,height,d]] of cases.entries()){
 const vhs=idx>=7;
 c.hardware_id=catalog.hardware.find(x=>x.kind==='window'&&(vhs?/VHS/:/Футурус|Futur/i).test(x.name)).id;
 c.width=width;c.height=height;c.root.gripOffset=d;c.root.sash=idx%2?'tilt_turn_r':'tilt_turn_l';
 const y=calc(c).geometry.cells[0],b=y.hw_kit,p=b.grip.plan,s=y.sash;
 console.log('Case',idx+1,b.h,d,p?.drive,p?.add,p?.pin,b.grip.plan?'OK':b.grip.note);
 assert(p);
 assert.equal(p.g,b.h/2+d);
 assert.equal(s.y+s.h/2-s.handle.y,d);
 assert.equal(p.length+p.top+p.bottom,p.stock);
 assert.equal(b.items.find(i=>i.sku===p.ext).qty,1);
 const cam=s.locks.filter(l=>l[2]?.sku===p.ext);
 assert.equal(cam.length,1);
 const info=cam[0][2];
 assert(info.k);
 assert.equal(info.d+info.d2,b.h);
 assert.equal(info.at==='от низа'?info.d:info.d2,p.pin);
 assert.equal(s.locks.filter(l=>l[2]?.sku===p.drive).length,b.items.find(i=>i.sku===p.drive).locks);
 assert.doesNotMatch(assemblyScheme(sashKit(y)).svg,/NaN|undefined/);
}
