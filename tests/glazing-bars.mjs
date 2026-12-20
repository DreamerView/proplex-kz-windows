import assert from 'node:assert/strict';
import {glazingBars} from '../client/js/glazingBars.js';
const p={rect:{x:132,y:132,w:486,h:1136},bars:{w:18,v:[375],h:[510.7,889.3]}};
assert.deepEqual(glazingBars(p),[
  {x:366,y:132,w:18,h:1136,vertical:true},
  {x:132,y:501.7,w:486,h:18,vertical:false},
  {x:132,y:880.3,w:486,h:18,vertical:false}
]);
assert.equal(glazingBars({...p,glass:{kind:'panel'}}).length,0);
assert.equal(glazingBars({...p,bars:null}).length,0);
p.bars.vs=[[200,1020]];
p.bars.hs=[[160,450],[190,410]];
assert.deepEqual(glazingBars(p).map(r=>r.vertical?r.h:r.w),[820,290,220]);
