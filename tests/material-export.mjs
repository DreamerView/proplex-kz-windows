import {strict as assert} from 'node:assert';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {materialPhoto} from '../client/js/materialPhoto.js';
import {workbook} from '../client/js/materialExcel.js';
const skus=JSON.parse(readFileSync('client/img/profile/alu/index.json','utf8'));
for(const key of [...skus,'A507110000','A501900000','A52300BF03']){
  for(const full of [false,true])assert.ok(existsSync(new URL(materialPhoto(key,full).src)),key);
}
assert.equal(materialPhoto('MQ-MK50120-unknown').src,'');
assert.equal(materialPhoto('').src,'');
const sheets=['Алюминий','ПВХ'].map(title=>({title,lines:[
  {sku:'0023',name:'Стойка & <ригель>',unit:'м',qty:19.5,price:123.45,sum:2407.28},
  {sku:'=2+1',name:'Крепёж',unit:'шт',qty:2,price:0,sum:0}
]}));
for(const prices of [true,false]){
 const {file}=await workbook(sheets,'Проверка',prices,false);
 execFileSync('python3',['-c',`
import io,sys,zipfile,xml.etree.ElementTree as ET
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
assert z.testzip() is None
for name in z.namelist(): ET.fromstring(z.read(name))
for n in [1,2]:
 s=z.read('xl/worksheets/sheet%d.xml'%n).decode()
 assert '0023' in s and '<f>' not in s and '=2+1' in s
 assert ('123.45' in s)==${prices?'True':'False'}
 assert ('Нет цены' in s)==${prices?'True':'False'}
 assert '<v>19.5</v>' in s
`],{input:Buffer.from(await file.arrayBuffer())});
}
console.log('SKU images, two sheets, decimal quantities and price visibility OK');
