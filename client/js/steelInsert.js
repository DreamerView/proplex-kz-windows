import {catalog,proplex} from './proplex.js';
// Placement windows inside chamber contours in the local coordinates of the 2025 drawings.
// These are visualization bounds, never used for cutting, stiffness or production.
const seats={
0:[272,498,545,421,0],
1:[351,376,276,213,0],
2:[319,403,247,191,0],
3:[217,414,409,272,1],
4:[306,437,481,372,0],
5:[258,411,416,277,1],
6:[352,431,490,379,0],
7:[421,374,275,213,0],
8:[259,414,415,276,1],
9:[262,418,497,261,1],
10:[220,448,501,470,0],
11:[127,288,374,467,0],
12:[182,361,351,330,0],
13:[365,442,506,475,0],
14:[158,273,397,495,0],
27:[265,176,571,380,1],
28:[261,174,572,572,0],
29:[229,194,508,677,1],
31:[309,180,481,642,1],
32:[311,127,470,313,1],
33:[281,416,330,496,0],
34:[298,375,275,551,1],
35:[363,394,214,407,0],
36:[260,260,662,663,0],
37:[211,402,476,476,0],
38:[135,184,908,148,0],
39:[126,193,866,141,0],
42:[296,291,513,513,0],
43:[342,344,413,413,0],
30:[645,173,332,249,0]
};
export function inserts(i,rows=[]){
 const d=catalog[i],seat=seats[i];
 if(!seat)return [];
 const role=i<=14?(/рама/i.test(d.name)?'frame':/импост/i.test(d.name)?'mullion':'sash'):'';
 const actual=role?rows.filter(r=>r.role==='reinf_'+role):[];
 const options=actual.length?actual:d.steel.split(' / ').map(s=>({sku:s.replace(' со стороны замка','')}));
 const unique=new Map();
 for(const r of options){
  const metal=proplex(r.sku)||proplex(r.name?.match(/(?:Металл|армирование)\s*[·-]?\s*(\d{3})\b/i)?.[1]);
  if(!metal||metal.name!=='Армирование'||!d.steel.includes(metal.sku[0]))continue;
  const thickness=Number(String(r.thickness_mm||r.name?.match(/(\d+[.,]\d+)\s*мм/i)?.[1]||0).replace(',','.'));
  const code=metal.sku[0];
  const dimensions=r.dims||({207:'П 23 × 31,5 × 25',203:'Труба 30 × 20'})[code]||metal.dim;
  const gauge=thickness>0?thickness.toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:3})+' мм':'';
  const article=r.sku===code?code:code+' · '+r.sku;
  const label=article+(gauge?' · '+gauge:'');
  if(unique.has(label))continue;
  const places=i===30?[seat,[95,173,332,249,0]]:[seat];
  const shape=steelShape(metal,thickness);
  const polys=places.flatMap(([x,y,w,h,turn])=>shape.polys.map(poly=>poly.map(ring=>{
   const pts=[];
   for(let j=0;j<ring.length;j+=2){
    const a=ring[j]/shape.w,b=ring[j+1]/shape.h;
    pts.push(x+w*(turn?1-b:a),y+h*(turn?a:b));
   }
   return pts;
  })));
  unique.set(label,{label,article,dimensions,gauge,actual:!!actual.length,part:{w:d.w,h:d.h,polys}});
 }
 return [...unique.values()];
}

// Nominal outer dimensions, without bend radii. Only used in the preview.
function steelShape(metal,t){
 if(!(t>0&&t<10))return metal;
 if(metal.sku[0]==='207')return {w:31.5,h:25,polys:[[[0,0,31.5,0,31.5,25,31.5-t,25,31.5-t,t,t,t,t,23,0,23]]]};
 if(metal.sku[0]==='203')return {w:20,h:30,polys:[[[0,0,20,0,20,30,0,30],[t,t,t,30-t,20-t,30-t,20-t,t]]]};
 return metal;
}
export function wallNote(name){
 if(/basis[ -]*eco|базис[ -]*эко/i.test(name))return '';
 if(/basis|базис|класс\s*[BВБ]/i.test(name))return 'B · от 2,5 мм';
 if(/класс\s*[AА]/i.test(name))return 'A · от 3,0 мм';
 return '';
}
