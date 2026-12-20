import {newConstruction} from './construction.js';
const cell=(sash='fixed')=>({sash});
const split=(split,children)=>({split,children,sizes:[]});
const grid=(cols,rows)=>()=>split('v',Array.from({length:cols},()=>split('h',Array.from({length:rows},()=>cell()))));
const facade=(name,w,h,mm,cols,rows,post,rail,joint)=>({
 name,kind:'facade',code:'GF50-STD',w,h,mm,root:grid(cols,rows),
 extras:{gf50_frame:'GF50.'+post+'.XX',gf50_mullion:'GF50.'+rail+'.XX',gf50_joint:joint}
});
const win=(code,name,w,h,mm,...types)=>({name,code,w,h,mm,kind:'window',root:()=>types.length===1?cell(types[0]):split('v',types.map(t=>cell(t)))});
const door=(code,name,w,h,mm,type,top=false)=>({name,code,w,h,mm,kind:'door',root:()=>top?{...split('h',[cell(),cell(type)]),sizes:[h-2100,2100]}:cell(type)});
export const doraExamples=[
 facade('GF50 · 4 × 3 · 2001, узел уточнить',5200,4500,32,4,3,1004,2001,''),
 facade('GF50 · 4 × 3 · 2004, Master',5200,4500,32,4,3,1004,2004,'PP0455.50'),
 facade('GF50 · 3 × 2 · 2005, Monticelli',3900,3000,24,3,2,1005,2005,'5507'),
 facade('GF50 · 2 × 2 · 2003, сухарь',2400,2600,24,2,2,1004,2003,'4001'),
 facade('GF50 · 5 × 3 · 2008, сухарь',5500,3900,32,5,3,1008,2008,'4001'),
 win('DORO-CS45','CS45 · глухое',1100,1400,24,'fixed'),
 win('DORO-CS45','CS45 · с открыванием',1500,1450,24,'fixed','tilt_turn_r'),
 win('GOLD-45-W','45 · поворотное',750,1250,24,'turn_l'),
 win('DORO-AWD65-54','AWD 65/54 · поворотно-откидное',800,1350,24,'tilt_turn_r'),
 win('DORO-AWD65-63','AWD 65/63 · две секции',1600,1450,32,'tilt_turn_l','fixed'),
 win('DORO-AWD65-76','AWD 65/76 · три секции',2250,1500,32,'turn_l','fixed','tilt_turn_r'),
 door('DORO-CS45-D','CS45 · дверь наружу',950,2100,24,'door_out_r'),
 door('GOLD-45-D','45 · дверь внутрь',900,2100,24,'door_in_l'),
 door('DORO-AWD65-Z','AWD 65 Z · дверь внутрь',1000,2200,32,'door_in_r'),
 door('DORO-AWD65-T','AWD 65 T · дверь с фрамугой',1050,2550,32,'door_out_l',true)
];
export function buildDoraExample(catalog,t){
 const s=catalog.systems.find(x=>x.code===t.code&&x.brand==='Dora'&&x.kind===t.kind);
 const g=catalog.glass.find(x=>x.kind!=='panel'&&+x.thickness===t.mm);
 if(!s||!g)throw Error(!s?'Система отключена · '+t.name:'Нет заполнения '+t.mm+' мм');
 const c=newConstruction(catalog,t);
 c.system_id=s.id;c.glass_id=g.id;
 Object.assign(c.extras,t.extras||{});
 return c;
}
