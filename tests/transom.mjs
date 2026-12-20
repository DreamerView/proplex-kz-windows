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
c.root.sash='tilt';
const systems=catalog.hardware.filter(x=>x.kind==='window');
console.log('Groups',systems.map(x=>x.name).join(','));
for(const hw of systems.filter(s=>/VHS|Футурус|Futur|AGB/i.test(s.name))){
 c.hardware_id=hw.id;c.width=1300;c.height=730;delete c.root.transom;
 const cell=()=>calc(c).geometry.cells[0];
 const base=cell().hw_kit;
 if(!base){console.log('Groups no tilt kit',hw.name);continue;}
 c.width+=1190-base.w;c.height+=612-base.h;
 for(const opts of [{},{mode:'plus'},{mode:'plus',ext:'cut',length:400},{hinges:'catalog'}]){
 c.root.transom=opts;
 const x=cell(),k=x.hw_kit,a=assemblyScheme(sashKit(x));
 console.log('Groups',hw.name,k.w,k.h,JSON.stringify(opts),k.items.map(y=>y.sku+'*'+y.qty).join(','),k.transom?.choices.map(x=>x.label.split(' · ')[1]).join(','),a.list.filter(y=>!y.drawn).map(y=>y.sku).join(','));
 if(/VHS/.test(hw.name)&&k.params.vhcorner){
 assert(k.transom);
 const drawn=sashKit(x).kit.filter(y=>y.sku==='VVM');
 assert.deepEqual(drawn.map(y=>y.at),['left','right']);
 assert.equal(k.items.find(y=>y.sku===(opts.hinges?'VUM-13':'VABM-13')).qty,2);
 assert(!a.list.some(y=>!y.drawn));
 if(!opts.mode){
   assert(k.transom.choices.length);
   c.root.transom={drive:k.transom.choices[0].id};
   const swapped=cell().hw_kit;
   assert(swapped.items.some(y=>y.sku.startsWith('XPP.')));
   assert(!swapped.items.some(y=>y.sku.startsWith('VTA-')));
 }
 assert.equal(k.items.find(y=>y.sku==='VVM').qty,2);
 assert.equal(k.items.find(y=>y.sku==='VUMF').qty,2);
 if(opts.mode==='plus'){
 assert(k.items.some(y=>y.sku==='VGR-3'));
 assert.equal(k.items.find(y=>y.sku==='VCD-1').qty,2);
 if(opts.ext==='cut'){
 assert.equal(k.items.find(y=>y.sku==='VIL').qty,2);
 assert.equal(sashKit(x).kit.filter(y=>y.sku==='VIL').length,2);
 assert.equal(k.items.find(y=>y.sku==='VKK-07').qty,5);
}
 }
 }
 }
}

const vh=systems.find(h=>/VHS/.test(h.name));c.hardware_id=vh.id;
c.root.sash='tilt';c.root.transom={mode:'plus'};
const frame=()=>calc(c).geometry.cells[0];
let tmp=frame();c.width+=1190-tmp.hw_kit.w;c.height+=612-tmp.hw_kit.h;
assert.equal(frame().hw_kit.transom.max,429);
assert(!frame().hw_kit.items.some(y=>y.sku==='VIL'));
c.height+=180;
assert.equal(frame().hw_kit.items.find(y=>y.sku==='VIL').qty,2);
c.height-=180;c.root.transom={mode:'plus',ext:'cut',length:450};
assert(!frame().hw_kit.items.some(y=>y.sku==='VIL'));
c.root.transom={drive:999999};
assert.equal(frame().hw_kit.transom.drive,0);
delete c.root.transom;
c.root.sash='tilt_turn_r';c.height+=800;
for(const width of [530,710,890,1190,1320]){
 c.width+=width-frame().hw_kit.w;
 const x=frame(),k=sashKit(x),scheme=assemblyScheme(k);
 assert(k.kit.some(p=>/^VMK-/.test(p.sku)));
 assert.doesNotMatch(scheme.svg,/NaN|undefined/);
}
console.log('Groups VMK geometry and VIL sizing OK');