// Групповой раскрой в браузере, карта цеха, закупка и прежний порядок для старых заданий.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {planBars} from '../client/js/cutPlan.js';

const cases=[];
function add(lengths,{whip=6000,kerf=4,a=10,b=14,min=500,pair=false,pp=null}={}) {
  const pieces=lengths.map((len,i)=>({len,angle:90,label:'p'+i,mark:'w'+i,pp,pairDefault:pair}));
  cases.push({pieces,whip,kerf,a,b,min,pair});
}
// 5980 мм с последним пропилом. При обычной укладке (6+3,5+2+2,2) нужно три хлыста.
// С подбором (6+2+2,5+3+2) хватает двух, с пропилами и разными кантами.
const example=[6,5,3,2,2,2].map(x=>598*x-4);
add(example);
add(example.flatMap(x=>[x,x]),{pp:2});
add([5976,5976.1,...example]);
add(Array.from({length:150},(_,i)=>200+i*7.5));
add([1999.5,1999.5,1999.5,999,999,999],{kerf:0,a:0,b:0});
add([6000,6100]);
add([]);
let seed=292;
const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
for(let i=0;i<250;i++){
  const sizes=Array.from({length:2+rand(15)},()=>100+rand(51000)/10);
  add(Array.from({length:6+rand(90)},()=>sizes[rand(sizes.length)]),{
    whip:[4800,6000,6500][rand(3)],kerf:[0,4,4.5,5][rand(4)],a:rand(25),b:rand(25),
    min:[0,500,1000][rand(3)],pair:i%3===0,pp:[null,null,1,2][rand(4)]
  });
}
const php=String.raw`
require 'server/Calc/CutOptimizer.php';
use App\Calc\CutOptimizer;
foreach(json_decode(stream_get_contents(STDIN),true) as $c){
    $args=[$c['pieces'],$c['whip'],$c['kerf'],$c['a'],$c['min'],$c['pair'],$c['b']];
    $old=CutOptimizer::plan(...[...$args,false]);
    $new=CutOptimizer::plan(...$args);
    $args[4]=0; // В снабжении порог делового остатка не требуется.
    $buy=CutOptimizer::plan(...$args);
    $new['prior']=$old['whips'];
    $new['purchase']=$buy['whips'];
    $rows[]=$new;
}
echo json_encode($rows,JSON_THROW_ON_ERROR);
`;
const rows=JSON.parse(execFileSync('php',['-r',php],{input:JSON.stringify(cases),maxBuffer:30e6}));
const shapes=bars=>bars.flatMap(b=>Array(b.rep||1).fill(JSON.stringify([b.count,b.free,b.remnant,b.pieces.map(p=>[p.len,p.angle])]))).sort();
for (const [i,c] of cases.entries()) {
  const {pieces,whip,kerf,a,b,min}=c;
  const js=planBars(pieces,whip,kerf,a,b,min), php=rows[i];
  assert.ok(php.whips<=php.prior,i);
  assert.equal(php.whips,php.purchase,i);
  assert.equal(js.whips,php.whips,i);
  assert.equal(js.pattern_saved,php.prior-php.whips,i);
  assert.equal(php.pattern_saved,js.pattern_saved,i);
  assert.deepEqual(shapes(js.bars),shapes(php.bars),i);
  const actual=[];
  for(const bar of php.bars){
    const used=bar.pieces.reduce((s,p)=>s+p.len,0)+kerf*(bar.pieces.length-1);
    assert.ok(used<=whip-a-b+1e-6,i);
    for(const p of bar.pieces) {
      actual.push([p.label,p.len]);
      if (bar.count===2) {
        actual.push([p.mateLabel,p.len]);
        assert.equal(p.mark,[p.label,p.mateLabel].map(x=>x.replace('p','w')).join(' + '));
      }
    }
  }
  assert.deepEqual(actual.sort(),pieces.filter(p=>p.len<=whip-a-b).map(p=>[p.label,p.len]).sort(),i);
  assert.equal(php.oversize.reduce((s,p)=>s+p.len*(p.pair||1),0).toFixed(1),js.over.toFixed(1),i);
}
assert.deepEqual(rows.slice(0,2).map(p=>[p.prior,p.whips,p.pattern_saved]),[[3,2,1],[6,4,2]]);
console.log(cases.length,'plans checked, including old jobs, paired cuts and purchasing');
