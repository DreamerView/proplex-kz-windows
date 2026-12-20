import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {planBars} from '../client/js/cutPlan.js';
import {whipPurchase} from '../client/js/whipPurchase.js';
const cases = [];
function check(lens, whips, paired, pp=null, length=6500, enabled=true) {
  const pieces=lens.map(len=>({len,angle:45,pp,pairDefault:enabled}));
  const plan=planBars(pieces,length,4,10,20,500);
  assert.equal(plan.whips,whips);
  assert.equal(!!plan.paired,paired);
  assert.equal(plan.bars.reduce((n,b)=>n+b.pieces.length*b.count*b.rep,0),lens.length);
  const purchase=whipPurchase([{key:'a1|frame',unit:'м',price:100}], [{...plan,whip:length,article_id:1}]);
  assert.equal(purchase.groups[0].metres,whips*length/1000);
  assert.equal(purchase.groups[0].cost,whips*length/10);
  cases.push({pieces,length,enabled,whips,paired});
}
const frame=[1406,1406,1306,1306];
check(frame,1,false);
check(frame,2,true,2);
check([...frame,...frame],2,true);
check([...frame,...frame],2,false,1);
check([...frame,...frame],2,false,null,6500,false);
check([2983,2983],1,false,null,6000);
check([2984,2984],2,true,null,6000);
check([2000,2000,2000],1,false);
const php=String.raw`
require 'server/Calc/CutOptimizer.php';
foreach(json_decode(stream_get_contents(STDIN),true) as $c) {
  $plan=App\Calc\CutOptimizer::plan($c['pieces'],$c['length'],4,10,500,$c['enabled'],20);
  if ($plan['whips']!==$c['whips'] || $plan['paired']!==$c['paired']) throw new Exception(json_encode($plan));
}
`;
execFileSync('php',['-r',php],{input:JSON.stringify(cases)});
console.log('8 single/paired plans verified with server, browser and purchase');
