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
  const thickness=r.thickness_mm||r.name?.match(/(\d+[.,]\d+)\s*мм/i)?.[1];
  const label=metal.sku[0]+(thickness?' · '+String(thickness).replace('.',',')+' мм':'')+(r.sku!==metal.sku[0]?' · '+r.sku:'');
  if(unique.has(label))continue;
  const places=i===30?[seat,[95,173,332,249,0]]:[seat];
  const polys=places.flatMap(([x,y,w,h,turn])=>metal.polys.map(poly=>poly.map(ring=>{
   const pts=[];
   for(let j=0;j<ring.length;j+=2){
    const a=ring[j]/metal.w,b=ring[j+1]/metal.h;
    pts.push(x+w*(turn?1-b:a),y+h*(turn?a:b));
   }
   return pts;
  })));
  unique.set(label,{label,actual:!!actual.length,part:{w:d.w,h:d.h,polys}});
 }
 return [...unique.values()];
}
export function insertImage(d,insert,rubber){
 const pad=rubber?Math.ceil(Math.max(85,...rubber.polys.flat(2).map((v,k)=>Math.max(-v,v-(k%2?d.h:d.w)))))+10:30;
 const paths=(part,fill)=>part.polys.map(poly=>'<path fill="'+fill+'" fill-rule="evenodd" d="'+poly.map(r=>'M'+r.join(' ')+'Z').join('')+'"/>').join('');
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-'+pad+' -'+pad+' '+(d.w+2*pad)+' '+(d.h+2*pad)+'">'+paths(d,'#304867')+(insert?paths(insert,'#cb661d'):'')+(rubber?paths(rubber,'#131b22'):'')+'</svg>');
}

// Groove mouth and projection in the source drawing, in drawing units.
// The illustrated seal is not a compatibility or cutting rule.
const grooves=[
 [202,115,195],[168,83,160],[168,83,160],[194,86,155],[207,82,170],
 [169,76,164],[208,85,170],[183,85,159],[175,90,160],[176,87,162],
 [162,85,155],[107,59,103],[126,62,119],[214,100,174],[123,52,106]
];
export function sealPreview(i,rows){
 const d=catalog[i],bead=i>=54&&i<=59;
 if(!bead&&!grooves[i])return null;
 const codes=bead?['254','255']:['227','228','229'];
 const matched=codes.filter(code=>rows.some(r=>proplex(r.sku)?.sku[0]===code));
 const code=matched[0]||codes[0],source=proplex(code);
 const [x,y,size]=bead?[0,108,360]:grooves[i];
 const positions=[[x,y,bead?-1:1,1]];
 if([3,5,8,9].includes(i))positions.push([x,d.h-y,1,-1]);
 const polys=positions.flatMap(([x,y,sx,sy])=>source.polys.map(poly=>poly.map(ring=>ring.map((v,k)=>k%2?
   y+sy*(v/source.h-.66)*size*source.h/source.w:x+sx*(v/source.w-.4)*size))));
 return {label:(matched.length===1?'В составе · ':'Пример · ')+code,part:{w:d.w,h:d.h,polys}};
}
