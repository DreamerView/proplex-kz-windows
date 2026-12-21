import assert from 'node:assert/strict';
import {balance,glassRange,cutFrame,edgeAt,straight} from '../client/js/glassTools.js';
import {gridTree} from '../client/js/facadeGrid.js';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const art={id:99001,sku:'EST-JOIN-GF50-STD',conn_kind:'plate',addon_size:0},cat={addons:[art]};
function calc(cv){
 const p=spawnSync(process.env.PHP_BINARY||'php',['-n',fileURLToPath(new URL('edge-fixture.php',import.meta.url))],{input:JSON.stringify([['GF50-STD',32,cv]]),encoding:'utf8',maxBuffer:16777216});
 assert.equal(p.status,0,p.stdout+p.stderr);return JSON.parse(p.stdout)[0];
}
for(const first of ['v','h']){
 const dims=[500,500,500,500];
 const root=gridTree({x:dims,y:dims},first,{sash:'fixed',glass_id:1});
 const cv={width:2000,height:2000,system_id:1,quantity:1,glass_id:1,root,extras:{}};
 const orig=calc(cv).geometry;
 const x=balance(cv,orig,'v').out;
 const y=balance(x,calc(x).geometry,'h').out;
 const final=calc(y).geometry;
 console.log(first,glassRange(orig,'v'),glassRange(final,'v'),glassRange(final,'h'),y.root.sizes);
 assert.equal(final.cells.length,16);
 for(const d of ['v','h']){
   const [lo,hi]=glassRange(final,d);assert.equal(lo,hi);
   assert.deepEqual(balance(y,final,d).out,y);
   const p=d==='v'?{x:1000,y:15}:{x:15,y:1000};
   assert.equal(edgeAt(cv,p).dir,d);
   const {out,key}=cutFrame(y,cat,'',d,1000,art);
   const r=calc(out);
   assert.equal(r.geometry.cells.length,16);
   assert.equal(r.geometry.frames.length,2);
   assert.equal(r.geometry.connectors[0].dir,d);
   assert.equal(r.geometry.connectors[0].sku,art.sku);
   assert.equal(key,'j::0');
   assert(r.bom.some(b=>b.sku===art.sku&&b.net===2));
 }
 assert.deepEqual(root.sizes,dims);
}
assert(!straight([{conn_kind:'corner'}]).length);
const fixed={root:{sash:'fixed',glass_id:4},width:1410,height:1100};
const strip={...art,addon_size:10};
const r=cutFrame(fixed,{addons:[strip]},'','v',705,strip);
assert.deepEqual(r.out.root.sizes,[700,700]);
assert.equal(r.out.root.children[1].glass_id,4);
assert.throws(()=>cutFrame(fixed,cat,'','v',100,art));
assert.throws(()=>cutFrame({...fixed,root:{sash:'turn_r'}},cat,'','v',705,art));

const multi={width:2000,height:2000,root:gridTree({x:[512.5,487.5,487.5,512.5],y:[1000,1000]},'h',{sash:'fixed',glass_id:2})};
const deep=cutFrame(multi,cat,'','v',512.5,art);
assert.equal(deep.left,512.5);
assert.equal(deep.out.root.children[0].children[1].glass_id,2);
const recut=cutFrame(deep.out,cat,'1','h',1000,art);
assert.equal(recut.key,'j:1:0');
assert.equal(recut.out.root.children[1].children[0].children.length,3);

for(const first of ['v','h']){
 const root=gridTree({x:[600,800,1183.4,1016.6],y:[1208.3,1183.4,1208.3]},first,{sash:'fixed',glass_id:1});
 const cv={width:3600,height:3600,system_id:1,quantity:1,glass_id:1,root,extras:{}};
 const joined=cutFrame(cv,cat,'','v',600,art).out;
 const g=calc(joined).geometry;
 const next=balance(joined,g,'v').out;
 const after=calc(next).geometry;
 assert.deepEqual(glassRange(g,'v'),[500,1133]);
 assert.deepEqual(glassRange(after,'v'),[825,825]);
 assert.deepEqual(glassRange(after,'h'),[1133,1133]);
 assert.equal(after.cells.length,12);
 assert.deepEqual(next.root.sizes,[925,2675]);
 assert.deepEqual(next.root.connectors,joined.root.connectors);
 assert.equal(joined.root.sizes[0],600);
 assert.throws(()=>balance(joined,{...g,connectors:[{...g.connectors[0],kind:'corner'}]},'v'));
 const across=cutFrame(cv,cat,'','h',1208.3,art).out;
 const h=balance(across,calc(across).geometry,'h').out;
 const [a,b]=glassRange(calc(h).geometry,'h');assert(b-a<=1);

}
const gapCase={width:1810,height:1200,root:{join:true,split:'v',sizes:[600,1200],gaps:[10],children:[{sash:'fixed'},{sash:'fixed'}]}};
const gapGeo={kind:'facade',cells:[500,1100].map((w,i)=>({path:String(i),parts:[{glass:{w}}]})),connectors:[{dir:'v',path:'',i:0,w:10,kind:'plate'}]};
assert.deepEqual(balance(gapCase,gapGeo,'v').out.root.sizes,[900,900]);
console.log('GF50 3600 x 3600, 12 panes, straight joints on both axes, gap and corner guards OK');
