// Пожелания к карте раскроя: неудобный остаток и число размеров на хлысте.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

let seed=344;
const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
const cases=[];
for(let i=0;i<160;i++){
  const sizes=Array.from({length:2+rand(9)},()=>250+rand(2600));
  cases.push({whip:[6000,6500][rand(2)],kerf:[0,4,5][rand(3)],trim:rand(20),min:[0,500,1000][rand(3)],pair:i%3===0,
    pieces:Array.from({length:4+rand(60)},(_,k)=>({len:sizes[rand(sizes.length)],angle:45,label:'p'+k,mark:'w'+k})),
    from:300,to:700,max:1+rand(4)});
}
const php=String.raw`
require 'server/Http.php';
require 'server/Calc/CutOptimizer.php';
use App\Calc\CutOptimizer as C;
$in=json_decode(stream_get_contents(STDIN),true); $rows=[];
foreach($in as $c){
    $a=[$c['pieces'],$c['whip'],$c['kerf'],$c['trim'],$c['min'],$c['pair'],null,true];
    $rows[]=['plain'=>C::plan(...$a),'empty'=>C::plan(...[...$a,C::rule(['tail_from'=>0,'tail_to'=>0,'sizes_max'=>0])]),
        'tail'=>C::plan(...[...$a,C::rule(['tail_from'=>$c['from'],'tail_to'=>$c['to']])]),
        'sizes'=>C::plan(...[...$a,C::rule(['sizes_max'=>$c['max']])]),
        'both'=>C::plan(...[...$a,C::rule(['tail_from'=>$c['from'],'tail_to'=>$c['to'],'sizes_max'=>$c['max']])])];
}
$err=0; foreach([['tail_from'=>700],['tail_from'=>700,'tail_to'=>300]] as $bad) try {C::rule($bad);} catch (App\HttpException) {$err++;}
echo json_encode(['rows'=>$rows,'err'=>$err],JSON_THROW_ON_ERROR);
`;
const out=JSON.parse(execFileSync('php',['-r',php],{input:JSON.stringify(cases),maxBuffer:60e6}));
assert.equal(out.err,2);
const lens=r=>[...r.bars.flatMap(b=>Array(b.count).fill(b.pieces.map(p=>p.len)).flat()),...r.oversize.map(p=>p.len)].sort((a,b)=>a-b);
let before=0,after=0;
out.rows.forEach((r,i)=>{
  const c=cases[i],bad=x=>x.bars.reduce((n,b)=>n+(b.free>=c.from&&b.free<=c.to?b.count:0),0);
  assert.deepEqual(r.empty,r.plain,'без пожеланий карта прежняя '+i);
  for(const k of ['tail','sizes','both']) {
    assert.deepEqual(lens(r[k]),c.pieces.map(p=>p.len).sort((a,b)=>a-b),k+' отрезки '+i);
    for(const b of r[k].bars) {
      const n=b.pieces.length,cut=b.pieces.reduce((s,p)=>s+p.len,0)+c.kerf*(n-1);
      assert.ok(cut<=c.whip-2*c.trim+0.01,k+' не помещается '+i);
      if(k!=='tail') assert.ok(new Set(b.pieces.map(p=>p.len)).size<=c.max,k+' размеров больше '+i);
    }
  }
  assert.ok(r.tail.whips<=r.plain.whips,'хлыстов больше '+i);
  if(r.tail.whips===r.plain.whips&&r.tail.paired===r.plain.paired) assert.ok(bad(r.tail)<=bad(r.plain),'неудобных больше '+i);
  before+=bad(r.plain); after+=bad(r.tail);
});
assert.ok(after<before);
console.log('Пожелания к раскрою: '+cases.length+' карт, неудобных остатков было '+before+', стало '+after);
