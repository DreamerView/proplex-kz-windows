import assert from 'node:assert/strict';
import CutBar from '../client/js/components/CutBar.js';
const pieces=[45,45,90,'90/45','45/90'].map(angle=>({angle,len:600}));
const cut=CutBar.computed.layout.call({bar:{pieces},trim:10,tEnd:10,kerf:4,whip:6000});
for(const [i,p] of cut.pieces.entries()){
  const [a,b,c,d]=p.points.split(' ').map(pair=>Number(pair.split(',')[0]));
  assert.equal(d,10+i*604);
  assert.equal(c-d,600);
  assert.equal(a>d,[0,1,4].includes(i));
  assert.equal(b<c,[0,1,3].includes(i));
}
