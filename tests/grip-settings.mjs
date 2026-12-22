import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {newConstruction,TEMPLATES} from '../client/js/construction.js';
const php=(src,input={})=>JSON.parse(execFileSync('php',['-r',
  'require "server/bootstrap.php"; if(App\\Env::get("DB_DATABASE")!=="dora_test" || App\\Env::get("DB_HOST")!=="127.0.0.1") exit(2); '+src],
  {input:JSON.stringify(input),maxBuffer:16000000,encoding:'utf8'}));
const catalog=php('echo json_encode((new App\\Calc\\Catalog())->forClient());');
const cases=[];
function add(re,hw_params,gripOffset,width=1050){
 const c=newConstruction(catalog,TEMPLATES.find(t=>t.id==='fixed'));
 c.hardware_id=catalog.hardware.find(x=>x.kind==='window'&&re.test(x.name)).id;
 c.width=width;c.height=1710;
 Object.assign(c.root,{sash:'tilt_turn_r',hw_params,gripOffset});
 cases.push(c);
}
for(const vhcorner of ['1','5','7','8'])
 for(const vhbottom of ['vert','vok','horiz','secure'])
 for(const vhdrive of ['std','s'])
 for(const vhext of ['off','top'])
 for(const axis of ['9','13'])
 for(const d of [-150,150])add(/VHS/,{vhcorner,vhbottom,vhdrive,vhext,axis},d,vhext==='top'?1050:820);
for(const cam of ['11','8','v'])for(const bottom of ['corner','latch'])
 for(const d of [-150,150,-90,90,-250,250])add(/Футурус|Futur/i,{cam,bottom},d);
add(/VHS/,{vhext:'handle'},150);
add(/VHS/,{vhext:'top'},150,820);
const run=batch=>php(String.raw`
$cat=new App\Calc\Catalog();
foreach(json_decode(stream_get_contents(STDIN),true) as $c){
 $r=(new App\Calc\Engine($cat))->calculate($c);
 $k=$r["geometry"]["cells"][0]["hw_kit"];
 $out[]=[$k["params"],$k["grip"],array_column($k["items"],"sku"),array_column($r["geometry"]["cells"][0]["sash"]["locks"],2)];
}
echo json_encode($out);`,batch);
const data=run(cases);
assert.equal(data.length,cases.length);
let accepted=0;
for(const [i,[params,g,parts,locks]] of data.entries()){
 const {hw_params:p,gripOffset:d}=cases[i].root;
 const vhs=g.brand==='VHS';
 const plan=g.plan;
 assert.equal(g.offset,d);
 assert.equal(g.center,800);
 if(p.vhext==='handle'||(p.vhext==='top'&&cases[i].width===820)||(!vhs&&(p.cam!=='11'||Math.abs(d)===250))){
   assert(!plan);assert.match(g.note,/не применено/);
   if(p.vhext==='top')assert.match(g.note,/ножниц/);
   continue;
 }
 accepted++;
 assert(plan);
 const {g:y,stock,length,top,bottom,blank,add,extTrim,start,end,joint,pin,drive,ext}=plan;
 assert.equal(y,800+d);
 assert(g.bands.some(b=>b.drive===drive&&b.dir*d>=b.min&&b.dir*d<=b.max));
 assert(Math.max(top,bottom)<=plan.limit);
 assert.equal(length+top+bottom,stock);
 assert.equal(length,end-start);
 assert.equal(extTrim+add,blank);
 assert(Math.min(top,bottom,extTrim)>=0);
 assert.equal(joint,d>0?start:end);
 assert.equal(start-(d>0?add:0),vhs?(['vert','vok'].includes(params.vhbottom)?153:155):108);
 assert.equal(1600-end-(d<0?add:0),vhs?155:108);
 assert.equal(Math.abs(pin-joint),add-(vhs?81.5:55));
 const count=p.vhext==='top'?2:1;
 assert.equal(parts.filter(x=>x===ext).length,count);
 assert.equal(locks.filter(x=>x?.sku===ext).length,count);
 if(vhs){
   assert.equal(params.vhbottom,p.vhbottom==='vok'&&p.vhext==='top'?'vert':p.vhbottom);
   for(const k of ['axis','vhcorner','vhdrive','vhext'])assert.equal(params[k],p[k]);
   assert.equal(drive,p.vhdrive==='s'?'VGR-S':'VGR-3');
   assert.equal(extTrim,200);
 }else{
   assert.equal(params.bottom,p.bottom);
   assert.equal(drive,'XPO.1600-2');
   assert.equal(extTrim,Math.abs(d)===90?200:97);
 }
}
console.log(data.length,'cases,',accepted,'plans,',data.length-accepted,'rejected');
const sample=[cases[0],cases[8],cases[256]];
const centered=run(sample.map(c=>({...c,root:{...c.root,gripOffset:0}})));
const probes=[];
for(const [i,[,g]] of centered.entries()){
 assert(!g.plan && g.bands.length);
 const down=g.bands.filter(b=>b.dir<0).map(b=>[b.drive,b.min,b.max]).sort();
 if(i===0)assert.deepEqual(down,[['VGR-2',212,290],['VGR-3',20,210]]);
 if(i===2)assert.deepEqual(down,[['XPO.1600-2',0.5,199.5]]);
 for(const b of g.bands){
  for(const d of [b.min-0.5,b.min,(b.min+b.max)/2,b.max,b.max+0.5]){
   const gripOffset=b.dir*Math.round(d*2)/2 || 0;
   const c=sample[i];
   probes.push({...c,root:{...c.root,gripOffset}});
  }
 }
}
for(const [i,[,g]] of run(probes).entries()){
 const d=probes[i].root.gripOffset;
 assert.equal(g.offset,d);
 assert.equal(!!g.plan,g.bands.some(b=>b.dir*d>=b.min&&b.dir*d<=b.max));
 if(g.plan){
  const p=g.plan;
  assert(p.top>=0 && p.bottom>=0 && Math.max(p.top,p.bottom)<=p.limit);
  assert.equal(p.top+p.bottom+p.length,p.stock);
  assert.equal(p.joint,d<0?p.end:p.start);
 }
}
console.log(probes.length,'boundary probes OK');
