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
 console.log('Grip',hw.name,k.h,k.params,Object.keys(x));
 console.log('Grip',JSON.stringify(k.items.filter(i=>['handle','corner_th','corner_bh'].includes(i.side)).map(i=>[i.sku,i.len,i.pos,i.side])));
}
