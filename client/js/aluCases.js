import { ALU_TEMPLATES, doraDoors } from './aluTemplates.js';
import { newConstruction } from './construction.js';

export const gfDefaults = {gf50_mullion:'GF50.2004.XX',gf50_joint:'4001'};
const examples=[
  ['DORO-CS45','aw1',24],['DORO-CS45','aw3',24],['DORO-CS45-D','cs92',24],
  ['DORO-CS45-D','cs97',24],['GOLD-45-W','awNarrow',24],['GOLD-45-D','gold84',24],
  ['DORO-AWD65-54','awCross',32],['DORO-AWD65-63','awLobby',32],
  ['DORO-AWD65-63','aw2',32],['DORO-AWD65-76','aw1',32],
  ['GF50-STD','af22',32,'4001'],['GF50-STD','afTest',32,'5507'],
  ['AH-ZJYF45','aw3',24],['AH-XJ65K','awCross',32],['AH-XJ75K','aw5',32],
  ['AH-XJ85K','aw7',32],['AH-XJ95K','aw1',32],['AH-XJ65K-D','ad1',32],
  ['AH-XJ75K-D','ad2u',32],['AH-MQMK50-120','afTest',32]
];
export const aluCases=examples.map(([code,id,mm,joint],i)=>{
  const t=[...ALU_TEMPLATES,...(doraDoors(code)||[])].find(t=>t.id===id);
  if(!t) throw Error('Шаблон '+id);
  return {...t,id:'alu-check-'+(i+1),code,mm,joint,name:code+' · '+t.name,note:mm+' мм'+(joint?' · '+joint:'')};
});
export function prepareCase(catalog,t){
  const sys=catalog.systems.find(s=>s.code===t.code && s.material==='alu' && +s.active!==0);
  if(!sys)throw Error('Проверьте доступность системы '+t.code);
  const glass=catalog.glass.find(g=>+g.thickness===t.mm && g.kind!=='panel' && +g.active!==0);
  if(!glass)throw Error('Добавьте заполнение '+t.mm+' мм');
  const c=newConstruction(catalog,t);
  c.system_id=sys.id;
  c.glass_id=glass.id;
  if(t.joint)Object.assign(c.extras,gfDefaults,{gf50_joint:t.joint});
  return c;
}

export function reviewCase(t,r){
  const bom=r.bom||[],cuts=r.cuts||[];
  const notes=new Set([...(r.warnings||[]),...(r.issues||[]).filter(x=>!x.soft).map(x=>x.text).filter(Boolean)]);
  if(!bom.length||!cuts.length||!(r.totals?.cost_total>0))notes.add('Проверьте спецификацию, раскрой и себестоимость.');
  const count=sku=>bom.reduce((n,b)=>n+(b.sku===sku?Number(b.net):0),0);
  const expect=(sku,n)=>{if(count(sku)!==n)notes.add(sku+' · нужно '+n+' шт., учтено '+count(sku)+' шт. Проверьте правила узла.');};
  if(t.code==='DORO-AWD65-63' && t.w===3390 || t.code==='DORO-AWD65-54'){
    const big=t.w===3390;
    for(const k of ['043','044'])expect('AWD75.'+k+'-L'+(big?'26.9':'18'),big?10:6);
    expect('CLS.00.W0160',4);
  }
  if(t.code==='DORO-CS45-D')expect('CLS.00.W0160',t.w===1000?10:16);
  if(t.joint){
    const ends=t.root().children.reduce((n,x)=>n+2*(1+x.children.length),0);
    if(t.joint==='4001'){
      const pieces=cuts.filter(c=>c.sku==='GF50.4001.00').flatMap(c=>c.list||[]);
      if(pieces.length!==ends || pieces.some(p=>+p.len!==33))notes.add('GF50.2004 · проверить сухари 4001 длиной 33 мм по 7-3, нужно '+ends+' шт.');
      expect('ISO4762-5.5x13',ends*2);
    }else expect(t.joint,ends);
  }
  const prices=bom.filter(b=>b.provisional).map(b=>(b.sku||b.name)+' '+b.price+' ₸/'+b.unit);
  if(t.code==='GOLD-45-W' && count('4553')!==8)notes.add('Пять секций · четыре импоста, проверьте восемь закладных 4553.');
  const technical=[...notes].filter(n=>!n.startsWith('Требуется сверка комплектации')&&!n.startsWith('Артикулы-ориентиры'));
  const checks=[...notes].filter(n=>!technical.includes(n));
  return {technical,checks,notes:[...notes],prices,info:bom.length+' строк · '+cuts.length+' групп раскроя · '+(r.joints||[]).filter(j=>!j.code.startsWith('bar_')).map(j=>j.name+' × '+j.count).join(' · ')};
}
