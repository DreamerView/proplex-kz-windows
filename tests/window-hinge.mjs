import assert from 'node:assert/strict';
import {geometry,snapshot} from '../client/js/kitMotion.js';
import {windowHingeShape,windowHingeSvg,isTiltTurnHinge} from '../client/js/windowHinge.js';
for (const h of [180,390,1250,2070]) for (const left of [true,false]) {
  const s={x:43,y:48,w:695,h};
  const c={type:left?'tilt_turn_l':'tilt_turn_r',sash:s};
  const pin={x:left?s.x+20:s.x+s.w-20,y:s.y+60,o:'v'};
  const lo={...pin,y:s.y+h-60};
  const a=windowHingeShape(s,pin),b=windowHingeShape(s,lo);
  assert(isTiltTurnHinge(c,pin)&&isTiltTurnHinge(c,lo));
  assert(!isTiltTurnHinge({...c,no_hw:true},pin));
  assert(!isTiltTurnHinge({...c,hw_codes:['hidden_hinge']},pin));
  for(const type of ['turn_r','door_in_l','door_out_l','tilt','slide_r'])assert(!isTiltTurnHinge({type},pin));
  assert(!isTiltTurnHinge(c,{...pin,k:'g'}));
  assert(!isTiltTurnHinge(c,{...pin,o:'h'}));
  assert.equal(a.ax,b.ax);
  assert(a.y>s.y&&a.y+a.h<b.y);
  if (h>=220)assert.equal(a.y-s.y,20);
  assert.equal(a.sections.length,3);
  assert.equal(b.sections.length,2);
  assert.equal(b.sections[0].moving,true);
  for(const rect of [b.plate,b.sections.at(-1)])assert(Math.abs(rect.y+rect.h-s.y-h)<1e-6);
  for(const shape of [a,b]){
    const svg=windowHingeSvg(shape,'#263548','wd1hcylv');
    assert(svg.includes('#263548')&&svg.includes('url(#wd1hcylv)')&&!svg.includes('NaN'));
    assert(!windowHingeSvg(shape,'#fff','').includes('url('));
  }
}
for(const side of ['l','r']){
  const scene=extra=>geometry('sash',snapshot({cell:{type:'tilt_turn_'+side,...extra},c:{width:800,height:1400},sys:{material:'pvc'}}),.4).boxes;
  const parts=scene({}),barrels=parts.filter(q=>q.key==='hinge'&&q.vertical);
  assert.equal(barrels.length,5);
  assert(barrels.every(q=>q.x===0&&q.y===0));
  assert.equal(barrels.filter(q=>q.spin).length,1);
  assert.equal(Math.sign(parts.find(q=>q.key==='bolt').spin),side==='l'?-1:1);
  assert(!scene({hw_codes:['hidden_hinge']}).some(q=>q.key==='hinge'));
  assert(!scene({no_hw:true}).some(q=>['hinge','bolt'].includes(q.key)));
}
console.log('Tilt-turn window hinges · both sides · 4 heights · 3 / 2 segments · exclusions OK');
