import assert from 'node:assert/strict';
import {terms,leadLine,stripThanks,website,offerCompany,panesOf} from '../client/js/offerLayout.js';
assert.deepEqual(terms({},null,false),[true,false,false]);
for(let i=0;i<8;i++){
 const bits=i.toString(2).padStart(3,'0');
 assert.equal(terms({terms:[false,true,false]},bits,true).map(Number).join(''),bits);
}
assert.equal(leadLine('10 дней с момента предоплаты',false),'10 дней');
assert.equal(stripThanks('Благодарим за обращение! План'),'План');
assert.equal(offerCompany({company_name:'ТОО «Ваша компания»'}).company_name,'');
assert.equal(website('proplex.kz'),'https://proplex.kz/');
assert.equal(website('javascript:alert(1)'),'');
const p={glass:{formula:'4-16-4',w:700,h:1300}};
assert.equal(panesOf({snapshot:{geometry:{cells:[{parts:[p,p]}]}}}),'4-16-4 · 700×1300 × 2 шт.');
console.log('Eight visibility combinations, link, greeting, lead time and unit glazing OK');
