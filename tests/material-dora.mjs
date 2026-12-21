import {materialPhoto} from '../client/js/materialPhoto.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
let n=0;
for(const file of ['Doro','Gold45','GF50','AL-HAUSE-aluminium']){
  const db=JSON.parse(fs.readFileSync(new URL('../database/bases/'+file+'.pwbase.json',import.meta.url),'utf8'));
  for(const system of db.systems)for(const a of system.articles)for(const full of [true,false]){
    assert.doesNotThrow(()=>materialPhoto(a.sku,full,a.name),a.sku);
    n++;
  }
}
for(const sku of ['03-131-L42.2','03-132-L42.2','03-136-L42.2','AWD75.043-L18','AWD75.044-L26.9','PVC.CS.01','PVC.WD.0002.L100','02-116','CLS.00.W0160'])
  assert.match(materialPhoto(sku,true).src,/^data:image\/svg/);
assert.doesNotThrow(()=>materialPhoto('unknown-part',true));
console.log(n,'material previews checked');
