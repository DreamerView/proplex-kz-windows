import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const fixed = {sash:'fixed'}, door = {sash:'door_out_r'};
const row = (children,sizes) => ({split:'v',children,sizes});
const pair = type => ({...row([{sash:type+'_l'},{sash:type+'_r'}],[500,700]),shtulp:true});
const upper = child => ({split:'h',sizes:[350,1850],children:[fixed,child]});
const data = [];
function add(root, threshold='alu', code='AH-XJ75K-D', mm=34) {
  return data.push([code,mm,{width:2100,height:2200,quantity:1,glass_id:1,root,extras:{threshold}}])-1;
}
const comparisons = [];
for (const [code,mm] of [['AH-XJ75K-D',34],['AH-XJ65K-D',24],['DORO-CS45-D',24],['DORO-AWD65-T',32],['GOLD-45-D',24]]) {
  for (const threshold of ['alu','none']) {
    for (const mirror of [false,true]) {
      const flat = mirror ? row([fixed,fixed,door],[600,600,900]) : row([door,fixed,fixed],[900,600,600]);
      const nested = mirror ? row([fixed,row([fixed,door],[600,900])],[600,1500])
                            : row([row([door,fixed],[900,600]),fixed],[1500,600]);
      for (const wrap of [x=>x,upper]) {
        comparisons.push([add(wrap(flat),threshold,code,mm),add(wrap(nested),threshold,code,mm)]);
      }
    }
  }
}
const windows = add(row([door,pair('turn')],[900,1200]));
const noSill = add(row([door,pair('turn')],[900,1200]),'none');
const onlyWindows = add(pair('turn'));
const doors = add(row([fixed,pair('door_out')],[900,1200]));
const p = spawnSync(process.env.PHP_BINARY||'php',['-n',fileURLToPath(new URL('edge-fixture.php',import.meta.url))],
  {input:JSON.stringify(data),encoding:'utf8',maxBuffer:32*1024*1024});
assert.equal(p.status,0,String(p.error||p.stderr||p.stdout).slice(0,800));
const results = JSON.parse(p.stdout);
assert.equal(results.length,data.length);
const lengths = (i,sku) => results[i].cuts.filter(b=>b.sku===sku).flatMap(b=>b.list.map(p=>p.len)).sort((a,b)=>a-b);
const cuts = i => results[i].cuts.flatMap(b=>b.list.map(p=>[b.sku,p.len,p.angle])).sort();
const materials = i => results[i].bom.map(b=>[b.sku,b.net]).sort();
const geo = i => results[i].geometry;
for (const [a,b] of comparisons) {
  const msg = data[a][0]+' '+data[a][2].extras.threshold+' #'+a;
  assert.deepEqual(cuts(a),cuts(b),msg);
  assert.deepEqual(geo(a).thresholds,geo(b).thresholds,msg);
  assert.deepEqual(geo(a).frame_bottoms,geo(b).frame_bottoms,msg);
  assert.deepEqual(materials(a),materials(b),msg);
  assert.deepEqual(results[a].joints,results[b].joints,msg);
}
assert.deepEqual(lengths(1,'XJ-75K02'),[2112,2156]);
assert.deepEqual(lengths(windows,'XJ-75K09'),[794.5]);
for (const i of [windows,noSill]) {
  assert.equal(geo(i).frame_bottoms[0].w,1094.5);
  assert.deepEqual(geo(i).cells.map(c=>c.b.b),[i===windows?'t':'n','f','f']);
}
assert.deepEqual(lengths(noSill,'XJ-75K09'),[]);
assert.deepEqual(geo(onlyWindows).thresholds,[]);
assert.deepEqual(lengths(onlyWindows,'XJ-75K01'),[2100,2100,2200,2200]);
assert.deepEqual(lengths(doors,'XJ-75K09'),[1094.5]);
assert.deepEqual(lengths(doors,'XJ-75K05'),[1094.5,2116,2116]);
assert.deepEqual(lengths(doors,'XJ-75K08-1.4'),[2129.4]);
console.log(data.length,'door and window bottom calculations OK');
