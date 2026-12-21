import assert from 'node:assert/strict';
import {doraDoors} from '../client/js/aluTemplates.js';
import {doroTemplate,calculate} from '../client/js/components/DoroCheck.js';
const systems=['GOLD-45-D','DORO-CS45-D','DORO-AWD65-T','DORO-AWD65-Z'].map(code=>({code}));
for (const current of systems) {
  for(const t of doraDoors(current.code)){
    const root=t.root();
    const sys=doroTemplate(systems,current,t.group,root);
    assert.equal(sys.code,current.code.startsWith('DORO-AWD')?(root.sash.includes('_in_')?'DORO-AWD65-Z':'DORO-AWD65-T'):current.code);
    if(!root.split)continue;
    const [k,i,sku,expected]={
      gold84:['GOLD',5,'4512','2 × 2082,8 и 1524,6 мм'],
      cs97:['CS45',8,'CS45.10','2 × 2084,3 и 1527,5 мм'],
      cs98:['CS45',9,'CS45.11','2 × 2084,3 и 1527,5 мм']
    }[t.id];
    const data=Object.fromEntries(calculate({k,i,w:t.w,h:t.h,x:root.children[1].sizes[0],y:root.sizes[1],t:24}));
    assert.equal(data['Адаптеры '+sku],expected);
  }
}
assert.equal(doraDoors('AH-XJ75K-D'),null);
